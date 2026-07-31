<?php
/**
 * Bootstrap do banco: cria tabelas, admin padrão e (opcional) seeds da Parte 2.
 *
 * CLI: php includes/install-db.php
 * ou acesse uma vez (protegido por flag) — preferir CLI.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

function install_schema(): void
{
    $pdo = db();
    $driver = db_driver();

    if ($driver === 'sqlite') {
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS usuarios_admin (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                criado_em TEXT NOT NULL,
                ultimo_acesso TEXT NULL
            )'
        );
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS login_tentativas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ip TEXT NOT NULL,
                usuario_tentativa TEXT NOT NULL DEFAULT \'\',
                sucesso INTEGER NOT NULL DEFAULT 0,
                criado_em TEXT NOT NULL
            )'
        );
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS produtos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT NOT NULL UNIQUE,
                nome TEXT NOT NULL,
                marca TEXT NOT NULL,
                modelo TEXT NOT NULL,
                tipo TEXT NOT NULL,
                ano INTEGER NOT NULL,
                condicao TEXT NOT NULL,
                preco REAL NULL,
                specs_resumo TEXT NOT NULL DEFAULT \'\',
                destaque INTEGER NOT NULL DEFAULT 0,
                descricao TEXT NOT NULL,
                especificacoes TEXT NOT NULL DEFAULT \'{}\',
                ativo INTEGER NOT NULL DEFAULT 1,
                criado_em TEXT NOT NULL,
                atualizado_em TEXT NOT NULL
            )'
        );
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS produto_imagens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                produto_id INTEGER NOT NULL,
                arquivo TEXT NOT NULL,
                ordem INTEGER NOT NULL DEFAULT 0,
                alt TEXT NOT NULL DEFAULT \'\',
                FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
            )'
        );
    } else {
        // MySQL: executar docs/schema.mysql.sql manualmente no phpMyAdmin
        // ou espelhar CREATE aqui se a tabela não existir
        $sql = file_get_contents(dirname(__DIR__) . '/docs/schema.mysql.sql');
        if ($sql) {
            $pdo->exec($sql);
        }
    }
}

function install_admin_user(string $usuario, string $senha): void
{
    $stmt = db()->prepare('SELECT id FROM usuarios_admin WHERE usuario = :u LIMIT 1');
    $stmt->execute(['u' => $usuario]);
    if ($stmt->fetch()) {
        return;
    }
    $ins = db()->prepare(
        'INSERT INTO usuarios_admin (usuario, password_hash, criado_em) VALUES (:u, :h, :c)'
    );
    $ins->execute([
        'u' => $usuario,
        'h' => auth_hash_password($senha),
        'c' => date('Y-m-d H:i:s'),
    ]);
}

function install_seed_products(): void
{
    $count = (int) db()->query('SELECT COUNT(*) FROM produtos')->fetchColumn();
    if ($count > 0) {
        return;
    }

    require_once __DIR__ . '/products-repository.php';
    $seed = require __DIR__ . '/products-data.php';
    $cfg = app_config();
    $uploadDir = rtrim((string) $cfg['upload_dir'], '/\\');
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0750, true);
    }

    foreach ($seed as $p) {
        $copied = [];
        foreach (($p['imagens'] ?? []) as $rel) {
            $rel = (string) $rel;
            // seeds usam SVG em assets/img/products — copiar para uploads com nome seguro
            $src = dirname(__DIR__) . '/assets/img/' . ltrim($rel, '/');
            if (!is_file($src)) {
                continue;
            }
            $ext = pathinfo($src, PATHINFO_EXTENSION) ?: 'svg';
            // SVG não é aceito no upload do admin; para seed de demo copiamos como arquivo estático referenciado
            // Mantemos referência via caminho especial: se começar com products/, o hydrate já usa upload:
            // Para seed, copiamos e registramos
            if (!in_array(strtolower($ext), ['jpg', 'jpeg', 'png', 'webp'], true)) {
                // Referenciar placeholder SVG via path público assets (não upload)
                $copied[] = ['kind' => 'asset', 'path' => $rel];
                continue;
            }
            $name = bin2hex(random_bytes(8)) . '.' . strtolower($ext);
            copy($src, $uploadDir . DIRECTORY_SEPARATOR . $name);
            $copied[] = ['kind' => 'upload', 'path' => $name];
        }

        $id = product_create([
            'slug' => (string) $p['slug'],
            'nome' => (string) $p['nome'],
            'marca' => (string) $p['marca'],
            'modelo' => (string) $p['modelo'],
            'tipo' => (string) $p['tipo'],
            'ano' => (int) $p['ano'],
            'condicao' => (string) $p['condicao'],
            'preco' => $p['preco'] ?? null,
            'specs_resumo' => (string) ($p['specs_resumo'] ?? ''),
            'destaque' => !empty($p['destaque']),
            'descricao' => (string) $p['descricao'],
            'especificacoes' => is_array($p['especificacoes'] ?? null) ? $p['especificacoes'] : [],
        ], []);

        // Anexar imagens: uploads reais OU registrar path asset no campo arquivo com prefixo asset:
        $ord = 0;
        $stmt = db()->prepare(
            'INSERT INTO produto_imagens (produto_id, arquivo, ordem, alt) VALUES (:pid, :arquivo, :ordem, :alt)'
        );
        foreach ($copied as $img) {
            $arquivo = $img['kind'] === 'asset' ? ('asset:' . $img['path']) : $img['path'];
            $stmt->execute([
                'pid' => $id,
                'arquivo' => $arquivo,
                'ordem' => $ord++,
                'alt' => '',
            ]);
        }
    }
}

// Execução CLI
if (PHP_SAPI === 'cli' && isset($argv[0]) && basename($argv[0]) === 'install-db.php') {
    $adminPassword = getenv('PIAUI_ADMIN_PASSWORD');
    if (!is_string($adminPassword) || $adminPassword === '') {
        $adminPassword = $argv[1] ?? '';
    }
    if (!is_string($adminPassword) || $adminPassword === '') {
        fwrite(
            STDERR,
            "Defina a senha do admin via PIAUI_ADMIN_PASSWORD ou passe-a como 1º argumento.\n"
            . "Ex.: php includes/install-db.php\n"
            . "  ou: php includes/install-db.php \"sua-senha-forte\"\n"
        );
        exit(1);
    }
    if (strlen($adminPassword) < 12) {
        fwrite(STDERR, "A senha do admin deve ter pelo menos 12 caracteres.\n");
        exit(1);
    }

    install_schema();
    install_admin_user('admin', $adminPassword);
    install_seed_products();
    echo "OK: banco instalado.\n";
    echo "Usuario: admin\n";
    echo "Senha: (definida por você; não é exibida nem versionada neste script)\n";
    echo "Em producao, use senha exclusiva e nao a documente no repositorio.\n";
}
