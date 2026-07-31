<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/products.php';

$pageTitle = 'Catálogo — ' . SITE_NAME;
$pageDescription = 'Busque tratores, implementos e colheitadeiras. Filtre por tipo, marca, condição e ano.';
$currentPage = 'catalogo';

// --- Filtros (whitelist) ---
$tipo = isset($_GET['tipo']) ? (string) $_GET['tipo'] : '';
$marca = isset($_GET['marca']) ? trim((string) $_GET['marca']) : '';
$condicao = isset($_GET['condicao']) ? (string) $_GET['condicao'] : '';
$anoMinRaw = isset($_GET['ano_min']) ? (string) $_GET['ano_min'] : '';

if ($tipo !== '' && !isset(MACHINE_TYPES[$tipo])) {
    $tipo = '';
}
if ($condicao !== '' && !isset(CONDITIONS[$condicao])) {
    $condicao = '';
}

$brands = products_brands();
if ($marca !== '' && !in_array($marca, $brands, true)) {
    $marca = '';
}

$anoMin = 0;
$anoOptions = [2010, 2015, 2018, 2020, 2022];
if ($anoMinRaw !== '' && in_array((int) $anoMinRaw, $anoOptions, true)) {
    $anoMin = (int) $anoMinRaw;
}

$filters = array_filter([
    'tipo' => $tipo,
    'marca' => $marca,
    'condicao' => $condicao,
    'ano_min' => $anoMin ?: null,
]);

$filtered = products_filter([
    'tipo' => $tipo,
    'marca' => $marca,
    'condicao' => $condicao,
    'ano_min' => $anoMin,
]);

$total = count($filtered);
$perPage = CATALOG_PER_PAGE;
$totalPages = max(1, (int) ceil($total / $perPage));
$page = isset($_GET['pagina']) ? (int) $_GET['pagina'] : 1;
if ($page < 1) {
    $page = 1;
}
if ($page > $totalPages) {
    $page = $totalPages;
}
$offset = ($page - 1) * $perPage;
$pageItems = array_slice($filtered, $offset, $perPage);

/**
 * Monta query string preservando filtros.
 */
function catalog_query(array $overrides = []): string
{
    $params = array_merge([
        'tipo' => $_GET['tipo'] ?? '',
        'marca' => $_GET['marca'] ?? '',
        'condicao' => $_GET['condicao'] ?? '',
        'ano_min' => $_GET['ano_min'] ?? '',
        'pagina' => $_GET['pagina'] ?? '1',
    ], $overrides);

    $params = array_filter(
        $params,
        static fn($v): bool => $v !== '' && $v !== null && $v !== '0'
    );

    return $params === [] ? '/catalogo' : '/catalogo?' . http_build_query($params);
}

require __DIR__ . '/../includes/header.php';
?>

<section class="page-hero">
  <div class="container">
    <h1>Catálogo</h1>
    <p>Encontre a máquina certa. Use os filtros ou fale direto no WhatsApp.</p>
  </div>
</section>

<div class="container catalog-layout">
  <div class="catalog-toolbar" style="grid-column:1/-1">
    <p class="catalog-count" aria-live="polite">
      <?= $total === 0 ? 'Nenhuma máquina encontrada' : ($total === 1 ? '1 máquina' : $total . ' máquinas') ?>
      <?php if ($filters !== []): ?>
        <span> com os filtros selecionados</span>
      <?php endif; ?>
    </p>
    <button type="button"
            class="btn btn--ghost btn--sm filter-drawer-toggle"
            id="filter-open"
            aria-controls="filter-panel"
            aria-expanded="false">
      Filtros
    </button>
  </div>

  <div class="filter-drawer-backdrop" id="filter-backdrop"></div>

  <aside class="filter-panel" id="filter-panel" aria-label="Filtros do catálogo">
    <div class="filter-panel__header">
      <h2>Filtros</h2>
      <button type="button" class="filter-panel__close" id="filter-close" aria-label="Fechar filtros">&times;</button>
    </div>

    <form class="filter-bar" id="catalog-filters" method="get" action="/catalogo">
      <p class="filter-bar__title">Tipo de máquina</p>
      <div class="filter-chips" role="group" aria-label="Tipo de máquina">
        <button type="button"
                class="filter-chip"
                data-filter-tipo=""
                aria-pressed="<?= $tipo === '' ? 'true' : 'false' ?>">Todos</button>
        <?php foreach (MACHINE_TYPES as $key => $label): ?>
          <button type="button"
                  class="filter-chip"
                  data-filter-tipo="<?= e($key) ?>"
                  aria-pressed="<?= $tipo === $key ? 'true' : 'false' ?>"><?= e($label) ?></button>
        <?php endforeach; ?>
      </div>
      <input type="hidden" name="tipo" value="<?= e($tipo) ?>">

      <div class="filter-bar__row" style="margin-top:1rem">
        <div class="filter-field">
          <label for="filtro-marca">Marca</label>
          <select id="filtro-marca" name="marca">
            <option value="">Todas</option>
            <?php foreach ($brands as $brand): ?>
              <option value="<?= e($brand) ?>" <?= $marca === $brand ? 'selected' : '' ?>><?= e($brand) ?></option>
            <?php endforeach; ?>
          </select>
        </div>

        <div class="filter-field">
          <label for="filtro-condicao">Condição</label>
          <select id="filtro-condicao" name="condicao">
            <option value="">Todas</option>
            <?php foreach (CONDITIONS as $key => $label): ?>
              <option value="<?= e($key) ?>" <?= $condicao === $key ? 'selected' : '' ?>><?= e($label) ?></option>
            <?php endforeach; ?>
          </select>
        </div>

        <div class="filter-field">
          <label for="filtro-ano">Ano a partir de</label>
          <select id="filtro-ano" name="ano_min">
            <option value="">Qualquer</option>
            <?php foreach ($anoOptions as $ano): ?>
              <option value="<?= $ano ?>" <?= $anoMin === $ano ? 'selected' : '' ?>><?= $ano ?></option>
            <?php endforeach; ?>
          </select>
        </div>
      </div>

      <div class="filter-bar__actions" style="margin-top:1.25rem">
        <button type="submit" class="btn btn--whatsapp btn--sm">Aplicar filtros</button>
        <a class="btn btn--ghost btn--sm" href="/catalogo">Limpar</a>
      </div>
    </form>
  </aside>

  <div class="catalog-results">
    <?php if ($pageItems === []): ?>
      <div class="catalog-empty">
        <p>Nenhuma máquina com esses filtros.</p>
        <p style="margin-top:1rem"><a class="btn btn--secondary btn--sm" href="/catalogo">Limpar filtros</a></p>
      </div>
    <?php else: ?>
      <div class="product-grid">
        <?php foreach ($pageItems as $product): ?>
          <?php require __DIR__ . '/../includes/product-card.php'; ?>
        <?php endforeach; ?>
      </div>

      <?php if ($totalPages > 1): ?>
        <nav aria-label="Paginação">
          <ul class="pagination">
            <li>
              <?php if ($page > 1): ?>
                <a href="<?= e(catalog_query(['pagina' => (string) ($page - 1)])) ?>" aria-label="Página anterior">Anterior</a>
              <?php else: ?>
                <span class="is-disabled">Anterior</span>
              <?php endif; ?>
            </li>

            <?php for ($i = 1; $i <= $totalPages; $i++): ?>
              <li>
                <?php if ($i === $page): ?>
                  <span class="is-current" aria-current="page"><?= $i ?></span>
                <?php else: ?>
                  <a href="<?= e(catalog_query(['pagina' => (string) $i])) ?>"><?= $i ?></a>
                <?php endif; ?>
              </li>
            <?php endfor; ?>

            <li>
              <?php if ($page < $totalPages): ?>
                <a href="<?= e(catalog_query(['pagina' => (string) ($page + 1)])) ?>" aria-label="Próxima página">Próxima</a>
              <?php else: ?>
                <span class="is-disabled">Próxima</span>
              <?php endif; ?>
            </li>
          </ul>
        </nav>
      <?php endif; ?>
    <?php endif; ?>
  </div>
</div>

<?php require __DIR__ . '/../includes/footer.php'; ?>
