<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Schema;

use BsCms\Database\Connection;
use BsCms\Schema\CollectionRegistry;
use BsCms\Schema\FieldTypeRegistry;
use BsCms\Schema\SchemaPlanner;
use PDO;
use PHPUnit\Framework\TestCase;

final class SchemaPlannerTest extends TestCase
{
    private function makePlanner(): SchemaPlanner
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->exec('CREATE TABLE collections (id TEXT PRIMARY KEY, handle TEXT, label_singular TEXT, label_plural TEXT, kind TEXT, table_name TEXT, is_system INTEGER, has_public_pages INTEGER, route_pattern TEXT, list_route_pattern TEXT, title_field TEXT, slug_source TEXT, default_sort TEXT, features TEXT, fields TEXT, created_at TEXT, updated_at TEXT)');
        $pdo->exec('CREATE TABLE fields (id TEXT PRIMARY KEY, collection_id TEXT, handle TEXT, label TEXT, type TEXT, config TEXT, required INTEGER, is_unique INTEGER, is_filterable INTEGER, is_sortable INTEGER, is_searchable INTEGER, show_in_list INTEGER, default_value TEXT, help_text TEXT, placeholder TEXT, position INTEGER, width TEXT)');

        $conn = new Connection(['pdo' => $pdo, 'driver' => 'sqlite', 'prefix' => '']);
        $registry = new CollectionRegistry($conn);

        return new SchemaPlanner($conn, $registry, new FieldTypeRegistry());
    }

    public function testTypedGeneratedColumnsAreEmittedForNumericDateAndBooleanFields(): void
    {
        $planner = $this->makePlanner();
        $plan = $planner->plan([
            'handle' => 'hotels',
            'fields' => [
                'price_per_night' => [
                    'type' => 'number',
                    'config' => ['precision' => 2],
                    'is_filterable' => true,
                    'is_sortable' => true,
                ],
                'rooms_count' => [
                    'type' => 'number',
                    'config' => ['precision' => 0],
                    'is_filterable' => true,
                ],
                'opened_on' => [
                    'type' => 'date',
                    'is_sortable' => true,
                ],
                'verified_at' => [
                    'type' => 'datetime',
                    'is_filterable' => true,
                ],
                'has_pool' => [
                    'type' => 'boolean',
                    'is_filterable' => true,
                ],
                'city' => [
                    'type' => 'text',
                    'is_filterable' => true,
                ],
            ],
        ]);

        $sql = implode("\n", $plan->sqlStatements);

        $this->assertStringContainsString('`price_per_night` DECIMAL(12,2) GENERATED ALWAYS AS', $sql);
        $this->assertStringContainsString('AS DECIMAL(12,2))', $sql);

        $this->assertStringContainsString('`rooms_count` INT GENERATED ALWAYS AS', $sql);
        $this->assertStringContainsString('AS SIGNED)', $sql);

        $this->assertStringContainsString('`opened_on` DATE GENERATED ALWAYS AS', $sql);
        $this->assertStringContainsString('AS DATE)', $sql);

        $this->assertStringContainsString('`verified_at` DATETIME(3) GENERATED ALWAYS AS', $sql);
        $this->assertStringContainsString('AS DATETIME(3))', $sql);

        $this->assertStringContainsString('`has_pool` TINYINT(1) GENERATED ALWAYS AS', $sql);
        $this->assertStringContainsString('`city` VARCHAR(255) GENERATED ALWAYS AS (JSON_UNQUOTE(JSON_EXTRACT(`data`, \'$.city\'))) VIRTUAL', $sql);
        $this->assertStringContainsString('FULLTEXT KEY `ft_c_hotels` (`title`, `search_text`)', $sql);
    }
}
