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
            return $this->htmlResponse(404, InstallerViews::errorPage('Already Installed', '<p>BS CMS is already installed on this host.</p><p>You can access the <a style=\'color:var(--primary)\' href=\'/admin\'>admin dashboard</a>.</p>', 404, '/admin', '4'));
        }

        $tokenError = $this->verifySetupToken($request);
        if ($tokenError !== null) {
            return $tokenError;
        }

        $path = $request->getUri()->getPath();
        $method = $request->getMethod();

        if ($path === '/install' || $path === '/install/' || $path === '/install/requirements') {
            return $this->showRequirements($request);
        }

        if ($path === '/install/database' && $method === 'POST') {
            return $this->processDatabase($request);
        }

        if ($path === '/install/execute' && $method === 'POST') {
            return $this->executeInstallation($request);
        }

        return $this->htmlResponse(404, '<h1>404 Not Found</h1>');
    }

    public function showRequirements(ServerRequestInterface $request): ResponseInterface
    {
        $isHttps = $request->getUri()->getScheme() === 'https';
        $checks = Requirements::check($this->storageDir, $isHttps);
        $cliPhp = Requirements::detectCliPhpBinary();
        [$csrfToken, $csrfCookie] = $this->issueCsrfToken($request);
        $extraHeaders = ['Set-Cookie' => $this->buildCsrfCookieHeader($csrfCookie, $isHttps)];
        $uri = $request->getUri();
        $scheme = $uri->getScheme() !== '' ? $uri->getScheme() : 'http';
        $host = $uri->getHost() !== '' ? $uri->getHost() : 'localhost';
        $port = $uri->getPort();
        $defaultUrl = $scheme . '://' . $host;
        if ($port !== null && !(($scheme === 'http' && $port === 80) || ($scheme === 'https' && $port === 443))) {
            $defaultUrl .= ':' . $port;
        }

        $content = '';
        $content .= '<ul class="checklist">';
        $phpPass = $checks['php_version']['status'] === 'pass';
        $content .= '<li><span class="st ' . ($phpPass ? 'pass' : 'fail') . '">' . ($phpPass ? '&#10003;' : '&#10007;') . '</span><span>PHP Version <strong style="color:var(--text)">' . htmlspecialchars($checks['php_version']['current']) . '</strong></span></li>';
        $storW = (bool) $checks['storage_writable']['writable'];
        $content .= '<li><span class="st ' . ($storW ? 'pass' : 'fail') . '">' . ($storW ? '&#10003;' : '&#10007;') . '</span><span>Storage writable <strong style="color:var(--text)">' . ($storW ? 'Yes' : 'No') . '</strong></span></li>';
        foreach ($checks['extensions'] as $ext => $res) {
            $loaded = (bool) $res['loaded'];
            $required = (bool) $res['required'];
            $cls = $loaded ? 'pass' : ($required ? 'fail' : 'warn');
            $mark = $loaded ? '&#10003;' : ($required ? '&#10007;' : '!') ;
            $statusText = $loaded ? 'Loaded' : ($required ? 'Missing (Required)' : 'Missing (Optional)');
            $content .= '<li><span class="st ' . $cls . '">' . $mark . '</span><span>Extension ' . htmlspecialchars($ext) . ' <span style="color:var(--muted)">' . htmlspecialchars($statusText) . '</span>';
            if ($res['hint'] !== null) {
                $content .= '<span class="hint">' . htmlspecialchars($res['hint']) . '</span>';
            }
            $content .= '</span></li>';
        }
        $content .= '</ul>';
        $content .= '<h3>CLI PHP Detection</h3><p style="font-size:.9rem;margin:4px 0 0">Detected PHP binary: <code>' . htmlspecialchars($cliPhp['path']) . '</code> (' . htmlspecialchars($cliPhp['type']) . ')</p>';
        if ($cliPhp['warning'] !== null) {
            $content .= '<p class="warn" style="font-size:.85rem">' . htmlspecialchars($cliPhp['warning']) . '</p>';
        }

        if (!$checks['can_install']) {
            $content .= '<div class="alert error"><strong>Requirements not met</strong><div class="alertbody">Please resolve the issues above, then refresh this page to continue the installation.</div></div>';
            return $this->htmlResponse(200, InstallerViews::shell(1, 'System Requirements', $content), $extraHeaders);
        }

        $form = '<form method="POST" action="/install/database">';
        $form .= '<input type="hidden" name="_csrf" value="' . htmlspecialchars($csrfToken) . '">';
        $form .= '<label>Site URL (Admin &amp; API Base)</label><input name="site_url" value="' . htmlspecialchars($defaultUrl) . '" required>';
        $form .= '<label>Database Host</label><input name="db_host" value="127.0.0.1" required>';
        $form .= '<label>Database Port</label><input name="db_port" value="3306" required>';
        $form .= '<label>Database Name</label><input name="db_name" placeholder="e.g. bs_cms" required>';
        $form .= '<label>Database User</label><input name="db_user" placeholder="e.g. bs_user" required>';
        $form .= '<label>Database Password</label><input type="password" name="db_password">';
        $form .= '<label>Table Prefix</label><input name="db_prefix" value="bs_" required>';
        $form .= '<label>CLI PHP Binary Override</label><input name="cli_php" value="' . htmlspecialchars($cliPhp['path']) . '">';
        $form .= '<div class="actions"><button type="submit" class="btn">Verify Database &amp; Continue &rarr;</button></div>';
        $form .= '</form>';
        $content .= '<h2>Site &amp; Database Configuration</h2>';
        $content .= $form;

        $bodyEnd = '<script>'
            . 'var f = document.querySelector("form");'
            . 'if (f) { f.addEventListener("submit", function() {'
            . '  var b = f.querySelector("button[type=submit]");'
            . '  if (b) { b.disabled = true; b.innerHTML = "<span class=spin></span> Verifying database connection..."; }'
            . '}); }'
            . '</script>';

        return $this->htmlResponse(200, InstallerViews::shell(2, 'Site & Database Configuration', $content, ['bodyEnd' => $bodyEnd]), $extraHeaders);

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
                '<p>The automated private-path probe discovered that private files are accessible via HTTP. Installation cannot proceed until private directories are protected.</p>' . $exposedList . '<p>Point your document root to <code>public/</code> (Mode A) or apply the Mode B hardened <code>.htaccess</code>.</p>',
                403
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
        } catch (Throwable $e) {
            $msg = htmlspecialchars($e->getMessage());
            return $this->htmlResponse(400, "<h1>Database Connection Failed</h1><p>{$msg}</p><p><a href=\"/install\">Back</a></p>");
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

        $isHttps = $request->getUri()->getScheme() === 'https';
        [$csrfToken, $csrfCookie] = $this->issueCsrfToken($request);

        // Step 3: Owner Account creation form without echoing DB password
        $vpanel = '<div class="vpanel">'
            . '<div class="vrow"><span class="k">Server</span><span class="v">' . htmlspecialchars($conn->getServerType()) . ' ' . htmlspecialchars($conn->getServerVersion()) . '</span><span class="st pass">&#10003; Connected</span></div>'
            . '<div class="vrow"><span class="k">Database</span><span class="v">' . htmlspecialchars($dbname) . '</span></div>'
            . '<div class="vrow"><span class="k">Host / User</span><span class="v">' . htmlspecialchars($host) . ' / ' . htmlspecialchars($user) . '</span></div>'
            . '<div class="vrow"><span class="k">Site URL</span><span class="v">' . htmlspecialchars($siteUrl) . '</span></div>'
            . '<div class="vrow"><span class="k">Private Path Probe</span><span class="st pass">&#10003; PASSED</span></div>'
            . '</div>';

        $form = '<form method="POST" action="/install/execute">';
        $form .= '<input type="hidden" name="_csrf" value="' . htmlspecialchars($csrfToken) . '">';
        $form .= '<label>Owner Name</label><input name="owner_name" value="Administrator" required>';
        $form .= '<label>Owner Email</label><input type="email" name="owner_email" placeholder="owner@example.com" required>';
        $form .= '<label>Owner Password</label><input type="password" name="owner_password" id="owner_password" required minlength="12" maxlength="256">';
        $form .= '<div id="strength-meter" class="meter">Password policy: At least 12 characters. Common passwords are blocked.</div>';
        $form .= '<div class="actions"><button type="submit" class="btn">Run Migrations &amp; Finish Installation &rarr;</button></div>';
        $form .= '</form>';

        $bodyEnd = '<script>'
            . 'var pwd = document.getElementById("owner_password");'
            . 'var meter = document.getElementById("strength-meter");'
            . 'if (pwd && meter) {'
            . '  pwd.addEventListener("input", function() {'
            . '    var val = pwd.value;'
            . '    if (val.length === 0) {'
            . '      meter.textContent = "Password policy: At least 12 characters. Common passwords are blocked.";'
            . '      meter.style.color = "var(--muted)";'
            . '    } else if (val.length < 12) {'
            . '      meter.textContent = "Too short (" + val.length + "/12 characters)";'
            . '      meter.style.color = "var(--err)";'
            . '    } else {'
            . '      meter.textContent = "Length acceptable (" + val.length + " chars). Unique passphrase recommended.";'
            . '      meter.style.color = "var(--ok)";'
            . '    }'
            . '  });'
            . '}'
            . 'var f = document.querySelector("form");'
            . 'if (f) { f.addEventListener("submit", function() {'
            . '  var b = f.querySelector("button[type=submit]");'
            . '  if (b) { b.disabled = true; b.innerHTML = "<span class=spin></span> Running migrations & seeding..."; }'
            . '}); }'
            . '</script>';

        return $this->htmlResponse(200, InstallerViews::shell(3, 'Create Owner Account', $vpanel . '<h2>Owner Account</h2>' . $form, [
            'back' => 'javascript:history.back()',
            'bodyEnd' => $bodyEnd,
        ]), ['Set-Cookie' => $this->buildCsrfCookieHeader($csrfCookie, $isHttps)]);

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
            return $this->htmlResponse(403, InstallerViews::errorPage('Security Probe Failed', '<p>Private paths are exposed via HTTP. Installation aborted.</p>', 403));
        }

        // Validate owner inputs
        $ownerName = trim($body['owner_name'] ?? '');
        $ownerEmail = trim($body['owner_email'] ?? '');
        $ownerPassword = (string) ($body['owner_password'] ?? '');

        if ($ownerName === '') {
            return ProblemDetails::create(400, 'Bad Request', 'Owner name cannot be empty.')->toResponse();
        }
        if (!filter_var($ownerEmail, FILTER_VALIDATE_EMAIL)) {
            return ProblemDetails::create(400, 'Bad Request', 'A valid owner email address is required.')->toResponse();
        }

        $hasher = new \BsCms\Auth\PasswordHasher();
        $policyViolation = $hasher->validatePolicy($ownerPassword);
        if ($policyViolation !== null) {
            return ProblemDetails::create(400, 'Bad Request', $policyViolation)->toResponse();
        }

        // Read staging data from short-lived server-side file
        $stageFile = $this->storageDir . '/tmp/install_stage.tmp';
        if (!is_file($stageFile)) {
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
            $cliPhp = htmlspecialchars($config['app']['cli_php']);
            $cronLine = "* * * * * {$cliPhp} {$this->rootDir}/bin/bs jobs:run >> /dev/null 2>&1";

            $cronEsc = htmlspecialchars($cronLine);
            $successContent = '<div class="success-hero">'
                . '<div class="big">&#10003;</div>'
                . '<p style="margin:0 0 6px;font-size:1.05rem;font-weight:600">BS CMS is installed and ready.</p>'
                . '<p style="margin:0;font-size:.88rem;color:var(--muted)">Owner account <strong style="color:var(--text)">' . htmlspecialchars($ownerEmail) . '</strong> created with role <strong>Owner</strong>.</p>'
                . '</div>'
                . '<p class="note" style="text-align:center">Email verification is deferred until SMTP is configured in Settings &rarr; Email.</p>'
                . '<h3 style="text-align:center">Automate background jobs</h3>'
                . '<p class="note" style="text-align:center">Add this line to your hosting cron schedule (run every minute):</p>'
                . '<pre id="cronline">' . $cronEsc . '</pre>'
                . '<p style="text-align:center"><button type="button" class="btn ghost" id="copycron">Copy cron command</button></p>';

            $bodyEnd = '<script>'
                . 'var b = document.getElementById("copycron");'
                . 'if (b) { b.addEventListener("click", function() {'
                . '  var line = document.getElementById("cronline").textContent;'
                . '  if (navigator.clipboard) { navigator.clipboard.writeText(line); b.textContent = "Copied!"; setTimeout(function(){ b.textContent = "Copy cron command"; }, 2000); }'
                . '}); }'
                . '</script>';

            return $this->htmlResponse(200, InstallerViews::shell(4, 'Installation Complete', $successContent, [
                'back' => '/admin',
                'bodyEnd' => $bodyEnd,
            ]));

        } catch (Throwable $e) {
            $msg = htmlspecialchars($e->getMessage());
            $hint = (strpos($e->getMessage(), '1062') !== false)
                ? '<p>The owner email or data already exists from a previous installation. Reuse the original owner account or choose a different email address.</p>'
                : '<p>If a previous installation attempt left partial data, restore the database (or drop its tables) and run the installer again.</p>';
            return $this->htmlResponse(500, InstallerViews::errorPage(
                'Installation Failed',
                '<p>' . $msg . '</p>' . $hint,
                500,
                '/install',
                '3',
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

    private function verifySetupToken(ServerRequestInterface $request): ?ResponseInterface
    {
        $expectedToken = '';
        $envToken = getenv('BS_INSTALL_TOKEN');
        if (is_string($envToken) && trim($envToken) !== '') {
            $expectedToken = trim($envToken);
        } elseif (isset($_ENV['BS_INSTALL_TOKEN']) && is_string($_ENV['BS_INSTALL_TOKEN']) && trim($_ENV['BS_INSTALL_TOKEN']) !== '') {
            $expectedToken = trim($_ENV['BS_INSTALL_TOKEN']);
        } else {
            $tokenFile = $this->storageDir . '/install.token';
            if (is_file($tokenFile)) {
                $expectedToken = trim((string) file_get_contents($tokenFile));
            }
        }

        if ($expectedToken === '') {
            return null;
        }

        $body = (array) ($request->getParsedBody() ?? []);
        $cookies = $request->getCookieParams();
        $query = $request->getQueryParams();

        $provided = $request->getHeaderLine('X-Install-Token');
        if ($provided === '' && isset($query['token']) && is_string($query['token'])) {
            $provided = $query['token'];
        }
        if ($provided === '' && isset($body['_setup_token']) && is_string($body['_setup_token'])) {
            $provided = $body['_setup_token'];
        }
        if ($provided === '' && isset($cookies['bs_install_token']) && is_string($cookies['bs_install_token'])) {
            $provided = $cookies['bs_install_token'];
        }

        if ($provided === '' || !hash_equals($expectedToken, $provided)) {
            return ProblemDetails::create(
                403,
                'Forbidden',
                'A valid setup token (X-Install-Token or ?token=) is required to access the installer.',
                'https://errors.bscms.org/forbidden'
            )->toResponse();
        }

        return null;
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
