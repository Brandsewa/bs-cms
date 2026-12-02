<?php

declare(strict_types=1);

namespace BsCms\Operations;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use SplFileInfo;

/**
 * Swaps the code of an installed site for a staged release, and puts it back.
 *
 * Deliberately self-contained (no other classes, no autoloading while it works): a copy of this file
 * is saved next to each update so the old code can be restored even if the new code will not start.
 *
 * It only moves code. Configuration, storage, uploads and the site's theme are never touched, and
 * the database, maintenance mode and health checks belong to the caller.
 */
final class UpdateInstaller
{
    /** Folders under the app directory that are replaced as a whole. */
    private const FOLDERS = ['src', 'vendor', 'migrations', 'resources', 'bin', 'public/admin'];

    private const THEME_FILE = 'public/site-assets/tokens.css';

    /**
     * @param string $appDir  the installed core/ directory
     * @param string $workDir private folder for the journal and the replaced code (same filesystem)
     */
    public function __construct(
        private readonly string $appDir,
        private readonly string $workDir
    ) {
    }

    public function appDir(): string
    {
        return $this->appDir;
    }

    /** Whether an update has been applied (or half applied) and not yet confirmed or rolled back. */
    public function isPending(): bool
    {
        return is_file($this->journalFile());
    }

    /**
     * @param string $releaseDir staged release containing core/ (and, for shared hosting, index.php)
     */
    public function apply(string $releaseDir): void
    {
        if ($this->isPending()) {
            throw new RuntimeException('An earlier update has not been confirmed or rolled back.');
        }

        $source = $releaseDir . '/core';
        foreach (['src', 'vendor', 'public'] as $required) {
            if (!is_dir($source . '/' . $required)) {
                throw new RuntimeException("The release is incomplete: core/{$required} is missing.");
            }
        }

        $plan = $this->plan($releaseDir);
        $this->assertWritable($plan);

        $this->makeDir($this->workDir . '/old');
        $this->makeDir($this->workDir . '/new');
        if (!copy(__FILE__, $this->workDir . '/UpdateInstaller.php')) {
            throw new RuntimeException('Could not save the recovery copy.');
        }
        file_put_contents($this->workDir . '/recover.php', $this->recoveryScript());

        // Copy everything next to the site first, so the swap itself is only renames.
        foreach ($plan as $i => $item) {
            $this->copy($item['from'], $this->workDir . '/new/' . $i);
        }

        $journal = [];
        $this->writeJournal($journal);

        try {
            foreach ($plan as $i => $item) {
                $existed = file_exists($item['to']);
                // Recorded before acting, so an interrupted swap can still be undone.
                $journal[] = ['to' => $item['to'], 'old' => $this->workDir . '/old/' . $i, 'existed' => $existed];
                $this->writeJournal($journal);

                if ($existed) {
                    $this->move($item['to'], $this->workDir . '/old/' . $i);
                }
                $this->makeDir(dirname($item['to']));
                $this->move($this->workDir . '/new/' . $i, $item['to']);
            }
        } catch (\Throwable $e) {
            $this->rollback();

            throw $e;
        }

        $this->resetOpcache();
    }

    /** Restores the code that was there before apply(). Safe to call again after an interruption. */
    public function rollback(): void
    {
        if (!$this->isPending()) {
            return;
        }

        $journal = json_decode((string) file_get_contents($this->journalFile()), true);
        if (!is_array($journal)) {
            throw new RuntimeException('The update journal is unreadable; restore from a backup.');
        }

        foreach (array_reverse($journal) as $step) {
            if (file_exists($step['old'])) {
                $this->delete($step['to']);
                $this->move($step['old'], $step['to']);
            } elseif (!$step['existed']) {
                $this->delete($step['to']);
            }
            // Otherwise the original was never moved, so it is still in place.
        }

        unlink($this->journalFile());
        $this->delete($this->workDir . '/new');
        $this->resetOpcache();
    }

    /** Accepts the new code and removes the replaced copy. */
    public function confirm(): void
    {
        if ($this->isPending()) {
            unlink($this->journalFile());
        }
        $this->delete($this->workDir . '/old');
        $this->delete($this->workDir . '/new');
    }

    /** @return list<array{from: string, to: string}> */
    private function plan(string $releaseDir): array
    {
        $source = $releaseDir . '/core';
        $plan = [];
        $add = static function (string $from, string $to) use (&$plan): void {
            if (file_exists($from)) {
                $plan[] = ['from' => $from, 'to' => $to];
            }
        };

        foreach (self::FOLDERS as $folder) {
            $add($source . '/' . $folder, $this->appDir . '/' . $folder);
        }

        // Loose files, one by one, so anything the owner added beside them stays.
        foreach (['', 'public', 'public/site-assets'] as $folder) {
            $dir = rtrim($source . '/' . $folder, '/');
            if (!is_dir($dir)) {
                continue;
            }
            foreach (new FilesystemIterator($dir, FilesystemIterator::SKIP_DOTS) as $file) {
                /** @var SplFileInfo $file */
                $relative = ltrim($folder . '/' . $file->getFilename(), '/');
                $keepTheme = $relative === self::THEME_FILE && is_file($this->appDir . '/' . $relative);
                if ($file->isFile() && !$keepTheme) {
                    $add($file->getPathname(), $this->appDir . '/' . $relative);
                }
            }
        }

        // Shared hosting keeps the front controller one level above core/.
        $docroot = dirname($this->appDir);
        $front = $docroot . '/index.php';
        if (is_file($front) && str_contains((string) file_get_contents($front), '/core')) {
            $add($releaseDir . '/index.php', $front);
            if (is_file($docroot . '/.htaccess')) {
                $add($releaseDir . '/.htaccess', $docroot . '/.htaccess');
            }
        }

        return $plan;
    }

    /** @param list<array{from: string, to: string}> $plan */
    private function assertWritable(array $plan): void
    {
        foreach ($plan as $item) {
            $parent = dirname($item['to']);
            while (!is_dir($parent)) {
                $parent = dirname($parent);
            }
            if (!is_writable($parent)) {
                throw new RuntimeException("The web server cannot write to {$parent}. Update this site by hand.");
            }
        }
    }

    private function copy(string $from, string $to): void
    {
        if (is_file($from)) {
            if (!copy($from, $to)) {
                throw new RuntimeException("Could not copy {$from}.");
            }
            chmod($to, basename($from) === 'bs' ? 0755 : 0644);

            return;
        }

        $this->makeDir($to);
        foreach (new FilesystemIterator($from, FilesystemIterator::SKIP_DOTS) as $child) {
            /** @var SplFileInfo $child */
            $this->copy($child->getPathname(), $to . '/' . $child->getFilename());
        }
    }

    private function makeDir(string $dir): void
    {
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new RuntimeException("Could not create {$dir}.");
        }
    }

    private function move(string $from, string $to): void
    {
        if (!rename($from, $to)) {
            throw new RuntimeException("Could not move {$from} to {$to}.");
        }
    }

    private function delete(string $path): void
    {
        if (is_file($path) || is_link($path)) {
            unlink($path);

            return;
        }
        if (!is_dir($path)) {
            return;
        }

        // Children first; links are removed, never followed.
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($path, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            /** @var SplFileInfo $item */
            $item->isDir() && !$item->isLink() ? rmdir($item->getPathname()) : unlink($item->getPathname());
        }
        rmdir($path);
    }

    private function journalFile(): string
    {
        return $this->workDir . '/journal.json';
    }

    /** @param list<array{to: string, old: string, existed: bool}> $journal */
    private function writeJournal(array $journal): void
    {
        $temp = $this->journalFile() . '.tmp';
        if (file_put_contents($temp, json_encode($journal)) === false || !rename($temp, $this->journalFile())) {
            throw new RuntimeException('Could not write the update journal.');
        }
    }

    private function recoveryScript(): string
    {
        return "<?php\n// Restores the code from before the last update: php " . 'recover.php' . "\n"
            . "if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }\n"
            . "require __DIR__ . '/UpdateInstaller.php';\n"
            . '(new BsCms\\Operations\\UpdateInstaller(' . var_export($this->appDir, true) . ", __DIR__))->rollback();\n"
            . "echo \"Previous code restored. The database was not changed.\\n\";\n";
    }

    private function resetOpcache(): void
    {
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }
        clearstatcache(true);
    }
}
