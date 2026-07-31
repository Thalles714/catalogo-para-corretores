<?php
/**
 * Exemplo de configuração local — copie para config.local.php
 */
declare(strict_types=1);

return [
    'db' => [
        'driver' => 'mysql', // ou 'sqlite'
        'sqlite_path' => dirname(__DIR__) . '/data/piaui.sqlite',
        'mysql_host' => 'localhost',
        'mysql_name' => 'piaui_tratores',
        'mysql_user' => 'usuario',
        'mysql_pass' => 'senha',
        'mysql_charset' => 'utf8mb4',
    ],
    'session_inactivity' => 1800,
    'session_absolute' => 28800,
    'login_max_attempts' => 5,
    'login_window' => 900,
    'login_lockout' => 900,
    'upload_max_bytes' => 5 * 1024 * 1024,
    'upload_dir' => dirname(__DIR__) . '/uploads/products',
    'upload_url_path' => '/uploads/products',
];
