<?php
/**
 * Upload seguro de imagens de produto.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';

/** @return list<string> */
function upload_allowed_extensions(): array
{
    return ['jpg', 'jpeg', 'png', 'webp'];
}

/** @return array<string, string> mime => ext */
function upload_allowed_mimes(): array
{
    return [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];
}

/**
 * Processa múltiplos arquivos do campo $_FILES[$field].
 *
 * @return array{ok:list<string>, errors:list<string>} nomes salvos (só arquivo) e erros amigáveis
 */
function upload_product_images(string $field): array
{
    $cfg = app_config();
    $dir = rtrim((string) $cfg['upload_dir'], '/\\');
    $max = (int) $cfg['upload_max_bytes'];
    $ok = [];
    $errors = [];

    if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
        app_log('Falha ao criar pasta de upload: ' . $dir);
        return ['ok' => [], 'errors' => ['Não foi possível salvar as fotos. Tente de novo mais tarde.']];
    }

    if (!isset($_FILES[$field]) || !is_array($_FILES[$field]['name'] ?? null)) {
        return ['ok' => [], 'errors' => []];
    }

    $names = $_FILES[$field]['name'];
    $tmpNames = $_FILES[$field]['tmp_name'];
    $errorsUp = $_FILES[$field]['error'];
    $sizes = $_FILES[$field]['size'];

    $count = count($names);
    for ($i = 0; $i < $count; $i++) {
        $original = (string) $names[$i];
        if ($original === '' || (int) $errorsUp[$i] === UPLOAD_ERR_NO_FILE) {
            continue;
        }

        if ((int) $errorsUp[$i] !== UPLOAD_ERR_OK) {
            $errors[] = 'Não foi possível enviar uma das fotos. Verifique o arquivo e tente de novo.';
            continue;
        }

        $tmp = (string) $tmpNames[$i];
        $size = (int) $sizes[$i];

        if (!is_uploaded_file($tmp)) {
            $errors[] = 'Envio de foto inválido.';
            continue;
        }

        if ($size <= 0 || $size > $max) {
            $errors[] = 'Cada foto deve ter no máximo 5 MB.';
            continue;
        }

        $extFromName = strtolower(pathinfo($original, PATHINFO_EXTENSION));
        if (!in_array($extFromName, upload_allowed_extensions(), true)) {
            $errors[] = 'Use apenas fotos JPG, PNG ou WebP.';
            continue;
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: '';
        $mimes = upload_allowed_mimes();
        if (!isset($mimes[$mime])) {
            $errors[] = 'Uma das fotos não é um arquivo de imagem válido.';
            continue;
        }

        $imageInfo = @getimagesize($tmp);
        if ($imageInfo === false) {
            $errors[] = 'Uma das fotos parece corrompida. Envie outra imagem.';
            continue;
        }

        $ext = $mimes[$mime];
        $newName = bin2hex(random_bytes(16)) . '.' . $ext;
        $dest = $dir . DIRECTORY_SEPARATOR . $newName;

        if (!move_uploaded_file($tmp, $dest)) {
            $errors[] = 'Não foi possível salvar uma das fotos. Tente de novo.';
            app_log('move_uploaded_file falhou: ' . $dest);
            continue;
        }

        @chmod($dest, 0640);
        $ok[] = $newName;
    }

    return ['ok' => $ok, 'errors' => $errors];
}

function upload_delete_file(string $filename): void
{
    $filename = basename($filename);
    if ($filename === '' || str_contains($filename, '..')) {
        return;
    }
    $cfg = app_config();
    $path = rtrim((string) $cfg['upload_dir'], '/\\') . DIRECTORY_SEPARATOR . $filename;
    if (is_file($path)) {
        @unlink($path);
    }
}

function upload_public_url(string $filename): string
{
    $cfg = app_config();
    $base = rtrim((string) $cfg['upload_url_path'], '/');
    return $base . '/' . rawurlencode(basename($filename));
}
