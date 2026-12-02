<?php

declare(strict_types=1);

namespace BsCms\Operations;

use BsCms\Cli\Console;
use BsCms\Content\Cache\RenderedPageCache;
use BsCms\Database\Connection;
use BsCms\Database\Migrator;
use BsCms\Kernel\Application;
use BsCms\Schema\CollectionRegistry;
use BsCms\Schema\FieldTypeRegistry;
use BsCms\Schema\SchemaPlanner;
use RuntimeException;

/** The database side of an update. */
final class UpdateTasks
{
    /** The same changes the deploy pipeline allows: they only add. */
    private const SAFE_CHANGES = ['create_collection', 'add_field', 'add_index'];

    public function __construct(
        private readonly Application $app,
        private readonly Connection $connection
    ) {
    }

    /** Refuses a release whose built-in collections would hide fields or drop indexes. */
    public function assertSafeSchema(string $releaseDir): void
    {
        $registry = new CollectionRegistry($this->connection, $this->app->storagePath('cache/schema.php'));
        $registry->invalidate();
        $planner = new SchemaPlanner($this->connection, $registry, new FieldTypeRegistry());

        foreach (glob($releaseDir . '/core/resources/schema/*.json') ?: [] as $file) {
            $target = json_decode((string) file_get_contents($file), true);
            if (!is_array($target) || empty($target['handle'])) {
                continue;
            }

            foreach ($planner->plan($target)->changes as $change) {
                $type = (string) ($change['type'] ?? 'unknown');
                if (!in_array($type, self::SAFE_CHANGES, true)) {
                    throw new RuntimeException(
                        "This release changes '{$target['handle']}' in a way that could lose data ({$type}). Update by hand."
                    );
                }
            }
        }
    }

    /** Run by the new code after the swap. Throws if anything fails. */
    public function upgrade(): void
    {
        // The console writes errors to STDERR, which web requests do not define.
        if (!defined('STDERR')) {
            define('STDERR', fopen('php://stderr', 'w'));
        }

        // Run directly rather than through the console, so a failure keeps its reason.
        $migrator = new Migrator($this->connection);
        $migrator->registerNamespace('core', $this->app->basePath('migrations'));
        $migrator->migrate();

        $console = new Console($this->app);

        foreach (['schema:seed', 'cache:clear'] as $command) {
            ob_start();
            $status = 1;
            $output = '';
            try {
                $status = $console->run(['bs', $command]);
            } finally {
                $output = (string) ob_get_clean();
            }

            if ($status !== 0) {
                throw new RuntimeException("{$command} failed. " . trim(substr($output, -500)));
            }
        }

        // Cached public pages were rendered by the old code.
        (new RenderedPageCache($this->app->basePath('storage/cache/site'), $this->app->basePath('public/cache-html')))->clear();

        $this->connection->execute('SELECT COUNT(*) FROM ' . $this->connection->prefixTable('users'));
    }
}
