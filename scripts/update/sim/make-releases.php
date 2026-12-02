<?php

declare(strict_types=1);

// SIMULATOR ONLY. Usage: php make-releases.php <base-shared.zip> <work-dir> <site-core-dir>
// Overlays the release under test on the simulator install, then builds signed "newer" releases
// from it with a temporary key.

[, $baseZip, $work, $core] = $argv;

$zip = new ZipArchive();
$zip->open($baseZip) === true || exit("cannot open {$baseZip}\n");

$entries = [];
for ($i = 0; $i < $zip->numFiles; ++$i) {
    $name = (string) $zip->getNameIndex($i);
    $opsys = $attributes = 0;
    $isLink = $zip->getExternalAttributesIndex($i, $opsys, $attributes) && (($attributes >> 16) & 0170000) === 0120000;
    if (!$isLink && !str_ends_with($name, '/')) {
        $entries[$name] = (string) $zip->getFromIndex($i);
    }
}

$pair = sodium_crypto_sign_keypair();
$entries['core/resources/release-key.pub'] = base64_encode(sodium_crypto_sign_publickey($pair)) . "\n";

// The "installed" version: the release under test. The site's own config and storage stay.
foreach ($entries as $name => $content) {
    if (str_starts_with($name, 'core/') && !str_starts_with($name, 'core/config/') && !str_starts_with($name, 'core/storage/')) {
        $target = $core . substr($name, 4);
        is_dir(dirname($target)) || mkdir(dirname($target), 0755, true);
        file_put_contents($target, $content);
    }
}
file_put_contents($core . '/public/rehearsal.php', str_replace('__RELEASES__', $work . '/releases', (string) file_get_contents(__DIR__ . '/harness.php')));

// The shipped rules block every PHP file but index.php; let the harness through, in the simulator only.
$rules = 'core/public/.htaccess';
$entries[$rules] = str_replace(
    'RewriteCond %{REQUEST_URI} !^/index\.php$',
    "RewriteCond %{REQUEST_URI} !^/index\.php$
    RewriteCond %{REQUEST_URI} !^/rehearsal\.php$",
    $entries[$rules]
);
file_put_contents($core . '/public/.htaccess', $entries[$rules]);

$application = 'core/src/Kernel/Application.php';
$migration = static fn (string $class, string $body): string => "<?php\n\ndeclare(strict_types=1);\n\nnamespace BsCms\\Migrations;\n\n"
    . "final class {$class} extends \\BsCms\\Database\\Migration\n{\n    public function up(): void\n    {\n        {$body}\n    }\n\n"
    . "    public function down(): void\n    {\n    }\n}\n";

$releases = [
    '9.0.1' => ['core/migrations/209901010001_rehearsal_marker.php' => $migration(
        'RehearsalMarker',
        '$this->connection->execute("CREATE TABLE IF NOT EXISTS `" . $this->connection->prefixTable("rehearsal_marker") . "` (id INT)");'
    )],
    '9.0.2' => ['core/migrations/209901010002_rehearsal_broken.php' => $migration('RehearsalBroken', 'throw new \\RuntimeException("rehearsal: broken migration");')],
    '9.0.3' => [],
];

foreach ($releases as $version => $extra) {
    $files = $extra + $entries;
    $files[$application] = (string) preg_replace("/VERSION = '[0-9.]+'/", "VERSION = '{$version}'", $entries[$application]);

    $dir = "{$work}/releases/v{$version}";
    mkdir($dir, 0755, true);
    $name = "bs-cms-{$version}-shared.zip";
    $out = new ZipArchive();
    $out->open("{$dir}/{$name}", ZipArchive::CREATE);
    foreach ($files as $path => $content) {
        $out->addFromString($path, $content);
    }
    $out->close();

    $sums = hash_file('sha256', "{$dir}/{$name}") . "  {$name}\n";
    file_put_contents("{$dir}/SHA256SUMS", $sums);
    file_put_contents("{$dir}/SHA256SUMS.sig", sodium_crypto_sign_detached($sums, sodium_crypto_sign_secretkey($pair)));
    echo "built {$version}\n";
}
