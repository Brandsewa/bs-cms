<?php

declare(strict_types=1);

// SIMULATOR ONLY. Placed in the web root by rehearse-in-sim.sh so the update steps run under the
// real web server, with releases read from a local folder instead of GitHub.

use BsCms\Database\Connection;
use BsCms\Kernel\Application;
use BsCms\Kernel\CoreServiceProvider;
use BsCms\Operations\DatabaseBackupService;
use BsCms\Operations\SelfUpdaterService;
use BsCms\Operations\UpdateRunnerFactory;

require __DIR__ . '/../vendor/autoload.php';

header('Content-Type: application/json');

$releases = '__RELEASES__';

try {
    $app = new Application(dirname(__DIR__));
    $app->register(new CoreServiceProvider($app));
    $app->boot();
    $container = $app->getContainer();

    $runner = UpdateRunnerFactory::create(
        $app,
        $container->get(Connection::class),
        $container->get(DatabaseBackupService::class),
        $container->get(SelfUpdaterService::class),
        static function (string $url) use ($releases): string {
            $parts = explode('/', $url);
            $body = @file_get_contents($releases . '/' . $parts[count($parts) - 2] . '/' . end($parts));

            return $body !== false ? $body : throw new RuntimeException("No local release for {$url}");
        }
    );

    $result = match ($_GET['step'] ?? '') {
        'start' => $runner->start((string) ($_GET['version'] ?? '')),
        'finalize' => $runner->finalize((string) ($_GET['token'] ?? '')) ?? ['updated' => true],
        'version' => ['version' => Application::VERSION],
        default => throw new RuntimeException('Unknown step'),
    };

    echo json_encode($result);
} catch (Throwable $e) {
    http_response_code(409);
    echo json_encode(['error' => $e->getMessage()]);
}
