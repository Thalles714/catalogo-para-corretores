<?php
/**
 * Teste E2E do painel admin (CLI).
 * php scripts/e2e-admin.php
 */
declare(strict_types=1);

$base = getenv('SITE_BASE') ?: 'http://localhost:8080';
$adminPassword = getenv('PIAUI_ADMIN_PASSWORD');
if (!is_string($adminPassword) || $adminPassword === '') {
    fwrite(STDERR, "Defina PIAUI_ADMIN_PASSWORD com a senha do admin local antes do E2E.\n");
    exit(1);
}
$cookie = tempnam(sys_get_temp_dir(), 'piaui_cookie_');
$report = [];

function req(string $method, string $url, array $opts = []): array
{
    global $cookie;
    $ch = curl_init($url);
    $headers = $opts['headers'] ?? [];
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_COOKIEJAR => $cookie,
        CURLOPT_COOKIEFILE => $cookie,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HEADER => true,
    ]);
    if (!empty($opts['post'])) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $opts['post']);
    }
    if ($headers) {
        curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    }
    $raw = curl_exec($ch);
    if ($raw === false) {
        throw new RuntimeException(curl_error($ch));
    }
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = (int) curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    curl_close($ch);
    return [
        'code' => $code,
        'headers' => substr($raw, 0, $headerSize),
        'body' => substr($raw, $headerSize),
    ];
}

function extract_csrf(string $html): string
{
    if (!preg_match('/name="_csrf"\s+value="([^"]+)"/', $html, $m)) {
        throw new RuntimeException('CSRF token não encontrado');
    }
    return $m[1];
}

function assert_true(bool $cond, string $msg): void
{
    global $report;
    $report[] = ($cond ? 'OK  ' : 'FAIL') . ' — ' . $msg;
    if (!$cond) {
        throw new RuntimeException('Falha: ' . $msg);
    }
}

try {
    // 1) Login page
    $r = req('GET', $base . '/admin/login.php');
    assert_true($r['code'] === 200, 'Tela de login carrega');
    $csrf = extract_csrf($r['body']);

    // 2) Login
    $r = req('POST', $base . '/admin/login.php', [
        'post' => http_build_query([
            '_csrf' => $csrf,
            'usuario' => 'admin',
            'senha' => $adminPassword,
        ]),
    ]);
    assert_true(in_array($r['code'], [302, 303], true), 'Login redireciona (HTTP ' . $r['code'] . ')');
    assert_true(str_contains($r['headers'], '/admin'), 'Redirect para /admin');

    // 3) Lista
    $r = req('GET', $base . '/admin/');
    assert_true($r['code'] === 200, 'Lista de produtos autenticada');
    assert_true(str_contains($r['body'], 'Seus produtos'), 'Lista renderiza título');

    // 4) Form novo
    $r = req('GET', $base . '/admin/produto-form.php');
    assert_true($r['code'] === 200, 'Formulário de cadastro carrega');
    $csrf = extract_csrf($r['body']);

    // Criar PNG mínimo válido
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');
    $tmpImg = tempnam(sys_get_temp_dir(), 'piaui_img_') . '.png';
    file_put_contents($tmpImg, $png);
    $tmpImg2 = tempnam(sys_get_temp_dir(), 'piaui_img_') . '.png';
    file_put_contents($tmpImg2, $png);

    $post = [
        '_csrf' => $csrf,
        'nome' => 'Trator Teste E2E 999',
        'marca' => 'TesteBrand',
        'modelo' => 'E2E-999',
        'tipo' => 'trator',
        'ano' => '2020',
        'condicao' => 'revisado',
        'preco' => '150000',
        'specs_resumo' => '100 cv · teste',
        'descricao' => "Produto criado pelo teste automatizado.\n\nPode excluir.",
        'destaque' => '1',
        'spec_key[0]' => 'Potência',
        'spec_key[1]' => 'Horas de uso',
        'spec_val[0]' => '100 cv',
        'spec_val[1]' => '10 h',
        'fotos[0]' => new CURLFile($tmpImg, 'image/png', 'foto1.png'),
        'fotos[1]' => new CURLFile($tmpImg2, 'image/png', 'foto2.png'),
    ];

    $r = req('POST', $base . '/admin/produto-form.php', ['post' => $post]);
    if ($r['code'] === 200 && str_contains($r['body'], 'admin-alert--error')) {
        if (preg_match('/admin-alert--error.*?<\/ul>/s', $r['body'], $em)) {
            echo "DEBUG erros form:\n" . strip_tags($em[0]) . "\n";
        }
    }
    assert_true(in_array($r['code'], [302, 303], true), 'Cadastro redireciona após salvar (HTTP ' . $r['code'] . ')');
    assert_true(str_contains($r['headers'], 'ok=salvo'), 'Flash de sucesso no redirect');

    // Descobrir slug
    if (!preg_match('/slug=([a-z0-9-]+)/', $r['headers'], $sm)) {
        throw new RuntimeException('Slug não veio no Location');
    }
    $slug = urldecode($sm[1]);
    $report[] = 'OK  — Slug criado: ' . $slug;

    // 5) Aparece no catálogo
    $r = req('GET', $base . '/catalogo');
    assert_true(str_contains($r['body'], 'Trator Teste E2E 999'), 'Produto aparece no catálogo');

    // 6) Página de produto
    $r = req('GET', $base . '/catalogo/' . $slug);
    assert_true($r['code'] === 200, 'Página de produto HTTP 200');
    assert_true(str_contains($r['body'], 'Trator Teste E2E 999'), 'Nome na página de produto');
    assert_true(str_contains($r['body'], '100 cv'), 'Specs na página');
    assert_true(str_contains($r['body'], 'application/ld+json'), 'Schema.org presente');
    assert_true(str_contains($r['body'], '/uploads/products/'), 'Fotos de upload na página');

    // 7) Editar
    // Buscar id na lista admin
    $r = req('GET', $base . '/admin/?q=E2E-999');
    assert_true((bool) preg_match('/produto-form\.php\?id=(\d+)/', $r['body'], $im), 'Encontrou link editar');
    $id = (int) $im[1];

    $r = req('GET', $base . '/admin/produto-form.php?id=' . $id);
    $csrf = extract_csrf($r['body']);
    $r = req('POST', $base . '/admin/produto-form.php?id=' . $id, [
        'post' => [
            '_csrf' => $csrf,
            'nome' => 'Trator Teste E2E 999 Editado',
            'marca' => 'TesteBrand',
            'modelo' => 'E2E-999',
            'tipo' => 'trator',
            'ano' => '2020',
            'condicao' => 'seminovo',
            'preco' => '',
            'specs_resumo' => '100 cv · editado',
            'descricao' => 'Descrição editada pelo teste.',
            'spec_key' => ['Potência'],
            'spec_val' => ['105 cv'],
        ],
    ]);
    assert_true(in_array($r['code'], [302, 303], true), 'Edição salva com redirect');

    if (preg_match('/slug=([a-z0-9-]+)/', $r['headers'], $sm2)) {
        $slug = urldecode($sm2[1]);
    }
    $r = req('GET', $base . '/catalogo/' . $slug);
    assert_true(str_contains($r['body'], 'Editado'), 'Nome editado no site');
    assert_true(str_contains($r['body'], 'Consulte o valor') || str_contains($r['body'], 'Seminovo'), 'Alterações visíveis');

    // 8) Excluir
    $r = req('GET', $base . '/admin/?q=E2E-999');
    $csrf = extract_csrf($r['body']);
    $r = req('POST', $base . '/admin/produto-excluir.php', [
        'post' => http_build_query(['_csrf' => $csrf, 'id' => $id]),
    ]);
    assert_true(in_array($r['code'], [302, 303], true), 'Exclusão redireciona');

    $r = req('GET', $base . '/catalogo');
    assert_true(!str_contains($r['body'], 'E2E-999') && !str_contains($r['body'], 'Trator Teste E2E 999 Editado'), 'Produto removido do catálogo');

    $r = req('GET', $base . '/catalogo/' . $slug);
    assert_true($r['code'] === 404 || str_contains($r['body'], 'não encontrado'), 'Página do produto excluído não encontrada');

    // 9) Admin sem auth
    @unlink($cookie);
    $r = req('GET', $base . '/admin/');
    assert_true(in_array($r['code'], [302, 303], true), 'Admin exige login (redirect)');

    echo implode(PHP_EOL, $report) . PHP_EOL;
    echo PHP_EOL . 'SUCESSO: fluxo admin completo.' . PHP_EOL;
    exit(0);
} catch (Throwable $e) {
    echo implode(PHP_EOL, $report) . PHP_EOL;
    echo 'ERRO: ' . $e->getMessage() . PHP_EOL;
    exit(1);
} finally {
    if (!empty($tmpImg) && is_file($tmpImg)) {
        @unlink($tmpImg);
    }
    if (!empty($tmpImg2) && is_file($tmpImg2)) {
        @unlink($tmpImg2);
    }
    if (!empty($cookie) && is_file($cookie)) {
        @unlink($cookie);
    }
}
