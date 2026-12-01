// Generates the "Home - Page Builder Showcase" Puck data used for the page-builder review
// (docs/page-builder/page-builder-review-2026-12-01.md). Uses all 19 widgets.
// Usage: node docs/page-builder/showcase-home.mjs > docs/page-builder/showcase-home.puck.json
const sp = (t, r, b, l) => ({ top: String(t), right: String(r), bottom: String(b), left: String(l), unit: 'px' });
const zones = {};
const z = (id, kids) => {
  zones[`${id}:default`] = kids;
};
const layout = (tag, gap, extra) => ({
  tag,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  flexWrap: 'nowrap',
  width: '100%',
  margin: sp(0, 0, 0, 0),
  padding: sp(0, 0, 0, 0),
  gap,
  gapUnit: 'px',
  ...extra,
});
const section = (id, extra = {}) => ({
  type: 'Section',
  props: { id, settings: layout('section', '24', { padding: sp(72, 20, 72, 20), backgroundColor: '', ...extra }) },
});
const container = (id, extra = {}) => ({
  type: 'Container',
  props: {
    id,
    settings: layout('div', '24', { maxWidth: '1180px', margin: sp(0, 'auto', 0, 'auto'), padding: sp(0, 20, 0, 20), ...extra }),
  },
});
const block = (id, extra = {}) => ({ type: 'Block', props: { id, settings: layout('div', '16', extra) } });
const heading = (id, text, tag = 'h2', extra = {}) => ({
  type: 'Heading',
  props: {
    id,
    settings: {
      text,
      tag,
      margin: sp(0, 0, 12, 0),
      padding: sp(0, 0, 0, 0),
      fontWeight: '700',
      lineHeight: '1.2',
      textAlign: 'left',
      separator: 'none',
      separatorColor: '',
      separatorWidth: '48px',
      ...extra,
    },
  },
});
const text = (id, t, extra = {}) => ({
  type: 'Text',
  props: {
    id,
    settings: { text: t, tag: 'p', margin: sp(0, 0, 12, 0), padding: sp(0, 0, 0, 0), fontWeight: '400', lineHeight: '1.65', textAlign: 'left', ...extra },
  },
});
const icon = (id, name, color = '#2f6b45') => ({
  type: 'Icon',
  props: { id, settings: { icon: name, size: '36px', color, strokeWidth: 2, align: 'left', margin: sp(0, 0, 8, 0) } },
});
const button = (id, t, link, style = 'primary') => ({
  type: 'Button',
  props: {
    id,
    text: t,
    link,
    linkTarget: '_self',
    style,
    size: 'lg',
    align: 'left',
    icon: style === 'primary' ? 'arrow-right' : '',
    iconPosition: 'right',
    backgroundColor: '',
    textColor: '',
    borderRadius: '',
    customClass: '',
  },
});

const content = [
  section('Section-hero', { backgroundColor: '#1e3d2b', padding: sp(96, 20, 96, 20) }),
  { type: 'Spacer', props: { id: 'Spacer-1', height: '32px', customClass: '' } },
  section('Section-features'),
  {
    type: 'Divider',
    props: { id: 'Divider-1', style: 'dashed', color: '#c9b37e', thickness: '2px', width: '60%', align: 'center', spacing: '32px', customClass: '' },
  },
  section('Section-media', { backgroundColor: '#f7f5ee' }),
  section('Section-learn'),
  section('Section-journal', { backgroundColor: '#f7f5ee' }),
  section('Section-contact'),
];

z('Section-hero', [container('Container-hero')]);
z('Container-hero', [
  { type: 'DynamicField', props: { id: 'DynamicField-1', source: 'entry.title', fieldKey: '', tag: 'p', fallback: 'Darjeeling Tea Knowledge Hub' } },
  icon('Icon-hero', 'leaf', '#c9b37e'),
  heading('Heading-hero', 'The Champagne of Teas, straight from the Himalayan foothills', 'h1'),
  text('Text-hero', 'Explore the estates, flushes and brewing rituals that make Darjeeling tea unlike any other, curated by growers and tasters.'),
  block('Block-hero-cta', { flexDirection: 'row', flexWrap: 'wrap', gap: '12' }),
]);
z('Block-hero-cta', [button('Button-1', 'Explore the estates', '/tea-estates/'), button('Button-2', 'Brewing guide', '/brewing-guide/', 'outline')]);

z('Section-features', [container('Container-features')]);
z('Container-features', [
  heading('Heading-features', 'Why Darjeeling is different', 'h2', { separator: 'line', separatorColor: '#c9b37e' }),
  block('Block-features-row', { flexDirection: 'row', flexWrap: 'wrap', gap: '24' }),
]);
z('Block-features-row', [block('Block-f1', { width: '30%' }), block('Block-f2', { width: '30%' }), block('Block-f3', { width: '30%' })]);
[
  ['Block-f1', 'mountain', 'High-altitude gardens', 'Bushes grow at 600 to 2,000 m, where cool mists slow growth and concentrate flavour.'],
  ['Block-f2', 'calendar', 'Four distinct flushes', 'Spring, summer, monsoon and autumn harvests each produce a recognisably different cup.'],
  ['Block-f3', 'award', 'Protected origin', 'Only tea from registered Darjeeling estates can legally carry the Darjeeling name and logo.'],
].forEach(([b, ic, h, t], i) => z(b, [icon(`Icon-f${i + 1}`, ic), heading(`Heading-f${i + 1}`, h, 'h3'), text(`Text-f${i + 1}`, t)]));

z('Section-media', [container('Container-media', { flexDirection: 'row', flexWrap: 'wrap', gap: '32' })]);
z('Container-media', [block('Block-media-img', { width: '48%' }), block('Block-media-video', { width: '48%' })]);
z('Block-media-img', [
  {
    type: 'ImageBlock',
    props: {
      id: 'ImageBlock-1',
      src: '/media/01M8H6N1E3R6J5M8XGPVQNK85C.jpg',
      settings: {
        tag: 'figure',
        alt: 'Tea leaves from a Darjeeling garden',
        captionType: 'custom',
        caption: 'Hand-plucked leaves from a Darjeeling garden',
        loading: 'lazy',
        stretch: false,
        linkType: 'none',
        linkUrl: '',
        linkTarget: '_self',
        aspectRatio: '4/3',
        objectFit: 'cover',
        objectPosition: 'center center',
        width: '',
        maxWidth: '100%',
        height: '',
        margin: sp(0, 0, 16, 0),
        padding: sp(0, 0, 0, 0),
        borderStyle: 'none',
        borderRadius: '12px',
        boxShadow: 'none',
        opacity: '',
        cssFilter: '',
        customClass: '',
      },
    },
  },
]);
z('Block-media-video', [
  heading('Heading-video', 'From garden to cup', 'h3'),
  {
    type: 'Video',
    props: {
      id: 'Video-1',
      sourceType: 'file',
      url: 'https://www.w3schools.com/html/mov_bbb.mp4',
      aspectRatio: '16/9',
      poster: '/media/01M8H6N1E3R6J5M8XGPVQNK85C.jpg',
      controls: 'yes',
      autoplay: 'no',
      muted: 'no',
      loop: 'no',
      customClass: '',
    },
  },
]);

z('Section-learn', [container('Container-learn')]);
z('Container-learn', [
  heading('Heading-learn', 'Understand the flushes', 'h2'),
  {
    type: 'Tabs',
    props: {
      id: 'Tabs-1',
      orientation: 'horizontal',
      defaultTab: 0,
      customClass: '',
      items: [
        { title: 'First Flush', content: 'Picked March to April. Light, floral and brisk with a pale golden liquor.' },
        { title: 'Second Flush', content: 'Picked May to June. Fuller body and the famous muscatel character.' },
        { title: 'Autumnal', content: 'Picked October to November. Mellow, woody and coppery in the cup.' },
      ],
    },
  },
  {
    type: 'RichText',
    props: {
      id: 'RichText-1',
      settings: {
        text: '<p>Not sure where to start? Our <a href="/brewing-guide/">brewing guide</a> covers:</p><ul><li><strong>Water temperature</strong> for each flush</li><li>Steeping times that avoid bitterness</li><li>How to store loose leaf</li></ul>',
        tag: 'div',
        margin: sp(0, 0, 16, 0),
        padding: sp(0, 0, 0, 0),
        fontWeight: '400',
        lineHeight: '1.65',
        textAlign: 'left',
      },
    },
  },
  heading('Heading-faq', 'Frequently asked questions', 'h2'),
  {
    type: 'Accordion',
    props: {
      id: 'Accordion-1',
      firstOpen: 'yes',
      allowMultiple: 'no',
      customClass: '',
      items: [
        { title: 'Does Darjeeling tea contain caffeine?', content: 'Yes, typically a little less than a strong black tea, depending on the flush and brew.' },
        { title: 'Should I add milk?', content: 'First flush is best without milk. Second and autumnal flushes can take a splash.' },
        { title: 'How long does loose leaf keep?', content: 'Up to a year in an airtight, opaque container away from heat and strong smells.' },
      ],
    },
  },
]);

z('Section-journal', [container('Container-journal')]);
z('Container-journal', [
  {
    type: 'CollectionLoop',
    props: {
      id: 'CollectionLoop-1',
      collection: 'posts',
      heading: 'Latest from the journal',
      limit: 3,
      columns: '3',
      sort: '-published_at',
      filterFields: '',
      displayFields: '',
      enableSearch: false,
      emptyText: 'No journal posts yet.',
    },
  },
  {
    type: 'CustomHtml',
    props: {
      id: 'CustomHtml-1',
      label: 'Quote card',
      html: '<blockquote class="tea-quote"><p>A good Darjeeling deserves the attention you would give a fine wine.</p><cite>Estate taster</cite></blockquote>',
      css: '.tea-quote{margin:24px 0;padding:24px 28px;border-left:4px solid #c9b37e;background:#fff;border-radius:8px}.tea-quote p{font-size:1.15rem;font-style:italic;margin:0 0 8px}.tea-quote cite{color:#5b6b5e}',
      js: '',
    },
  },
]);

z('Section-contact', [container('Container-contact')]);
z('Container-contact', [
  { type: 'NavMenu', props: { id: 'NavMenu-1', menuHandle: 'main', orientation: 'horizontal', align: 'center', gap: '24px', textColor: '', customClass: '' } },
  {
    type: 'ContactForm',
    props: {
      id: 'ContactForm-1',
      formHandle: 'contact-us',
      heading: 'Ask a tea expert',
      subheading: 'Questions about an estate or a flush? We reply within one business day.',
    },
  },
]);

const data = { root: { props: { title: 'Home - Page Builder Showcase (Draft)' } }, content, zones };
const used = new Set();
const walk = (arr) => arr.forEach((c) => used.add(c.type));
walk(content);
Object.values(zones).forEach(walk);
console.error(`widgets used: ${used.size} -> ${[...used].sort().join(', ')}`);
process.stdout.write(JSON.stringify(data, null, 2));
