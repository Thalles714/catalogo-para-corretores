<?php
/**
 * Partial: card de produto
 * Espera: $product (array)
 */
declare(strict_types=1);

$nome = (string) $product['nome'];
$condicao = (string) $product['condicao'];
$marca = (string) $product['marca'];
$tipo = (string) $product['tipo'];
$ano = (int) $product['ano'];
$specs = (string) ($product['specs_resumo'] ?? '');
$url = product_url($product);
$wa = whatsapp_url($nome);
$images = product_images($product);
$thumb = $images[0] ?? null;
?>
<article class="product-card">
  <div class="product-card__media">
    <?php if ($thumb): ?>
      <img src="<?= e(product_image_url($thumb)) ?>" alt="<?= e($nome) ?>" loading="lazy" width="640" height="480">
    <?php else: ?>
      <div class="product-card__media-placeholder" aria-hidden="true">Foto em breve</div>
    <?php endif; ?>
    <span class="product-card__badge badge-condition <?= e(condition_badge_class($condicao)) ?>">
      <?= e(condition_label($condicao)) ?>
    </span>
  </div>
  <div class="product-card__body">
    <div class="product-card__meta">
      <span class="tag tag--brand"><?= e($marca) ?></span>
      <span class="tag"><?= e(type_label($tipo)) ?></span>
    </div>
    <h3 class="product-card__title">
      <a href="<?= e($url) ?>"><?= e($nome) ?></a>
    </h3>
    <p class="product-card__specs">
      Ano <?= e((string) $ano) ?><?= $specs !== '' ? ' · ' . e($specs) : '' ?>
    </p>
    <div class="product-card__actions">
      <a class="btn btn--secondary btn--sm" href="<?= e($url) ?>">Ver detalhes</a>
      <a class="btn btn--whatsapp btn--sm"
         href="<?= e($wa) ?>"
         target="_blank"
         rel="noopener noreferrer"
         data-whatsapp
         data-product="<?= e($nome) ?>">
        WhatsApp
      </a>
    </div>
  </div>
</article>
