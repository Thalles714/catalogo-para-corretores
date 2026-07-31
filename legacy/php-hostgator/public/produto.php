<?php
/**
 * Página de detalhe do produto
 * URL amigável: /catalogo/{slug}
 * Fallback: /produto.php?slug=...
 */
declare(strict_types=1);

require_once __DIR__ . '/../includes/products.php';

$slug = isset($_GET['slug']) ? trim((string) $_GET['slug']) : '';
// Sanitiza slug (só o esperado)
if ($slug !== '' && !preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) {
    $slug = '';
}

$product = $slug !== '' ? product_by_slug($slug) : null;

if (!$product) {
    http_response_code(404);
    $pageTitle = 'Produto não encontrado — ' . SITE_NAME;
    $pageDescription = 'Este produto não está disponível no catálogo.';
    $currentPage = 'catalogo';
    $bodyClass = 'page-product';
    require __DIR__ . '/../includes/header.php';
    ?>
    <section class="section">
      <div class="container" style="max-width:40rem">
        <h1>Produto não encontrado</h1>
        <p style="margin:1rem 0;color:var(--color-muted)">O link pode estar desatualizado ou o item já foi vendido.</p>
        <a class="btn btn--secondary" href="<?= e(page_url('catalogo')) ?>">Ver catálogo</a>
      </div>
    </section>
    <?php
    require __DIR__ . '/../includes/footer.php';
    return;
}

$nome = (string) $product['nome'];
$marca = (string) $product['marca'];
$modelo = (string) $product['modelo'];
$tipo = (string) $product['tipo'];
$ano = (int) $product['ano'];
$condicao = (string) $product['condicao'];
$descricao = (string) $product['descricao'];
$especificacoes = is_array($product['especificacoes'] ?? null) ? $product['especificacoes'] : [];
$images = product_images($product);
$related = products_related($product, 3);
$waLabel = $nome . ' (' . $modelo . ')';
$waUrl = whatsapp_url($waLabel);

$pageTitle = $nome . ' ' . $ano . ' — ' . SITE_NAME;
$pageDescription = sprintf(
    '%s %s, ano %d, condição %s. %s. Fale conosco pelo WhatsApp.',
    type_label($tipo),
    $nome,
    $ano,
    condition_label($condicao),
    product_has_price($product) ? format_price($product['preco']) : 'Consulte o valor'
);
// Limita meta description
if (str_len($pageDescription) > 160) {
    $pageDescription = str_cut($pageDescription, 0, 157) . '…';
}

$canonicalUrl = absolute_url(product_url($product));
$currentPage = 'catalogo';
$bodyClass = 'page-product';
$headExtra = '<script type="application/ld+json">' . "\n"
    . product_schema_json($product) . "\n"
    . '</script>' . "\n";

require __DIR__ . '/../includes/header.php';
?>

<nav class="breadcrumb container" aria-label="Você está em">
  <a href="<?= e(page_url('')) ?>">Início</a>
  <span aria-hidden="true">/</span>
  <a href="<?= e(page_url('catalogo')) ?>">Catálogo</a>
  <span aria-hidden="true">/</span>
  <span aria-current="page"><?= e($nome) ?></span>
</nav>

<article class="product-detail container">
  <div class="product-detail__grid">

    <!-- Galeria -->
    <div class="product-gallery" data-gallery>
      <div class="product-gallery__main">
        <?php if ($images !== []): ?>
          <img
            id="gallery-main-image"
            src="<?= e(product_image_url($images[0])) ?>"
            alt="<?= e($nome . ' — foto 1') ?>"
            width="960"
            height="720"
          >
        <?php else: ?>
          <div class="product-gallery__placeholder">Foto em breve</div>
        <?php endif; ?>
        <span class="product-gallery__badge badge-condition <?= e(condition_badge_class($condicao)) ?>">
          <?= e(condition_label($condicao)) ?>
        </span>
      </div>

      <?php if (count($images) > 1): ?>
        <div class="product-gallery__thumbs" role="list">
          <?php foreach ($images as $i => $img): ?>
            <button
              type="button"
              class="product-gallery__thumb<?= $i === 0 ? ' is-active' : '' ?>"
              role="listitem"
              data-gallery-src="<?= e(product_image_url($img)) ?>"
              data-gallery-alt="<?= e($nome . ' — foto ' . ($i + 1)) ?>"
              aria-label="Ver foto <?= $i + 1 ?>"
              aria-current="<?= $i === 0 ? 'true' : 'false' ?>"
            >
              <img src="<?= e(product_image_url($img)) ?>" alt="" width="160" height="120" loading="lazy">
            </button>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>

    <!-- Info -->
    <div class="product-detail__info">
      <div class="product-detail__meta">
        <span class="tag tag--brand"><?= e($marca) ?></span>
        <span class="tag"><?= e(type_label($tipo)) ?></span>
      </div>

      <h1 class="product-detail__title"><?= e($nome) ?></h1>

      <dl class="product-detail__facts">
        <div>
          <dt>Modelo</dt>
          <dd><?= e($modelo) ?></dd>
        </div>
        <div>
          <dt>Ano</dt>
          <dd><?= e((string) $ano) ?></dd>
        </div>
        <div>
          <dt>Condição</dt>
          <dd><?= e(condition_label($condicao)) ?></dd>
        </div>
      </dl>

      <div class="product-detail__price">
        <?php if (product_has_price($product)): ?>
          <span class="product-detail__price-value"><?= e(format_price($product['preco'])) ?></span>
        <?php else: ?>
          <span class="product-detail__price-ask">Consulte o valor</span>
        <?php endif; ?>
      </div>

      <a class="btn btn--whatsapp btn--lg product-detail__wa-desktop"
         href="<?= e($waUrl) ?>"
         target="_blank"
         rel="noopener noreferrer"
         data-whatsapp
         data-product="<?= e($waLabel) ?>">
        Falar no WhatsApp sobre este produto
      </a>

      <p class="product-detail__hint">Atendimento direto com a revenda — sem carrinho, sem cadastro.</p>
    </div>
  </div>

  <!-- Descrição -->
  <section class="product-detail__section" aria-labelledby="desc-titulo">
    <h2 id="desc-titulo">Descrição</h2>
    <div class="horizon horizon--sm" style="max-width:120px;margin:0.75rem 0 1.25rem" role="presentation"></div>
    <div class="product-detail__description">
      <?php foreach (preg_split("/\n\n+/", trim($descricao)) ?: [] as $paragraph): ?>
        <?php if (trim($paragraph) !== ''): ?>
          <p><?= nl2br(e(trim($paragraph))) ?></p>
        <?php endif; ?>
      <?php endforeach; ?>
    </div>
  </section>

  <!-- Especificações -->
  <?php if ($especificacoes !== []): ?>
    <section class="product-detail__section" aria-labelledby="specs-titulo">
      <h2 id="specs-titulo">Especificações técnicas</h2>
      <div class="horizon horizon--sm" style="max-width:120px;margin:0.75rem 0 1.25rem" role="presentation"></div>
      <table class="specs-table">
        <tbody>
          <?php foreach ($especificacoes as $label => $value): ?>
            <tr>
              <th scope="row"><?= e((string) $label) ?></th>
              <td><?= e((string) $value) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </section>
  <?php endif; ?>
</article>

<?php if ($related !== []): ?>
  <section class="section" aria-labelledby="relacionados-titulo">
    <div class="container">
      <div class="section__header">
        <div>
          <h2 id="relacionados-titulo">Produtos relacionados</h2>
          <p class="section__intro">Outras máquinas da mesma marca ou tipo.</p>
        </div>
        <a class="btn btn--ghost" href="<?= e(page_url('catalogo')) ?>">Ver catálogo</a>
      </div>
      <div class="product-grid">
        <?php foreach ($related as $product): ?>
          <?php require __DIR__ . '/../includes/product-card.php'; ?>
        <?php endforeach; ?>
      </div>
    </div>
  </section>
<?php endif; ?>

<!-- CTA sticky mobile -->
<div class="product-sticky-cta" role="region" aria-label="Contato WhatsApp">
  <a class="btn btn--whatsapp btn--lg btn--block"
     href="<?= e($waUrl) ?>"
     target="_blank"
     rel="noopener noreferrer"
     data-whatsapp
     data-product="<?= e($waLabel) ?>">
    Falar no WhatsApp sobre este produto
  </a>
</div>

<?php require __DIR__ . '/../includes/footer.php'; ?>
