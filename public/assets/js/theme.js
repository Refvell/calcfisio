/**
 * CalcFisio — Gestión de modo claro / oscuro
 * Sincroniza data-theme en <html>, localStorage y preferencia del sistema.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'calcfisio-theme';
  var root = document.documentElement;
  var mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function getStoredTheme() {
    try {
      var val = window.localStorage.getItem(STORAGE_KEY);
      return val === 'dark' || val === 'light' ? val : null;
    } catch (_) {
      return null;
    }
  }

  function setStoredTheme(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (_) {
      // Ignorar si el almacenamiento está deshabilitado (modo privado estricto)
    }
  }

  function getPreferredTheme() {
    var stored = getStoredTheme();
    if (stored) return stored;
    return mediaQuery && mediaQuery.matches ? 'dark' : 'light';
  }

  function updateToggleButton(theme) {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    var isDark = theme === 'dark';
    var isEn = /^en/i.test(root.lang || '');
    var label = isEn
      ? (isDark ? 'Switch to light mode' : 'Switch to dark mode')
      : (isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    updateToggleButton(theme);
  }

  function init() {
    var current = root.dataset.theme === 'dark' || root.dataset.theme === 'light'
      ? root.dataset.theme
      : getPreferredTheme();
    applyTheme(current);

    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
        setStoredTheme(next);
        applyTheme(next);
      });
    }

    // Seguir el tema del SO si el usuario no eligió uno manualmente
    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', function (e) {
        if (!getStoredTheme()) {
          applyTheme(e.matches ? 'dark' : 'light');
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
