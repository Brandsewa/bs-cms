<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Site;

use BsCms\Content\Cache\RenderedPageCache;
use BsCms\Site\PuckRenderer;
use BsCms\Site\TiptapRenderer;
use PHPUnit\Framework\TestCase;

final class SiteRendererTest extends TestCase
{
    // -----------------------------------------------------------------
    // TiptapRenderer
    // -----------------------------------------------------------------

    public function testRendersParagraphWithMarks(): void
    {
        $doc = [
            'type' => 'doc',
            'content' => [
                ['type' => 'paragraph', 'content' => [
                    ['type' => 'text', 'text' => 'Hello ', 'marks' => null],
                    ['type' => 'text', 'text' => 'world', 'marks' => [['type' => 'bold']]],
                    ['type' => 'text', 'text' => ' & friends', 'marks' => [['type' => 'italic']]],
                ]],
            ],
        ];
        $html = (new TiptapRenderer())->render($doc);
        $this->assertStringContainsString('<p>Hello <strong>world</strong><em> &amp; friends</em></p>', $html);
    }

    public function testRendersHeadingAndLists(): void
    {
        $doc = [
            'type' => 'doc',
            'content' => [
                ['type' => 'heading', 'attrs' => ['level' => 2], 'content' => [['type' => 'text', 'text' => 'Title']]],
                ['type' => 'bulletList', 'content' => [
                    ['type' => 'listItem', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'One']]]]],
                    ['type' => 'listItem', 'content' => [['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'Two']]]]],
                ]],
            ],
        ];
        $html = (new TiptapRenderer())->render($doc);
        $this->assertStringContainsString('<h2>Title</h2>', $html);
        $this->assertStringContainsString('<ul>', $html);
        $this->assertSame(2, substr_count($html, '<li>'));
    }

    public function testLinkMarkEscapesHrefAndAddsRel(): void
    {
        $doc = [
            'type' => 'doc',
            'content' => [
                ['type' => 'paragraph', 'content' => [
                    ['type' => 'text', 'text' => 'x', 'marks' => [['type' => 'link', 'attrs' => ['href' => 'https://example.com/a%22b']]]],
                ]],
            ],
        ];
        $html = (new TiptapRenderer())->render($doc);
        $this->assertStringContainsString('href="https://example.com/a%22b"', $html);
        $this->assertStringContainsString('rel="noopener noreferrer"', $html);
    }

    public function testUnsafeUrlFallsBackToHash(): void
    {
        $doc = [
            'type' => 'doc',
            'content' => [
                ['type' => 'paragraph', 'content' => [
                    ['type' => 'text', 'text' => 'x', 'marks' => [['type' => 'link', 'attrs' => ['href' => 'javascript:alert(1)']]]],
                ]],
            ],
        ];
        $html = (new TiptapRenderer())->render($doc);
        $this->assertStringContainsString('href="#"', $html);
    }

    public function testObfuscatedScriptSchemeIsRejected(): void
    {
        $this->assertFalse(TiptapRenderer::isSafeUrl('&#106;avascript:alert(1)'));
        $this->assertFalse(TiptapRenderer::isSafeUrl('//evil.example'));
        $this->assertTrue(TiptapRenderer::isSafeUrl('/relative/path'));
        $this->assertTrue(TiptapRenderer::isSafeUrl('mailto:a@b.c'));
        $this->assertTrue(TiptapRenderer::isSafeUrl('bs://entry/foo'));
    }

    public function testCalloutAndFaqNodes(): void
    {
        $doc = [
            'type' => 'doc',
            'content' => [
                ['type' => 'callout', 'attrs' => ['variant' => 'warning', 'title' => 'Careful'], 'content' => [
                    ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'msg']]],
                ]],
                ['type' => 'faq', 'attrs' => ['items' => [['question' => 'Q?', 'answer' => 'A.']]]],
            ],
        ];
        $html = (new TiptapRenderer())->render($doc);
        $this->assertStringContainsString('callout-warning', $html);
        $this->assertStringContainsString('<strong>Careful</strong>', $html);
        $this->assertStringContainsString('<summary>Q?</summary>', $html);
    }

    public function testEmptyDocReturnsEmptyString(): void
    {
        $this->assertSame('', (new TiptapRenderer())->render(null));
        $this->assertSame('', (new TiptapRenderer())->render(['type' => 'doc']));
    }

    // -----------------------------------------------------------------
    // PuckRenderer
    // -----------------------------------------------------------------

    public function testRendersSectionContainerBlockAndTextWithZones(): void
    {
        $html = (new PuckRenderer())->render([
            'content' => [
                ['type' => 'Section', 'props' => [
                    'id' => 'sec-1',
                    'settings' => [
                        'tag' => 'section',
                        'backgroundColor' => '#1e3d2b',
                        'padding' => ['top' => '60', 'right' => '20', 'bottom' => '60', 'left' => '20', 'unit' => 'px'],
                    ],
                ]],
            ],
            'zones' => [
                'sec-1:default' => [
                    ['type' => 'Container', 'props' => [
                        'id' => 'con-1',
                        'settings' => ['maxWidth' => '1200px', 'gap' => '24'],
                    ]],
                ],
                'con-1:default' => [
                    ['type' => 'Block', 'props' => [
                        'id' => 'blk-1',
                        'settings' => ['width' => '100%'],
                    ]],
                ],
                'blk-1:default' => [
                    ['type' => 'Text', 'props' => [
                        'id' => 'txt-1',
                        'settings' => ['text' => 'Welcome to Bricks on BS CMS', 'tag' => 'h1', 'fontSize' => '32px', 'color' => '#ffffff'],
                    ]],
                ],
            ],
        ]);
        $this->assertStringContainsString('<section id="sec-1" class="bs-section"', $html);
        $this->assertStringContainsString('background-color:#1e3d2b', $html);
        $this->assertStringContainsString('<div id="con-1" class="bs-container"', $html);
        $this->assertStringContainsString('max-width:1200px', $html);
        $this->assertStringContainsString('<div id="blk-1" class="bs-block"', $html);
        $this->assertStringContainsString('<h1 id="txt-1" class="bs-text"', $html);
        $this->assertStringContainsString('Welcome to Bricks on BS CMS</h1>', $html);
    }

    public function testTextWidgetWordLimitAndLink(): void
    {
        $html = (new PuckRenderer())->render([
            'content' => [
                ['type' => 'Text', 'props' => [
                    'id' => 'txt-limited',
                    'settings' => [
                        'text' => 'One two three four five six',
                        'wordsLimit' => 3,
                        'readMore' => '...',
                        'link' => 'https://example.com',
                        'linkTarget' => '_blank',
                    ],
                ]],
            ],
        ]);
        $this->assertStringContainsString('One two three ...', $html);
        $this->assertStringNotContainsString('four five', $html);
        $this->assertStringContainsString('href="https://example.com"', $html);
        $this->assertStringContainsString('target="_blank"', $html);
    }

    public function testRendersIconElement(): void
    {
        $html = (new PuckRenderer())->render([
            'content' => [
                ['type' => 'Icon', 'props' => [
                    'id' => 'icon-star',
                    'settings' => [
                        'icon' => 'star',
                        'size' => 48,
                        'color' => '#ffaa00',
                        'strokeWidth' => 2,
                        'align' => 'center',
                        'backgroundColor' => '#fffbeb',
                        'borderRadius' => '9999px',
                        'padding' => ['top' => '16', 'right' => '16', 'bottom' => '16', 'left' => '16', 'unit' => 'px'],
                        'link' => 'https://example.com/stars',
                        'linkTarget' => '_blank',
                    ],
                ]],
            ],
        ]);
        $this->assertStringContainsString('id="icon-star"', $html);
        $this->assertStringContainsString('class="bs-icon-wrapper"', $html);
        $this->assertStringContainsString('justify-content:center', $html);
        $this->assertStringContainsString('href="https://example.com/stars"', $html);
        $this->assertStringContainsString('target="_blank"', $html);
        $this->assertStringContainsString('class="bs-icon-badge"', $html);
        $this->assertStringContainsString('background-color:#fffbeb', $html);
        $this->assertStringContainsString('border-radius:9999px', $html);
        $this->assertStringContainsString('padding-top:16px', $html);
        $this->assertStringContainsString('<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"', $html);
        $this->assertStringContainsString('stroke="#ffaa00"', $html);
        $this->assertStringContainsString('lucide-star', $html);
    }

    public function testRendersImageBlockAndContactFormAndDropsUnsafeImageSrc(): void
    {
        $renderer = new PuckRenderer();
        $html = $renderer->render([
            'content' => [
                ['type' => 'ImageBlock', 'props' => [
                    'id' => 'img-1',
                    'src' => '/media/photo.webp',
                    'alt' => 'Sample',
                    'caption' => 'Caption text',
                ]],
                ['type' => 'ImageBlock', 'props' => [
                    'id' => 'img-bad',
                    'src' => 'javascript:alert(1)',
                    'alt' => 'Bad',
                ]],
                ['type' => 'ContactForm', 'props' => [
                    'id' => 'cf-1',
                    'formHandle' => 'contact-us',
                    'heading' => 'Get in touch',
                    'subheading' => 'Say hello',
                ]],
            ],
        ]);

        $this->assertStringContainsString('<figure id="img-1" class="bs-image">', $html);
        $this->assertStringContainsString('src="/media/photo.webp"', $html);
        $this->assertStringContainsString('Caption text', $html);
        $this->assertStringNotContainsString('javascript:', $html);
        $this->assertStringContainsString('data-bs-form="contact-us"', $html);
        $this->assertStringContainsString('Get in touch', $html);
    }

    public function testRendersCollectionLoopServerCardsWhenLoaderProvided(): void
    {
        $renderer = new PuckRenderer(function (string $collection, int $limit, string $sort): array {
            $this->assertSame('hotels', $collection);
            $this->assertSame(4, $limit);
            $this->assertSame('-published_at', $sort);
            return [
                [
                    'slug' => 'grand-palace',
                    'title' => 'Grand Palace',
                    'summary' => 'Lakeside stay',
                    'data' => ['city' => 'Udaipur', 'price' => 250],
                ],
            ];
        });

        $html = $renderer->render([
            'content' => [
                ['type' => 'CollectionLoop', 'props' => [
                    'id' => 'loop-1',
                    'collection' => 'hotels',
                    'heading' => 'Top Stays',
                    'limit' => 4,
                    'columns' => '2',
                    'sort' => '-published_at',
                    'filterFields' => 'city',
                    'displayFields' => 'city,price',
                    'enableSearch' => true,
                ]],
            ],
        ]);

        $this->assertStringContainsString('bs-collection-loop--cols-2', $html);
        $this->assertStringContainsString('data-bs-collection="hotels"', $html);
        $this->assertStringContainsString('data-bs-filters="city"', $html);
        $this->assertStringContainsString('Grand Palace', $html);
        $this->assertStringContainsString('href="/hotels/grand-palace/"', $html);
        $this->assertStringContainsString('Udaipur', $html);
    }

    public function testUnknownBlockTypeIsDropped(): void
    {
        $html = (new PuckRenderer())->render([
            'content' => [
                ['type' => 'Mystery', 'props' => ['x' => 1]],
                ['type' => 'Text', 'props' => ['id' => 't1', 'settings' => ['text' => 'Valid']]],
            ],
        ]);
        $this->assertStringContainsString('bs-text', $html);
        $this->assertStringNotContainsString('Mystery', $html);
    }

    // -----------------------------------------------------------------
    // RenderedPageCache
    // -----------------------------------------------------------------

    public function testPageCacheSetGetClear(): void
    {
        $dir = sys_get_temp_dir() . '/bs_cms_site_cache_' . bin2hex(random_bytes(6));
        $cache = new RenderedPageCache($dir);

        $this->assertNull($cache->get('/home'));
        $cache->set('/home', 200, 'text/html; charset=UTF-8', '<html>cached</html>');
        $hit = $cache->get('/home');
        $this->assertNotNull($hit);
        $this->assertSame(200, $hit['status']);
        $this->assertSame('<html>cached</html>', $hit['body']);

        $cache->set('/blog/foo', 200, 'text/html; charset=UTF-8', 'post');
        $cache->clear();
        $this->assertNull($cache->get('/home'));
        $this->assertNull($cache->get('/blog/foo'));

        $this->deleteRecursive($dir);
    }

    public function testStaticHtmlCacheWritesSafePathsAndClearsCleanly(): void
    {
        $dir = sys_get_temp_dir() . '/bs_cms_site_cache_' . bin2hex(random_bytes(6));
        $staticDir = sys_get_temp_dir() . '/bs_cms_static_cache_' . bin2hex(random_bytes(6));
        $cache = new RenderedPageCache($dir, $staticDir);

        $cache->set('/', 200, 'text/html; charset=UTF-8', '<h1>Home</h1>');
        $cache->set('/blog/hello-world', 200, 'text/html; charset=UTF-8', '<h1>Post</h1>');
        $cache->set('/sitemap.xml', 200, 'application/xml; charset=UTF-8', '<urlset/>');
        $cache->set('/admin/users', 200, 'text/html; charset=UTF-8', 'nope');

        $this->assertFileExists($staticDir . '/index.html');
        $this->assertSame('<h1>Home</h1>', file_get_contents($staticDir . '/index.html'));
        $this->assertFileExists($staticDir . '/blog/hello-world/index.html');
        $this->assertSame('<h1>Post</h1>', file_get_contents($staticDir . '/blog/hello-world/index.html'));
        $this->assertFileDoesNotExist($staticDir . '/sitemap.xml/index.html');
        $this->assertDirectoryDoesNotExist($staticDir . '/admin');
        $this->assertNull(RenderedPageCache::resolveStaticFilePath($staticDir, '/../etc/passwd'));
        $this->assertNull(RenderedPageCache::resolveStaticFilePath($staticDir, '/api/v1/public/site'));

        $cache->clear();
        $this->assertFileDoesNotExist($staticDir . '/index.html');
        $this->assertDirectoryDoesNotExist($staticDir . '/blog');

        $this->deleteRecursive($dir);
        $this->deleteRecursive($staticDir);
    }

    public function testPublicResponseCacheEvictsOldestEntriesWithoutReadingPayloads(): void
    {
        $dir = sys_get_temp_dir() . '/bs_cms_pub_cache_' . bin2hex(random_bytes(6));
        $cache = new \BsCms\Content\Cache\PublicResponseCache($dir);

        for ($i = 0; $i < 505; $i++) {
            $cache->set('posts', "list:/posts?page={$i}", 200, [], '{"ok":true}', '"etag"', 60);
        }

        $files = glob($dir . '/posts/*.json') ?: [];
        $this->assertLessThanOrEqual(500, count($files));
        $this->assertNotNull($cache->get('posts', 'list:/posts?page=504'));

        $this->deleteRecursive($dir);
    }

    private function deleteRecursive(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $items = scandir($dir) ?: [];
        foreach ($items as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $dir . '/' . $item;
            if (is_dir($path)) {
                $this->deleteRecursive($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }
}
