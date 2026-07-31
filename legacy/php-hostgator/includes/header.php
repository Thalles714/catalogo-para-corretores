<?php
/**
 * Header do site
 * Variáveis opcionais: $pageTitle, $pageDescription, $currentPage, $canonicalUrl, $headExtra, $bodyClass
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/products.php';

$pageTitle = $pageTitle ?? SITE_NAME;
$pageDescription = $pageDescription ?? 'Tratores, implementos e máquinas agrícolas usadas no Piauí. Fale conosco pelo WhatsApp.';
$currentPage = $currentPage ?? '';
$bodyClass = $bodyClass ?? '';
$canonicalUrl = $canonicalUrl ?? null;
$headExtra = $headExtra ?? '';
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle) ?></title>
  <meta name="description" content="<?= e($pageDescription) ?>">
  <?php if ($canonicalUrl): ?>
  <link rel="canonical" href="<?= e($canonicalUrl) ?>">
  <?php endif; ?>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Source+Sans+3:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="<?= e(asset_url('css/tokens.css')) ?>">
  <link rel="stylesheet" href="<?= e(asset_url('css/base.css')) ?>">
  <link rel="stylesheet" href="<?= e(asset_url('css/components.css')) ?>">
  <link rel="stylesheet" href="<?= e(asset_url('css/layout.css')) ?>">
  <?= $headExtra ?>
</head>
<body class="<?= e($bodyClass) ?>">
  <a class="skip-link" href="#conteudo">Ir para o conteúdo</a>

  <header class="site-header" id="topo">
    <div class="site-header__inner container">
      <a class="site-logo" href="<?= e(page_url('')) ?>" aria-label="<?= e(SITE_NAME) ?> — página inicial">
        <img src="<?= e(asset_url('img/logo-color.png')) ?>" alt="<?= e(SITE_NAME) ?>" width="160" height="64">
      </a>

      <button type="button"
              class="nav-toggle"
              id="nav-toggle"
              aria-controls="site-nav"
              aria-expanded="false"
              aria-label="Abrir menu">
        <span class="nav-toggle__bar" aria-hidden="true"></span>
        <span class="nav-toggle__bar" aria-hidden="true"></span>
        <span class="nav-toggle__bar" aria-hidden="true"></span>
      </button>

      <nav class="site-nav" id="site-nav" aria-label="Principal">
        <ul class="site-nav__list">
          <li><a href="<?= e(page_url('')) ?>" <?= $currentPage === 'home' ? 'aria-current="page"' : '' ?>>Início</a></li>
          <li><a href="<?= e(page_url('catalogo')) ?>" <?= $currentPage === 'catalogo' ? 'aria-current="page"' : '' ?>>Catálogo</a></li>
          <li><a href="<?= e(page_url('')) ?>#sobre" <?= $currentPage === 'sobre' ? 'aria-current="page"' : '' ?>>Sobre</a></li>
          <li><a href="<?= e(page_url('')) ?>#contato" <?= $currentPage === 'contato' ? 'aria-current="page"' : '' ?>>Contato</a></li>
        </ul>
        <a class="btn btn--whatsapp btn--sm site-nav__wa"
           href="<?= e(whatsapp_url()) ?>"
           target="_blank"
           rel="noopener noreferrer"
           data-whatsapp>
          <svg class="btn__icon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" width="18" height="18"><path d="M17.47 14.38c-.28-.14-1.64-.81-1.9-.9-.25-.1-.44-.14-.62.14-.18.27-.71.9-.87 1.08-.16.18-.32.2-.6.07-.28-.14-1.17-.43-2.23-1.37-.82-.73-1.38-1.64-1.54-1.91-.16-.28-.02-.43.12-.57.13-.12.28-.32.42-.48.14-.16.18-.27.28-.45.09-.18.05-.34-.02-.48-.07-.14-.62-1.5-.85-2.05-.22-.53-.45-.46-.62-.47h-.53c-.18 0-.48.07-.73.34-.25.27-.96.94-.96 2.3s.98 2.67 1.12 2.85c.14.18 1.93 2.95 4.68 4.14.65.28 1.16.45 1.56.57.65.2 1.25.18 1.72.11.52-.08 1.64-.67 1.87-1.32.23-.65.23-1.2.16-1.32-.07-.11-.25-.18-.53-.32z"/><path d="M12.04 2C6.5 2 2.01 6.49 2.01 12.02c0 1.77.46 3.49 1.34 5.01L2 22l5.1-1.34a10 10 0 0 0 4.94 1.26h.01c5.53 0 10.02-4.49 10.02-10.02C22.07 6.49 17.57 2 12.04 2zm0 18.29h-.01a8.27 8.27 0 0 1-4.21-1.15l-.3-.18-3.03.8.81-2.95-.2-.3a8.28 8.28 0 0 1-1.27-4.42c0-4.57 3.72-8.29 8.3-8.29 4.57 0 8.29 3.72 8.29 8.29 0 4.57-3.72 8.3-8.29 8.3z"/></svg>
          <span>Falar no WhatsApp</span>
        </a>
      </nav>
    </div>
  </header>

  <main id="conteudo">
