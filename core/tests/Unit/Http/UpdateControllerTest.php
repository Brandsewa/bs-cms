<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Http;

use BsCms\Auth\Actor;
use BsCms\Auth\SystemRoles;
use BsCms\Http\Controllers\UpdateController;
use BsCms\Http\Middleware\MaintenanceModeMiddleware;
use BsCms\Operations\UpdateCheckService;
use BsCms\Operations\UpdateRunner;
use Nyholm\Psr7\Response;
use Nyholm\Psr7\ServerRequest;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use RuntimeException;

final class UpdateControllerTest extends TestCase
{
    private function controller(?string $blocker = null): UpdateController
    {
        return new UpdateController(
            static fn (): UpdateRunner => throw new RuntimeException('the updater was reached'),
            static fn (): ?string => $blocker,
            new UpdateCheckService(sys_get_temp_dir() . '/bs-uc-none.json', '1.3.0', static fn (): array => ['status' => 404, 'body' => ''], enabled: false)
        );
    }

    private function request(?Actor $actor, bool $confirmed = false): ServerRequestInterface
    {
        $request = (new ServerRequest('POST', '/api/v1/system/updates/apply'))->withParsedBody(['version' => '9.9.9']);
        if ($actor !== null) {
            $request = $request->withAttribute('actor', $actor)
                ->withAttribute('session', ['mfa_passed_at' => $confirmed ? gmdate('Y-m-d H:i:s') . ' UTC' : null]);
        }

        return $request;
    }

    private function actor(string $roleId): Actor
    {
        return new Actor(type: Actor::TYPE_USER, id: 'u1', label: 'Test', roleIds: [$roleId]);
    }

    public function testOnlyASignedInOwnerGetsThrough(): void
    {
        $admin = $this->actor(SystemRoles::ROLE_ADMIN);

        foreach (['capability', 'apply', 'finalize', 'abort'] as $method) {
            $this->assertSame(401, $this->controller()->{$method}($this->request(null))->getStatusCode(), $method);
            $this->assertSame(403, $this->controller()->{$method}($this->request($admin, true))->getStatusCode(), $method);
        }
    }

    public function testStartingNeedsAFreshIdentityConfirmation(): void
    {
        $response = $this->controller()->apply($this->request($this->actor(SystemRoles::ROLE_OWNER)));

        $this->assertSame(403, $response->getStatusCode());
        $this->assertStringContainsString('Step-up', (string) $response->getBody());
    }

    public function testRefusesABlockedInstallAndAVersionTheSiteDidNotFind(): void
    {
        $owner = $this->request($this->actor(SystemRoles::ROLE_OWNER), true);

        $blocked = $this->controller('Updates are turned off.')->apply($owner);
        $this->assertSame(409, $blocked->getStatusCode());
        $this->assertStringContainsString('turned off', (string) $blocked->getBody());

        $unknown = $this->controller()->apply($owner);
        $this->assertSame(409, $unknown->getStatusCode());
        $this->assertStringContainsString('not the latest release', (string) $unknown->getBody());
    }

    public function testUpdateStepsStayReachableDuringMaintenance(): void
    {
        $dir = sys_get_temp_dir() . '/bs-maint-' . bin2hex(random_bytes(6));
        mkdir($dir);
        file_put_contents($dir . '/maintenance.lock', '{}');
        $next = new class () implements RequestHandlerInterface {
            public function handle(ServerRequestInterface $request): ResponseInterface
            {
                return new Response(200);
            }
        };
        $middleware = new MaintenanceModeMiddleware($dir);

        try {
            $this->assertSame(200, $middleware->process(new ServerRequest('POST', '/api/v1/system/updates/finalize'), $next)->getStatusCode());
            $this->assertSame(503, $middleware->process(new ServerRequest('GET', '/api/v1/collections'), $next)->getStatusCode());
        } finally {
            unlink($dir . '/maintenance.lock');
            rmdir($dir);
        }
    }
}
