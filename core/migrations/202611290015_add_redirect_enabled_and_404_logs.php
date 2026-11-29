<?php

declare(strict_types=1);

namespace BsCms\Migrations;

use BsCms\Database\Migration;
use PDO;

/**
 * Migration 0015: Add `is_enabled` flag to redirects and create `not_found_logs` table for 404 tracking.
 */
final class AddRedirectEnabledAnd404Logs extends Migration
{
    public function up(): void
    {
        $pdo = $this->connection->getPdo();
        $redirects = $this->connection->prefixTable('redirects');
        $notFoundLogs = $this->connection->prefixTable('not_found_logs');

        if ($this->hasTable($pdo, $redirects)) {
            $stmt = $pdo->query("SHOW COLUMNS FROM `{$redirects}` LIKE 'is_enabled'");
            $hasCol = $stmt !== false && $stmt->fetch(PDO::FETCH_ASSOC) !== false;
            if (!$hasCol) {
                $pdo->exec("ALTER TABLE `{$redirects}` ADD COLUMN `is_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_auto`");
            }
        }

        $pdo->exec("CREATE TABLE IF NOT EXISTS `{$notFoundLogs}` (
            `id` CHAR(26) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
            `path_hash` CHAR(64) NOT NULL,
            `path` VARCHAR(512) NOT NULL,
            `hits` INT NOT NULL DEFAULT 1,
            `last_referer` VARCHAR(512) NULL,
            `first_seen_at` DATETIME(3) NOT NULL,
            `last_seen_at` DATETIME(3) NOT NULL,
            UNIQUE KEY `uq_not_found_path_hash` (`path_hash`),
            KEY `ix_not_found_hits` (`hits`),
            KEY `ix_not_found_last_seen` (`last_seen_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;");
    }

    public function down(): void
    {
        $pdo = $this->connection->getPdo();
        $redirects = $this->connection->prefixTable('redirects');
        $notFoundLogs = $this->connection->prefixTable('not_found_logs');

        $pdo->exec("DROP TABLE IF EXISTS `{$notFoundLogs}`;");

        if ($this->hasTable($pdo, $redirects)) {
            $stmt = $pdo->query("SHOW COLUMNS FROM `{$redirects}` LIKE 'is_enabled'");
            $hasCol = $stmt !== false && $stmt->fetch(PDO::FETCH_ASSOC) !== false;
            if ($hasCol) {
                $pdo->exec("ALTER TABLE `{$redirects}` DROP COLUMN `is_enabled`");
            }
        }
    }

    private function hasTable(PDO $pdo, string $table): bool
    {
        $stmt = $pdo->prepare(
            'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1'
        );
        $stmt->execute([$table]);
        return $stmt->fetch(PDO::FETCH_NUM) !== false;
    }
}
