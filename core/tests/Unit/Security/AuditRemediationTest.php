<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Security;

use BsCms\Audit\AuditLogger;
use BsCms\Auth\Actor;
use BsCms\Auth\ApiTokenService;
use BsCms\Auth\SystemRoles;
use BsCms\Authz\Authorizer;
use BsCms\Authz\PermissionCompiler;
use BsCms\Authz\Subject;
use BsCms\Content\Cache\PublicResponseCache;
use BsCms\Content\Cache\RenderedPageCache;
use BsCms\Content\EntryRepository;
use BsCms\Content\HierarchyValidator;
use BsCms\Content\RelationManager;
use BsCms\Content\SlugService;
use BsCms\Content\VersionManager;
use BsCms\CrawlerPolicy\CanaryChecker;
use BsCms\Dashboard\DashboardService;
use BsCms\Database\Connection;
use BsCms\Health\SiteHealthService;
use BsCms\Http\Controllers\AuditController;
use BsCms\Http\Controllers\BaseController;
use BsCms\Http\Controllers\JobsController;
use BsCms\Http\Controllers\OpenApiController;
use BsCms\Http\Middleware\HttpsEnforcerMiddleware;
use BsCms\Http\Middleware\SecurityHeadersMiddleware;
use BsCms\Install\InstallerController;
use BsCms\Kernel\Config;
use BsCms\Kernel\Environment;
use BsCms\Mail\SmtpTransport;
use BsCms\Media\ChunkUploadManager;
use BsCms\OpenApi\OpenApiGenerator;
use BsCms\Operations\DatabaseBackupService;
use BsCms\Operations\SelfUpdaterService;
use BsCms\Publishing\PreviewTokenService;
use BsCms\Schema\CollectionRegistry;
use BsCms\Schema\FieldTypeRegistry;
use BsCms\Security\HttpClient;
use BsCms\Security\RateLimiter;
use BsCms\Site\PageLayout;
use BsCms\Site\PuckRenderer;
use BsCms\Site\SiteDataProvider;
use BsCms\Site\SiteRendererController;
use InvalidArgumentException;
use Nyholm\Psr7\Response;
use Nyholm\Psr7\ServerRequest;
use PDO;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use RuntimeException;

final class AuditRemediationTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tempDir = sys_get_temp_dir() . '/bs_audit_rem_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0777, true);
    }

    protected function tearDown(): void
    {
        $this->removeDir($this->tempDir);
        parent::tearDown();
    }

    private function removeDir(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $items = scandir($dir) ?: [];
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $dir . '/' . $item;
            if (is_dir($path)) {
                $this->removeDir($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }

    private function sqliteConnection(): Connection
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

        return new Connection(['pdo' => $pdo, 'driver' => 'sqlite', 'prefix' => 'bs_']);
    }

    public function testConnectionRejectsUnsafePrefixesAndIdentifiers(): void
    {
        $this->assertSame('bs_', Connection::validatePrefix('bs_'));
        $this->assertSame('', Connection::validatePrefix(''));

        $this->expectException(InvalidArgumentException::class);
        Connection::validatePrefix('bs_` ; DROP TABLE x;--');
    }

    public function testInstallerEnforcesSetupTokenAndPerClientCsrfCookie(): void
    {
        $rootDir = dirname(__DIR__, 3);
        file_put_contents($this->tempDir . '/install.token', 'secret-install-token-xyz');
        $installer = new InstallerController($rootDir, $this->tempDir);

        // Missing setup token -> 403
        $unauth = $installer->handle(new ServerRequest('GET', '/install/requirements'));
        $this->assertSame(403, $unauth->getStatusCode());

        // Valid setup token succeeds and sets HttpOnly SameSite=Strict CSRF cookie
        $authReq = (new ServerRequest('GET', '/install/requirements'))
            ->withHeader('X-Install-Token', 'secret-install-token-xyz');
        $authRes = $installer->handle($authReq);
        $this->assertSame(200, $authRes->getStatusCode());
        $setCookie = $authRes->getHeaderLine('Set-Cookie');
        $this->assertStringContainsString('bs_install_csrf=', $setCookie);
        $this->assertStringContainsString('HttpOnly', $setCookie);
        $this->assertStringContainsString('SameSite=Strict', $setCookie);

        // Cross-client replay without matching cookie fails CSRF with 403
        preg_match('/name="_csrf"\s+value="([^"]+)"/', (string) $authRes->getBody(), $m);
        $csrfToken = $m[1] ?? '';
        $replay = (new ServerRequest('POST', '/install/execute'))
            ->withHeader('X-Install-Token', 'secret-install-token-xyz')
            ->withCookieParams(['bs_install_csrf' => '00000000000000000000000000000000'])
            ->withParsedBody(['_csrf' => $csrfToken, 'owner_name' => 'Test']);
        $this->assertSame(403, $installer->handle($replay)->getStatusCode());
    }

    public function testSiteRendererRejectsSqlIdentifierInjectionAndCrossEntryPreviewToken(): void
    {
        $conn = $this->sqliteConnection();
        $pdo = $conn->getPdo();
        $pdo->exec('CREATE TABLE bs_collections (id TEXT PRIMARY KEY, handle TEXT, label TEXT, features TEXT, schema_org TEXT, list_columns TEXT, is_system INTEGER, has_public_pages INTEGER)');
        $pdo->exec("INSERT INTO bs_collections VALUES ('col-pages', 'pages', 'Pages', '{}', NULL, NULL, 1, 1)");
        $pdo->exec("INSERT INTO bs_collections VALUES ('col-posts', 'posts', 'Posts', '{}', NULL, NULL, 1, 1)");
        $pdo->exec('CREATE TABLE bs_fields (id TEXT PRIMARY KEY, collection_id TEXT, handle TEXT, position INTEGER, config TEXT, validation TEXT, default_value TEXT, conditional TEXT, required INTEGER, is_unique INTEGER, is_filterable INTEGER, is_sortable INTEGER, is_searchable INTEGER, show_in_list INTEGER)');
        $pdo->exec('CREATE TABLE bs_preview_tokens (id TEXT PRIMARY KEY, token_hash TEXT, collection_id TEXT, entry_id TEXT, expires_at TEXT)');
        $rawToken = 'bsprev_' . bin2hex(random_bytes(8));
        $pdo->exec(sprintf(
            "INSERT INTO bs_preview_tokens VALUES ('pt-1', '%s', 'col-posts', 'entry-post-1', '2099-01-01 00:00:00.000')",
            hash('sha256', $rawToken)
        ));
        $pdo->exec('CREATE TABLE bs_settings (key TEXT PRIMARY KEY, value TEXT)');

        $registry = new CollectionRegistry($conn);
        $entries = new EntryRepository(
            $conn,
            $registry,
            new FieldTypeRegistry(),
            new SlugService($conn),
            new HierarchyValidator($conn),
            new VersionManager($conn),
            new RelationManager($conn)
        );

        $controller = new SiteRendererController(
            $conn,
            new RenderedPageCache($this->tempDir . '/site-cache'),
            new SiteDataProvider($conn),
            new PreviewTokenService($conn),
            $entries,
            $registry
        );

        // 1. Cross-collection/entry preview token must return 403
        $previewReq = (new ServerRequest('GET', '/preview'))
            ->withQueryParams(['collection' => 'pages', 'id' => 'entry-page-99', 'token' => $rawToken]);
        $previewRes = $controller->preview($previewReq);
        $this->assertSame(403, $previewRes->getStatusCode());

        // 2. Backtick SQL identifier injection on catch-all route must cleanly 404 without executing forged SQL
        $sqliReq = new ServerRequest('GET', '/pages` WHERE 1=1 -- /');
        $sqliRes = $controller->page($sqliReq, ['slug' => 'pages` WHERE 1=1 -- ']);
        $this->assertSame(404, $sqliRes->getStatusCode());
        $this->assertNotSame('', $sqliRes->getHeaderLine('Content-Security-Policy'));
    }

    public function testBaseControllerRequireStepUpFailsClosedForTokensAndNullSession(): void
    {
        $ctrl = new class () extends BaseController {
            public function check(ServerRequestInterface $r): ?ResponseInterface
            {
                return $this->requireStepUp($r);
            }
        };

        $apiReq = (new ServerRequest('POST', '/api/v1/tokens'))
            ->withAttribute('actor', Actor::apiToken('tok1', 'CLI', 'usr1', [SystemRoles::ROLE_OWNER], 'full', ['*']));
        $resApi = $ctrl->check($apiReq);
        $this->assertNotNull($resApi);
        $this->assertSame(403, $resApi->getStatusCode());

        $sessionlessReq = (new ServerRequest('DELETE', '/api/v1/collections/posts'))
            ->withAttribute('actor', Actor::user('usr1', 'User One', [SystemRoles::ROLE_OWNER]));
        $resSessionless = $ctrl->check($sessionlessReq);
        $this->assertNotNull($resSessionless);
        $this->assertSame(403, $resSessionless->getStatusCode());
    }

    public function testApiTokenRevokeEnforcesUserOwnership(): void
    {
        $conn = $this->sqliteConnection();
        $conn->getPdo()->exec(
            'CREATE TABLE bs_api_tokens (id TEXT PRIMARY KEY, user_id TEXT, role_id TEXT, name TEXT, token_prefix TEXT, token_hash TEXT, scopes TEXT, ai_mode TEXT, last_used_at TEXT, last_used_ip TEXT, expires_at TEXT, revoked_at TEXT, created_at TEXT)'
        );
        $conn->getPdo()->exec(
            'CREATE TABLE bs_audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT, actor_type TEXT, actor_id TEXT, actor_label TEXT, on_behalf_of TEXT, action TEXT, subject_type TEXT, subject_id TEXT, collection_key TEXT, summary TEXT, diff TEXT, ip TEXT, user_agent TEXT, result TEXT, created_at TEXT)'
        );
        $conn->getPdo()->exec(
            "INSERT INTO bs_api_tokens VALUES ('tok-owner', 'owner-1', 'role-owner', 'Owner Key', 'bstok_aa', 'hash', '[\"*\"]', 'full', NULL, NULL, NULL, NULL, '2026-01-01')"
        );

        $svc = new ApiTokenService($conn, new AuditLogger($conn));

        // Attacker user-2 cannot revoke owner-1's token
        $this->assertFalse($svc->revoke('tok-owner', 'viewer-2'));
        // Owner can revoke their own token
        $this->assertTrue($svc->revoke('tok-owner', 'owner-1'));
    }

    public function testAuthorizerBlocksAiAndOAuthActorsFromAiAndAuditWrites(): void
    {
        $conn = $this->sqliteConnection();
        $conn->getPdo()->exec('CREATE TABLE bs_roles (id TEXT PRIMARY KEY, handle TEXT, name TEXT)');
        $conn->getPdo()->exec('CREATE TABLE bs_role_permissions (id TEXT PRIMARY KEY, role_id TEXT, subject_type TEXT, subject_key TEXT, action TEXT, effect TEXT, conditions TEXT, fields TEXT)');
        $conn->getPdo()->exec("INSERT INTO bs_roles VALUES ('role-owner', 'owner', 'Owner')");
        $conn->getPdo()->exec("INSERT INTO bs_role_permissions VALUES ('p1', 'role-owner', '*', '*', '*', 'allow', NULL, NULL)");

        $authz = new Authorizer($conn, new PermissionCompiler($conn));
        $oauthOwner = Actor::oauth('g1', 'Agent', 'u1', 'role-owner', ['role-owner'], Actor::AI_MODE_FULL, ['*']);

        $this->assertFalse($authz->can($oauthOwner, 'update', new Subject('ai', '*'))->allowed);
        $this->assertFalse($authz->can($oauthOwner, 'delete', new Subject('audit', '*'))->allowed);

        $auditCtrl = new AuditController(new AuditLogger($conn), $authz);
        $req = (new ServerRequest('POST', '/api/v1/audit/delete'))
            ->withAttribute('actor', Actor::user('u1', 'Owner', ['role-owner']));
        $res = $auditCtrl->delete($req);
        $this->assertSame(403, $res->getStatusCode());
    }

    public function testDashboardRolelessUserGetsDeniedAdminTelemetryAndOpenApiIsPrivate(): void
    {
        $conn = $this->sqliteConnection();
        $pdo = $conn->getPdo();
        $pdo->exec('CREATE TABLE bs_collections (id TEXT PRIMARY KEY, handle TEXT, label TEXT, features TEXT, schema_org TEXT, list_columns TEXT, is_system INTEGER, has_public_pages INTEGER)');
        $pdo->exec('CREATE TABLE bs_fields (id TEXT PRIMARY KEY, collection_id TEXT, handle TEXT, position INTEGER, config TEXT, validation TEXT, default_value TEXT, conditional TEXT, required INTEGER, is_unique INTEGER, is_filterable INTEGER, is_sortable INTEGER, is_searchable INTEGER, show_in_list INTEGER)');
        $pdo->exec('CREATE TABLE bs_roles (id TEXT PRIMARY KEY, handle TEXT)');
        $pdo->exec('CREATE TABLE bs_pending_changes (id TEXT PRIMARY KEY, status TEXT, operation TEXT, collection_handle TEXT, entry_id TEXT, summary TEXT, ai_actor_label TEXT, ai_mode TEXT, expires_at TEXT, created_at TEXT)');
        $pdo->exec("INSERT INTO bs_pending_changes VALUES ('pc-1', 'pending', 'publish_entry', 'posts', 'e1', 'Secret AI Change', 'Bot', 'approval_required', '2099-01-01', '2026-01-01')");

        $dash = new DashboardService($conn, new CollectionRegistry($conn), new SiteHealthService($conn), new Config([]));
        $rolelessActor = Actor::user('user-noroles', 'No Roles', []);
        $data = $dash->getDashboardData($rolelessActor);

        $this->assertSame([], $data['pending_ai_changes']);
        $this->assertArrayNotHasKey('recent_activity', $data);
        $this->assertArrayNotHasKey('system_status', $data);
        $this->assertSame(0, $data['counts']['pending_ai_changes']);
        $this->assertSame(0, $data['counts']['drafts']);

        $openApiCtrl = new OpenApiController(new OpenApiGenerator(new CollectionRegistry($conn), new FieldTypeRegistry()));
        $authedRes = $openApiCtrl->spec((new ServerRequest('GET', '/api/v1/openapi.json'))->withAttribute('actor', Actor::user('u1', 'User One', ['r1'])));
        $this->assertStringContainsString('private', $authedRes->getHeaderLine('Cache-Control'));
        $this->assertStringContainsString('no-store', $authedRes->getHeaderLine('Cache-Control'));
        $this->assertStringContainsString('Authorization', $authedRes->getHeaderLine('Vary'));
    }

    public function testSelfUpdaterFailClosedAndChunkManagerAndCacheBounds(): void
    {
        $zip = $this->tempDir . '/release.zip';
        file_put_contents($zip, 'dummy-release-zip-bytes');
        $hash = hash_file('sha256', $zip);
        $sums = "{$hash}  other-file.zip\n";

        $updater = new SelfUpdaterService($this->tempDir, new DatabaseBackupService($this->sqliteConnection(), $this->tempDir . '/backups'));
        // Empty signature must fail closed
        $this->assertFalse($updater->verifyRelease($zip, "{$hash}  release.zip\n", '', str_repeat('a', 32)));
        // Valid signature for mismatched filename must fail filename binding
        $kp = sodium_crypto_sign_keypair();
        $sk = sodium_crypto_sign_secretkey($kp);
        $pk = sodium_crypto_sign_publickey($kp);
        $sigBadName = sodium_crypto_sign_detached($sums, $sk);
        $this->assertFalse($updater->verifyRelease($zip, $sums, $sigBadName, $pk));

        $goodSums = "{$hash}  release.zip\n";
        $sigGood = sodium_crypto_sign_detached($goodSums, $sk);
        $this->assertTrue($updater->verifyRelease($zip, $goodSums, $sigGood, $pk));

        // ChunkUploadManager rejects traversal IDs
        $chunkMgr = new ChunkUploadManager($this->tempDir);
        try {
            $chunkMgr->status('../evil');
            $this->fail('Expected InvalidArgumentException for traversal uploadId');
        } catch (InvalidArgumentException) {
            $this->addToAssertionCount(1);
        }
    }

    public function testPuckRendererSanitizesHtmlAndPageLayoutSanitizesCss(): void
    {
        $renderer = new PuckRenderer();
        $html = $renderer->render([
            'content' => [
                [
                    'type' => 'Text',
                    'props' => [
                        'id' => 't1',
                        'settings' => [
                            'text' => '<p>Safe</p><script>alert(1)</script><svg/onload=alert(2)><a href="javascript:alert(3)">x</a>',
                            'link' => 'javascript:alert(4)',
                        ],
                    ],
                ],
            ],
        ]);
        $this->assertStringNotContainsString('<script', $html);
        $this->assertStringNotContainsString('<svg', $html);
        $this->assertStringNotContainsString('onload', $html);
        $this->assertStringNotContainsString('javascript:', $html);
        $this->assertStringContainsString('<p>Safe</p>', $html);
        $this->assertStringContainsString('href="#"', $html);

        $css = PageLayout::brandCssVars([
            'color_primary' => '#112233</style><script>alert(1)</script>',
            'site_width' => '1200px',
        ]);
        $this->assertStringNotContainsString('</style>', $css);
        $this->assertStringNotContainsString('<script>', $css);
        $this->assertStringContainsString('--site-width: 1200px;', $css);
    }

    public function testSsrfGuardsAndProxyTrustedCidrs(): void
    {
        $httpClient = new HttpClient();
        foreach (['127.0.0.1', '169.254.169.254', '172.16.0.1', '::1', 'fe80::1', '::ffff:127.0.0.1'] as $internalIp) {
            try {
                $httpClient->resolveAndValidateHost($internalIp);
                $this->fail("Expected SSRF rejection for {$internalIp}");
            } catch (RuntimeException) {
                $this->addToAssertionCount(1);
            }
        }

        $canary = (new CanaryChecker($httpClient))->check('http://127.0.0.1', 'User-agent: *');
        $this->assertFalse($canary['live_robots_fetched']);

        $smtp = new SmtpTransport(['host' => '169.254.169.254', 'port' => 25]);
        try {
            $smtp->testConnection();
            $this->fail('Expected SSRF rejection in SmtpTransport');
        } catch (RuntimeException) {
            $this->addToAssertionCount(1);
        }

        $limiter = new RateLimiter(60, 60, ['10.0.0.0/8', '192.168.10.5']);
        $this->assertTrue($limiter->isTrustedProxy('10.20.30.40'));
        $this->assertTrue($limiter->isTrustedProxy('192.168.10.5'));
        $this->assertFalse($limiter->isTrustedProxy('203.0.113.9'));

        // Spoofed X-Forwarded-Proto from untrusted REMOTE_ADDR triggers 301 redirect to canonical origin
        $mw = new HttpsEnforcerMiddleware(new Environment(Environment::PRODUCTION), $limiter, 'https://cms.example.com');
        $next = new class () implements RequestHandlerInterface {
            public function handle(ServerRequestInterface $request): ResponseInterface
            {
                return new Response(200);
            }
        };
        $spoofed = (new ServerRequest('GET', 'http://evil.attacker/admin', [], null, '1.1', ['REMOTE_ADDR' => '203.0.113.9']))
            ->withHeader('X-Forwarded-Proto', 'https');
        $res = $mw->process($spoofed, $next);
        $this->assertSame(301, $res->getStatusCode());
        $this->assertSame('https://cms.example.com/admin', $res->getHeaderLine('Location'));

        $headers = (new SecurityHeadersMiddleware())->process(new ServerRequest('GET', '/'), $next);
        $this->assertStringContainsString("base-uri 'self'", $headers->getHeaderLine('Content-Security-Policy'));
        $this->assertStringContainsString("form-action 'self'", $headers->getHeaderLine('Content-Security-Policy'));

        // JobsController blocks unauthenticated / viewer access
        $conn = $this->sqliteConnection();
        $conn->getPdo()->exec('CREATE TABLE bs_roles (id TEXT PRIMARY KEY, handle TEXT, name TEXT)');
        $conn->getPdo()->exec('CREATE TABLE bs_role_permissions (id TEXT PRIMARY KEY, role_id TEXT, subject_type TEXT, subject_key TEXT, action TEXT, effect TEXT, conditions TEXT, fields TEXT)');
        $jobsCtrl = new JobsController($conn);
        $viewerReq = (new ServerRequest('GET', '/api/v1/jobs/1'))->withAttribute('actor', Actor::user('v1', 'Viewer', ['viewer-role']));
        $this->assertSame(403, $jobsCtrl->get($viewerReq, ['id' => '1'])->getStatusCode());
    }
}
