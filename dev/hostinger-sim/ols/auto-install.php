<?php

declare(strict_types=1);

// dev/hostinger-sim/ols/auto-install.php: Automates database install & test user setup.

$url = $argv[1] ?? 'http://127.0.0.1';
$siteUrl = $argv[2] ?? $url;
$dbHost = $argv[3] ?? 'db';
$dbPort = $argv[4] ?? '3306';
$dbName = $argv[5] ?? 'bs_cms';
$dbUser = $argv[6] ?? 'bs_user';
$dbPass = $argv[7] ?? 'bs_password';

echo "=== Automating BS CMS Web Installation against {$url} (site_url: {$siteUrl}) ===\n";

// The installer binds its CSRF token to a `bs_install_csrf` cookie, so keep a cookie jar across requests.
$cookieJar = tempnam(sys_get_temp_dir(), 'bs_install_cookies_');

function request(string $method, string $targetUrl, array $data = []): array {
    global $cookieJar;
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_COOKIEJAR, $cookieJar);
    curl_setopt($ch, CURLOPT_COOKIEFILE, $cookieJar);
    curl_setopt($ch, CURLOPT_URL, $targetUrl);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HEADER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    if (!empty($data)) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($data));
    }
    $res = curl_exec($ch);
    if (!is_string($res)) {
        // No HTTP response at all (e.g. the web server is still restarting).
        $error = curl_error($ch);
        curl_close($ch);
        return ['status' => 0, 'headers' => '', 'body' => $error];
    }
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    $headers = substr($res, 0, $headerSize);
    $body = substr($res, $headerSize);
    curl_close($ch);
    return ['status' => $status, 'headers' => $headers, 'body' => $body];
}

// 1. Fetch requirements page to get CSRF token. The deploy step restarts OpenLiteSpeed right
//    before this runs, so wait (up to ~30s) for it to answer instead of failing on the first try.
for ($attempt = 1; $attempt <= 30; $attempt++) {
    $step1 = request('GET', "{$url}/install");
    if ($step1['status'] !== 0) {
        break;
    }
    echo "  [WAIT] Web server not answering yet (attempt {$attempt}/30): {$step1['body']}
";
    sleep(1);
}
if ($step1['status'] !== 200) {
    fwrite(STDERR, "[FAIL] /install returned {$step1['status']}: {$step1['body']}\n");
    exit(1);
}

preg_match('/name="_csrf" value="([^"]+)"/', $step1['body'], $m);
$csrf = $m[1] ?? '';
if ($csrf === '') {
    fwrite(STDERR, "[FAIL] Could not extract CSRF token from /install\n");
    exit(1);
}
echo "[OK] Extracted install CSRF token: {$csrf}\n";

// 2. Submit database settings (with retry loop up to 60 seconds if DB is starting up)
echo ">>> Connecting to database at {$dbHost}:{$dbPort}...\n";
$step2 = null;
$maxAttempts = 30; // 30 * 2s = 60s
for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
    $step2 = request('POST', "{$url}/install/database", [
        '_csrf' => $csrf,
        'site_url' => $siteUrl,
        'db_host' => $dbHost,
        'db_port' => $dbPort,
        'db_name' => $dbName,
        'db_user' => $dbUser,
        'db_password' => $dbPass,
        'db_prefix' => 'bs_',
        'cli_php' => 'php',
    ]);

    if ($step2['status'] === 200) {
        break;
    }

    // Check if error is connection-related (SQLSTATE[HY000] [2002] Connection refused)
    if (str_contains($step2['body'], '2002') || str_contains($step2['body'], 'Connection refused') || str_contains($step2['body'], 'Failed to connect')) {
        echo "  [WAIT] Database connection refused (attempt {$attempt}/{$maxAttempts}). Retrying in 2 seconds...\n";
        sleep(2);
        continue;
    }

    // If it's another error (e.g. auth failed), don't loop endlessly
    break;
}

if ($step2 === null || $step2['status'] !== 200) {
    fwrite(STDERR, "[FAIL] /install/database returned {$step2['status']}: {$step2['body']}\n");
    exit(1);
}
echo "[OK] Database connection verified\n";

// 3. Execute installation
$step3 = request('POST', "{$url}/install/execute", [
    '_csrf' => $csrf,
    'owner_name' => 'Release Admin',
    'owner_email' => 'admin_release@example.com',
    'owner_password' => 'AdminPass2026!Secure',
]);

if ($step3['status'] !== 200) {
    fwrite(STDERR, "[FAIL] /install/execute returned {$step3['status']}: {$step3['body']}\n");
    exit(1);
}
echo "[OK] BS CMS installation completed successfully\n";
