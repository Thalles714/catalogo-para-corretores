<?php
/**
 * Autenticação do painel admin — sessão, rate limit, hash de senha.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/csrf.php';

function auth_session_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $cfg = app_config();
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);

    session_name('piaui_admin_sess');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
    csrf_boot();
}

function client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return is_string($ip) ? substr($ip, 0, 45) : '0.0.0.0';
}

function password_algo(): string|int
{
    if (defined('PASSWORD_ARGON2ID')) {
        return PASSWORD_ARGON2ID;
    }
    return PASSWORD_BCRYPT;
}

function auth_hash_password(string $password): string
{
    return password_hash($password, password_algo());
}

function auth_is_locked(string $ip): bool
{
    $cfg = app_config();
    $window = (int) $cfg['login_window'];
    $max = (int) $cfg['login_max_attempts'];
    $pdo = db();

    $stmt = $pdo->prepare(
        'SELECT COUNT(*) AS total FROM login_tentativas
         WHERE ip = :ip AND sucesso = 0 AND criado_em >= :desde'
    );
    $desde = date('Y-m-d H:i:s', time() - $window);
    $stmt->execute(['ip' => $ip, 'desde' => $desde]);
    $total = (int) ($stmt->fetch()['total'] ?? 0);

    return $total >= $max;
}

function auth_record_attempt(string $ip, string $usuario, bool $sucesso): void
{
    $stmt = db()->prepare(
        'INSERT INTO login_tentativas (ip, usuario_tentativa, sucesso, criado_em)
         VALUES (:ip, :usuario, :sucesso, :criado)'
    );
    $stmt->execute([
        'ip' => $ip,
        'usuario' => substr($usuario, 0, 80),
        'sucesso' => $sucesso ? 1 : 0,
        'criado' => date('Y-m-d H:i:s'),
    ]);
}

function auth_attempt_login(string $usuario, string $senha): bool
{
    $ip = client_ip();
    $usuario = trim($usuario);

    if (auth_is_locked($ip)) {
        auth_record_attempt($ip, $usuario, false);
        return false;
    }

    $stmt = db()->prepare('SELECT id, usuario, password_hash FROM usuarios_admin WHERE usuario = :u LIMIT 1');
    $stmt->execute(['u' => $usuario]);
    $row = $stmt->fetch();

    $ok = false;
    if ($row && is_string($row['password_hash'] ?? null)) {
        $ok = password_verify($senha, $row['password_hash']);
    }

    auth_record_attempt($ip, $usuario, $ok);

    if (!$ok) {
        // Atraso leve anti-brute (não revela se usuário existe)
        usleep(250000);
        return false;
    }

    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int) $row['id'];
    $_SESSION['admin_user'] = (string) $row['usuario'];
    $_SESSION['auth_at'] = time();
    $_SESSION['last_activity'] = time();

    $upd = db()->prepare('UPDATE usuarios_admin SET ultimo_acesso = :t WHERE id = :id');
    $upd->execute(['t' => date('Y-m-d H:i:s'), 'id' => (int) $row['id']]);

    return true;
}

function auth_logout(): void
{
    auth_session_start();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'] ?? '', (bool) $p['secure'], (bool) $p['httponly']);
    }
    session_destroy();
}

function auth_check(): bool
{
    auth_session_start();
    if (empty($_SESSION['admin_id']) || empty($_SESSION['auth_at']) || empty($_SESSION['last_activity'])) {
        return false;
    }

    $cfg = app_config();
    $now = time();
    $inactivity = (int) $cfg['session_inactivity'];
    $absolute = (int) $cfg['session_absolute'];

    if (($now - (int) $_SESSION['last_activity']) > $inactivity) {
        auth_logout();
        return false;
    }
    if (($now - (int) $_SESSION['auth_at']) > $absolute) {
        auth_logout();
        return false;
    }

    $_SESSION['last_activity'] = $now;
    return true;
}

function auth_require(): void
{
    if (!auth_check()) {
        header('Location: /admin/login.php');
        exit;
    }
}

function auth_user(): ?string
{
    return auth_check() ? (string) ($_SESSION['admin_user'] ?? null) : null;
}
