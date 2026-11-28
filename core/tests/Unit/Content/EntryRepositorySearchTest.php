<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Content;

use BsCms\Content\EntryRepository;
use BsCms\Content\HierarchyValidator;
use BsCms\Content\Query\QueryOptions;
use BsCms\Content\RelationManager;
use BsCms\Content\SlugService;
use BsCms\Content\VersionManager;
use BsCms\Database\Connection;
use BsCms\Schema\CollectionRegistry;
use BsCms\Schema\FieldTypeRegistry;
use PDO;
use PDOStatement;
use PHPUnit\Framework\TestCase;

final class EntryRepositorySearchTest extends TestCase
{
    private function makeRepository(Connection $connection): EntryRepository
    {
        return new EntryRepository(
            $connection,
            new CollectionRegistry($connection),
            new FieldTypeRegistry(),
            new SlugService($connection),
            new HierarchyValidator($connection),
            new VersionManager($connection),
            new RelationManager($connection)
        );
    }

    public function testSqliteSearchQueriesTitleAndSearchText(): void
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec("CREATE TABLE bs_collections (id TEXT PRIMARY KEY, handle TEXT, label_singular TEXT, label_plural TEXT, kind TEXT, table_name TEXT, is_system INTEGER, has_public_pages INTEGER, route_pattern TEXT, list_route_pattern TEXT, title_field TEXT, slug_source TEXT, default_sort TEXT, features TEXT, fields TEXT, schema_org TEXT, list_columns TEXT, created_at TEXT, updated_at TEXT)");
        $pdo->exec("INSERT INTO bs_collections VALUES ('col_posts', 'posts', 'Post', 'Posts', 'collection', 'c_posts', 1, 1, '/blog/{slug}/', '/blog/', 'title', 'title', '-updated_at', '{}', '{}', NULL, NULL, '2026-01-01 00:00:00.000', '2026-01-01 00:00:00.000')");
        $pdo->exec("CREATE TABLE bs_fields (id TEXT PRIMARY KEY, collection_id TEXT, handle TEXT, label TEXT, type TEXT, config TEXT, required INTEGER, is_unique INTEGER, is_filterable INTEGER, is_sortable INTEGER, is_searchable INTEGER, show_in_list INTEGER, default_value TEXT, help_text TEXT, placeholder TEXT, position INTEGER, width TEXT)");
        $pdo->exec("CREATE TABLE bs_c_posts (id TEXT PRIMARY KEY, slug TEXT, locale TEXT, status TEXT, title TEXT, parent_id TEXT, position INTEGER, author_id TEXT, published_at TEXT, scheduled_at TEXT, seo TEXT, data TEXT, search_text TEXT, version INTEGER, created_by TEXT, updated_by TEXT, created_at TEXT, updated_at TEXT, deleted_at TEXT)");

        $pdo->exec("INSERT INTO bs_c_posts (id, slug, locale, status, title, position, data, search_text, version, created_at, updated_at) VALUES ('p1', 'mountain-cabin', 'en', 'published', 'Quiet Mountain Cabin', 0, '{}', 'pine forest fireplace retreat', 1, '2026-01-01', '2026-01-02')");
        $pdo->exec("INSERT INTO bs_c_posts (id, slug, locale, status, title, position, data, search_text, version, created_at, updated_at) VALUES ('p2', 'coastal-villa', 'en', 'published', 'Sunny Coastal Villa', 1, '{}', 'oceanfront terrace pool', 1, '2026-01-01', '2026-01-03')");

        $conn = new Connection(['pdo' => $pdo, 'driver' => 'sqlite', 'prefix' => 'bs_']);
        $repo = $this->makeRepository($conn);

        $byTitle = $repo->query('posts', new QueryOptions(search: 'Coastal'));
        $this->assertSame(1, $byTitle['meta']['pagination']['total']);
        $this->assertSame('p2', $byTitle['data'][0]['id']);

        $byBody = $repo->query('posts', new QueryOptions(search: 'fireplace'));
        $this->assertSame(1, $byBody['meta']['pagination']['total']);
        $this->assertSame('p1', $byBody['data'][0]['id']);
    }

    public function testMysqlBuildsCompositeFulltextBooleanQueryAndSafeFallbacks(): void
    {
        $stmt = $this->createStub(PDOStatement::class);
        $stmt->method('fetch')->willReturnOnConsecutiveCalls(
            ['Key_name' => 'ft_bs_c_posts', 'Column_name' => 'title'],
            ['Key_name' => 'ft_bs_c_posts', 'Column_name' => 'search_text'],
            false
        );

        $pdo = $this->createStub(PDO::class);
        $pdo->method('getAttribute')->willReturn('8.0.36');
        $pdo->method('query')->willReturn($stmt);

        $conn = new Connection(['pdo' => $pdo, 'driver' => 'mysql', 'prefix' => 'bs_']);
        $repo = $this->makeRepository($conn);

        // Composite FULLTEXT(title, search_text) with boolean operators stripped from input
        [$sql, $bindings] = $repo->buildSearchClause('bs_c_posts', 'modern villa @luxury!');
        $this->assertSame('MATCH(`title`, `search_text`) AGAINST (? IN BOOLEAN MODE)', $sql);
        $this->assertSame(['+modern* +villa* +luxury*'], $bindings);

        // Short token (< 3 chars) safely falls back to LIKE so InnoDB ft_min_token_size doesn't drop results
        [$shortSql, $shortBindings] = $repo->buildSearchClause('bs_c_posts', 'ai studio');
        $this->assertSame('(`title` LIKE ? OR `search_text` LIKE ?)', $shortSql);
        $this->assertSame(['%ai studio%', '%ai studio%'], $shortBindings);
    }

    public function testMysqlFallsBackCleanlyWhenLegacyIndexOnlyCoversTitle(): void
    {
        $stmt = $this->createStub(PDOStatement::class);
        $stmt->method('fetch')->willReturnOnConsecutiveCalls(
            ['Key_name' => 'ft_bs_c_pages', 'Column_name' => 'title'],
            false
        );

        $pdo = $this->createStub(PDO::class);
        $pdo->method('getAttribute')->willReturn('8.0.36');
        $pdo->method('query')->willReturn($stmt);

        $conn = new Connection(['pdo' => $pdo, 'driver' => 'mysql', 'prefix' => 'bs_']);
        $repo = $this->makeRepository($conn);

        [$sql, $bindings] = $repo->buildSearchClause('bs_c_pages', 'pricing guide');
        $this->assertSame('(MATCH(`title`) AGAINST (? IN BOOLEAN MODE) OR `search_text` LIKE ?)', $sql);
        $this->assertSame(['+pricing* +guide*', '%pricing guide%'], $bindings);
    }
}
