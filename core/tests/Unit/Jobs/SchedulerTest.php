<?php

declare(strict_types=1);

namespace BsCms\Tests\Unit\Jobs;

use BsCms\Database\Connection;
use BsCms\Jobs\Scheduler;
use BsCms\Settings\SettingsRepository;
use PDO;
use PHPUnit\Framework\TestCase;

final class SchedulerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tempDir = sys_get_temp_dir() . '/bs_sched_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0777, true);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tempDir . '/*') ?: [] as $f) {
            @unlink($f);
        }
        @rmdir($this->tempDir);
        parent::tearDown();
    }

    private function makeSettings(): SettingsRepository
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('CREATE TABLE bs_settings (`handle` TEXT PRIMARY KEY, `value` TEXT, `is_secret` INTEGER DEFAULT 0, `updated_by` TEXT, `updated_at` TEXT)');
        $conn = new Connection(['pdo' => $pdo, 'driver' => 'sqlite', 'prefix' => 'bs_']);

        return new SettingsRepository($conn);
    }

    public function testRunOpportunisticThrottlesAndExecutesDueTasks(): void
    {
        $settings = $this->makeSettings();
        $scheduler = new Scheduler($settings);

        $runs = 0;
        $scheduler->register('demo_task', 60, function () use (&$runs): void {
            $runs++;
        });

        $stamp = $this->tempDir . '/tick.stamp';
        $lock = $this->tempDir . '/tick.lock';

        // First call executes due task
        $exec1 = $scheduler->runOpportunistic($stamp, $lock, 60);
        $this->assertSame(['demo_task'], $exec1);
        $this->assertSame(1, $runs);

        // Immediate second call is throttled via stamp mtime
        $exec2 = $scheduler->runOpportunistic($stamp, $lock, 60);
        $this->assertSame([], $exec2);
        $this->assertSame(1, $runs);

        // Backdate both stamp mtime and settings last_run past interval -> executes again
        touch($stamp, time() - 120);
        $settings->set('scheduler_last_run_demo_task', time() - 120);
        $exec3 = $scheduler->runOpportunistic($stamp, $lock, 60);
        $this->assertSame(['demo_task'], $exec3);
        $this->assertSame(2, $runs);
    }
}
