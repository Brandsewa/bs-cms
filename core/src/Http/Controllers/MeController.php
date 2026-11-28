<?php

declare(strict_types=1);

namespace BsCms\Http\Controllers;

use BsCms\Audit\AuditLogger;
use BsCms\Auth\EmailVerificationService;
use BsCms\Auth\PasswordHasher;
use BsCms\Auth\RecoveryCodes;
use BsCms\Auth\SessionManager;
use BsCms\Auth\TwoFactorService;
use BsCms\Authz\Authorizer;
use BsCms\Authz\PermissionCompiler;
use BsCms\Authz\Subject;
use BsCms\Database\Connection;
use BsCms\Security\Crypto;
use BsCms\Support\Clock;
use BsCms\Support\Json;
use BsCms\Users\UserPresenter;
use BsCms\Users\UserRepository;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Controller for self-management: profile, password, email, 2FA, recovery codes,
 * sessions, compiled permissions, and notification preferences.
 */
class MeController extends BaseController
{
    public function __construct(
        private readonly UserRepository $users,
        private readonly SessionManager $sessions,
        private readonly PasswordHasher $hasher,
        private readonly TwoFactorService $twoFactor,
        private readonly EmailVerificationService $verificationService,
        private readonly AuditLogger $auditLogger,
        private readonly PermissionCompiler $permissionCompiler,
        private readonly Connection $connection,
        private readonly ?Crypto $crypto = null
    ) {
    }

    public function getProfile(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $userId = $actor->onBehalfOf ?? $actor->id;
        $user = $this->users->findById($userId);

        if ($user === null) {
            return $this->problem(404, 'Not Found', 'User profile not found.');
        }

        return $this->json(UserPresenter::present($user));
    }

    public function updateProfile(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $body = $this->getBody($request);

        $allowedFields = ['name', 'locale', 'timezone', 'avatar_media_id'];
        $updates = [];
        $errors = [];

        foreach ($allowedFields as $field) {
            if (array_key_exists($field, $body)) {
                $updates[$field] = $body[$field];
            }
        }

        if (empty($updates)) {
            return $this->problem(422, 'Unprocessable Content', 'No valid profile fields provided for update.');
        }

        if (array_key_exists('name', $updates)) {
            $name = $updates['name'];
            if (!is_string($name) || trim($name) === '') {
                $errors['name'] = ['Name must be a non-empty string.'];
            } elseif (mb_strlen($name) > 190) {
                $errors['name'] = ['Name must not exceed 190 characters.'];
            }
        }

        if (array_key_exists('timezone', $updates)) {
            $tz = $updates['timezone'];
            if (!is_string($tz) || !in_array($tz, \DateTimeZone::listIdentifiers(), true)) {
                $errors['timezone'] = ['Unknown timezone identifier. Must be a valid IANA timezone (e.g. UTC, America/New_York).'];
            }
        }

        if (array_key_exists('locale', $updates)) {
            $locale = $updates['locale'];
            if (!is_string($locale) || !preg_match('/^[a-z]{2}(-[A-Za-z0-9]+)?$/', $locale)) {
                $errors['locale'] = ["Locale must be a valid language code (e.g. 'en', 'en-US')."];
            }
        }

        if (array_key_exists('avatar_media_id', $updates) && $updates['avatar_media_id'] !== null) {
            if (!is_string($updates['avatar_media_id']) || !preg_match('/^[0-9A-HJKMNP-TV-Z]{26}$/', $updates['avatar_media_id'])) {
                $errors['avatar_media_id'] = ['Avatar media ID must be a valid ULID or null.'];
            }
        }

        if (!empty($errors)) {
            return $this->problem(422, 'Validation Error', 'Invalid profile data.', null, $errors);
        }

        $this->users->update($actor->id, $updates);

        $serverParams = $request->getServerParams();
        $ip = isset($serverParams['REMOTE_ADDR']) && is_string($serverParams['REMOTE_ADDR']) ? $serverParams['REMOTE_ADDR'] : null;
        $userAgent = $request->getHeaderLine('User-Agent') ?: null;
        $requestId = (string) ($request->getAttribute('request_id') ?? '');

        $this->auditLogger->record(
            actor: $actor,
            action: 'user.updated',
            subject: new Subject('user', $actor->id),
            summary: 'Updated profile details',
            diff: $updates,
            requestId: $requestId,
            ip: $ip,
            userAgent: $userAgent,
            subjectId: $actor->id
        );

        return $this->json(['status' => 'profile_updated']);
    }

    public function changePassword(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $stepUpError = $this->requireStepUp($request);
        if ($stepUpError !== null) {
            return $stepUpError;
        }

        $actor = $this->getActor($request);
        $body = $this->getBody($request);
        $currentPassword = (string) ($body['current_password'] ?? '');
        $newPassword = (string) ($body['new_password'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            return $this->problem(422, 'Unprocessable Content', 'Current password and new password are required.');
        }

        $user = $this->users->findById($actor->id);
        if ($user === null) {
            return $this->problem(404, 'Not Found', 'User not found.');
        }

        if (!$this->hasher->verify($currentPassword, (string) ($user['password_hash'] ?? ''))) {
            return $this->problem(401, 'Unauthorized', 'Current password is incorrect.');
        }

        $policyError = $this->hasher->validatePolicy($newPassword);
        if ($policyError !== null) {
            return $this->problem(422, 'Unprocessable Content', $policyError);
        }

        $newHash = $this->hasher->hash($newPassword);
        $this->users->update($actor->id, ['password_hash' => $newHash]);

        // Revoke other sessions
        /** @var array<string, mixed>|null $session */
        $session = $request->getAttribute('session');
        $currentSessionId = $session !== null && isset($session['id']) ? (string) $session['id'] : null;
        $this->sessions->revokeAllForUser($actor->id, $currentSessionId);

        $serverParams = $request->getServerParams();
        $ip = isset($serverParams['REMOTE_ADDR']) && is_string($serverParams['REMOTE_ADDR']) ? $serverParams['REMOTE_ADDR'] : null;
        $userAgent = $request->getHeaderLine('User-Agent') ?: null;
        $requestId = (string) ($request->getAttribute('request_id') ?? '');

        $this->auditLogger->record(
            actor: $actor,
            action: 'auth.password_changed',
            subject: new Subject('user', $actor->id),
            summary: 'Changed account password',
            requestId: $requestId,
            ip: $ip,
            userAgent: $userAgent,
            subjectId: $actor->id
        );

        return $this->json(['status' => 'password_changed']);
    }

    public function requestEmailChange(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $stepUpError = $this->requireStepUp($request);
        if ($stepUpError !== null) {
            return $stepUpError;
        }

        $actor = $this->getActor($request);
        $body = $this->getBody($request);
        $newEmail = (string) ($body['new_email'] ?? '');

        if ($newEmail === '' || !filter_var($newEmail, FILTER_VALIDATE_EMAIL)) {
            return $this->problem(422, 'Unprocessable Content', 'A valid new email address is required.');
        }

        try {
            $this->verificationService->sendVerification($actor->id, $newEmail);
            return $this->json([
                'message' => "Verification link sent to '{$newEmail}'.",
            ]);
        } catch (\Throwable $e) {
            return $this->problem(422, 'Unprocessable Content', $e->getMessage());
        }
    }

    public function setup2fa(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        if (!$actor->isUser() || $actor->isAi()) {
            return $this->problem(403, 'Forbidden', 'Only interactive human users can configure 2FA.');
        }

        $user = $this->users->findById($actor->id);
        if ($user === null) {
            return $this->problem(404, 'Not Found', 'User not found.');
        }

        // Modifying or rotating an already-active 2FA enrollment requires fresh step-up auth
        if (!empty($user['totp_enabled_at'])) {
            $stepUpError = $this->requireStepUp($request);
            if ($stepUpError !== null) {
                return $stepUpError;
            }
        }

        $secret = $this->twoFactor->generateSecret();
        $uri = $this->twoFactor->getTotpUri($secret, (string) $user['email']);

        // Store pending secret server-side (encrypted) without silently disabling already-active 2FA
        $storedSecret = $this->crypto !== null ? $this->twoFactor->encryptSecret($secret, $this->crypto) : $secret;
        $updates = ['totp_secret_enc' => $storedSecret];
        if (empty($user['totp_enabled_at'])) {
            $updates['totp_enabled_at'] = null;
        }
        $this->users->update($actor->id, $updates);

        return $this->json([
            'secret' => $secret,
            'otpauth_uri' => $uri,
        ]);
    }

    public function confirm2fa(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        if (!$actor->isUser() || $actor->isAi()) {
            return $this->problem(403, 'Forbidden', 'Only interactive human users can confirm 2FA.');
        }

        $user = $this->users->findById($actor->id);
        if ($user === null) {
            return $this->problem(404, 'Not Found', 'User not found.');
        }

        if (!empty($user['totp_enabled_at'])) {
            $stepUpError = $this->requireStepUp($request);
            if ($stepUpError !== null) {
                return $stepUpError;
            }
        }

        $body = $this->getBody($request);
        $code = (string) ($body['code'] ?? '');

        if ($code === '') {
            return $this->problem(422, 'Unprocessable Content', 'Verification code is required.');
        }

        // Retrieve pending secret strictly from server-side storage (never accept client secret fallback)
        $rawSecret = (string) ($user['totp_secret_enc'] ?? '');
        if ($rawSecret === '') {
            return $this->problem(400, 'Bad Request', 'No pending 2FA setup found. Please initiate 2FA setup first.');
        }

        if ($this->crypto !== null) {
            try {
                $secret = $this->twoFactor->decryptSecret($rawSecret, $this->crypto);
            } catch (\Throwable) {
                return $this->problem(400, 'Bad Request', 'Stored 2FA setup secret is invalid or corrupt. Please restart 2FA setup.');
            }
        } else {
            $secret = $rawSecret;
        }

        $step = $this->twoFactor->verifyCode($secret, $code);
        if ($step === null) {
            return $this->problem(400, 'Bad Request', 'Invalid verification code for the provided secret.');
        }

        // Generate 10 recovery codes
        $rec = new RecoveryCodes();
        $recovery = $rec->generate(10);
        $now = Clock::sql(Clock::now());

        $this->users->update($actor->id, [
            'totp_secret_enc' => $rawSecret,
            'totp_enabled_at' => $now,
            'recovery_codes_hash' => $recovery['hashes'],
        ]);

        $serverParams = $request->getServerParams();
        $ip = isset($serverParams['REMOTE_ADDR']) && is_string($serverParams['REMOTE_ADDR']) ? $serverParams['REMOTE_ADDR'] : null;
        $userAgent = $request->getHeaderLine('User-Agent') ?: null;
        $requestId = (string) ($request->getAttribute('request_id') ?? '');

        $this->auditLogger->record(
            actor: $actor,
            action: 'auth.2fa_enabled',
            subject: new Subject('user', $actor->id),
            summary: 'Enabled two-factor authentication',
            requestId: $requestId,
            ip: $ip,
            userAgent: $userAgent,
            subjectId: $actor->id
        );

        return $this->json([
            'status' => '2fa_enabled',
            'recovery_codes' => $recovery['codes'],
        ]);
    }

    public function disable2fa(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $stepUpError = $this->requireStepUp($request);
        if ($stepUpError !== null) {
            return $stepUpError;
        }

        $actor = $this->getActor($request);

        $this->users->update($actor->id, [
            'totp_secret_enc' => null,
            'totp_enabled_at' => null,
            'recovery_codes_hash' => null,
        ]);

        $serverParams = $request->getServerParams();
        $ip = isset($serverParams['REMOTE_ADDR']) && is_string($serverParams['REMOTE_ADDR']) ? $serverParams['REMOTE_ADDR'] : null;
        $userAgent = $request->getHeaderLine('User-Agent') ?: null;
        $requestId = (string) ($request->getAttribute('request_id') ?? '');

        $this->auditLogger->record(
            actor: $actor,
            action: 'auth.2fa_disabled',
            subject: new Subject('user', $actor->id),
            summary: 'Disabled two-factor authentication',
            requestId: $requestId,
            ip: $ip,
            userAgent: $userAgent,
            subjectId: $actor->id
        );

        return $this->json(['status' => '2fa_disabled']);
    }

    public function regenerateRecoveryCodes(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $stepUpError = $this->requireStepUp($request);
        if ($stepUpError !== null) {
            return $stepUpError;
        }

        $actor = $this->getActor($request);
        $user = $this->users->findById($actor->id);

        if ($user === null || empty($user['totp_enabled_at'])) {
            return $this->problem(400, 'Bad Request', 'Two-factor authentication is not enabled.');
        }

        $rec = new RecoveryCodes();
        $generated = $rec->generate(10);

        $this->users->update($actor->id, [
            'recovery_codes_hash' => $generated['hashes'],
        ]);

        $serverParams = $request->getServerParams();
        $ip = isset($serverParams['REMOTE_ADDR']) && is_string($serverParams['REMOTE_ADDR']) ? $serverParams['REMOTE_ADDR'] : null;
        $userAgent = $request->getHeaderLine('User-Agent') ?: null;
        $requestId = (string) ($request->getAttribute('request_id') ?? '');

        $this->auditLogger->record(
            actor: $actor,
            action: 'auth.recovery_codes_regenerated',
            subject: new Subject('user', $actor->id),
            summary: 'Regenerated 2FA recovery codes',
            requestId: $requestId,
            ip: $ip,
            userAgent: $userAgent,
            subjectId: $actor->id
        );

        return $this->json([
            'status' => 'recovery_codes_regenerated',
            'recovery_codes' => $generated['codes'],
        ]);
    }

    public function getSessions(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $sessions = $this->sessions->listActiveForUser($actor->id);

        /** @var array<string, mixed>|null $currentSession */
        $currentSession = $request->getAttribute('session');
        $currentId = $currentSession !== null && isset($currentSession['id']) ? $currentSession['id'] : null;

        foreach ($sessions as &$s) {
            $s['is_current'] = $s['id'] === $currentId;
        }

        return $this->json(['items' => $sessions]);
    }

    public function revokeSession(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $sessionId = (string) $request->getAttribute('id', '');

        // Verify session belongs to user
        $sessions = $this->sessions->listActiveForUser($actor->id);
        $owns = false;
        foreach ($sessions as $s) {
            if ($s['id'] === $sessionId) {
                $owns = true;
                break;
            }
        }

        if (!$owns) {
            return $this->problem(404, 'Not Found', 'Session not found.');
        }

        $this->sessions->revoke($sessionId);

        return $this->json(['status' => 'session_revoked']);
    }

    public function getPermissions(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $compiled = $this->permissionCompiler->compile($actor->roleIds);
        $permissions = array_map(fn ($p) => $p->toArray(), $compiled);

        return $this->json([
            'actor_id' => $actor->id,
            'role_ids' => $actor->roleIds,
            'permissions' => $permissions,
        ]);
    }

    public function getNotificationPreferences(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $settingsTable = $this->connection->prefixTable('settings');
        $stmt = $this->connection->getPdo()->prepare(
            "SELECT `value` FROM `{$settingsTable}` WHERE `handle` = ?"
        );
        $stmt->execute(["user_notif_prefs:{$actor->id}"]);
        $val = $stmt->fetchColumn();

        $prefs = is_string($val) ? Json::decode($val) : [
            'email_on_login' => true,
            'email_on_role_change' => true,
            'in_app_system_alerts' => true,
        ];

        return $this->json(['preferences' => $prefs]);
    }

    public function updateNotificationPreferences(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $body = $this->getBody($request);
        $preferences = (array) ($body['preferences'] ?? $body);

        $allowedKeys = [
            'email_on_login',
            'email_on_role_change',
            'in_app_system_alerts',
            'email_security_alerts',
            'email_publish_digest',
        ];

        $validatedPrefs = [];
        $errors = [];

        foreach ($preferences as $key => $val) {
            if (!in_array($key, $allowedKeys, true)) {
                $errors["preferences.{$key}"] = ["Unknown notification preference '{$key}'."];
                continue;
            }
            if (!is_bool($val)) {
                $errors["preferences.{$key}"] = ["Preference '{$key}' must be a boolean."];
                continue;
            }
            $validatedPrefs[$key] = $val;
        }

        if (!empty($errors)) {
            return $this->problem(422, 'Validation Error', 'Invalid notification preferences.', null, $errors);
        }

        // Merge with existing preferences so partial updates do not wipe other settings
        $settingsTable = $this->connection->prefixTable('settings');
        $existingStmt = $this->connection->getPdo()->prepare(
            "SELECT `value` FROM `{$settingsTable}` WHERE `handle` = ?"
        );
        $existingStmt->execute(["user_notif_prefs:{$actor->id}"]);
        $existingVal = $existingStmt->fetchColumn();
        $currentPrefs = is_string($existingVal) ? Json::decode($existingVal) : [
            'email_on_login' => true,
            'email_on_role_change' => true,
            'in_app_system_alerts' => true,
        ];
        $mergedPrefs = array_merge($currentPrefs, $validatedPrefs);

        $now = Clock::sql(Clock::now());

        $stmt = $this->connection->getPdo()->prepare(
            "INSERT INTO `{$settingsTable}` (`handle`, `value`, `is_secret`, `updated_at`, `updated_by`)
             VALUES (?, ?, 0, ?, ?)
             ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), `updated_at` = VALUES(`updated_at`), `updated_by` = VALUES(`updated_by`)"
        );
        $stmt->execute([
            "user_notif_prefs:{$actor->id}",
            Json::encode($mergedPrefs),
            $now,
            $actor->id,
        ]);

        return $this->json(['status' => 'preferences_updated', 'preferences' => $mergedPrefs]);
    }

    public function getPreferences(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $actor = $this->getActor($request);
        $settingsTable = $this->connection->prefixTable('settings');
        $stmt = $this->connection->getPdo()->prepare(
            "SELECT `value` FROM `{$settingsTable}` WHERE `handle` = ?"
        );
        $stmt->execute(["user_prefs:{$actor->id}"]);
        $val = $stmt->fetchColumn();

        $defaults = [
            'theme' => 'system',
            'density' => 'comfortable',
            'locale' => 'en',
        ];

        $prefs = is_string($val) ? array_merge($defaults, Json::decode($val)) : $defaults;

        return $this->json($prefs);
    }

    public function updatePreferences(ServerRequestInterface $request): ResponseInterface
    {
        $authError = $this->requireAuth($request);
        if ($authError !== null) {
            return $authError;
        }

        $bodyRaw = (string) $request->getBody();
        if (strlen($bodyRaw) > 4096) {
            return $this->problem(413, 'Payload Too Large', 'User preferences payload must not exceed 4 KB.');
        }

        $actor = $this->getActor($request);
        $body = $this->getBody($request);

        // Strict allow-list of preference keys
        $allowedKeys = ['theme', 'density', 'locale'];
        $errors = [];
        foreach (array_keys($body) as $key) {
            if (!in_array($key, $allowedKeys, true)) {
                $errors["/{$key}"] = ["Unknown preference '{$key}'. Allowed preferences are: " . implode(', ', $allowedKeys) . "."];
            }
        }

        // Validate specific well-known keys if provided
        if (array_key_exists('theme', $body)) {
            $allowedThemes = ['light', 'dark', 'system'];
            if (!is_string($body['theme']) || !in_array($body['theme'], $allowedThemes, true)) {
                $errors['/theme'] = ["Theme must be one of: " . implode(', ', $allowedThemes) . "."];
            }
        }

        if (array_key_exists('density', $body)) {
            $allowedDensities = ['compact', 'comfortable', 'spacious'];
            if (!is_string($body['density']) || !in_array($body['density'], $allowedDensities, true)) {
                $errors['/density'] = ["Density must be one of: " . implode(', ', $allowedDensities) . "."];
            }
        }

        if (array_key_exists('locale', $body)) {
            if (!is_string($body['locale']) || !preg_match('/^[a-z]{2}(-[A-Za-z0-9]+)?$/', $body['locale'])) {
                $errors['/locale'] = ["Locale must be a valid language code (e.g. 'en', 'en-US')."];
            }
        }

        if (!empty($errors)) {
            return $this->problem(422, 'Validation Error', 'Invalid preference values.', null, $errors);
        }

        // Fetch existing
        $settingsTable = $this->connection->prefixTable('settings');
        $stmt = $this->connection->getPdo()->prepare(
            "SELECT `value` FROM `{$settingsTable}` WHERE `handle` = ?"
        );
        $stmt->execute(["user_prefs:{$actor->id}"]);
        $val = $stmt->fetchColumn();

        $defaults = [
            'theme' => 'system',
            'density' => 'comfortable',
            'locale' => 'en',
        ];
        $current = is_string($val) ? array_merge($defaults, Json::decode($val)) : $defaults;
        $merged = array_merge($current, $body);

        $now = Clock::sql(Clock::now());
        $upsertStmt = $this->connection->getPdo()->prepare(
            "INSERT INTO `{$settingsTable}` (`handle`, `value`, `is_secret`, `updated_at`, `updated_by`)
             VALUES (?, ?, 0, ?, ?)
             ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), `updated_at` = VALUES(`updated_at`), `updated_by` = VALUES(`updated_by`)"
        );
        $upsertStmt->execute([
            "user_prefs:{$actor->id}",
            Json::encode($merged),
            $now,
            $actor->id,
        ]);

        return $this->json($merged);
    }
}
