import { FormPageSkeleton } from '../components/page-skeletons';
import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ErrorState,
  FormItemLayout,
  Input,
  Spinner,
  Switch,
  Textarea,
} from '@bs/ui';
import { Image as ImageIcon, X } from 'lucide-react';
import { apiClient } from '../lib/api';
import { MediaPickerModal, type MediaItem } from '../media/media-picker-modal';

const StepUpDialog = lazy(() =>
  import('../auth/step-up-dialog').then((m) => ({ default: m.StepUpDialog }))
);

interface SeoSocialSettingsData {
  title_separator: string;
  default_og_image_id: string | null;
  google_verification: string;
  bing_verification: string;
  social_links: {
    twitter: string;
    github: string;
    facebook: string;
    instagram: string;
    linkedin: string;
    youtube: string;
  };
}

interface CrawlerPolicyResponse {
  data?: {
    preset?: string;
    policy?: {
      preset?: string;
      disallow_paths?: string[];
      bot_rules?: Record<string, string>;
      block_everything?: boolean;
    };
  };
}

export function SeoSocialSettingsView() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // SEO & Social state
  const [titleSeparator, setTitleSeparator] = useState('|');
  const [defaultOgImageId, setDefaultOgImageId] = useState<string | null>(null);
  const [defaultOgPreviewUrl, setDefaultOgPreviewUrl] = useState<string | null>(null);
  const [googleVerification, setGoogleVerification] = useState('');
  const [bingVerification, setBingVerification] = useState('');
  const [socialLinks, setSocialLinks] = useState<SeoSocialSettingsData['social_links']>({
    twitter: '',
    github: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    youtube: '',
  });

  // Crawler policy state (robots.txt + AI training)
  const [disallowAiTraining, setDisallowAiTraining] = useState(true);
  const [disallowPathsText, setDisallowPathsText] = useState('');
  const [rawPolicy, setRawPolicy] = useState<Record<string, unknown>>({});
  const [crawlerChanged, setCrawlerChanged] = useState(false);

  // Modals
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [stepUpOpen, setStepUpOpen] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [seoRes, crawlerRes] = await Promise.all([
        apiClient.request<SeoSocialSettingsData>('GET', '/settings/seo-social'),
        apiClient.request<CrawlerPolicyResponse>('GET', '/crawler-policy'),
      ]);

      if (!seoRes.ok) {
        setError(seoRes.problem?.detail || 'Failed to load SEO & social settings.');
        return;
      }

      const d = seoRes.data;
      setTitleSeparator(d.title_separator || '|');
      setDefaultOgImageId(d.default_og_image_id || null);
      setDefaultOgPreviewUrl(d.default_og_image_id ? `/api/v1/media/${d.default_og_image_id}/file` : null);
      setGoogleVerification(d.google_verification || '');
      setBingVerification(d.bing_verification || '');
      setSocialLinks({
        twitter: d.social_links?.twitter || '',
        github: d.social_links?.github || '',
        facebook: d.social_links?.facebook || '',
        instagram: d.social_links?.instagram || '',
        linkedin: d.social_links?.linkedin || '',
        youtube: d.social_links?.youtube || '',
      });

      if (crawlerRes.ok && crawlerRes.data?.data) {
        const policyObj = (crawlerRes.data.data.policy || crawlerRes.data.data) as Record<string, unknown>;
        setRawPolicy(policyObj);
        const preset = String(policyObj.preset || 'balanced');
        setDisallowAiTraining(preset !== 'open');
        const paths = Array.isArray(policyObj.disallow_paths)
          ? (policyObj.disallow_paths as string[]).join('\n')
          : '';
        setDisallowPathsText(paths);
      }
      setCrawlerChanged(false);
    } catch {
      setError('A network error occurred while loading SEO & social settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const seoRes = await apiClient.request('PUT', '/settings/seo-social', {
        body: {
          title_separator: titleSeparator.trim() || '|',
          default_og_image_id: defaultOgImageId,
          google_verification: googleVerification.trim(),
          bing_verification: bingVerification.trim(),
          social_links: socialLinks,
        },
      });

      if (!seoRes.ok) {
        setSaveError(seoRes.problem?.detail || 'Failed to save SEO & social settings.');
        setSaving(false);
        return;
      }

      if (crawlerChanged) {
        const disallowPaths = disallowPathsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);

        const nextPreset = disallowAiTraining ? 'balanced' : 'open';
        const crawlerRes = await apiClient.request('PUT', '/crawler-policy', {
          body: {
            policy: {
              ...rawPolicy,
              preset: nextPreset,
              disallow_paths: disallowPaths,
            },
            change_note: 'Updated via Settings -> SEO & Social',
          },
        });

        if (!crawlerRes.ok) {
          if (
            crawlerRes.status === 403 &&
            (crawlerRes.problem?.title?.includes('Step-Up') || crawlerRes.problem?.detail?.includes('Step-up'))
          ) {
            setStepUpOpen(true);
            setSaving(false);
            return;
          }
          setSaveError(crawlerRes.problem?.detail || 'SEO settings saved, but robots.txt crawler policy failed to update.');
          setSaving(false);
          return;
        }
        setCrawlerChanged(false);
      }

      setSaveSuccess('SEO & social settings saved successfully.');
    } catch {
      setSaveError('An unexpected error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectOgMedia = (media: MediaItem) => {
    setDefaultOgImageId(media.id);
    setDefaultOgPreviewUrl(media.url || `/api/v1/media/${media.id}/file`);
    setMediaPickerOpen(false);
  };

  if (loading) {
    return (
      <FormPageSkeleton
        title="SEO & Social"
        description="Configure global metadata defaults, verification tags, robots.txt rules, and social profiles."
      />
    );
  }

  if (error) {
    return <ErrorState title="Unable to load SEO & social settings" message={error} onRetry={loadAll} />;
  }

  return (
    <div className="space-y-6">
      {saveSuccess ? (
        <Alert variant="success" role="status" className="border-border">
          <p className="text-13 text-foreground">{saveSuccess}</p>
        </Alert>
      ) : null}

      {saveError ? (
        <Alert variant="error" role="alert">
          <p className="text-13">{saveError}</p>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Search Metadata &amp; Verification</CardTitle>
          <CardDescription>
            Global defaults for page titles, social sharing previews, and search engine ownership verification.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <FormItemLayout
            layout="horizontal"
            id="seo-title-separator"
            label="Title Separator"
            helpText="Character(s) placed between the entry title and site name (e.g. | or –)."
          >
            <Input
              id="seo-title-separator"
              value={titleSeparator}
              onChange={(e) => setTitleSeparator(e.target.value)}
              placeholder="|"
              maxLength={10}
              className="max-w-28"
            />
          </FormItemLayout>

          <FormItemLayout
            layout="horizontal"
            id="seo-default-og-image"
            label="Default Social Image"
            helpText="Fallback Open Graph image (1200×630 recommended) when an entry has no featured or OG image."
          >
            <div className="flex flex-wrap items-center gap-3">
              {defaultOgPreviewUrl ? (
                <div className="relative h-16 w-28 overflow-hidden rounded-md border border-border bg-surface-100">
                  <img
                    src={defaultOgPreviewUrl}
                    alt="Default social preview"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-16 w-28 items-center justify-center rounded-md border border-dashed border-border bg-surface-100 text-foreground-lighter">
                  <ImageIcon className="h-5 w-5" />
                </div>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => setMediaPickerOpen(true)}>
                Choose Image
              </Button>
              {defaultOgImageId ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDefaultOgImageId(null);
                    setDefaultOgPreviewUrl(null);
                  }}
                >
                  <X className="mr-1 h-3.5 w-3.5" />
                  Clear
                </Button>
              ) : null}
            </div>
          </FormItemLayout>

          <FormItemLayout
            layout="horizontal"
            id="seo-google-verification"
            label="Google Verification"
            helpText="Content value for the google-site-verification meta tag."
          >
            <Input
              id="seo-google-verification"
              value={googleVerification}
              onChange={(e) => setGoogleVerification(e.target.value)}
              placeholder="e.g. abc123xyz..."
            />
          </FormItemLayout>

          <FormItemLayout
            layout="horizontal"
            id="seo-bing-verification"
            label="Bing Verification"
            helpText="Content value for the msvalidate.01 meta tag."
          >
            <Input
              id="seo-bing-verification"
              value={bingVerification}
              onChange={(e) => setBingVerification(e.target.value)}
              placeholder="e.g. 0123456789ABCDEF..."
            />
          </FormItemLayout>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Crawlers &amp; robots.txt</CardTitle>
          <CardDescription>
            Control AI model training crawlers and specify additional disallowed paths in robots.txt.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <FormItemLayout
            layout="horizontal"
            id="seo-disallow-ai"
            label="Disallow AI Training"
            helpText="Blocks known AI training bots (GPTBot, CCBot, etc.) while keeping search indexing active."
          >
            <div className="flex items-center gap-3">
              <Switch
                id="seo-disallow-ai"
                checked={disallowAiTraining}
                onCheckedChange={(checked) => {
                  setDisallowAiTraining(checked);
                  setCrawlerChanged(true);
                }}
                aria-label="Disallow AI training crawlers"
              />
              <span className="text-13 text-foreground-light">
                {disallowAiTraining ? 'AI training bots blocked (balanced policy)' : 'All bots permitted (open policy)'}
              </span>
            </div>
          </FormItemLayout>

          <FormItemLayout
            layout="horizontal"
            id="seo-disallow-paths"
            label="Custom Disallow Paths"
            helpText="One path prefix per line (e.g. /private/ or /drafts/)."
          >
            <Textarea
              id="seo-disallow-paths"
              value={disallowPathsText}
              onChange={(e) => {
                setDisallowPathsText(e.target.value);
                setCrawlerChanged(true);
              }}
              placeholder="/private/"
              rows={3}
              className="font-mono text-12"
            />
          </FormItemLayout>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Social Profiles</CardTitle>
          <CardDescription>
            Official social handles and profile URLs exposed to your site metadata and templates.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {(
            [
              { key: 'twitter', label: 'X / Twitter', placeholder: '@username or https://x.com/username' },
              { key: 'github', label: 'GitHub', placeholder: 'https://github.com/org' },
              { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/company/name' },
              { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
              { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/page' },
              { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
            ] as const
          ).map(({ key, label, placeholder }) => (
            <FormItemLayout key={key} layout="horizontal" id={`social-${key}`} label={label}>
              <Input
                id={`social-${key}`}
                value={socialLinks[key]}
                onChange={(e) =>
                  setSocialLinks((prev) => ({
                    ...prev,
                    [key]: e.target.value,
                  }))
                }
                placeholder={placeholder}
              />
            </FormItemLayout>
          ))}
        </CardContent>

        <CardFooter className="flex justify-end border-t border-border pt-4">
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? (
              <span className="flex items-center gap-2">
                <Spinner size={14} />
                Saving...
              </span>
            ) : (
              'Save Changes'
            )}
          </Button>
        </CardFooter>
      </Card>

      <MediaPickerModal
        open={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={handleSelectOgMedia}
      />

      {stepUpOpen ? (
        <Suspense fallback={null}>
          <StepUpDialog
            open={stepUpOpen}
            onOpenChange={setStepUpOpen}
            title="Security Step-Up Required"
            description="Updating robots.txt crawler policy requires confirming your credentials."
            onSuccess={handleSave}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
