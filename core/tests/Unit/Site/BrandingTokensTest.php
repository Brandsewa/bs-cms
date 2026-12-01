<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Site;

use BsCms\Site\PageLayout;
use PHPUnit\Framework\TestCase;

final class BrandingTokensTest extends TestCase
{
    public function testResponsiveHeadingSizesEmitValidMediaQueries(): void
    {
        $css = PageLayout::brandCssVars(['fs_h1_tablet' => '2rem', 'fs_h2_mobile' => '1.5rem']);

        $this->assertStringContainsString('@media (max-width: 1024px) {', $css);
        $this->assertStringContainsString('@media (max-width: 640px) {', $css);
        $this->assertStringNotContainsString('pxpx', $css);
    }

    public function testLightBodyTextUsesTheKeyTheAdminSaves(): void
    {
        $css = PageLayout::brandCssVars(['color_body_text' => '#123456']);
        $this->assertStringContainsString('#123456', $css);
    }

    public function testLightBodyTextFallsBackToLegacyKey(): void
    {
        $css = PageLayout::brandCssVars(['color_text' => '#654321']);
        $this->assertStringContainsString('#654321', $css);
    }

    public function testRobotsSitemapLinesBecomeAbsoluteWithoutTouchingOtherLines(): void
    {
        $robots = "User-agent: *\nAllow: /\n\nSitemap: /sitemap.xml\nSitemap: https://cdn.example.com/s.xml\n";
        $out = \BsCms\Site\SiteRendererController::absolutizeSitemapLines($robots, 'https://example.com/');

        $this->assertSame(
            "User-agent: *\nAllow: /\n\nSitemap: https://example.com/sitemap.xml\nSitemap: https://cdn.example.com/s.xml\n",
            $out
        );
    }

    /**
     * Every key the admin Branding screen can save must be defined in the built-in
     * `branding` singleton, otherwise saves are rejected with "Unknown field" (422).
     */
    public function testBrandingSchemaDefinesEveryAdminKey(): void
    {
        $schema = json_decode((string) file_get_contents(dirname(__DIR__, 3) . '/resources/schema/branding.json'), true);
        $this->assertIsArray($schema);
        $this->assertSame('branding', $schema['handle']);
        $this->assertSame('single', $schema['kind']);

        $expected = ['site_width', 'logo', 'logo_dark', 'favicon', 'logo_alt', 'font_heading', 'font_body'];
        foreach (['desktop', 'tablet', 'mobile'] as $device) {
            for ($i = 1; $i <= 6; $i++) {
                $expected[] = "fs_h{$i}_{$device}";
            }
        }
        foreach (['primary', 'secondary', 'accent', 'background', 'heading', 'body_text', 'button_bg', 'button_text', 'card_bg', 'card_text'] as $c) {
            $expected[] = "color_{$c}";
            $expected[] = "dark_{$c}";
        }
        foreach (['button', 'card', 'image'] as $group) {
            array_push($expected, "{$group}_radius", "{$group}_border_width", "{$group}_border_color");
        }

        $missing = array_diff($expected, array_keys($schema['fields']));
        $this->assertSame([], array_values($missing), 'Branding schema is missing admin keys.');
    }
}
