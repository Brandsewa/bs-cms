<?php

declare(strict_types=1);

namespace BsCms\CrawlerPolicy;

use BsCms\Security\HttpClient;
use Throwable;

final class CanaryChecker
{
    public function __construct(
        private readonly ?HttpClient $httpClient = null
    ) {
    }

    /**
     * Compare live robots.txt and verify crawlability with simulated user agents.
     *
     * @param string $siteBaseUrl e.g. "https://example.com"
     * @param string $expectedRobotsTxt
     * @return array{
     *     status: 'pass'|'fail'|'warning',
     *     live_robots_fetched: bool,
     *     differs: bool,
     *     checks: list<array{name: string, status: 'pass'|'fail'|'warn', message: string}>
     * }
     */
    public function check(string $siteBaseUrl, string $expectedRobotsTxt): array
    {
        $siteBaseUrl = rtrim(trim($siteBaseUrl), '/');
        $parsed = parse_url($siteBaseUrl);
        $scheme = is_array($parsed) ? strtolower((string) ($parsed['scheme'] ?? '')) : '';
        if (!in_array($scheme, ['http', 'https'], true) || empty($parsed['host'])) {
            return [
                'status' => 'warning',
                'live_robots_fetched' => false,
                'differs' => false,
                'checks' => [[
                    'name' => 'tech.robots.invalid_url',
                    'status' => 'warn',
                    'message' => 'Invalid site_url: must be a public http:// or https:// URL.',
                ]],
            ];
        }

        $robotsUrl = "{$siteBaseUrl}/robots.txt";

        $checks = [];
        $liveRobots = null;
        $fetched = false;

        try {
            $client = $this->httpClient ?? new HttpClient(5, 512 * 1024, 2);
            $resp = $client->get($robotsUrl, ['User-Agent' => 'BS-CMS-Canary/1.0']);
            if ($resp['status'] === 200) {
                $liveRobots = $resp['body'];
                $fetched = true;
            }
        } catch (Throwable) {
            $fetched = false;
        }

        if (!$fetched) {
            $checks[] = [
                'name' => 'tech.robots.unreachable',
                'status' => 'warn',
                'message' => "Could not reach live robots.txt at {$robotsUrl}",
            ];
            return [
                'status' => 'warning',
                'live_robots_fetched' => false,
                'differs' => false,
                'checks' => $checks,
            ];
        }

        // Compare normalized content
        $normLive = trim(str_replace(["\r\n", "\r"], "\n", (string) $liveRobots));
        $normExpected = trim(str_replace(["\r\n", "\r"], "\n", $expectedRobotsTxt));

        $differs = $normLive !== $normExpected;
        if ($differs) {
            $checks[] = [
                'name' => 'tech.robots.live_differs',
                'status' => 'warn',
                'message' => 'Live robots.txt on host differs from active CMS policy version.',
            ];
        } else {
            $checks[] = [
                'name' => 'tech.robots.match',
                'status' => 'pass',
                'message' => 'Live robots.txt matches active CMS policy exactly.',
            ];
        }

        // Check if search engines are blocked
        if (preg_match('/User-agent:\s*(Googlebot|Bingbot)\s*\nDisallow:\s*\/\s*(\n|$)/i', $normLive)) {
            $checks[] = [
                'name' => 'tech.robots.blocks_search',
                'status' => 'fail',
                'message' => 'Live robots.txt blocks Googlebot or Bingbot from indexing.',
            ];
        }

        $overallStatus = 'pass';
        foreach ($checks as $c) {
            if ($c['status'] === 'fail') {
                $overallStatus = 'fail';
                break;
            }
            if ($c['status'] === 'warn') {
                $overallStatus = 'warning';
            }
        }

        return [
            'status' => $overallStatus,
            'live_robots_fetched' => true,
            'differs' => $differs,
            'checks' => $checks,
        ];
    }
}
