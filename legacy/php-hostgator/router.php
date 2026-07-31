<?php
/**
 * Router para o servidor embutido do PHP.
 * Uso: php -S localhost:8080 router.php
 */
declare(strict_types=1);

$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
$uri = rtrim($uri, '/') ?: '/';

// Bloquear acesso web a pastas sensíveis
if (preg_match('#^/(data|includes)(/|$)#', $uri)) {
    http_response_code(403);
    echo 'Forbidden';
    return true;
}

// Arquivos estáticos (assets, uploads, docs)
$file = __DIR__ . $uri;
if ($uri !== '/' && is_file($file)) {
    return false;
}

// Admin: /admin, /admin/, /admin/xxx.php
if ($uri === '/admin') {
    require __DIR__ . '/admin/index.php';
    return true;
}
if (preg_match('#^/admin/([a-z0-9-]+\.php)$#', $uri, $m)) {
    $adminFile = __DIR__ . '/admin/' . $m[1];
    if (is_file($adminFile)) {
        require $adminFile;
        return true;
    }
}

// URL amigável: /catalogo/{slug}
if (preg_match('#^/catalogo/([a-z0-9]+(?:-[a-z0-9]+)*)$#', $uri, $m)) {
    $_GET['slug'] = $m[1];
    require __DIR__ . '/public/produto.php';
    return true;
}

$routes = [
    '/' => '/public/index.php',
    '/index.php' => '/public/index.php',
    '/catalogo' => '/public/catalogo.php',
    '/catalogo.php' => '/public/catalogo.php',
    '/produto' => '/public/produto.php',
    '/produto.php' => '/public/produto.php',
];

if (isset($routes[$uri])) {
    require __DIR__ . $routes[$uri];
    return true;
}

http_response_code(404);
header('Content-Type: text/html; charset=UTF-8');
echo '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Página não encontrada</title></head><body>';
echo '<h1>Página não encontrada</h1><p><a href="/">Voltar ao início</a> · <a href="/catalogo">Catálogo</a></p></body></html>';
return true;
