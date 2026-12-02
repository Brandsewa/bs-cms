<?php

declare(strict_types=1);

/**
 * Writes <file>.sig, a detached Ed25519 signature. Used by the release workflow:
 *
 *   RELEASE_SIGNING_KEY=... php tools/sign-release.php build/SHA256SUMS
 *
 * Fails unless the signature verifies against the committed public key.
 */

$file = $argv[1] ?? '';
$publicKeyFile = $argv[2] ?? dirname(__DIR__) . '/core/resources/release-key.pub';

$fail = static function (string $message): never {
    fwrite(STDERR, $message . "\n");
    exit(1);
};

if (!is_file($file)) {
    $fail('Usage: php tools/sign-release.php <file> [public-key-file]');
}

$secret = base64_decode(trim((string) getenv('RELEASE_SIGNING_KEY')), true);
if ($secret === false || strlen($secret) !== SODIUM_CRYPTO_SIGN_SECRETKEYBYTES) {
    $fail('RELEASE_SIGNING_KEY is missing or not a signing key.');
}

$public = is_file($publicKeyFile) ? base64_decode(trim((string) file_get_contents($publicKeyFile)), true) : false;
if ($public === false || strlen($public) !== SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) {
    $fail('The public key file is missing or invalid.');
}

$content = (string) file_get_contents($file);
$signature = sodium_crypto_sign_detached($content, $secret);

if (!sodium_crypto_sign_verify_detached($signature, $content, $public)) {
    $fail('RELEASE_SIGNING_KEY does not match core/resources/release-key.pub.');
}

file_put_contents($file . '.sig', $signature);
echo "Signed {$file}\n";
