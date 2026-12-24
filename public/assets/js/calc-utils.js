/**
 * CalcFisio — Utilidades compartidas para calculadoras
 * Compatibles con navegador (window.CalcFisioUtils) y Node.js (export / module).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalcFisioUtils = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Parsea un número ingresado por el usuario aceptando punto o coma decimal.
   * Devuelve null si el texto está vacío o no representa un número finito válido.
   */
  function parseLocaleNumber(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : null;
    }
    var cleaned = String(raw).trim().replace(/\s+/g, '');
    if (cleaned === '') return null;

    // Permitir tanto coma como punto; si aparecen ambos, usar el último como decimal
    var lastComma = cleaned.lastIndexOf(',');
    var lastDot = cleaned.lastIndexOf('.');
    var normalized = cleaned;

    if (lastComma !== -1 && lastDot !== -1) {
      if (lastComma > lastDot) {
        normalized = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        normalized = cleaned.replace(/,/g, '');
      }
    } else if (lastComma !== -1) {
      normalized = cleaned.replace(',', '.');
    }

    // Solo aceptar caracteres numéricos estándar (signo opcional, dígitos, punto decimal)
    if (!/^[+-]?\d+(\.\d+)?$|^[+-]?\.\d+$/.test(normalized)) {
      return null;
    }

    var parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  /**
   * Detecta el idioma activo a partir de <html lang="es|en">.
   */
  function getLang() {
    if (typeof document !== 'undefined' && document.documentElement) {
      var l = document.documentElement.lang || '';
      if (/^en/i.test(l)) return 'en';
    }
    return 'es';
  }

  /**
   * Formatea un número para mostrar al usuario (es-AR con coma o en-US con punto).
   */
  function formatNumber(value, decimals, lang) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    var d = typeof decimals === 'number' ? decimals : 1;
    var activeLang = lang === 'en' || lang === 'es' ? lang : getLang();
    var locale = activeLang === 'en' ? 'en-US' : 'es-AR';
    try {
      return new Intl.NumberFormat(locale, {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      }).format(value);
    } catch (_) {
      var fixed = value.toFixed(d);
      return activeLang === 'en' ? fixed : fixed.replace('.', ',');
    }
  }

  /**
   * Formatea un número con signo explícito (+ / −) y unidad opcional (ej. +2,50 D).
   */
  function formatSigned(value, decimals, unit, lang) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '—';
    }
    var d = typeof decimals === 'number' ? decimals : 2;
    var rounded = Number(value.toFixed(d));
    if (Object.is(rounded, -0)) rounded = 0;
    var absStr = formatNumber(Math.abs(rounded), d, lang);
    var sign = rounded > 0 ? '+' : (rounded < 0 ? '−' : '');
    return sign + absStr + (unit ? ' ' + unit : '');
  }

  /**
   * Formatea un valor para rellenar inputs HTML tras conversiones de unidad,
   * quitando ceros finales innecesarios (ej. 5.0 -> "5", 14.5 -> "14.5").
   */
  function formatInputValue(value, decimals) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return '';
    }
    var d = typeof decimals === 'number' ? decimals : 1;
    return String(Number(value.toFixed(d)));
  }

  /**
   * Copia texto al portapapeles y actualiza temporalmente el texto del botón.
   */
  function copyToClipboard(text, buttonEl) {
    if (!text) return Promise.resolve(false);

    function showFeedback() {
      if (!buttonEl) return;
      var labelEl = buttonEl.querySelector('[data-copy-label]') || buttonEl;
      if (!buttonEl.dataset.originalLabel) {
        buttonEl.dataset.originalLabel = labelEl.textContent;
      }
      labelEl.textContent = getLang() === 'en' ? 'Copied' : 'Copiado';
      buttonEl.setAttribute('aria-live', 'polite');
      window.clearTimeout(Number(buttonEl.dataset.copyTimer || 0));
      var timerId = window.setTimeout(function () {
        labelEl.textContent = buttonEl.dataset.originalLabel;
      }, 1800);
      buttonEl.dataset.copyTimer = String(timerId);
    }

    function fallbackCopy() {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) showFeedback();
        return ok;
      } catch (_) {
        return false;
      }
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        showFeedback();
        return true;
      }).catch(function () {
        return fallbackCopy();
      });
    }

    return Promise.resolve(fallbackCopy());
  }

  return {
    getLang: getLang,
    parseLocaleNumber: parseLocaleNumber,
    formatNumber: formatNumber,
    formatSigned: formatSigned,
    formatInputValue: formatInputValue,
    copyToClipboard: copyToClipboard
  };
});
