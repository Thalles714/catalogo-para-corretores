<?php
/**
 * Repositório de produtos (CRUD) — prepared statements.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/upload.php';

function slugify(string $text): string
{
    $text = str_lower(trim($text));
    $map = [
        'á'=>'a','à'=>'a','ã'=>'a','â'=>'a','ä'=>'a',
        'é'=>'e','ê'=>'e','ë'=>'e',
        'í'=>'i','ï'=>'i',
        'ó'=>'o','ô'=>'o','õ'=>'o','ö'=>'o',
        'ú'=>'u','ü'=>'u',
        'ç'=>'c','ñ'=>'n',
    ];
    $text = strtr($text, $map);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
    $text = trim($text, '-');
    return $text !== '' ? $text : 'produto';
}

function product_build_slug(string $tipo, string $marca, string $modelo, int $ano, ?int $excludeId = null): string
{
    $base = slugify($tipo . '-' . $marca . '-' . $modelo . '-' . $ano);
    $slug = $base;
    $n = 2;
    while (product_slug_exists($slug, $excludeId)) {
        $slug = $base . '-' . $n;
        $n++;
    }
    return $slug;
}

function product_slug_exists(string $slug, ?int $excludeId = null): bool
{
    if ($excludeId) {
        $stmt = db()->prepare('SELECT id FROM produtos WHERE slug = :s AND id != :id LIMIT 1');
        $stmt->execute(['s' => $slug, 'id' => $excludeId]);
    } else {
        $stmt = db()->prepare('SELECT id FROM produtos WHERE slug = :s LIMIT 1');
        $stmt->execute(['s' => $slug]);
    }
    return (bool) $stmt->fetch();
}

/**
 * @param array<string,string> $especificacoes
 */
function product_encode_specs(array $especificacoes): string
{
    $clean = [];
    foreach ($especificacoes as $k => $v) {
        $k = trim((string) $k);
        $v = trim((string) $v);
        if ($k === '' || $v === '') {
            continue;
        }
        $clean[$k] = $v;
    }
    return json_encode($clean, JSON_UNESCAPED_UNICODE) ?: '{}';
}

/**
 * @return array<string,string>
 */
function product_decode_specs(mixed $raw): array
{
    if (is_array($raw)) {
        $out = [];
        foreach ($raw as $k => $v) {
            $out[(string) $k] = (string) $v;
        }
        return $out;
    }
    if (!is_string($raw) || $raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        return [];
    }
    $out = [];
    foreach ($decoded as $k => $v) {
        $out[(string) $k] = (string) $v;
    }
    return $out;
}

/**
 * Normaliza linha do banco para o formato usado nas páginas públicas.
 *
 * @param array<string,mixed> $row
 * @return array<string,mixed>
 */
function product_hydrate(array $row, bool $withImages = true): array
{
    $id = (int) $row['id'];
    $imagens = [];
    if ($withImages) {
        $stmt = db()->prepare(
            'SELECT arquivo FROM produto_imagens WHERE produto_id = :id ORDER BY ordem ASC, id ASC'
        );
        $stmt->execute(['id' => $id]);
        foreach ($stmt->fetchAll() as $img) {
            $arquivo = (string) $img['arquivo'];
            if (str_starts_with($arquivo, 'asset:')) {
                $imagens[] = 'asset:' . ltrim(substr($arquivo, 6), '/');
            } else {
                $imagens[] = 'upload:' . basename($arquivo);
            }
        }
    }

    $preco = $row['preco'];
    if ($preco === null || $preco === '') {
        $preco = null;
    } else {
        $preco = (float) $preco;
    }

    return [
        'id' => $id,
        'slug' => (string) $row['slug'],
        'nome' => (string) $row['nome'],
        'marca' => (string) $row['marca'],
        'modelo' => (string) $row['modelo'],
        'tipo' => (string) $row['tipo'],
        'ano' => (int) $row['ano'],
        'condicao' => (string) $row['condicao'],
        'preco' => $preco,
        'specs_resumo' => (string) ($row['specs_resumo'] ?? ''),
        'destaque' => !empty($row['destaque']),
        'descricao' => (string) $row['descricao'],
        'especificacoes' => product_decode_specs($row['especificacoes'] ?? '{}'),
        'imagens' => $imagens,
        'ativo' => !empty($row['ativo']),
    ];
}

/**
 * @return list<array<string,mixed>>
 */
function products_all_db(bool $onlyActive = true): array
{
    $sql = 'SELECT * FROM produtos';
    if ($onlyActive) {
        $sql .= ' WHERE ativo = 1';
    }
    $sql .= ' ORDER BY destaque DESC, atualizado_em DESC, id DESC';
    $rows = db()->query($sql)->fetchAll();
    return array_map(static fn(array $r): array => product_hydrate($r), $rows);
}

function product_by_slug_db(string $slug, bool $onlyActive = true): ?array
{
    $sql = 'SELECT * FROM produtos WHERE slug = :s';
    if ($onlyActive) {
        $sql .= ' AND ativo = 1';
    }
    $sql .= ' LIMIT 1';
    $stmt = db()->prepare($sql);
    $stmt->execute(['s' => $slug]);
    $row = $stmt->fetch();
    return $row ? product_hydrate($row) : null;
}

function product_by_id(int $id): ?array
{
    $stmt = db()->prepare('SELECT * FROM produtos WHERE id = :id LIMIT 1');
    $stmt->execute(['id' => $id]);
    $row = $stmt->fetch();
    return $row ? product_hydrate($row) : null;
}

/**
 * @return list<array<string,mixed>>
 */
function products_admin_list(?string $q = null): array
{
    if ($q === null || trim($q) === '') {
        $rows = db()->query('SELECT * FROM produtos ORDER BY atualizado_em DESC, id DESC')->fetchAll();
    } else {
        $like = '%' . trim($q) . '%';
        $stmt = db()->prepare(
            'SELECT * FROM produtos
             WHERE nome LIKE :q OR marca LIKE :q2 OR modelo LIKE :q3 OR slug LIKE :q4
             ORDER BY atualizado_em DESC, id DESC'
        );
        $stmt->execute(['q' => $like, 'q2' => $like, 'q3' => $like, 'q4' => $like]);
        $rows = $stmt->fetchAll();
    }
    return array_map(static fn(array $r): array => product_hydrate($r), $rows);
}

/**
 * @param array<string,mixed> $data
 * @param list<string> $newImageFiles
 */
function product_create(array $data, array $newImageFiles = []): int
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO produtos (
                slug, nome, marca, modelo, tipo, ano, condicao, preco, specs_resumo,
                destaque, descricao, especificacoes, ativo, criado_em, atualizado_em
             ) VALUES (
                :slug, :nome, :marca, :modelo, :tipo, :ano, :condicao, :preco, :specs_resumo,
                :destaque, :descricao, :especificacoes, 1, :criado, :atualizado
             )'
        );
        $now = date('Y-m-d H:i:s');
        $stmt->execute([
            'slug' => $data['slug'],
            'nome' => $data['nome'],
            'marca' => $data['marca'],
            'modelo' => $data['modelo'],
            'tipo' => $data['tipo'],
            'ano' => $data['ano'],
            'condicao' => $data['condicao'],
            'preco' => $data['preco'],
            'specs_resumo' => $data['specs_resumo'],
            'destaque' => $data['destaque'] ? 1 : 0,
            'descricao' => $data['descricao'],
            'especificacoes' => product_encode_specs($data['especificacoes']),
            'criado' => $now,
            'atualizado' => $now,
        ]);
        $id = (int) $pdo->lastInsertId();
        product_attach_images($id, $newImageFiles, 0);
        $pdo->commit();
        return $id;
    } catch (Throwable $e) {
        $pdo->rollBack();
        app_log('product_create: ' . $e->getMessage());
        throw $e;
    }
}

/**
 * @param array<string,mixed> $data
 * @param list<string> $newImageFiles
 * @param list<int> $removeImageIds
 */
function product_update(int $id, array $data, array $newImageFiles = [], array $removeImageIds = []): void
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'UPDATE produtos SET
                slug = :slug, nome = :nome, marca = :marca, modelo = :modelo, tipo = :tipo,
                ano = :ano, condicao = :condicao, preco = :preco, specs_resumo = :specs_resumo,
                destaque = :destaque, descricao = :descricao, especificacoes = :especificacoes,
                atualizado_em = :atualizado
             WHERE id = :id'
        );
        $stmt->execute([
            'slug' => $data['slug'],
            'nome' => $data['nome'],
            'marca' => $data['marca'],
            'modelo' => $data['modelo'],
            'tipo' => $data['tipo'],
            'ano' => $data['ano'],
            'condicao' => $data['condicao'],
            'preco' => $data['preco'],
            'specs_resumo' => $data['specs_resumo'],
            'destaque' => $data['destaque'] ? 1 : 0,
            'descricao' => $data['descricao'],
            'especificacoes' => product_encode_specs($data['especificacoes']),
            'atualizado' => date('Y-m-d H:i:s'),
            'id' => $id,
        ]);

        if ($removeImageIds !== []) {
            foreach ($removeImageIds as $imgId) {
                $imgId = (int) $imgId;
                $sel = $pdo->prepare('SELECT arquivo FROM produto_imagens WHERE id = :iid AND produto_id = :pid');
                $sel->execute(['iid' => $imgId, 'pid' => $id]);
                $file = $sel->fetchColumn();
                $del = $pdo->prepare('DELETE FROM produto_imagens WHERE id = :iid AND produto_id = :pid');
                $del->execute(['iid' => $imgId, 'pid' => $id]);
                if (is_string($file) && $file !== '') {
                    upload_delete_file($file);
                }
            }
        }

        $ordStmt = $pdo->prepare('SELECT COALESCE(MAX(ordem), -1) FROM produto_imagens WHERE produto_id = :id');
        $ordStmt->execute(['id' => $id]);
        $startOrd = ((int) $ordStmt->fetchColumn()) + 1;
        product_attach_images($id, $newImageFiles, $startOrd);

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        app_log('product_update: ' . $e->getMessage());
        throw $e;
    }
}

/** @param list<string> $files */
function product_attach_images(int $produtoId, array $files, int $startOrd): void
{
    if ($files === []) {
        return;
    }
    $stmt = db()->prepare(
        'INSERT INTO produto_imagens (produto_id, arquivo, ordem, alt) VALUES (:pid, :arquivo, :ordem, :alt)'
    );
    foreach ($files as $i => $file) {
        $stmt->execute([
            'pid' => $produtoId,
            'arquivo' => basename($file),
            'ordem' => $startOrd + $i,
            'alt' => '',
        ]);
    }
}

function product_delete(int $id): void
{
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT arquivo FROM produto_imagens WHERE produto_id = :id');
        $stmt->execute(['id' => $id]);
        $files = $stmt->fetchAll(PDO::FETCH_COLUMN);

        $del = $pdo->prepare('DELETE FROM produtos WHERE id = :id');
        $del->execute(['id' => $id]);
        // imagens caem por CASCADE no MySQL; no SQLite com FK também
        $pdo->prepare('DELETE FROM produto_imagens WHERE produto_id = :id')->execute(['id' => $id]);

        $pdo->commit();

        foreach ($files as $file) {
            if (is_string($file)) {
                upload_delete_file($file);
            }
        }
    } catch (Throwable $e) {
        $pdo->rollBack();
        app_log('product_delete: ' . $e->getMessage());
        throw $e;
    }
}

/**
 * @return list<array{id:int,arquivo:string,ordem:int}>
 */
function product_images_rows(int $produtoId): array
{
    $stmt = db()->prepare(
        'SELECT id, arquivo, ordem FROM produto_imagens WHERE produto_id = :id ORDER BY ordem ASC, id ASC'
    );
    $stmt->execute(['id' => $produtoId]);
    $out = [];
    foreach ($stmt->fetchAll() as $row) {
        $out[] = [
            'id' => (int) $row['id'],
            'arquivo' => (string) $row['arquivo'],
            'ordem' => (int) $row['ordem'],
        ];
    }
    return $out;
}
