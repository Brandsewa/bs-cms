<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Operations;

use BsCms\Operations\UpdateInstaller;
use BsCms\Operations\UpdateRunner;
use FilesystemIterator;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use SplFileInfo;

final class UpdateRunnerTest extends TestCase
{
    private string $dir;
    private int $backups = 0;

    protected function setUp(): void
    {
        $this->dir = str_replace('\\', '/', sys_get_temp_dir()) . '/bs-run-' . bin2hex(random_bytes(6));
        $this->backups = 0;

        foreach (['site/core' => 'old', 'release/core' => 'new'] as $root => $age) {
            foreach (['src/App.php', 'vendor/autoload.php', 'public/index.php'] as $file) {
                mkdir(dirname("{$this->dir}/{$root}/{$file}"), 0755, true);
                file_put_contents("{$this->dir}/{$root}/{$file}", $age);
            }
        }
        mkdir($this->dir . '/site/core/storage', 0755, true);
    }

    protected function tearDown(): void
    {
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($this->dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            /** @var SplFileInfo $item */
            $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
        }
        rmdir($this->dir);
    }

    private function runner(string $current = '1.3.0', ?string $unsafe = null, ?string $upgradeError = null): UpdateRunner
    {
        $storage = $this->dir . '/site/core/storage';

        return new UpdateRunner(
            $storage,
            $current,
            new UpdateInstaller($this->dir . '/site/core', $storage . '/update'),
            fn (string $version): string => $this->dir . '/release',
            static function (string $release) use ($unsafe): void {
                if ($unsafe !== null) {
                    throw new RuntimeException($unsafe);
                }
            },
            function (): string {
                ++$this->backups;

                return 'backup.sql';
            },
            static function () use ($upgradeError): void {
                if ($upgradeError !== null) {
                    throw new RuntimeException($upgradeError);
                }
            }
        );
    }

    private function code(): string
    {
        clearstatcache();

        return (string) file_get_contents($this->dir . '/site/core/src/App.php');
    }

    private function has(string $file): bool
    {
        clearstatcache();

        return is_file($this->dir . '/site/core/storage/' . $file);
    }

    /** Runs the guard the way the front controller does, in a separate PHP process. */
    private function runGuard(): void
    {
        $guard = $this->dir . '/site/core/storage/update/guard.php';
        exec(escapeshellarg(PHP_BINARY) . ' -d log_errors=0 ' . escapeshellarg($guard), $output, $status);
        $this->assertSame(0, $status, implode("\n", $output));
    }

    private function expireDeadline(): void
    {
        $file = $this->dir . '/site/core/storage/update/state.json';
        $state = (array) json_decode((string) file_get_contents($file), true);
        file_put_contents($file, (string) json_encode(['deadline' => time() - 1] + $state));
    }

    private function leaveDownload(): string
    {
        $dir = $this->dir . '/site/core/storage/update/releases/1.2.0-old/release/core';
        mkdir($dir, 0700, true);
        file_put_contents($dir . '/big.bin', 'x');

        return $this->dir . '/site/core/storage/update/releases';
    }

    public function testDownloadsAreRemovedOnceAnUpdateIsAccepted(): void
    {
        $token = $this->runner()->start('1.4.0')['token'];
        $releases = $this->leaveDownload();

        $this->runner('1.4.0')->finalize($token);

        $this->assertDirectoryDoesNotExist($releases);
        $this->assertSame('new', $this->code());
    }

    public function testDownloadsAreRemovedWhenAnUpdateIsRefused(): void
    {
        $releases = $this->leaveDownload();

        try {
            $this->runner(unsafe: 'not safe')->start('1.4.0');
            $this->fail('The update should have been refused.');
        } catch (RuntimeException $e) {
            $this->assertSame('not safe', $e->getMessage());
        }

        $this->assertDirectoryDoesNotExist($releases);
    }

    public function testStartSwapsTheCodeUnderMaintenanceAndFinalizeAcceptsIt(): void
    {
        $result = $this->runner()->start('1.4.0');

        $this->assertSame('new', $this->code());
        $this->assertSame(1, $this->backups);
        $this->assertTrue($this->has('maintenance.lock'));

        $this->runner('1.4.0')->finalize($result['token']);

        $this->assertSame('new', $this->code());
        foreach (['maintenance.lock', 'update/state.json', 'update/guard.php', 'update/journal.json'] as $file) {
            $this->assertFalse($this->has($file), $file);
        }
    }

    public function testAFailedUpgradeRestoresTheOldCode(): void
    {
        $token = $this->runner()->start('1.4.0')['token'];

        try {
            $this->runner('1.4.0', upgradeError: 'migration broke')->finalize($token);
            $this->fail('The failure was swallowed.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('backup.sql', $e->getMessage());
        }

        $this->assertSame('old', $this->code());
        $this->assertFalse($this->has('maintenance.lock'));
        $this->assertFalse($this->has('update/state.json'));
    }

    public function testAnUnsafeDatabaseChangeStopsBeforeAnythingChanges(): void
    {
        try {
            $this->runner(unsafe: 'would lose data')->start('1.4.0');
            $this->fail('The update started.');
        } catch (RuntimeException) {
            $this->assertSame('old', $this->code());
            $this->assertSame(0, $this->backups);
            $this->assertFalse($this->has('maintenance.lock'));
        }
    }

    public function testGuardWaitsForTheDeadlineThenRollsBack(): void
    {
        $this->runner()->start('1.4.0');

        $this->runGuard();
        $this->assertSame('new', $this->code(), 'still within the deadline');

        $this->expireDeadline();
        $this->runGuard();
        $this->assertSame('old', $this->code());
        $this->assertFalse($this->has('maintenance.lock'));
        $this->assertFalse($this->has('update/guard.php'));
    }

    public function testGuardRollsBackAFinalizeThatDied(): void
    {
        $this->runner()->start('1.4.0');
        $file = $this->dir . '/site/core/storage/update/state.json';
        $state = (array) json_decode((string) file_get_contents($file), true);
        file_put_contents($file, (string) json_encode(['phase' => 'finalizing'] + $state));

        $this->runGuard();

        $this->assertSame('old', $this->code());
    }

    public function testRefusesOldVersionsWrongTokensAndASecondUpdate(): void
    {
        $refused = function (callable $action): void {
            try {
                $action();
                $this->fail('It was allowed.');
            } catch (RuntimeException) {
                $this->addToAssertionCount(1);
            }
        };

        $refused(fn () => $this->runner()->start('1.3.0'));
        $token = $this->runner()->start('1.4.0')['token'];
        $refused(fn () => $this->runner()->start('1.5.0'));
        $refused(fn () => $this->runner('1.4.0')->finalize('wrong'));
        $refused(fn () => $this->runner('1.3.0')->finalize($token)); // new code not running yet

        $this->runner('1.4.0')->abort($token);
        $this->assertSame('old', $this->code());
    }
}
