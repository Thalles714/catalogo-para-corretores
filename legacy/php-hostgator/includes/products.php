<?php
/**
 * Funções públicas de catálogo — lê do banco (PDO).
 */
declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/products-repository.php';
require_once __DIR__ . '/upload.php';

/**
 * @return list<array<string, mixed>>
 */
function products_all(): array
{
    return products_all_db(true);
}

function product_by_slug(string $slug): ?array
{
    return product_by_slug_db($slug, true);
}

/**
 * @return list<array<string, mixed>>
 */
function products_featured(int $limit = 4): array
{
    $featured = array_values(array_filter(
        products_all(),
        static fn(array $p): bool => !empty($p['destaque'])
    ));
    return array_slice($featured, 0, $limit);
}

/**
 * @return list<array<string, mixed>>
 */
function products_related(array $product, int $limit = 3): array
{
    $id = (int) $product['id'];
    $marca = (string) $product['marca'];
    $tipo = (string) $product['tipo'];

    $scored = [];
    foreach (products_all() as $p) {
        if ((int) $p['id'] === $id) {
            continue;
        }
        $score = 0;
        if ((string) $p['marca'] === $marca) {
            $score += 2;
        }
        if ((string) $p['tipo'] === $tipo) {
            $score += 1;
        }
        if ($score > 0) {
            $scored[] = ['score' => $score, 'product' => $p];
        }
    }

    usort($scored, static fn(array $a, array $b): int => $b['score'] <=> $a['score']);

    return array_map(
        static fn(array $row): array => $row['product'],
        array_slice($scored, 0, $limit)
    );
}

/**
 * @return list<string>
 */
function products_brands(): array
{
    $brands = array_unique(array_map(
        static fn(array $p): string => (string) $p['marca'],
        products_all()
    ));
    sort($brands, SORT_STRING | SORT_FLAG_CASE);
    return array_values($brands);
}

/**
 * @param array{tipo?:string,marca?:string,condicao?:string,ano_min?:int} $filters
 * @return list<array<string, mixed>>
 */
function products_filter(array $filters): array
{
    $list = products_all();

    if (!empty($filters['tipo']) && isset(MACHINE_TYPES[$filters['tipo']])) {
        $tipo = $filters['tipo'];
        $list = array_filter($list, static fn(array $p): bool => $p['tipo'] === $tipo);
    }

    if (!empty($filters['marca'])) {
        $marca = str_lower((string) $filters['marca']);
        $list = array_filter(
            $list,
            static fn(array $p): bool => str_lower((string) $p['marca']) === $marca
        );
    }

    if (!empty($filters['condicao']) && isset(CONDITIONS[$filters['condicao']])) {
        $condicao = $filters['condicao'];
        $list = array_filter($list, static fn(array $p): bool => $p['condicao'] === $condicao);
    }

    if (!empty($filters['ano_min']) && is_numeric($filters['ano_min'])) {
        $anoMin = (int) $filters['ano_min'];
        $list = array_filter($list, static fn(array $p): bool => (int) $p['ano'] >= $anoMin);
    }

    return array_values($list);
}

function product_url(array $product): string
{
    return '/catalogo/' . rawurlencode((string) $product['slug']);
}

/**
 * Resolve URL pública de uma entrada em product['imagens'].
 * Formatos: "upload:arquivo.jpg" | "asset:products/x.svg" | caminho legado em assets/img
 */
function product_image_url(string $ref): string
{
    if (str_starts_with($ref, 'upload:')) {
        return upload_public_url(substr($ref, 7));
    }
    if (str_starts_with($ref, 'asset:')) {
        return asset_url('img/' . ltrim(substr($ref, 6), '/'));
    }
    // legado / seed sem prefixo
    if (str_starts_with($ref, 'products/')) {
        return asset_url('img/' . $ref);
    }
    return upload_public_url($ref);
}

/**
 * @return list<string>
 */
function product_images(array $product): array
{
    $images = $product['imagens'] ?? [];
    if (!is_array($images) || $images === []) {
        if (!empty($product['imagem'])) {
            return [(string) $product['imagem']];
        }
        return [];
    }
    return array_values(array_map('strval', $images));
}

function product_has_price(array $product): bool
{
    return isset($product['preco']) && $product['preco'] !== null && $product['preco'] !== '';
}

function format_price(float|int|string $price): string
{
    return 'R$ ' . number_format((float) $price, 2, ',', '.');
}

function condition_badge_class(string $condicao): string
{
    return match ($condicao) {
        'revisado' => 'badge-condition--revisado',
        'seminovo' => 'badge-condition--seminovo',
        default => 'badge-condition--usado',
    };
}

function condition_label(string $condicao): string
{
    return CONDITIONS[$condicao] ?? 'Usado';
}

function type_label(string $tipo): string
{
    return MACHINE_TYPES[$tipo] ?? 'Máquina';
}

function product_schema_json(array $product): string
{
    $images = product_images($product);
    $imageUrls = array_map(
        static fn(string $img): string => absolute_url(product_image_url($img)),
        $images
    );

    $itemCondition = match ((string) $product['condicao']) {
        'seminovo' => 'https://schema.org/RefurbishedCondition',
        'revisado' => 'https://schema.org/UsedCondition',
        default => 'https://schema.org/UsedCondition',
    };

    $schema = [
        '@context' => 'https://schema.org',
        '@type' => 'Product',
        'name' => (string) $product['nome'],
        'description' => trim(preg_replace('/\s+/', ' ', (string) $product['descricao']) ?? ''),
        'sku' => (string) $product['slug'],
        'mpn' => (string) $product['modelo'],
        'brand' => [
            '@type' => 'Brand',
            'name' => (string) $product['marca'],
        ],
        'category' => type_label((string) $product['tipo']),
        'itemCondition' => $itemCondition,
        'url' => absolute_url(product_url($product)),
    ];

    if ($imageUrls !== []) {
        $schema['image'] = count($imageUrls) === 1 ? $imageUrls[0] : $imageUrls;
    }

    $offer = [
        '@type' => 'Offer',
        'url' => absolute_url(product_url($product)),
        'availability' => 'https://schema.org/InStock',
        'itemCondition' => $itemCondition,
        'seller' => [
            '@type' => 'Organization',
            'name' => SITE_NAME,
        ],
    ];

    if (product_has_price($product)) {
        $offer['priceCurrency'] = 'BRL';
        $offer['price'] = number_format((float) $product['preco'], 2, '.', '');
    }

    $schema['offers'] = $offer;

    return json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) ?: '{}';
}
