<?php

declare(strict_types=1);

namespace BsCms\Tests\Integration\Database;

use BsCms\Database\Connection;
use BsCms\Operations\DatabaseBackupService;
use PDO;
use PHPUnit\Framework\TestCase;

/** Backup and restore against a real MySQL or MariaDB server. */
final class BackupRestoreTest extends TestCase
{
    private PDO $adminPdo;
    private Connection $connection;
    private DatabaseBackupService $backups;
    private string $dbName = '';
    private string $tempDir = '';

    protected function setUp(): void
    {
        parent::setUp();

        $host = getenv('DB_HOST') ?: '127.0.0.1';
        $port = (int) (getenv('DB_PORT') ?: 3306);
        $user = getenv('DB_USER') ?: 'root';
        $pass = getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : '';

        try {
            $this->adminPdo = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            ]);
        } catch (\Throwable $e) {
            if (getenv('DB_HOST') !== false) {
                $this->fail('Database configured via DB_HOST but unreachable: ' . $e->getMessage());
            }
            $this->markTestSkipped('No local MySQL/MariaDB available.');
        }

        $this->dbName = 'bs_br_' . bin2hex(random_bytes(4));
        $this->adminPdo->exec("CREATE DATABASE `{$this->dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        $this->connection = new Connection([
            'host' => $host,
            'port' => $port,
            'database' => $this->dbName,
            'username' => $user,
            'password' => $pass,
            'prefix' => 'br_',
        ]);
        $this->tempDir = sys_get_temp_dir() . '/bs_restore_' . bin2hex(random_bytes(6));
        $this->backups = new DatabaseBackupService($this->connection, $this->tempDir);

        $this->sql('CREATE TABLE br_notes (id INT PRIMARY KEY, body TEXT)');
        $this->sql("INSERT INTO br_notes VALUES (1, 'first;\nsecond')");
    }

    protected function tearDown(): void
    {
        if ($this->dbName !== '') {
            $this->adminPdo->exec("DROP DATABASE IF EXISTS `{$this->dbName}`");
        }
        if ($this->tempDir !== '') {
            foreach (array_merge(glob($this->tempDir . '/*') ?: [], [$this->tempDir . '/.htaccess']) as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }
        parent::tearDown();
    }

    private function sql(string $sql): void
    {
        $this->connection->getPdo()->exec($sql);
    }

    /** @return list<mixed> */
    private function column(string $sql): array
    {
        $stmt = $this->connection->getPdo()->query($sql);
        $this->assertInstanceOf(\PDOStatement::class, $stmt);

        return array_values($stmt->fetchAll(PDO::FETCH_COLUMN));
    }

    public function testRestoreBringsDataBackAndRemovesNewerTables(): void
    {
        $file = $this->backups->createBackup()['file'];

        $this->sql('DELETE FROM br_notes');
        $this->sql('CREATE TABLE br_added (id INT PRIMARY KEY)');
        $this->sql('CREATE TABLE br_added_child (id INT, parent INT, FOREIGN KEY (parent) REFERENCES br_added (id))');
        $this->sql('CREATE TABLE other_app (id INT)');

        $removed = $this->backups->restoreBackup($file)['removed'];

        sort($removed);
        $this->assertSame(['br_added', 'br_added_child'], $removed);
        $this->assertEqualsCanonicalizing(['br_notes', 'other_app'], $this->column('SHOW TABLES'));
        $this->assertSame(["first;\nsecond"], $this->column('SELECT body FROM br_notes'));
    }

    public function testAnIncompleteBackupRemovesNothing(): void
    {
        $file = $this->backups->createBackup()['file'];
        $sql = (string) file_get_contents($file);
        file_put_contents($file, str_replace("SET FOREIGN_KEY_CHECKS=1;\n", '', $sql));
        $this->sql('CREATE TABLE br_added (id INT)');

        $this->assertSame([], $this->backups->restoreBackup($file)['removed']);
        $this->assertEqualsCanonicalizing(['br_added', 'br_notes'], $this->column('SHOW TABLES'));
    }
}
