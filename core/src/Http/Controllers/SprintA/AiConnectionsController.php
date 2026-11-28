<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers\SprintA;

use BsCms\Auth\Actor;
use BsCms\Authz\Authorizer;
use BsCms\Authz\Subject;
use BsCms\Database\Connection;
use BsCms\Http\Controllers\BaseController;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Controller for managing AI OAuth grants, active connections, and defaults.
 */
class AiConnectionsController extends BaseController
{
    public function __construct(
        private readonly Connection $connection,
        private readonly Authorizer $authorizer
    ) {
    }

    /**
     * GET /api/v1/ai/grants
     */
    public function listGrants(ServerRequestInterface $request): ResponseInterface
    {
        $permError = $this->requirePermission($this->authorizer, $request, 'read', new Subject('ai', '*'));
        if ($permError !== null) {
            return $permError;
        }

        $actor = $this->getActor($request);
        if ($actor->isAi() || $actor->type === Actor::TYPE_OAUTH || $actor->aiMode !== null) {
            return $this->problem(403, 'Forbidden', 'AI and OAuth actors cannot enumerate AI connection grants.');
        }

        $prefix = $this->connection->getPrefix();
        $isOwner = $actor->isSystem() || in_array(\BsCms\Auth\SystemRoles::ROLE_OWNER, $actor->roleIds, true);
        $sql = "SELECT g.`id`, g.`user_id`, g.`client_id`, g.`role_id`, g.`scopes`, g.`ai_mode`,
                    g.`created_at`, g.`last_used_at`, g.`revoked_at`,
                    c.`name` as `client_name`, c.`client_id` as `oauth_client_id`,
                    u.`email` as `user_email`, r.`name` as `role_name`
             FROM `{$prefix}oauth_grants` g
             JOIN `{$prefix}oauth_clients` c ON g.`client_id` = c.`id`
             JOIN `{$prefix}users` u ON g.`user_id` = u.`id`
             JOIN `{$prefix}roles` r ON g.`role_id` = r.`id`";
        $params = [];
        if (!$isOwner) {
            $sql .= ' WHERE g.`user_id` = ?';
            $params[] = $actor->id;
        }
        $sql .= ' ORDER BY g.`created_at` DESC';

        $stmt = $this->connection->execute($sql, $params);
        $rows = $stmt->fetchAll();

        foreach ($rows as &$row) {
            if (is_string($row['scopes'])) {
                $row['scopes'] = json_decode($row['scopes'], true) ?? [];
            }
        }
        unset($row);

        return $this->json(['items' => array_values($rows)]);
    }

    /**
     * DELETE /api/v1/ai/grants/{id}
     * @param array<string, mixed> $args
     */
    public function revokeGrant(ServerRequestInterface $request, array $args = []): ResponseInterface
    {
        $permError = $this->requirePermission($this->authorizer, $request, 'update', new Subject('ai', '*'));
        if ($permError !== null) {
            return $permError;
        }

        $actor = $this->getActor($request);
        if ($actor->isAi() || $actor->type === Actor::TYPE_OAUTH || $actor->aiMode !== null) {
            return $this->problem(403, 'Forbidden', 'AI and OAuth actors cannot revoke AI connection grants.');
        }

        $stepUpError = $this->requireStepUp($request);
        if ($stepUpError !== null) {
            return $stepUpError;
        }

        $id = (string) ($args['id'] ?? $request->getAttribute('id', ''));
        $prefix = $this->connection->getPrefix();

        $stmt = $this->connection->execute("SELECT * FROM `{$prefix}oauth_grants` WHERE `id` = ?", [$id]);
        $grant = $stmt->fetch();
        if (!$grant) {
            return $this->problem(404, 'Not Found', "AI Grant '{$id}' not found.");
        }

        $isOwner = $actor->isSystem() || in_array(\BsCms\Auth\SystemRoles::ROLE_OWNER, $actor->roleIds, true);
        if (!$isOwner && (string) ($grant['user_id'] ?? '') !== $actor->id) {
            return $this->problem(403, 'Forbidden', 'You can only revoke your own AI connection grants.');
        }

        $now = date('Y-m-d H:i:s.v');
        $this->connection->execute(
            "UPDATE `{$prefix}oauth_grants` SET `revoked_at` = ? WHERE `id` = ?",
            [$now, $id]
        );

        // Also revoke child tokens
        $this->connection->execute(
            "UPDATE `{$prefix}oauth_access_tokens` SET `revoked_at` = ? WHERE `grant_id` = ?",
            [$now, $id]
        );
        $this->connection->execute(
            "UPDATE `{$prefix}oauth_refresh_tokens` SET `revoked_at` = ? WHERE `grant_id` = ?",
            [$now, $id]
        );

        return $this->json(['status' => 'grant_revoked', 'id' => $id]);
    }
}
