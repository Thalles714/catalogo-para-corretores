<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/csrf.php';
require_once __DIR__ . '/../includes/products-repository.php';
require_once __DIR__ . '/../includes/products.php';

auth_require();

$q = isset($_GET['q']) ? trim((string) $_GET['q']) : '';
if (str_len($q) > 80) {
    $q = str_cut($q, 0, 80);
}

$produtos = products_admin_list($q !== '' ? $q : null);
$flash = isset($_GET['ok']) ? (string) $_GET['ok'] : '';

$adminTitle = 'Produtos';
require __DIR__ . '/includes/admin-header.php';
?>

<div class="admin-toolbar">
  <div>
    <h1 style="font-size:1.75rem;margin:0">Seus produtos</h1>
    <p style="color:var(--color-muted);margin:0.35rem 0 0">Cadastre, edite ou remova máquinas do site.</p>
  </div>
  <a class="btn btn--whatsapp" href="/admin/produto-form.php">+ Cadastrar produto</a>
</div>

<?php if ($flash === 'salvo'): ?>
  <div class="admin-alert admin-alert--ok" role="status">
    Produto salvo com sucesso!
    <?php if (!empty($_GET['slug'])): ?>
      <a href="<?= e(product_url(['slug' => (string) $_GET['slug']])) ?>" target="_blank" rel="noopener">Ver como ficou no site</a>
    <?php endif; ?>
  </div>
<?php elseif ($flash === 'excluido'): ?>
  <div class="admin-alert admin-alert--ok" role="status">Produto excluído.</div>
<?php endif; ?>

<div class="admin-toolbar">
  <form method="get" action="/admin/" role="search">
    <label class="visually-hidden" for="q">Buscar</label>
    <input type="search" id="q" name="q" value="<?= e($q) ?>" placeholder="Buscar por nome, marca ou modelo">
    <button type="submit" class="btn btn--ghost">Buscar</button>
    <?php if ($q !== ''): ?>
      <a class="btn btn--ghost" href="/admin/">Limpar</a>
    <?php endif; ?>
  </form>
</div>

<?php if ($produtos === []): ?>
  <div class="admin-card">
    <p>Nenhum produto encontrado<?= $q !== '' ? ' para essa busca' : '' ?>.</p>
    <p style="margin-top:1rem"><a class="btn btn--whatsapp" href="/admin/produto-form.php">Cadastrar o primeiro produto</a></p>
  </div>
<?php else: ?>
  <div class="admin-table-wrap">
    <table class="admin-table">
      <thead>
        <tr>
          <th>Produto</th>
          <th>Ano</th>
          <th>Condição</th>
          <th>Ações</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($produtos as $p): ?>
          <tr>
            <td>
              <strong><?= e((string) $p['nome']) ?></strong><br>
              <span style="color:var(--color-muted);font-size:0.9rem">
                <?= e((string) $p['marca']) ?> · <?= e(type_label((string) $p['tipo'])) ?>
              </span>
            </td>
            <td><?= e((string) $p['ano']) ?></td>
            <td><?= e(condition_label((string) $p['condicao'])) ?></td>
            <td>
              <div class="admin-actions">
                <a class="btn btn--secondary btn--sm" href="/admin/produto-form.php?id=<?= (int) $p['id'] ?>">Editar</a>
                <form method="post" action="/admin/produto-excluir.php" class="js-confirm-delete" data-nome="<?= e((string) $p['nome']) ?>">
                  <?= csrf_field() ?>
                  <input type="hidden" name="id" value="<?= (int) $p['id'] ?>">
                  <button type="submit" class="btn btn--ghost btn--sm">Excluir</button>
                </form>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
<?php endif; ?>

<?php require __DIR__ . '/includes/admin-footer.php'; ?>
