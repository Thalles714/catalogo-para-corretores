/**
 * Scripts do painel admin — confirmação de exclusão, specs dinâmicas, preview de fotos
 */
(function () {
  'use strict';

  document.querySelectorAll('.js-confirm-delete').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      var nome = form.getAttribute('data-nome') || 'este produto';
      var ok = window.confirm('Tem certeza que deseja excluir “‘ + nome + ’”? Esta ação não pode ser desfeita.');
      if (!ok) e.preventDefault();
    });
  });

  var editor = document.getElementById('specs-editor');
  var addBtn = document.getElementById('add-spec');
  if (editor && addBtn) {
    addBtn.addEventListener('click', function () {
      var row = document.createElement('div');
      row.className = 'specs-row';
      row.innerHTML =
        '<input type="text" name="spec_key[]" placeholder="Nome (ex.: Potência)" maxlength="80">' +
        '<input type="text" name="spec_val[]" placeholder="Valor (ex.: 110 cv)" maxlength="120">' +
        '<button type="button" class="btn btn--ghost btn--sm js-remove-spec" aria-label="Remover linha">✕</button>';
      editor.appendChild(row);
    });

    editor.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('js-remove-spec')) {
        var rows = editor.querySelectorAll('.specs-row');
        if (rows.length > 1) {
          t.closest('.specs-row').remove();
        } else {
          rows[0].querySelectorAll('input').forEach(function (inp) { inp.value = ''; });
        }
      }
    });
  }

  var fileInput = document.getElementById('fotos');
  var preview = document.getElementById('photo-preview-new');
  if (fileInput && preview) {
    fileInput.addEventListener('change', function () {
      preview.innerHTML = '';
      var files = fileInput.files;
      if (!files) return;
      Array.prototype.forEach.call(files, function (file) {
        if (!file.type || file.type.indexOf('image/') !== 0) return;
        var url = URL.createObjectURL(file);
        var wrap = document.createElement('div');
        wrap.className = 'photo-preview__item';
        wrap.innerHTML = '<img alt="Prévia" src="' + url + '"><span style="font-size:0.75rem;color:#5C655C">Nova foto</span>';
        preview.appendChild(wrap);
      });
    });
  }
})();
