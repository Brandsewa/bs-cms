<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers;

use BsCms\Authz\Authorizer;
use BsCms\Authz\Subject;
use BsCms\Plugins\ContactFormPlugin;
use BsCms\Plugins\PluginManager;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

final class FormSubmissionsController extends BaseController
{
    public function __construct(
        private readonly ContactFormPlugin $contactFormPlugin,
        private readonly PluginManager $pluginManager,
        private readonly Authorizer $authorizer
    ) {
    }

    private function requirePlugin(): ?ResponseInterface
    {
        if (!$this->pluginManager->isPluginEnabled(ContactFormPlugin::HANDLE)) {
            return $this->problem(404, 'Not Found', 'The Contact Form plugin is not installed or is disabled. Install it from the Marketplace.');
        }
        return null;
    }


    public function list(ServerRequestInterface $request): ResponseInterface
    {
        $pluginError = $this->requirePlugin();
        if ($pluginError !== null) {
            return $pluginError;
        }

        $permError = $this->checkAccess($request, 'read');
        if ($permError !== null) {
            return $permError;
        }

        $params = $request->getQueryParams();
        $formId = isset($params['form_id']) ? (string) $params['form_id'] : null;
        $status = isset($params['status']) ? (string) $params['status'] : null;
        $limit = isset($params['limit']) ? (int) $params['limit'] : 100;

        $submissions = $this->contactFormPlugin->getSubmissions($formId, $status, $limit);
        return $this->json(['data' => $submissions]);
    }

    /**
     * @param array<string, mixed> $args
     */
    public function get(ServerRequestInterface $request, array $args = []): ResponseInterface
    {
        $pluginError = $this->requirePlugin();
        if ($pluginError !== null) {
            return $pluginError;
        }

        $permError = $this->checkAccess($request, 'read');
        if ($permError !== null) {
            return $permError;
        }

        $id = (string) ($args['id'] ?? $request->getAttribute('id', ''));
        $submission = $this->contactFormPlugin->getSubmission($id);

        if ($submission === null) {
            return $this->problem(404, 'Not Found', "Submission '{$id}' not found.");
        }

        return $this->json(['data' => $submission]);
    }

    /**
     * @param array<string, mixed> $args
     */
    public function updateStatus(ServerRequestInterface $request, array $args = []): ResponseInterface
    {
        $pluginError = $this->requirePlugin();
        if ($pluginError !== null) {
            return $pluginError;
        }

        $permError = $this->checkAccess($request, 'update');
        if ($permError !== null) {
            return $permError;
        }

        $id = (string) ($args['id'] ?? $request->getAttribute('id', ''));
        $body = $this->getJsonBody($request);
        $status = (string) ($body['status'] ?? '');

        try {
            $updated = $this->contactFormPlugin->updateSubmissionStatus($id, $status);
            return $this->json(['data' => $updated, 'message' => "Submission marked as {$status}."]);
        } catch (\InvalidArgumentException $e) {
            return $this->problem(400, 'Bad Request', $e->getMessage());
        } catch (\RuntimeException $e) {
            return $this->problem(404, 'Not Found', $e->getMessage());
        } catch (\Throwable $e) {
            $this->logServerError($request, $e, 'submission_status_error');
            return $this->problem(500, 'Internal Server Error', 'Failed to update submission.');
        }
    }

    /**
     * @param array<string, mixed> $args
     */
    public function delete(ServerRequestInterface $request, array $args = []): ResponseInterface
    {
        $pluginError = $this->requirePlugin();
        if ($pluginError !== null) {
            return $pluginError;
        }

        $permError = $this->checkAccess($request, 'delete');
        if ($permError !== null) {
            return $permError;
        }

        $id = (string) ($args['id'] ?? $request->getAttribute('id', ''));

        try {
            $this->contactFormPlugin->deleteSubmission($id);
            return $this->json(['message' => 'Submission deleted successfully.']);
        } catch (\Throwable $e) {
            $this->logServerError($request, $e, 'submission_delete_error');
            return $this->problem(500, 'Internal Server Error', 'Failed to delete submission.');
        }
    }

    private function checkAccess(ServerRequestInterface $request, string $action): ?ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $decision = $this->authorizer->can($actor, $action, new Subject('plugins', '*'));
        if ($decision->allowed) {
            return null;
        }

        // Fallback for content staff without plugin rights: editor level (unconditional `publish` on
        // collection:forms). Submissions contain visitors' personal data, so plain collection readers
        // (viewer, author, contributor) and AI actors are not admitted.
        if (!self::isAiAgent($actor) && $this->authorizer->can($actor, 'publish', new Subject('collection', 'forms'))->allowed) {
            return null;
        }

        return $this->problem(403, 'Forbidden', 'You do not have permission to view submissions.');
    }

    /**
     * @return array<string, mixed>
     */
    private function getJsonBody(ServerRequestInterface $request): array
    {
        $parsed = $request->getParsedBody();
        if (is_array($parsed)) {
            return $parsed;
        }
        $raw = (string) $request->getBody();
        if ($raw === '') {
            return [];
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : [];
    }

    /** AI clients, OAuth sessions and tokens holding an AI role (ordinary staff API tokens are not AI agents here). */
    private static function isAiAgent(\BsCms\Auth\Actor $actor): bool
    {
        return $actor->type === \BsCms\Auth\Actor::TYPE_AI_CLIENT
            || $actor->type === \BsCms\Auth\Actor::TYPE_OAUTH
            || $actor->hasRole(\BsCms\Auth\SystemRoles::ROLE_AI_DRAFT)
            || $actor->hasRole(\BsCms\Auth\SystemRoles::ROLE_AI_PUBLISHER);
    }
}
