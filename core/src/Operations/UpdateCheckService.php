<?php

declare(strict_types=1);

namespace BsCms\Operations;

use Closure;
use Throwable;

/**
 * Asks GitHub whether a newer release exists. Read-only: it never downloads or installs anything.
 *
 * The answer is cached on disk so the admin does not call GitHub on every page load. Only the
 * repository address and a generic user agent are sent.
 */
final class UpdateCheckService
{
    public const DEFAULT_REPOSITORY = 'Brandsewa/bs-cms';

    private const SUCCESS_TTL = 6 * 3600;
    private const FAILURE_TTL = 3600;
    private const MAX_NOTES_BYTES = 20_000;
    private const HISTORY_SIZE = 20;

    /** @var Closure(string, array<string, string>): array{status: int, body: string} */
    private readonly Closure $fetch;

    /** @param Closure(string, array<string, string>): array{status: int, body: string} $fetch */
    public function __construct(
        private readonly string $cacheFile,
        private readonly string $currentVersion,
        Closure $fetch,
        private readonly string $repository = self::DEFAULT_REPOSITORY,
        private readonly bool $enabled = true
    ) {
        $this->fetch = $fetch;
    }

    /**
     * @return array{
     *     current_version: string, update_available: bool, check_failed: bool, checked_at: ?string,
     *     latest: ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}
     * }
     */
    public function status(bool $refresh = false): array
    {
        if (!$this->enabled || preg_match('#^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$#', $this->repository) !== 1) {
            return $this->present(null, false, null);
        }

        $cached = $this->readCache();
        if (!$refresh && $cached !== null) {
            $ttl = $cached['failed'] ? self::FAILURE_TTL : self::SUCCESS_TTL;
            if (time() - $cached['checked_at'] < $ttl) {
                return $this->present($cached['latest'], $cached['failed'], $cached['checked_at']);
            }
        }

        $failed = false;
        $latest = null;

        try {
            $response = ($this->fetch)(
                "https://api.github.com/repos/{$this->repository}/releases/latest",
                ['User-Agent' => 'BS-CMS', 'Accept' => 'application/vnd.github+json']
            );

            // 404 means nothing has been released yet, which is not a failure.
            if ($response['status'] === 200) {
                $data = json_decode($response['body'], true);
                $latest = is_array($data) ? $this->parseRelease($data) : null;
                $failed = $latest === null;
            } elseif ($response['status'] !== 404) {
                $failed = true;
            }
        } catch (Throwable) {
            $failed = true;
        }

        // A failed check keeps the last known release, so a notice does not flicker away.
        if ($failed) {
            $latest = $cached['latest'] ?? null;
        }

        $now = time();
        $this->writeCache(['checked_at' => $now, 'failed' => $failed, 'latest' => $latest]);

        return $this->present($latest, $failed, $now);
    }

    /**
     * Published releases, newest first, for the Updates page. Cached like the latest-release check.
     *
     * @return array{
     *     current_version: string, check_failed: bool,
     *     releases: list<array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}>
     * }
     */
    public function history(bool $refresh = false): array
    {
        $result = ['current_version' => $this->currentVersion, 'check_failed' => false, 'releases' => []];
        if (!$this->enabled || preg_match('#^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$#', $this->repository) !== 1) {
            return $result;
        }

        $file = $this->cacheFile . '.history';
        $raw = is_file($file) ? file_get_contents($file) : false;
        $cached = $raw === false ? null : json_decode($raw, true);
        if (!is_array($cached) || ($cached['repository'] ?? null) !== $this->repository || !is_array($cached['releases'] ?? null)) {
            $cached = null;
        }

        if (!$refresh && $cached !== null) {
            $failed = (bool) ($cached['failed'] ?? false);
            if (time() - (int) ($cached['checked_at'] ?? 0) < ($failed ? self::FAILURE_TTL : self::SUCCESS_TTL)) {
                /** @var list<array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}> $releases */
                $releases = $cached['releases'];

                return ['check_failed' => $failed, 'releases' => $releases] + $result;
            }
        }

        /** @var list<array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}> $releases */
        $releases = $cached['releases'] ?? [];
        $failed = true;

        try {
            $response = ($this->fetch)(
                "https://api.github.com/repos/{$this->repository}/releases?per_page=" . self::HISTORY_SIZE,
                ['User-Agent' => 'BS-CMS', 'Accept' => 'application/vnd.github+json']
            );
            $data = $response['status'] === 200 ? json_decode($response['body'], true) : null;
            if (is_array($data)) {
                $failed = false;
                $releases = [];
                foreach ($data as $item) {
                    if (!is_array($item) || !empty($item['draft']) || !empty($item['prerelease'])) {
                        continue;
                    }
                    $release = $this->parseRelease($item);
                    if ($release !== null) {
                        $releases[] = $release;
                    }
                }
                usort($releases, static fn (array $a, array $b): int => version_compare($b['version'], $a['version']));
            }
        } catch (Throwable) {
            // Keep what was known.
        }

        $this->store($file, ['checked_at' => time(), 'failed' => $failed, 'releases' => $releases]);

        return ['check_failed' => $failed, 'releases' => $releases] + $result;
    }

    /**
     * @param array<mixed> $data one release from the GitHub API
     * @return ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}
     */
    private function parseRelease(array $data): ?array
    {
        if (!is_string($data['tag_name'] ?? null)) {
            return null;
        }

        $version = ltrim($data['tag_name'], 'vV');
        if (preg_match('/^\d+\.\d+\.\d+$/', $version) !== 1) {
            return null;
        }

        $base = "https://github.com/{$this->repository}/releases/";
        $page = is_string($data['html_url'] ?? null) && str_starts_with($data['html_url'], $base)
            ? $data['html_url']
            : $base . 'latest';

        $download = null;
        foreach (is_array($data['assets'] ?? null) ? $data['assets'] : [] as $asset) {
            $url = is_array($asset) ? ($asset['browser_download_url'] ?? null) : null;
            if (is_string($url) && str_starts_with($url, $base . 'download/') && str_ends_with($url, '-shared.zip')) {
                $download = $url;
                break;
            }
        }

        $notes = is_string($data['body'] ?? null) ? $data['body'] : '';

        return [
            'version' => $version,
            'name' => is_string($data['name'] ?? null) && $data['name'] !== '' ? $data['name'] : "BS CMS {$version}",
            'notes' => mb_strcut($notes, 0, self::MAX_NOTES_BYTES, 'UTF-8'),
            'url' => $page,
            'download_url' => $download,
            'published_at' => is_string($data['published_at'] ?? null) ? $data['published_at'] : null,
        ];
    }

    /**
     * @param ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string} $latest
     * @return array{
     *     current_version: string, update_available: bool, check_failed: bool, checked_at: ?string,
     *     latest: ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}
     * }
     */
    private function present(?array $latest, bool $failed, ?int $checkedAt): array
    {
        return [
            'current_version' => $this->currentVersion,
            'update_available' => $latest !== null && version_compare($latest['version'], $this->currentVersion, '>'),
            'check_failed' => $failed,
            'checked_at' => $checkedAt === null ? null : gmdate('c', $checkedAt),
            'latest' => $latest,
        ];
    }

    /** @return ?array{checked_at: int, failed: bool, latest: ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string}} */
    private function readCache(): ?array
    {
        $raw = is_file($this->cacheFile) ? file_get_contents($this->cacheFile) : false;
        $data = $raw === false ? null : json_decode($raw, true);

        if (!is_array($data) || !is_int($data['checked_at'] ?? null) || ($data['repository'] ?? null) !== $this->repository) {
            return null;
        }

        /** @var ?array{version: string, name: string, notes: string, url: string, download_url: ?string, published_at: ?string} $latest */
        $latest = is_array($data['latest'] ?? null) ? $data['latest'] : null;

        return ['checked_at' => $data['checked_at'], 'failed' => (bool) ($data['failed'] ?? false), 'latest' => $latest];
    }

    /** @param array<string, mixed> $data */
    private function writeCache(array $data): void
    {
        $this->store($this->cacheFile, $data);
    }

    /** @param array<string, mixed> $data */
    private function store(string $file, array $data): void
    {
        $dir = dirname($file);
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            return;
        }

        @file_put_contents($file, json_encode($data + ['repository' => $this->repository]), LOCK_EX);
    }
}
