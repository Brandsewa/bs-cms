<?php

declare(strict_types=1);

namespace BsCms\Migrations;

use BsCms\Database\Migration;
use PDO;

/**
 * Migration 0014: Expand collection FULLTEXT indexes to cover both title and search_text.
 */
final class ExpandFulltextSearchIndexes extends Migration
{
    public function up(): void
    {
        if ($this->connection->getServerType() === 'sqlite') {
            return;
        }

        $pdo = $this->connection->getPdo();
        foreach ($this->getCollectionTables() as $table) {
            $this->ensureCompositeFulltext($pdo, $table);
        }
    }

    public function down(): void
    {
        if ($this->connection->getServerType() === 'sqlite') {
            return;
        }

        $pdo = $this->connection->getPdo();
        foreach ($this->getCollectionTables() as $table) {
            $indexName = "ft_{$table}";
            try {
                $stmt = $pdo->query("SHOW INDEX FROM `{$table}` WHERE `Key_name` = " . $pdo->quote($indexName));
                if ($stmt !== false && $stmt->fetch() !== false) {
                    $pdo->exec("ALTER TABLE `{$table}` DROP INDEX `{$indexName}`, ADD FULLTEXT INDEX `{$indexName}` (`title`)");
                }
            } catch (\Throwable) {
            }
        }
    }

    /**
     * @return list<string>
     */
    private function getCollectionTables(): array
    {
        $prefix = $this->connection->getPrefix();
        $tables = [$prefix . 'c_pages', $prefix . 'c_posts'];
        $pdo = $this->connection->getPdo();

        try {
            $colTable = $this->connection->prefixTable('collections');
            $stmt = $pdo->query("SELECT `table_name` FROM `{$colTable}`");
            if ($stmt !== false) {
                while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                    $raw = (string) ($row['table_name'] ?? '');
                    if ($raw !== '' && preg_match('/^[a-zA-Z0-9_]+$/', $raw) === 1) {
                        $prefixed = $this->connection->prefixTable($raw);
                        if (!in_array($prefixed, $tables, true)) {
                            $tables[] = $prefixed;
                        }
                    }
                }
            }
        } catch (\Throwable) {
        }

        return $tables;
    }

    private function ensureCompositeFulltext(PDO $pdo, string $table): void
    {
        try {
            $exists = $pdo->query('SHOW TABLES LIKE ' . $pdo->quote($table));
            if ($exists === false || $exists->fetchColumn() === false) {
                return;
            }

            $indexName = "ft_{$table}";
            $stmt = $pdo->query("SHOW INDEX FROM `{$table}` WHERE `Index_type` = 'FULLTEXT'");
            $byKey = [];
            if ($stmt !== false) {
                while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                    $key = (string) ($row['Key_name'] ?? '');
                    $col = (string) ($row['Column_name'] ?? '');
                    if ($key !== '' && $col !== '') {
                        $byKey[$key][] = $col;
                    }
                }
            }

            foreach ($byKey as $cols) {
                if (in_array('title', $cols, true) && in_array('search_text', $cols, true)) {
                    return;
                }
            }

            if (isset($byKey[$indexName])) {
                $pdo->exec("ALTER TABLE `{$table}` DROP INDEX `{$indexName}`, ADD FULLTEXT INDEX `{$indexName}` (`title`, `search_text`)");
            } else {
                $pdo->exec("ALTER TABLE `{$table}` ADD FULLTEXT INDEX `{$indexName}` (`title`, `search_text`)");
            }
        } catch (\Throwable) {
        }
    }
}
