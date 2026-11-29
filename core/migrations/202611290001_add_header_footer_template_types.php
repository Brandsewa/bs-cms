<?php

declare(strict_types=1);

namespace BsCms\Migrations;

use BsCms\Database\Migration;

/**
 * Migration: Add 'header' and 'footer' options to templates.template_type
 * when the templates collection is present.
 */
final class AddHeaderFooterTemplateTypes extends Migration
{
    public function up(): void
    {
        $collections = $this->connection->prefixTable('collections');
        $fields = $this->connection->prefixTable('fields');
        $pdo = $this->connection->getPdo();

        $stmt = $pdo->prepare("SELECT `id` FROM `{$collections}` WHERE `handle` = 'templates' LIMIT 1");
        $stmt->execute();
        $tplColId = $stmt->fetchColumn();
        if ($tplColId === false) {
            return;
        }

        $fStmt = $pdo->prepare("SELECT `id`, `config` FROM `{$fields}` WHERE `collection_id` = ? AND `handle` = 'template_type' LIMIT 1");
        $fStmt->execute([$tplColId]);
        $row = $fStmt->fetch();
        if (!$row) {
            return;
        }

        $config = is_string($row['config'] ?? null) ? json_decode($row['config'], true) : ($row['config'] ?? []);
        if (!is_array($config)) {
            $config = [];
        }
        $options = is_array($config['options'] ?? null) ? $config['options'] : [];
        foreach (['header', 'footer'] as $opt) {
            if (!in_array($opt, $options, true)) {
                $options[] = $opt;
            }
        }
        $config['options'] = $options;

        $uStmt = $pdo->prepare("UPDATE `{$fields}` SET `config` = ? WHERE `id` = ?");
        $uStmt->execute([json_encode($config), $row['id']]);
    }

    public function down(): void
    {
    }
}
