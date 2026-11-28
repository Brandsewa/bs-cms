<?php

declare(strict_types=1);

namespace BsCms\Content\Cache;

/**
 * Full-page HTML cache for the on-the-fly site renderer (WordPress-style
 * publish model). Rendered pages are stored per URL path under
 * storage/cache/site/; any relevant content event clears the whole cache —
 * sites are small, so a full flush is cheap and always correct.
 */
final class RenderedPageCache
{
    private const RESERVED_SEGMENTS = [
        'api',
        'admin',
        'oauth',
        'mcp',
        'media',
        'site-assets',
        'cache-html',
        'preview',
        'install',
        'installer',
        'health',
    ];

    private string $baseDir;
    private ?string $staticDir;

    public function __construct(string $baseDir, ?string $staticDir = null)
    {
        $this->baseDir = rtrim(str_replace('\\', '/', $baseDir), '/');
        $this->staticDir = $staticDir !== null && $staticDir !== ''
            ? rtrim(str_replace('\\', '/', $staticDir), '/')
            : null;
        if (!is_dir($this->baseDir)) {
            @mkdir($this->baseDir, 0750, true);
        }
    }

    /** @return array{status: int, body: string, content_type: string}|null */
    public function get(string $urlPath): ?array
    {
        $file = $this->filePath($urlPath);
        if (!is_file($file)) {
            return null;
        }

        $raw = @file_get_contents($file);
        if ($raw === false) {
            return null;
        }

        $data = json_decode($raw, true);
        if (!is_array($data) || !isset($data['body'])) {
            @unlink($file);

            return null;
        }

        return [
            'status' => (int) ($data['status'] ?? 200),
            'body' => (string) $data['body'],
            'content_type' => (string) ($data['content_type'] ?? 'text/html; charset=UTF-8'),
        ];
    }

    public function set(string $urlPath, int $status, string $contentType, string $body): void
    {
        $file = $this->filePath($urlPath);
        $dir = dirname($file);
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }

        $payload = json_encode([
            'status' => $status,
            'content_type' => $contentType,
            'body' => $body,
        ], JSON_THROW_ON_ERROR);

        $tmp = $file . '.tmp.' . bin2hex(random_bytes(4));
        if (@file_put_contents($tmp, $payload, LOCK_EX) !== false) {
            @rename($tmp, $file);
        } else {
            @unlink($tmp);
        }

        if (
            $this->staticDir !== null
            && $status === 200
            && str_starts_with(strtolower($contentType), 'text/html')
        ) {
            $staticFile = self::resolveStaticFilePath($this->staticDir, $urlPath);
            if ($staticFile !== null) {
                $staticParent = dirname($staticFile);
                if (!is_dir($staticParent)) {
                    @mkdir($staticParent, 0755, true);
                }
                $staticTmp = $staticFile . '.tmp.' . bin2hex(random_bytes(4));
                if (@file_put_contents($staticTmp, $body, LOCK_EX) !== false) {
                    @rename($staticTmp, $staticFile);
                } else {
                    @unlink($staticTmp);
                }
            }
        }
    }

    /**
     * Resolve a safe static HTML cache path for Apache/LiteSpeed zero-PHP pass-through.
     * Rejects traversal, query strings, dots, and reserved system namespaces.
     */
    public static function resolveStaticFilePath(string $staticDir, string $urlPath): ?string
    {
        $base = rtrim(str_replace('\\', '/', $staticDir), '/');
        if ($base === '' || str_contains($urlPath, '?') || str_contains($urlPath, '#') || str_contains($urlPath, "\0") || str_contains($urlPath, '\\')) {
            return null;
        }

        $trimmed = trim($urlPath, '/');
        if ($trimmed === '') {
            return $base . '/index.html';
        }

        $segments = explode('/', $trimmed);
        if (in_array(strtolower($segments[0]), self::RESERVED_SEGMENTS, true)) {
            return null;
        }

        foreach ($segments as $seg) {
            if (!preg_match('/^[a-zA-Z0-9_-]+$/', $seg)) {
                return null;
            }
        }

        return $base . '/' . implode('/', $segments) . '/index.html';
    }

    /**
     * Clear every cached page. Called on publish/unpublish/navigation/
     * settings/branding events — small sites re-render in milliseconds.
     */
    public function clear(): void
    {
        $this->clearDirectory($this->baseDir);
        if ($this->staticDir !== null) {
            $this->clearDirectory($this->staticDir);
        }
    }

    private function clearDirectory(string $targetDir): void
    {
        if (!is_dir($targetDir)) {
            return;
        }

        $items = @scandir($targetDir);
        if ($items === false) {
            return;
        }
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $targetDir . '/' . $item;
            if (is_dir($path)) {
                $this->deleteDirectory($path);
            } else {
                @unlink($path);
            }
        }
    }

    private function deleteDirectory(string $dir): void
    {
        $items = @scandir($dir);
        if ($items === false) {
            return;
        }
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $dir . '/' . $item;
            if (is_dir($path)) {
                $this->deleteDirectory($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }

    private function filePath(string $urlPath): string
    {
        return $this->baseDir . '/' . hash('sha256', $urlPath) . '.html';
    }
}
