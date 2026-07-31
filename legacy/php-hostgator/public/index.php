<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/products.php';

$pageTitle = SITE_NAME . ' — Tratores e máquinas agrícolas';
$pageDescription = 'Revenda de tratores, implementos e máquinas agrícolas usadas no Piauí. Veja o catálogo e fale conosco pelo WhatsApp.';
$currentPage = 'home';
$featured = products_featured(4);

require __DIR__ . '/../includes/header.php';
?>

<section class="hero">
  <div class="hero__inner container">
    <div class="hero__copy">
      <span class="hero__eyebrow">Piauí · Máquinas agrícolas</span>
      <h1>Tratores e implementos com confiança</h1>
      <p class="hero__lead">
        <!-- TODO: substituir pelo texto oficial da empresa quando o cliente enviar -->
        Encontre máquinas usadas e revisadas para o seu trabalho no campo.
        Catálogo claro, conversa direta no WhatsApp — sem enrolação.
      </p>
      <div class="hero__actions">
        <a class="btn btn--whatsapp btn--lg" href="<?= e(whatsapp_url()) ?>" target="_blank" rel="noopener noreferrer" data-whatsapp>
          Falar no WhatsApp
        </a>
        <a class="btn btn--secondary btn--lg" href="<?= e(page_url('catalogo')) ?>">Ver catálogo</a>
      </div>
      <p class="hero__todo">
        <strong>TODO:</strong> texto definitivo da hero / sobre a empresa (aguardando conteúdo do cliente).
      </p>
    </div>
    <div class="hero__aside" aria-hidden="true">
      <div class="horizon" style="max-width:280px;margin-left:auto"></div>
    </div>
  </div>
</section>

<section class="section" id="destaques" aria-labelledby="destaques-titulo">
  <div class="container">
    <div class="section__header">
      <div>
        <h2 id="destaques-titulo">Em destaque</h2>
        <p class="section__intro">Máquinas recentes do nosso estoque. Toque em WhatsApp para perguntar sobre qualquer item.</p>
      </div>
      <a class="btn btn--ghost" href="<?= e(page_url('catalogo')) ?>">Ver todas</a>
    </div>

    <div class="product-grid">
      <?php foreach ($featured as $product): ?>
        <?php require __DIR__ . '/../includes/product-card.php'; ?>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section section--about" id="sobre" aria-labelledby="sobre-titulo">
  <div class="container about__grid">
    <div>
      <h2 id="sobre-titulo">Sobre a Piauí Tratores</h2>
      <div class="horizon horizon--sm" style="max-width:160px;margin:1rem 0 1.25rem" role="presentation"></div>
    </div>
    <div class="about__text">
      <p>
        <!-- TODO: texto institucional do cliente -->
        Somos uma revenda de tratores, implementos e máquinas agrícolas em geral,
        atendendo produtores no Piauí. Nosso foco é oferecer máquinas com transparência
        e atendimento simples — você escolhe no site e fala conosco pelo WhatsApp.
      </p>
      <p class="about__todo">TODO: enriquecer com história, diferenciais e dados reais da revenda.</p>
      <p style="margin-top:1.5rem">
        <a class="btn btn--whatsapp" href="<?= e(whatsapp_url()) ?>" target="_blank" rel="noopener noreferrer" data-whatsapp>
          Falar com a gente
        </a>
      </p>
    </div>
  </div>
</section>

<?php require __DIR__ . '/../includes/footer.php'; ?>
