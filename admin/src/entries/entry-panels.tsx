import { useState, useEffect, useCallback } from 'react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Label,
  Input,
  Textarea,
  Separator,
  StatusBadge,
  type EntryStatus,
  SlugInput,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  DatePicker,
  DateTimePicker,
  TimeInput,
  MultiSelect,
  RelationPicker,
  Switch,
  type PickerUser,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Badge,
  Spinner,
} from '@bs/ui';
import {
  Calendar,
  Clock,
  Globe,
  ShieldAlert,
  Send,
  Eye,
  History,
  Image as ImageIcon,
  Tag as TagIcon,
  User as UserIcon,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';
import { useSession } from '../auth/session-context';
import { apiClient } from '../lib/api';
import { MediaPickerModal, type MediaItem } from '../media/media-picker-modal';

export interface PublishPanelProps {
  status: 'draft' | 'published' | 'in_review' | 'scheduled' | 'archived';
  onStatusChange: (status: 'draft' | 'published' | 'in_review' | 'scheduled' | 'archived') => void;
  version?: number;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  onPublishedAtChange?: (date: string | null) => void;
  onScheduledAtChange?: (date: string | null) => void;
  onSave: (targetStatus?: 'draft' | 'published' | 'in_review') => void;
  saving?: boolean;
  canPublish?: boolean;
  onPreview?: () => void;
  onViewOnSite?: () => void;
  onSubmitForReview?: () => void;
}

export function PublishPanel({
  status,
  onStatusChange,
  version = 1,
  publishedAt,
  scheduledAt,
  onPublishedAtChange,
  onScheduledAtChange,
  onSave,
  saving = false,
  canPublish = true,
  onPreview,
  onViewOnSite,
  onSubmitForReview,
}: PublishPanelProps) {
  return (
    <Card className="border-border bg-card">
      <CardHeader className="p-4 pb-2 border-b border-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter">
            Publishing
          </span>
          <StatusBadge status={status as EntryStatus} />
        </div>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        {/* Status selection */}
        <div className="space-y-1.5">
          <Label htmlFor="entry-status-select" className="text-xs font-medium text-foreground-light">
            Status
          </Label>
          <Select
            value={status}
            onValueChange={(val) => onStatusChange(val as 'draft' | 'published' | 'in_review' | 'scheduled' | 'archived')}
          >
            <SelectTrigger id="entry-status-select" className="w-full text-xs">
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="in_review">In review</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Schedule / Published date */}
        {status === 'scheduled' ? (
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-foreground-light flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
              Schedule Release
            </Label>
            <DateTimePicker
              value={scheduledAt ? new Date(scheduledAt) : undefined}
              onChange={(date) => onScheduledAtChange?.(date ? date.toISOString() : null)}
              className="text-xs w-full"
            />
          </div>
        ) : null}

        {status === 'published' ? (
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-foreground-light flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              Published At
            </Label>
            <DateTimePicker
              value={publishedAt ? new Date(publishedAt) : undefined}
              onChange={(date) => onPublishedAtChange?.(date ? date.toISOString() : null)}
              className="text-xs w-full"
            />
          </div>
        ) : null}

        <div className="text-[11px] text-muted-foreground flex justify-between">
          <span>Snapshot version:</span>
          <span className="font-mono font-medium text-foreground">v{version}</span>
        </div>

        <Separator className="bg-border" />

        {/* Preview and View on site buttons */}
        <div className="flex gap-2">
          {onPreview && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPreview}
              className="flex-1 text-xs"
            >
              <Eye className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
              Preview
            </Button>
          )}
          {onViewOnSite && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onViewOnSite}
              className="flex-1 text-xs"
            >
              <Globe className="h-3.5 w-3.5 mr-1 text-muted-foreground" />
              View Site
            </Button>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          <Button
            type="button"
            variant="outline"
            className="w-full text-xs"
            disabled={saving}
            onClick={() => onSave('draft')}
          >
            {saving ? 'Saving...' : 'Save Draft'}
          </Button>

          {canPublish ? (
            <Button
              type="button"
              className="w-full text-xs font-medium"
              disabled={saving}
              onClick={() => onSave('published')}
            >
              {saving ? 'Publishing...' : status === 'published' ? 'Update & Keep Published' : 'Publish Now'}
            </Button>
          ) : (
            <Button
              type="button"
              className="w-full text-xs font-medium"
              disabled={saving}
              onClick={() => {
                onStatusChange('in_review');
                onSave('in_review');
                onSubmitForReview?.();
              }}
            >
              <Send className="h-3.5 w-3.5 mr-1.5" />
              Submit for Review
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// -------------------------------------------------------------
// Revisions Panel
// -------------------------------------------------------------
export interface RevisionItem {
  id: string;
  version_number: number;
  created_at: string;
  author_name?: string;
  summary?: string;
}

export interface RevisionsPanelProps {
  collectionHandle: string;
  entryId?: string;
  currentVersion?: number;
  onRestoreVersion: (versionId: string) => void;
}

export function RevisionsPanel({
  collectionHandle,
  entryId,
  currentVersion,
  onRestoreVersion,
}: RevisionsPanelProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [selectedRevision, setSelectedRevision] = useState<RevisionItem | null>(null);

  const fetchVersions = async () => {
    if (!entryId || entryId === 'new') return;
    setLoading(true);
    try {
      const res = await apiClient.request<RevisionItem[] | { data: RevisionItem[] }>(
        'GET',
        `/collections/${collectionHandle}/entries/${entryId}/versions`
      );
      if (res.ok && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data as { data?: RevisionItem[] })?.data || [];
        setRevisions(list);
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    fetchVersions();
  };

  return (
    <>
      <Card className="border-border bg-card">
        <CardHeader className="p-4 pb-2 border-b border-border flex flex-row items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
            <History className="h-3.5 w-3.5 text-muted-foreground" />
            Revision History
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleOpen}
            disabled={!entryId || entryId === 'new'}
            className="text-xs h-7 px-2"
          >
            Browse
          </Button>
        </CardHeader>
        <CardContent className="p-4 text-xs text-muted-foreground">
          Current snapshot v{currentVersion || 1}. Track changes and restore past revisions.
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl bg-background">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Entry Version History</span>
              <Button size="sm" variant="outline" onClick={fetchVersions} disabled={loading} className="h-7 text-xs">
                <RefreshCw className="h-3 w-3 mr-1" />
                Refresh
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 max-h-[350px] overflow-y-auto space-y-2">
            {loading ? (
              <div className="flex justify-center p-6">
                <Spinner className="h-5 w-5 text-primary" />
              </div>
            ) : revisions.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No previous versions found.</p>
            ) : (
              revisions.map((rev) => (
                <div
                  key={rev.id}
                  onClick={() => setSelectedRevision(rev)}
                  className={`p-2.5 rounded-md border text-xs cursor-pointer flex items-center justify-between transition-colors ${
                    selectedRevision?.id === rev.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-surface-100'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-foreground flex items-center gap-2">
                      <span>Version {rev.version_number}</span>
                      {rev.version_number === currentVersion && (
                        <Badge variant="secondary" className="text-[10px] py-0">Current</Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(rev.created_at).toLocaleString()} • {rev.author_name || 'System / Author'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRestoreVersion(rev.id);
                      setOpen(false);
                    }}
                    className="h-7 text-xs"
                  >
                    Restore
                  </Button>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)} className="text-xs">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// -------------------------------------------------------------
// Taxonomy Panel (Categories / Tags Picker with Inline Create)
// -------------------------------------------------------------
export interface TaxonomyTerm {
  id: string;
  name: string;
  slug: string;
  parent_id?: string | null;
}

export interface TaxonomyPanelProps {
  taxonomyHandle?: string;
  taxonomyTitle?: string;
  selectedTermIds: string[];
  onChange: (ids: string[]) => void;
}

export function TaxonomyPanel({
  taxonomyHandle = 'categories',
  taxonomyTitle = 'Categories',
  selectedTermIds,
  onChange,
}: TaxonomyPanelProps) {
  const [terms, setTerms] = useState<TaxonomyTerm[]>([]);
  const [loading, setLoading] = useState(false);
  const [newTermName, setNewTermName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadTerms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.request<TaxonomyTerm[] | { data: TaxonomyTerm[] }>(
        'GET',
        `/taxonomies/${taxonomyHandle}/terms`
      );
      if (res.ok && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data as { data?: TaxonomyTerm[] })?.data || [];
        setTerms(list);
      }
    } catch {
      // Ignored
    } finally {
      setLoading(false);
    }
  }, [taxonomyHandle]);

  useEffect(() => {
    loadTerms();
  }, [loadTerms]);

  const handleToggleTerm = (id: string) => {
    if (selectedTermIds.includes(id)) {
      onChange(selectedTermIds.filter((t) => t !== id));
    } else {
      onChange([...selectedTermIds, id]);
    }
  };

  const handleCreateTerm = async () => {
    if (!newTermName.trim()) return;
    setCreating(true);
    try {
      const res = await apiClient.request<TaxonomyTerm>(
        'POST',
        `/taxonomies/${taxonomyHandle}/terms`,
        {
          body: {
            name: newTermName.trim(),
            slug: newTermName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          },
        }
      );
      if (res.ok && res.data) {
        setTerms((prev) => [...prev, res.data!]);
        onChange([...selectedTermIds, res.data.id]);
        setNewTermName('');
      }
    } catch {
      // Ignored
    } finally {
      setCreating(false);
    }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader className="p-4 pb-2 border-b border-border flex flex-row items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
          <TagIcon className="h-3.5 w-3.5 text-muted-foreground" />
          {taxonomyTitle}
        </span>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
          {terms.map((t) => {
            const isChecked = selectedTermIds.includes(t.id);
            return (
              <label
                key={t.id}
                className="flex items-center gap-2 text-xs text-foreground cursor-pointer hover:bg-surface-100 p-1 rounded"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => handleToggleTerm(t.id)}
                  className="rounded border-border"
                />
                <span className="truncate">{t.name}</span>
              </label>
            );
          })}
          {terms.length === 0 && !loading && (
            <p className="text-xs text-muted-foreground italic">No terms defined.</p>
          )}
        </div>

        {/* Inline Create Term */}
        <div className="flex gap-1.5 pt-1">
          <Input
            value={newTermName}
            onChange={(e) => setNewTermName(e.target.value)}
            placeholder={`Add new ${taxonomyTitle.toLowerCase()}...`}
            className="text-xs h-7"
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCreateTerm();
              }
            }}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={handleCreateTerm}
            disabled={creating || !newTermName.trim()}
            className="text-xs h-7 px-2"
            aria-label={`Add ${taxonomyTitle.toLowerCase()}`}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// -------------------------------------------------------------
// Author Panel
// -------------------------------------------------------------
export interface AuthorUser {
  id: string;
  name: string;
  email: string;
}

export interface AuthorPanelProps {
  authorId?: string | null;
  onAuthorChange: (id: string | null) => void;
}

export function AuthorPanel({ authorId, onAuthorChange }: AuthorPanelProps) {
  const [users, setUsers] = useState<AuthorUser[]>([]);
  const { session, hasPermission } = useSession();
  const canReadUsers =
    (session?.roleHandles ?? []).some((r) => r === 'owner' || r === 'admin') || hasPermission('users', 'read');

  useEffect(() => {
    if (!canReadUsers) return; // `/users` is forbidden for this role; avoid a guaranteed 403.
    async function loadUsers() {
      try {
        const res = await apiClient.request<AuthorUser[] | { data: AuthorUser[] }>('GET', '/users');
        if (res.ok && res.data) {
          const raw = res.data as { items?: AuthorUser[]; data?: { items?: AuthorUser[] } | AuthorUser[] };
          const list: AuthorUser[] = Array.isArray(res.data)
            ? (res.data as AuthorUser[])
            : Array.isArray(raw.items)
              ? raw.items
              : raw.data && typeof raw.data === 'object' && Array.isArray((raw.data as { items?: AuthorUser[] }).items)
                ? ((raw.data as { items: AuthorUser[] }).items)
                : Array.isArray(raw.data)
                  ? (raw.data as AuthorUser[])
                  : [];
          setUsers(list);
        }
      } catch {
        // Ignored
      }
    }
    loadUsers();
  }, [canReadUsers]);

  return (
    <Card className="border-border bg-card">
      <CardHeader className="p-4 pb-2 border-b border-border">
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
          <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
          Author
        </span>
      </CardHeader>
      <CardContent className="p-4 space-y-2">
        <Select
          value={authorId || 'none'}
          onValueChange={(val) => onAuthorChange(val === 'none' ? null : val)}
        >
          <SelectTrigger className="w-full text-xs" aria-label="Author">
            <SelectValue placeholder="Assign author" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Current User (Default)</SelectItem>
            {users.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name || u.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}

// -------------------------------------------------------------
// Featured Image Panel
// -------------------------------------------------------------
export interface FeaturedImagePanelProps {
  featuredImage?: MediaItem | null;
  onSelect: (item: MediaItem | null) => void;
}

export function FeaturedImagePanel({ featuredImage, onSelect }: FeaturedImagePanelProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <Card className="border-border bg-card">
      <CardHeader className="p-4 pb-2 border-b border-border flex flex-row items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
          <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
          Featured Image
        </span>
      </CardHeader>
      <CardContent className="p-4 space-y-3">
        {featuredImage ? (
          <div className="space-y-2">
            <div className="relative aspect-video rounded-md overflow-hidden border border-border bg-surface-100">
              <img
                src={featuredImage.url || `/api/v1/public/media/${featuredImage.id}/file`}
                alt={featuredImage.alt || 'Featured preview'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPickerOpen(true)}
                className="flex-1 text-xs h-7"
              >
                Replace
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onSelect(null)}
                className="text-xs h-7 text-destructive"
              >
                Remove
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setPickerOpen(true)}
            className="w-full border-dashed text-xs py-6 flex flex-col gap-1 items-center justify-center text-muted-foreground"
          >
            <ImageIcon className="h-5 w-5" />
            <span>Select Featured Image</span>
          </Button>
        )}

        <MediaPickerModal
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={(img) => {
            onSelect(img);
            setPickerOpen(false);
          }}
        />
      </CardContent>
    </Card>
  );
}

// -------------------------------------------------------------
// SeoPanel & ConflictDialog
// -------------------------------------------------------------
export interface SeoPanelProps {
  slug: string;
  onSlugChange: (slug: string) => void;
  title?: string;
  metaTitle: string;
  onMetaTitleChange: (val: string) => void;
  metaDescription: string;
  onMetaDescriptionChange: (val: string) => void;
  urlPrefix?: string;
}

export function SeoPanel({
  slug,
  onSlugChange,
  title = '',
  metaTitle,
  onMetaTitleChange,
  metaDescription,
  onMetaDescriptionChange,
  urlPrefix = 'https://example.com/',
}: SeoPanelProps) {
  const displayTitle = metaTitle || title || 'Untitled Entry';
  const displayDesc = metaDescription || 'No description preview available.';

  return (
    <Card className="border-border bg-card">
      <CardHeader className="p-4 pb-2 border-b border-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground-lighter flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
            SEO & Discoverability
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground-light">URL Slug</Label>
          <SlugInput
            value={slug}
            onChange={onSlugChange}
            source={title}
            className="text-xs"
            aria-label="URL slug"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <Label htmlFor="seo-meta-title" className="text-xs font-medium text-foreground-light">Meta Title</Label>
            <span className="text-[10px] text-muted-foreground font-mono">{metaTitle.length}/60</span>
          </div>
          <Input
            id="seo-meta-title"
            value={metaTitle}
            onChange={(e) => onMetaTitleChange(e.target.value)}
            placeholder={title || 'Leave blank to use main title'}
            maxLength={70}
            className="text-xs"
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
            onChange={(e) => onMetaDescriptionChange(e.target.value)}
            placeholder="Search snippet description..."
            rows={2}
            maxLength={180}
            className="text-xs resize-none"
          />
        </div>

        <Separator className="bg-border" />

        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-foreground-lighter uppercase tracking-wider">
            SERP Snippet Preview
          </span>
          <div className="rounded-md border border-border bg-surface-100 p-2.5 text-xs font-sans space-y-0.5">
            <p className="text-[11px] text-muted-foreground truncate">{urlPrefix}{slug || 'slug'}</p>
            <p className="text-xs font-medium text-primary hover:underline line-clamp-1">{displayTitle}</p>
            <p className="text-[11px] text-foreground-muted line-clamp-2">{displayDesc}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export interface ConflictDialogProps {
  open: boolean;
  message?: string;
  onClose: () => void;
  onReload: () => void;
  onOverwrite: () => void;
}

export function ConflictDialog({
  open,
  message,
  onClose,
  onReload,
  onOverwrite,
}: ConflictDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive text-sm font-semibold">
            <ShieldAlert className="h-4 w-4" />
            Save Conflict (409)
          </DialogTitle>
        </DialogHeader>
        <div className="py-2 text-xs text-foreground space-y-2">
          <p>
            {message ||
              'This document has been updated by another user or session since you loaded it.'}
          </p>
          <p className="text-muted-foreground">
            Reloading will discard your unsaved changes and bring in the latest published version.
            Overwriting will force your changes on top of the newer revision.
          </p>
        </div>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cancel
          </Button>
          <Button variant="outline" size="sm" onClick={onReload} className="text-xs">
            Reload Latest
          </Button>
          <Button variant="destructive" size="sm" onClick={onOverwrite} className="text-xs">
            Overwrite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface CustomFieldDef {
  handle: string;
  label: string;
  type: string;
  required?: boolean;
  config?: Record<string, unknown> | null;
  placeholder?: string | null;
  helpText?: string | null;
}

export interface CustomFieldsPanelProps {
  fields: CustomFieldDef[];
  values: Record<string, unknown>;
  onChange: (handle: string, value: unknown) => void;
}

function normalizeEnumOptions(raw: unknown): Array<{ value: string; label: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ value: string; label: string }> = [];
  for (const item of raw) {
    if (typeof item === 'string' || typeof item === 'number') {
      const s = String(item);
      if (s !== '') out.push({ value: s, label: s });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const val = rec.value !== undefined ? String(rec.value) : '';
      const lbl = rec.label !== undefined ? String(rec.label) : val;
      if (val !== '') out.push({ value: val, label: lbl });
    }
  }
  return out;
}

function parseDateValue(raw: unknown): Date | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00` : trimmed;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function formatDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function MediaFieldControl({
  value,
  multiple,
  label,
  onChange,
}: {
  value: unknown;
  multiple: boolean;
  label: string;
  onChange: (next: unknown) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const ids: string[] = multiple
    ? (Array.isArray(value) ? value.map((v) => String(v)).filter(Boolean) : [])
    : (typeof value === 'string' && value.trim() ? [value.trim()] : []);

  return (
    <div className="space-y-2">
      {ids.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {ids.map((mediaId) => (
            <div
              key={mediaId}
              className="group relative flex items-center gap-2 rounded-md border border-border bg-surface-100 p-1.5 pr-2"
            >
              <img
                src={`/api/v1/public/media/${mediaId}/file`}
                alt={label}
                className="h-10 w-10 rounded object-cover border border-border bg-background"
              />
              <span className="max-w-[110px] truncate font-mono text-[11px] text-muted-foreground">
                {mediaId}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                aria-label={`Remove media ${mediaId}`}
                onClick={() => {
                  if (multiple) {
                    onChange(ids.filter((id) => id !== mediaId));
                  } else {
                    onChange(null);
                  }
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setPickerOpen(true)}
        className="text-xs"
      >
        <ImageIcon className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
        {ids.length > 0 ? (multiple ? 'Add Media' : 'Replace Media') : 'Select Media'}
      </Button>

      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={`Select ${label}`}
        onSelect={(item) => {
          if (multiple) {
            if (!ids.includes(item.id)) {
              onChange([...ids, item.id]);
            }
          } else {
            onChange(item.id);
          }
          setPickerOpen(false);
        }}
      />
    </div>
  );
}

function RelationFieldControl({
  targetCollection,
  multiple,
  value,
  label,
  onChange,
}: {
  targetCollection: string;
  multiple: boolean;
  value: unknown;
  label: string;
  onChange: (next: unknown) => void;
}) {
  const selectedIds: string[] = multiple
    ? (Array.isArray(value) ? value.map((v) => String(v)).filter(Boolean) : [])
    : (typeof value === 'string' && value.trim() ? [value.trim()] : []);

  const [resolved, setResolved] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!targetCollection || selectedIds.length === 0) return;
    const missing = selectedIds.filter((id) => !resolved[id]);
    if (missing.length === 0) return;

    let cancelled = false;
    apiClient
      .request<{ data: Array<{ id: string; title?: string; slug?: string }> }>(
        'GET',
        `/collections/${targetCollection}/entries?size=50`
      )
      .then((res) => {
        if (cancelled || !res.ok || !Array.isArray(res.data?.data)) return;
        const map: Record<string, string> = {};
        for (const row of res.data.data) {
          map[row.id] = row.title || row.slug || row.id;
        }
        setResolved((prev) => ({ ...prev, ...map }));
      })
      .catch(() => {
        // Keep ID fallback
      });
    return () => {
      cancelled = true;
    };
  }, [targetCollection, selectedIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickerValue: PickerUser[] = selectedIds.map((id) => ({
    id,
    name: resolved[id] || id,
  }));

  const searchEntries = useCallback(
    async (query: string): Promise<PickerUser[]> => {
      if (!targetCollection) return [];
      const res = await apiClient.request<{
        data: Array<{ id: string; title?: string; slug?: string }>;
      }>(
        'GET',
        `/collections/${targetCollection}/entries?search=${encodeURIComponent(query)}&size=15`
      );
      if (!res.ok || !Array.isArray(res.data?.data)) return [];
      return res.data.data.map((row) => ({
        id: row.id,
        name: row.title || row.slug || row.id,
      }));
    },
    [targetCollection]
  );

  return (
    <RelationPicker
      aria-label={label}
      placeholder={targetCollection ? `Search ${targetCollection}...` : 'No target collection configured'}
      disabled={!targetCollection}
      search={searchEntries}
      value={pickerValue}
      onChange={(items) => {
        const mapPatch: Record<string, string> = {};
        for (const item of items) {
          mapPatch[item.id] = item.name;
        }
        setResolved((prev) => ({ ...prev, ...mapPatch }));
        if (multiple) {
          onChange(items.map((i) => i.id));
        } else {
          const latest = items[items.length - 1];
          onChange(latest ? latest.id : null);
        }
      }}
    />
  );
}

function FaqFieldControl({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (next: Array<{ question: string; answer: string }>) => void;
}) {
  const rows: Array<{ question: string; answer: string }> = Array.isArray(value)
    ? value.map((item) => {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          question: String(rec.question ?? ''),
          answer: String(rec.answer ?? ''),
        };
      })
    : [];

  return (
    <div className="space-y-2">
      {rows.map((row, idx) => (
        <div key={idx} className="space-y-2 rounded-md border border-border bg-surface-100 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-muted-foreground">Item #{idx + 1}</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-1.5 text-xs text-destructive hover:text-destructive"
              onClick={() => onChange(rows.filter((_, i) => i !== idx))}
            >
              <Trash2 className="h-3 w-3 mr-1" />
              Remove
            </Button>
          </div>
          <Input
            placeholder="Question"
            value={row.question}
            onChange={(e) => {
              const next = [...rows];
              next[idx] = { ...row, question: e.target.value };
              onChange(next);
            }}
          />
          <Textarea
            rows={2}
            placeholder="Answer"
            value={row.answer}
            onChange={(e) => {
              const next = [...rows];
              next[idx] = { ...row, answer: e.target.value };
              onChange(next);
            }}
          />
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="text-xs"
        onClick={() => onChange([...rows, { question: '', answer: '' }])}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Add FAQ Item
      </Button>
    </div>
  );
}

function JsonStructureControl({
  id,
  value,
  onChange,
}: {
  id: string;
  value: unknown;
  onChange: (next: unknown) => void;
}) {
  const [text, setText] = useState(() =>
    value === undefined || value === null
      ? ''
      : typeof value === 'string'
        ? value
        : JSON.stringify(value, null, 2)
  );
  const [invalid, setInvalid] = useState(false);

  return (
    <div className="space-y-1">
      <Textarea
        id={id}
        rows={5}
        spellCheck={false}
        className="font-mono text-12"
        value={text}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          if (!raw.trim()) {
            setInvalid(false);
            onChange(null);
            return;
          }
          try {
            const parsed = JSON.parse(raw) as unknown;
            setInvalid(false);
            onChange(parsed);
          } catch {
            setInvalid(true);
          }
        }}
      />
      {invalid && (
        <p className="text-[11px] text-destructive">Invalid JSON syntax (changes not applied until valid).</p>
      )}
    </div>
  );
}

/**
 * Renders schema-driven editor inputs for collection-specific fields
 * (boolean, enum, multi_enum, date, datetime, time, color, media, relation, faq, json, scalars).
 */
export function CustomFieldsPanel({ fields, values, onChange }: CustomFieldsPanelProps) {
  if (fields.length === 0) return null;

  return (
    <Card data-testid="custom-fields-panel">
      <CardHeader>
        <CardTitle as="h2">Fields</CardTitle>
        <CardDescription>Collection-specific fields defined in the Schema Builder.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {fields.map((f) => {
          const value = values[f.handle];
          const id = `cf_${f.handle}`;
          const cfg = f.config ?? {};
          const enumOptions = normalizeEnumOptions(cfg.options);
          const isNumericDecimal = typeof cfg.precision === 'number' && cfg.precision > 0;

          return (
            <div key={f.handle} className="space-y-1.5">
              <Label htmlFor={id}>
                {f.label}
                {f.required && <span className="text-destructive"> *</span>}
                <code className="ml-2 text-11 font-mono text-muted-foreground">({f.handle})</code>
              </Label>

              {f.type === 'boolean' ? (
                <div className="flex items-center gap-2.5 pt-0.5">
                  <Switch
                    id={id}
                    checked={value === true || value === '1' || value === 1}
                    onCheckedChange={(checked) => onChange(f.handle, checked)}
                  />
                  <span className="text-xs text-muted-foreground">
                    {value === true || value === '1' || value === 1 ? 'Yes' : 'No'}
                  </span>
                </div>
              ) : f.type === 'enum' && enumOptions.length > 0 ? (
                <Select
                  value={value === null || value === undefined ? '' : String(value)}
                  onValueChange={(v) => onChange(f.handle, v)}
                >
                  <SelectTrigger id={id}>
                    <SelectValue placeholder={f.placeholder || 'Select an option'} />
                  </SelectTrigger>
                  <SelectContent>
                    {enumOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : f.type === 'multi_enum' && enumOptions.length > 0 ? (
                <MultiSelect
                  aria-label={f.label}
                  options={enumOptions}
                  value={Array.isArray(value) ? value.map((v) => String(v)) : []}
                  onChange={(next) => onChange(f.handle, next)}
                  placeholder={f.placeholder || 'Select options'}
                />
              ) : f.type === 'date' ? (
                <DatePicker
                  value={parseDateValue(value)}
                  onChange={(d) => onChange(f.handle, d ? formatDateOnly(d) : null)}
                />
              ) : f.type === 'datetime' ? (
                <DateTimePicker
                  value={parseDateValue(value)}
                  onChange={(d) => onChange(f.handle, d ? d.toISOString() : null)}
                />
              ) : f.type === 'time' ? (
                <TimeInput
                  aria-label={f.label}
                  value={typeof value === 'string' && value.trim() ? value.trim() : undefined}
                  onChange={(t) => onChange(f.handle, t ?? null)}
                />
              ) : f.type === 'color' ? (
                <div className="flex items-center gap-2">
                  <span
                    className="h-8 w-8 shrink-0 rounded-md border border-border"
                    style={{
                      backgroundColor:
                        typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())
                          ? value.trim()
                          : 'transparent',
                    }}
                    aria-hidden="true"
                  />
                  <Input
                    id={id}
                    type="text"
                    placeholder={f.placeholder || '#2563eb'}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => onChange(f.handle, e.target.value)}
                    className="font-mono"
                  />
                </div>
              ) : f.type === 'media' ? (
                <MediaFieldControl
                  value={value}
                  multiple={Boolean(cfg.multiple)}
                  label={f.label}
                  onChange={(next) => onChange(f.handle, next)}
                />
              ) : f.type === 'relation' ? (
                <RelationFieldControl
                  targetCollection={typeof cfg.target_collection === 'string' ? cfg.target_collection : ''}
                  multiple={cfg.cardinality !== 'one_to_one' && cfg.cardinality !== 'many_to_one'}
                  value={value}
                  label={f.label}
                  onChange={(next) => onChange(f.handle, next)}
                />
              ) : f.type === 'faq' ? (
                <FaqFieldControl
                  value={value}
                  onChange={(next) => onChange(f.handle, next)}
                />
              ) : f.type === 'json' || f.type === 'repeater' || f.type === 'group' ? (
                <JsonStructureControl
                  id={id}
                  value={value}
                  onChange={(next) => onChange(f.handle, next)}
                />
              ) : f.type === 'textarea' || f.type === 'markdown' || f.type === 'richtext' ? (
                <Textarea
                  id={id}
                  rows={f.handle.startsWith('html') || f.handle.endsWith('_code') ? 18 : 4}
                  className={f.handle.startsWith('html') || f.handle.endsWith('_code') ? 'font-mono text-12' : undefined}
                  spellCheck={false}
                  placeholder={f.placeholder || undefined}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(e) => onChange(f.handle, e.target.value)}
                />
              ) : (
                <Input
                  id={id}
                  type={
                    f.type === 'number'
                      ? 'number'
                      : f.type === 'email'
                        ? 'email'
                        : f.type === 'url'
                          ? 'url'
                          : f.type === 'phone'
                            ? 'tel'
                            : 'text'
                  }
                  step={f.type === 'number' && isNumericDecimal ? 'any' : undefined}
                  placeholder={f.placeholder || undefined}
                  value={value === null || value === undefined ? '' : String(value)}
                  onChange={(e) =>
                    onChange(
                      f.handle,
                      f.type === 'number'
                        ? e.target.value === ''
                          ? null
                          : Number(e.target.value)
                        : e.target.value
                    )
                  }
                />
              )}

              {f.helpText ? (
                <p className="text-[11px] text-muted-foreground">{f.helpText}</p>
              ) : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

interface OutlineHeading {
  level: number;
  text: string;
}

function extractHeadingsFromDoc(doc: unknown): OutlineHeading[] {
  if (!doc || typeof doc !== 'object') return [];
  const root = doc as { type?: string; attrs?: { level?: number }; content?: unknown[] };
  const headings: OutlineHeading[] = [];

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as { type?: string; attrs?: { level?: number }; content?: unknown[]; text?: string };
    if (n.type === 'heading' && Array.isArray(n.content)) {
      const text = n.content
        .map((child) => (child && typeof child === 'object' ? String((child as { text?: string }).text || '') : ''))
        .join('')
        .trim();
      if (text) {
        headings.push({ level: Number(n.attrs?.level || 2), text });
      }
    }
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
    }
  };

  walk(root);
  return headings;
}

export function OutlinePanel({ content }: { content: unknown }) {
  const [collapsed, setCollapsed] = useState(false);
  const headings = extractHeadingsFromDoc(content);

  return (
    <Card>
      <CardHeader className="pb-2">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex w-full items-center justify-between text-left"
        >
          <CardTitle as="h2" className="text-sm">
            Outline ({headings.length})
          </CardTitle>
          <span className="text-[11px] text-muted-foreground">{collapsed ? 'Show' : 'Hide'}</span>
        </button>
      </CardHeader>
      {!collapsed ? (
        <CardContent className="pt-0">
          {headings.length === 0 ? (
            <p className="text-xs text-muted-foreground">No headings in document.</p>
          ) : (
            <ul className="space-y-1 text-xs">
              {headings.map((h, idx) => (
                <li
                  key={`${idx}-${h.text}`}
                  style={{ paddingLeft: `${Math.max(0, h.level - 2) * 12}px` }}
                  className="truncate text-foreground-light"
                  title={h.text}
                >
                  <span className="mr-1.5 font-mono text-[10px] text-muted-foreground">H{h.level}</span>
                  <span>{h.text}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      ) : null}
    </Card>
  );
}
