<?php
/**
 * CSRF — token por sessão, verificação com hash_equals.
 */
declare(strict_types=1);

function csrf_boot(): void
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        return;
    }
    if (empty($_SESSION['_csrf_token']) || !is_string($_SESSION['_csrf_token'])) {
        $_SESSION['_csrf_token'] = bin2hex(random_bytes(32));
    }
}

function csrf_token(): string
{
    csrf_boot();
    return (string) $_SESSION['_csrf_token'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(csrf_token()) . '">';
}

function csrf_verify(?string $token): bool
{
    csrf_boot();
    $sessionToken = $_SESSION['_csrf_token'] ?? '';
    if (!is_string($sessionToken) || $sessionToken === '' || $token === null || $token === '') {
        return false;
    }
    return hash_equals($sessionToken, $token);
}

function csrf_require(): void
{
    $token = isset($_POST['_csrf']) ? (string) $_POST['_csrf'] : '';
    if (!csrf_verify($token)) {
        http_response_code(403);
        exit('Requisição inválida. Volte e tente novamente.');
    }
}
