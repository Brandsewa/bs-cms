<?php
$zipFile = $argv[1] ?? '';
$targetDir = $argv[2] ?? '';

if (!file_exists($zipFile)) {
    fwrite(STDERR, "Zip file not found: {$zipFile}\n");
    exit(1);
}

$zip = new ZipArchive();
if ($zip->open($zipFile) !== true) {
    fwrite(STDERR, "Failed to open zip: {$zipFile}\n");
    exit(1);
}

if (!is_dir($targetDir)) {
    mkdir($targetDir, 0755, true);
}

$realTarget = realpath($targetDir);
if ($realTarget === false) {
    fwrite(STDERR, "Invalid target directory.\n");
    exit(1);
}

for ($i = 0; $i < $zip->numFiles; $i++) {
    $name = $zip->getNameIndex($i);
    if ($name === false) {
        continue;
    }
    $normalized = str_replace('\\', '/', $name);
    if (str_starts_with($normalized, '/') || str_contains($normalized, '../') || $normalized === '..') {
        fwrite(STDERR, "Blocked unsafe archive entry path: {$name}\n");
        $zip->close();
        exit(1);
    }
}

$zip->extractTo($targetDir);
$zip->close();
echo "EXTRACTED_OK\n";
