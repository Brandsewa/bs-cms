import { CmsBuildClient, type EntryItem } from '@bs/client';
import siteConfig from '../site.config.json';

export const CMS_URL = (process.env.BS_CMS_URL || process.env.CMS_URL || 'https://bskickstarter.com').replace(/\/+$/, '');
export const BUILD_TOKEN = process.env.BS_BUILD_TOKEN || process.env.BUILD_TOKEN || '';
export const SITE_URL = (process.env.SITE_URL || 'https://bskickstarter.com').replace(/\/+$/, '');
export const USE_FIXTURES = process.env.BS_USE_FIXTURES === '1' || process.env.BS_USE_FIXTURES === 'true';

export const cmsClient = new CmsBuildClient({
  baseUrl: CMS_URL,
  buildToken: BUILD_TOKEN || undefined,
  cacheDir: '.cache/bs-cms',
});

/**
 * Returns fixture benchmark entries when BS_USE_FIXTURES=1 is explicitly opted in.
 */
export function getBenchmarkFixtures(count = 200): EntryItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `01BENCH${String(i + 1).padStart(6, '0')}`,
    slug: `post-${i + 1}`,
    title: `Benchmark Post Title ${i + 1}`,
    published_at: '2026-10-19T10:00:00Z',
    updated_at: '2026-10-19T10:00:00Z',
    body: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: (i + 1 === 42)
                ? 'This post was updated for the one-post change delta deploy verification benchmark.'
                : `This is the body content for benchmark post ${i + 1}. Rendered with canonical @bs/renderer schema v1.`,
            },
          ],
        },
        {
          type: 'callout',
          attrs: { variant: 'tip', title: 'Static Publishing' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'HTML and Markdown twins share the exact same parsed AST.' }],
            },
          ],
        },
      ],
    },
  }));
}

/**
 * Puck page-builder fixture content: Section + Container + Block + Text,
 * shaped exactly like the `content` field the CMS presents on pages entries.
 */
export function getPuckDemoContent() {
  return {
    root: {},
    content: [
      {
        type: 'Section',
        props: {
          id: 'section-demo',
          settings: {
            tag: 'section',
            backgroundColor: '#f7f5ee',
            padding: { top: '60', right: '20', bottom: '60', left: '20', unit: 'px' },
          },
        },
      },
    ],
    zones: {
      'section-demo:default': [
        {
          type: 'Container',
          props: {
            id: 'container-demo',
            settings: {
              maxWidth: '1200px',
              gap: '24',
              gapUnit: 'px',
            },
          },
        },
      ],
      'container-demo:default': [
        {
          type: 'Block',
          props: {
            id: 'block-demo',
            settings: {
              width: '100%',
            },
          },
        },
      ],
      'block-demo:default': [
        {
          type: 'Text',
          props: {
            id: 'text-heading-demo',
            settings: {
              text: 'Pages, Composed Visually',
              tag: 'h1',
              fontSize: '42px',
              fontWeight: '700',
              color: '#1e3d2b',
              margin: { top: '0', right: '0', bottom: '16', left: '0', unit: 'px' },
            },
          },
        },
        {
          type: 'Text',
          props: {
            id: 'text-body-demo',
            settings: {
              text: 'This page is rendered from Bricks-inspired Section, Container, Block, and Text layout elements.',
              tag: 'p',
              fontSize: '18px',
              color: '#4a5a4e',
            },
          },
        },
      ],
    },
  };
}

/**
 * Fixture entries for the `pages` collection (BS_USE_FIXTURES=1): a home page
 * and a Puck demo page carrying page-builder `content`.
 */
export function getFixturePages(): EntryItem[] {
  return [
    {
      id: '01FIXPAGEHOME00001',
      slug: 'home',
      title: 'Welcome to BS CMS',
      summary: 'Home page composed in the visual page builder and rendered statically.',
      published_at: '2026-10-19T10:00:00Z',
      updated_at: '2026-10-19T10:00:00Z',
      content: {
        root: {},
        content: [
          {
            type: 'Section',
            props: {
              id: 'sec-home-fixture',
              settings: {
                tag: 'section',
                backgroundColor: '#f7f5ee',
              },
            },
          },
        ],
        zones: {
          'sec-home-fixture:default': [
            {
              type: 'Text',
              props: {
                id: 'txt-home-fixture',
                settings: {
                  text: 'Publishing Engineered for Speed',
                  tag: 'h1',
                  fontSize: '36px',
                  fontWeight: '700',
                },
              },
            },
          ],
        },
      },
    },
    {
      id: '01FIXPAGEPUCK00001',
      slug: 'puck-demo',
      title: 'Puck Page Builder Demo',
      summary: 'Every page-builder block rendered from fixture Puck content.',
      published_at: '2026-10-19T10:00:00Z',
      updated_at: '2026-10-19T10:00:00Z',
      content: getPuckDemoContent(),
    },
  ];
}

/**
 * Loads published entries for a collection.
 * In real builds, throws an Error if the API request fails, halting the build.
 * Only returns benchmark fixtures (posts) or page-builder fixture pages if
 * BS_USE_FIXTURES=1 is explicitly set.
 */
export async function loadCollectionEntries(collection: string): Promise<EntryItem[]> {
  if (USE_FIXTURES) {
    if (collection === 'pages') {
      return getFixturePages();
    }
    const postCount = parseInt(process.env.BENCHMARK_POSTS || '200', 10);
    return getBenchmarkFixtures(postCount);
  }

  try {
    const list = await cmsClient.fetchAllEntries(collection);
    return await Promise.all(
      list.map(async (item) => {
        try {
          const res = (await cmsClient.fetchEntry(collection, item.slug)) as any;
          const full = res && res.data ? res.data : res;
          return full || item;
        } catch (fetchErr) {
          throw new Error(`[BS Build] Failed to fetch full entry detail for '${item.slug}': ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}`, { cause: fetchErr });
        }
      })
    );
  } catch (err) {
    throw new Error(`[BS Build] Fatal error fetching collection '${collection}' from CMS (${CMS_URL}): ${err instanceof Error ? err.message : String(err)}`, { cause: err });
  }
}

export interface PostWithDerived extends EntryItem {
  html: string;
  markdown: string;
}

/**
 * Returns a canonical URL with consistent trailing-slash policy matching Astro configuration.
 */
export function getCanonicalUrl(pathname: string): string {
  const cleanPath = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  return cleanPath ? `${SITE_URL}/${cleanPath}/` : `${SITE_URL}/`;
}

/**
 * Escapes attribute content for HTML attributes (e.g. meta description, og:description).
 * Specifically escapes &, <, >, ", and '.
 */
export function escapeAttr(str: unknown): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escapes </script> breakouts within embedded JSON-LD blocks.
 */
export function escapeJsonLd(json: unknown): string {
  const serialized = typeof json === 'string' ? json : JSON.stringify(json);
  return serialized.replace(/<\/script/gi, '<\\/script');
}

export interface BrandingTokens {
  logo_url?: string | null;
  logo_dark_url?: string | null;
  favicon_url?: string | null;
  logo_alt?: string;
  color_primary?: string;
  color_secondary?: string;
  color_accent?: string;
  color_background?: string;
  color_surface?: string;
  color_text?: string;
  color_body_text?: string;
  color_heading?: string;
  site_width?: string;
  font_heading?: string;
  font_body?: string;
  radius?: string;
  [key: string]: unknown;
}

export interface PublicCollectionMeta {
  handle: string;
  label_singular: string;
  label_plural: string;
  description?: string;
  route_pattern?: string | null;
  list_route_pattern?: string | null;
}

export interface SiteMetaWithNav {
  name: string;
  description: string;
  tagline: string;
  navigation: Array<{ label: string; url: string; target?: string | null }>;
  branding?: BrandingTokens | null;
  collections?: PublicCollectionMeta[];
}

let cachedSiteData: SiteMetaWithNav | null = null;

/**
 * Retrieves site name, description, tagline, and navigation from CMS GET /api/v1/public/site,
 * falling back to manifest or local site.config.json.
 */
export async function getSiteMetadata(): Promise<SiteMetaWithNav> {
  if (cachedSiteData) return cachedSiteData;

  try {
    const site = await cmsClient.fetchSite();
    if (site && site.site_name) {
      cachedSiteData = {
        name: site.site_name || siteConfig.name,
        description: site.description || site.tagline || siteConfig.description,
        tagline: site.tagline || '',
        navigation: Array.isArray(site.navigation) && site.navigation.length > 0
          ? site.navigation
          : [
              { label: 'Home', url: '/' },
              { label: 'Blog', url: '/blog/' },
            ],
        collections: Array.isArray(site.collections) ? site.collections : [],
        branding: (() => {
          const raw = (site as unknown as { branding?: BrandingTokens }).branding;
          if (!raw) return null;
          // Branding media URLs are CMS-relative; make them absolute so the
          // statically-built site (served from a different host) can load them.
          const abs = (u?: string | null) => (u && u.startsWith('/') ? CMS_URL + u : u ?? null);
          return {
            ...raw,
            logo_url: abs(raw.logo_url),
            logo_dark_url: abs(raw.logo_dark_url),
            favicon_url: abs(raw.favicon_url),
          };
        })(),
      };
      return cachedSiteData;
    }
  } catch {
    // Non-fatal fallback
  }

  try {
    const manifest = await cmsClient.fetchManifest();
    if (manifest.site) {
      cachedSiteData = {
        name: manifest.site.name || siteConfig.name,
        description: manifest.site.description || siteConfig.description,
        tagline: '',
        navigation: [
          { label: 'Home', url: '/' },
          { label: 'Blog', url: '/blog/' },
        ],
      };
      return cachedSiteData;
    }
  } catch {
    // Non-fatal, fallback to local site.config.json
  }

  cachedSiteData = {
    name: siteConfig.name,
    description: siteConfig.description,
    tagline: '',
    navigation: [
      { label: 'Home', url: '/' },
      { label: 'Blog', url: '/blog/' },
    ],
  };
  return cachedSiteData;
}

/**
 * Discovers public custom collections from CMS metadata (`GET /api/v1/public/site`)
 * so Astro generates archive & detail routes dynamically for any listing/custom type.
 */
export async function getPublicCollections(): Promise<PublicCollectionMeta[]> {
  if (USE_FIXTURES) {
    return [];
  }
  const meta = await getSiteMetadata();
  return Array.isArray(meta.collections) ? meta.collections : [];
}


