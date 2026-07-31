<?php
/**
 * Footer do site
 */
declare(strict_types=1);
?>
  </main>

  <footer class="site-footer" id="contato">
    <div class="horizon horizon--sm container" role="presentation"></div>
    <div class="site-footer__inner container">
      <div class="site-footer__brand">
        <img src="<?= e(asset_url('img/logo-white.png')) ?>" alt="<?= e(SITE_NAME) ?>" width="140" height="56" class="site-footer__logo">
        <p class="site-footer__tagline"><?= e(SITE_TAGLINE) ?></p>
      </div>

      <div class="site-footer__col">
        <h2 class="site-footer__heading">Contato</h2>
        <ul class="site-footer__list">
          <li>
            <a href="<?= e(whatsapp_url()) ?>" target="_blank" rel="noopener noreferrer" data-whatsapp>
              WhatsApp: <?= e(CONTACT_PHONE_DISPLAY) ?>
            </a>
          </li>
          <li><a href="mailto:<?= e(CONTACT_EMAIL) ?>"><?= e(CONTACT_EMAIL) ?></a></li>
          <li><?= e(CONTACT_HOURS) ?></li>
        </ul>
      </div>

      <div class="site-footer__col">
        <h2 class="site-footer__heading">Localização</h2>
        <p><?= e(CONTACT_ADDRESS) ?></p>
        <p class="site-footer__todo"><!-- TODO: endereço completo + mapa quando o cliente enviar --></p>
      </div>

      <div class="site-footer__col">
        <h2 class="site-footer__heading">Navegação</h2>
        <ul class="site-footer__list">
          <li><a href="<?= e(page_url('')) ?>">Início</a></li>
          <li><a href="<?= e(page_url('catalogo')) ?>">Catálogo</a></li>
          <li><a href="<?= e(page_url('')) ?>#sobre">Sobre</a></li>
        </ul>
      </div>
    </div>
    <div class="site-footer__bottom container">
      <p>&copy; <?= date('Y') ?> <?= e(SITE_NAME) ?>. Todos os direitos reservados.</p>
    </div>
  </footer>

  <script src="<?= e(asset_url('js/config.js')) ?>"></script>
  <script src="<?= e(asset_url('js/main.js')) ?>"></script>
</body>
</html>
