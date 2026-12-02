<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Operations;

use BsCms\Operations\UpdateInstaller;
use FilesystemIterator;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;

final class UpdateInstallerTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        $this->dir = str_replace('\\', '/', sys_get_temp_dir()) . '/bs-install-' . bin2hex(random_bytes(6));

        foreach (['site', 'release'] as $root) {
            $age = $root === 'site' ? 'old' : 'new';
            foreach ([
                'index.php', '.htaccess', 'core/src/App.php', 'core/vendor/autoload.php', 'core/public/admin/index.html',
                'core/public/index.php', 'core/public/site-assets/tokens.css', 'core/public/site-assets/embed.js',
                'core/composer.json',
            ] as $file) {
                $this->write("{$root}/{$file}", $file === 'index.php' ? "{$age} /core" : $age);
            }
        }

        foreach (['core/config/app.php', 'core/storage/data', 'core/public/media/a.jpg', 'core/src/Removed.php'] as $file) {
            $this->write("site/{$file}", 'old');
        }
    }

    protected function tearDown(): void
    {
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($this->dir, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
        }
        rmdir($this->dir);
    }

    private function write(string $path, string $content): void
    {
        $full = $this->dir . '/' . $path;
        if (!is_dir(dirname($full))) {
            mkdir(dirname($full), 0755, true);
        }
        file_put_contents($full, $content);
    }

    private function read(string $path): ?string
    {
        clearstatcache();

        return is_file("{$this->dir}/site/{$path}") ? (string) file_get_contents("{$this->dir}/site/{$path}") : null;
    }

    private function installer(): UpdateInstaller
    {
        return new UpdateInstaller($this->dir . '/site/core', $this->dir . '/site/core/storage/update');
    }

    private function assertOriginalSite(): void
    {
        foreach (['index.php' => 'old /core', 'core/src/App.php' => 'old', 'core/src/Removed.php' => 'old', 'core/composer.json' => 'old', 'core/public/site-assets/embed.js' => 'old'] as $file => $content) {
            $this->assertSame($content, $this->read($file), $file);
        }
    }

    public function testReplacesCodeAndLeavesSiteDataAlone(): void
    {
        $installer = $this->installer();
        $installer->apply($this->dir . '/release');

        $this->assertTrue($installer->isPending());
        foreach (['core/src/App.php', 'core/vendor/autoload.php', 'core/public/admin/index.html', 'core/public/index.php', 'core/public/site-assets/embed.js', 'core/composer.json', '.htaccess'] as $file) {
            $this->assertSame('new', $this->read($file), $file);
        }
        $this->assertSame('new /core', $this->read('index.php'));
        $this->assertNull($this->read('core/src/Removed.php'));
        foreach (['core/config/app.php', 'core/storage/data', 'core/public/media/a.jpg', 'core/public/site-assets/tokens.css'] as $file) {
            $this->assertSame('old', $this->read($file), $file);
        }
    }

    public function testRollbackRestoresTheOriginalSite(): void
    {
        $this->write('release/core/public/added.txt', 'new');
        $installer = $this->installer();
        $installer->apply($this->dir . '/release');
        $installer->rollback();

        $this->assertOriginalSite();
        $this->assertNull($this->read('core/public/added.txt'));
        $this->assertFalse($installer->isPending());
    }

    public function testConfirmDropsTheOldCodeAndAllowsTheNextUpdate(): void
    {
        $installer = $this->installer();
        $installer->apply($this->dir . '/release');
        $installer->confirm();

        $this->assertFalse($installer->isPending());
        $this->assertDirectoryDoesNotExist($this->dir . '/site/core/storage/update/old');
        $installer->apply($this->dir . '/release');
        $this->assertSame('new', $this->read('core/src/App.php'));
    }

    public function testRefusesASecondUpdateWhileOneIsUnconfirmed(): void
    {
        $this->installer()->apply($this->dir . '/release');

        $this->expectException(RuntimeException::class);
        $this->installer()->apply($this->dir . '/release');
    }

    public function testRefusesAnIncompleteReleaseWithoutChangingAnything(): void
    {
        unlink($this->dir . '/release/core/vendor/autoload.php');
        rmdir($this->dir . '/release/core/vendor');

        try {
            $this->installer()->apply($this->dir . '/release');
            $this->fail('An incomplete release was applied.');
        } catch (RuntimeException) {
            $this->assertOriginalSite();
            $this->assertFalse($this->installer()->isPending());
        }
    }

    public function testRecoveryScriptRestoresWithoutTheApplicationCode(): void
    {
        $this->installer()->apply($this->dir . '/release');

        exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($this->dir . '/site/core/storage/update/recover.php'), $output, $status);

        $this->assertSame(0, $status, implode("\n", $output));
        $this->assertOriginalSite();
    }
}
