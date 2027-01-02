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
            $html = $this->renderBlocks($data['content'], $zones);
            $responsiveCss = $this->generateResponsiveCss($data);
            if ($responsiveCss !== '') {
                return '<style data-bs-responsive="true">' . $responsiveCss . "</style>\n" . $html;
            }
            return $html;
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
                $cw = isset($s['containerWidth']) && $s['containerWidth'] !== '' ? (string) $s['containerWidth'] : '150px';
                $ch = isset($s['containerHeight']) && $s['containerHeight'] !== '' ? (string) $s['containerHeight'] : '150px';
                $badgeStyles[] = 'width:' . $this->formatUnitValue($cw, 'px');
                $badgeStyles[] = 'height:' . $this->formatUnitValue($ch, 'px');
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
                $btnStyleMap = [
                    'backgroundColor' => 'background-color',
                    'textColor' => 'color',
                    'hoverBackgroundColor' => '--bs-btn-hover-bg',
                    'hoverTextColor' => '--bs-btn-hover-color',
                    'hoverBorderColor' => '--bs-btn-hover-border',
                    'fontFamily' => 'font-family',
                    'fontWeight' => 'font-weight',
                    'lineHeight' => 'line-height',
                    'borderWidth' => 'border-width',
                    'borderStyle' => 'border-style',
                    'borderColor' => 'border-color',
                    'borderRadius' => 'border-radius',
                    'padding' => 'padding',
                    'width' => 'width',
                    'minWidth' => 'min-width',
                    'height' => 'height',
                    'boxShadow' => 'box-shadow',
                ];
                foreach ($btnStyleMap as $pk => $cssProp) {
                    if (!empty($props[$pk])) {
                        $inlineStyles[] = $cssProp . ':' . htmlspecialchars(trim((string) $props[$pk]), ENT_QUOTES);
                    }
                }
                if (!empty($props['fontSize'])) {
                    $inlineStyles[] = 'font-size:' . $this->formatUnitValue((string) $props['fontSize'], 'px');
                }
                if (!empty($props['letterSpacing'])) {
                    $inlineStyles[] = 'letter-spacing:' . $this->formatUnitValue((string) $props['letterSpacing'], 'px');
                }
                if (!empty($props['textTransform']) && $props['textTransform'] !== 'none') {
                    $inlineStyles[] = 'text-transform:' . htmlspecialchars(trim((string) $props['textTransform']), ENT_QUOTES);
                }
                $hoverClasses = '';
                if (!empty($props['hoverBackgroundColor'])) {
                    $hoverClasses .= ' bs-button--has-hover-bg';
                }
                if (!empty($props['hoverTextColor'])) {
                    $hoverClasses .= ' bs-button--has-hover-color';
                }
                if (!empty($props['hoverBorderColor'])) {
                    $hoverClasses .= ' bs-button--has-hover-border';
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

                return "<div{$id} class=\"bs-button-wrap bs-button-wrap--{$btnAlign}{$customClass}\"><a href=\"{$safeLink}\"{$target} class=\"bs-button bs-button--{$btnStyle} bs-button--{$btnSize}{$hoverClasses}\"{$styleAttr}>{$btnInner}</a></div>";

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
                $variant = (string) ($props['variant'] ?? 'bordered');
                if (!in_array($variant, ['bordered', 'separated', 'minimal', 'filled', 'flush'], true)) {
                    $variant = 'bordered';
                }
                $blockId = (string) ($props['id'] ?? 'accordion');
                $nameAttr = !$allowMultiple ? ' name="' . TiptapRenderer::escapeHtml($blockId) . '"' : '';
                $customClass = !empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '';

                $itemsHtml = '';
                foreach (array_values($items) as $idx => $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $title = TiptapRenderer::escapeHtml((string) ($item['title'] ?? ('Item ' . ($idx + 1))));
                    $rawContent = (string) ($item['content'] ?? '');
                    $hasHtml = (bool) preg_match('/<[a-z][\s\S]*>/i', $rawContent);
                    $content = $hasHtml
                        ? $this->sanitizeHtml($rawContent)
                        : nl2br(TiptapRenderer::escapeHtml($rawContent), false);
                    $openAttr = ($firstOpen && $idx === 0) ? ' open' : '';
                    $itemsHtml .= "<details class=\"bs-accordion__item\"{$nameAttr}{$openAttr}><summary class=\"bs-accordion__header\"><span>{$title}</span><span class=\"bs-accordion__icon\" aria-hidden=\"true\"></span></summary><div class=\"bs-accordion__body\">{$content}</div></details>";
                }

                return "<div{$id} class=\"bs-accordion bs-accordion--{$variant}{$customClass}\">{$itemsHtml}</div>";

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

            case 'Logo':
                $meta = $this->widgetRootMeta($id, $props);
                $rawLight = trim((string) ($props['lightSrc'] ?? ''));
                $safeLight = ($rawLight !== '' && TiptapRenderer::isSafeUrl($rawLight)) ? TiptapRenderer::escapeHtml($rawLight) : '';
                if ($safeLight === '') {
                    return '';
                }
                $rawDark = trim((string) ($props['darkSrc'] ?? ''));
                $safeDark = ($rawDark !== '' && TiptapRenderer::isSafeUrl($rawDark)) ? TiptapRenderer::escapeHtml($rawDark) : '';
                $alt = TiptapRenderer::escapeHtml((string) ($props['alt'] ?? 'Site logo'));
                $align = in_array(($props['align'] ?? 'left'), ['left', 'center', 'right'], true) ? (string) $props['align'] : 'left';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $rootStyleAttr = $meta['styles'] !== [] ? ' style="' . implode(';', $meta['styles']) . '"' : '';

                $w = trim((string) ($props['width'] ?? '160px'));
                $h = trim((string) ($props['height'] ?? 'auto'));
                $maxW = trim((string) ($props['maxWidth'] ?? ''));
                $cssW = $w !== '' ? (preg_match('/^[0-9]+(\.[0-9]+)?$/', $w) ? $w . 'px' : $w) : 'auto';
                $cssH = $h !== '' ? (preg_match('/^[0-9]+(\.[0-9]+)?$/', $h) ? $h . 'px' : $h) : 'auto';
                $cssMaxW = $maxW !== '' ? (preg_match('/^[0-9]+(\.[0-9]+)?$/', $maxW) ? $maxW . 'px' : $maxW) : '100%';
                $imgStyle = 'width:' . htmlspecialchars($cssW, ENT_QUOTES) . ';height:' . htmlspecialchars($cssH, ENT_QUOTES) . ';max-width:' . htmlspecialchars($cssMaxW, ENT_QUOTES) . ';object-fit:contain';
                $wAttr = preg_match('/^([0-9]+)(?:px)?$/i', $w, $wm) && (int) $wm[1] > 0 ? ' width="' . (int) $wm[1] . '"' : '';
                $hAttr = preg_match('/^([0-9]+)(?:px)?$/i', $h, $hm) && (int) $hm[1] > 0 ? ' height="' . (int) $hm[1] . '"' : '';

                $sourceTag = $safeDark !== '' ? "<source srcset=\"{$safeDark}\" media=\"(prefers-color-scheme: dark)\" />" : '';
                $picture = "<picture class=\"bs-logo__picture\">{$sourceTag}<img class=\"bs-logo__img\" src=\"{$safeLight}\" alt=\"{$alt}\"{$wAttr}{$hAttr} style=\"{$imgStyle}\" decoding=\"async\" /></picture>";

                $rawLink = trim((string) ($props['link'] ?? ''));
                if ($rawLink !== '' && TiptapRenderer::isSafeUrl($rawLink)) {
                    $safeLink = htmlspecialchars($rawLink, ENT_QUOTES);
                    $targetAttr = (($props['linkTarget'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                    $inner = "<a href=\"{$safeLink}\" class=\"bs-logo__link\"{$targetAttr}>{$picture}</a>";
                } else {
                    $inner = $picture;
                }

                return "<div{$meta['id']} class=\"bs-logo bs-logo--{$align}{$customClass}\"{$rootStyleAttr}>{$inner}</div>";

            case 'IconBoxes':
                $meta = $this->widgetRootMeta($id, $props);
                $items = is_array($props['items'] ?? null) ? array_values(array_filter($props['items'], 'is_array')) : [];
                $cols = max(1, min(4, (int) ($props['columns'] ?? 3)));
                $iconPos = ($props['iconPosition'] ?? 'top') === 'left' ? 'left' : 'top';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $rootStyles = array_merge($meta['styles'], ["--bs-icon-boxes-cols:{$cols}"]);
                $rootStyleAttr = ' style="' . implode(';', $rootStyles) . '"';

                $cardsHtml = '';
                foreach ($items as $item) {
                    $iconName = (string) ($item['icon'] ?? 'sparkles');
                    $iconColor = trim((string) ($item['iconColor'] ?? ''));
                    $iconStyle = $iconColor !== '' ? ' style="color:' . htmlspecialchars($iconColor, ENT_QUOTES) . '"' : '';
                    $svg = $this->renderLucideSvg($iconName, 24);
                    $title = trim((string) ($item['title'] ?? ''));
                    $desc = trim((string) ($item['description'] ?? ''));
                    $btnLabel = trim((string) ($item['buttonLabel'] ?? ''));
                    $btnUrl = trim((string) ($item['buttonUrl'] ?? ''));

                    $bodyHtml = '';
                    if ($title !== '') {
                        $bodyHtml .= '<h3 class="bs-icon-box__title">' . TiptapRenderer::escapeHtml($title) . '</h3>';
                    }
                    if ($desc !== '') {
                        $bodyHtml .= '<p class="bs-icon-box__text">' . TiptapRenderer::escapeHtml($desc) . '</p>';
                    }
                    if ($btnLabel !== '' && $btnUrl !== '' && TiptapRenderer::isSafeUrl($btnUrl)) {
                        $safeBtnUrl = htmlspecialchars($btnUrl, ENT_QUOTES);
                        $targetAttr = (($item['buttonTarget'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                        $bodyHtml .= '<div class="bs-icon-box__actions"><a href="' . $safeBtnUrl . '" class="bs-button bs-button--outline bs-button--sm"' . $targetAttr . '>' . TiptapRenderer::escapeHtml($btnLabel) . '</a></div>';
                    }

                    $cardsHtml .= "<article class=\"bs-icon-box\"><div class=\"bs-icon-box__icon\"{$iconStyle} aria-hidden=\"true\">{$svg}</div><div class=\"bs-icon-box__body\">{$bodyHtml}</div></article>";
                }

                return "<div{$meta['id']} class=\"bs-icon-boxes bs-icon-boxes--{$iconPos}{$customClass}\"{$rootStyleAttr}>{$cardsHtml}</div>";

            case 'IconList':
                $meta = $this->widgetRootMeta($id, $props);
                $items = is_array($props['items'] ?? null) ? array_values(array_filter($props['items'], 'is_array')) : [];
                $layout = ($props['layout'] ?? 'vertical') === 'grid' ? 'grid' : 'vertical';
                $divided = ($props['divided'] ?? 'yes') === 'yes';
                $iconColor = trim((string) ($props['iconColor'] ?? ''));
                $iconStyle = $iconColor !== '' ? ' style="color:' . htmlspecialchars($iconColor, ENT_QUOTES) . '"' : '';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $rootStyleAttr = $meta['styles'] !== [] ? ' style="' . implode(';', $meta['styles']) . '"' : '';

                $classes = ['bs-icon-list'];
                if ($layout === 'grid') {
                    $classes[] = 'bs-icon-list--grid';
                }
                if ($divided) {
                    $classes[] = 'bs-icon-list--divided';
                }
                $classAttr = implode(' ', $classes) . $customClass;

                $itemsHtml = '';
                foreach ($items as $item) {
                    $svg = $this->renderLucideSvg((string) ($item['icon'] ?? 'check-circle'), 20);
                    $title = trim((string) ($item['title'] ?? ''));
                    $text = trim((string) ($item['text'] ?? ''));
                    $infoText = trim((string) ($item['infoBoxText'] ?? ''));
                    $infoMode = ($item['infoBoxMode'] ?? 'inline') === 'collapsible' ? 'collapsible' : 'inline';
                    $infoLabel = trim((string) ($item['infoBoxLabel'] ?? 'More info')) ?: 'More info';

                    $contentHtml = '';
                    if ($title !== '') {
                        $contentHtml .= '<span class="bs-icon-list__title">' . TiptapRenderer::escapeHtml($title) . '</span>';
                    }
                    if ($text !== '') {
                        $contentHtml .= '<p class="bs-icon-list__text">' . TiptapRenderer::escapeHtml($text) . '</p>';
                    }
                    if ($infoText !== '') {
                        $escapedInfo = TiptapRenderer::escapeHtml($infoText);
                        if ($infoMode === 'collapsible') {
                            $contentHtml .= '<details class="bs-icon-list__info-toggle"><summary>' . TiptapRenderer::escapeHtml($infoLabel) . '</summary><div class="bs-icon-list__info">' . $escapedInfo . '</div></details>';
                        } else {
                            $contentHtml .= '<aside class="bs-icon-list__info">' . $escapedInfo . '</aside>';
                        }
                    }

                    $itemsHtml .= "<li class=\"bs-icon-list__item\"><span class=\"bs-icon-list__icon\"{$iconStyle} aria-hidden=\"true\">{$svg}</span><div class=\"bs-icon-list__content\">{$contentHtml}</div></li>";
                }

                return "<ul{$meta['id']} class=\"{$classAttr}\"{$rootStyleAttr}>{$itemsHtml}</ul>";

            case 'HeroSlider':
                $meta = $this->widgetRootMeta($id, $props);
                $slides = is_array($props['slides'] ?? null) ? array_values(array_filter($props['slides'], 'is_array')) : [];
                $height = trim((string) ($props['height'] ?? '460px')) ?: '460px';
                $autoplay = ($props['autoplay'] ?? 'no') === 'yes';
                $intervalMs = max(2000, (int) ($props['intervalMs'] ?? 5000));
                $showArrows = ($props['showArrows'] ?? 'yes') === 'yes';
                $showDots = ($props['showDots'] ?? 'yes') === 'yes';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $extraStyles = array_merge($meta['styles'], ['--bs-hero-height:' . htmlspecialchars($height, ENT_QUOTES)]);

                $total = count($slides);
                $slidesHtml = '';
                foreach ($slides as $idx => $slide) {
                    $rawImg = trim((string) ($slide['image'] ?? ''));
                    $safeImg = ($rawImg !== '' && TiptapRenderer::isSafeUrl($rawImg)) ? TiptapRenderer::escapeHtml($rawImg) : '';
                    $alt = TiptapRenderer::escapeHtml((string) ($slide['alt'] ?? ''));
                    $overlay = trim((string) ($slide['overlayColor'] ?? ''));
                    $slideStyle = $overlay !== '' ? ' style="--bs-hero-overlay:' . htmlspecialchars($overlay, ENT_QUOTES) . '"' : '';
                    $heading = trim((string) ($slide['heading'] ?? ''));
                    $sub = trim((string) ($slide['subheading'] ?? ''));
                    $btnLabel = trim((string) ($slide['buttonLabel'] ?? ''));
                    $btnUrl = trim((string) ($slide['buttonUrl'] ?? ''));

                    $imgHtml = '';
                    if ($safeImg !== '') {
                        $loadingAttr = $idx === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';
                        $imgHtml = "<img class=\"bs-hero-slider__bg\" src=\"{$safeImg}\" alt=\"{$alt}\" {$loadingAttr} decoding=\"async\" />";
                    }

                    $innerHtml = '';
                    if ($heading !== '') {
                        $innerHtml .= '<h2 class="bs-hero-slider__heading">' . TiptapRenderer::escapeHtml($heading) . '</h2>';
                    }
                    if ($sub !== '') {
                        $innerHtml .= '<p class="bs-hero-slider__subheading">' . TiptapRenderer::escapeHtml($sub) . '</p>';
                    }
                    if ($btnLabel !== '' && $btnUrl !== '' && TiptapRenderer::isSafeUrl($btnUrl)) {
                        $safeBtnUrl = htmlspecialchars($btnUrl, ENT_QUOTES);
                        $targetAttr = (($slide['buttonTarget'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                        $innerHtml .= '<a href="' . $safeBtnUrl . '" class="bs-button bs-button--primary bs-button--md"' . $targetAttr . '>' . TiptapRenderer::escapeHtml($btnLabel) . '</a>';
                    }

                    $pos = ($idx + 1) . ' of ' . $total;
                    $overlayHtml = $overlay !== '' ? '<div class="bs-hero-slider__overlay" aria-hidden="true"></div>' : '';
                    $slidesHtml .= "<div class=\"bs-carousel__slide bs-hero-slider__slide\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"{$pos}\" data-bs-slide=\"\"{$slideStyle}>{$imgHtml}{$overlayHtml}<div class=\"bs-hero-slider__content\">{$innerHtml}</div></div>";
                }

                return $this->renderCarouselShell(
                    $meta['id'],
                    'Hero slider',
                    $slidesHtml,
                    $total,
                    1,
                    '0px',
                    $showArrows,
                    $showDots,
                    $autoplay,
                    $intervalMs,
                    'bs-hero-slider' . $customClass,
                    implode(';', $extraStyles)
                );

            case 'Slider':
                $meta = $this->widgetRootMeta($id, $props);
                $slides = is_array($props['slides'] ?? null) ? array_values(array_filter($props['slides'], 'is_array')) : [];
                $spv = max(1, min(6, (int) ($props['slidesPerView'] ?? 1)));
                $ratio = trim((string) ($props['aspectRatio'] ?? 'auto')) ?: 'auto';
                $rawHeight = trim((string) ($props['height'] ?? ''));
                $height = $rawHeight !== '' ? $rawHeight : ($ratio === 'auto' ? '120px' : '');
                $fit = ($props['objectFit'] ?? 'contain') === 'cover' ? 'cover' : 'contain';
                $bgColor = trim((string) ($props['backgroundColor'] ?? ''));
                $allowedTextPos = ['below', 'above', 'overlay-top', 'overlay-center', 'overlay-bottom', 'left', 'right', 'hidden'];
                $rawTextPos = (string) ($props['textPosition'] ?? 'hidden');
                $textPosition = in_array($rawTextPos, $allowedTextPos, true) ? $rawTextPos : 'hidden';
                $allowedTextAlign = ['left', 'center', 'right'];
                $rawTextAlign = (string) ($props['textAlign'] ?? 'center');
                $textAlign = in_array($rawTextAlign, $allowedTextAlign, true) ? $rawTextAlign : 'center';
                $isOverlay = str_starts_with($textPosition, 'overlay-');
                $gap = trim((string) ($props['gap'] ?? '16px')) ?: '16px';
                $autoplay = ($props['autoplay'] ?? 'no') === 'yes';
                $intervalMs = max(2000, (int) ($props['intervalMs'] ?? 5000));
                $showArrows = ($props['showArrows'] ?? 'yes') === 'yes';
                $showDots = ($props['showDots'] ?? 'yes') === 'yes';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $sliderClasses = ['bs-slider', 'bs-slider--text-' . $textPosition, 'bs-slider--fit-' . $fit];
                if ($height !== '') {
                    $sliderClasses[] = 'bs-slider--fixed-height';
                }
                $extraStyles = array_merge($meta['styles'], [
                    '--bs-slider-ratio:' . htmlspecialchars($ratio, ENT_QUOTES),
                    '--bs-slider-fit:' . $fit,
                    '--bs-slider-text-align:' . $textAlign,
                ]);
                if ($height !== '' && !str_contains($height, ';')) {
                    $extraStyles[] = '--bs-slider-height:' . htmlspecialchars($height, ENT_QUOTES);
                }
                if ($bgColor !== '' && !str_contains($bgColor, ';')) {
                    $safeBg = htmlspecialchars($bgColor, ENT_QUOTES);
                    $extraStyles[] = '--bs-slider-bg:' . $safeBg;
                    $extraStyles[] = '--bs-slider-media-bg:' . $safeBg;
                }

                $total = count($slides);
                $slidesHtml = '';
                foreach ($slides as $idx => $slide) {
                    $rawImg = trim((string) ($slide['image'] ?? ''));
                    $safeImg = ($rawImg !== '' && TiptapRenderer::isSafeUrl($rawImg)) ? TiptapRenderer::escapeHtml($rawImg) : '';
                    $title = trim((string) ($slide['title'] ?? ''));
                    $caption = trim((string) ($slide['caption'] ?? ''));
                    $alt = TiptapRenderer::escapeHtml((string) ($slide['alt'] ?? $title));
                    $rawLink = trim((string) ($slide['link'] ?? ''));
                    $safeLink = ($rawLink !== '' && TiptapRenderer::isSafeUrl($rawLink)) ? htmlspecialchars($rawLink, ENT_QUOTES) : '';

                    $loadingAttr = $idx === 0 ? 'loading="eager"' : 'loading="lazy"';
                    $mediaHtml = $safeImg !== ''
                        ? "<img class=\"bs-slider__img\" src=\"{$safeImg}\" alt=\"{$alt}\" {$loadingAttr} decoding=\"async\" />"
                        : '<div class="bs-slider__placeholder" aria-hidden="true">Slide ' . ($idx + 1) . '</div>';

                    $metaHtml = '';
                    if ($textPosition !== 'hidden' && ($title !== '' || $caption !== '')) {
                        $tHtml = $title !== '' ? '<div class="bs-slider__title">' . TiptapRenderer::escapeHtml($title) . '</div>' : '';
                        $cHtml = $caption !== '' ? '<p class="bs-slider__caption">' . TiptapRenderer::escapeHtml($caption) . '</p>' : '';
                        $metaClass = $isOverlay ? 'bs-slider__meta bs-slider__meta--overlay' : 'bs-slider__meta';
                        $metaHtml = "<figcaption class=\"{$metaClass}\">{$tHtml}{$cHtml}</figcaption>";
                    }

                    $bodyHtml = $isOverlay
                        ? "<div class=\"bs-slider__media\">{$mediaHtml}{$metaHtml}</div>"
                        : "<div class=\"bs-slider__media\">{$mediaHtml}</div>{$metaHtml}";
                    if ($safeLink !== '') {
                        $targetAttr = (($slide['linkTarget'] ?? '') === '_blank') ? ' target="_blank" rel="noopener noreferrer"' : '';
                        $bodyHtml = "<a href=\"{$safeLink}\" class=\"bs-slider__link\"{$targetAttr}>{$bodyHtml}</a>";
                    }

                    $pos = ($idx + 1) . ' of ' . $total;
                    $slidesHtml .= "<figure class=\"bs-carousel__slide bs-slider__slide\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"{$pos}\" data-bs-slide=\"\">{$bodyHtml}</figure>";
                }

                return $this->renderCarouselShell(
                    $meta['id'],
                    'Image slider',
                    $slidesHtml,
                    $total,
                    $spv,
                    $gap,
                    $showArrows,
                    $showDots,
                    $autoplay,
                    $intervalMs,
                    implode(' ', $sliderClasses) . $customClass,
                    implode(';', $extraStyles)
                );

            case 'ImageGallery':
                $meta = $this->widgetRootMeta($id, $props);
                $items = is_array($props['items'] ?? null) ? array_values(array_filter($props['items'], 'is_array')) : [];
                $validItems = [];
                foreach ($items as $it) {
                    $rawSrc = trim((string) ($it['src'] ?? ''));
                    if ($rawSrc !== '' && TiptapRenderer::isSafeUrl($rawSrc)) {
                        $validItems[] = $it;
                    }
                }
                if ($validItems === []) {
                    return '';
                }

                $layout = ($props['layout'] ?? 'grid') === 'carousel' ? 'carousel' : 'grid';
                $cols = max(1, min(4, (int) ($props['columns'] ?? 3)));
                $ratio = trim((string) ($props['aspectRatio'] ?? '4 / 3')) ?: '4 / 3';
                $gap = trim((string) ($props['gap'] ?? '1rem')) ?: '1rem';
                $lightbox = ($props['enableLightbox'] ?? 'yes') === 'yes';
                $showArrows = ($props['showArrows'] ?? 'yes') === 'yes';
                $showDots = ($props['showDots'] ?? 'yes') === 'yes';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];

                $total = count($validItems);
                $itemsHtml = '';
                foreach ($validItems as $idx => $it) {
                    $safeSrc = TiptapRenderer::escapeHtml(trim((string) $it['src']));
                    $alt = TiptapRenderer::escapeHtml((string) ($it['alt'] ?? ''));
                    $caption = trim((string) ($it['caption'] ?? ''));
                    $escapedCap = TiptapRenderer::escapeHtml($caption);
                    $imgTag = "<img class=\"bs-gallery__img\" src=\"{$safeSrc}\" alt=\"{$alt}\" loading=\"lazy\" decoding=\"async\" />";

                    if ($lightbox) {
                        $ariaLabel = $alt !== '' ? "View {$alt}" : 'View image ' . ($idx + 1);
                        $mediaHtml = "<button type=\"button\" class=\"bs-gallery__trigger\" data-bs-lightbox-src=\"{$safeSrc}\" data-bs-lightbox-alt=\"{$alt}\" data-bs-lightbox-caption=\"{$escapedCap}\" aria-label=\"{$ariaLabel}\">{$imgTag}</button>";
                    } else {
                        $rawLink = trim((string) ($it['link'] ?? ''));
                        if ($rawLink !== '' && TiptapRenderer::isSafeUrl($rawLink)) {
                            $safeLink = htmlspecialchars($rawLink, ENT_QUOTES);
                            $mediaHtml = "<a href=\"{$safeLink}\" class=\"bs-gallery__trigger\">{$imgTag}</a>";
                        } else {
                            $mediaHtml = $imgTag;
                        }
                    }

                    $capHtml = $caption !== '' ? "<figcaption class=\"bs-gallery__caption\">{$escapedCap}</figcaption>" : '';
                    if ($layout === 'carousel') {
                        $pos = ($idx + 1) . ' of ' . $total;
                        $itemsHtml .= "<figure class=\"bs-carousel__slide bs-gallery__item\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"{$pos}\" data-bs-slide=\"\">{$mediaHtml}{$capHtml}</figure>";
                    } else {
                        $itemsHtml .= "<figure class=\"bs-gallery__item\">{$mediaHtml}{$capHtml}</figure>";
                    }
                }

                $galleryVars = [
                    '--bs-gallery-ratio:' . htmlspecialchars($ratio, ENT_QUOTES),
                    '--bs-gallery-gap:' . htmlspecialchars($gap, ENT_QUOTES),
                    '--bs-gallery-cols:' . $cols,
                    '--bs-gallery-cols-tablet:' . min($cols, 2),
                    '--bs-gallery-cols-mobile:1',
                ];
                $styleVars = implode(';', array_merge($meta['styles'], $galleryVars));

                if ($layout === 'carousel') {
                    return $this->renderCarouselShell(
                        $meta['id'],
                        'Image gallery',
                        $itemsHtml,
                        $total,
                        $cols,
                        $gap,
                        $showArrows,
                        $showDots,
                        false,
                        5000,
                        'bs-gallery bs-gallery--carousel' . $customClass,
                        $styleVars
                    );
                }

                return "<div{$meta['id']} class=\"bs-gallery bs-gallery--grid{$customClass}\" style=\"{$styleVars}\"><div class=\"bs-gallery__grid\">{$itemsHtml}</div></div>";

            case 'Testimonials':
                $meta = $this->widgetRootMeta($id, $props);
                $items = is_array($props['items'] ?? null) ? array_values(array_filter($props['items'], 'is_array')) : [];
                $layout = ($props['layout'] ?? 'slider') === 'grid' ? 'grid' : 'slider';
                $perView = max(1, min(3, (int) ($props['slidesPerView'] ?? 2)));
                $showArrows = ($props['showArrows'] ?? 'yes') === 'yes';
                $showDots = ($props['showDots'] ?? 'yes') === 'yes';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];

                $total = count($items);
                $cardsHtml = '';
                foreach ($items as $idx => $item) {
                    $rating = max(1, min(5, (int) round((float) ($item['rating'] ?? 5))));
                    $starsHtml = "<div class=\"bs-testimonial-card__stars\" role=\"img\" aria-label=\"{$rating} out of 5 stars\">";
                    for ($sIdx = 0; $sIdx < 5; $sIdx++) {
                        $starCls = $sIdx < $rating ? 'bs-testimonial-card__star' : 'bs-testimonial-card__star bs-testimonial-card__star--empty';
                        $starsHtml .= "<svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\" class=\"{$starCls}\"><path d=\"M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z\"/></svg>";
                    }
                    $starsHtml .= '</div>';

                    $title = trim((string) ($item['title'] ?? ''));
                    $desc = trim((string) ($item['description'] ?? ''));
                    $name = trim((string) ($item['reviewerName'] ?? ''));
                    $role = trim((string) ($item['reviewerRole'] ?? ''));
                    $rawAvatar = trim((string) ($item['reviewerAvatarSrc'] ?? ''));
                    $safeAvatar = ($rawAvatar !== '' && TiptapRenderer::isSafeUrl($rawAvatar)) ? TiptapRenderer::escapeHtml($rawAvatar) : '';

                    if ($safeAvatar !== '') {
                        $altName = TiptapRenderer::escapeHtml($name !== '' ? $name : 'Reviewer');
                        $avatarHtml = "<img class=\"bs-testimonial-card__avatar\" src=\"{$safeAvatar}\" alt=\"{$altName}\" loading=\"lazy\" decoding=\"async\" />";
                    } else {
                        $svg = $this->renderLucideSvg((string) ($item['reviewerIcon'] ?? 'user'), 20);
                        $avatarHtml = "<span class=\"bs-testimonial-card__avatar-icon\" aria-hidden=\"true\">{$svg}</span>";
                    }

                    $titleHtml = $title !== '' ? '<h3 class="bs-testimonial-card__title">' . TiptapRenderer::escapeHtml($title) . '</h3>' : '';
                    $quoteHtml = $desc !== '' ? '<blockquote class="bs-testimonial-card__quote">' . TiptapRenderer::escapeHtml($desc) . '</blockquote>' : '';
                    $nameHtml = $name !== '' ? '<span class="bs-testimonial-card__name">' . TiptapRenderer::escapeHtml($name) . '</span>' : '';
                    $roleHtml = $role !== '' ? '<span class="bs-testimonial-card__role">' . TiptapRenderer::escapeHtml($role) . '</span>' : '';
                    $authorHtml = "<footer class=\"bs-testimonial-card__author\">{$avatarHtml}<div>{$nameHtml}{$roleHtml}</div></footer>";

                    if ($layout === 'slider') {
                        $pos = ($idx + 1) . ' of ' . $total;
                        $cardsHtml .= "<article class=\"bs-carousel__slide bs-testimonial-card\" role=\"group\" aria-roledescription=\"slide\" aria-label=\"{$pos}\" data-bs-slide=\"\">{$starsHtml}{$titleHtml}{$quoteHtml}{$authorHtml}</article>";
                    } else {
                        $cardsHtml .= "<article class=\"bs-testimonial-card\">{$starsHtml}{$titleHtml}{$quoteHtml}{$authorHtml}</article>";
                    }
                }

                if ($layout === 'grid') {
                    $gridStyles = implode(';', array_merge($meta['styles'], ["--bs-slides-per-view:{$perView}"]));
                    return "<div{$meta['id']} class=\"bs-testimonials{$customClass}\" style=\"{$gridStyles}\"><div class=\"bs-testimonials__grid\">{$cardsHtml}</div></div>";
                }

                return $this->renderCarouselShell(
                    $meta['id'],
                    'Testimonials',
                    $cardsHtml,
                    $total,
                    $perView,
                    '1.25rem',
                    $showArrows,
                    $showDots,
                    false,
                    5000,
                    'bs-testimonials' . $customClass,
                    implode(';', $meta['styles'])
                );

            case 'ShareButton':
                $meta = $this->widgetRootMeta($id, $props);
                $label = TiptapRenderer::escapeHtml((string) ($props['label'] ?? 'Share'));
                $iconName = (string) ($props['icon'] ?? 'share-2');
                $rawVariant = (string) ($props['variant'] ?? 'outline');
                $variant = in_array($rawVariant, ['solid', 'outline', 'ghost'], true) ? $rawVariant : 'outline';
                $customClass = (!empty($props['customClass']) ? ' ' . TiptapRenderer::escapeHtml((string) $props['customClass']) : '') . $meta['class'];
                $rootStyleAttr = $meta['styles'] !== [] ? ' style="' . implode(';', $meta['styles']) . '"' : '';

                $shareTitle = trim((string) ($props['shareTitle'] ?? ''));
                $shareText = trim((string) ($props['shareText'] ?? ''));
                $rawUrl = trim((string) ($props['shareUrl'] ?? ''));
                $safeUrl = ($rawUrl !== '' && TiptapRenderer::isSafeUrl($rawUrl)) ? htmlspecialchars($rawUrl, ENT_QUOTES) : '';

                $attrs = 'data-bs-share=""';
                if ($shareTitle !== '') {
                    $attrs .= ' data-share-title="' . TiptapRenderer::escapeHtml($shareTitle) . '"';
                }
                if ($shareText !== '') {
                    $attrs .= ' data-share-text="' . TiptapRenderer::escapeHtml($shareText) . '"';
                }
                if ($safeUrl !== '') {
                    $attrs .= ' data-share-url="' . $safeUrl . '"';
                }

                $iconHtml = $iconName !== '' ? $this->renderLucideSvg($iconName, 18) : '';
                return "<div{$meta['id']} class=\"bs-share-wrap{$customClass}\"{$rootStyleAttr}><button type=\"button\" class=\"bs-share-btn bs-share-btn--{$variant}\" {$attrs}>{$iconHtml}<span>{$label}</span><span class=\"bs-share-btn__status\" aria-live=\"polite\"></span></button></div>";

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
        $wrap = (string) ($s['flexWrap'] ?? 'nowrap');
        $isRow = in_array($display, ['flex', 'inline-flex'], true) && in_array($direction, ['row', 'row-reverse'], true);

        $width = isset($s['width']) ? strtolower(trim((string) $s['width'])) : '';
        $hasWidth = $width !== '' && $width !== 'auto' && !($kind !== 'block' && $width === '100%');
        $hasBasis = isset($s['flexBasis']) && trim((string) $s['flexBasis']) !== '';
        $hasGrow = array_key_exists('flexGrow', $s) && trim((string) $s['flexGrow']) !== '';
        $hasShrink = array_key_exists('flexShrink', $s) && trim((string) $s['flexShrink']) !== '';
        $hasCustomSize = $hasWidth || $hasBasis || $hasGrow || $hasShrink;

        $classes = ["bs-{$kind}"];
        if ($isRow && $wrap !== 'wrap' && $wrap !== 'wrap-reverse') {
            $classes[] = 'bs-layout--row';
        }
        if ($hasCustomSize) {
            $classes[] = 'bs-has-custom-size';
        }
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
        $display = isset($s['display']) && $s['display'] !== ''
            ? (string) $s['display']
            : ($kind === 'widget' ? '' : 'flex');
        if ($display !== '') {
            $styles[] = "display:{$display}";
        }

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
            $gapUnit = (string) ($s['gapUnit'] ?? 'px');
            $hasRowGap = isset($s['rowGap']) && $s['rowGap'] !== '';
            $hasColGap = isset($s['columnGap']) && $s['columnGap'] !== '';
            $hasGap = isset($s['gap']) && $s['gap'] !== '';
            $hasNonZeroRow = $hasRowGap && trim((string) $s['rowGap']) !== '0';
            $hasNonZeroCol = $hasColGap && trim((string) $s['columnGap']) !== '0';
            if ($hasGap && !$hasNonZeroRow && !$hasNonZeroCol) {
                $styles[] = 'gap:' . $this->formatUnitValue((string) $s['gap'], $gapUnit);
            } elseif ($hasRowGap || $hasColGap) {
                if ($hasRowGap) {
                    $styles[] = 'row-gap:' . $this->formatUnitValue((string) $s['rowGap'], $gapUnit);
                }
                if ($hasColGap) {
                    $styles[] = 'column-gap:' . $this->formatUnitValue((string) $s['columnGap'], $gapUnit);
                }
            }
        }

        if ($display === 'grid') {
            $customCols = isset($s['gridTemplateColumns']) ? trim((string) $s['gridTemplateColumns']) : '';
            $colsNum = isset($s['gridColumns']) ? (int) $s['gridColumns'] : 0;
            if ($customCols !== '') {
                $styles[] = 'grid-template-columns:' . htmlspecialchars($customCols, ENT_QUOTES);
            } elseif ($colsNum >= 1) {
                $count = min(12, max(1, $colsNum));
                $minW = !empty($s['gridMinMax']) && !empty($s['gridMinColumnWidth'])
                    ? trim((string) $s['gridMinColumnWidth'])
                    : (!empty($s['gridMinMax']) ? '0px' : '0');
                $styles[] = 'grid-template-columns:repeat(' . $count . ', minmax(' . htmlspecialchars($minW, ENT_QUOTES) . ', 1fr))';
            }

            $customRows = isset($s['gridTemplateRows']) ? trim((string) $s['gridTemplateRows']) : '';
            $rowsNum = isset($s['gridRows']) ? (int) $s['gridRows'] : 0;
            if ($customRows !== '') {
                $styles[] = 'grid-template-rows:' . htmlspecialchars($customRows, ENT_QUOTES);
            } elseif ($rowsNum >= 1) {
                $count = min(12, max(1, $rowsNum));
                $styles[] = 'grid-template-rows:repeat(' . $count . ', minmax(0, 1fr))';
            }

            $ggUnit = (string) ($s['gridGapUnit'] ?? ($s['gapUnit'] ?? 'px'));
            $rGap = (isset($s['gridRowGap']) && $s['gridRowGap'] !== '') ? $s['gridRowGap'] : ($s['rowGap'] ?? '');
            $cGap = (isset($s['gridColumnGap']) && $s['gridColumnGap'] !== '') ? $s['gridColumnGap'] : ($s['columnGap'] ?? '');
            if ($rGap !== '') {
                $styles[] = 'row-gap:' . $this->formatUnitValue((string) $rGap, $ggUnit);
            }
            if ($cGap !== '') {
                $styles[] = 'column-gap:' . $this->formatUnitValue((string) $cGap, $ggUnit);
            }
            if (!empty($s['gridAutoFlow'])) {
                $styles[] = 'grid-auto-flow:' . htmlspecialchars((string) $s['gridAutoFlow'], ENT_QUOTES);
            }
            if (!empty($s['alignItems'])) {
                $styles[] = 'align-items:' . htmlspecialchars((string) $s['alignItems'], ENT_QUOTES);
            }
            if (!empty($s['justifyItems'])) {
                $styles[] = 'justify-items:' . htmlspecialchars((string) $s['justifyItems'], ENT_QUOTES);
            }
            if (!empty($s['justifyContent'])) {
                $styles[] = 'justify-content:' . htmlspecialchars((string) $s['justifyContent'], ENT_QUOTES);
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
            $styles[] = 'max-width:var(--site-width, 1200px)';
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
        $isBgUrl = false;
        if (!empty($s['backgroundImage'])) {
            $bg = trim((string) $s['backgroundImage']);
            if (str_starts_with($bg, 'http') || str_starts_with($bg, '/') || str_starts_with($bg, './') || str_starts_with($bg, 'data:')) {
                $isBgUrl = true;
                $safeBgUrl = str_replace(["'", '"', '\\', '(', ')'], ['%27', '%22', '%5C', '%28', '%29'], $bg);
                $styles[] = "background-image:url('{$safeBgUrl}')";
            } else {
                $styles[] = 'background-image:' . htmlspecialchars($bg, ENT_QUOTES);
            }
        }
        if ($isBgUrl) {
            $bgSize = !empty($s['backgroundSize']) ? (string) $s['backgroundSize'] : 'contain';
            $bgPos = !empty($s['backgroundPosition']) ? (string) $s['backgroundPosition'] : 'center center';
            $bgRepeat = !empty($s['backgroundRepeat']) ? (string) $s['backgroundRepeat'] : 'no-repeat';
            $styles[] = 'background-size:' . htmlspecialchars($bgSize, ENT_QUOTES);
            $styles[] = 'background-position:' . htmlspecialchars($bgPos, ENT_QUOTES);
            $styles[] = 'background-repeat:' . htmlspecialchars($bgRepeat, ENT_QUOTES);
        } else {
            if (!empty($s['backgroundSize'])) {
                $styles[] = 'background-size:' . htmlspecialchars((string) $s['backgroundSize'], ENT_QUOTES);
            }
            if (!empty($s['backgroundPosition'])) {
                $styles[] = 'background-position:' . htmlspecialchars((string) $s['backgroundPosition'], ENT_QUOTES);
            }
            if (!empty($s['backgroundRepeat'])) {
                $styles[] = 'background-repeat:' . htmlspecialchars((string) $s['backgroundRepeat'], ENT_QUOTES);
            }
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
        if (!empty($s['lineHeight'])) {
            $styles[] = 'line-height:' . htmlspecialchars((string) $s['lineHeight'], ENT_QUOTES);
        }
        if (!empty($s['letterSpacing'])) {
            $styles[] = 'letter-spacing:' . $this->formatUnitValue((string) $s['letterSpacing'], 'px');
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
            $styles[] = 'font-size:' . $this->formatUnitValue((string) $s['fontSize'], 'px');
        }
        if (!empty($s['fontWeight'])) {
            $styles[] = 'font-weight:' . htmlspecialchars((string) $s['fontWeight'], ENT_QUOTES);
        }
        if (!empty($s['lineHeight'])) {
            $styles[] = 'line-height:' . htmlspecialchars((string) $s['lineHeight'], ENT_QUOTES);
        }
        if (!empty($s['letterSpacing'])) {
            $styles[] = 'letter-spacing:' . $this->formatUnitValue((string) $s['letterSpacing'], 'px');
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
     * @param array<string, mixed> $props
     * @return array{id: string, class: string, styles: array<int, string>}
     */
    private function widgetRootMeta(string $defaultIdAttr, array $props): array
    {
        $s = is_array($props['settings'] ?? null) ? $props['settings'] : [];
        $customId = isset($s['customId']) && is_string($s['customId']) ? trim($s['customId']) : '';
        $idAttr = $customId !== '' ? ' id="' . TiptapRenderer::escapeHtml($customId) . '"' : $defaultIdAttr;
        $extraClass = isset($s['customClass']) && is_string($s['customClass']) && trim($s['customClass']) !== ''
            ? ' ' . TiptapRenderer::escapeHtml(trim($s['customClass']))
            : '';
        $styles = $s !== [] ? $this->computeLayoutStyles($s, 'widget') : [];

        return ['id' => $idAttr, 'class' => $extraClass, 'styles' => $styles];
    }

    private function renderLucideSvg(string $name, int $size = 20): string
    {
        $iconName = self::normalizeIconName($name);
        if ($iconName === '') {
            $iconName = 'circle';
        }
        $paths = $this->getLucideSvgPaths($iconName);

        return "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{$size}\" height=\"{$size}\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-{$iconName}\" aria-hidden=\"true\">{$paths}</svg>";
    }

    private function renderCarouselShell(
        string $idAttr,
        string $label,
        string $slidesHtml,
        int $total,
        int $slidesPerView,
        string $gap,
        bool $showArrows,
        bool $showDots,
        bool $autoplay,
        int $intervalMs,
        string $extraClass,
        string $extraStyle = ''
    ): string {
        $loop = $total >= 3 ? 'true' : 'false';
        $autoplayAttr = $autoplay ? 'true' : 'false';
        $style = "--bs-slides-per-view:{$slidesPerView};--bs-carousel-gap:" . htmlspecialchars($gap, ENT_QUOTES);
        if ($extraStyle !== '') {
            $style .= ';' . $extraStyle;
        }

        $controlsHtml = '';
        if ($showArrows && $total > 1) {
            $prevSvg = $this->renderLucideSvg('chevron-left', 20);
            $nextSvg = $this->renderLucideSvg('chevron-right', 20);
            $controlsHtml = "<div class=\"bs-carousel__controls\"><button type=\"button\" class=\"bs-carousel__btn\" data-direction=\"previous\" aria-label=\"Previous slide\">{$prevSvg}</button><button type=\"button\" class=\"bs-carousel__btn\" data-direction=\"next\" aria-label=\"Next slide\">{$nextSvg}</button></div>";
        }

        $dotsHtml = '';
        if ($showDots && $total > 1) {
            $dotBtns = '';
            for ($i = 0; $i < $total; $i++) {
                $isCurrent = $i === 0;
                $activeCls = $isCurrent ? ' is-active' : '';
                $ariaCurrent = $isCurrent ? 'true' : 'false';
                $slideNum = $i + 1;
                $dotBtns .= "<button type=\"button\" class=\"bs-carousel__dot{$activeCls}\" data-bs-carousel-dot=\"\" aria-label=\"Go to slide {$slideNum}\" aria-current=\"{$ariaCurrent}\"></button>";
            }
            $dotsHtml = "<nav class=\"bs-carousel__dots\" aria-label=\"Choose a slide\">{$dotBtns}</nav>";
        }

        $statusText = $total > 0 ? "Slide 1 of {$total}" : '';
        $escapedLabel = TiptapRenderer::escapeHtml($label);

        return "<section{$idAttr} class=\"bs-carousel {$extraClass}\" style=\"{$style}\" role=\"region\" aria-roledescription=\"carousel\" aria-label=\"{$escapedLabel}\" data-bs-carousel=\"\" data-loop=\"{$loop}\" data-autoplay=\"{$autoplayAttr}\" data-interval=\"{$intervalMs}\"><div class=\"bs-carousel__viewport\">{$controlsHtml}<div class=\"bs-carousel__track\" tabindex=\"0\" role=\"group\" aria-label=\"Slides\">{$slidesHtml}</div></div><p class=\"bs-visually-hidden\" role=\"status\" aria-live=\"polite\" data-bs-carousel-status=\"\">{$statusText}</p>{$dotsHtml}</section>";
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

    /**
     * Generate @media (max-width: 1024px) and @media (max-width: 767px) rules
     * for any blocks that define settings.responsive overrides.
     *
     * @param array<string, mixed> $data
     */
    private function generateResponsiveCss(array $data): string
    {
        $themeCss = $this->generateThemeCss($data);
        $items = [];
        if (isset($data['content']) && is_array($data['content'])) {
            foreach ($data['content'] as $item) {
                if (is_array($item)) {
                    $items[] = $item;
                }
            }
        }
        if (isset($data['zones']) && is_array($data['zones'])) {
            foreach ($data['zones'] as $zoneItems) {
                if (!is_array($zoneItems)) {
                    continue;
                }
                foreach ($zoneItems as $item) {
                    if (is_array($item)) {
                        $items[] = $item;
                    }
                }
            }
        }

        $tabletRules = [];
        $mobileRules = [];

        foreach ($items as $item) {
            $props = is_array($item['props'] ?? null) ? $item['props'] : [];
            $s = is_array($props['settings'] ?? null) ? $props['settings'] : $props;
            $responsive = $s['responsive'] ?? null;
            if (!is_array($responsive)) {
                continue;
            }

            $customId = isset($s['customId']) && is_string($s['customId']) ? trim($s['customId']) : '';
            $rawId = $customId !== '' ? $customId : (isset($props['id']) && is_string($props['id']) ? $props['id'] : '');
            if ($rawId === '') {
                continue;
            }

            $escapedId = str_replace(['\\', '"'], ['\\\\', '\\"'], $rawId);
            $sel = '[id="' . $escapedId . '"]';

            if (isset($responsive['tablet']) && is_array($responsive['tablet'])) {
                $decls = $this->responsiveDeclarations($responsive['tablet']);
                if ($decls !== []) {
                    $tabletRules[] = $sel . ' { ' . implode('; ', $decls) . '; }';
                }
            }
            if (isset($responsive['mobile']) && is_array($responsive['mobile'])) {
                $decls = $this->responsiveDeclarations($responsive['mobile']);
                if ($decls !== []) {
                    $mobileRules[] = $sel . ' { ' . implode('; ', $decls) . '; }';
                }
            }
        }

        $blocks = [];
        if ($themeCss !== '') {
            $blocks[] = $themeCss;
        }
        if ($tabletRules !== []) {
            $blocks[] = "@media (min-width: 768px) and (max-width: 1024px) {\n  " . implode("\n  ", $tabletRules) . "\n}";
        }
        if ($mobileRules !== []) {
            $blocks[] = "@media (max-width: 767px) {\n  " . implode("\n  ", $mobileRules) . "\n}";
        }
        return implode("\n", $blocks);
    }

    /**
     * Compile root.props.theme (or root.theme) into scoped CSS variables and
     * breakpoint-aware typography/layout rules for the live PHP site.
     *
     * @param array<string, mixed> $data
     */
    private function generateThemeCss(array $data): string
    {
        $root = is_array($data['root'] ?? null) ? $data['root'] : [];
        $rootProps = is_array($root['props'] ?? null) ? $root['props'] : [];
        $theme = is_array($rootProps['theme'] ?? null)
            ? $rootProps['theme']
            : (is_array($root['theme'] ?? null) ? $root['theme'] : null);
        if ($theme === null) {
            return '';
        }

        $isSafe = static function ($val): bool {
            if (!is_string($val)) {
                return false;
            }
            $t = trim($val);
            if ($t === '' || strlen($t) > 512) {
                return false;
            }
            return preg_match('/[;{}<>\\\\]|expression\s*\(|javascript:|vbscript:|data:text\/html/i', $t) !== 1;
        };

        $fontStacks = [
            'serif-display' => "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif",
            'sans-modern' => "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            'sans-humanist' => "'Segoe UI', Frutiger, 'Helvetica Neue', Arial, sans-serif",
            'serif-body' => "'Iowan Old Style', 'Palatino Linotype', Georgia, 'Times New Roman', serif",
            'mono-technical' => "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace",
        ];
        $shadows = [
            'none' => 'none',
            'sm' => '0 1px 2px 0 rgb(0 0 0 / 0.05)',
            'md' => '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
            'lg' => '0 10px 15px -3px rgb(0 0 0 / 0.12), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        ];

        $colorDecls = static function (?array $colors) use ($isSafe): array {
            if ($colors === null) {
                return [];
            }
            $map = [
                '--color-primary' => 'primary',
                '--color-primary-hover' => 'primaryHover',
                '--color-secondary' => 'secondary',
                '--color-accent' => 'accent',
                '--color-bg' => 'background',
                '--color-surface' => 'surface',
                '--bs-surface' => 'surface',
                '--color-heading' => 'heading',
                '--color-text' => 'text',
                '--color-text-secondary' => 'textSecondary',
                '--color-muted' => 'muted',
                '--bs-text-muted' => 'muted',
                '--color-border' => 'border',
                '--btn-bg' => 'buttonBg',
                '--btn-fg' => 'buttonText',
                '--btn-hover-bg' => 'buttonHoverBg',
                '--btn-hover-fg' => 'buttonHoverText',
            ];
            $out = [];
            foreach ($map as $cssVar => $key) {
                if ($isSafe($colors[$key] ?? null)) {
                    $out[] = $cssVar . ': ' . trim((string) $colors[$key]);
                }
            }
            $accentVal = $colors['accent'] ?? ($colors['primary'] ?? null);
            if ($isSafe($accentVal)) {
                $out[] = '--bs-color-accent: ' . trim((string) $accentVal);
            }
            return $out;
        };

        $blocks = [];
        $colors = is_array($theme['colors'] ?? null) ? $theme['colors'] : null;
        $baseVars = $colorDecls($colors);

        $typo = is_array($theme['typography'] ?? null) ? $theme['typography'] : [];
        if (isset($typo['headingFont'], $fontStacks[(string) $typo['headingFont']])) {
            $baseVars[] = '--font-serif: ' . $fontStacks[(string) $typo['headingFont']];
        }
        if (isset($typo['bodyFont'], $fontStacks[(string) $typo['bodyFont']])) {
            $baseVars[] = '--font-sans: ' . $fontStacks[(string) $typo['bodyFont']];
        }
        if (isset($typo['monoFont'], $fontStacks[(string) $typo['monoFont']])) {
            $baseVars[] = '--font-mono: ' . $fontStacks[(string) $typo['monoFont']];
        }

        $shapes = is_array($theme['shapes'] ?? null) ? $theme['shapes'] : [];
        if ($isSafe($shapes['buttonRadius'] ?? null)) {
            $baseVars[] = '--btn-radius: ' . trim((string) $shapes['buttonRadius']);
        }
        if ($isSafe($shapes['buttonBorderWidth'] ?? null)) {
            $baseVars[] = '--btn-bw: ' . trim((string) $shapes['buttonBorderWidth']);
        }
        if ($isSafe($shapes['cardRadius'] ?? null)) {
            $baseVars[] = '--card-radius: ' . trim((string) $shapes['cardRadius']);
        }
        if ($isSafe($shapes['cardBorderWidth'] ?? null)) {
            $baseVars[] = '--card-bw: ' . trim((string) $shapes['cardBorderWidth']);
        }
        if ($isSafe($shapes['imageRadius'] ?? null)) {
            $baseVars[] = '--image-radius: ' . trim((string) $shapes['imageRadius']);
        }
        if (isset($shapes['cardShadow'], $shadows[(string) $shapes['cardShadow']])) {
            $baseVars[] = '--card-shadow: ' . $shadows[(string) $shapes['cardShadow']];
        }

        if ($baseVars !== []) {
            $blocks[] = ':root, main { ' . implode('; ', $baseVars) . '; }';
        }

        $surfaceRules = [];
        if ($isSafe($colors['background'] ?? null)) {
            $surfaceRules[] = 'background-color: var(--color-bg)';
        }
        if ($isSafe($colors['text'] ?? null)) {
            $surfaceRules[] = 'color: var(--color-text)';
        }
        if (isset($typo['bodyFont'], $fontStacks[(string) $typo['bodyFont']])) {
            $surfaceRules[] = 'font-family: var(--font-sans)';
        }
        if ($surfaceRules !== []) {
            $blocks[] = 'main { ' . implode('; ', $surfaceRules) . '; }';
        }

        $hBase = [];
        if ($isSafe($colors['heading'] ?? null)) {
            $hBase[] = 'color: var(--color-heading)';
        }
        if (isset($typo['headingFont'], $fontStacks[(string) $typo['headingFont']])) {
            $hBase[] = 'font-family: var(--font-serif)';
        }
        if ($hBase !== []) {
            $blocks[] = 'main h1, main h2, main h3, main h4, main h5, main h6 { ' . implode('; ', $hBase) . '; }';
        }

        $cardDecls = [];
        if ($isSafe($shapes['cardRadius'] ?? null)) {
            $cardDecls[] = 'border-radius: var(--card-radius)';
        }
        if ($isSafe($shapes['cardBorderWidth'] ?? null)) {
            $cardDecls[] = 'border-width: var(--card-bw)';
        }
        if (isset($shapes['cardShadow'], $shadows[(string) $shapes['cardShadow']])) {
            $cardDecls[] = 'box-shadow: var(--card-shadow)';
        }
        if ($cardDecls !== []) {
            $blocks[] = 'main .bs-icon-box, main .bs-testimonial-card, main .bs-accordion { ' . implode('; ', $cardDecls) . '; }';
        }

        $darkColors = is_array($theme['darkColors'] ?? null) ? $theme['darkColors'] : null;
        $darkVars = $colorDecls($darkColors);
        if ($darkVars !== []) {
            $blocks[] = "@media (prefers-color-scheme: dark) {\n  :root, main { " . implode('; ', $darkVars) . "; }\n}";
        }

        $buildBp = static function (?array $bp) use ($isSafe): array {
            if ($bp === null) {
                return [];
            }
            $rules = [];
            $scopeVars = [];
            if ($isSafe($bp['siteWidth'] ?? null)) {
                $scopeVars[] = '--site-width: ' . trim((string) $bp['siteWidth']);
            }
            if ($isSafe($bp['bodySize'] ?? null)) {
                $scopeVars[] = 'font-size: ' . trim((string) $bp['bodySize']);
            }
            if ($isSafe($bp['bodyLineHeight'] ?? null)) {
                $scopeVars[] = 'line-height: ' . trim((string) $bp['bodyLineHeight']);
            }
            if ($isSafe($bp['letterSpacing'] ?? null)) {
                $scopeVars[] = 'letter-spacing: ' . trim((string) $bp['letterSpacing']);
            }
            if ($isSafe($bp['elementGap'] ?? null)) {
                $scopeVars[] = '--bs-theme-gap: ' . trim((string) $bp['elementGap']);
            }
            if ($scopeVars !== []) {
                $rules[] = 'main { ' . implode('; ', $scopeVars) . '; }';
            }

            $secDecls = [];
            if ($isSafe($bp['sectionPaddingY'] ?? null)) {
                $secDecls[] = 'padding-block: ' . trim((string) $bp['sectionPaddingY']);
            }
            if ($isSafe($bp['sectionPaddingX'] ?? null)) {
                $secDecls[] = 'padding-inline: ' . trim((string) $bp['sectionPaddingX']);
            }
            if ($secDecls !== []) {
                $rules[] = 'main .bs-section { ' . implode('; ', $secDecls) . '; }';
            }
            if ($isSafe($bp['elementGap'] ?? null)) {
                $rules[] = 'main .bs-container, main .bs-block { gap: ' . trim((string) $bp['elementGap']) . '; }';
            }

            $headings = is_array($bp['headings'] ?? null) ? $bp['headings'] : [];
            foreach (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as $lvl) {
                $h = is_array($headings[$lvl] ?? null) ? $headings[$lvl] : null;
                if ($h === null) {
                    continue;
                }
                $hDecls = [];
                if ($isSafe($h['fontSize'] ?? null)) {
                    $hDecls[] = 'font-size: ' . trim((string) $h['fontSize']);
                }
                if ($isSafe($h['lineHeight'] ?? null)) {
                    $hDecls[] = 'line-height: ' . trim((string) $h['lineHeight']);
                }
                if ($isSafe($h['letterSpacing'] ?? null)) {
                    $hDecls[] = 'letter-spacing: ' . trim((string) $h['letterSpacing']);
                }
                if ($isSafe($h['fontWeight'] ?? null)) {
                    $hDecls[] = 'font-weight: ' . trim((string) $h['fontWeight']);
                }
                if ($hDecls !== []) {
                    $rules[] = "main {$lvl}, main .bs-heading {$lvl} { " . implode('; ', $hDecls) . '; }';
                }
            }
            return $rules;
        };

        $bps = is_array($theme['breakpoints'] ?? null) ? $theme['breakpoints'] : [];
        $desktopRules = $buildBp(is_array($bps['desktop'] ?? null) ? $bps['desktop'] : null);
        if ($desktopRules !== []) {
            $blocks = [...$blocks, ...$desktopRules];
        }
        $tabletRules = $buildBp(is_array($bps['tablet'] ?? null) ? $bps['tablet'] : null);
        if ($tabletRules !== []) {
            $blocks[] = "@media (min-width: 768px) and (max-width: 1024px) {\n  " . implode("\n  ", $tabletRules) . "\n}";
        }
        $mobileRules = $buildBp(is_array($bps['mobile'] ?? null) ? $bps['mobile'] : null);
        if ($mobileRules !== []) {
            $blocks[] = "@media (max-width: 767px) {\n  " . implode("\n  ", $mobileRules) . "\n}";
        }

        return implode("\n", $blocks);
    }

    /**
     * @param array<string, mixed> $s
     * @return list<string>
     */
    private function responsiveDeclarations(array $s): array
    {
        $decls = [];
        $isSafe = static function ($val): bool {
            if (!is_string($val)) {
                return false;
            }
            $t = trim($val);
            if ($t === '' || strlen($t) > 512) {
                return false;
            }
            return preg_match('/[;{}<>\\\\]|expression\s*\(|javascript:|vbscript:|data:text\/html/i', $t) !== 1;
        };
        $formatSide = static function ($val, string $unit = 'px'): ?string {
            if ($val === null || !is_scalar($val)) {
                return null;
            }
            $t = trim((string) $val);
            if ($t === '') {
                return null;
            }
            if (strtolower($t) === 'auto') {
                return 'auto';
            }
            if (preg_match('/^[0-9.-]+$/', $t) === 1) {
                return $t . $unit;
            }
            return $t;
        };
        $push = static function (string $prop, $val) use (&$decls, $isSafe): void {
            if ($isSafe($val)) {
                $decls[] = $prop . ': ' . trim((string) $val) . ' !important';
            }
        };

        $simpleMap = [
            'display' => 'display',
            'flexDirection' => 'flex-direction',
            'alignItems' => 'align-items',
            'justifyContent' => 'justify-content',
            'flexWrap' => 'flex-wrap',
            'flexBasis' => 'flex-basis',
            'gridAutoFlow' => 'grid-auto-flow',
            'justifyItems' => 'justify-items',
            'width' => 'width',
            'maxWidth' => 'max-width',
            'minWidth' => 'min-width',
            'height' => 'height',
            'minHeight' => 'min-height',
            'overflow' => 'overflow',
            'aspectRatio' => 'aspect-ratio',
            'objectFit' => 'object-fit',
            'objectPosition' => 'object-position',
            'position' => 'position',
            'backgroundColor' => 'background-color',
            'backgroundSize' => 'background-size',
            'backgroundPosition' => 'background-position',
            'backgroundRepeat' => 'background-repeat',
            'borderWidth' => 'border-width',
            'borderStyle' => 'border-style',
            'borderColor' => 'border-color',
            'borderRadius' => 'border-radius',
            'boxShadow' => 'box-shadow',
            'fontFamily' => 'font-family',
            'fontWeight' => 'font-weight',
            'lineHeight' => 'line-height',
            'letterSpacing' => 'letter-spacing',
            'textAlign' => 'text-align',
            'align' => 'text-align',
            'textTransform' => 'text-transform',
            'textDecoration' => 'text-decoration',
            'fontStyle' => 'font-style',
            'opacity' => 'opacity',
        ];
        foreach ($simpleMap as $key => $cssProp) {
            if (isset($s[$key]) && is_string($s[$key]) && $s[$key] !== '') {
                $push($cssProp, $s[$key]);
            }
        }

        if (isset($s['gap']) && is_string($s['gap']) && trim($s['gap']) !== '') {
            $gUnit = isset($s['gapUnit']) && is_string($s['gapUnit']) && $s['gapUnit'] !== '' ? $s['gapUnit'] : 'px';
            $push('gap', $formatSide($s['gap'], $gUnit));
        }
        if (isset($s['rowGap']) && is_scalar($s['rowGap']) && trim((string) $s['rowGap']) !== '') {
            $gUnit = isset($s['gapUnit']) && is_string($s['gapUnit']) && $s['gapUnit'] !== '' ? $s['gapUnit'] : 'px';
            $push('row-gap', $formatSide($s['rowGap'], $gUnit));
        }
        if (isset($s['columnGap']) && is_scalar($s['columnGap']) && trim((string) $s['columnGap']) !== '') {
            $gUnit = isset($s['gapUnit']) && is_string($s['gapUnit']) && $s['gapUnit'] !== '' ? $s['gapUnit'] : 'px';
            $push('column-gap', $formatSide($s['columnGap'], $gUnit));
        }

        if ($isSafe($s['gridTemplateColumns'] ?? null)) {
            $push('grid-template-columns', $s['gridTemplateColumns']);
        } elseif (isset($s['gridColumns']) && is_numeric($s['gridColumns']) && (int) $s['gridColumns'] >= 1) {
            $count = min(12, max(1, (int) $s['gridColumns']));
            $minW = !empty($s['gridMinMax']) && $isSafe($s['gridMinColumnWidth'] ?? null)
                ? trim((string) $s['gridMinColumnWidth'])
                : (!empty($s['gridMinMax']) ? '0px' : '0');
            $push('grid-template-columns', 'repeat(' . $count . ', minmax(' . $minW . ', 1fr))');
        }
        if ($isSafe($s['gridTemplateRows'] ?? null)) {
            $push('grid-template-rows', $s['gridTemplateRows']);
        } elseif (isset($s['gridRows']) && is_numeric($s['gridRows']) && (int) $s['gridRows'] >= 1) {
            $count = min(12, max(1, (int) $s['gridRows']));
            $push('grid-template-rows', 'repeat(' . $count . ', minmax(0, 1fr))');
        }
        $ggUnit = isset($s['gridGapUnit']) && is_string($s['gridGapUnit']) && $s['gridGapUnit'] !== ''
            ? $s['gridGapUnit']
            : (isset($s['gapUnit']) && is_string($s['gapUnit']) && $s['gapUnit'] !== '' ? $s['gapUnit'] : 'px');
        if (isset($s['gridRowGap']) && is_scalar($s['gridRowGap']) && trim((string) $s['gridRowGap']) !== '') {
            $push('row-gap', $formatSide($s['gridRowGap'], $ggUnit));
        }
        if (isset($s['gridColumnGap']) && is_scalar($s['gridColumnGap']) && trim((string) $s['gridColumnGap']) !== '') {
            $push('column-gap', $formatSide($s['gridColumnGap'], $ggUnit));
        }
        if (isset($s['flexGrow']) && $s['flexGrow'] !== '') {
            $push('flex-grow', (string) $s['flexGrow']);
        }
        if (isset($s['flexShrink']) && $s['flexShrink'] !== '') {
            $push('flex-shrink', (string) $s['flexShrink']);
        }
        if (isset($s['zIndex']) && (is_int($s['zIndex']) || is_float($s['zIndex']))) {
            $push('z-index', (string) $s['zIndex']);
        }
        if (isset($s['fontSize']) && is_string($s['fontSize']) && $s['fontSize'] !== '') {
            $push('font-size', $formatSide($s['fontSize'], 'px'));
        }
        if (isset($s['size']) && is_string($s['size']) && $s['size'] !== '') {
            $push('font-size', $formatSide($s['size'], 'px'));
        }
        if (isset($s['color']) && is_string($s['color']) && $s['color'] !== '') {
            $push('color', $s['color']);
            $push('--color-heading', $s['color']);
            $push('--color-text', $s['color']);
            $push('--bs-outline-color', $s['color']);
        }

        foreach (['margin', 'padding'] as $box) {
            if (!isset($s[$box]) || !is_array($s[$box])) {
                continue;
            }
            $unit = isset($s[$box]['unit']) && is_string($s[$box]['unit']) && $s[$box]['unit'] !== '' ? $s[$box]['unit'] : 'px';
            foreach (['top', 'right', 'bottom', 'left'] as $side) {
                if (isset($s[$box][$side]) && $s[$box][$side] !== '') {
                    $push("{$box}-{$side}", $formatSide($s[$box][$side], $unit));
                }
            }
        }

        return $decls;
    }
}
