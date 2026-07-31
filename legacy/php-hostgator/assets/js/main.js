/**
 * Scripts gerais do site — menu mobile, drawer de filtros, WhatsApp
 */
(function () {
  'use strict';

  // WhatsApp: garante href a partir de data-product / config
  function bindWhatsApp() {
    if (!window.PIAUI_CONFIG) return;
    document.querySelectorAll('[data-whatsapp]').forEach(function (el) {
      var product = el.getAttribute('data-product') || null;
      el.setAttribute('href', window.PIAUI_CONFIG.whatsappUrl(product));
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener noreferrer');
    });
  }

  // Menu mobile
  function bindNav() {
    var toggle = document.getElementById('nav-toggle');
    var nav = document.getElementById('site-nav');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', function () {
      var open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      document.body.classList.toggle('nav-open', open);
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('nav-open');
      });
    });
  }

  // Drawer de filtros (catálogo — mobile)
  function bindFilterDrawer() {
    var openBtn = document.getElementById('filter-open');
    var closeBtn = document.getElementById('filter-close');
    var panel = document.getElementById('filter-panel');
    var backdrop = document.getElementById('filter-backdrop');
    if (!openBtn || !panel) return;

    function setOpen(open) {
      panel.classList.toggle('is-open', open);
      if (backdrop) backdrop.classList.toggle('is-visible', open);
      document.body.classList.toggle('filter-open', open);
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    openBtn.addEventListener('click', function () { setOpen(true); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    if (backdrop) backdrop.addEventListener('click', function () { setOpen(false); });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });
  }

  // Chips de tipo: sincronizam o select hidden e submetem
  function bindTypeChips() {
    var form = document.getElementById('catalog-filters');
    if (!form) return;

    form.querySelectorAll('[data-filter-tipo]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var value = chip.getAttribute('data-filter-tipo') || '';
        var input = form.querySelector('[name="tipo"]');
        if (input) input.value = value;
        form.submit();
      });
    });
  }

  // Galeria de produto (miniaturas)
  function bindGallery() {
    var root = document.querySelector('[data-gallery]');
    if (!root) return;

    var main = document.getElementById('gallery-main-image');
    var thumbs = root.querySelectorAll('[data-gallery-src]');
    if (!main || !thumbs.length) return;

    thumbs.forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        var src = thumb.getAttribute('data-gallery-src');
        var alt = thumb.getAttribute('data-gallery-alt') || '';
        if (!src) return;

        main.src = src;
        main.alt = alt;

        thumbs.forEach(function (t) {
          t.classList.remove('is-active');
          t.setAttribute('aria-current', 'false');
        });
        thumb.classList.add('is-active');
        thumb.setAttribute('aria-current', 'true');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindWhatsApp();
    bindNav();
    bindFilterDrawer();
    bindTypeChips();
    bindGallery();
  });
})();
