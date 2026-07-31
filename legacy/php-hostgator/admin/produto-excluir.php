<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/csrf.php';
require_once __DIR__ . '/../includes/products-repository.php';

auth_require();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit('Método não permitido.');
}

csrf_require();

$id = isset($_POST['id']) ? (int) $_POST['id'] : 0;
if ($id <= 0 || !product_by_id($id)) {
    header('Location: /admin/?ok=excluido');
    exit;
}

try {
    product_delete($id);
} catch (Throwable $e) {
    app_log('Excluir produto: ' . $e->getMessage());
}

header('Location: /admin/?ok=excluido');
exit;
