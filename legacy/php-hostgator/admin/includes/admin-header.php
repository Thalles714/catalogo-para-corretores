<?php
/**
 * Layout do painel — cabeçalho
 * Vars: $adminTitle, $adminFlash (opcional)
 */
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/config.php';
require_once dirname(__DIR__, 2) . '/includes/auth.php';
require_once dirname(__DIR__, 2) . '/includes/csrf.php';

auth_session_start();
$adminTitle = $adminTitle ?? 'Painel';
$adminUser = $_SESSION['admin_user'] ?? '';
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title><?= e($adminTitle) ?> — Admin <?= e(SITE_NAME) ?></title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/tokens.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <link rel="stylesheet" href="/assets/css/components.css">
  <link rel="stylesheet" href="/assets/css/admin.css">
</head>
<body class="admin-body">
  <header class="admin-top">
    <div class="admin-top__inner">
      <a class="admin-brand" href="/admin/">Painel · <?= e(SITE_NAME) ?></a>
      <?php if (auth_check()): ?>
        <nav class="admin-top__nav">
          <a href="/admin/">Produtos</a>
          <a href="/admin/produto-form.php">+ Novo produto</a>
          <a href="/" target="_blank" rel="noopener">Ver site</a>
          <span class="admin-top__user"><?= e((string) $adminUser) ?></span>
          <a class="btn btn--ghost btn--sm" href="/admin/logout.php">Sair</a>
        </nav>
      <?php endif; ?>
    </div>
  </header>
  <main class="admin-main">
