<?php

declare(strict_types=1);

namespace BsCms\Install;

/**
 * Views for the web installer: a four-screen wizard (requirements, site and database,
 * owner account, finish). All markup is self-contained (no external assets) and every
 * value is escaped here, so callers pass plain strings.
 */
final class InstallerViews
{
    private const STEPS = ['Requirements', 'Site & Database', 'Owner Account', 'Finish'];

    /**
     * @param int $step 1..4 (active step)
     * @param string $content Pre-escaped inner HTML
     */
    public static function shell(int $step, string $title, string $content, string $lead = ''): string
    {
        $items = '';
        foreach (self::STEPS as $idx => $label) {
            $n = $idx + 1;
            $state = $n < $step ? 'done' : ($n === $step ? 'active' : 'upcoming');
            $items .= '<li class="step ' . $state . '"' . ($n === $step ? ' aria-current="step"' : '') . '>'
                . '<span class="dot">' . ($n < $step ? '&#10003;' : (string) $n) . '</span>'
                . '<span class="lbl">' . self::e($label) . '</span></li>';
        }

        return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            . '<meta name="viewport" content="width=device-width, initial-scale=1">'
            . '<title>' . self::e($title) . ' — BS CMS Setup</title>'
            . '<meta name="robots" content="noindex, nofollow">'
            . '<style>' . self::css() . '</style>'
            . '</head><body><div class="wrap">'
            . '<header class="brand"><span class="mark" aria-hidden="true">BS</span><div><span class="bname">BS CMS</span><span class="btag">Setup</span></div>'
            . '<span class="count">Step ' . $step . ' of ' . count(self::STEPS) . '</span></header>'
            . '<nav aria-label="Setup progress"><ol class="stepper">' . $items . '</ol></nav>'
            . '<main class="card"><h1>' . self::e($title) . '</h1>'
            . ($lead !== '' ? '<p class="lead">' . self::e($lead) . '</p>' : '')
            . $content
            . '</main>'
            . '<footer class="foot">Your credentials are stored on this server only and never shown again.</footer>'
            . '</div><script>' . self::js() . '</script></body></html>';
    }

    /**
     * Screen 1.
     *
     * @param array<string, mixed> $checks Result of Requirements::check()
     */
    public static function requirements(array $checks): string
    {
        $core = [
            self::row($checks['php_version']['status'], 'PHP ' . $checks['php_version']['current'], 'Needs 8.2 or newer', $checks['php_version']['hint']),
            self::row($checks['storage_writable']['status'], 'Storage folder', $checks['storage_writable']['writable'] ? 'Writable' : 'Not writable', $checks['storage_writable']['hint']),
            self::row($checks['https']['status'], 'HTTPS', $checks['https']['enabled'] ? 'Secure connection' : 'Not secure', $checks['https']['hint']),
            self::row($checks['image_driver']['status'], 'Image processing', (string) $checks['image_driver']['driver'], $checks['image_driver']['hint']),
            self::row($checks['memory_limit']['status'], 'Memory limit', (string) $checks['memory_limit']['current'], $checks['memory_limit']['hint']),
        ];

        $required = '';
        $optional = '';
        $problems = '';
        foreach ($checks['extensions'] as $name => $ext) {
            $chip = '<li class="chip ' . self::e($ext['status']) . '">' . self::icon($ext['status']) . self::e((string) $name) . '</li>';
            if ($ext['required']) {
                $required .= $chip;
            } else {
                $optional .= $chip;
            }
            if ($ext['required'] && !$ext['loaded']) {
                $problems .= self::row('fail', 'Extension ' . $name, 'Missing', $ext['hint']);
            }
        }

        $banner = $checks['can_install']
            ? '<div class="alert ok" role="status"><strong>Your server is ready</strong>Everything BS CMS needs is available.</div>'
            : '<div class="alert error" role="alert"><strong>Requirements not met</strong>Fix the items marked below, then check again.</div>';

        $action = $checks['can_install']
            ? '<a class="btn" href="/install/database">Continue &rarr;</a>'
            : '<a class="btn" href="/install">Check again</a>';

        return self::shell(
            1,
            'System Requirements',
            $banner
            . '<h2>Server</h2><ul class="rows">' . implode('', $core) . $problems . '</ul>'
            . '<h2>Required PHP extensions</h2><ul class="chips">' . $required . '</ul>'
            . '<h2>Optional, for better performance</h2><ul class="chips">' . $optional . '</ul>'
            . '<div class="actions">' . $action . '</div>',
            'A quick check that this server can run BS CMS.'
        );
    }

    /**
     * Screen 2.
     *
     * @param array<string, string> $values
     * @param array{path: string, type: string, warning: ?string} $cliPhp
     */
    public static function database(string $csrf, array $values, array $cliPhp, string $error = '', string $errorHint = ''): string
    {
        $alert = $error === '' ? '' : '<div class="alert error" role="alert"><strong>' . self::e($error) . '</strong>' . self::e($errorHint) . '</div>';

        $form = '<form method="POST" action="/install/database" data-busy="Checking the connection…">'
            . self::hidden('_csrf', $csrf)
            . '<fieldset><legend>Your site</legend>'
            . self::field('site_url', 'Site URL (Admin & API Base)', $values['site_url'], 'type="url" required autocomplete="url"', 'The address people will use to visit your site.')
            . '</fieldset>'
            . '<fieldset><legend>Database</legend>'
            . '<p class="note">Create an empty MySQL or MariaDB database in your hosting panel, then enter its details.</p>'
            . '<div class="grid">'
            . self::field('db_name', 'Database name', $values['db_name'], 'required autocomplete="off" spellcheck="false"')
            . self::field('db_user', 'Database user', $values['db_user'], 'required autocomplete="off" spellcheck="false"')
            . '</div>'
            . self::password('db_password', 'Database password', 'autocomplete="off"')
            . self::field('db_host', 'Database host', $values['db_host'], 'required spellcheck="false"', 'Often "localhost" or "127.0.0.1". Your host\'s panel shows it.')
            . '</fieldset>'
            . '<details><summary>Advanced settings</summary><div class="grid">'
            . self::field('db_port', 'Port', $values['db_port'], 'type="number" min="1" max="65535" required')
            . self::field('db_prefix', 'Table prefix', $values['db_prefix'], 'required spellcheck="false"')
            . '</div>'
            . self::field('cli_php', 'Command-line PHP path', $values['cli_php'], 'spellcheck="false"', $cliPhp['warning'] ?? 'Detected automatically; used for scheduled jobs.')
            . '</details>'
            . '<div class="actions"><a class="btn ghost" href="/install">&larr; Back</a>'
            . '<button type="submit" class="btn">Test connection &amp; continue &rarr;</button></div>'
            . '</form>';

        return self::shell(2, 'Site & Database Configuration', $alert . $form, 'Tell BS CMS where your site lives and where to keep its content.');
    }

    /**
     * Screen 3.
     *
     * @param array<string, string> $summary label => value
     */
    public static function owner(string $csrf, string $name, string $email, array $summary = [], string $error = ''): string
    {
        $alert = $error === '' ? '' : '<div class="alert error" role="alert"><strong>Please check your details</strong>' . self::e($error) . '</div>';

        $facts = '';
        foreach ($summary as $label => $value) {
            $facts .= '<div><dt>' . self::e($label) . '</dt><dd>' . self::e($value) . '</dd></div>';
        }
        if ($facts !== '') {
            $facts = '<div class="alert ok" role="status"><strong>Database connected</strong><dl>' . $facts . '</dl></div>';
        }

        $form = '<form method="POST" action="/install/execute" data-busy="Installing, this can take a minute…">'
            . self::hidden('_csrf', $csrf)
            . '<div class="grid">'
            . self::field('owner_name', 'Your name', $name, 'required autocomplete="name"')
            . self::field('owner_email', 'Email', $email, 'type="email" required autocomplete="email"', 'You will sign in with this.')
            . '</div>'
            . self::password('owner_password', 'Password', 'required minlength="12" maxlength="256" autocomplete="new-password"')
            . '<div class="meter" aria-hidden="true"><span></span></div>'
            . '<p class="hint" id="strength" aria-live="polite">At least 12 characters. A few unrelated words works well.</p>'
            . self::password('owner_password_confirm', 'Confirm password', 'required autocomplete="new-password"')
            . '<div class="actions"><a class="btn ghost" href="/install/database">&larr; Back</a>'
            . '<button type="submit" class="btn">Install BS CMS</button></div>'
            . '</form>';

        return self::shell(3, 'Create Owner Account', $facts . $alert . $form, 'The owner has full control of the site.');
    }

    /** Screen 4. */
    public static function finish(string $email, string $cronLine): string
    {
        $content = '<div class="hero"><div class="big" aria-hidden="true">&#10003;</div>'
            . '<p class="done">BS CMS is installed and ready.</p>'
            . '<p class="note">Sign in as <strong>' . self::e($email) . '</strong>.</p>'
            . '<a class="btn" href="/admin">Go to the dashboard &rarr;</a></div>'
            . '<h2>Two things to do next</h2>'
            . '<h3>1. Schedule background jobs</h3>'
            . '<p class="note">In your hosting panel, add this cron job to run every minute.</p>'
            . '<pre id="cronline">' . self::e($cronLine) . '</pre>'
            . '<button type="button" class="btn ghost small" data-copy="cronline">Copy command</button>'
            . '<h3>2. Set up email</h3>'
            . '<p class="note">Add your SMTP details in Settings &rarr; Email so the site can send messages. Email verification waits until then.</p>';

        return self::shell(4, 'Installation Complete', $content);
    }

    /** @param string $messageHtml Pre-escaped */
    public static function errorPage(string $title, string $messageHtml, string $backTo = '/install', int $step = 2, string $action = 'Try again'): string
    {
        $content = '<div class="alert error" role="alert">' . $messageHtml . '</div>'
            . '<div class="actions"><a class="btn" href="' . self::e($backTo) . '">' . self::e($action) . '</a></div>';

        return self::shell($step, $title, $content);
    }

    private static function e(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    }

    private static function hidden(string $name, string $value): string
    {
        return '<input type="hidden" name="' . $name . '" value="' . self::e($value) . '">';
    }

    private static function field(string $name, string $label, string $value, string $attributes = '', string $hint = ''): string
    {
        $describedBy = $hint === '' ? '' : ' aria-describedby="' . $name . '-hint"';

        return '<div class="field"><label for="' . $name . '">' . self::e($label) . '</label>'
            . '<input id="' . $name . '" name="' . $name . '" value="' . self::e($value) . '" ' . $attributes . $describedBy . '>'
            . ($hint === '' ? '' : '<p class="hint" id="' . $name . '-hint">' . self::e($hint) . '</p>')
            . '</div>';
    }

    private static function password(string $name, string $label, string $attributes): string
    {
        return '<div class="field"><label for="' . $name . '">' . self::e($label) . '</label>'
            . '<div class="reveal"><input type="password" id="' . $name . '" name="' . $name . '" ' . $attributes . '>'
            . '<button type="button" data-reveal="' . $name . '" aria-pressed="false" aria-label="Show ' . self::e(strtolower($label)) . '">Show</button></div></div>';
    }

    private static function icon(string $status): string
    {
        [$mark, $word] = match ($status) {
            'pass' => ['&#10003;', 'Passed'],
            'warn' => ['!', 'Warning'],
            default => ['&#10007;', 'Failed'],
        };

        return '<span class="st ' . self::e($status) . '" aria-hidden="true">' . $mark . '</span><span class="sr">' . $word . ': </span>';
    }

    private static function row(string $status, string $label, string $value, ?string $hint): string
    {
        return '<li>' . self::icon($status) . '<div><span class="k">' . self::e($label) . '</span>'
            . ($hint === null ? '' : '<p class="hint">' . self::e($hint) . '</p>')
            . '</div><span class="v">' . self::e($value) . '</span></li>';
    }

    private static function js(): string
    {
        return <<<'JS'
document.querySelectorAll('[data-reveal]').forEach(function (b) {
  b.addEventListener('click', function () {
    var input = document.getElementById(b.dataset.reveal), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    b.textContent = show ? 'Hide' : 'Show';
    b.setAttribute('aria-pressed', String(show));
  });
});
var pwd = document.getElementById('owner_password'), again = document.getElementById('owner_password_confirm');
if (pwd) {
  var bar = document.querySelector('.meter span'), note = document.getElementById('strength');
  var match = function () { again.setCustomValidity(again.value && again.value !== pwd.value ? 'The passwords do not match.' : ''); };
  pwd.addEventListener('input', function () {
    var n = pwd.value.length;
    bar.style.width = Math.min(100, n * 5) + '%';
    bar.className = n < 12 ? 'weak' : n < 16 ? 'fair' : 'strong';
    note.textContent = n === 0 ? 'At least 12 characters. A few unrelated words works well.'
      : n < 12 ? (12 - n) + ' more characters needed.' : n < 16 ? 'Good. Longer is stronger.' : 'Strong length.';
    match();
  });
  again.addEventListener('input', match);
}
document.querySelectorAll('form[data-busy]').forEach(function (f) {
  var b = f.querySelector('button[type=submit]'), label = b.innerHTML;
  f.addEventListener('submit', function () {
    b.disabled = true;
    b.innerHTML = '<span class="spin"></span> ' + f.dataset.busy;
  });
  window.addEventListener('pageshow', function () { b.disabled = false; b.innerHTML = label; });
});
document.querySelectorAll('[data-copy]').forEach(function (b) {
  b.addEventListener('click', function () {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent).then(function () {
      b.textContent = 'Copied';
      setTimeout(function () { b.textContent = 'Copy command'; }, 2000);
    });
  });
});
JS;
    }

    private static function css(): string
    {
        return <<<'CSS'
:root {
  color-scheme: light dark;
  --bg: #f4f6fb; --card: #fff; --field: #fff; --border: #d8deea; --edge: #8b95a9;
  --text: #121a2b; --muted: #55607a; --primary: #1d5fd6; --primary-h: #174eb2; --on-primary: #fff;
  --ok: #0b6e4f; --ok-bg: #e6f6ef; --warn: #8a5300; --warn-bg: #fdf2dd; --err: #b3261e; --err-bg: #fdeceb;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b1220; --card: #141c2b; --field: #0f1725; --border: #26344a; --edge: #5b6b85;
    --text: #e8ecf4; --muted: #a2adc2; --primary: #6aa3ff; --primary-h: #8ab8ff; --on-primary: #08101f;
    --ok: #4ade9f; --ok-bg: #10291f; --warn: #fbc553; --warn-bg: #2c2210; --err: #ff8d86; --err-bg: #33191a;
  }
}
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.55 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: var(--bg); color: var(--text); }
.wrap { max-width: 640px; margin: 0 auto; padding: 32px 16px 48px; }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }
.mark { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; background: var(--primary); color: var(--on-primary); font-weight: 700; }
.bname { display: block; font-weight: 700; line-height: 1.2; }
.btag, .count { color: var(--muted); font-size: .85rem; }
.count { margin-left: auto; }
.stepper { list-style: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 0 0 20px; padding: 0; }
.step { border-top: 4px solid var(--border); padding-top: 8px; font-size: .8rem; color: var(--muted); display: flex; gap: 6px; align-items: baseline; }
.step.done { border-color: var(--ok); }
.step.active { border-color: var(--primary); color: var(--text); font-weight: 600; }
.card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 32px; box-shadow: 0 10px 30px rgba(10, 20, 45, .07); }
h1 { font-size: 1.5rem; margin: 0; line-height: 1.3; }
h2 { font-size: 1rem; margin: 28px 0 10px; }
h3 { font-size: .95rem; margin: 20px 0 4px; }
.lead { color: var(--muted); margin: 6px 0 24px; }
h1 + .alert, h1 + form { margin-top: 20px; }
.note { color: var(--muted); font-size: .9rem; margin: 0 0 12px; }
.hint { color: var(--muted); font-size: .82rem; margin: 4px 0 0; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.alert { border-radius: 10px; padding: 14px 16px; margin-bottom: 20px; font-size: .92rem; border: 1px solid; overflow-wrap: anywhere; }
.alert strong { display: block; }
.alert.ok { background: var(--ok-bg); border-color: var(--ok); }
.alert.error { background: var(--err-bg); border-color: var(--err); }
dl { margin: 8px 0 0; } dl div { display: flex; gap: 12px; } dt { color: var(--muted); min-width: 80px; } dd { margin: 0; }
.rows, .chips { list-style: none; margin: 0; padding: 0; }
.rows { border: 1px solid var(--border); border-radius: 10px; }
.rows li { display: flex; gap: 10px; align-items: flex-start; padding: 10px 14px; border-top: 1px solid var(--border); font-size: .92rem; }
.rows li:first-child { border-top: 0; }
.rows li > div { flex: 1; }
.rows .v { color: var(--muted); text-align: right; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: flex; align-items: center; gap: 6px; border: 1px solid var(--border); border-radius: 999px; padding: 4px 12px 4px 6px; font-size: .85rem; }
.st { width: 20px; height: 20px; flex-shrink: 0; border-radius: 50%; display: inline-grid; place-items: center; font-size: .72rem; font-weight: 700; }
.st.pass { background: var(--ok-bg); color: var(--ok); }
.st.warn { background: var(--warn-bg); color: var(--warn); }
.st.fail { background: var(--err-bg); color: var(--err); }
fieldset { border: 0; margin: 0 0 20px; padding: 0; min-width: 0; }
legend { font-weight: 600; padding: 0; margin-bottom: 8px; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.field { margin-bottom: 16px; }
label { display: block; font-size: .88rem; font-weight: 500; margin-bottom: 4px; }
input { width: 100%; min-height: 44px; padding: 8px 12px; font: inherit; background: var(--field); color: var(--text); border: 1px solid var(--edge); border-radius: 8px; }
:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
.reveal { display: flex; gap: 8px; }
.reveal button { min-width: 64px; font: inherit; font-size: .85rem; background: transparent; color: var(--text); border: 1px solid var(--edge); border-radius: 8px; cursor: pointer; }
details { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
summary { cursor: pointer; font-weight: 500; font-size: .9rem; }
details[open] summary { margin-bottom: 12px; }
.meter { height: 6px; background: var(--border); border-radius: 3px; margin-top: -8px; overflow: hidden; }
.meter span { display: block; height: 100%; width: 0; }
.meter .weak { background: var(--err); } .meter .fair { background: var(--warn); } .meter .strong { background: var(--ok); }
#strength { margin-bottom: 16px; }
.actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
.actions .ghost { margin-right: auto; }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 8px 22px; font: inherit; font-weight: 600; background: var(--primary); color: var(--on-primary); border: 1px solid var(--primary); border-radius: 8px; text-decoration: none; cursor: pointer; }
.btn:hover { background: var(--primary-h); }
.btn.ghost { background: transparent; color: var(--text); border-color: var(--edge); }
.btn.small { min-height: 36px; font-size: .85rem; }
.btn[disabled] { opacity: .7; cursor: progress; }
.hero { text-align: center; padding: 12px 0 8px; }
.big { width: 72px; height: 72px; margin: 0 auto 12px; border-radius: 50%; display: grid; place-items: center; font-size: 2rem; background: var(--ok-bg); color: var(--ok); }
.done { font-size: 1.15rem; font-weight: 600; margin: 0 0 4px; }
pre { background: var(--field); border: 1px solid var(--border); border-radius: 8px; padding: 14px; font-size: .82rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.foot { text-align: center; color: var(--muted); font-size: .8rem; margin-top: 24px; }
.spin { width: 16px; height: 16px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (max-width: 560px) {
  .card { padding: 20px 16px; }
  .grid { grid-template-columns: 1fr; }
  .step .lbl { display: none; }
}
@media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
CSS;
    }
}
