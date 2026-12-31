import { useState, useEffect, useCallback, useRef } from 'react';
import { MediaGridSkeleton } from '../components/page-skeletons';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  ScrollArea,
  Tabs,
  TabsList,
  TabsTrigger,
  cn,
  errorToast,
  successToast,
} from '@bs/ui';
import {
  Image as ImageIcon,
  Upload,
  Folder as FolderIcon,
  Search,
  Check,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '../lib/api';
import { uploadChunked } from '@bs/client';

export interface MediaItem {
  id: string;
  name?: string;
  original_name?: string;
  mime_type?: string;
  size?: number;
  url?: string;
  path?: string;
  alt?: string;
  caption?: string;
  folder_id?: string | null;
  created_at?: string;
  width?: number;
  height?: number;
}

/** Map the API media shape (mime, size_bytes, alt_text, title) onto the fields the media UI renders. */
export function normalizeMedia(raw: Record<string, unknown>): MediaItem {
  const r = raw as unknown as Record<string, unknown>;
  const baseItem = raw as unknown as MediaItem;
  return {
    ...baseItem,
    id: String(r.id || ''),
    mime_type: (r.mime !== undefined ? String(r.mime) : baseItem.mime_type),
    size: (typeof r.size_bytes === 'number' ? r.size_bytes : baseItem.size),
    alt: (r.alt_text != null ? String(r.alt_text) : (baseItem.alt ?? '')),
    name: (r.title != null ? String(r.title) : baseItem.name),
  };
}

/** The media list endpoint returns { items, total }; older shapes used a bare array or { data }. */
export function unwrapMediaList(data: unknown): MediaItem[] {
  const arr = Array.isArray(data)
    ? data
    : ((data as { items?: unknown[]; data?: unknown[] } | null)?.items ?? (data as { data?: unknown[] } | null)?.data ?? []);
  return (arr as Array<Record<string, unknown>>).map(normalizeMedia);
}

export interface MediaFolder {
  id: string;
  name: string;
  parent_id?: string | null;
}

export interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
  allowedMimeTypes?: string[];
  title?: string;
  initialTab?: 'library' | 'upload';
}

const DEFAULT_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];

export function MediaPickerModal({
  open,
  onClose,
  onSelect,
  allowedMimeTypes = DEFAULT_ALLOWED_MIME_TYPES,
  title = 'Select Media Asset',
  initialTab = 'library',
}: MediaPickerModalProps) {
  const [activeTab, setActiveTab] = useState<'library' | 'upload'>(initialTab);
  const [items, setItems] = useState<MediaItem[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);

  // Upload state
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (selectedFolderId) query.set('folder_id', selectedFolderId);
      if (search.trim()) query.set('search', search.trim());
      const qs = query.toString() ? `?${query.toString()}` : '';

      const res = await apiClient.request<MediaItem[] | { data: MediaItem[] }>('GET', `/media${qs}`);
      if (res.ok && res.data) {
        const list = unwrapMediaList(res.data);
        // Filter by mime types if specified
        if (allowedMimeTypes.length > 0) {
          setItems(
            list.filter((m) =>
              allowedMimeTypes.some((type) => {
                if (type.endsWith('/*')) {
                  const prefix = type.replace('/*', '');
                  return m.mime_type?.startsWith(prefix);
                }
                return m.mime_type === type;
              })
            )
          );
        } else {
          setItems(list);
        }
      }
    } catch {
      // Fallback safe state
    } finally {
      setLoading(false);
    }
  }, [selectedFolderId, search, allowedMimeTypes]);

  const loadFolders = useCallback(async () => {
    try {
      const res = await apiClient.request<MediaFolder[]>('GET', '/media/folders');
      if (res.ok && Array.isArray(res.data)) {
        setFolders(res.data);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadFolders();
      setSelectedItem(null);
      setUploadProgress(null);
      setUploadError(null);
      setActiveTab(initialTab);
    }
  }, [open, loadFolders, initialTab]);

  useEffect(() => {
    if (open) {
      loadMedia();
    }
  }, [open, loadMedia]);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    setUploadProgress(0);
    setUploadError(null);

    let succeeded = 0;
    let failed = 0;
    let lastUploaded: MediaItem | null = null;
    let lastError = '';

    try {
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        if (!file) continue;
        setUploadStatus(list.length > 1 ? `Uploading ${i + 1} of ${list.length}: ${file.name}` : `Uploading ${file.name}...`);
        const result = await uploadChunked(apiClient, file, {
          folderId: selectedFolderId || undefined,
          onProgress: (p) => {
            const overall = ((i + p.fraction) / list.length) * 100;
            setUploadProgress(Math.round(overall));
          },
        });

        if (result.ok && result.media) {
          succeeded++;
          lastUploaded = normalizeMedia(result.media as Record<string, unknown>);
        } else {
          failed++;
          lastError = result.error || `Failed to upload ${file.name}.`;
        }
      }

      if (succeeded > 0) {
        successToast(
          succeeded === 1
            ? 'Image uploaded successfully.'
            : `${succeeded} images uploaded successfully.`,
        );
        if (lastUploaded) setSelectedItem(lastUploaded);
        loadMedia();
        setActiveTab('library');
      }
      if (failed > 0) {
        const msg = list.length === 1 ? lastError : `${failed} of ${list.length} uploads failed. ${lastError}`;
        setUploadError(msg);
        errorToast(msg);
      }
    } catch (err: unknown) {
      const errObj = err as { message?: string } | undefined;
      setUploadError(errObj?.message || 'Error during file upload.');
      errorToast('Upload failed.');
    } finally {
      setUploadProgress(null);
      setUploadStatus('');
    }
  };

  const handleConfirmSelect = () => {
    if (selectedItem) {
      onSelect(selectedItem);
      onClose();
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden bg-background">
        <DialogHeader className="px-5 py-4 pr-12 border-b border-border space-y-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <DialogTitle className="text-sm font-semibold leading-none">
              {title}
            </DialogTitle>
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as 'library' | 'upload')}
              className="w-auto shrink-0"
            >
              <TabsList className="h-8">
                <TabsTrigger value="library" className="text-xs px-3 whitespace-nowrap">
                  Media Library
                </TabsTrigger>
                <TabsTrigger value="upload" className="text-xs px-3 whitespace-nowrap">
                  Upload Files
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </DialogHeader>

        {activeTab === 'library' && (
          <div className="flex flex-1 min-h-[420px] overflow-hidden">
            {/* Sidebar folders */}
            <div className="w-48 border-r border-border p-3 space-y-1 bg-surface-50 flex flex-col">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase px-2 py-1">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                className={cn(
                  'flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded-md text-left transition-colors',
                  selectedFolderId === null
                    ? 'bg-primary text-primary-foreground font-medium'
                    : 'text-foreground hover:bg-surface-200'
                )}
              >
                <FolderIcon className="h-3.5 w-3.5" />
                <span>All Assets</span>
              </button>
              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFolderId(f.id)}
                  className={cn(
                    'flex items-center gap-2 w-full px-2 py-1.5 text-xs rounded-md text-left transition-colors truncate',
                    selectedFolderId === f.id
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-foreground hover:bg-surface-200'
                  )}
                >
                  <FolderIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{f.name}</span>
                </button>
              ))}
            </div>

            {/* Main content grid */}
            <div className="flex-1 flex flex-col p-4 space-y-3 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1 max-w-xs">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search media by name or alt..."
                    className="pl-8 text-xs h-8"
                  />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => loadMedia()}
                  disabled={loading}
                  className="h-8 text-xs"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', loading && 'animate-spin')} />
                  Refresh
                </Button>
              </div>

              {loading ? (
                <div className="flex-1 p-2">
                  <MediaGridSkeleton count={8} />
                </div>
              ) : items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-border rounded-md text-center p-6 text-muted-foreground">
                  <ImageIcon className="h-8 w-8 mb-2 stroke-1" />
                  <p className="text-xs font-medium">No media assets found</p>
                  <p className="text-[11px]">Upload a file or choose another folder.</p>
                </div>
              ) : (
                <ScrollArea className="flex-1 pr-3">
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                    {items.map((item) => {
                      const isSelected = selectedItem?.id === item.id;
                      const isImage = item.mime_type?.startsWith('image/');
                      const previewUrl = item.url || `/api/v1/public/media/${item.id}/file`;

                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedItem(item)}
                          className={cn(
                            'group relative aspect-square rounded-md border text-left overflow-hidden cursor-pointer transition-all bg-surface-100 flex flex-col items-center justify-center p-1',
                            isSelected
                              ? 'border-primary ring-2 ring-primary ring-offset-1 ring-offset-background'
                              : 'border-border hover:border-foreground-muted'
                          )}
                        >
                          {isImage ? (
                            <img
                              src={previewUrl}
                              alt={item.alt || item.original_name || 'media thumbnail'}
                              className="h-full w-full object-cover rounded"
                              loading="lazy"
                              decoding="async"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center p-2 text-center text-muted-foreground">
                              <FileText className="h-6 w-6 mb-1" />
                              <span className="text-[10px] truncate max-w-full">
                                {item.original_name || item.id}
                              </span>
                            </div>
                          )}

                          {isSelected && (
                            <div className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                          )}

                          <div className="absolute inset-x-0 bottom-0 bg-background/80 backdrop-blur-xs p-1 text-[10px] truncate opacity-0 group-hover:opacity-100 transition-opacity">
                            {item.original_name || item.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </div>
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="p-8 flex flex-col items-center justify-center min-h-[350px]">
            <input
              type="file"
              ref={fileInputRef}
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFileUpload(e.target.files);
                }
                e.target.value = '';
              }}
              accept={allowedMimeTypes.join(',')}
              className="hidden"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  handleFileUpload(e.dataTransfer.files);
                }
              }}
              className="w-full max-w-md border-2 border-dashed border-border hover:border-primary rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer transition-colors bg-surface-50 text-center"
            >
              <Upload className="h-10 w-10 text-muted-foreground mb-3 stroke-1" />
              <p className="text-sm font-medium text-foreground">Click or drag file(s) to upload</p>
              <p className="text-xs text-muted-foreground mt-1">
                Select one or multiple images at once. Supports chunked uploads for large assets.
              </p>
              {allowedMimeTypes.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-3 justify-center">
                  {allowedMimeTypes.map((t) => (
                    <Badge key={t} variant="secondary" className="text-[10px]">
                      {t}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {uploadProgress !== null && (
              <div className="w-full max-w-md mt-4 space-y-1">
                <div className="flex justify-between text-xs text-foreground">
                  <span className="truncate pr-2">{uploadStatus || 'Uploading chunked file...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full bg-surface-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadError && (
              <p className="text-xs text-destructive mt-3">{uploadError}</p>
            )}
          </div>
        )}

        <DialogFooter className="px-5 py-3 border-t border-border bg-surface-50 flex flex-wrap items-center justify-between gap-3 sm:justify-between">
          <div className="text-xs text-muted-foreground">
            {selectedItem ? (
              <span>
                Selected: <strong>{selectedItem.original_name || selectedItem.name}</strong>
              </span>
            ) : (
              <span>No asset selected</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmSelect}
              disabled={!selectedItem}
              className="text-xs"
            >
              Insert Selected Asset
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
