<?php

declare(strict_types=1);

namespace BsCms\Operations;

use BsCms\Database\Connection;
use BsCms\Kernel\Application;
use Closure;

/** Builds the updater for this install. Only the download is supplied, so rehearsals can use local releases. */
final class UpdateRunnerFactory
{
    /** @param Closure(string): string $download returns the body of a URL, or throws */
    public static function create(
        Application $app,
        Connection $connection,
        DatabaseBackupService $backups,
        SelfUpdaterService $verifier,
        Closure $download,
        string $repository = UpdateCheckService::DEFAULT_REPOSITORY
    ): UpdateRunner {
        $stager = new ReleaseStager(
            $app->storagePath('update/releases'),
            $app->basePath('resources/release-key.pub'),
            $verifier,
            $download,
            $repository
        );
        $tasks = new UpdateTasks($app, $connection);

        return new UpdateRunner(
            $app->storagePath(),
            Application::VERSION,
            new UpdateInstaller($app->basePath(), $app->storagePath('update')),
            static fn (string $version): string => $stager->stage($version),
            static fn (string $release) => $tasks->assertSafeSchema($release),
            static fn (): string => $backups->createBackup('pre_update')['file'],
            static fn () => $tasks->upgrade()
        );
    }
}
