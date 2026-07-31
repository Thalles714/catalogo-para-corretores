<?php
/**
 * Conexão PDO + helpers de app config.
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';

/**
 * @return array<string, mixed>
 */
function app_config(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $local = __DIR__ . '/config.local.php';
        if (!is_file($local)) {
            throw new RuntimeException('Arquivo includes/config.local.php não encontrado.');
        }
        $cfg = require $local;
    }
    return $cfg;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = app_config()['db'];
    $driver = $cfg['driver'] ?? 'sqlite';

    if ($driver === 'mysql') {
        $dsn = sprintf(
            'mysql:host=%s;dbname=%s;charset=%s',
            $cfg['mysql_host'],
            $cfg['mysql_name'],
            $cfg['mysql_charset'] ?? 'utf8mb4'
        );
        $pdo = new PDO($dsn, $cfg['mysql_user'], $cfg['mysql_pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    } else {
        $path = $cfg['sqlite_path'];
        $dir = dirname($path);
        if (!is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
        $pdo = new PDO('sqlite:' . $path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec('PRAGMA foreign_keys = ON');
    }

    return $pdo;
}

function db_driver(): string
{
    return (string) (app_config()['db']['driver'] ?? 'sqlite');
}

function app_log(string $message): void
{
    $dir = dirname(__DIR__) . '/data/logs';
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    $line = '[' . date('Y-m-d H:i:s') . '] ' . $message . PHP_EOL;
    @file_put_contents($dir . '/app.log', $line, FILE_APPEND | LOCK_EX);
}
