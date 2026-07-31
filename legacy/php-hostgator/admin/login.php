<?php
declare(strict_types=1);

require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../includes/csrf.php';

auth_session_start();

if (auth_check()) {
    header('Location: /admin/');
    exit;
}

$error = '';
$usuario = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_require();
    $usuario = trim((string) ($_POST['usuario'] ?? ''));
    $senha = (string) ($_POST['senha'] ?? '');

    if ($usuario === '' || $senha === '') {
        $error = 'Preencha usuário e senha.';
    } elseif (auth_is_locked(client_ip())) {
        $error = 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
    } elseif (!auth_attempt_login($usuario, $senha)) {
        $error = auth_is_locked(client_ip())
            ? 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
            : 'Usuário ou senha incorretos.';
    } else {
        header('Location: /admin/');
        exit;
    }
}

$adminTitle = 'Entrar';
require __DIR__ . '/includes/admin-header.php';
?>

<div class="admin-card admin-login">
  <h1>Área do administrador</h1>
  <p class="lead">Entre com seu usuário e senha para gerenciar os produtos do site.</p>

  <?php if ($error !== ''): ?>
    <div class="admin-alert admin-alert--error" role="alert"><?= e($error) ?></div>
  <?php endif; ?>

  <form method="post" action="/admin/login.php" autocomplete="username">
    <?= csrf_field() ?>
    <div class="admin-field">
      <label for="usuario">Usuário</label>
      <input type="text" id="usuario" name="usuario" value="<?= e($usuario) ?>" required autocomplete="username">
    </div>
    <div class="admin-field">
      <label for="senha">Senha</label>
      <input type="password" id="senha" name="senha" required autocomplete="current-password">
    </div>
    <button type="submit" class="btn btn--whatsapp btn--lg btn--block">Entrar</button>
  </form>
</div>

<?php require __DIR__ . '/includes/admin-footer.php'; ?>
