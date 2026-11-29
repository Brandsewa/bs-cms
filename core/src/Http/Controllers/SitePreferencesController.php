<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers;

use BsCms\Audit\AuditLogger;
use BsCms\Authz\Authorizer;
use BsCms\Authz\Subject;
use BsCms\Settings\SettingsRepository;
use DateTimeZone;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Lightweight controller for Reading/Locale defaults and Global SEO & Social settings
 * stored in the `settings` table via SettingsRepository.
 */
final class SitePreferencesController extends BaseController
{
    public const READING_KEY = 'reading_settings';
    public const SEO_SOCIAL_KEY = 'seo_social_settings';

    public const READING_DEFAULTS = [
        'posts_per_page' => 10,
        'date_format' => 'MMMM d, yyyy',
        'timezone' => 'UTC',
    ];

    private const ALLOWED_DATE_FORMATS = [
        'MMMM d, yyyy',
        'MMM d, yyyy',
        'yyyy-MM-dd',
        'dd/MM/yyyy',
        'MM/dd/yyyy',
    ];

    public const SEO_SOCIAL_DEFAULTS = [
        'title_separator' => '|',
        'default_og_image_id' => null,
        'google_verification' => '',
        'bing_verification' => '',
        'social_links' => [
            'twitter' => '',
            'github' => '',
            'facebook' => '',
            'instagram' => '',
            'linkedin' => '',
            'youtube' => '',
        ],
    ];

    private const SOCIAL_KEYS = ['twitter', 'github', 'facebook', 'instagram', 'linkedin', 'youtube'];

    public function __construct(
        private readonly SettingsRepository $settings,
        private readonly Authorizer $authorizer,
        private readonly ?AuditLogger $auditLogger = null
    ) {
    }

    public function getReading(ServerRequestInterface $request): ResponseInterface
    {
        $perm = $this->requirePermission($this->authorizer, $request, 'read', new Subject('settings', 'general'));
        if ($perm !== null) {
            return $perm;
        }

        $saved = $this->settings->get(self::READING_KEY, []);
        $merged = array_merge(self::READING_DEFAULTS, is_array($saved) ? $saved : []);

        return $this->json($merged);
    }

    public function updateReading(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->getActor($request);
        $perm = $this->requirePermission($this->authorizer, $request, 'update', new Subject('settings', 'general'));
        if ($perm !== null) {
            return $perm;
        }

        $body = $this->getBody($request);
        $saved = $this->settings->get(self::READING_KEY, []);
        $current = array_merge(self::READING_DEFAULTS, is_array($saved) ? $saved : []);
        $errors = [];

        if (array_key_exists('posts_per_page', $body)) {
            $raw = $body['posts_per_page'];
            if (!is_numeric($raw) || (int) $raw < 1 || (int) $raw > 100) {
                $errors['posts_per_page'][] = 'Posts per page must be an integer between 1 and 100.';
            } else {
                $current['posts_per_page'] = (int) $raw;
            }
        }

        if (array_key_exists('date_format', $body)) {
            $fmt = trim((string) $body['date_format']);
            if (!in_array($fmt, self::ALLOWED_DATE_FORMATS, true)) {
                $errors['date_format'][] = 'Invalid date format selection.';
            } else {
                $current['date_format'] = $fmt;
            }
        }

        if (array_key_exists('timezone', $body)) {
            $tz = trim((string) $body['timezone']);
            if ($tz === '' || !in_array($tz, DateTimeZone::listIdentifiers(), true)) {
                $errors['timezone'][] = 'Timezone must be a valid IANA timezone identifier (e.g. UTC, America/New_York).';
            } else {
                $current['timezone'] = $tz;
            }
        }

        if ($errors !== []) {
            return $this->problem(422, 'Validation Error', 'Invalid reading settings.', ['errors' => $errors]);
        }

        $this->settings->set(self::READING_KEY, $current, false, $actor->id);
        $this->audit($request, 'settings.reading_updated', 'general', 'Updated reading & locale defaults', $current);

        return $this->json($current);
    }

    public function getSeoSocial(ServerRequestInterface $request): ResponseInterface
    {
        $perm = $this->requirePermission($this->authorizer, $request, 'read', new Subject('settings', 'seo'));
        if ($perm !== null) {
            return $perm;
        }

        $saved = $this->settings->get(self::SEO_SOCIAL_KEY, []);
        $merged = array_merge(self::SEO_SOCIAL_DEFAULTS, is_array($saved) ? $saved : []);
        $merged['social_links'] = array_merge(
            self::SEO_SOCIAL_DEFAULTS['social_links'],
            is_array($merged['social_links'] ?? null) ? $merged['social_links'] : []
        );

        return $this->json($merged);
    }

    public function updateSeoSocial(ServerRequestInterface $request): ResponseInterface
    {
        $actor = $this->getActor($request);
        $perm = $this->requirePermission($this->authorizer, $request, 'update', new Subject('settings', 'seo'));
        if ($perm !== null) {
            return $perm;
        }

        $body = $this->getBody($request);
        $saved = $this->settings->get(self::SEO_SOCIAL_KEY, []);
        $current = array_merge(self::SEO_SOCIAL_DEFAULTS, is_array($saved) ? $saved : []);
        $current['social_links'] = array_merge(
            self::SEO_SOCIAL_DEFAULTS['social_links'],
            is_array($current['social_links'] ?? null) ? $current['social_links'] : []
        );
        $errors = [];

        if (array_key_exists('title_separator', $body)) {
            $sep = trim((string) $body['title_separator']);
            if (mb_strlen($sep) > 10) {
                $errors['title_separator'][] = 'Title separator cannot exceed 10 characters.';
            } else {
                $current['title_separator'] = $sep !== '' ? $sep : '|';
            }
        }

        if (array_key_exists('default_og_image_id', $body)) {
            $imgId = $body['default_og_image_id'];
            $current['default_og_image_id'] = ($imgId === null || trim((string) $imgId) === '')
                ? null
                : trim((string) $imgId);
        }

        foreach (['google_verification', 'bing_verification'] as $field) {
            if (array_key_exists($field, $body)) {
                $val = trim((string) $body[$field]);
                if (mb_strlen($val) > 128) {
                    $errors[$field][] = 'Verification token cannot exceed 128 characters.';
                } else {
                    $current[$field] = $val;
                }
            }
        }

        if (array_key_exists('social_links', $body) && is_array($body['social_links'])) {
            foreach (self::SOCIAL_KEYS as $key) {
                if (array_key_exists($key, $body['social_links'])) {
                    $val = trim((string) $body['social_links'][$key]);
                    if (mb_strlen($val) > 255) {
                        $errors["social_links.{$key}"][] = 'Social link/handle cannot exceed 255 characters.';
                    } else {
                        $current['social_links'][$key] = $val;
                    }
                }
            }
        }

        if ($errors !== []) {
            return $this->problem(422, 'Validation Error', 'Invalid SEO & social settings.', ['errors' => $errors]);
        }

        $this->settings->set(self::SEO_SOCIAL_KEY, $current, false, $actor->id);
        $this->audit($request, 'settings.seo_social_updated', 'seo', 'Updated global SEO & social settings', $current);

        return $this->json($current);
    }

    /**
     * @param array<string, mixed> $after
     */
    private function audit(
        ServerRequestInterface $request,
        string $action,
        string $subjectId,
        string $summary,
        array $after
    ): void {
        if ($this->auditLogger === null) {
            return;
        }

        $this->auditLogger->record(
            actor: $this->getActor($request),
            action: $action,
            subject: new Subject('settings', $subjectId),
            summary: $summary,
            diff: ['after' => $after],
            requestId: (string) $request->getAttribute('request_id', ''),
            ip: $request->getServerParams()['REMOTE_ADDR'] ?? null,
            userAgent: $request->getHeaderLine('User-Agent') ?: null
        );
    }
}
