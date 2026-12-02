<?php

declare(strict_types=1);

namespace BsCms\Install;

use BsCms\Database\Connection;
use BsCms\Database\Migrator;
use BsCms\Http\ProblemDetails;
use BsCms\Security\Crypto;
use BsCms\Security\HttpClient;
use BsCms\Security\Random;
use BsCms\Support\Clock;
use BsCms\Support\Json;
use Nyholm\Psr7\Response;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Throwable;

/**
 * Minimal server-rendered HTML installer controller.
 * Enforces:
 * - CSRF token generation and validation on every form.
 * - Standard security headers sent on all responses.
 * - HTML-escaping of all values, errors, and exceptions.
 * - Automatic HTTP private-path self-probe before installation (Mode A / Mode B validation).
 * - Writing app key to storage/keys/app.key (referenced by config.php).
 */
final class InstallerController
{
    private string $rootDir;
    private string $storageDir;

    public function __construct(string $rootDir, string $storageDir)
    {
        $this->rootDir = rtrim(str_replace('\\', '/', $rootDir), '/');
        $this->storageDir = rtrim(str_replace('\\', '/', $storageDir), '/');
    }

    public function isInstalled(): bool
    {
        return is_file($this->storageDir . '/installed.lock');
    }

    /**
     * Dispatch installer steps.
     */
    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        if ($this->isInstalled()) {
            return $this->htmlResponse(404, InstallerViews::errorPage('Already Installed', '<strong>BS CMS is already installed on this host.</strong>', '/admin', 4, 'Open the dashboard'));
        }

        $expectedToken = $this->expectedSetupToken();
        if ($expectedToken !== '' && !$this->hasSetupToken($request, $expectedToken)) {
            return $this->tokenRequired($request);
        }

        $response = $this->route($request);

        // Remember a valid token, so the wizard's links and forms keep working after "?token=…".
        if ($expectedToken !== '') {
            $secure = $request->getUri()->getScheme() === 'https' ? '; Secure' : '';
            $response = $response->withAddedHeader('Set-Cookie', 'bs_install_token=' . rawurlencode($expectedToken) . '; Path=/; HttpOnly; SameSite=Strict' . $secure);
        }

        return $response;
    }

    private function route(ServerRequestInterface $request): ResponseInterface
    {
        $path = rtrim($request->getUri()->getPath(), '/');
        $method = $request->getMethod();

        if ($path === '' && $method === 'GET') {
            return new Response(302, ['Location' => '/install', 'Cache-Control' => 'no-store']);
        }

        if ($path === '/install' || $path === '/install/requirements') {
            return $this->showRequirements($request);
        }

        if ($path === '/install/database') {
            return $method === 'POST' ? $this->processDatabase($request) : $this->showDatabase($request);
        }

        if ($path === '/install/execute' && $method === 'POST') {
            return $this->executeInstallation($request);
        }

        return $this->htmlResponse(404, InstallerViews::errorPage('Page Not Found', '<strong>There is no setup page at this address.</strong>', '/install', 1, 'Start setup'));
    }

    public function showRequirements(ServerRequestInterface $request): ResponseInterface
    {
        $checks = Requirements::check($this->storageDir, $request->getUri()->getScheme() === 'https');

        return $this->htmlResponse(200, InstallerViews::requirements($checks));
    }

    /**
     * @param array<string, mixed> $submitted values to keep after a failed attempt (never the password)
     */
    public function showDatabase(ServerRequestInterface $request, array $submitted = [], string $error = '', string $errorHint = '', int $status = 200): ResponseInterface
    {
        $isHttps = $request->getUri()->getScheme() === 'https';
        if (!Requirements::check($this->storageDir, $isHttps)['can_install']) {
            return new Response(302, ['Location' => '/install', 'Cache-Control' => 'no-store']);
        }

        $uri = $request->getUri();
        $scheme = $uri->getScheme() !== '' ? $uri->getScheme() : 'http';
        $siteUrl = $scheme . '://' . ($uri->getHost() !== '' ? $uri->getHost() : 'localhost');
        $port = $uri->getPort();
        if ($port !== null && !(($scheme === 'http' && $port === 80) || ($scheme === 'https' && $port === 443))) {
            $siteUrl .= ':' . $port;
        }

        $cliPhp = Requirements::detectCliPhpBinary();
        $values = [
            'site_url' => $siteUrl,
            'db_host' => '127.0.0.1',
            'db_port' => '3306',
            'db_name' => '',
            'db_user' => '',
            'db_prefix' => 'bs_',
            'cli_php' => $cliPhp['path'],
        ];
        foreach (array_keys($values) as $key) {
            if (isset($submitted[$key]) && is_scalar($submitted[$key])) {
                $values[$key] = (string) $submitted[$key];
            }
        }

        [$csrfToken, $csrfCookie] = $this->issueCsrfToken($request);

        return $this->htmlResponse($status, InstallerViews::database($csrfToken, $values, $cliPhp, $error, $errorHint), [
            'Set-Cookie' => $this->buildCsrfCookieHeader($csrfCookie, $isHttps),
        ]);
    }

    public function processDatabase(ServerRequestInterface $request): ResponseInterface
    {
        /** @var array<string, string> $body */
        $body = (array) $request->getParsedBody();

        // 1. Verify CSRF & Same-Origin
        $csrfError = $this->verifyCsrf($request, $body['_csrf'] ?? null);
        if ($csrfError !== null) {
            return $csrfError;
        }

        // 2. Perform automated private-path probe
        $probeResult = $this->probePrivatePaths($request);
        if (!$probeResult['passed']) {
            $exposedList = '<ul>';
            foreach ($probeResult['exposed'] as $exposedPath) {
                $exposedList .= '<li><code>' . htmlspecialchars($exposedPath) . '</code></li>';
            }
            $exposedList .= '</ul>';
            return $this->htmlResponse(403, InstallerViews::errorPage(
                'Private Files Exposed',
                '<strong>Private files can be reached over the web, so setup cannot continue.</strong>' . $exposedList . '<p>Point your document root to <code>public/</code>, or apply the hardened <code>.htaccess</code>.</p>'
            ));
        }

        $host = trim((string) ($body['db_host'] ?? '127.0.0.1'));
        $port = (int) ($body['db_port'] ?? 3306);
        $dbname = trim((string) ($body['db_name'] ?? ''));
        $user = (string) ($body['db_user'] ?? '');
        $pass = (string) ($body['db_password'] ?? '');
        $prefix = (string) ($body['db_prefix'] ?? 'bs_');
        $cliPhp = trim((string) ($body['cli_php'] ?? 'php'));
        $siteUrl = trim((string) ($body['site_url'] ?? 'http://localhost'));

        try {
            $prefix = Connection::validatePrefix($prefix);
            $this->validateInstallDatabaseInputs($host, $port, $dbname, $siteUrl, $cliPhp);

            $conn = new Connection([
                'host' => $host,
                'port' => $port,
                'database' => $dbname,
                'username' => $user,
                'password' => $pass,
                'prefix' => $prefix,
            ]);

            // Test privileges: CREATE and DROP table
            $testTable = $conn->prefixTable('install_test');
            $conn->getPdo()->exec("CREATE TABLE IF NOT EXISTS `{$testTable}` (`id` INT) ENGINE=InnoDB;");
            $conn->getPdo()->exec("DROP TABLE IF EXISTS `{$testTable}`;");
        } catch (\InvalidArgumentException $e) {
            return $this->showDatabase($request, $body, 'Please check the form', $e->getMessage(), 400);
        } catch (Throwable $e) {
            return $this->showDatabase($request, $body, 'Could not connect to the database', $this->databaseHint($e->getMessage()), 400);
        }

        // Store credentials server-side in a short-lived temp file (never echo password back to HTML)
        $tmpDir = $this->storageDir . '/tmp';
        if (!is_dir($tmpDir)) {
            @mkdir($tmpDir, 0700, true);
        }
        $stageData = [
            'db_host' => $host,
            'db_port' => $port,
            'db_name' => $dbname,
            'db_user' => $user,
            'db_password' => $pass,
            'db_prefix' => $prefix,
            'cli_php' => $cliPhp,
            'site_url' => $siteUrl,
            'created_at' => time(),
        ];
        file_put_contents($tmpDir . '/install_stage.tmp', Json::encode($stageData), LOCK_EX);
        @chmod($tmpDir . '/install_stage.tmp', 0600);

        return $this->ownerScreen($request, '', '', [
            'Server' => $conn->getServerType() . ' ' . $conn->getServerVersion(),
            'Database' => $dbname,
            'Site' => $siteUrl,
        ]);
    }

    private function databaseHint(string $message): string
    {
        return match (true) {
            str_contains($message, '[1045]') => 'The database user or password was not accepted. Check both in your hosting panel.',
            str_contains($message, '[1049]') => 'There is no database with that name. Create it in your hosting panel first.',
            str_contains($message, '[1044]') => 'This user has no access to that database. Add the user to the database with all privileges.',
            str_contains($message, '[2002]') => 'The database server did not answer. Check the host and port; try "localhost".',
            str_contains($message, '[1142]') => 'This user may not create tables. Give it all privileges on the database.',
            default => $message,
        };
    }

    /** @param array<string, string> $summary */
    private function ownerScreen(ServerRequestInterface $request, string $name, string $email, array $summary = [], string $error = '', int $status = 200): ResponseInterface
    {
        [$csrfToken, $csrfCookie] = $this->issueCsrfToken($request);

        return $this->htmlResponse($status, InstallerViews::owner($csrfToken, $name, $email, $summary, $error), [
            'Set-Cookie' => $this->buildCsrfCookieHeader($csrfCookie, $request->getUri()->getScheme() === 'https'),
        ]);
    }

    /** Browsers get the form back with the problem; other clients get problem details. */
    private function ownerError(ServerRequestInterface $request, string $name, string $email, string $message): ResponseInterface
    {
        if (str_contains($request->getHeaderLine('Accept'), 'text/html')) {
            return $this->ownerScreen($request, $name, $email, [], $message, 400);
        }

        return ProblemDetails::create(400, 'Bad Request', $message)->toResponse();
    }

    public function executeInstallation(ServerRequestInterface $request): ResponseInterface
    {
        /** @var array<string, string> $body */
        $body = (array) $request->getParsedBody();

        // 1. Verify CSRF & Same-Origin
        $csrfError = $this->verifyCsrf($request, $body['_csrf'] ?? null);
        if ($csrfError !== null) {
            return $csrfError;
        }

        // 2. Perform automated private-path probe again to guarantee safety
        $probeResult = $this->probePrivatePaths($request);
        if (!$probeResult['passed']) {
            return $this->htmlResponse(403, InstallerViews::errorPage('Security Probe Failed', '<strong>Private paths are exposed over the web. Installation stopped.</strong>'));
        }

        // Validate owner inputs
        $ownerName = trim($body['owner_name'] ?? '');
        $ownerEmail = trim($body['owner_email'] ?? '');
        $ownerPassword = (string) ($body['owner_password'] ?? '');

        if ($ownerName === '') {
            return $this->ownerError($request, $ownerName, $ownerEmail, 'Owner name cannot be empty.');
        }
        if (!filter_var($ownerEmail, FILTER_VALIDATE_EMAIL)) {
            return $this->ownerError($request, $ownerName, $ownerEmail, 'A valid owner email address is required.');
        }

        $hasher = new \BsCms\Auth\PasswordHasher();
        $policyViolation = $hasher->validatePolicy($ownerPassword);
        if ($policyViolation !== null) {
            return $this->ownerError($request, $ownerName, $ownerEmail, $policyViolation);
        }
        if (isset($body['owner_password_confirm']) && $body['owner_password_confirm'] !== $ownerPassword) {
            return $this->ownerError($request, $ownerName, $ownerEmail, 'The passwords do not match.');
        }

        // Read staging data from short-lived server-side file
        $stageFile = $this->storageDir . '/tmp/install_stage.tmp';
        if (!is_file($stageFile)) {
            if (str_contains($request->getHeaderLine('Accept'), 'text/html')) {
                return $this->htmlResponse(400, InstallerViews::errorPage('Session Expired', '<strong>Please enter your database details again.</strong>', '/install/database', 3, 'Back to database'));
            }

            return ProblemDetails::create(
                400,
                'Bad Request',
                'Installation session expired. Please return to /install and configure the database again.'
            )->toResponse();
        }

        /** @var array{db_host: string, db_port: int, db_name: string, db_user: string, db_password: string, db_prefix: string, cli_php: string, site_url: string} $stageData */
        $stageData = Json::decode((string) file_get_contents($stageFile));
        @unlink($stageFile);

        try {
            $stageData['db_prefix'] = Connection::validatePrefix((string) $stageData['db_prefix']);
            $this->validateInstallDatabaseInputs(
                (string) $stageData['db_host'],
                (int) $stageData['db_port'],
                (string) $stageData['db_name'],
                (string) $stageData['site_url'],
                (string) $stageData['cli_php']
            );

            // 3. Generate app key and write to storage/keys/app.key
            $keysDir = $this->storageDir . '/keys';
            if (!is_dir($keysDir)) {
                @mkdir($keysDir, 0700, true);
            }
            $appKey = Crypto::generateKey();
            file_put_contents($keysDir . '/app.key', $appKey);
            @chmod($keysDir . '/app.key', 0600);

            // 4. Write storage/config.php
            $config = [
                'database' => [
                    'host' => $stageData['db_host'],
                    'port' => (int) $stageData['db_port'],
                    'database' => $stageData['db_name'],
                    'username' => $stageData['db_user'],
                    'password' => $stageData['db_password'],
                    'prefix' => $stageData['db_prefix'],
                ],
                'app' => [
                    'key_file' => 'keys/app.key',
                    'key' => $appKey,
                    'url' => $stageData['site_url'],
                    'public_url' => $stageData['site_url'],
                    'environment' => 'production',
                    'debug' => false,
                    'cli_php' => $stageData['cli_php'],
                ],
            ];

            $configContent = "<?php\n\ndeclare(strict_types=1);\n\nreturn " . var_export($config, true) . ";\n";
            file_put_contents($this->storageDir . '/config.php', $configContent);
            @chmod($this->storageDir . '/config.php', 0600);

            // 5. Connect and run migrations
            $conn = new Connection($config['database']);
            $migrator = new Migrator($conn);
            $migrator->registerNamespace('core', $this->rootDir . '/migrations');
            $migrator->migrate();

            // 5b. Seed built-in collections from core/resources/schema
            $schemaDir = $this->rootDir . '/resources/schema';
            if (is_dir($schemaDir)) {
                $cacheFile = $this->storageDir . '/cache/schema.php';
                $registry = new \BsCms\Schema\CollectionRegistry($conn, $cacheFile);
                $registry->invalidate();
                $fieldTypeRegistry = new \BsCms\Schema\FieldTypeRegistry();
                $planner = new \BsCms\Schema\SchemaPlanner($conn, $registry, $fieldTypeRegistry);
                $lock = new \BsCms\Schema\SchemaLock($conn);
                $applier = new \BsCms\Schema\SchemaApplier($conn, $registry, $lock);

                $schemaFiles = glob($schemaDir . '/*.json') ?: [];
                foreach ($schemaFiles as $file) {
                    $content = (string) file_get_contents($file);
                    $target = json_decode($content, true);
                    if (is_array($target) && !empty($target['handle'])) {
                        $plan = $planner->plan($target);
                        if (!empty($plan->changes) || !empty($plan->sqlStatements)) {
                            $applier->apply($plan, $target, null, 'installer');
                        }
                    }
                }

                // Seed built-in taxonomies
                $taxFile = $this->rootDir . '/resources/taxonomies.json';
                if (is_file($taxFile)) {
                    $taxContent = (string) file_get_contents($taxFile);
                    $taxonomies = json_decode($taxContent, true);
                    if (is_array($taxonomies)) {
                        $taxRepo = new \BsCms\Taxonomy\TaxonomyRepository($conn);
                        $termRepo = new \BsCms\Taxonomy\TermRepository($conn);

                        foreach ($taxonomies as $taxData) {
                            if (!is_array($taxData) || empty($taxData['handle'])) {
                                continue;
                            }
                            $taxHandle = (string) $taxData['handle'];
                            $existing = $taxRepo->findByHandle($taxHandle);
                            if ($existing === null) {
                                $created = $taxRepo->create($taxData);
                                $taxId = (string) $created['id'];
                            } else {
                                $taxId = (string) $existing['id'];
                            }

                            if (!empty($taxData['default_term']) && is_array($taxData['default_term'])) {
                                $defaultTerm = $taxData['default_term'];
                                $termSlug = (string) ($defaultTerm['slug'] ?? 'uncategorized');
                                $existingTerm = $termRepo->findBySlug($taxId, $termSlug);
                                if ($existingTerm === null) {
                                    $termRepo->create($taxId, $defaultTerm);
                                }
                            }
                        }
                    }
                }
            }

            // 6. Create Owner User & Assign Owner Role
            $userRepo = new \BsCms\Users\UserRepository($conn);
            $roleRepo = new \BsCms\Users\RoleRepository($conn);

            $ownerRole = $roleRepo->findByHandle('owner');
            if ($ownerRole === null) {
                throw new \RuntimeException("Seeded 'owner' role not found after migrations.");
            }

            $ownerId = $userRepo->create([
                'email' => $ownerEmail,
                'password_hash' => $hasher->hash($ownerPassword),
                'name' => $ownerName,
                'status' => 'active',
                'email_verified_at' => null, // Email verification skipped until SMTP configured; banner shown
            ], [$ownerRole['id']]);

            // Record audit entry for installation
            $auditLogger = new \BsCms\Audit\AuditLogger($conn);
            $auditLogger->record(
                actor: \BsCms\Auth\Actor::system(),
                action: 'user.created',
                subject: 'user',
                summary: "Initial owner account created during installation: {$ownerEmail}",
                subjectId: $ownerId
            );

            // 7. Write installed.lock
            file_put_contents($this->storageDir . '/installed.lock', Clock::sql(Clock::now()));

            // Clean up install CSRF & setup token artifacts
            @unlink($this->storageDir . '/install_csrf.tmp');
            @unlink($this->storageDir . '/install_csrf.secret');
            @unlink($this->storageDir . '/install.token');

            // 8. Show completion screen with cron command and owner confirmation
            $cronLine = "* * * * * {$config['app']['cli_php']} {$this->rootDir}/bin/bs jobs:run >> /dev/null 2>&1";

            return $this->htmlResponse(200, InstallerViews::finish($ownerEmail, $cronLine));

        } catch (Throwable $e) {
            $msg = htmlspecialchars($e->getMessage());
            $hint = (strpos($e->getMessage(), '1062') !== false)
                ? '<p>The owner email or data already exists from a previous installation. Reuse the original owner account or choose a different email address.</p>'
                : '<p>If an earlier attempt left partial data, use an empty database (or drop its tables) and run setup again.</p>';
            return $this->htmlResponse(500, InstallerViews::errorPage(
                'Installation Failed',
                '<strong>' . $msg . '</strong>' . $hint,
                '/install/database',
                3
            ));
        }
    }

    /**
     * Run HTTP probe checking private paths.
     *
     * @return array{passed: bool, exposed: list<string>}
     */
    public function probePrivatePaths(ServerRequestInterface $request): array
    {
        $uri = $request->getUri();
        $scheme = $uri->getScheme() !== '' ? $uri->getScheme() : 'http';
        $host = $uri->getHost() !== '' ? $uri->getHost() : '127.0.0.1';
        $port = $uri->getPort();
        $base = $scheme . '://' . $host . ($port !== null ? ':' . $port : '');

        $paths = ['/storage/.probe', '/config/app.php', '/vendor/autoload.php', '/.env'];
        $exposed = [];

        // Write temporary probe file into storage
        $probeFile = $this->storageDir . '/.probe';
        file_put_contents($probeFile, 'bs_cms_probe_test');

        try {
            // Check each path
            $client = new HttpClient(2, 4096, 0);
            foreach ($paths as $path) {
                try {
                    $url = $base . $path;
                    $resp = $client->get($url);
                    if ($resp['status'] === 200) {
                        $exposed[] = $path;
                    }
                } catch (Throwable $e) {
                    // Refused or blocked confirms path is not reachable
                }
            }
        } finally {
            @unlink($probeFile);
        }

        return [
            'passed' => empty($exposed),
            'exposed' => $exposed,
        ];
    }

    private function expectedSetupToken(): string
    {
        $envToken = getenv('BS_INSTALL_TOKEN');
        if (is_string($envToken) && trim($envToken) !== '') {
            return trim($envToken);
        }
        if (isset($_ENV['BS_INSTALL_TOKEN']) && is_string($_ENV['BS_INSTALL_TOKEN']) && trim($_ENV['BS_INSTALL_TOKEN']) !== '') {
            return trim($_ENV['BS_INSTALL_TOKEN']);
        }
        $tokenFile = $this->storageDir . '/install.token';

        return is_file($tokenFile) ? trim((string) file_get_contents($tokenFile)) : '';
    }

    private function hasSetupToken(ServerRequestInterface $request, string $expected): bool
    {
        $body = (array) ($request->getParsedBody() ?? []);
        $candidates = [
            $request->getHeaderLine('X-Install-Token'),
            $request->getQueryParams()['token'] ?? null,
            $body['_setup_token'] ?? null,
            $request->getCookieParams()['bs_install_token'] ?? null,
        ];
        // Any one matching source is enough: a stale cookie must not defeat a correct link.
        foreach ($candidates as $provided) {
            if (is_string($provided) && $provided !== '' && hash_equals($expected, $provided)) {
                return true;
            }
        }

        return false;
    }

    private function tokenRequired(ServerRequestInterface $request): ResponseInterface
    {
        $detail = 'A valid setup token (X-Install-Token or ?token=) is required to access the installer.';
        if (str_contains($request->getHeaderLine('Accept'), 'text/html')) {
            return $this->htmlResponse(403, InstallerViews::errorPage(
                'Setup Token Required',
                '<strong>' . htmlspecialchars($detail) . '</strong><p>Open <code>/install?token=YOUR-TOKEN</code>. The token is in <code>storage/install.token</code>.</p>',
                '/install',
                1
            ));
        }

        return ProblemDetails::create(403, 'Forbidden', $detail, 'https://errors.bscms.org/forbidden')->toResponse();
    }

    private function validateInstallDatabaseInputs(string $host, int $port, string $dbname, string $siteUrl, string $cliPhp): void
    {
        if ($host === '' || !preg_match('/^[a-zA-Z0-9._:\[\]-]{1,255}$/', $host)) {
            throw new \InvalidArgumentException('Invalid database host format.');
        }
        if ($port < 1 || $port > 65535) {
            throw new \InvalidArgumentException('Database port must be between 1 and 65535.');
        }
        if ($dbname === '' || !preg_match('/^[a-zA-Z0-9_.-]{1,64}$/', $dbname)) {
            throw new \InvalidArgumentException('Invalid database name format.');
        }
        $parsedUrl = parse_url($siteUrl);
        if (!is_array($parsedUrl) || !in_array(strtolower((string) ($parsedUrl['scheme'] ?? '')), ['http', 'https'], true) || empty($parsedUrl['host'])) {
            throw new \InvalidArgumentException('Site URL must be a valid http:// or https:// URL.');
        }
        if ($cliPhp !== '' && preg_match('/[\x00-\x1f\x7f]/', $cliPhp)) {
            throw new \InvalidArgumentException('CLI PHP binary path contains invalid control characters.');
        }
    }

    private function getOrCreateCsrfSecret(): string
    {
        $secretFile = $this->storageDir . '/install_csrf.secret';
        if (is_file($secretFile)) {
            $secret = trim((string) file_get_contents($secretFile));
            if ($secret !== '') {
                return $secret;
            }
        }

        $secret = Random::hex(32);
        file_put_contents($secretFile, $secret, LOCK_EX);
        @chmod($secretFile, 0600);
        return $secret;
    }

    /**
     * Issue a per-browser-client HMAC-bound CSRF token pair: [hiddenFormToken, cookieNonce].
     *
     * @return array{0: string, 1: string}
     */
    private function issueCsrfToken(ServerRequestInterface $request): array
    {
        $cookies = $request->getCookieParams();
        $nonce = isset($cookies['bs_install_csrf']) && is_string($cookies['bs_install_csrf']) && preg_match('/^[a-f0-9]{32,64}$/', $cookies['bs_install_csrf'])
            ? $cookies['bs_install_csrf']
            : Random::hex(16);

        $secret = $this->getOrCreateCsrfSecret();
        $token = hash_hmac('sha256', $nonce, $secret);
        return [$token, $nonce];
    }

    private function buildCsrfCookieHeader(string $nonce, bool $isHttps): string
    {
        return 'bs_install_csrf=' . $nonce . '; Path=/install; HttpOnly; SameSite=Strict' . ($isHttps ? '; Secure' : '');
    }

    private function verifyCsrf(ServerRequestInterface $request, ?string $submittedToken): ?ResponseInterface
    {
        $origin = $request->getHeaderLine('Origin');
        if ($origin !== '') {
            $originHost = parse_url($origin, PHP_URL_HOST);
            $requestHost = $request->getUri()->getHost();
            if ($requestHost !== '' && is_string($originHost) && strcasecmp($originHost, $requestHost) !== 0) {
                return ProblemDetails::create(
                    403,
                    'Forbidden',
                    'Cross-origin installer requests are forbidden.',
                    'https://errors.bscms.org/forbidden'
                )->toResponse();
            }
        }

        $cookies = $request->getCookieParams();
        $nonce = isset($cookies['bs_install_csrf']) && is_string($cookies['bs_install_csrf']) ? $cookies['bs_install_csrf'] : '';
        $secretFile = $this->storageDir . '/install_csrf.secret';
        $secret = is_file($secretFile) ? trim((string) file_get_contents($secretFile)) : '';

        if (
            $nonce === ''
            || $secret === ''
            || $submittedToken === null
            || $submittedToken === ''
            || !hash_equals(hash_hmac('sha256', $nonce, $secret), $submittedToken)
        ) {
            return \BsCms\Http\ProblemDetails::create(
                403,
                'Forbidden',
                'Invalid or missing CSRF token. Please refresh the setup page and try again.',
                'https://errors.bscms.org/forbidden'
            )->toResponse();
        }
        return null;
    }

    /**
     * @param array<string, string> $extraHeaders
     */
    private function htmlResponse(int $status, string $html, array $extraHeaders = []): ResponseInterface
    {
        $headers = array_merge([
            'Content-Type' => 'text/html; charset=utf-8',
            'Cache-Control' => 'no-store',
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'DENY',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=()',
            'X-Robots-Tag' => 'noindex, nofollow',
        ], $extraHeaders);
        $resp = new Response($status, $headers);
        $resp->getBody()->write($html);
        return $resp;
    }
}
