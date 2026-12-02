<?php

declare(strict_types=1);

namespace BsCms\Operations;

use BsCms\Database\Connection;

final class DatabaseBackupService
{
    public function __construct(
        private readonly Connection $connection,
        private readonly string $backupsDir
    ) {
    }

    /**
     * Creates a full SQL database backup using PDO without exec.
     *
     * @return array{file: string, size_bytes: int, tables: list<string>}
     */
    public function createBackup(?string $name = null): array
    {
        if (!is_dir($this->backupsDir)) {
            mkdir($this->backupsDir, 0700, true);
        }
        $guard = rtrim($this->backupsDir, '/\\') . '/.htaccess';
        if (!is_file($guard)) {
            file_put_contents($guard, "Require all denied\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
        }

        $now = date('Ymd_His');
        $filename = ($name ? preg_replace('/[^a-zA-Z0-9_\-]/', '', $name) : 'backup') . "_{$now}.sql";
        $filePath = rtrim($this->backupsDir, '/\\') . '/' . $filename;

        $pdo = $this->connection->getPdo();
        $handle = fopen($filePath, 'w');
        if ($handle !== false) {
            chmod($filePath, 0600);
        }
        if ($handle === false) {
            throw new \RuntimeException("Unable to open backup file for writing: {$filePath}");
        }

        fwrite($handle, "-- BS CMS Database Backup\n");
        fwrite($handle, "-- Generated at: " . gmdate('Y-m-d H:i:s') . " UTC\n");
        fwrite($handle, "-- Strict PDO Dump (Zero Exec)\n\n");
        fwrite($handle, "SET FOREIGN_KEY_CHECKS=0;\n\n");

        $tablesStmt = $pdo->query("SHOW TABLES");
        $tables = $tablesStmt !== false ? array_values(array_map('strval', $tablesStmt->fetchAll(\PDO::FETCH_COLUMN))) : [];

        foreach ($tables as $table) {
            $table = (string) $table;

            // Table structure
            $createStmt = $pdo->query("SHOW CREATE TABLE `{$table}`");
            if ($createStmt !== false) {
                $row = $createStmt->fetch(\PDO::FETCH_NUM);
                if (!empty($row[1])) {
                    fwrite($handle, "DROP TABLE IF EXISTS `{$table}`;\n");
                    fwrite($handle, $row[1] . ";\n\n");
                }
            }

            // Batched data dump
            $skip = $this->generatedColumns($pdo, $table);
            $selectStmt = $pdo->prepare("SELECT * FROM `{$table}`");
            $selectStmt->execute();

            $batchSize = 200;
            $rows = [];
            while ($row = $selectStmt->fetch(\PDO::FETCH_ASSOC)) {
                $rows[] = $row;
                if (count($rows) >= $batchSize) {
                    $this->writeInsertBatch($handle, $table, $rows, $pdo, $skip);
                    $rows = [];
                }
            }
            if (!empty($rows)) {
                $this->writeInsertBatch($handle, $table, $rows, $pdo, $skip);
            }
            fwrite($handle, "\n");
        }

        fwrite($handle, "SET FOREIGN_KEY_CHECKS=1;\n");
        fclose($handle);

        return [
            'file' => $filePath,
            'size_bytes' => filesize($filePath) ?: 0,
            'tables' => $tables,
        ];
    }

    /**
     * Restore database from an SQL backup file using PDO statements.
     *
     * Tables with this site's prefix that the backup does not contain (added later, for example
     * by an update) are then removed, so the database matches the backup again. Nothing is
     * removed unless the file is a complete BS CMS backup, and tables without the prefix are
     * never touched because the database may be shared.
     *
     * @return array{statements: int, removed: list<string>}
     */
    public function restoreBackup(string $filePath): array
    {
        if (!is_file($filePath)) {
            throw new \InvalidArgumentException("Backup file does not exist: {$filePath}");
        }

        $sql = file_get_contents($filePath);
        if ($sql === false) {
            throw new \RuntimeException("Could not read backup file: {$filePath}");
        }

        $pdo = $this->connection->getPdo();
        $pdo->exec("SET FOREIGN_KEY_CHECKS=0;");

        // Split queries safely by semicolon line breaks
        $statements = preg_split('/;\s*[\r\n]+/', $sql) ?: [];
        $executed = 0;

        foreach ($statements as $stmt) {
            $stmt = trim((string) $stmt);
            if ($stmt === '' || str_starts_with($stmt, '--') || str_starts_with($stmt, '/*')) {
                continue;
            }
            $pdo->exec($stmt);
            $executed++;
        }

        // The backup ends by switching the checks back on, and newer tables may reference each other.
        $pdo->exec("SET FOREIGN_KEY_CHECKS=0;");
        $removed = [];
        foreach ($this->tablesAddedSince($pdo, $sql) as $table) {
            $pdo->exec('DROP TABLE `' . str_replace('`', '``', $table) . '`');
            $removed[] = $table;
        }

        $pdo->exec("SET FOREIGN_KEY_CHECKS=1;");

        return ['statements' => $executed, 'removed' => $removed];
    }

    /** @return list<string> */
    private function tablesAddedSince(\PDO $pdo, string $sql): array
    {
        $prefix = $this->connection->getPrefix();
        $complete = str_starts_with($sql, '-- BS CMS Database Backup')
            && str_ends_with(rtrim($sql), 'SET FOREIGN_KEY_CHECKS=1;');
        preg_match_all('/^DROP TABLE IF EXISTS `([^`]+)`;\r?$/m', $sql, $matches);
        $saved = array_map('strtolower', $matches[1]);

        // Without a prefix there is no telling this site's tables from anyone else's.
        if ($prefix === '' || !$complete || $saved === []) {
            return [];
        }

        $stmt = $pdo->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
        $tables = $stmt !== false ? array_values(array_map('strval', $stmt->fetchAll(\PDO::FETCH_COLUMN))) : [];

        return array_values(array_filter(
            $tables,
            static fn (string $table): bool => str_starts_with($table, $prefix)
                && !in_array(strtolower($table), $saved, true)
        ));
    }

    /**
     * @param resource $handle
     * @param list<array<string, mixed>> $rows
     * @param list<string> $skip
     */
    private function writeInsertBatch($handle, string $table, array $rows, \PDO $pdo, array $skip = []): void
    {
        if (empty($rows)) {
            return;
        }

        $columns = array_values(array_diff(array_keys($rows[0]), $skip));
        $escapedColumns = array_map(fn ($c) => "`{$c}`", $columns);
        $colList = implode(', ', $escapedColumns);

        $valRows = [];
        foreach ($rows as $r) {
            $vals = [];
            foreach ($columns as $c) {
                $val = $r[$c];
                if ($val === null) {
                    $vals[] = 'NULL';
                } elseif (is_int($val) || is_float($val)) {
                    $vals[] = (string) $val;
                } else {
                    $vals[] = $pdo->quote((string) $val);
                }
            }
            $valRows[] = '(' . implode(', ', $vals) . ')';
        }

        fwrite($handle, "INSERT INTO `{$table}` ({$colList}) VALUES\n  " . implode(",\n  ", $valRows) . ";\n");
    }

    /**
     * Generated (virtual/stored) columns cannot be inserted into on restore.
     *
     * @return list<string>
     */
    private function generatedColumns(\PDO $pdo, string $table): array
    {
        $stmt = $pdo->prepare(
            "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND GENERATION_EXPRESSION IS NOT NULL AND GENERATION_EXPRESSION <> ''"
        );
        $stmt->execute([$table]);

        return array_values(array_map('strval', $stmt->fetchAll(\PDO::FETCH_COLUMN)));
    }
}
