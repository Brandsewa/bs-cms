<?php

declare(strict_types=1);

namespace BsCms\Site;

/**
 * PHP port of @bs/page-builder's server-side Puck renderer. Emits the exact
 * same `.bs-*` markup as the React components so the on-the-fly site renderer
 * produces pages visually identical to the Astro static build.
 * Supports Bricks-inspired Section, Container, Block, and Text elements
 * with recursive nested zone rendering and inline layout styles.
 */
final class PuckRenderer
{
    /** @var null|callable(string, int, string): list<array<string, mixed>> */
    private $collectionLoader;

    /** @var null|array<string, mixed> */
    private ?array $contextEntry = null;

    /** @var array<string, list<array<string, mixed>>> */
    private array $menus;

    /**
     * @param null|callable(string, int, string): list<array<string, mixed>> $collectionLoader
     * @param null|array<string, list<array<string, mixed>>> $menus
     */
    public function __construct(?callable $collectionLoader = null, ?array $menus = null)
    {
        $this->collectionLoader = $collectionLoader;
        $this->menus = $menus ?? [];
    }

    /**
     * @param mixed $data PuckData {content:[{type,props}],zones?:array}
     * @param null|array<string, mixed> $contextEntry Optional entry context for DynamicField binding
     */
    public function render($data, ?array $contextEntry = null): string
    {
        if (!is_array($data) || !isset($data['content']) || !is_array($data['content'])) {
            return '';
        }

        $prev = $this->contextEntry;
        $this->contextEntry = $contextEntry;
        try {
            $zones = isset($data['zones']) && is_array($data['zones']) ? $data['zones'] : [];
            return $this->renderBlocks($data['content'], $zones);
        } finally {
            $this->contextEntry = $prev;
        }
    }

    /**
     * @param array<int, mixed> $blocks
     * @param array<string, mixed> $zones
     */
    private function renderBlocks(array $blocks, array $zones): string
    {
        $rendered = [];
        foreach ($blocks as $block) {
            if (!is_array($block)) {
                continue;
            }
            $html = $this->block(
                (string) ($block['type'] ?? ''),
                is_array($block['props'] ?? null) ? $block['props'] : [],
                $zones
            );
            if ($html !== '') {
                $rendered[] = $html;
            }
        }

        return implode("\n", $rendered);
    }

    /**
     * @param array<string, mixed> $props
     * @param array<string, mixed> $zones
     */
    private function block(string $type, array $props, array $zones): string
    {
        $id = isset($props['id']) ? ' id="' . TiptapRenderer::escapeHtml((string) $props['id']) . '"' : '';

        switch ($type) {
            case 'Section':
            case 'Container':
            case 'Block':
                $kind = strtolower($type);
                $s = is_array($props['settings'] ?? null) ? $props['settings'] : $props;

                $defaultTag = $type === 'Section' ? 'section' : 'div';
                $tag = (string) ($s['tag'] ?? $defaultTag);
                $validTags = ['section', 'div', 'header', 'footer', 'main', 'article', 'aside', 'nav', 'li', 'a'];
                if (!in_array($tag, $validTags, true)) {
                    $tag = $defaultTag;
                }

                $styles = $this->computeLayoutStyles($s, $kind);
                $styleAttr = !empty($styles) ? ' style="' . implode(';', $styles) . '"' : '';
                $layoutClasses = self::layoutClasses($s, $kind);

                // Render nested child blocks from zones
                $blockId = (string) ($props['id'] ?? '');
                $childBlocks = is_array($zones[$blockId . ':default'] ?? null) ? $zones[$blockId . ':default'] : [];
                $childrenHtml = $this->renderBlocks($childBlocks, $zones);

                if ($tag === 'a' && !empty($s['link'])) {
                    $rawLink = (string) $s['link'];
                    $linkUrl = TiptapRenderer::isSafeUrl($rawLink) ? htmlspecialchars($rawLink, ENT_QUOTES) : '#';
                    $target = ($s['linkTarget'] ?? '') === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
                    return "<a{$id} href=\"{$linkUrl}\"{$target} class=\"{$layoutClasses}\"{$styleAttr}>{$childrenHtml}</a>";
                }

                return "<{$tag}{$id} class=\"{$layoutClasses}\"{$styleAttr}>{$childrenHtml}</{$tag}>";

            case 'Heading':
            case 'RichText':
            case 'Text':
                $s = is_array($props['settings'] ?? null) ? $props['settings'] : $props;
                $defaultText = $type === 'Heading' ? 'I am a heading' : 'Here goes your text ...';
                $rawContent = (string) ($s['text'] ?? $defaultText);
                $defaultTag = $type === 'Heading' ? 'h2' : ($type === 'RichText' ? 'div' : 'p');
                $tag = (string) ($s['tag'] ?? $defaultTag);
                if (!in_array($tag, ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'span', 'figcaption', 'blockquote'], true)) {
                    $tag = $defaultTag;
                }

                $wordsLimit = isset($s['wordsLimit']) && is_numeric($s['wordsLimit']) ? (int) $s['wordsLimit'] : 0;
                if ($wordsLimit > 0) {
                    $words = preg_split('/\s+/', trim($rawContent));
                    if (is_array($words) && count($words) > $wordsLimit) {
                        $more = (string) ($s['readMore'] ?? '');
                        $rawContent = implode(' ', array_slice($words, 0, $wordsLimit)) . ($more !== '' ? ' ' . $more : '');
                    }
                }

                $styles = $this->computeTextStyles($s);
                $styleAttr = !empty($styles) ? ' style="' . implode(';', $styles) . '"' : '';
                $customClass = !empty($s['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $s['customClass']) : '';

                $isHtml = $type === 'RichText' || (bool) preg_match('/<[a-z][\s\S]*>/i', $rawContent);
                $escapedContent = $isHtml ? $this->sanitizeHtml($rawContent) : TiptapRenderer::escapeHtml($rawContent);

                if (!empty($s['link'])) {
                    $rawLink = (string) $s['link'];
                    $linkUrl = TiptapRenderer::isSafeUrl($rawLink) ? htmlspecialchars($rawLink, ENT_QUOTES) : '#';
                    $target = ($s['linkTarget'] ?? '') === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
                    $inner = "<a href=\"{$linkUrl}\"{$target} class=\"bs-text__link\">{$escapedContent}</a>";
                } else {
                    $inner = $escapedContent;
                }

                $baseClass = $type === 'Heading' ? 'bs-heading' : ($type === 'RichText' ? 'bs-rich-text' : 'bs-text');
                $sep = ($type === 'Heading' && !empty($s['separator']) && $s['separator'] !== 'none')
                    ? ' bs-heading--sep-' . TiptapRenderer::escapeHtml((string) $s['separator'])
                    : '';

                return "<{$tag}{$id} class=\"{$baseClass}{$sep}{$customClass}\"{$styleAttr}>{$inner}</{$tag}>";

            case 'Icon':
                $s = is_array($props['settings'] ?? null) ? $props['settings'] : $props;
                $iconName = self::normalizeIconName((string) ($s['icon'] ?? 'star')) ?: 'star';
                $size = isset($s['size']) ? (int) preg_replace('/[^0-9]/', '', (string) $s['size']) : 32;
                if ($size <= 0) {
                    $size = 32;
                }
                $color = !empty($s['color']) ? htmlspecialchars((string) $s['color'], ENT_QUOTES) : 'currentColor';
                $strokeWidth = isset($s['strokeWidth']) ? (float) $s['strokeWidth'] : 2.0;

                $align = (string) ($s['align'] ?? 'left');
                $wrapperStyles = ['display:flex', 'box-sizing:border-box', 'width:100%'];
                if ($align === 'center') {
                    $wrapperStyles[] = 'justify-content:center';
                } elseif ($align === 'right') {
                    $wrapperStyles[] = 'justify-content:flex-end';
                } else {
                    $wrapperStyles[] = 'justify-content:flex-start';
                }

                $m = is_array($s['margin'] ?? null) ? $s['margin'] : [];
                $mUnit = (string) ($m['unit'] ?? 'px');
                if (isset($m['top']) && $m['top'] !== '') {
                    $wrapperStyles[] = 'margin-top:' . $this->formatUnitValue((string) $m['top'], $mUnit);
                }
                if (isset($m['right']) && $m['right'] !== '') {
                    $wrapperStyles[] = 'margin-right:' . $this->formatUnitValue((string) $m['right'], $mUnit);
                }
                if (isset($m['bottom']) && $m['bottom'] !== '') {
                    $wrapperStyles[] = 'margin-bottom:' . $this->formatUnitValue((string) $m['bottom'], $mUnit);
                }
                if (isset($m['left']) && $m['left'] !== '') {
                    $wrapperStyles[] = 'margin-left:' . $this->formatUnitValue((string) $m['left'], $mUnit);
                }

                $badgeStyles = ['display:inline-flex', 'align-items:center', 'justify-content:center', 'box-sizing:border-box', 'line-height:0'];
                $p = is_array($s['padding'] ?? null) ? $s['padding'] : [];
                $pUnit = (string) ($p['unit'] ?? 'px');
                if (isset($p['top']) && $p['top'] !== '') {
                    $badgeStyles[] = 'padding-top:' . $this->formatUnitValue((string) $p['top'], $pUnit);
                }
                if (isset($p['right']) && $p['right'] !== '') {
                    $badgeStyles[] = 'padding-right:' . $this->formatUnitValue((string) $p['right'], $pUnit);
                }
                if (isset($p['bottom']) && $p['bottom'] !== '') {
                    $badgeStyles[] = 'padding-bottom:' . $this->formatUnitValue((string) $p['bottom'], $pUnit);
                }
                if (isset($p['left']) && $p['left'] !== '') {
                    $badgeStyles[] = 'padding-left:' . $this->formatUnitValue((string) $p['left'], $pUnit);
                }

                if (!empty($s['backgroundColor'])) {
                    $badgeStyles[] = 'background-color:' . htmlspecialchars((string) $s['backgroundColor'], ENT_QUOTES);
                }
                if (!empty($s['borderRadius'])) {
                    $badgeStyles[] = 'border-radius:' . htmlspecialchars((string) $s['borderRadius'], ENT_QUOTES);
                }
                if (!empty($s['borderWidth'])) {
                    $badgeStyles[] = 'border-width:' . htmlspecialchars((string) $s['borderWidth'], ENT_QUOTES);
                }
                if (!empty($s['borderStyle']) && $s['borderStyle'] !== 'none') {
                    $badgeStyles[] = 'border-style:' . htmlspecialchars((string) $s['borderStyle'], ENT_QUOTES);
                }
                if (!empty($s['borderColor'])) {
                    $badgeStyles[] = 'border-color:' . htmlspecialchars((string) $s['borderColor'], ENT_QUOTES);
                }
                if (!empty($s['boxShadow']) && $s['boxShadow'] !== 'none') {
                    $badgeStyles[] = 'box-shadow:' . htmlspecialchars((string) $s['boxShadow'], ENT_QUOTES);
                }

                $wrapperStyleAttr = ' style="' . implode(';', $wrapperStyles) . '"';
                $badgeStyleAttr = ' style="' . implode(';', $badgeStyles) . '"';
                $customClass = !empty($s['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $s['customClass']) : '';

                $svgPaths = $this->getLucideSvgPaths($iconName);
                $svgMarkup = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{$size}\" height=\"{$size}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"{$color}\" stroke-width=\"{$strokeWidth}\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-{$iconName} bs-icon__svg\" aria-hidden=\"true\">{$svgPaths}</svg>";

                $inner = "<span class=\"bs-icon-badge\"{$badgeStyleAttr}>{$svgMarkup}</span>";

                if (!empty($s['link'])) {
                    $rawLink = (string) $s['link'];
                    $linkUrl = TiptapRenderer::isSafeUrl($rawLink) ? htmlspecialchars($rawLink, ENT_QUOTES) : '#';
                    $target = ($s['linkTarget'] ?? '') === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
                    $inner = "<a href=\"{$linkUrl}\"{$target} class=\"bs-icon__link\" style=\"display:inline-flex;color:inherit;text-decoration:none\">{$inner}</a>";
                }

                return "<div{$id} class=\"bs-icon-wrapper{$customClass}\"{$wrapperStyleAttr}>{$inner}</div>";

            case 'ImageBlock':
                $s = is_array($props['settings'] ?? null) ? $props['settings'] : [];
                $rawSrc = (string) ($props['src'] ?? '');
                $safeSrc = ($rawSrc !== '' && TiptapRenderer::isSafeUrl($rawSrc))
                    ? TiptapRenderer::escapeHtml($rawSrc)
                    : '';
                $alt = TiptapRenderer::escapeHtml((string) ($s['alt'] ?? $props['alt'] ?? ''));
                $captionType = (string) ($s['captionType'] ?? '');
                $captionRaw = $captionType === 'none' ? '' : (string) ($s['caption'] ?? $props['caption'] ?? '');
                $tag = (($s['tag'] ?? 'figure') === 'div') ? 'div' : 'figure';
                $loading = (($s['loading'] ?? 'lazy') === 'eager') ? 'eager' : 'lazy';
                $titleAttr = (!empty($s['showTitle']) && !empty($s['titleAttr']))
                    ? ' title="' . TiptapRenderer::escapeHtml((string) $s['titleAttr']) . '"'
                    : '';

                $wrapperStyles = [];
                if (!empty($s['stretch'])) {
                    $wrapperStyles[] = 'width:100%';
                }
                foreach (['margin', 'padding'] as $spKey) {
                    $sp = is_array($s[$spKey] ?? null) ? $s[$spKey] : [];
                    $spUnit = (string) ($sp['unit'] ?? 'px');
                    foreach (['top', 'right', 'bottom', 'left'] as $side) {
                        if (isset($sp[$side]) && $sp[$side] !== '') {
                            $wrapperStyles[] = "{$spKey}-{$side}:" . $this->formatUnitValue((string) $sp[$side], $spUnit);
                        }
                    }
                }
                $wrapperStyleAttr = !empty($wrapperStyles) ? ' style="' . implode(';', $wrapperStyles) . '"' : '';

                $imgStyles = [];
                $mapProps = [
                    'aspectRatio' => 'aspect-ratio',
                    'objectFit' => 'object-fit',
                    'objectPosition' => 'object-position',
                    'width' => 'width',
                    'maxWidth' => 'max-width',
                    'height' => 'height',
                    'borderRadius' => 'border-radius',
                    'opacity' => 'opacity',
                    'cssFilter' => 'filter',
                ];
                foreach ($mapProps as $pk => $cssProp) {
                    $val = $s[$pk] ?? $props[$pk] ?? '';
                    if ($pk === 'width' && !empty($s['stretch'])) {
                        $val = '100%';
                    }
                    if ($val !== '') {
                        $imgStyles[] = $cssProp . ':' . htmlspecialchars((string) $val, ENT_QUOTES);
                    }
                }
                if (!empty($s['boxShadow']) && $s['boxShadow'] !== 'none') {
                    $imgStyles[] = 'box-shadow:' . htmlspecialchars((string) $s['boxShadow'], ENT_QUOTES);
                }
                $imgStyleAttr = !empty($imgStyles) ? ' style="' . implode(';', $imgStyles) . '"' : '';

                $img = $safeSrc !== ''
                    ? "\n    <img class=\"bs-image__img\" src=\"{$safeSrc}\" alt=\"{$alt}\"{$titleAttr} loading=\"{$loading}\"{$imgStyleAttr} />"
                    : '';

                $linkType = (string) ($s['linkType'] ?? '');
                $resolvedLink = '';
                if ($linkType === 'media') {
                    $resolvedLink = $safeSrc;
                } elseif ($linkType === 'url' && !empty($s['linkUrl']) && TiptapRenderer::isSafeUrl((string) $s['linkUrl'])) {
                    $resolvedLink = TiptapRenderer::escapeHtml((string) $s['linkUrl']);
                } elseif ($linkType === '' && !empty($props['link']) && TiptapRenderer::isSafeUrl((string) $props['link'])) {
                    $resolvedLink = TiptapRenderer::escapeHtml((string) $props['link']);
                }

                if ($img !== '' && $resolvedLink !== '') {
                    $targetAttr = (($s['linkTarget'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                    $img = "\n    <a href=\"{$resolvedLink}\"{$targetAttr}>{$img}\n    </a>";
                }
                $caption = $captionRaw !== ''
                    ? "\n    <figcaption class=\"bs-image__caption\">" . TiptapRenderer::escapeHtml($captionRaw) . '</figcaption>'
                    : '';
                $customClassRaw = (string) ($s['customClass'] ?? $props['customClass'] ?? '');
                $imgClass = $customClassRaw !== '' ? ' ' . TiptapRenderer::escapeHtml($customClassRaw) : '';

                return "<{$tag}{$id} class=\"bs-image{$imgClass}\"{$wrapperStyleAttr}>{$img}{$caption}\n  </{$tag}>";

            case 'ContactForm':
                $handle = ($props['formHandle'] ?? '') !== '' ? (string) $props['formHandle'] : 'contact-us';
                $handleAttr = TiptapRenderer::escapeHtml($handle);
                $headingRaw = (string) ($props['heading'] ?? '');
                $subRaw = (string) ($props['subheading'] ?? '');
                $heading = $headingRaw !== ''
                    ? "\n      <h2 class=\"bs-contact-form__heading\">" . TiptapRenderer::escapeHtml($headingRaw) . '</h2>'
                    : '';
                $sub = $subRaw !== ''
                    ? "\n      <p class=\"bs-contact-form__subheading\">" . TiptapRenderer::escapeHtml($subRaw) . '</p>'
                    : '';

                return "<section{$id} class=\"bs-contact-form\">\n    <div class=\"bs-contact-form__inner\">{$heading}{$sub}\n      <div class=\"bs-contact-form__placeholder\" data-bs-form=\"{$handleAttr}\" aria-live=\"polite\"></div>\n    </div>\n  </section>";

            case 'CollectionLoop':
                $collection = trim((string) ($props['collection'] ?? 'posts'));
                if ($collection === '') {
                    $collection = 'posts';
                }
                $limit = max(1, min(50, (int) ($props['limit'] ?? 12)));
                $cols = (string) ($props['columns'] ?? '3');
                if (!in_array($cols, ['1', '2', '3', '4'], true)) {
                    $cols = '3';
                }
                $sort = trim((string) ($props['sort'] ?? '-published_at'));
                if ($sort === '') {
                    $sort = '-published_at';
                }
                $filters = trim((string) ($props['filterFields'] ?? ''));
                $displayFields = trim((string) ($props['displayFields'] ?? ''));
                $enableSearch = ($props['enableSearch'] ?? true) ? '1' : '0';
                $emptyText = trim((string) ($props['emptyText'] ?? 'No matching items found.'));
                if ($emptyText === '') {
                    $emptyText = 'No matching items found.';
                }
                $headingRaw = (string) ($props['heading'] ?? '');
                $headingHtml = $headingRaw !== ''
                    ? "\n    <h2 class=\"bs-collection-loop__heading\">" . TiptapRenderer::escapeHtml($headingRaw) . '</h2>'
                    : '';

                $esc = fn (string $v): string => TiptapRenderer::escapeHtml($v);
                $cardsHtml = '';
                if ($this->collectionLoader !== null) {
                    $entries = ($this->collectionLoader)($collection, $limit, $sort);
                    $baseUrl = $collection === 'posts' ? '/blog/' : "/{$collection}/";
                    $fieldKeys = array_values(array_filter(array_map('trim', explode(',', $displayFields))));

                    foreach ($entries as $entry) {
                        $slug = (string) ($entry['slug'] ?? '');
                        $title = (string) ($entry['title'] ?? $slug);
                        $summary = (string) ($entry['summary'] ?? $entry['excerpt'] ?? '');
                        $url = $baseUrl . $slug . '/';
                        $badges = '';
                        foreach ($fieldKeys as $fk) {
                            $val = $entry[$fk] ?? ($entry['data'][$fk] ?? null);
                            if (is_scalar($val) && (string) $val !== '') {
                                $label = ucwords(str_replace('_', ' ', $fk));
                                $badges .= '<span class="bs-loop-card__badge"><strong>' . $esc($label) . ':</strong> ' . $esc((string) $val) . '</span>';
                            }
                        }
                        $metaHtml = $badges !== '' ? "<div class=\"bs-loop-card__meta\">{$badges}</div>" : '';
                        $summaryHtml = $summary !== '' ? '<p class="bs-loop-card__excerpt">' . $esc($summary) . '</p>' : '';
                        $cardsHtml .= "\n      <article class=\"bs-loop-card\"><h3 class=\"bs-loop-card__title\"><a href=\"{$esc($url)}\">{$esc($title)}</a></h3>{$metaHtml}{$summaryHtml}<a class=\"bs-loop-card__link\" href=\"{$esc($url)}\">View &rarr;</a></article>";
                    }
                    if ($cardsHtml === '') {
                        $cardsHtml = '<p class="bs-collection-loop__empty">' . $esc($emptyText) . '</p>';
                    }
                } else {
                    $cardsHtml = "<div class=\"bs-collection-loop__placeholder\"><p class=\"bs-collection-loop__placeholder-title\">Collection Loop: {$esc($collection)}</p></div>";
                }

                return "<section{$id} class=\"bs-collection-loop bs-collection-loop--cols-{$cols}\" data-bs-collection=\"{$esc($collection)}\" data-bs-limit=\"{$limit}\" data-bs-sort=\"{$esc($sort)}\" data-bs-filters=\"{$esc($filters)}\" data-bs-fields=\"{$esc($displayFields)}\" data-bs-search=\"{$enableSearch}\" data-bs-empty=\"{$esc($emptyText)}\">\n  <div class=\"bs-collection-loop__inner\">{$headingHtml}\n    <div class=\"bs-collection-loop__controls\" data-bs-loop-controls=\"\"></div>\n    <div class=\"bs-collection-loop__grid\" data-bs-loop-grid=\"\">{$cardsHtml}\n    </div>\n  </div>\n</section>";

            case 'CustomHtml':
                $html = (string) ($props['html'] ?? '');
                $css = trim((string) ($props['css'] ?? ''));
                $js = trim((string) ($props['js'] ?? ''));
                $styleTag = $css !== '' ? "<style>\n{$css}\n</style>\n" : '';
                $scriptTag = $js !== '' ? "\n<script data-bs-custom=\"1\">\n{$js}\n</script>" : '';
                return "<div{$id} class=\"bs-custom-html\">\n{$styleTag}{$html}{$scriptTag}\n</div>";

            case 'DynamicField':
                return $this->renderDynamicField($id, $props);

            case 'Button':
                $text = (string) ($props['text'] ?? 'Click here');
                $rawLink = (string) ($props['link'] ?? '#');
                $safeLink = $rawLink !== '' && TiptapRenderer::isSafeUrl($rawLink)
                    ? htmlspecialchars($rawLink, ENT_QUOTES)
                    : '#';
                $target = ($props['linkTarget'] ?? '') === '_blank' ? ' target="_blank" rel="noopener noreferrer"' : '';
                $btnStyle = (string) ($props['style'] ?? 'primary');
                if (!in_array($btnStyle, ['primary', 'secondary', 'outline', 'ghost'], true)) {
                    $btnStyle = 'primary';
                }
                $btnSize = (string) ($props['size'] ?? 'md');
                if (!in_array($btnSize, ['sm', 'md', 'lg'], true)) {
                    $btnSize = 'md';
                }
                $btnAlign = (string) ($props['align'] ?? 'left');
                if (!in_array($btnAlign, ['left', 'center', 'right', 'full'], true)) {
                    $btnAlign = 'left';
                }
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $inlineStyles = [];
                if (!empty($props['backgroundColor'])) {
                    $inlineStyles[] = 'background-color:' . htmlspecialchars(trim((string) $props['backgroundColor']), ENT_QUOTES);
                }
                if (!empty($props['textColor'])) {
                    $inlineStyles[] = 'color:' . htmlspecialchars(trim((string) $props['textColor']), ENT_QUOTES);
                }
                if (!empty($props['borderRadius'])) {
                    $inlineStyles[] = 'border-radius:' . htmlspecialchars(trim((string) $props['borderRadius']), ENT_QUOTES);
                }
                $styleAttr = !empty($inlineStyles) ? ' style="' . implode(';', $inlineStyles) . '"' : '';

                // Optional Lucide icon, same size/position rules as the editor's Button component.
                $btnIconName = self::normalizeIconName((string) ($props['icon'] ?? ''));
                $btnIcon = '';
                if ($btnIconName !== '') {
                    $iconSize = $btnSize === 'sm' ? 14 : ($btnSize === 'lg' ? 18 : 16);
                    $btnIcon = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{$iconSize}\" height=\"{$iconSize}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-{$btnIconName}\" aria-hidden=\"true\">" . $this->getLucideSvgPaths($btnIconName) . '</svg>';
                }
                $label = '<span>' . TiptapRenderer::escapeHtml($text !== '' ? $text : 'Click here') . '</span>';
                $btnInner = ($props['iconPosition'] ?? 'left') === 'right' ? $label . $btnIcon : $btnIcon . $label;

                return "<div{$id} class=\"bs-button-wrap bs-button-wrap--{$btnAlign}{$customClass}\"><a href=\"{$safeLink}\"{$target} class=\"bs-button bs-button--{$btnStyle} bs-button--{$btnSize}\"{$styleAttr}>{$btnInner}</a></div>";

            case 'Video':
                $sourceType = (string) ($props['sourceType'] ?? 'youtube');
                if (!in_array($sourceType, ['youtube', 'vimeo', 'file'], true)) {
                    $sourceType = 'youtube';
                }
                $url = trim((string) ($props['url'] ?? ''));
                $ratio = (string) ($props['aspectRatio'] ?? '16/9');
                if (!in_array($ratio, ['16/9', '4/3', '1/1', '21/9'], true)) {
                    $ratio = '16/9';
                }
                $controls = ($props['controls'] ?? 'yes') !== 'no';
                $autoplay = ($props['autoplay'] ?? 'no') === 'yes';
                $muted = ($props['muted'] ?? 'no') === 'yes' || $autoplay;
                $loop = ($props['loop'] ?? 'no') === 'yes';
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $embedHtml = '';
                if ($sourceType === 'youtube') {
                    $ytId = '';
                    if (preg_match('/^[a-zA-Z0-9_-]{11}$/', $url)) {
                        $ytId = $url;
                    } elseif (preg_match('~(?:youtube\.com/(?:watch\?v=|embed/|shorts/|v/)|youtu\.be/)([a-zA-Z0-9_-]{11})~i', $url, $m)) {
                        $ytId = $m[1];
                    }
                    if ($ytId !== '') {
                        $q = http_build_query(array_filter([
                            'controls' => $controls ? '1' : '0',
                            'autoplay' => $autoplay ? '1' : '0',
                            'mute' => $muted ? '1' : '0',
                            'loop' => $loop ? '1' : '0',
                            'rel' => '0',
                            'playlist' => $loop ? $ytId : null,
                        ], static fn ($v) => $v !== null));
                        $embedHtml = "<iframe class=\"bs-video__embed\" src=\"https://www.youtube-nocookie.com/embed/{$ytId}?{$q}\" title=\"" . self::videoTitle($props, 'YouTube video player') . "\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture\" allowfullscreen loading=\"lazy\"></iframe>";
                    }
                } elseif ($sourceType === 'vimeo') {
                    $vimeoId = '';
                    if (preg_match('/^\d+$/', $url)) {
                        $vimeoId = $url;
                    } elseif (preg_match('~vimeo\.com/(?:video/)?(\d+)~i', $url, $m)) {
                        $vimeoId = $m[1];
                    }
                    if ($vimeoId !== '') {
                        $q = http_build_query([
                            'controls' => $controls ? '1' : '0',
                            'autoplay' => $autoplay ? '1' : '0',
                            'muted' => $muted ? '1' : '0',
                            'loop' => $loop ? '1' : '0',
                        ]);
                        $embedHtml = "<iframe class=\"bs-video__embed\" src=\"https://player.vimeo.com/video/{$vimeoId}?{$q}\" title=\"" . self::videoTitle($props, 'Vimeo video player') . "\" allow=\"autoplay; fullscreen; picture-in-picture\" allowfullscreen loading=\"lazy\"></iframe>";
                    }
                } elseif ($url !== '' && TiptapRenderer::isSafeUrl($url)) { // sourceType 'file'
                    $safeSrc = htmlspecialchars($url, ENT_QUOTES);
                    $posterRaw = trim((string) ($props['poster'] ?? ''));
                    $posterAttr = ($posterRaw !== '' && TiptapRenderer::isSafeUrl($posterRaw))
                        ? ' poster="' . htmlspecialchars($posterRaw, ENT_QUOTES) . '"'
                        : '';
                    $attrs = ($controls ? ' controls' : '')
                        . ($autoplay ? ' autoplay' : '')
                        . ($muted ? ' muted' : '')
                        . ($loop ? ' loop' : '')
                        . ' playsinline';
                    $captions = trim((string) ($props['captions'] ?? ''));
                    $track = ($captions !== '' && TiptapRenderer::isSafeUrl($captions))
                        ? '<track kind="captions" src="' . htmlspecialchars($captions, ENT_QUOTES) . '" label="Captions" default>'
                        : '';
                    $label = self::videoTitle($props, 'Video');
                    $embedHtml = "<video class=\"bs-video__embed\" aria-label=\"{$label}\" src=\"{$safeSrc}\"{$posterAttr}{$attrs}>{$track}</video>";
                }

                if ($embedHtml === '') {
                    // No usable source: visitors get nothing rather than authoring instructions.
                    // (The editor shows its own "enter a URL" placeholder.)
                    return '';
                }

                return "<div{$id} class=\"bs-video{$customClass}\" style=\"aspect-ratio:{$ratio}\">{$embedHtml}</div>";

            case 'Divider':
                $lineStyle = (string) ($props['style'] ?? 'solid');
                if (!in_array($lineStyle, ['solid', 'dashed', 'dotted', 'double'], true)) {
                    $lineStyle = 'solid';
                }
                $color = trim((string) ($props['color'] ?? '#e2e8f0')) ?: '#e2e8f0';
                $thickness = trim((string) ($props['thickness'] ?? '1px')) ?: '1px';
                $width = trim((string) ($props['width'] ?? '100%')) ?: '100%';
                $align = (string) ($props['align'] ?? 'center');
                if (!in_array($align, ['left', 'center', 'right'], true)) {
                    $align = 'center';
                }
                $spacing = trim((string) ($props['spacing'] ?? '24px'));
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $wrapStyleAttr = $spacing !== ''
                    ? ' style="padding-top:' . htmlspecialchars($spacing, ENT_QUOTES) . ';padding-bottom:' . htmlspecialchars($spacing, ENT_QUOTES) . '"'
                    : '';
                $hrStyle = 'border-top-style:' . $lineStyle
                    . ';border-top-width:' . htmlspecialchars($thickness, ENT_QUOTES)
                    . ';border-top-color:' . htmlspecialchars($color, ENT_QUOTES)
                    . ';width:' . htmlspecialchars($width, ENT_QUOTES);

                return "<div{$id} class=\"bs-divider bs-divider--{$align}{$customClass}\"{$wrapStyleAttr}><hr class=\"bs-divider__line\" style=\"{$hrStyle}\" /></div>";

            case 'Spacer':
                $height = trim((string) ($props['height'] ?? '40px')) ?: '40px';
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';
                return "<div{$id} class=\"bs-spacer{$customClass}\" style=\"height:" . htmlspecialchars($height, ENT_QUOTES) . '" aria-hidden="true"></div>';

            case 'Accordion':
                $items = is_array($props['items'] ?? null) ? $props['items'] : [];
                $firstOpen = ($props['firstOpen'] ?? 'yes') === 'yes';
                $allowMultiple = ($props['allowMultiple'] ?? 'no') === 'yes';
                $blockId = (string) ($props['id'] ?? 'accordion');
                $nameAttr = !$allowMultiple ? ' name="' . TiptapRenderer::escapeHtml($blockId) . '"' : '';
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $itemsHtml = '';
                foreach (array_values($items) as $idx => $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $title = TiptapRenderer::escapeHtml((string) ($item['title'] ?? ('Item ' . ($idx + 1))));
                    $content = TiptapRenderer::escapeHtml((string) ($item['content'] ?? ''));
                    $openAttr = ($firstOpen && $idx === 0) ? ' open' : '';
                    $itemsHtml .= "<details class=\"bs-accordion__item\"{$nameAttr}{$openAttr}><summary class=\"bs-accordion__header\"><span>{$title}</span><span class=\"bs-accordion__icon\" aria-hidden=\"true\"></span></summary><div class=\"bs-accordion__body\">{$content}</div></details>";
                }

                return "<div{$id} class=\"bs-accordion{$customClass}\">{$itemsHtml}</div>";

            case 'Tabs':
                $items = is_array($props['items'] ?? null) ? array_values(array_filter($props['items'], 'is_array')) : [];
                $orientation = ($props['orientation'] ?? 'horizontal') === 'vertical' ? 'vertical' : 'horizontal';
                $defaultTab = isset($props['defaultTab']) && is_numeric($props['defaultTab']) ? (int) $props['defaultTab'] : 0;
                $activeIdx = ($defaultTab >= 0 && $defaultTab < count($items)) ? $defaultTab : 0;
                $blockId = TiptapRenderer::escapeHtml((string) ($props['id'] ?? 'tabs'));
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $tabsHtml = '';
                $panelsHtml = '';
                foreach ($items as $idx => $item) {
                    $isActive = $idx === $activeIdx;
                    $tabId = "{$blockId}-tab-{$idx}";
                    $panelId = "{$blockId}-panel-{$idx}";
                    $title = TiptapRenderer::escapeHtml((string) ($item['title'] ?? ('Tab ' . ($idx + 1))));
                    $content = TiptapRenderer::escapeHtml((string) ($item['content'] ?? ''));
                    $selected = $isActive ? 'true' : 'false';
                    $tabIndex = $isActive ? '0' : '-1';
                    $activeCls = $isActive ? ' is-active' : '';
                    $hiddenAttr = $isActive ? '' : ' hidden';

                    $tabsHtml .= "<button id=\"{$tabId}\" type=\"button\" role=\"tab\" aria-selected=\"{$selected}\" aria-controls=\"{$panelId}\" tabindex=\"{$tabIndex}\" class=\"bs-tabs__tab{$activeCls}\">{$title}</button>";
                    $panelsHtml .= "<div id=\"{$panelId}\" role=\"tabpanel\" aria-labelledby=\"{$tabId}\"{$hiddenAttr} class=\"bs-tabs__panel{$activeCls}\">{$content}</div>";
                }

                return "<div{$id} class=\"bs-tabs bs-tabs--{$orientation}{$customClass}\" data-bs-tabs=\"{$blockId}\"><div class=\"bs-tabs__list\" role=\"tablist\" aria-orientation=\"{$orientation}\">{$tabsHtml}</div><div class=\"bs-tabs__panels\">{$panelsHtml}</div></div>";

            case 'NavMenu':
                // 'main' and 'header' are the same (header) menu; the site stores header items as 'header'.
                $menuHandle = ($props['menuHandle'] ?? 'main') === 'footer' ? 'footer' : 'main';
                $orientation = ($props['orientation'] ?? 'horizontal') === 'vertical' ? 'vertical' : 'horizontal';
                $align = (string) ($props['align'] ?? 'left');
                if (!in_array($align, ['left', 'center', 'right'], true)) {
                    $align = 'left';
                }
                $gap = trim((string) ($props['gap'] ?? '24px'));
                $textColor = trim((string) ($props['textColor'] ?? ''));
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $menuItems = $this->menus[$menuHandle] ?? ($menuHandle === 'main' ? ($this->menus['header'] ?? []) : []);
                if ($menuItems === []) {
                    // No items in this menu: render nothing rather than made-up links.
                    return '';
                }

                $listStyles = [];
                if ($gap !== '') {
                    $listStyles[] = 'gap:' . htmlspecialchars($gap, ENT_QUOTES);
                }
                if ($textColor !== '') {
                    $listStyles[] = 'color:' . htmlspecialchars($textColor, ENT_QUOTES);
                }
                $listStyleAttr = !empty($listStyles) ? ' style="' . implode(';', $listStyles) . '"' : '';

                $itemsHtml = '';
                foreach ($menuItems as $mItem) {
                    $label = TiptapRenderer::escapeHtml((string) ($mItem['label'] ?? ''));
                    $rawUrl = (string) ($mItem['url'] ?? '#');
                    $safeUrl = TiptapRenderer::isSafeUrl($rawUrl) ? htmlspecialchars($rawUrl, ENT_QUOTES) : '#';
                    $targetAttr = (($mItem['target'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                    if ($label !== '') {
                        $itemsHtml .= "<li class=\"bs-nav-menu__item\"><a href=\"{$safeUrl}\"{$targetAttr} class=\"bs-nav-menu__link\">{$label}</a></li>";
                    }
                }

                $ariaLabel = $menuHandle === 'footer' ? 'Footer Navigation' : 'Main Navigation';
                return "<nav{$id} class=\"bs-nav-menu bs-nav-menu--{$orientation} bs-nav-menu--{$align}{$customClass}\" aria-label=\"{$ariaLabel}\" data-bs-menu=\"{$menuHandle}\"><ul class=\"bs-nav-menu__list\"{$listStyleAttr}>{$itemsHtml}</ul></nav>";

            default:
                // Unknown block type — dropped, matching sanitizePuckData.
                return '';
        }
    }

    /**
     * CSS classes for Section/Container/Block. Mirrors layoutClassNames() in
     * packages/page-builder/src/components/layout-common.ts.
     *
     * @param array<string, mixed> $s
     */
    private static function layoutClasses(array $s, string $kind): string
    {
        $display = (string) ($s['display'] ?? 'flex');
        $direction = (string) ($s['flexDirection'] ?? '');
        $isRow = in_array($display, ['flex', 'inline-flex'], true) && in_array($direction, ['row', 'row-reverse'], true);

        $classes = ["bs-{$kind}"];
        if ($kind === 'section' && !empty($s['deferRendering'])) {
            $classes[] = 'bs-section--deferred';
        }
        if (($s['revealAnimation'] ?? '') === 'fade-up') {
            $classes[] = 'bs-reveal-fade-up';
        }
        if ($isRow && ($s['stackOnMobile'] ?? true) !== false) {
            $classes[] = 'bs-layout--stack-mobile';
        }
        if (!empty($s['customClass'])) {
            $classes[] = TiptapRenderer::escapeHtml((string) $s['customClass']);
        }

        return implode(' ', $classes);
    }

    /**
     * @param array<string, mixed> $s
     * @return array<int, string>
     */
    private function computeLayoutStyles(array $s, string $kind): array
    {
        $styles = [];

        // Display
        $display = (string) ($s['display'] ?? 'flex');
        $styles[] = "display:{$display}";

        if ($display === 'flex' || $display === 'inline-flex') {
            if (!empty($s['flexDirection'])) {
                $styles[] = 'flex-direction:' . htmlspecialchars((string) $s['flexDirection'], ENT_QUOTES);
            }
            if (!empty($s['alignItems'])) {
                $styles[] = 'align-items:' . htmlspecialchars((string) $s['alignItems'], ENT_QUOTES);
            }
            if (!empty($s['justifyContent'])) {
                $styles[] = 'justify-content:' . htmlspecialchars((string) $s['justifyContent'], ENT_QUOTES);
            }
            if (!empty($s['flexWrap'])) {
                $styles[] = 'flex-wrap:' . htmlspecialchars((string) $s['flexWrap'], ENT_QUOTES);
            }
            if (!empty($s['gap'])) {
                $gapUnit = (string) ($s['gapUnit'] ?? 'px');
                $styles[] = 'gap:' . $this->formatUnitValue((string) $s['gap'], $gapUnit);
            }
        }

        // Child flex sizing
        if (isset($s['flexGrow']) && $s['flexGrow'] !== '') {
            $styles[] = 'flex-grow:' . (int) $s['flexGrow'];
        }
        if (isset($s['flexShrink']) && $s['flexShrink'] !== '') {
            $styles[] = 'flex-shrink:' . (int) $s['flexShrink'];
        }
        if (!empty($s['flexBasis'])) {
            $styles[] = 'flex-basis:' . htmlspecialchars((string) $s['flexBasis'], ENT_QUOTES);
        }

        // Margin
        $m = is_array($s['margin'] ?? null) ? $s['margin'] : [];
        $mUnit = (string) ($m['unit'] ?? 'px');
        if (isset($m['top']) && $m['top'] !== '') {
            $styles[] = 'margin-top:' . $this->formatUnitValue((string) $m['top'], $mUnit);
        }
        if (isset($m['right']) && $m['right'] !== '') {
            $styles[] = 'margin-right:' . $this->formatUnitValue((string) $m['right'], $mUnit);
        }
        if (isset($m['bottom']) && $m['bottom'] !== '') {
            $styles[] = 'margin-bottom:' . $this->formatUnitValue((string) $m['bottom'], $mUnit);
        }
        if (isset($m['left']) && $m['left'] !== '') {
            $styles[] = 'margin-left:' . $this->formatUnitValue((string) $m['left'], $mUnit);
        }

        if ($kind === 'container' && empty($m['left']) && empty($m['right'])) {
            $styles[] = 'margin-left:auto';
            $styles[] = 'margin-right:auto';
        }

        // Padding
        $p = is_array($s['padding'] ?? null) ? $s['padding'] : [];
        $pUnit = (string) ($p['unit'] ?? 'px');
        if (isset($p['top']) && $p['top'] !== '') {
            $styles[] = 'padding-top:' . $this->formatUnitValue((string) $p['top'], $pUnit);
        }
        if (isset($p['right']) && $p['right'] !== '') {
            $styles[] = 'padding-right:' . $this->formatUnitValue((string) $p['right'], $pUnit);
        }
        if (isset($p['bottom']) && $p['bottom'] !== '') {
            $styles[] = 'padding-bottom:' . $this->formatUnitValue((string) $p['bottom'], $pUnit);
        }
        if (isset($p['left']) && $p['left'] !== '') {
            $styles[] = 'padding-left:' . $this->formatUnitValue((string) $p['left'], $pUnit);
        }

        // Sizing
        if (!empty($s['width'])) {
            $styles[] = 'width:' . htmlspecialchars((string) $s['width'], ENT_QUOTES);
        } elseif ($kind === 'section' || $kind === 'container' || $kind === 'block') {
            $styles[] = 'width:100%';
        }

        if (!empty($s['maxWidth'])) {
            $styles[] = 'max-width:' . htmlspecialchars((string) $s['maxWidth'], ENT_QUOTES);
        } elseif ($kind === 'container') {
            $styles[] = 'max-width:1280px';
        }

        if (!empty($s['minWidth'])) {
            $styles[] = 'min-width:' . htmlspecialchars((string) $s['minWidth'], ENT_QUOTES);
        }
        if (!empty($s['height'])) {
            $styles[] = 'height:' . htmlspecialchars((string) $s['height'], ENT_QUOTES);
        }
        if (!empty($s['minHeight'])) {
            $styles[] = 'min-height:' . htmlspecialchars((string) $s['minHeight'], ENT_QUOTES);
        }
        if (!empty($s['overflow'])) {
            $styles[] = 'overflow:' . htmlspecialchars((string) $s['overflow'], ENT_QUOTES);
        }

        // Background
        if (!empty($s['backgroundColor'])) {
            $styles[] = 'background-color:' . htmlspecialchars((string) $s['backgroundColor'], ENT_QUOTES);
        }
        if (!empty($s['backgroundImage'])) {
            $bg = trim((string) $s['backgroundImage']);
            if (str_starts_with($bg, 'http') || str_starts_with($bg, '/') || str_starts_with($bg, './')) {
                $styles[] = 'background-image:url("' . htmlspecialchars($bg, ENT_QUOTES) . '")';
            } else {
                $styles[] = 'background-image:' . htmlspecialchars($bg, ENT_QUOTES);
            }
        }
        if (!empty($s['backgroundSize'])) {
            $styles[] = 'background-size:' . htmlspecialchars((string) $s['backgroundSize'], ENT_QUOTES);
        }
        if (!empty($s['backgroundPosition'])) {
            $styles[] = 'background-position:' . htmlspecialchars((string) $s['backgroundPosition'], ENT_QUOTES);
        }
        if (!empty($s['backgroundRepeat'])) {
            $styles[] = 'background-repeat:' . htmlspecialchars((string) $s['backgroundRepeat'], ENT_QUOTES);
        }

        // Border & Shadow
        if (!empty($s['borderWidth'])) {
            $styles[] = 'border-width:' . htmlspecialchars((string) $s['borderWidth'], ENT_QUOTES);
        }
        if (!empty($s['borderStyle']) && $s['borderStyle'] !== 'none') {
            $styles[] = 'border-style:' . htmlspecialchars((string) $s['borderStyle'], ENT_QUOTES);
        }
        if (!empty($s['borderColor'])) {
            $styles[] = 'border-color:' . htmlspecialchars((string) $s['borderColor'], ENT_QUOTES);
        }
        if (!empty($s['borderRadius'])) {
            $styles[] = 'border-radius:' . htmlspecialchars((string) $s['borderRadius'], ENT_QUOTES);
        }
        if (!empty($s['boxShadow']) && $s['boxShadow'] !== 'none') {
            $styles[] = 'box-shadow:' . htmlspecialchars((string) $s['boxShadow'], ENT_QUOTES);
        }

        // Typography
        if (!empty($s['color'])) {
            $styles[] = 'color:' . htmlspecialchars((string) $s['color'], ENT_QUOTES);
            // Theme headings and outline buttons use these variables rather than inheriting `color`
            // (review P2-3). Only plain colour values are allowed into custom properties.
            $color = trim((string) $s['color']);
            if (preg_match('/^(#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(rgb|rgba|hsl|hsla)\([0-9.,%\s\/]+\))$/', $color)) {
                $styles[] = "--color-heading:{$color}";
                $styles[] = "--color-text:{$color}";
                $styles[] = "--bs-outline-color:{$color}";
            }
        }
        if (!empty($s['textAlign'])) {
            $styles[] = 'text-align:' . htmlspecialchars((string) $s['textAlign'], ENT_QUOTES);
        }

        return $styles;
    }

    /**
     * @param array<string, mixed> $s
     * @return array<int, string>
     */
    private function computeTextStyles(array $s): array
    {
        $styles = [];
        $m = is_array($s['margin'] ?? null) ? $s['margin'] : [];
        $mUnit = (string) ($m['unit'] ?? 'px');
        if (isset($m['top']) && $m['top'] !== '') {
            $styles[] = 'margin-top:' . $this->formatUnitValue((string) $m['top'], $mUnit);
        }
        if (isset($m['right']) && $m['right'] !== '') {
            $styles[] = 'margin-right:' . $this->formatUnitValue((string) $m['right'], $mUnit);
        }
        if (isset($m['bottom']) && $m['bottom'] !== '') {
            $styles[] = 'margin-bottom:' . $this->formatUnitValue((string) $m['bottom'], $mUnit);
        }
        if (isset($m['left']) && $m['left'] !== '') {
            $styles[] = 'margin-left:' . $this->formatUnitValue((string) $m['left'], $mUnit);
        }

        $p = is_array($s['padding'] ?? null) ? $s['padding'] : [];
        $pUnit = (string) ($p['unit'] ?? 'px');
        if (isset($p['top']) && $p['top'] !== '') {
            $styles[] = 'padding-top:' . $this->formatUnitValue((string) $p['top'], $pUnit);
        }
        if (isset($p['right']) && $p['right'] !== '') {
            $styles[] = 'padding-right:' . $this->formatUnitValue((string) $p['right'], $pUnit);
        }
        if (isset($p['bottom']) && $p['bottom'] !== '') {
            $styles[] = 'padding-bottom:' . $this->formatUnitValue((string) $p['bottom'], $pUnit);
        }
        if (isset($p['left']) && $p['left'] !== '') {
            $styles[] = 'padding-left:' . $this->formatUnitValue((string) $p['left'], $pUnit);
        }

        if (!empty($s['color'])) {
            $styles[] = 'color:' . htmlspecialchars((string) $s['color'], ENT_QUOTES);
        }
        if (!empty($s['fontFamily'])) {
            $styles[] = 'font-family:' . htmlspecialchars((string) $s['fontFamily'], ENT_QUOTES);
        }
        if (!empty($s['fontSize'])) {
            $styles[] = 'font-size:' . htmlspecialchars((string) $s['fontSize'], ENT_QUOTES);
        }
        if (!empty($s['fontWeight'])) {
            $styles[] = 'font-weight:' . htmlspecialchars((string) $s['fontWeight'], ENT_QUOTES);
        }
        if (!empty($s['lineHeight'])) {
            $styles[] = 'line-height:' . htmlspecialchars((string) $s['lineHeight'], ENT_QUOTES);
        }
        if (!empty($s['letterSpacing'])) {
            $styles[] = 'letter-spacing:' . htmlspecialchars((string) $s['letterSpacing'], ENT_QUOTES);
        }
        if (!empty($s['textAlign'])) {
            $styles[] = 'text-align:' . htmlspecialchars((string) $s['textAlign'], ENT_QUOTES);
        }
        if (!empty($s['backgroundColor'])) {
            $styles[] = 'background-color:' . htmlspecialchars((string) $s['backgroundColor'], ENT_QUOTES);
        }
        if (!empty($s['borderRadius'])) {
            $styles[] = 'border-radius:' . htmlspecialchars((string) $s['borderRadius'], ENT_QUOTES);
        }

        return $styles;
    }

    private function formatUnitValue(string $val, string $unit): string
    {
        $trimmed = trim($val);
        if ($trimmed === 'auto') {
            return 'auto';
        }
        if (preg_match('/^[0-9.-]+$/', $trimmed)) {
            return $trimmed . $unit;
        }
        return htmlspecialchars($trimmed, ENT_QUOTES);
    }

    /**
     * Escaped accessible name for a video player.
     *
     * @param array<string, mixed> $props
     */
    private static function videoTitle(array $props, string $fallback): string
    {
        $title = trim((string) ($props['title'] ?? ''));

        return htmlspecialchars($title !== '' ? $title : $fallback, ENT_QUOTES);
    }

    /** @var array<string, string>|null Lazily loaded Lucide icon table (see tools/generate-lucide-icons.mjs). */
    private static ?array $lucideIcons = null;

    /** Icon names are kebab-case Lucide identifiers; anything else is dropped (also keeps them attribute-safe). */
    private static function normalizeIconName(string $name): string
    {
        return (string) preg_replace('/[^a-z0-9-]/', '', strtolower(trim($name)));
    }

    /**
     * Inner SVG markup for a Lucide icon. Uses the full icon set the editor's picker offers,
     * generated from lucide-react into resources/icons/lucide.php, so visitors see the icon
     * the author picked. Unknown names fall back to a neutral circle-plus.
     */
    private function getLucideSvgPaths(string $name): string
    {
        if (self::$lucideIcons === null) {
            $file = dirname(__DIR__, 2) . '/resources/icons/lucide.php';
            $loaded = is_file($file) ? require $file : [];
            self::$lucideIcons = is_array($loaded) ? $loaded : [];
        }

        return self::$lucideIcons[$name] ?? '<circle cx="12" cy="12" r="10"></circle><path d="M12 8v8M8 12h8"></path>';
    }

    /**
     * Sanitize inline HTML inside Text blocks via a strict DOM allowlist.
     * Drops dangerous elements (script, style, iframe, svg, object, embed, form, base, meta)
     * and strips all inline event handlers and unsafe href/src schemes.
     */
    private function sanitizeHtml(string $html): string
    {
        if (!class_exists(\DOMDocument::class)) {
            return TiptapRenderer::escapeHtml($html);
        }

        $allowedTags = [
            'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'small', 'sub', 'sup',
            'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre',
            'span', 'div', 'hr', 'img',
        ];
        $allowedAttrs = ['class', 'id', 'title', 'alt', 'href', 'src', 'target', 'rel', 'width', 'height'];

        $prevUseErrors = libxml_use_internal_errors(true);
        try {
            $dom = new \DOMDocument('1.0', 'UTF-8');
            $wrapped = '<!DOCTYPE html><html><body><div id="__bs_root">' . $html . '</div></body></html>';
            $dom->loadHTML('<?xml encoding="UTF-8">' . $wrapped, LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
            $root = $dom->getElementById('__bs_root');
            if ($root === null) {
                return TiptapRenderer::escapeHtml($html);
            }

            $sanitizeNode = function (\DOMNode $node) use (&$sanitizeNode, $allowedTags, $allowedAttrs): void {
                $children = [];
                foreach ($node->childNodes as $child) {
                    $children[] = $child;
                }
                foreach ($children as $child) {
                    if ($child instanceof \DOMElement) {
                        $tag = strtolower($child->tagName);
                        if (!in_array($tag, $allowedTags, true)) {
                            $node->removeChild($child);
                            continue;
                        }
                        $attrNames = [];
                        foreach ($child->attributes as $attr) {
                            $attrNames[] = $attr->nodeName;
                        }
                        foreach ($attrNames as $attrName) {
                            $lowerAttr = strtolower($attrName);
                            if (str_starts_with($lowerAttr, 'on') || !in_array($lowerAttr, $allowedAttrs, true)) {
                                $child->removeAttribute($attrName);
                                continue;
                            }
                            if ($lowerAttr === 'href' || $lowerAttr === 'src') {
                                $val = $child->getAttribute($attrName);
                                if (!TiptapRenderer::isSafeUrl($val)) {
                                    $child->setAttribute($attrName, '#');
                                }
                            }
                        }
                        if ($tag === 'a' && strtolower($child->getAttribute('target')) === '_blank') {
                            $child->setAttribute('rel', 'noopener noreferrer');
                        }
                        $sanitizeNode($child);
                    } elseif ($child instanceof \DOMComment) {
                        $node->removeChild($child);
                    }
                }
            };

            $sanitizeNode($root);
            $out = '';
            foreach ($root->childNodes as $child) {
                $out .= $dom->saveHTML($child);
            }
            return $out;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevUseErrors);
        }
    }

    /**
     * Render a DynamicField block bound to $this->contextEntry (or fallback text).
     *
     * @param array<string, mixed> $props
     */
    private function renderDynamicField(string $idAttr, array $props): string
    {
        $source = (string) ($props['source'] ?? 'entry.title');
        $fieldKey = trim((string) ($props['fieldKey'] ?? ''));
        $tag = (string) ($props['tag'] ?? 'div');
        $validTags = ['h1', 'h2', 'h3', 'p', 'div', 'span'];
        if (!in_array($tag, $validTags, true)) {
            $tag = 'div';
        }
        $fallback = (string) ($props['fallback'] ?? '');

        $entry = $this->contextEntry;
        if ($entry === null) {
            $text = $fallback !== '' ? $fallback : '{{' . $source . '}}';
            return "<{$tag}{$idAttr} class=\"bs-dynamic-field\">" . TiptapRenderer::escapeHtml($text) . "</{$tag}>";
        }

        $data = is_array($entry['data'] ?? null) ? $entry['data'] : [];
        if ($source === 'entry.body') {
            $bodyVal = $entry['body'] ?? ($data['body'] ?? null);
            $bodyHtml = is_array($bodyVal) ? (new TiptapRenderer())->render($bodyVal) : (is_string($bodyVal) ? TiptapRenderer::escapeHtml($bodyVal) : '');
            if ($bodyHtml === '' && $fallback !== '') {
                $bodyHtml = '<p>' . TiptapRenderer::escapeHtml($fallback) . '</p>';
            }
            return "<div{$idAttr} class=\"bs-dynamic-field bs-dynamic-field--body\">{$bodyHtml}</div>";
        }

        $val = match ($source) {
            'entry.title' => (string) ($entry['title'] ?? ''),
            'entry.summary' => (string) ($entry['summary'] ?? $data['summary'] ?? $entry['excerpt'] ?? $data['excerpt'] ?? ''),
            'entry.published_at' => !empty($entry['published_at']) && ($ts = strtotime((string) $entry['published_at'])) !== false ? date('M j, Y', $ts) : '',
            'entry.reading_time' => isset($entry['reading_time']) ? ((string) $entry['reading_time'] . ' min read') : '',
            'entry.author' => (string) ($entry['author_name'] ?? $data['author_name'] ?? ''),
            'entry.categories' => is_array($entry['categories'] ?? null) ? implode(', ', array_map('strval', $entry['categories'])) : '',
            'custom' => $fieldKey !== '' ? (string) ($entry[$fieldKey] ?? $data[$fieldKey] ?? '') : '',
            default => '',
        };

        if ($val === '') {
            $val = $fallback;
        }

        return "<{$tag}{$idAttr} class=\"bs-dynamic-field\">" . TiptapRenderer::escapeHtml($val) . "</{$tag}>";
    }
}
