<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/csrf.php';
require_once __DIR__ . '/../includes/products-repository.php';
require_once __DIR__ . '/../includes/products.php';
require_once __DIR__ . '/../includes/product-validate.php';
require_once __DIR__ . '/../includes/upload.php';

auth_require();

$id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
$editing = $id > 0;
$product = $editing ? product_by_id($id) : null;

if ($editing && !$product) {
    http_response_code(404);
    exit('Produto não encontrado.');
}

$errors = [];
$values = [
    'nome' => $product['nome'] ?? '',
    'marca' => $product['marca'] ?? '',
    'modelo' => $product['modelo'] ?? '',
    'tipo' => $product['tipo'] ?? 'trator',
    'ano' => isset($product['ano']) ? (string) $product['ano'] : '',
    'condicao' => $product['condicao'] ?? 'usado',
    'preco' => product_has_price($product ?? []) ? number_format((float) $product['preco'], 2, ',', '.') : '',
    'specs_resumo' => $product['specs_resumo'] ?? '',
    'descricao' => $product['descricao'] ?? '',
    'destaque' => !empty($product['destaque']),
    'especificacoes' => $product['especificacoes'] ?? ['Potência' => '', 'Horas de uso' => ''],
];

$existingImages = $editing ? product_images_rows($id) : [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_require();

    $values = [
        'nome' => (string) ($_POST['nome'] ?? ''),
        'marca' => (string) ($_POST['marca'] ?? ''),
        'modelo' => (string) ($_POST['modelo'] ?? ''),
        'tipo' => (string) ($_POST['tipo'] ?? ''),
        'ano' => (string) ($_POST['ano'] ?? ''),
        'condicao' => (string) ($_POST['condicao'] ?? ''),
        'preco' => (string) ($_POST['preco'] ?? ''),
        'specs_resumo' => (string) ($_POST['specs_resumo'] ?? ''),
        'descricao' => (string) ($_POST['descricao'] ?? ''),
        'destaque' => !empty($_POST['destaque']),
        'especificacoes' => [],
    ];

    $result = validate_product_input($_POST, $editing ? $id : null);
    $errors = $result['errors'];

    // Rebuild specs for redisplay
    $sk = $_POST['spec_key'] ?? [];
    $sv = $_POST['spec_val'] ?? [];
    $specDisplay = [];
    if (is_array($sk) && is_array($sv)) {
        foreach ($sk as $i => $k) {
            $specDisplay[trim((string) $k)] = trim((string) ($sv[$i] ?? ''));
        }
    }
    $values['especificacoes'] = $specDisplay !== [] ? $specDisplay : ['' => ''];

    $removeIds = [];
    if (!empty($_POST['remover_foto']) && is_array($_POST['remover_foto'])) {
        foreach ($_POST['remover_foto'] as $rid) {
            $rid = (int) $rid;
            if ($rid > 0) {
                $removeIds[] = $rid;
            }
        }
    }

    $upload = upload_product_images('fotos');
    $errors = array_merge($errors, $upload['errors']);

    if ($errors === []) {
        try {
            if ($editing) {
                product_update($id, $result['data'], $upload['ok'], $removeIds);
                $slug = $result['data']['slug'];
            } else {
                $newId = product_create($result['data'], $upload['ok']);
                $slug = $result['data']['slug'];
                unset($newId);
            }
            header('Location: /admin/?ok=salvo&slug=' . rawurlencode($slug));
            exit;
        } catch (Throwable $e) {
            app_log('Salvar produto: ' . $e->getMessage());
            $errors[] = 'Não foi possível salvar. Tente de novo em alguns instantes.';
        }
    }

    $existingImages = $editing ? product_images_rows($id) : [];
}

$adminTitle = $editing ? 'Editar produto' : 'Novo produto';
require __DIR__ . '/includes/admin-header.php';

$specs = $values['especificacoes'];
if ($specs === []) {
    $specs = ['' => ''];
}
?>

<div class="admin-toolbar">
  <div>
    <h1 style="font-size:1.75rem;margin:0"><?= $editing ? 'Editar produto' : 'Cadastrar produto' ?></h1>
    <p style="color:var(--color-muted);margin:0.35rem 0 0">Preencha os campos abaixo. Os marcados com * são obrigatórios.</p>
  </div>
  <a class="btn btn--ghost" href="/admin/">Voltar à lista</a>
</div>

<?php if ($errors !== []): ?>
  <div class="admin-alert admin-alert--error" role="alert">
    <strong>Quase lá — confira o que falta:</strong>
    <ul>
      <?php foreach ($errors as $err): ?>
        <li><?= e($err) ?></li>
      <?php endforeach; ?>
    </ul>
  </div>
<?php endif; ?>

<form class="admin-card" method="post" action="<?= e($editing ? '/admin/produto-form.php?id=' . $id : '/admin/produto-form.php') ?>" enctype="multipart/form-data" novalidate>
  <?= csrf_field() ?>

  <div class="admin-form-grid admin-form-grid--2">
    <div class="admin-field">
      <label for="nome">Nome do produto *</label>
      <p class="hint">Como aparece no site. Ex.: John Deere 6110J</p>
      <input type="text" id="nome" name="nome" value="<?= e((string) $values['nome']) ?>" required maxlength="160">
    </div>

    <div class="admin-field">
      <label for="marca">Marca *</label>
      <p class="hint">Ex.: John Deere, Massey Ferguson, Valtra</p>
      <input type="text" id="marca" name="marca" value="<?= e((string) $values['marca']) ?>" required maxlength="80">
    </div>

    <div class="admin-field">
      <label for="modelo">Modelo *</label>
      <p class="hint">Ex.: 6110J, 4292, BH180</p>
      <input type="text" id="modelo" name="modelo" value="<?= e((string) $values['modelo']) ?>" required maxlength="80">
    </div>

    <div class="admin-field">
      <label for="tipo">Tipo de máquina *</label>
      <select id="tipo" name="tipo" required>
        <?php foreach (MACHINE_TYPES as $key => $label): ?>
          <option value="<?= e($key) ?>" <?= $values['tipo'] === $key ? 'selected' : '' ?>><?= e($label) ?></option>
        <?php endforeach; ?>
      </select>
    </div>

    <div class="admin-field">
      <label for="ano">Ano *</label>
      <input type="number" id="ano" name="ano" value="<?= e((string) $values['ano']) ?>" required min="1970" max="<?= (int) date('Y') + 1 ?>">
    </div>

    <div class="admin-field">
      <label for="condicao">Condição *</label>
      <select id="condicao" name="condicao" required>
        <?php foreach (CONDITIONS as $key => $label): ?>
          <option value="<?= e($key) ?>" <?= $values['condicao'] === $key ? 'selected' : '' ?>><?= e($label) ?></option>
        <?php endforeach; ?>
      </select>
    </div>

    <div class="admin-field">
      <label for="preco">Preço (opcional)</label>
      <p class="hint">Deixe em branco para mostrar “Consulte o valor”. Ex.: 285000 ou 285.000,00</p>
      <input type="text" id="preco" name="preco" value="<?= e((string) $values['preco']) ?>" inputmode="decimal">
    </div>

    <div class="admin-field">
      <label for="specs_resumo">Resumo curto (opcional)</label>
      <p class="hint">Aparece no card do catálogo. Ex.: 110 cv · 4x4</p>
      <input type="text" id="specs_resumo" name="specs_resumo" value="<?= e((string) $values['specs_resumo']) ?>" maxlength="160">
    </div>
  </div>

  <div class="admin-field">
    <label for="descricao">Descrição *</label>
    <p class="hint">Texto livre para a página do produto. Pode usar parágrafos.</p>
    <textarea id="descricao" name="descricao" required><?= e((string) $values['descricao']) ?></textarea>
  </div>

  <fieldset class="admin-field" style="border:0;padding:0;margin:0 0 1.25rem">
    <legend style="font-weight:600;margin-bottom:0.35rem">Especificações técnicas</legend>
    <p class="hint" style="margin-bottom:0.75rem">Ex.: Potência = 110 cv. Clique em “Adicionar especificação” para mais linhas.</p>
    <div class="specs-editor" id="specs-editor">
      <?php foreach ($specs as $sk => $sv): ?>
        <div class="specs-row">
          <input type="text" name="spec_key[]" placeholder="Nome (ex.: Potência)" value="<?= e((string) $sk) ?>" maxlength="80">
          <input type="text" name="spec_val[]" placeholder="Valor (ex.: 110 cv)" value="<?= e((string) $sv) ?>" maxlength="120">
          <button type="button" class="btn btn--ghost btn--sm js-remove-spec" aria-label="Remover linha">✕</button>
        </div>
      <?php endforeach; ?>
    </div>
    <button type="button" class="btn btn--ghost btn--sm" id="add-spec">+ Adicionar especificação</button>
  </fieldset>

  <div class="admin-field">
    <label for="fotos">Fotos do produto</label>
    <p class="hint">JPG, PNG ou WebP · até 5 MB cada. Você pode enviar várias de uma vez.</p>
    <input type="file" id="fotos" name="fotos[]" accept="image/jpeg,image/png,image/webp" multiple>
    <div class="photo-preview" id="photo-preview-new" aria-live="polite"></div>
  </div>

  <?php if ($existingImages !== []): ?>
    <div class="admin-field">
      <span style="font-weight:600">Fotos já salvas</span>
      <p class="hint">Marque “Remover” nas que quiser apagar ao salvar.</p>
      <div class="photo-preview">
        <?php foreach ($existingImages as $img): ?>
          <?php
            $src = str_starts_with($img['arquivo'], 'asset:')
              ? product_image_url('asset:' . substr($img['arquivo'], 6))
              : upload_public_url($img['arquivo']);
          ?>
          <div class="photo-preview__item">
            <img src="<?= e($src) ?>" alt="">
            <label>
              <input type="checkbox" name="remover_foto[]" value="<?= (int) $img['id'] ?>">
              Remover
            </label>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  <?php endif; ?>

  <label class="admin-check">
    <input type="checkbox" name="destaque" value="1" <?= !empty($values['destaque']) ? 'checked' : '' ?>>
    Mostrar este produto em destaque na página inicial
  </label>

  <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1.5rem">
    <button type="submit" class="btn btn--whatsapp btn--lg"><?= $editing ? 'Salvar alterações' : 'Cadastrar produto' ?></button>
    <a class="btn btn--ghost btn--lg" href="/admin/">Cancelar</a>
  </div>
</form>

<?php require __DIR__ . '/includes/admin-footer.php'; ?>
