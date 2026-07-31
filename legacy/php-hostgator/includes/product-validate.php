<?php
/**
 * Validação amigável do formulário de produto (mensagens em português claro).
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';

/**
 * @param array<string,mixed> $input
 * @return array{ok:bool, errors:list<string>, data:array<string,mixed>}
 */
function validate_product_input(array $input, ?int $excludeId = null): array
{
    $errors = [];

    $nome = trim((string) ($input['nome'] ?? ''));
    $marca = trim((string) ($input['marca'] ?? ''));
    $modelo = trim((string) ($input['modelo'] ?? ''));
    $tipo = trim((string) ($input['tipo'] ?? ''));
    $anoRaw = trim((string) ($input['ano'] ?? ''));
    $condicao = trim((string) ($input['condicao'] ?? ''));
    $precoRaw = trim((string) ($input['preco'] ?? ''));
    $descricao = trim((string) ($input['descricao'] ?? ''));
    $specsResumo = trim((string) ($input['specs_resumo'] ?? ''));
    $destaque = !empty($input['destaque']);

    if ($nome === '') {
        $errors[] = 'Preencha o nome do produto (ex.: John Deere 6110J).';
    } elseif (str_len($nome) > 160) {
        $errors[] = 'O nome do produto está longo demais (máximo 160 caracteres).';
    }

    if ($marca === '') {
        $errors[] = 'Informe a marca (ex.: Massey Ferguson).';
    } elseif (str_len($marca) > 80) {
        $errors[] = 'A marca está longa demais.';
    }

    if ($modelo === '') {
        $errors[] = 'Informe o modelo (ex.: 4292).';
    } elseif (str_len($modelo) > 80) {
        $errors[] = 'O modelo está longo demais.';
    }

    if ($tipo === '' || !isset(MACHINE_TYPES[$tipo])) {
        $errors[] = 'Selecione o tipo de máquina na lista.';
    }

    $ano = (int) $anoRaw;
    $anoAtual = (int) date('Y') + 1;
    if ($anoRaw === '' || $ano < 1970 || $ano > $anoAtual) {
        $errors[] = 'Informe um ano válido (entre 1970 e ' . $anoAtual . ').';
    }

    if ($condicao === '' || !isset(CONDITIONS[$condicao])) {
        $errors[] = 'Selecione a condição (Usado, Revisado ou Seminovo).';
    }

    $preco = null;
    if ($precoRaw !== '') {
        $normalized = str_replace(['.', ' '], '', $precoRaw);
        $normalized = str_replace(',', '.', $normalized);
        if (!is_numeric($normalized) || (float) $normalized < 0) {
            $errors[] = 'O preço precisa ser um número válido, ou deixe em branco para “Consulte o valor”.';
        } else {
            $preco = round((float) $normalized, 2);
        }
    }

    if ($descricao === '') {
        $errors[] = 'Escreva uma descrição do produto para o cliente ler no site.';
    } elseif (str_len($descricao) > 20000) {
        $errors[] = 'A descrição está longa demais.';
    }

    if (str_len($specsResumo) > 160) {
        $errors[] = 'O resumo curto (ex.: 110 cv · 4x4) está longo demais.';
    }

    // Especificações dinâmicas
    $specKeys = $input['spec_key'] ?? [];
    $specVals = $input['spec_val'] ?? [];
    $especificacoes = [];
    if (is_array($specKeys) && is_array($specVals)) {
        $n = min(count($specKeys), count($specVals), 30);
        for ($i = 0; $i < $n; $i++) {
            $k = trim((string) $specKeys[$i]);
            $v = trim((string) $specVals[$i]);
            if ($k === '' && $v === '') {
                continue;
            }
            if ($k === '' || $v === '') {
                $errors[] = 'Nas especificações, preencha o nome e o valor do item, ou apague a linha incompleta.';
                break;
            }
            if (str_len($k) > 80 || str_len($v) > 120) {
                $errors[] = 'Uma especificação está com texto longo demais.';
                break;
            }
            $especificacoes[$k] = $v;
        }
    }

    require_once __DIR__ . '/products-repository.php';
    $slug = product_build_slug($tipo !== '' ? $tipo : 'outro', $marca !== '' ? $marca : 'x', $modelo !== '' ? $modelo : 'x', $ano > 0 ? $ano : (int) date('Y'), $excludeId);

    $data = [
        'slug' => $slug,
        'nome' => $nome,
        'marca' => $marca,
        'modelo' => $modelo,
        'tipo' => $tipo,
        'ano' => $ano,
        'condicao' => $condicao,
        'preco' => $preco,
        'specs_resumo' => $specsResumo,
        'destaque' => $destaque,
        'descricao' => $descricao,
        'especificacoes' => $especificacoes,
    ];

    return ['ok' => $errors === [], 'errors' => $errors, 'data' => $data];
}
