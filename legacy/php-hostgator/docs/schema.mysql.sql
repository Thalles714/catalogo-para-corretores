-- Schema MySQL (Hostgator) — Piauí Tratores
-- Charset: utf8mb4

CREATE TABLE IF NOT EXISTS usuarios_admin (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario VARCHAR(80) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acesso DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuario (usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_tentativas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip VARCHAR(45) NOT NULL,
  usuario_tentativa VARCHAR(80) NOT NULL DEFAULT '',
  sucesso TINYINT(1) NOT NULL DEFAULT 0,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ip_criado (ip, criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS produtos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(180) NOT NULL,
  nome VARCHAR(160) NOT NULL,
  marca VARCHAR(80) NOT NULL,
  modelo VARCHAR(80) NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  ano SMALLINT UNSIGNED NOT NULL,
  condicao VARCHAR(20) NOT NULL,
  preco DECIMAL(12,2) NULL,
  specs_resumo VARCHAR(160) NOT NULL DEFAULT '',
  destaque TINYINT(1) NOT NULL DEFAULT 0,
  descricao TEXT NOT NULL,
  especificacoes JSON NOT NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_slug (slug),
  KEY idx_tipo (tipo),
  KEY idx_marca (marca),
  KEY idx_condicao (condicao),
  KEY idx_ano (ano),
  KEY idx_destaque (destaque)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS produto_imagens (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  produto_id INT UNSIGNED NOT NULL,
  arquivo VARCHAR(255) NOT NULL,
  ordem SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  alt VARCHAR(160) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY idx_produto_ordem (produto_id, ordem),
  CONSTRAINT fk_img_produto FOREIGN KEY (produto_id) REFERENCES produtos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
