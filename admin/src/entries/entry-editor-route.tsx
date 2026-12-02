import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  PageContainer,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Label,
  Textarea,
  Switch,
  Spinner,
  ForbiddenState,
  NotFoundState,
  ConfirmationModal,
  errorToast,
  successToast,
  problemToast,
  SlugInput,
} from '@bs/ui';
import { ArrowLeft, Save, AlertTriangle, Paintbrush } from 'lucide-react';
import { apiClient } from '../lib/api';
import { useSession } from '../auth/session-context';
import { TiptapArticleEditor } from './tiptap-article-editor';
import { staticPreviewOrigin } from './puck-content';
import { EntryEditorSkeleton } from './entry-skeletons';
import {
  PublishPanel,
  SeoPanel,
  ConflictDialog,
  RevisionsPanel,
  TaxonomyPanel,
  AuthorPanel,
  FeaturedImagePanel,
  CustomFieldsPanel,
  OutlinePanel,
} from './entry-panels';
import type { MediaItem } from '../media/media-picker-modal';
import type { CollectionSchema, EntryItem, CollectionFieldDefinition } from './types';

export interface EntryEditorRouteProps {
  collectionHandle: string;
  entryId?: string; // If undefined, creation mode
}

const KNOWN_FIELD_HANDLES = new Set([
  'title', 'slug', 'body', 'content', 'excerpt', 'seo', 'is_featured', 'featured_image',
  'author_id', 'authors', 'categories', 'tags', 'reading_time',
]);

export function EntryEditorRoute({
  collectionHandle = 'posts',
  entryId,
}: EntryEditorRouteProps) {
  const isNew = !entryId || entryId === 'new';
  const isPage = collectionHandle === 'pages';
  const navigate = useNavigate();
  const { session, hasPermission } = useSession();

  // Permissions
  const isOwner =
    session?.user?.roles?.some((r) => (typeof r === 'string' ? r === 'owner' : r.handle === 'owner')) ?? false;
  const canPublish = isOwner || hasPermission('collection', 'publish');
  const canSave = isOwner || (isNew ? hasPermission('collection', 'create') : hasPermission('collection', 'update'));

  // Schema state
  const [schema, setSchema] = useState<CollectionSchema | null>(null);
  const [loadingSchema, setLoadingSchema] = useState(true);
  const [schemaStatusCode, setSchemaStatusCode] = useState<number | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<'draft' | 'published' | 'in_review' | 'scheduled' | 'archived'>('draft');
  const [bodyContent, setBodyContent] = useState<unknown>(null);
  const [customizeConfirmOpen, setCustomizeConfirmOpen] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredImage, setFeaturedImage] = useState<MediaItem | null>(null);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [version, setVersion] = useState<number>(1);
  // Schema-driven state: term selections per taxonomy field, and values for custom fields
  const [taxonomySelection, setTaxonomySelection] = useState<Record<string, string[]>>({});
  const [customValues, setCustomValues] = useState<Record<string, unknown>>({});

  // Dirty state tracking for unsaved-changes guard
  const initialSnapshotRef = useRef<string>('');
  const [isDirty, setIsDirty] = useState(false);
  const loadedEntryRef = useRef<{ item: EntryItem; itemData: Record<string, unknown> } | null>(null);

  // Loading & Saving status
  const [loadingEntry, setLoadingEntry] = useState(!isNew);
  const [entryStatusCode, setEntryStatusCode] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Optimistic concurrency conflict dialog
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictDetails, setConflictDetails] = useState('');

  // Helper: Strip trailing empty paragraphs from document AST before saving
  const cleanDocument = (doc: unknown): unknown => {
    if (!doc || typeof doc !== 'object') return doc;
    const docObj = doc as { type?: string; content?: Array<{ type?: string; content?: unknown[]; text?: string }> };
    if (docObj.type !== 'doc' || !Array.isArray(docObj.content)) return doc;

    const content = [...docObj.content];
    while (content.length > 0) {
      const last = content[content.length - 1];
      if (
        last &&
        last.type === 'paragraph' &&
        (!last.content ||
          last.content.length === 0 ||
          last.content.every((c: unknown) => { const node = c as { text?: string }; return !node.text || !node.text.trim(); }))
      ) {
        content.pop();
      } else {
        break;
      }
    }
    return { ...docObj, content };
  };

  // 1. Fetch collection schema
  useEffect(() => {
    let mounted = true;
    async function loadSchema() {
      try {
        setLoadingSchema(true);
        const res = await apiClient.request<CollectionSchema>('GET', `/collections/${collectionHandle}`);
        if (!mounted) return;

        if (res.ok && res.data) {
          setSchema(res.data);
          setSchemaStatusCode(200);
        } else {
          setSchemaStatusCode(res.status || 500);
          if (res.status === 403) {
            setErrorMessage('You do not have permission to access this collection.');
          } else if (res.status === 404) {
            setErrorMessage(`Collection '${collectionHandle}' does not exist.`);
          }
        }
      } catch (err: unknown) {
        if (!mounted) return;
        setSchemaStatusCode((err as { status?: number })?.status || 500);
      } finally {
        if (mounted) setLoadingSchema(false);
      }
    }

    loadSchema();
    return () => {
      mounted = false;
    };
  }, [collectionHandle]);

  // 2. Fetch existing entry if editing
  const loadEntry = useCallback(async () => {
    if (isNew) return;
    try {
      setLoadingEntry(true);
      const res = await apiClient.request<EntryItem>('GET', `/collections/${collectionHandle}/entries/${entryId}`);
      if (res.ok && res.data) {
        const item = res.data;
        const itemData = (item.data || {}) as Record<string, unknown>;
        setTitle(item.title || '');
        setSlug(item.slug || '');
        setStatus((item.status as 'draft' | 'published' | 'in_review' | 'scheduled' | 'archived') || 'draft');
        setBodyContent(item.body || itemData.body || null);

        const itemDataSeo = itemData.seo as { title?: string; description?: string } | undefined;
        setExcerpt(String(item.excerpt || itemData.excerpt || ''));
        setMetaTitle(String(item.seo?.title || itemDataSeo?.title || ''));
        setMetaDescription(String(item.seo?.description || itemDataSeo?.description || ''));
        setIsFeatured(Boolean(item.is_featured));
        setPublishedAt(item.published_at || null);
        setScheduledAt(item.scheduled_at || null);
        setVersion(typeof item.version === 'number' ? item.version : 1);
        const resolvedAuthorId = item.author_id || (typeof itemData.author_id === 'string' ? itemData.author_id : null); if (resolvedAuthorId) setAuthorId(resolvedAuthorId);
        { const cats = (item as Record<string, unknown>).categories ?? item.category_ids; if (Array.isArray(cats)) setCategoryIds(cats as string[]); }
        if (item.featured_image) setFeaturedImage(item.featured_image as unknown as MediaItem);

        // Keep the raw payload around so schema-driven fields can be populated
        // once the collection schema (fetched in parallel) is available.
        loadedEntryRef.current = { item, itemData };

        const snapshot = JSON.stringify({
          title: item.title || '',
          slug: item.slug || '',
          status: item.status || 'draft',
          body: item.body || itemData.body || null,
          excerpt: String(item.excerpt || itemData.excerpt || ''),
          metaTitle: String(item.seo?.title || itemDataSeo?.title || ''),
          metaDescription: String(item.seo?.description || itemDataSeo?.description || ''),
          isFeatured: Boolean(item.is_featured),
          categoryIds: (((item as Record<string, unknown>).categories ?? item.category_ids) as string[] | undefined) || [],
          authorId: item.author_id || null,
        });
        initialSnapshotRef.current = snapshot;
        setIsDirty(false);
        setEntryStatusCode(200);
      } else {
        setEntryStatusCode(res.status || 500);
      }
    } catch (err: unknown) {
      setEntryStatusCode((err as { status?: number })?.status || 500);
    } finally {
      setLoadingEntry(false);
    }
  }, [collectionHandle, entryId, isNew]);

  useEffect(() => {
    loadEntry();
  }, [loadEntry]);

  // Track dirty state
  useEffect(() => {
    const current = JSON.stringify({
      title,
      slug,
      status,
      body: bodyContent,
      excerpt,
      metaTitle,
      metaDescription,
      isFeatured,
      categoryIds,
      authorId,
    });
    if (initialSnapshotRef.current) {
      setIsDirty(current !== initialSnapshotRef.current);
    } else if (title || slug || excerpt || bodyContent) {
      setIsDirty(true);
    }
  }, [title, slug, status, bodyContent, excerpt, metaTitle, metaDescription, isFeatured, categoryIds, authorId]);

  // Unsaved changes beforeunload guard
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Save handler with If-Match concurrency headers
  const hasField = useCallback(
    (fieldHandle: string) => {
      if (!schema?.fields) return true; // optimistic default while loading schema
      return Boolean((schema.fields as Record<string, unknown>)[fieldHandle]);
    },
    [schema]
  );

  // Schema-driven field classification: taxonomy fields get term pickers, the rest
  // fall back to the generic custom-fields panel.
  const fieldDefs = (schema?.fields || {}) as Record<string, CollectionFieldDefinition>;
  const taxonomyFieldEntries = Object.entries(fieldDefs).filter(([, f]) => f.type === 'taxonomy');
  const customFieldEntries = Object.entries(fieldDefs).filter(
    ([h, f]) => f.type !== 'taxonomy' && !KNOWN_FIELD_HANDLES.has(h),
  );

  // Populate taxonomy selections and custom field values from the loaded entry
  // once the schema (needed for classification) is available.
  useEffect(() => {
    const loaded = loadedEntryRef.current;
    if (!schema?.fields || !loaded) return;
    const defs = schema.fields as Record<string, CollectionFieldDefinition>;
    const merged = { ...loaded.itemData, ...(loaded.item as Record<string, unknown>) };
    const tax: Record<string, string[]> = {};
    const custom: Record<string, unknown> = {};
    for (const [handle, def] of Object.entries(defs)) {
      const val = merged[handle];
      if (def.type === 'taxonomy') {
        if (Array.isArray(val)) tax[handle] = val as string[];
      } else if (!KNOWN_FIELD_HANDLES.has(handle)) {
        if (val !== undefined) custom[handle] = val;
      }
    }
    setTaxonomySelection(tax);
    setCustomValues(custom);
    loadedEntryRef.current = null;
    // These values came from the saved entry, not user edits — reset the
    // dirty flag so the editor doesn't open flagged as unsaved.
    setIsDirty(false);
  }, [schema]);

  const handleSave = useCallback(
    async (overrideStatus?: 'draft' | 'published' | 'in_review', forceVersion?: number) => {
      if (!canSave) {
        errorToast('You do not have permission to save this entry.');
        return;
      }

      if (!title.trim()) {
        errorToast('Entry title is required.');
        return;
      }

      setSaving(true);
      setErrorMessage(null);

      const targetStatus = overrideStatus || status;
      const cleanedBody = cleanDocument(bodyContent);

      const payload: Record<string, unknown> = {
        title: title.trim(),
        slug: slug.trim(),
        status: targetStatus,
        author_id: authorId,
        seo: {
          title: metaTitle.trim() || undefined,
          description: metaDescription.trim() || undefined,
        },
      };
      if (hasField('body')) payload.body = cleanedBody;
      // `content` is intentionally NOT sent here: the full-screen designer
      // route owns that field, and this form's copy is read-only.
      if (hasField('excerpt')) payload.excerpt = excerpt.trim();
      if (hasField('is_featured')) payload.is_featured = isFeatured;
      if (hasField('categories')) payload.categories = categoryIds;
      if (hasField('featured_image')) payload.featured_image = featuredImage?.id || null;
      // Schema-driven taxonomy fields (e.g. amenities on a custom collection)
      for (const [handle] of taxonomyFieldEntries) {
        payload[handle] = taxonomySelection[handle] || [];
      }
      // Collection-specific custom fields (e.g. star_rating, city)
      for (const [handle] of customFieldEntries) {
        if (customValues[handle] !== undefined) payload[handle] = customValues[handle];
      }

      if (publishedAt) payload.published_at = publishedAt;
      if (scheduledAt) payload.scheduled_at = scheduledAt;

      try {
        if (isNew) {
          // Create (POST)
          const res = await apiClient.request<EntryItem>('POST', `/collections/${collectionHandle}/entries`, {
            body: payload,
          });

          if (res.ok && res.data) {
            successToast('Entry created successfully.');
            setIsDirty(false);
            // Navigate with router to edit route
            navigate({
              to: '/entries/$collection/$id',
              params: { collection: collectionHandle, id: res.data.id },
            });
            return res.data;
          } else {
            const resObj = res as { problem?: unknown; error?: { message?: string } };
            const errObj = resObj.problem || resObj.error;
            problemToast(errObj || 'Failed to create entry.', { fallbackMessage: 'Failed to create entry.' });
            const errAny = errObj as { detail?: string; message?: string } | undefined;
            const msg = errAny?.detail || errAny?.message || 'Failed to create entry.';
            setErrorMessage(msg);
            return null;
          }
        } else {
          // Update (PATCH) with If-Match concurrency header
          const headers: Record<string, string> = {};
          const versionToMatch = forceVersion !== undefined ? forceVersion : version;
          if (versionToMatch) {
            headers['If-Match'] = `"${versionToMatch}"`;
          }

          const res = await apiClient.request<EntryItem>(
            'PATCH',
            `/collections/${collectionHandle}/entries/${entryId}`,
            {
              body: payload,
              headers,
            }
          );

          if (res.ok && res.data) {
            successToast('Entry saved successfully.');
            setVersion(typeof res.data.version === 'number' ? res.data.version : version + 1);
            setStatus(targetStatus);
            const snapshot = JSON.stringify({
              title: title.trim(),
              slug: slug.trim(),
              status: targetStatus,
              body: cleanedBody,
              excerpt: excerpt.trim(),
              metaTitle: metaTitle.trim(),
              metaDescription: metaDescription.trim(),
              isFeatured,
              categoryIds,
              authorId,
            });
            initialSnapshotRef.current = snapshot;
            setIsDirty(false);
            return res.data;
          } else if (res.status === 409) {
            // Optimistic concurrency collision
            const conflictMsg = !res.ok ? (res as { error?: { message?: string } }).error?.message : undefined;
            setConflictDetails(
              conflictMsg ||
                'Another user or session saved a newer revision of this entry. Please review conflicts.'
            );
            setConflictModalOpen(true);
            return null;
          } else {
            const resObj2 = res as { problem?: unknown; error?: { message?: string } };
            const errObj = resObj2.problem || resObj2.error;
            problemToast(errObj || 'Failed to update entry.', { fallbackMessage: 'Failed to update entry.' });
            const errAny2 = errObj as { detail?: string; message?: string } | undefined;
            const msg = errAny2?.detail || errAny2?.message || 'Failed to update entry.';
            setErrorMessage(msg);
            return null;
          }
        }
      } catch (err: unknown) {
        const e = err as { status?: number; detail?: string; message?: string };
        if (e?.status === 409) {
          setConflictDetails('A concurrency conflict occurred. The entry was modified elsewhere.');
          setConflictModalOpen(true);
        } else {
          problemToast(err || 'Error occurred while saving entry.', { fallbackMessage: 'Error occurred while saving entry.' });
          setErrorMessage(e?.detail || e?.message || 'Error occurred while saving entry.');
        }
        return null;
      } finally {
        setSaving(false);
      }
    },
    [
      canSave,
      title,
      status,
      bodyContent,
      slug,
      excerpt,
      isFeatured,
      authorId,
      categoryIds,
      featuredImage,
      metaTitle,
      metaDescription,
      publishedAt,
      scheduledAt,
      isNew,
      collectionHandle,
      entryId,
      version,
      navigate,
      hasField,
      taxonomyFieldEntries,
      customFieldEntries,
      taxonomySelection,
      customValues,
    ]
  );

  // Restore revision handler
  const handleRestoreVersion = async (versionId: string) => {
    try {
      const res = await apiClient.request<EntryItem>(
        'POST',
        `/collections/${collectionHandle}/entries/${entryId}/versions/${versionId}/restore`
      );
      if (res.ok) {
        successToast('Restored past version snapshot.');
        loadEntry();
      } else {
        errorToast('Failed to restore selected version.');
      }
    } catch {
      errorToast('Failed to restore selected version.');
    }
  };

  // Public URL of this entry on the live site (PHP renderer serves pages at
  // /{slug}/, posts at /blog/{slug}/, custom collections at /{handle}/{slug}/).
  const siteUrlForEntry = () => {
    const origin = staticPreviewOrigin();
    const s = slug || '';
    const path =
      collectionHandle === 'pages' ? `/${s}` : collectionHandle === 'posts' ? `/blog/${s}` : `/${collectionHandle}/${s}`;
    return `${origin}${path}`;
  };

  const handleViewOnSite = () => {
    window.open(siteUrlForEntry(), '_blank');
  };

  // Preview token creation & launch.
  // The window is opened synchronously in the click handler — after the
  // awaited token request the browser's popup blocker eats a fresh
  // window.open, so we navigate the pre-opened tab instead. The API returns
  // a relative preview_url for the server-side draft-preview page.
  const handlePreview = async () => {
    let currentId = entryId;

    if (isNew || !currentId) {
      if (!title.trim()) {
        problemToast('Please enter an entry title before previewing.');
        return;
      }
      const saved = await handleSave('draft');
      if (!saved?.id) {
        return;
      }
      currentId = saved.id;
    } else if (isDirty && status === 'draft') {
      const saved = await handleSave('draft');
      if (!saved) {
        return;
      }
    }

    const win = window.open('about:blank', '_blank');
    const origin = staticPreviewOrigin();
    const openUrl = (url: string) => {
      if (win) win.location.href = url;
      else window.open(url, '_blank');
    };
    const fallbackUrl = siteUrlForEntry();

    try {
      const res = await apiClient.request<{ token?: string; preview_url?: string }>('POST', '/preview/token', {
        body: {
          collection: collectionHandle,
          id: currentId,
        },
      });

      const previewPath =
        (res.ok && res.data?.preview_url) ||
        (res.ok && res.data?.token
          ? `/preview/?collection=${encodeURIComponent(collectionHandle)}&id=${encodeURIComponent(currentId)}&token=${encodeURIComponent(res.data.token)}`
          : null);
      if (previewPath) {
        openUrl(origin + previewPath);
      } else if (fallbackUrl) {
        openUrl(fallbackUrl);
      } else if (win) {
        win.close();
      }
    } catch {
      if (fallbackUrl) {
        openUrl(fallbackUrl);
      } else if (win) {
        win.close();
      }
    }
  };

  // Hotkey listener: Ctrl+S and custom bs:save-draft event
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    const handleSaveDraftEvent = () => {
      handleSave();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('bs:save-draft', handleSaveDraftEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('bs:save-draft', handleSaveDraftEvent);
    };
  }, [handleSave]);

  // Structural skeleton loader matching the exact 12-col form and fields
  if (loadingSchema || loadingEntry) {
    return <EntryEditorSkeleton collectionHandle={collectionHandle} isNew={isNew} />;
  }

  const collectionLabel = schema?.label_singular || (collectionHandle === 'pages' ? 'Page' : 'Post');

  // 403 Forbidden State
  if (schemaStatusCode === 403 || entryStatusCode === 403) {
    return (
      <div className="flex min-h-[400px] items-center justify-center p-6">
        <ForbiddenState
          onBack={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              window.location.href = '/admin';
            }
          }}
          onHome={() => {
            window.location.href = '/admin';
          }}
        />
      </div>
    );
  }

  // 404 Not Found State (Unknown collection or entry not found)
  if (
    (!loadingSchema && (!schema || schemaStatusCode === 404)) ||
    (!loadingEntry && !isNew && entryStatusCode === 404)
  ) {
    return (
      <div className="flex min-h-[400px] items-center justify-center p-6">
        <NotFoundState
          onBack={() => {
            if (window.history.length > 1) {
              window.history.back();
            } else {
              window.location.href = '/admin';
            }
          }}
          onHome={() => {
            window.location.href = '/admin';
          }}
        />
      </div>
    );
  }

  return (
    <PageContainer width="full" className="space-y-6" data-testid="entry-editor-page">
      {/* Top Breadcrumb & Navigation Bar */}
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate({ to: '/entries/$collection', params: { collection: collectionHandle } })}
            className="h-8 w-8 p-0"
            aria-label="Back to entries"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="sr-only">{isNew ? `Create ${collectionLabel}` : `Edit ${collectionLabel}`}</h1>
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                {collectionLabel}
              </span>
              <span className="text-xs text-muted-foreground">/</span>
              <span className="text-sm font-semibold text-foreground">
                {isNew ? `New ${collectionLabel}` : title || 'Untitled Entry'}
              </span>
              {isDirty && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  Unsaved changes
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Global Save Button in Header */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => handleSave()}
            disabled={saving || !canSave}
            className="text-xs"
          >
            {saving ? (
              <Spinner className="h-3.5 w-3.5 mr-1" />
            ) : (
              <Save className="h-3.5 w-3.5 mr-1" />
            )}
            Save
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-xs text-destructive border border-destructive/20">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Form Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left / Center Column: Title & Body Editor */}
        <div className="space-y-6 lg:col-span-8">
          <Card className="border-border bg-card">
            <CardContent className="p-6 space-y-4">
              {/* Main Title Field */}
              <div className="space-y-1.5">
                <Label htmlFor="entry-title-input" className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter">
                  {collectionLabel} Title
                </Label>
                <Input
                  id="entry-title-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`Enter ${collectionLabel.toLowerCase()} title...`}
                  className="text-lg font-semibold h-11"
                  autoFocus={isNew}
                />
              </div>

              {/* Pages: editable page URL + builder hand-off (no preview) */}
              {(collectionHandle === 'pages' || collectionHandle === 'templates') ? (
                <div className="space-y-1.5 pt-2">
                  <Label htmlFor="page-url-input" className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter">
                    Page URL
                  </Label>
                  <div className="flex items-center gap-2">
                    {/* Pages are served from the site root (/about), not /pages/about. */}
                    <span className="text-13 text-muted-foreground font-mono shrink-0">{collectionHandle === 'pages' ? '/' : `/${collectionHandle}/`}</span>
                    <SlugInput
                      value={slug}
                      onChange={setSlug}
                      source={title}
                      className="flex-1 text-13 font-mono"
                      aria-label="Page URL"
                    />
                  </div>
                  <p className="text-11 text-muted-foreground">
                    Edit the page content in the full-screen visual builder.
                  </p>
                  <div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canSave || isNew}
                      data-testid="puck-customize-button"
                      onClick={() => {
                        if (isDirty) {
                          // Form edits would be lost by navigating away — confirm first.
                          setCustomizeConfirmOpen(true);
                          return;
                        }
                        navigate({
                          to: '/design/$collection/$id',
                          params: { collection: collectionHandle, id: entryId! },
                        });
                      }}
                    >
                      <Paintbrush className="mr-1.5 h-3.5 w-3.5" />
                      Customize page
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 pt-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter">
                    Content Body
                  </Label>
                  <TiptapArticleEditor
                    value={bodyContent}
                    onChange={(newJson) => setBodyContent(newJson)}
                    placeholder="Start writing story or type / for directives..."
                    disabled={!canSave}
                  />
                </div>
              )}

              {/* Excerpt */}
              {hasField('excerpt') && (
                <div className="space-y-1.5 pt-2">
                  <Label htmlFor="entry-excerpt-input" className="text-xs font-medium text-foreground-light">
                    Excerpt / Summary
                  </Label>
                  <Textarea
                    id="entry-excerpt-input"
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Short excerpt for archives and listing cards..."
                    rows={3}
                    className="text-xs resize-none"
                  />
                </div>
              )}

              {/* Featured toggle */}
              {hasField('is_featured') && (
                <div className="flex items-center justify-between rounded-md border border-border bg-surface-100 p-3">
                  <div className="space-y-0.5">
                    <Label htmlFor="entry-featured-switch" className="text-xs font-medium text-foreground">
                      Featured Item
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Pin this article to heroes and top featured sections.
                    </p>
                  </div>
                  <Switch
                    id="entry-featured-switch"
                    checked={isFeatured}
                    onCheckedChange={setIsFeatured}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pages: SEO card in the main column — slug is edited above, the
             builder owns the content, so only meta + SERP live here. */}
          {isPage && (
            <Card className="border-border bg-card">
              <CardHeader className="p-4 pb-2 border-b border-border">
                <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
                  SEO
                </span>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="seo-meta-title" className="text-xs font-medium text-foreground-light">Meta Title</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">{metaTitle.length}/60</span>
                  </div>
                  <Input
                    id="seo-meta-title"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    placeholder={title}
                    className="text-xs"
                    maxLength={60}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="seo-meta-desc" className="text-xs font-medium text-foreground-light">Meta Description</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">{metaDescription.length}/160</span>
                  </div>
                  <Textarea
                    id="seo-meta-desc"
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder="Search snippet description..."
                    className="text-xs resize-none"
                    rows={3}
                    maxLength={160}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-foreground-light">SERP Snippet Preview</Label>
                  <div className="rounded-md border border-border p-3 space-y-1">
                    <p className="text-12 text-success-text truncate">{siteUrlForEntry() || '…'}</p>
                    <p className="text-13 font-medium text-primary">{metaTitle || title}</p>
                    <p className="text-12 text-muted-foreground">{metaDescription || 'No description preview available.'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Publishing, Slug, Taxonomies, Revisions, Author, Featured Image */}
        <div className="space-y-6 lg:col-span-4">
          <PublishPanel
            status={status}
            onStatusChange={setStatus}
            version={version}
            publishedAt={publishedAt}
            scheduledAt={scheduledAt}
            onPublishedAtChange={setPublishedAt}
            onScheduledAtChange={setScheduledAt}
            onSave={handleSave}
            saving={saving}
            canPublish={canPublish}
            onPreview={handlePreview}
            onViewOnSite={handleViewOnSite}
            onSubmitForReview={() => successToast('Submitted entry for review.')}
          />

          {hasField('featured_image') && (
            <FeaturedImagePanel
              featuredImage={featuredImage}
              onSelect={setFeaturedImage}
            />
          )}

          {hasField('author_id') || hasField('authors') ? (
            <AuthorPanel
              authorId={authorId}
              onAuthorChange={setAuthorId}
            />
          ) : null}

          {taxonomyFieldEntries.map(([handle, def]) => (
            <TaxonomyPanel
              key={handle}
              taxonomyHandle={(def.config?.taxonomy as string) || handle}
              taxonomyTitle={def.label || handle}
              selectedTermIds={taxonomySelection[handle] || []}
              onChange={(ids) => setTaxonomySelection((prev) => ({ ...prev, [handle]: ids }))}
            />
          ))}

          <CustomFieldsPanel
            fields={customFieldEntries.map(([handle, def]) => ({
              handle,
              label: def.label || handle,
              type: def.type,
              required: def.required,
              config: def.config ?? null,
              placeholder: def.placeholder ?? null,
              helpText: def.help_text ?? null,
            }))}
            values={customValues}
            onChange={(handle, value) => setCustomValues((prev) => ({ ...prev, [handle]: value }))}
          />

          <RevisionsPanel
            collectionHandle={collectionHandle}
            entryId={entryId}
            currentVersion={version}
            onRestoreVersion={handleRestoreVersion}
          />

          {!isPage && <OutlinePanel content={bodyContent} />}

          {!isPage && (
            <SeoPanel
              slug={slug}
              onSlugChange={setSlug}
              title={title}
              metaTitle={metaTitle}
              onMetaTitleChange={setMetaTitle}
              metaDescription={metaDescription}
              onMetaDescriptionChange={setMetaDescription}
              urlPrefix={`${staticPreviewOrigin()}/${collectionHandle === 'pages' ? '' : `${collectionHandle === 'posts' ? 'blog' : collectionHandle}/`}`}
            />
          )}
        </div>
      </div>

      {/* 409 Conflict Dialog */}
      <ConflictDialog
        open={conflictModalOpen}
        message={conflictDetails}
        onClose={() => setConflictModalOpen(false)}
        onReload={() => {
          setConflictModalOpen(false);
          loadEntry();
        }}
        onOverwrite={() => {
          setConflictModalOpen(false);
          // Force overwrite without version requirement
          handleSave(undefined, undefined);
        }}
      />

      {/* Customize guard: navigating to the builder discards unsaved form edits */}
      <ConfirmationModal
        open={customizeConfirmOpen}
        onOpenChange={setCustomizeConfirmOpen}
        title="Discard unsaved changes?"
        body="This page has unsaved form changes (title, status, SEO, etc.). Opening the visual builder will discard them — save your changes first if you want to keep them."
        confirmLabel="Discard & open builder"
        destructive
        onConfirm={() => {
          setCustomizeConfirmOpen(false);
          navigate({
            to: '/design/$collection/$id',
            params: { collection: collectionHandle, id: entryId! },
          });
        }}
      />
    </PageContainer>
  );
}
