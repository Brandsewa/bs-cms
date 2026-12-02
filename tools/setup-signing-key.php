<?php

declare(strict_types=1);

/**
 * Creates the release signing key. Run it yourself, once, from the repository root:
 *
 *   php tools/setup-signing-key.php
 *
 * The private key is piped straight into the GitHub Actions secret RELEASE_SIGNING_KEY. It is never
 * printed or written to disk. Only the public key is saved, in core/resources/release-key.pub.
 * Use --rotate to replace an existing key: sites only trust the key shipped in the version they run.
 */

$publicKeyFile = dirname(__DIR__) . '/core/resources/release-key.pub';

if (is_file($publicKeyFile) && !in_array('--rotate', $argv, true)) {
    fwrite(STDERR, "A signing key already exists. Replacing it stops installed sites trusting new releases until\n"
        . "they have the new public key. Run again with --rotate only if you mean to.\n");
    exit(1);
}

$pair = sodium_crypto_sign_keypair();
$secret = base64_encode(sodium_crypto_sign_secretkey($pair));
$public = base64_encode(sodium_crypto_sign_publickey($pair));

$process = proc_open(['gh', 'secret', 'set', 'RELEASE_SIGNING_KEY'], [0 => ['pipe', 'r'], 1 => STDOUT, 2 => STDERR], $pipes);
if ($process === false) {
    fwrite(STDERR, "Could not run the GitHub CLI (gh). Install it and sign in, then try again.\n");
    exit(1);
}
fwrite($pipes[0], $secret);
fclose($pipes[0]);

if (proc_close($process) !== 0) {
    fwrite(STDERR, "GitHub did not accept the secret. Nothing was changed.\n");
    exit(1);
}

file_put_contents($publicKeyFile, $public . "\n");
echo "Secret RELEASE_SIGNING_KEY set. Public key written to core/resources/release-key.pub - commit that file.\n";
