<?php

declare(strict_types=1);

// BS CMS Front Controller
// Boots the container, runs middleware pipeline, and handles web installer or application requests.

define('BS_START_TIME', microtime(true));

// Written by the updater while an update is unfinished; restores the old code if it never completes.
if (is_file(__DIR__ . '/../storage/update/guard.php')) {
    require __DIR__ . '/../storage/update/guard.php';
}

require_once __DIR__ . '/../vendor/autoload.php';

use BsCms\Database\Connection;
use BsCms\Http\JsonResponse;
use BsCms\Http\Kernel;
use BsCms\Http\Middleware\BodyLimitMiddleware;
use BsCms\Http\Middleware\ErrorHandlerMiddleware;
use BsCms\Http\Middleware\HttpsEnforcerMiddleware;
use BsCms\Http\Middleware\JsonBodyMiddleware;
use BsCms\Http\Middleware\MaintenanceModeMiddleware;
use BsCms\Http\Middleware\RateLimitMiddleware;
use BsCms\Http\Middleware\RequestIdMiddleware;
use BsCms\Http\Middleware\SecurityHeadersMiddleware;
use BsCms\Install\InstallerController;
use BsCms\Jobs\Worker;
use BsCms\Kernel\Application;
use BsCms\Routing\RouteCollection;
use BsCms\Routing\Router;
use BsCms\Security\Crypto;
use BsCms\Security\RateLimiter;
use Nyholm\Psr7\Factory\Psr17Factory;
use Nyholm\Psr7Server\ServerRequestCreator;

$rootDir = dirname(__DIR__);
$storageDir = $rootDir . '/storage';
$isInstalled = is_file($storageDir . '/installed.lock');

$psr17Factory = new Psr17Factory();
$creator = new ServerRequestCreator(
    $psr17Factory,
    $psr17Factory,
    $psr17Factory,
    $psr17Factory
);
$request = $creator->fromGlobals();

$uriPath = $request->getUri()->getPath();

// Serve static public assets (e.g. /site-assets/*, /media/*) when running PHP's built-in server
if (
    php_sapi_name() === 'cli-server'
    && $uriPath !== '/'
    && !str_starts_with($uriPath, '/admin/')
    && !str_starts_with($uriPath, '/cache-html/')
) {
    $publicRoot = realpath(__DIR__);
    $candidate = realpath(__DIR__ . $uriPath);
    if (
        $publicRoot !== false
        && $candidate !== false
        && is_file($candidate)
        && str_starts_with(str_replace('\\', '/', $candidate), str_replace('\\', '/', $publicRoot) . '/')
        && !str_ends_with(strtolower($candidate), '.php')
        && !str_starts_with(basename($candidate), '.')
    ) {
        return false;
    }
}

// Serve Admin SPA (CLI-server static file handling and client-side route fallback to admin/index.html)
if ($uriPath === '/admin' || str_starts_with($uriPath, '/admin/')) {
    // 1. Canonical redirect: /admin -> /admin/
    if ($uriPath === '/admin') {
        http_response_code(301);
        header('Location: /admin/');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header('X-Robots-Tag: noindex, nofollow');
        exit;
    }

    // 2. Real asset files vs missing assets (under /admin/assets/ or files with extensions)
    $hasExtension = (bool) preg_match('/\.[a-zA-Z0-9]+$/', $uriPath);
    $isDirectIndex = ($uriPath === '/admin/index.html');

    if (!$isDirectIndex && (str_starts_with($uriPath, '/admin/assets/') || $hasExtension)) {
        $adminDir = realpath(__DIR__ . '/admin');
        $staticFile = __DIR__ . $uriPath;
        $realStatic = realpath($staticFile);

        // Security check: Must strictly resolve inside the public/admin directory
        if ($adminDir !== false && $realStatic !== false && is_file($realStatic)) {
            $normAdmin = str_replace('\\', '/', $adminDir);
            $normStatic = str_replace('\\', '/', $realStatic);

            if (str_starts_with($normStatic, $normAdmin . '/')) {
                if (php_sapi_name() === 'cli-server') {
                    return false;
                }
                $ext = strtolower(pathinfo($realStatic, PATHINFO_EXTENSION));
                $mimes = [
                    'js' => 'application/javascript; charset=utf-8',
                    'css' => 'text/css; charset=utf-8',
                    'svg' => 'image/svg+xml',
                    'png' => 'image/png',
                    'jpg' => 'image/jpeg',
                    'jpeg' => 'image/jpeg',
                    'ico' => 'image/x-icon',
                    'woff2' => 'font/woff2',
                    'woff' => 'font/woff',
                ];
                $contentType = $mimes[$ext] ?? 'application/octet-stream';
                http_response_code(200);
                header("Content-Type: {$contentType}");
                header('X-Content-Type-Options: nosniff');
                if (str_starts_with($uriPath, '/admin/assets/')) {
                    header('Cache-Control: public, max-age=31536000, immutable');
                } else {
                    header('Cache-Control: no-cache');
                }
                readfile($realStatic);
                exit;
            }
        }

        // Missing or disallowed asset: return 404, never SPA index
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-cache');
        echo "Asset not found: " . htmlspecialchars($uriPath, ENT_QUOTES, 'UTF-8');
        exit;
    }

    // 3. Extension-less client routes (e.g. /admin/, /admin/entries/posts, /admin/index.html)
    // Serve the SPA shell index.html with full security headers
    $adminIndex = __DIR__ . '/admin/index.html';
    if (is_file($adminIndex)) {
        http_response_code(200);
        header('Content-Type: text/html; charset=utf-8');
        header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        header('X-Frame-Options: DENY');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header('X-Robots-Tag: noindex, nofollow');
        header('Cache-Control: no-cache');
        readfile($adminIndex);
        exit;
    }
}

// Fast-path static HTML page cache (zero DI/DB boot when PHP handles public requests)
if (
    $isInstalled
    && $request->getMethod() === 'GET'
    && $request->getUri()->getQuery() === ''
    && !str_contains(strtolower($request->getHeaderLine('Accept')), 'text/markdown')
) {
    $staticCacheFile = \BsCms\Content\Cache\RenderedPageCache::resolveStaticFilePath(
        $rootDir . '/public/cache-html',
        $uriPath
    );
    if ($staticCacheFile !== null && is_file($staticCacheFile)) {
        $cachedBody = (string) file_get_contents($staticCacheFile);
        $scriptSrc = "'self'";
        if (str_contains($cachedBody, '<script data-bs-custom="1">')) {
            $nonce = bin2hex(random_bytes(16));
            $cachedBody = str_replace('<script data-bs-custom="1">', '<script nonce="' . $nonce . '">', $cachedBody);
            $scriptSrc = "'self' 'nonce-{$nonce}'";
        }
        http_response_code(200);
        header('Content-Type: text/html; charset=UTF-8');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: SAMEORIGIN');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; script-src {$scriptSrc}; img-src 'self' data: https:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
        header('Cache-Control: public, max-age=60');
        echo $cachedBody;
        exit;
    }
}

// If not installed, route to InstallerController (except /health when testing before install if needed, or route everything before install to installer)
if (!$isInstalled) {
    // If /health is pinged before install, handle liveness and reject non-GET with 405
    if ($request->getUri()->getPath() === '/health') {
        if ($request->getMethod() !== 'GET') {
            http_response_code(405);
            header('Content-Type: application/problem+json; charset=utf-8');
            header('Cache-Control: no-store');
            header('Allow: GET');
            echo json_encode([
                'type' => 'https://errors.bscms.org/method-not-allowed',
                'title' => 'Method Not Allowed',
                'status' => 405,
                'detail' => "Method '" . $request->getMethod() . "' is not allowed for '/health'.",
            ]);
            exit;
        }
        http_response_code(200);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('X-Robots-Tag: noindex, nofollow');
        echo json_encode(['status' => 'ok']);
        exit;
    }

    $installer = new InstallerController($rootDir, $storageDir);
    $response = $installer->handle($request);
    sendResponse($response);
    exit;
}

// Installed: boot application kernel
$app = new Application($rootDir);
$container = $app->getContainer();
$config = $app->getConfig();
$env = $app->getEnvironment();

$app->register(new \BsCms\Kernel\CoreServiceProvider($app));
$app->boot();

// Setup routes
$routes = new RouteCollection();
$router = new Router($routes);

// Register all API routes from controllers resolved from container
\BsCms\Routing\ApiRoutes::register(
    $routes,
    $container->get(\BsCms\Http\Controllers\AuthController::class),
    $container->get(\BsCms\Http\Controllers\MeController::class),
    $container->get(\BsCms\Http\Controllers\UsersController::class),
    $container->get(\BsCms\Http\Controllers\RolesController::class),
    $container->get(\BsCms\Http\Controllers\TokensController::class),
    $container->get(\BsCms\Http\Controllers\AuditController::class),
    $container->get(\BsCms\Http\Controllers\EmailSettingsController::class),
    $container->get(\BsCms\Http\Controllers\NotificationsController::class),
    $container->get(\BsCms\Http\Controllers\CollectionsController::class),
    $container->get(\BsCms\Http\Controllers\EntriesController::class),
    $container->get(\BsCms\Http\Controllers\BulkEntriesController::class),
    $container->get(\BsCms\Http\Controllers\SingletonsController::class),
    $container->get(\BsCms\Http\Controllers\SavedViewsController::class),
    $container->get(\BsCms\Http\Controllers\JobsController::class),
    $container->get(\BsCms\Http\Controllers\WebhooksController::class),
    $container->get(\BsCms\Http\Controllers\PublicEntriesController::class),
    $container->get(\BsCms\Http\Controllers\OpenApiController::class),
    $container->get(\BsCms\Http\Controllers\TaxonomiesController::class),
    $container->get(\BsCms\Http\Controllers\MediaController::class),
    $container->get(\BsCms\Http\Controllers\MediaFoldersController::class),
    $container->get(\BsCms\Http\Controllers\RedirectsController::class),
    $container->get(\BsCms\Http\Controllers\PublicSeoController::class),
    $container->get(\BsCms\Http\Controllers\SiteHealthController::class),
    $container->get(\BsCms\Mcp\McpController::class),
    $container->get(\BsCms\OAuth\OAuthController::class),
    $container->get(\BsCms\Http\Controllers\PendingChangesController::class),
    $container->get(\BsCms\Http\Controllers\DashboardController::class),
    $container->get(\BsCms\Http\Controllers\AiController::class),
    $container->get(\BsCms\Http\Controllers\PublishingController::class),
    $container->get(\BsCms\Http\Controllers\BuildTokensController::class),
    $container->get(\BsCms\Http\Controllers\PreviewController::class),
    // SPRINT-A BEGIN
    $container->get(\BsCms\Http\Controllers\SprintA\SecuritySettingsController::class),
    $container->get(\BsCms\Http\Controllers\SprintA\QueueJobsController::class),
    $container->get(\BsCms\Http\Controllers\SprintA\AiConnectionsController::class),
    // SPRINT-A END
    $container->get(\BsCms\Http\Controllers\CrawlerPolicyController::class),
    $container->get(\BsCms\Http\Controllers\MaintenanceController::class),
    // MARKETPLACE & PLUGINS BEGIN
    $container->get(\BsCms\Http\Controllers\MarketplaceController::class),
    $container->get(\BsCms\Http\Controllers\FormsController::class),
    $container->get(\BsCms\Http\Controllers\FormSubmissionsController::class),
    $container->get(\BsCms\Http\Controllers\PublicFormsController::class),
    // MARKETPLACE & PLUGINS END
    $container->get(\BsCms\Http\Controllers\SitePreferencesController::class),
    $container->get(\BsCms\Http\Controllers\UpdateController::class)
);

// Public site renderer (WordPress-style on-the-fly pages). Registered LAST so
// every API/admin/oauth/mcp/health route shadows the catch-all.
$siteRenderer = $container->get(\BsCms\Site\SiteRendererController::class);
$routes->get('/', [$siteRenderer, 'home']);
$routes->get('/preview', [$siteRenderer, 'preview']);
$routes->get('/preview/', [$siteRenderer, 'preview']);
$routes->get('/sitemap.xml', [$siteRenderer, 'sitemap']);
$routes->get('/robots.txt', [$siteRenderer, 'robots']);
$routes->get('/rss.xml', [$siteRenderer, 'rss']);
$routes->get('/blog', [$siteRenderer, 'blogArchive']);
$routes->get('/blog/{slug}', [$siteRenderer, 'blogPost']);
$routes->get('/{slug:.+}', [$siteRenderer, 'page']);

// Build middleware pipeline
$kernel = new Kernel($router, __DIR__ . '/admin/index.html');
$fileLogger = new \BsCms\Log\FileLogger($storageDir . '/logs/app.log');

$limiter = $container->get(RateLimiter::class);
$adminOrigin = (string) $config->get('app.url', '');

// 1. Request ID first so all subsequent middlewares and handlers have request_id
$kernel->addMiddleware(new RequestIdMiddleware());
$kernel->addMiddleware(new ErrorHandlerMiddleware($env, $fileLogger));
$kernel->addMiddleware(new SecurityHeadersMiddleware());
$kernel->addMiddleware(new HttpsEnforcerMiddleware($env, $limiter, $adminOrigin !== '' ? $adminOrigin : null));
$kernel->addMiddleware(new MaintenanceModeMiddleware($storageDir));
$kernel->addMiddleware(new BodyLimitMiddleware(2 * 1024 * 1024));
$kernel->addMiddleware(new JsonBodyMiddleware());
$kernel->addMiddleware(new \BsCms\Http\Middleware\AiKillSwitchMiddleware(
    $container->get(\BsCms\Ai\AiKillSwitchGuard::class)
));

// Phase 2 Auth Middleware pipeline: Session -> Authenticate -> RateLimit -> CSRF
/** @var Connection $db */
$db = $container->get(Connection::class);
/** @var \BsCms\Auth\SessionManager $sessionManager */
$sessionManager = $container->get(\BsCms\Auth\SessionManager::class);
/** @var \BsCms\Auth\ApiTokenService $apiTokenService */
$apiTokenService = $container->get(\BsCms\Auth\ApiTokenService::class);

$kernel->addMiddleware(new \BsCms\Http\Middleware\SessionMiddleware($sessionManager, $db));
$buildTokenService = $container->get(\BsCms\Publishing\BuildTokenService::class);
$kernel->addMiddleware(new \BsCms\Http\Middleware\AuthenticateMiddleware(
    $apiTokenService,
    $container->get(\BsCms\OAuth\OAuthController::class),
    $buildTokenService
));

$kernel->addMiddleware(new RateLimitMiddleware($limiter));

$kernel->addMiddleware(new \BsCms\Http\Middleware\CsrfMiddleware($adminOrigin !== '' ? $adminOrigin : null));

// Handle request
$response = $kernel->handle($request);
sendResponse($response);

// No background work while an update is unfinished: the code on disk may be changing.
if (is_file($storageDir . '/update/state.json')) {
    exit;
}

// Cron-optional shared-hosting fallback: flush response first (when FPM/LiteSpeed supports it)
// then run due scheduled tasks at most once per 60s under a non-blocking flock.
if (function_exists('fastcgi_finish_request')) {
    @fastcgi_finish_request();
}
try {
    if ($container->has(\BsCms\Jobs\Scheduler::class)) {
        /** @var \BsCms\Jobs\Scheduler $scheduler */
        $scheduler = $container->get(\BsCms\Jobs\Scheduler::class);
        $scheduler->runOpportunistic(
            $storageDir . '/tmp/scheduler_tick.stamp',
            $storageDir . '/tmp/scheduler_tick.lock',
            60
        );
    }
} catch (\Throwable) {
    // Never fail an HTTP request due to background opportunistic scheduling
}

// Terminate with lazy background runner hook (max 5 s)
Kernel::terminate(function () use ($container) {
    if ($container->has(Connection::class)) {
        /** @var Connection $db */
        $db = $container->get(Connection::class);
        $worker = new Worker($db, $container);
        $worker->run(5);

        // Process deploy debounce window if due
        if ($container->has(\BsCms\Publishing\DeploymentService::class)) {
            $container->get(\BsCms\Publishing\DeploymentService::class)->processDebounceQueue();
        }
    }
});

function sendResponse(\Psr\Http\Message\ResponseInterface $response): void
{
    http_response_code($response->getStatusCode());
    foreach ($response->getHeaders() as $name => $values) {
        foreach ($values as $value) {
            header(sprintf('%s: %s', $name, $value), false);
        }
    }
    echo (string) $response->getBody();
}
