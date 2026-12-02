<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers;

use BsCms\Auth\SystemRoles;
use BsCms\Operations\UpdateCheckService;
use BsCms\Operations\UpdateRunner;
use Closure;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use RuntimeException;

/**
 * Installing an update replaces the site's code, so only a signed-in owner may do it: never an API
 * token or AI actor, and starting one needs a fresh identity confirmation.
 */
final class UpdateController extends BaseController
{
    /**
     * @param Closure(): UpdateRunner $runner
     * @param Closure(): ?string      $blocker why this install cannot update itself, or null
     */
    public function __construct(
        private readonly Closure $runner,
        private readonly Closure $blocker,
        private readonly UpdateCheckService $check
    ) {
    }

    public function capability(ServerRequestInterface $request): ResponseInterface
    {
        $denied = $this->requireOwner($request);
        if ($denied !== null) {
            return $denied;
        }

        $reason = ($this->blocker)();

        return $this->json(['can_install' => $reason === null, 'reason' => $reason]);
    }

    public function apply(ServerRequestInterface $request): ResponseInterface
    {
        $denied = $this->requireOwner($request) ?? $this->requireStepUp($request);
        if ($denied !== null) {
            return $denied;
        }

        $reason = ($this->blocker)();
        if ($reason !== null) {
            return $this->problem(409, 'Update Unavailable', $reason);
        }

        // Only the release this site itself found to be newest, never a version chosen by the caller.
        $status = $this->check->status();
        $version = (string) ($this->getBody($request)['version'] ?? '');
        if (!$status['update_available'] || ($status['latest']['version'] ?? null) !== $version) {
            return $this->problem(409, 'Update Unavailable', 'That is not the latest release. Check again and retry.');
        }

        return $this->attempt(fn (): array => ($this->runner)()->start($version));
    }

    public function finalize(ServerRequestInterface $request): ResponseInterface
    {
        return $this->requireOwner($request) ?? $this->attempt(function () use ($request): array {
            ($this->runner)()->finalize((string) ($this->getBody($request)['token'] ?? ''));

            return ['updated' => true];
        });
    }

    public function abort(ServerRequestInterface $request): ResponseInterface
    {
        return $this->requireOwner($request) ?? $this->attempt(function () use ($request): array {
            ($this->runner)()->abort((string) ($this->getBody($request)['token'] ?? ''));

            return ['restored' => true];
        });
    }

    private function requireOwner(ServerRequestInterface $request): ?ResponseInterface
    {
        $denied = $this->requireAuth($request);
        if ($denied !== null) {
            return $denied;
        }

        $actor = $this->getActor($request);
        /** @var array<string, mixed>|null $session */
        $session = $request->getAttribute('session');

        return $session !== null && !$actor->isAi() && $actor->hasRole(SystemRoles::ROLE_OWNER)
            ? null
            : $this->problem(403, 'Forbidden', 'Only a signed-in owner can update the CMS.');
    }

    /** @param Closure(): array<string, mixed> $work */
    private function attempt(Closure $work): ResponseInterface
    {
        // A closed browser tab must not stop a half-finished update.
        ignore_user_abort(true);
        if (function_exists('set_time_limit')) {
            @set_time_limit(300);
        }

        try {
            return $this->json($work());
        } catch (RuntimeException $e) {
            return $this->problem(409, 'Update Failed', $e->getMessage());
        }
    }
}
