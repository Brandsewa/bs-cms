<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers;

use BsCms\Audit\AuditLogger;
use BsCms\Authz\Authorizer;
use BsCms\Authz\Subject;
use BsCms\Content\EntryRepository;
use BsCms\Database\Connection;
use BsCms\Operations\ConfirmTokenService;
use BsCms\Schema\CollectionRegistry;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Throwable;
use BsCms\Events\EventBus;
use BsCms\Events\GenericEvent;

class BulkEntriesController extends BaseController
{
    private const ALLOWED_OPERATIONS = [
        'publish',
        'unpublish',
        'trash',
        'purge',
        'set_author',
        'duplicate',
    ];

    public function __construct(
        private readonly Connection $connection,
        private readonly CollectionRegistry $registry,
        private readonly EntryRepository $repository,
        private readonly Authorizer $authorizer,
        private readonly ConfirmTokenService $confirmTokenService,
        private readonly AuditLogger $auditLogger,
        private readonly ?EventBus $eventBus = null
    ) {
    }

    /**
     * @param array<string, mixed> $args
     */
    public function bulk(ServerRequestInterface $request, array $args = []): ResponseInterface
    {
        $handle = (string) ($args['handle'] ?? $request->getAttribute('handle', ''));
        if (!$this->registry->has($handle)) {
            return $this->problem(404, 'Not Found', "Collection '{$handle}' not found.");
        }

        $body = $this->getBody($request);
        $operation = (string) ($body['operation'] ?? $body['action'] ?? '');
        $ids = (array) ($body['ids'] ?? []);
        $params = (array) ($body['params'] ?? []);

        if (!in_array($operation, self::ALLOWED_OPERATIONS, true)) {
            return $this->problem(422, 'Invalid Operation', "Bulk operation '{$operation}' is not supported.", null, [
                'operation' => ["Operation must be one of: " . implode(', ', self::ALLOWED_OPERATIONS)],
            ]);
        }

        if (empty($ids)) {
            return $this->problem(422, 'Empty IDs', 'At least one entry ID must be provided.', null, [
                'ids' => ['Entry IDs array cannot be empty.'],
            ]);
        }

        $actor = $this->getActor($request);

        // Required action permission mapping ('set_author' requires 'publish' / elevated editorial authority)
        $requiredAction = match ($operation) {
            'publish', 'unpublish', 'set_author' => 'publish',
            'trash', 'purge' => 'delete',
            'duplicate' => 'create',
        };

        $permError = $this->requirePermission($this->authorizer, $request, $requiredAction, new Subject('collection', $handle));
        if ($permError !== null) {
            return $permError;
        }

        // Two-step confirmation for bulk operations with > 10 items
        if (count($ids) > 10) {
            $confirmToken = (string) ($body['confirm_token'] ?? $request->getHeaderLine('X-Confirm-Token'));
            $canonicalInput = [
                'operation' => $operation,
                'ids' => array_values(array_map('strval', $ids)),
                'params' => $params,
            ];

            if ($confirmToken === '') {
                $token = $this->confirmTokenService->generate($actor->id, 'entry.bulk.' . $operation, $canonicalInput);
                return $this->json([
                    'type' => 'https://errors.bscms.org/confirmation-required',
                    'title' => 'Confirmation Required',
                    'status' => 409,
                    'detail' => 'Bulk operation on ' . count($ids) . ' items requires confirmation.',
                    'confirm_token' => $token,
                    'count' => count($ids),
                    'operation' => $operation,
                ], 409);
            }

            try {
                $this->confirmTokenService->validateAndConsume($confirmToken, $actor->id, 'entry.bulk.' . $operation, $canonicalInput);
            } catch (Throwable $e) {
                return $this->problem(409, 'Confirmation Invalid', $e->getMessage());
            }
        }

        $userId = $actor->onBehalfOf ?? $actor->id;
        $processed = 0;
        $failed = 0;
        $items = [];
        $now = date('Y-m-d H:i:s.v');
        $prefix = $this->connection->getPrefix();
        $tableName = $prefix . 'c_' . $handle;

        foreach ($ids as $idStr) {
            $id = (string) $idStr;
            $entry = $this->repository->find($handle, $id, true);
            if ($entry === null) {
                $failed++;
                $items[] = ['id' => $id, 'status' => 'failed', 'error' => 'Entry not found'];
                continue;
            }

            // Per-entry authorization check
            $check = $this->authorizer->can($actor, $requiredAction, new Subject('collection', $handle), $entry);
            if (!$check->allowed) {
                $failed++;
                $items[] = ['id' => $id, 'status' => 'failed', 'error' => 'Permission denied'];
                continue;
            }

            try {
                switch ($operation) {
                    case 'publish':
                        $this->repository->update($handle, $id, ['status' => 'published', 'published_at' => $now], 'Bulk published', null, $actor->type, $actor->label, $userId);
                        break;
                    case 'unpublish':
                        $this->repository->update($handle, $id, ['status' => 'draft'], 'Bulk unpublished', null, $actor->type, $actor->label, $userId);
                        break;
                    case 'trash':
                        $this->repository->delete($handle, $id, false);
                        break;
                    case 'purge':
                        $this->repository->delete($handle, $id, true);
                        break;
                    case 'set_author':
                        $newAuthor = trim((string) ($params['author_id'] ?? $userId));
                        $usersTable = $this->connection->prefixTable('users');
                        $targetUser = $this->connection->execute(
                            "SELECT `id` FROM `{$usersTable}` WHERE `id` = ? AND `status` = 'active' AND `deleted_at` IS NULL LIMIT 1",
                            [$newAuthor]
                        )->fetch();
                        if (!$targetUser) {
                            throw new \InvalidArgumentException("Target author '{$newAuthor}' not found or inactive.");
                        }
                        $this->connection->execute("UPDATE `{$tableName}` SET `author_id` = ?, `updated_at` = ? WHERE `id` = ?", [$newAuthor, $now, $id]);
                        break;
                    case 'duplicate':
                        $this->repository->duplicate($handle, $id, $actor->type, $actor->label, $userId);
                        break;
                }
                $processed++;
                $items[] = ['id' => $id, 'status' => 'success'];
            } catch (Throwable $e) {
                $failed++;
                $items[] = ['id' => $id, 'status' => 'failed', 'error' => $e->getMessage()];
            }
        }

        $this->auditLogger->record(
            actor: $actor,
            action: 'entry.bulk.' . $operation,
            subject: new Subject('collection', $handle),
            summary: "Bulk {$operation} on {$handle} (processed: {$processed}, failed: {$failed})",
            diff: ['after' => ['operation' => $operation, 'processed' => $processed, 'failed' => $failed]],
            requestId: (string) $request->getAttribute('request_id', ''),
            ip: $request->getServerParams()['REMOTE_ADDR'] ?? null,
            userAgent: $request->getHeaderLine('User-Agent') ?: null,
            subjectId: null,
            collectionKey: $handle
        );

        $this->eventBus?->dispatch(new GenericEvent('entry.bulk.' . $operation, [
            'collection_key' => $handle,
            'operation' => $operation,
            'processed' => $processed,
            'failed' => $failed,
            'actor' => $actor->toArray(),
        ]));

        return $this->json([
            'success' => true,
            'operation' => $operation,
            'processed' => $processed,
            'failed' => $failed,
            'total' => count($ids),
            'items' => $items,
        ]);
    }
}
