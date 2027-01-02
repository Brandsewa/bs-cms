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

    /** Mirrors packages/page-builder/test/layout.test.ts (React renderer). */
    public function testRowLayoutsStackOnMobileUnlessTurnedOff(): void
    {
        $render = fn (array $settings) => (new PuckRenderer())->render(self::page([
            ['type' => 'Block', 'props' => ['id' => 'b', 'settings' => $settings]],
        ]));

        $this->assertStringContainsString('class="bs-block bs-layout--row bs-layout--stack-mobile"', $render(['flexDirection' => 'row']));
        $this->assertStringContainsString('class="bs-block bs-layout--row"', $render(['flexDirection' => 'row', 'stackOnMobile' => false]));
        $this->assertStringContainsString('class="bs-block"', $render(['flexDirection' => 'column']));
        $this->assertStringContainsString(
            'class="bs-section bs-section--deferred bs-reveal-fade-up"',
            (new PuckRenderer())->render(self::page([
                ['type' => 'Section', 'props' => ['id' => 's', 'settings' => ['deferRendering' => true, 'revealAnimation' => 'fade-up']]],
            ])),
            'Deferred/reveal classes must reach visitors (their CSS now ships to the site).'
        );
    }

    public function testLayoutTextColourAlsoSetsHeadingAndOutlineVariables(): void
    {
        $html = (new PuckRenderer())->render(self::page([
            ['type' => 'Section', 'props' => ['id' => 's', 'settings' => ['backgroundColor' => '#1e3d2b', 'color' => '#ffffff']]],
        ]));
        foreach (['color:#ffffff', '--color-heading:#ffffff', '--color-text:#ffffff', '--bs-outline-color:#ffffff'] as $decl) {
            $this->assertStringContainsString($decl, $html);
        }

        // Anything that isn't a plain colour never reaches the custom properties.
        $evil = (new PuckRenderer())->render(self::page([
            ['type' => 'Section', 'props' => ['id' => 's', 'settings' => ['color' => 'red;background:url(//x)']]],
        ]));
        $this->assertStringNotContainsString('--color-heading', $evil);
    }

    public function testVideoHasAnAccessibleNameAndOptionalCaptions(): void
    {
        $render = fn (array $props) => (new PuckRenderer())->render(self::page([['type' => 'Video', 'props' => ['id' => 'v', ...$props]]]));

        $file = $render(['sourceType' => 'file', 'url' => '/media/a.mp4', 'title' => 'Picking "first flush"', 'captions' => '/media/a.vtt']);
        $this->assertStringContainsString('aria-label="Picking &quot;first flush&quot;"', $file);
        $this->assertStringContainsString('<track kind="captions" src="/media/a.vtt"', $file);

        $unsafe = $render(['sourceType' => 'file', 'url' => '/media/a.mp4', 'captions' => 'javascript:alert(1)']);
        $this->assertStringNotContainsString('<track', $unsafe);
        $this->assertStringContainsString('aria-label="Video"', $unsafe);

        $yt = $render(['sourceType' => 'youtube', 'url' => 'https://youtu.be/aqz-KE-bpKQ', 'title' => 'Estate tour']);
        $this->assertStringContainsString('title="Estate tour"', $yt);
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

    public function testNewLightweightWidgetsRenderCleanlyAndSanitizeUrls(): void
    {
        $renderer = new PuckRenderer();

        $logo = $renderer->render(self::page([
            [
                'type' => 'Logo',
                'props' => [
                    'id' => 'logo-1',
                    'lightSrc' => 'https://example.com/light.svg',
                    'darkSrc' => 'https://example.com/dark.svg',
                    'alt' => 'Brand',
                    'width' => '150px',
                    'height' => '40px',
                    'align' => 'center',
                ],
            ],
        ]));
        $this->assertStringContainsString('<picture class="bs-logo__picture">', $logo);
        $this->assertStringContainsString('media="(prefers-color-scheme: dark)"', $logo);
        $this->assertStringContainsString('width="150" height="40"', $logo);

        $iconBoxes = $renderer->render(self::page([
            [
                'type' => 'IconBoxes',
                'props' => [
                    'id' => 'ib-1',
                    'columns' => 3,
                    'iconPosition' => 'top',
                    'items' => [
                        [
                            'icon' => 'star',
                            'title' => 'Quality',
                            'description' => 'Desc',
                            'buttonLabel' => 'Go',
                            'buttonUrl' => '/go',
                        ],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('bs-icon-boxes--top', $iconBoxes);
        $this->assertStringContainsString('href="/go"', $iconBoxes);

        $iconList = $renderer->render(self::page([
            [
                'type' => 'IconList',
                'props' => [
                    'id' => 'il-1',
                    'items' => [
                        [
                            'icon' => 'check',
                            'title' => 'Item',
                            'text' => 'Body',
                            'infoBoxText' => 'Extra',
                            'infoBoxMode' => 'collapsible',
                            'infoBoxLabel' => 'Info',
                        ],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('<details class="bs-icon-list__info-toggle"><summary>Info</summary>', $iconList);

        $hero = $renderer->render(self::page([
            [
                'type' => 'HeroSlider',
                'props' => [
                    'id' => 'hero-1',
                    'slides' => [
                        ['image' => 'https://example.com/h1.jpg', 'heading' => 'H1'],
                        ['image' => 'https://example.com/h2.jpg', 'heading' => 'H2'],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('data-bs-carousel=""', $hero);
        $this->assertStringContainsString('fetchpriority="high"', $hero);

        $gallery = $renderer->render(self::page([
            [
                'type' => 'ImageGallery',
                'props' => [
                    'id' => 'gal-1',
                    'layout' => 'grid',
                    'enableLightbox' => 'yes',
                    'items' => [
                        ['src' => 'https://example.com/g1.jpg', 'alt' => 'G1'],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('data-bs-lightbox-src="https://example.com/g1.jpg"', $gallery);

        $testimonials = $renderer->render(self::page([
            [
                'type' => 'Testimonials',
                'props' => [
                    'id' => 't-1',
                    'layout' => 'slider',
                    'items' => [
                        [
                            'rating' => 5,
                            'title' => 'Great',
                            'description' => 'Fast',
                            'reviewerName' => 'Ada',
                            'reviewerIcon' => 'user',
                        ],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('5 out of 5 stars', $testimonials);
        $this->assertStringContainsString('bs-testimonial-card__avatar-icon', $testimonials);

        $share = $renderer->render(self::page([
            [
                'type' => 'ShareButton',
                'props' => [
                    'id' => 's-1',
                    'label' => 'Share',
                    'shareUrl' => 'https://example.com/page',
                ],
            ],
        ]));
        $this->assertStringContainsString('data-bs-share=""', $share);
        $this->assertStringContainsString('data-share-url="https://example.com/page"', $share);

        $styled = $renderer->render(self::page([
            [
                'type' => 'IconBoxes',
                'props' => [
                    'id' => 'ib-styled',
                    'columns' => 2,
                    'items' => [['icon' => 'zap', 'title' => 'Fast', 'description' => 'Speed']],
                    'settings' => [
                        'customId' => 'features-box',
                        'customClass' => 'my-custom-box',
                        'backgroundColor' => '#f7f5ee',
                        'responsive' => [
                            'mobile' => ['backgroundColor' => '#1e3d2b'],
                        ],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('id="features-box"', $styled);
        $this->assertStringContainsString('my-custom-box', $styled);
        $this->assertStringContainsString('background-color:#f7f5ee', $styled);
        $this->assertStringContainsString('[id="features-box"]', $styled);

        $slider = $renderer->render(self::page([
            [
                'type' => 'Slider',
                'props' => [
                    'id' => 'slider-default',
                    'slides' => [
                        ['image' => 'https://example.com/logo.png', 'alt' => 'Logo', 'title' => 'Logo'],
                    ],
                ],
            ],
        ]));
        $this->assertStringContainsString('bs-slider--fixed-height', $slider);
        $this->assertStringContainsString('bs-slider--fit-contain', $slider);
        $this->assertStringContainsString('bs-slider--text-hidden', $slider);
        $this->assertStringContainsString('--bs-slider-height:120px', $slider);
        $this->assertStringContainsString('--bs-slider-ratio:auto', $slider);
        $this->assertStringContainsString('--bs-slider-fit:contain', $slider);
    }

    public function testRowLayoutAndCustomSizeClassesMatchTypeScript(): void
    {
        $renderer = new PuckRenderer();
        $html = $renderer->render([
            'root' => ['props' => []],
            'content' => [
                [
                    'type' => 'Container',
                    'props' => [
                        'id' => 'row-1',
                        'settings' => [
                            'display' => 'flex',
                            'flexDirection' => 'row',
                            'width' => '100%',
                            'columnGap' => '16',
                        ],
                    ],
                ],
            ],
            'zones' => [
                'row-1:default' => [
                    [
                        'type' => 'Block',
                        'props' => ['id' => 'b-equal', 'settings' => ['width' => '']],
                    ],
                    [
                        'type' => 'Block',
                        'props' => ['id' => 'b-custom', 'settings' => ['width' => '30%']],
                    ],
                ],
            ],
        ]);

        // Row container with default 100% width stays equal-capable (no bs-has-custom-size)
        $this->assertStringContainsString('id="row-1" class="bs-container bs-layout--row bs-layout--stack-mobile"', $html);
        // Default block shares equal width
        $this->assertStringContainsString('id="b-equal" class="bs-block"', $html);
        // Custom-width block gets bs-has-custom-size so flex: 0 0 auto lets width: 30% take effect
        $this->assertStringContainsString('id="b-custom" class="bs-block bs-has-custom-size"', $html);
    }
}
