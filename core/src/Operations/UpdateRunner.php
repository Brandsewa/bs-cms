<?php

declare(strict_types=1);

namespace BsCms\Operations;

use Closure;
use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use SplFileInfo;
use Throwable;

/**
 * Runs an update in two requests, because new code can only run in a fresh one:
 *
 *   start()    old code: download and verify, check the schema, back up, swap the files
 *   finalize() new code: change the database, check it works, accept or roll back
 *
 * If finalize() never succeeds, the guard written by start() restores the old code on a later
 * request, before any application code is loaded.
 */
final class UpdateRunner
{
    /** How long the swapped code may wait for finalize() before it is rolled back. */
    public const FINALIZE_SECONDS = 180;

    private readonly string $workDir;

    /**
     * @param Closure(string): string $stage       version => verified release folder
     * @param Closure(string): void   $assertSafe  release folder; throws if the database change could lose data
     * @param Closure(): string       $backup      returns the database backup file
     * @param Closure(): void         $upgrade     database changes, cache clearing and checks, with the new code
     */
    public function __construct(
        private readonly string $storageDir,
        private readonly string $currentVersion,
        private readonly UpdateInstaller $installer,
        private readonly Closure $stage,
        private readonly Closure $assertSafe,
        private readonly Closure $backup,
        private readonly Closure $upgrade
    ) {
        $this->workDir = $storageDir . '/update';
    }

    /** @return array{token: string, version: string, backup: string} */
    public function start(string $version): array
    {
        return $this->locked(function () use ($version): array {
            if ($this->installer->isPending() || is_file($this->stateFile())) {
                throw new RuntimeException('Another update is still in progress.');
            }
            if (!version_compare($version, $this->currentVersion, '>')) {
                throw new RuntimeException("Version {$version} is not newer than {$this->currentVersion}.");
            }

            // Everything that can refuse the update happens before anything changes.
            $this->removeDownloads();
            try {
                $release = ($this->stage)($version);
                ($this->assertSafe)($release);
                $backup = ($this->backup)();
            } catch (Throwable $e) {
                $this->removeDownloads();

                throw $e;
            }

            $state = [
                'phase' => 'applying',
                'version' => $version,
                'token' => bin2hex(random_bytes(24)),
                'backup' => $backup,
                'deadline' => time() + self::FINALIZE_SECONDS,
            ];
            $this->writeGuard();
            $this->writeState($state);
            file_put_contents($this->maintenanceFile(), (string) json_encode(['reason' => 'self_update']));

            try {
                $this->installer->apply($release);
            } catch (Throwable $e) {
                $this->finish();

                throw $e;
            }

            $this->writeState(['phase' => 'applied', 'deadline' => time() + self::FINALIZE_SECONDS] + $state);

            return ['token' => $state['token'], 'version' => $version, 'backup' => $backup];
        });
    }

    public function finalize(string $token): void
    {
        $this->locked(function () use ($token): void {
            $state = $this->stateFor($token);
            if ($state['phase'] !== 'applied') {
                throw new RuntimeException('There is no update waiting to be finished.');
            }
            // An opcache still serving the old files must not be mistaken for a finished update.
            if ($state['version'] !== $this->currentVersion) {
                throw new RuntimeException('The new code is not running yet. Try again in a moment.');
            }

            $this->writeState(['phase' => 'finalizing'] + $state);

            try {
                ($this->upgrade)();
                $this->installer->confirm();
            } catch (Throwable $e) {
                $this->installer->rollback();
                $this->finish();

                throw new RuntimeException(
                    "The update failed and the previous code was restored: {$e->getMessage()} "
                    . "The database was backed up first, to {$state['backup']}.",
                    0,
                    $e
                );
            }

            $this->finish();
        });
    }

    /** Gives up on an applied update and restores the previous code. */
    public function abort(string $token): void
    {
        $this->locked(function () use ($token): void {
            $this->stateFor($token);
            $this->installer->rollback();
            $this->finish();
        });
    }

    private function finish(): void
    {
        foreach ([$this->stateFile(), $this->workDir . '/guard.php', $this->maintenanceFile()] as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        $this->removeDownloads();
    }

    /**
     * Downloaded releases are large and only needed while installing. Best effort: a file that
     * cannot be removed must not fail an update that has already worked.
     */
    private function removeDownloads(): void
    {
        $root = $this->workDir . '/releases';
        if (!is_dir($root) || is_link($root)) {
            return;
        }

        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            /** @var SplFileInfo $item */
            $item->isDir() && !$item->isLink() ? @rmdir($item->getPathname()) : @unlink($item->getPathname());
        }
        @rmdir($root);
    }

    /** @return array{phase: string, version: string, token: string, backup: string, deadline: int} */
    private function stateFor(string $token): array
    {
        $raw = is_file($this->stateFile()) ? file_get_contents($this->stateFile()) : false;
        $state = $raw === false ? null : json_decode($raw, true);

        if (!is_array($state) || !hash_equals((string) ($state['token'] ?? ''), $token) || $token === '') {
            throw new RuntimeException('That update is no longer in progress.');
        }

        /** @var array{phase: string, version: string, token: string, backup: string, deadline: int} $state */
        return $state;
    }

    /** @param array<string, int|string> $state */
    private function writeState(array $state): void
    {
        if (file_put_contents($this->stateFile(), (string) json_encode($state), LOCK_EX) === false) {
            throw new RuntimeException('Could not record the update state.');
        }
    }

    /**
     * @template T
     * @param Closure(): T $work
     * @return T
     */
    private function locked(Closure $work): mixed
    {
        if (!is_dir($this->workDir) && !mkdir($this->workDir, 0700, true) && !is_dir($this->workDir)) {
            throw new RuntimeException('Could not create the update folder.');
        }

        $handle = fopen($this->workDir . '/lock', 'c');
        if ($handle === false || !flock($handle, LOCK_EX | LOCK_NB)) {
            throw new RuntimeException('Another update request is running.');
        }

        try {
            return $work();
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    /**
     * Plain PHP with no dependencies, loaded by the front controller before the application.
     * A free lock means no update request is running, so a swap or finalize that is not waiting
     * its turn has died.
     */
    private function writeGuard(): void
    {
        $guard = <<<'PHP'
<?php
// Written by the updater: restores the previous code if an update did not finish.
(static function (string $appDir, string $storageDir): void {
    $work = $storageDir . '/update';
    $lock = @fopen($work . '/lock', 'c');
    if ($lock === false || !flock($lock, LOCK_EX | LOCK_NB)) {
        return; // an update request is running
    }
    $state = json_decode((string) @file_get_contents($work . '/state.json'), true);
    if (is_array($state) && (($state['phase'] ?? '') !== 'applied' || time() > (int) ($state['deadline'] ?? 0))) {
        require_once $work . '/UpdateInstaller.php';
        if (is_file($work . '/journal.json')) {
            (new \BsCms\Operations\UpdateInstaller($appDir, $work))->rollback();
        }
        @unlink($work . '/state.json');
        @unlink($storageDir . '/maintenance.lock');
        @unlink(__FILE__);
        error_log('BS CMS: an unfinished update was rolled back.');
    }
    flock($lock, LOCK_UN);
    fclose($lock);
})(__APP__, __STORAGE__);

PHP;

        $appDir = $this->installer->appDir();
        $content = str_replace(['__APP__', '__STORAGE__'], [var_export($appDir, true), var_export($this->storageDir, true)], $guard);

        if (file_put_contents($this->workDir . '/guard.php', $content) === false) {
            throw new RuntimeException('Could not write the recovery guard.');
        }
    }

    private function stateFile(): string
    {
        return $this->workDir . '/state.json';
    }

    private function maintenanceFile(): string
    {
        return $this->storageDir . '/maintenance.lock';
    }
}
