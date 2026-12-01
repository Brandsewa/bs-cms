<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Site;

use BsCms\Site\PuckRenderer;
use PHPUnit\Framework\TestCase;

/**
 * Visitor-facing output of page-builder widgets that previously differed from the editor
 * (docs/page-builder/page-builder-review-2026-12-01.md, P1-1 to P1-5).
 */
final class PuckRendererWidgetsTest extends TestCase
{
    private const FALLBACK_ICON = '<circle cx="12" cy="12" r="10"></circle><path d="M12 8v8M8 12h8"></path>';

    /**
     * @param list<array<string, mixed>> $content
     * @return array<string, mixed>
     */
    private static function page(array $content): array
    {
        return ['root' => ['props' => []], 'content' => $content];
    }

    public function testIconRendersAnyLucideIconTheEditorOffers(): void
    {
        $icons = require dirname(__DIR__, 3) . '/resources/icons/lucide.php';
        $this->assertGreaterThan(1500, count($icons), 'Full Lucide set expected, not a hand-picked subset.');

        foreach (['leaf', 'mountain', 'calendar', 'award', 'star'] as $name) {
            $html = (new PuckRenderer())->render(self::page([
                ['type' => 'Icon', 'props' => ['id' => 'i', 'settings' => ['icon' => $name]]],
            ]));
            $this->assertStringContainsString($icons[$name], $html, "Icon '{$name}' must render its own drawing.");
            $this->assertStringNotContainsString(self::FALLBACK_ICON, $html, "Icon '{$name}' must not fall back.");
        }
    }

    public function testIconNameIsSanitisedForTheClassAttribute(): void
    {
        $html = (new PuckRenderer())->render(self::page([
            ['type' => 'Icon', 'props' => ['id' => 'i', 'settings' => ['icon' => 'leaf" onmouseover="alert(1)']]],
        ]));
        // The quote is stripped, so nothing can break out of the class attribute into a new one.
        $this->assertStringNotContainsString('onmouseover=', $html);
        $this->assertStringNotContainsString('"alert', $html);
        $this->assertMatchesRegularExpression('#class="lucide lucide-[a-z0-9-]+ bs-icon__svg"#', $html);
    }

    public function testVideoEmbedsAndThePageCspAllowsTheirHosts(): void
    {
        $yt = (new PuckRenderer())->render(self::page([
            ['type' => 'Video', 'props' => ['id' => 'v', 'sourceType' => 'youtube', 'url' => 'https://youtu.be/aqz-KE-bpKQ']],
        ]));
        $this->assertStringContainsString('src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ', $yt);

        $vimeo = (new PuckRenderer())->render(self::page([
            ['type' => 'Video', 'props' => ['id' => 'v', 'sourceType' => 'vimeo', 'url' => 'https://vimeo.com/76979871']],
        ]));
        $this->assertStringContainsString('src="https://player.vimeo.com/video/76979871', $vimeo);

        // Every host the renderer embeds from must be allowed by the page CSP, or browsers block it.
        $csp = \BsCms\Site\SiteRendererController::pageCsp("'self'");
        $this->assertStringContainsString('frame-src https://www.youtube-nocookie.com https://player.vimeo.com', $csp);
        $this->assertStringContainsString("media-src 'self' https:", $csp);
        $this->assertStringContainsString("frame-ancestors 'none'", $csp, 'Pages must still refuse to be framed.');
    }

    public function testVideoWithoutAUsableSourceShowsVisitorsNothing(): void
    {
        foreach (['', 'not a url', 'javascript:alert(1)'] as $url) {
            $html = (new PuckRenderer())->render(self::page([
                ['type' => 'Video', 'props' => ['id' => 'v', 'sourceType' => 'file', 'url' => $url]],
            ]));
            $this->assertStringNotContainsString('bs-video__placeholder', $html, "No authoring text for url '{$url}'.");
            $this->assertStringNotContainsString('Enter a valid', $html);
        }
    }

    public function testNavMenuShowsTheSiteMenusAndNothingWhenEmpty(): void
    {
        $header = [['label' => 'About Tea', 'url' => '/about/'], ['label' => 'Tea Estates', 'url' => '/estates/']];
        $footer = [['label' => 'Contact', 'url' => '/contact/']];
        // Shape provided by SiteDataProvider: main and header are the header menu.
        $renderer = new PuckRenderer(null, ['main' => $header, 'header' => $header, 'footer' => $footer]);

        $main = $renderer->render(self::page([['type' => 'NavMenu', 'props' => ['id' => 'n', 'menuHandle' => 'main']]]));
        $this->assertStringContainsString('>About Tea</a>', $main);
        $this->assertStringContainsString('>Tea Estates</a>', $main);
        $this->assertStringNotContainsString('>Blog</a>', $main, 'No placeholder links once real menus exist.');

        $foot = $renderer->render(self::page([['type' => 'NavMenu', 'props' => ['id' => 'n', 'menuHandle' => 'footer']]]));
        $this->assertStringContainsString('>Contact</a>', $foot);

        // Only a 'header' key (older callers): 'main' still resolves to it.
        $headerOnly = (new PuckRenderer(null, ['header' => $header]))->render(self::page([['type' => 'NavMenu', 'props' => ['id' => 'n']]]));
        $this->assertStringContainsString('>About Tea</a>', $headerOnly);

        $empty = (new PuckRenderer())->render(self::page([['type' => 'NavMenu', 'props' => ['id' => 'n']]]));
        $this->assertStringNotContainsString('<nav', $empty, 'An empty menu renders nothing for visitors.');
    }

    public function testDynamicFieldResolvesTheCurrentEntry(): void
    {
        $page = self::page([['type' => 'DynamicField', 'props' => ['id' => 'd', 'source' => 'entry.title', 'tag' => 'p', 'fallback' => 'Fallback']]]);

        $this->assertStringContainsString('>About Darjeeling</p>', (new PuckRenderer())->render($page, ['title' => 'About Darjeeling']));
        $this->assertStringContainsString('>Fallback</p>', (new PuckRenderer())->render($page), 'Fallback only without an entry.');
    }

    public function testContactFormMarkupHasNoAuthoringTextForVisitors(): void
    {
        $html = (new PuckRenderer())->render(self::page([
            ['type' => 'ContactForm', 'props' => ['id' => 'c', 'formHandle' => 'contact-us', 'heading' => 'Ask us']],
        ]));
        $this->assertStringContainsString('data-bs-form="contact-us"', $html, 'embed.js still needs the handle.');
        $this->assertStringContainsString('>Ask us</h2>', $html);
        $this->assertStringNotContainsString('Embeds the published form', $html);
        $this->assertStringNotContainsString('placeholder-title', $html);
    }

    public function testButtonRendersItsIconOnTheChosenSide(): void
    {
        $icons = require dirname(__DIR__, 3) . '/resources/icons/lucide.php';
        $right = (new PuckRenderer())->render(self::page([
            ['type' => 'Button', 'props' => ['id' => 'b', 'text' => 'Go', 'link' => '/x', 'icon' => 'arrow-right', 'iconPosition' => 'right', 'size' => 'lg']],
        ]));
        $this->assertStringContainsString($icons['arrow-right'], $right);
        $this->assertMatchesRegularExpression('#<span>Go</span><svg[^>]+width="18"#', $right, 'Icon after the label, lg size = 18px.');

        $left = (new PuckRenderer())->render(self::page([
            ['type' => 'Button', 'props' => ['id' => 'b', 'text' => 'Go', 'link' => '/x', 'icon' => 'arrow-left']],
        ]));
        $this->assertMatchesRegularExpression('#</svg><span>Go</span>#', $left, 'Icon before the label by default.');

        $none = (new PuckRenderer())->render(self::page([
            ['type' => 'Button', 'props' => ['id' => 'b', 'text' => 'Go', 'link' => '/x']],
        ]));
        $this->assertStringNotContainsString('<svg', $none);
    }
}
