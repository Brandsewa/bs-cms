<?php

declare(strict_types=1);

namespace BsCms\Operations;

use Closure;
use RuntimeException;
use ZipArchive;

/**
 * Downloads a release, proves it was signed with our key, and unpacks it into a private staging
 * folder. It never touches the installed files.
 */
final class ReleaseStager
{
    private const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;

    /** @var Closure(string): string */
    private readonly Closure $download;

    /**
     * @param Closure(string): string $download returns the body of a URL, or throws
     * @param string $publicKeyFile base64 Ed25519 public key shipped with the installed version
     */
    public function __construct(
        private readonly string $workDir,
        private readonly string $publicKeyFile,
        private readonly SelfUpdaterService $verifier,
        Closure $download,
        private readonly string $repository = UpdateCheckService::DEFAULT_REPOSITORY
    ) {
        $this->download = $download;
    }

    /** Whether this install can verify releases at all. */
    public function canVerify(): bool
    {
        return $this->publicKey() !== null;
    }

    /**
     * @return string folder holding the verified release (contains core/)
     */
    public function stage(string $version): string
    {
        if (preg_match('/^\d+\.\d+\.\d+$/', $version) !== 1) {
            throw new RuntimeException('That is not a release version.');
        }

        $publicKey = $this->publicKey() ?? throw new RuntimeException('This install has no release key, so it cannot verify updates.');

        $base = "https://github.com/{$this->repository}/releases/download/v{$version}/";
        $zipName = "bs-cms-{$version}-shared.zip";

        $sums = ($this->download)($base . 'SHA256SUMS');
        $signature = ($this->download)($base . 'SHA256SUMS.sig');

        $dir = $this->workDir . '/' . $version . '-' . bin2hex(random_bytes(6));
        if (!mkdir($dir . '/release', 0700, true)) {
            throw new RuntimeException('Could not create the staging folder.');
        }

        $zipPath = $dir . '/' . $zipName;
        if (file_put_contents($zipPath, ($this->download)($base . $zipName)) === false) {
            throw new RuntimeException('Could not save the download.');
        }

        if (!$this->verifier->verifyRelease($zipPath, $sums, $signature, $publicKey)) {
            unlink($zipPath);
            throw new RuntimeException('The download failed its signature check and was discarded.');
        }

        $this->unpack($zipPath, $dir . '/release');
        unlink($zipPath);

        // The signature covers the file name, but confirm the contents are the version asked for.
        $application = $dir . '/release/core/src/Kernel/Application.php';
        if (!is_file($application) || !str_contains((string) file_get_contents($application), "VERSION = '{$version}'")) {
            throw new RuntimeException("The release does not contain version {$version}.");
        }

        return $dir . '/release';
    }

    private function unpack(string $zipPath, string $target): void
    {
        $zip = new ZipArchive();
        if ($zip->open($zipPath) !== true) {
            throw new RuntimeException('The release archive cannot be opened.');
        }

        $total = 0;
        $files = [];

        // Check every entry before writing any of them.
        for ($i = 0; $i < $zip->numFiles; ++$i) {
            $stat = $zip->statIndex($i);
            $name = $stat === false ? '' : $stat['name'];

            if (
                $name === '' || str_starts_with($name, '/') || str_contains($name, '\\') || str_contains($name, ':')
                || in_array('..', explode('/', $name), true)
            ) {
                throw new RuntimeException('The release archive contains an unsafe path.');
            }

            $total += $stat['size'];
            if ($total > self::MAX_UNPACKED_BYTES) {
                throw new RuntimeException('The release archive is unexpectedly large.');
            }

            // Symlink entries (admin/, media/, site-assets/ in the shared layout) already exist on
            // an installed site and are never recreated.
            $opsys = $attributes = 0;
            $isLink = $zip->getExternalAttributesIndex($i, $opsys, $attributes)
                && (($attributes >> 16) & 0170000) === 0120000;

            if (!$isLink && !str_ends_with($name, '/')) {
                $files[] = $name;
            }
        }

        if ($files === [] || !$zip->extractTo($target, $files)) {
            throw new RuntimeException('The release archive could not be unpacked.');
        }

        $zip->close();
    }

    private function publicKey(): ?string
    {
        if (!is_file($this->publicKeyFile)) {
            return null;
        }

        $key = base64_decode(trim((string) file_get_contents($this->publicKeyFile)), true);

        return $key !== false && strlen($key) === SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES ? $key : null;
    }
}
