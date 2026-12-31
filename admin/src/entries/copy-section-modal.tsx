import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  problemToast,
  successToast,
} from '@bs/ui';
import { Copy, FilePlus2, Files, Loader2, Search } from 'lucide-react';
import {
  appendSectionToPuckData,
  cloneSectionSubtree,
  extractPageTheme,
  sanitizePuckData,
  type PuckData,
} from '@bs/page-builder';
import { apiClient } from '../lib/api';
import { extractEntryContent, toContentPayload } from './puck-content';

interface PageListItem {
  id: string;
  title: string;
  slug: string;
  status?: string;
}

export interface CopySectionModalProps {
  open: boolean;
  onClose: () => void;
  sectionId: string | null;
  sourceData: PuckData;
  currentEntryId?: string;
  onDuplicateHere: (sectionId: string) => void;
}

function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Copy Section modal: duplicate a section on the current page, copy it to
 * another existing page, or create a brand-new draft page containing the
 * cloned section (including nested blocks, widgets, styles, layout, and settings).
 */
export function CopySectionModal({
  open,
  onClose,
  sectionId,
  sourceData,
  currentEntryId,
  onDuplicateHere,
}: CopySectionModalProps) {
  const [mode, setMode] = useState<'duplicate' | 'existing' | 'new'>('duplicate');
  const [pages, setPages] = useState<PageListItem[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedPageId, setSelectedPageId] = useState<string>('');
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadPages = useCallback(async () => {
    setLoadingPages(true);
    try {
      const res = await apiClient.request<{ items?: PageListItem[]; data?: PageListItem[] } | PageListItem[]>(
        'GET',
        '/collections/pages/entries?limit=100',
      );
      if (res.ok && res.data) {
        const rawList = Array.isArray(res.data)
          ? res.data
          : (res.data.items ?? res.data.data ?? []);
        const filtered = rawList
          .filter((item) => item && typeof item.id === 'string')
          .map((item) => ({
            id: item.id,
            title: String(item.title || item.slug || 'Untitled page'),
            slug: String(item.slug || ''),
            status: item.status ? String(item.status) : undefined,
          }));
        setPages(filtered);
      }
    } catch {
      setPages([]);
    } finally {
      setLoadingPages(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setMode('duplicate');
      setSearch('');
      setSelectedPageId('');
      setNewPageTitle('');
      setNewPageSlug('');
      setSlugTouched(false);
      setSubmitting(false);
      void loadPages();
    }
  }, [open, loadPages]);

  const filteredPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages.filter((p) => {
      if (currentEntryId && p.id === currentEntryId) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
    });
  }, [pages, search, currentEntryId]);

  const handleConfirm = async () => {
    if (!sectionId || submitting) return;

    if (mode === 'duplicate') {
      onDuplicateHere(sectionId);
      successToast('Section duplicated on this page.');
      onClose();
      return;
    }

    if (mode === 'existing') {
      if (!selectedPageId) return;
      setSubmitting(true);
      try {
        const getRes = await apiClient.request<Record<string, unknown>>(
          'GET',
          `/collections/pages/entries/${selectedPageId}`,
        );
        if (!getRes.ok || !getRes.data) {
          problemToast('Could not load target page.', { fallbackMessage: 'Could not load target page.' });
          return;
        }
        const item = getRes.data;
        const itemData = (item.data || {}) as Record<string, unknown>;
        const targetRaw = extractEntryContent(item, itemData);
        const targetPuck = sanitizePuckData(targetRaw);
        const cloned = cloneSectionSubtree(sourceData, sectionId, targetPuck);
        if (!cloned) {
          problemToast('Could not locate section data to copy.', { fallbackMessage: 'Copy failed.' });
          return;
        }
        const nextTargetData = appendSectionToPuckData(targetPuck, cloned);
        const version = typeof item.version === 'number' ? item.version : 1;
        const patchRes = await apiClient.request<Record<string, unknown>>(
          'PATCH',
          `/collections/pages/entries/${selectedPageId}`,
          {
            body: { content: toContentPayload(nextTargetData) },
            headers: { 'If-Match': `"${version}"` },
          },
        );
        if (patchRes.ok) {
          const targetTitle = String(item.title || 'selected page');
          successToast(`Section copied to "${targetTitle}".`);
          onClose();
        } else {
          problemToast(
            (patchRes as { problem?: unknown }).problem || 'Failed to save copied section.',
            { fallbackMessage: 'Failed to save copied section.' },
          );
        }
      } catch (err) {
        problemToast(err || 'Failed to copy section to page.', { fallbackMessage: 'Copy failed.' });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // mode === 'new'
    const title = newPageTitle.trim();
    const slug = (newPageSlug.trim() || slugify(title));
    if (!title || !slug) return;

    setSubmitting(true);
    try {
      const cloned = cloneSectionSubtree(sourceData, sectionId);
      if (!cloned) {
        problemToast('Could not locate section data to copy.', { fallbackMessage: 'Copy failed.' });
        return;
      }
      const sourceTheme = extractPageTheme(sourceData);
      const baseNewPage: PuckData = {
        root: {
          props: {
            title,
            ...(sourceTheme ? { theme: sourceTheme } : {}),
          },
        },
        content: [],
        zones: {},
      };
      const newPageData = appendSectionToPuckData(baseNewPage, cloned);

      const createRes = await apiClient.request<Record<string, unknown>>(
        'POST',
        '/collections/pages/entries',
        {
          body: {
            title,
            slug,
            status: 'draft',
            content: toContentPayload(newPageData),
          },
        },
      );
      if (createRes.ok) {
        successToast(`Created draft page "${title}" with copied section.`);
        onClose();
      } else {
        problemToast(
          (createRes as { problem?: unknown }).problem || 'Failed to create new page.',
          { fallbackMessage: 'Failed to create new page.' },
        );
      }
    } catch (err) {
      problemToast(err || 'Failed to create new page.', { fallbackMessage: 'Copy failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const canConfirm =
    mode === 'duplicate' ||
    (mode === 'existing' && Boolean(selectedPageId)) ||
    (mode === 'new' && Boolean(newPageTitle.trim()) && Boolean((newPageSlug.trim() || slugify(newPageTitle))));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg bg-background text-foreground" data-testid="copy-section-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
            <Copy className="h-4 w-4 text-primary" />
            Copy Section
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Destination Mode Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-md border border-border bg-surface-50 p-1" role="tablist">
            {(
              [
                { id: 'duplicate', label: 'Duplicate Here', Icon: Copy },
                { id: 'existing', label: 'Existing Page', Icon: Files },
                { id: 'new', label: 'New Page', Icon: FilePlus2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(id)}
                  className={`flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-surface-200 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {mode === 'duplicate' && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Duplicates this section directly below the original, including all nested containers,
              blocks, widgets, styling, layout, and responsive settings with fresh unique IDs.
            </p>
          )}

          {mode === 'existing' && (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pages..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <div className="max-h-56 overflow-y-auto rounded-md border border-border">
                {loadingPages ? (
                  <div className="flex items-center justify-center gap-2 p-6 text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading pages...
                  </div>
                ) : filteredPages.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    No other pages found.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredPages.map((p) => {
                      const selected = selectedPageId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedPageId(p.id)}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                            selected
                              ? 'bg-primary/10 font-medium text-primary'
                              : 'hover:bg-surface-100'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{p.title}</div>
                            <div className="truncate text-[11px] text-muted-foreground">/{p.slug}</div>
                          </div>
                          {p.status ? (
                            <span className="shrink-0 rounded bg-surface-200 px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                              {p.status}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                The cloned section will be appended to the end of the selected page.
              </p>
            </div>
          )}

          {mode === 'new' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="copy-section-new-title" className="text-xs">
                  New Page Title
                </Label>
                <Input
                  id="copy-section-new-title"
                  value={newPageTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setNewPageTitle(nextTitle);
                    if (!slugTouched) setNewPageSlug(slugify(nextTitle));
                  }}
                  placeholder="e.g. Landing Copy"
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="copy-section-new-slug" className="text-xs">
                  Slug
                </Label>
                <Input
                  id="copy-section-new-slug"
                  value={newPageSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setNewPageSlug(slugify(e.target.value));
                  }}
                  placeholder="landing-copy"
                  className="h-8 font-mono text-xs"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Creates a new draft page containing this section and the current page&apos;s theme settings.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting} className="text-xs">
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleConfirm}
            disabled={!canConfirm || submitting}
            className="text-xs"
          >
            {submitting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            {mode === 'duplicate'
              ? 'Duplicate Section'
              : mode === 'existing'
                ? 'Copy to Page'
                : 'Create Page & Copy'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
