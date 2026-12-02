<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Operations;

use BsCms\Operations\UpdateCheckService;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class UpdateCheckServiceTest extends TestCase
{
    private string $cache;
    private int $calls = 0;

    protected function setUp(): void
    {
        $this->cache = sys_get_temp_dir() . '/bs-update-' . bin2hex(random_bytes(6)) . '.json';
        $this->calls = 0;
    }

    protected function tearDown(): void
    {
        foreach ([$this->cache, $this->cache . '.history'] as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
    }

    private function service(string $current, int $status = 200, string $tag = 'v1.4.0', bool $enabled = true): UpdateCheckService
    {
        $base = 'https://github.com/Brandsewa/bs-cms/releases/';
        $body = (string) json_encode([
            'tag_name' => $tag,
            'name' => 'Release',
            'body' => 'Notes',
            'html_url' => 'https://evil.example/release',
            'assets' => [
                ['browser_download_url' => 'https://evil.example/x-shared.zip'],
                ['browser_download_url' => $base . "download/{$tag}/bs-cms-1.4.0-shared.zip"],
            ],
        ]);

        return new UpdateCheckService($this->cache, $current, function () use ($status, $body): array {
            ++$this->calls;
            if ($status === 0) {
                throw new RuntimeException('offline');
            }

            return ['status' => $status, 'body' => $body];
        }, enabled: $enabled);
    }

    public function testReportsANewerReleaseAndOnlyTrustsRepositoryLinks(): void
    {
        $status = $this->service('1.3.0')->status();

        $this->assertTrue($status['update_available']);
        $this->assertFalse($status['check_failed']);
        $this->assertSame('1.4.0', $status['latest']['version'] ?? null);
        $this->assertSame('https://github.com/Brandsewa/bs-cms/releases/latest', $status['latest']['url']);
        $this->assertStringStartsWith('https://github.com/Brandsewa/bs-cms/', (string) ($status['latest']['download_url'] ?? ''));
    }

    public function testSameOrOlderReleaseIsNotAnUpdate(): void
    {
        $this->assertFalse($this->service('1.4.0')->status()['update_available']);
        $this->assertFalse($this->service('1.10.0')->status()['update_available']);
    }

    public function testCachesUntilAskedToRefresh(): void
    {
        $service = $this->service('1.3.0');
        $service->status();
        $service->status();
        $this->assertSame(1, $this->calls);

        $service->status(true);
        $this->assertSame(2, $this->calls);
    }

    public function testFailureKeepsTheLastKnownRelease(): void
    {
        $this->service('1.3.0')->status();
        $status = $this->service('1.3.0', 0)->status(true);

        $this->assertTrue($status['check_failed']);
        $this->assertTrue($status['update_available']);
    }

    public function testNoReleaseYetIsNotAFailureButServerErrorsAre(): void
    {
        $this->assertFalse($this->service('1.3.0', 404)->status()['check_failed']);
        $this->assertTrue($this->service('1.3.0', 500)->status(true)['check_failed']);
    }

    public function testUnrecognisedTagIsIgnored(): void
    {
        $status = $this->service('1.3.0', 200, 'api-v2')->status();

        $this->assertFalse($status['update_available']);
        $this->assertNull($status['latest']);
    }

    public function testHistoryListsPublishedReleasesNewestFirstAndSurvivesFailure(): void
    {
        $body = (string) json_encode([
            ['tag_name' => 'v1.9.0', 'body' => 'nine'],
            ['tag_name' => 'v1.10.0', 'body' => 'ten'],
            ['tag_name' => 'v2.0.0', 'draft' => true],
            ['tag_name' => 'v2.1.0', 'prerelease' => true],
            ['tag_name' => 'api-v2'],
        ]);
        $online = new UpdateCheckService($this->cache, '1.9.0', static fn (): array => ['status' => 200, 'body' => $body]);

        $this->assertSame(['1.10.0', '1.9.0'], array_column($online->history()['releases'], 'version'));

        $offline = new UpdateCheckService($this->cache, '1.9.0', static fn (): array => throw new RuntimeException('offline'));
        $this->assertFalse($offline->history()['check_failed']);
        $again = $offline->history(true);
        $this->assertTrue($again['check_failed']);
        $this->assertCount(2, $again['releases']);
    }

    public function testDisabledNeverContactsGitHub(): void
    {
        $this->assertFalse($this->service('1.3.0', enabled: false)->status(true)['update_available']);
        $this->assertSame(0, $this->calls);
    }
}
