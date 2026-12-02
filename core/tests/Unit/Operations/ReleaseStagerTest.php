<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Operations;

use BsCms\Operations\DatabaseBackupService;
use BsCms\Operations\ReleaseStager;
use BsCms\Operations\SelfUpdaterService;
use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use ReflectionClass;
use RuntimeException;
use ZipArchive;

final class ReleaseStagerTest extends TestCase
{
    private string $dir;
    /** @var non-empty-string */
    private string $secret;

    protected function setUp(): void
    {
        $this->dir = str_replace('\\', '/', sys_get_temp_dir()) . '/bs-stage-' . bin2hex(random_bytes(6));
        mkdir($this->dir, 0700, true);

        $pair = sodium_crypto_sign_keypair();
        $this->secret = sodium_crypto_sign_secretkey($pair);
        file_put_contents($this->dir . '/key.pub', base64_encode(sodium_crypto_sign_publickey($pair)) . "\n");
    }

    protected function tearDown(): void
    {
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($this->dir, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($items as $item) {
            $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
        }
        rmdir($this->dir);
    }

    /** @param array<string, string> $entries */
    private function zip(array $entries): string
    {
        $path = $this->dir . '/source.zip';
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach ($entries as $name => $content) {
            $zip->addFromString($name, $content);
        }
        $zip->close();

        return (string) file_get_contents($path);
    }

    private function stager(string $zip, ?string $signingKey = null, string $keyFile = 'key.pub'): ReleaseStager
    {
        $sums = hash('sha256', $zip) . "  bs-cms-1.4.0-shared.zip\n";
        $signature = sodium_crypto_sign_detached($sums, $signingKey !== null && $signingKey !== '' ? $signingKey : $this->secret);

        $backups = (new ReflectionClass(DatabaseBackupService::class))->newInstanceWithoutConstructor();

        return new ReleaseStager(
            $this->dir . '/work',
            $this->dir . '/' . $keyFile,
            new SelfUpdaterService($this->dir, $backups),
            static fn (string $url): string => match (basename($url)) {
                'SHA256SUMS' => $sums,
                'SHA256SUMS.sig' => $signature,
                default => $zip,
            }
        );
    }

    private function release(): string
    {
        return $this->zip(['core/src/Kernel/Application.php' => "<?php const VERSION = '1.4.0';", 'index.php' => 'index']);
    }

    public function testStagesASignedRelease(): void
    {
        $staged = $this->stager($this->release())->stage('1.4.0');

        $this->assertFileExists($staged . '/core/src/Kernel/Application.php');
        $this->assertFileExists($staged . '/index.php');
    }

    public function testRejectsASignatureFromAnotherKey(): void
    {
        $other = sodium_crypto_sign_secretkey(sodium_crypto_sign_keypair());

        $this->expectExceptionMessage('signature check');
        $this->stager($this->release(), $other)->stage('1.4.0');
    }

    public function testRejectsPathsThatLeaveTheStagingFolder(): void
    {
        $zip = $this->zip(['core/src/Kernel/Application.php' => "VERSION = '1.4.0'", '../escape.php' => 'x']);

        $this->expectExceptionMessage('unsafe path');
        $this->stager($zip)->stage('1.4.0');
    }

    public function testRejectsAReleaseOfADifferentVersion(): void
    {
        $zip = $this->zip(['core/src/Kernel/Application.php' => "VERSION = '1.2.0'"]);

        $this->expectExceptionMessage('does not contain version 1.4.0');
        $this->stager($zip)->stage('1.4.0');
    }

    public function testRefusesWithoutAReleaseKeyOrAVersionNumber(): void
    {
        $this->assertFalse($this->stager($this->release(), null, 'missing.pub')->canVerify());

        $this->expectException(RuntimeException::class);
        $this->stager($this->release())->stage('../1.4.0');
    }
}
