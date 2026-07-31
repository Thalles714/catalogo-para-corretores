<?php
/**
 * Configuração central do site — Piauí Tratores
 */
declare(strict_types=1);

const SITE_NAME = 'Piauí Tratores';
const SITE_TAGLINE = 'Tratores | Implementos | Máquinas em geral';

/**
 * URL base do site (sem barra final).
 * Em produção, defina o domínio real. Vazio = detecta pelo request atual.
 */
const SITE_URL = ''; // TODO: ex. 'https://www.piauitratores.com.br'

/** Número WhatsApp: só dígitos com DDI. Ex.: 5586999999999 */
const WHATSAPP_NUMBER = '5500000000000'; // TODO: trocar pelo número real da revenda

const WHATSAPP_DEFAULT_MESSAGE = 'Olá! Gostaria de saber mais sobre as máquinas disponíveis.';

/** Placeholders de contato — TODO: dados reais do cliente */
const CONTACT_PHONE_DISPLAY = '(86) 00000-0000'; // TODO
const CONTACT_EMAIL = 'contato@piauitratores.com.br'; // TODO
const CONTACT_ADDRESS = 'Teresina, Piauí — endereço completo a confirmar'; // TODO
const CONTACT_HOURS = 'Seg a Sex, 8h–18h'; // TODO

/** Itens por página no catálogo (demo com 6 produtos → 2 páginas) */
const CATALOG_PER_PAGE = 4;

/**
 * Tipos de máquina (lista configurável para filtros).
 * chave => rótulo exibido
 */
const MACHINE_TYPES = [
    'trator' => 'Trator',
    'implemento' => 'Implemento',
    'colheitadeira' => 'Colheitadeira',
    'outro' => 'Outros',
];

const CONDITIONS = [
    'usado' => 'Usado',
    'revisado' => 'Revisado',
    'seminovo' => 'Seminovo',
];

/**
 * Monta URL do WhatsApp com mensagem pré-preenchida.
 */
function whatsapp_url(?string $productName = null): string
{
    if ($productName !== null && $productName !== '') {
        $message = sprintf(
            'Olá! Tenho interesse no produto: %s. Pode me passar mais informações?',
            $productName
        );
    } else {
        $message = WHATSAPP_DEFAULT_MESSAGE;
    }

    return 'https://wa.me/' . WHATSAPP_NUMBER . '?text=' . rawurlencode($message);
}

/**
 * Escape seguro para HTML.
 */
function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Comparação case-insensitive compatível sem extensão mbstring. */
function str_lower(string $value): string
{
    return function_exists('mb_strtolower')
        ? mb_strtolower($value, 'UTF-8')
        : strtolower($value);
}

/** Comprimento de string (UTF-8 quando mbstring disponível). */
function str_len(string $value): int
{
    return function_exists('mb_strlen')
        ? mb_strlen($value, 'UTF-8')
        : strlen($value);
}

/** Substring (UTF-8 quando mbstring disponível). */
function str_cut(string $value, int $start, ?int $length = null): string
{
    if (function_exists('mb_substr')) {
        return $length === null
            ? mb_substr($value, $start, null, 'UTF-8')
            : mb_substr($value, $start, $length, 'UTF-8');
    }
    return $length === null ? substr($value, $start) : substr($value, $start, $length);
}

/**
 * URL de asset a partir da raiz do site (funciona com o router local e no Hostgator
 * quando o document root aponta para a pasta do site / public_html equivalente).
 */
function asset_url(string $path): string
{
    return '/assets/' . ltrim($path, '/');
}

/**
 * URL de página pública.
 */
function page_url(string $page = ''): string
{
    $page = ltrim($page, '/');
    return $page === '' ? '/' : '/' . $page;
}

/**
 * URL absoluta (para canonical, Open Graph, schema.org).
 */
function absolute_url(string $path = '/'): string
{
    $path = $path === '' ? '/' : $path;
    if (preg_match('#^https?://#i', $path)) {
        return $path;
    }

    $base = SITE_URL;
    if ($base === '') {
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443);
        $scheme = $https ? 'https' : 'http';
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $base = $scheme . '://' . $host;
    }

    return rtrim($base, '/') . '/' . ltrim($path, '/');
}
