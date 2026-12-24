/**
 * CalcFisio — Buscador instantáneo y filtros por categoría en la página de inicio
 */
(function () {
  'use strict';

  function normalizeText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function init() {
    var searchInput = document.getElementById('calc-search');
    var clearBtn = document.getElementById('search-clear');
    var statusEl = document.getElementById('search-status');
    var emptyState = document.getElementById('empty-state');
    var resetBtn = document.getElementById('empty-reset');
    var pills = Array.prototype.slice.call(document.querySelectorAll('.category-pill'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('.category-section'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-calc-card]'));

    if (!searchInput || !cards.length) return;

    var isEn = /^en/i.test(document.documentElement.lang || '');
    var allKey = isEn ? 'all' : 'todas';
    var activeCategory = allKey;

    function isAllFilter(cat) {
      return cat === 'todas' || cat === 'all' || !cat;
    }

    // Precomputar texto normalizado de cada tarjeta para filtrado instantáneo
    var cardIndex = cards.map(function (card) {
      var descEl = card.querySelector('.calc-card__desc');
      var haystack = normalizeText([
        card.dataset.title,
        card.dataset.categoryLabel,
        card.dataset.keywords,
        descEl ? descEl.textContent : ''
      ].join(' '));
      return {
        el: card,
        category: card.dataset.category || '',
        haystack: haystack
      };
    });

    function setActiveCategory(category) {
      activeCategory = category;
      pills.forEach(function (pill) {
        var filterVal = pill.dataset.filter || allKey;
        var isSelected = isAllFilter(category) ? isAllFilter(filterVal) : filterVal === category;
        pill.setAttribute('aria-pressed', String(isSelected));
      });
    }

    function applyFilters() {
      var query = normalizeText(searchInput.value);
      var tokens = query ? query.split(/\s+/).filter(Boolean) : [];
      var visibleTotal = 0;

      if (clearBtn) {
        clearBtn.hidden = query.length === 0;
      }

      cardIndex.forEach(function (item) {
        var matchesCategory = isAllFilter(activeCategory) || item.category === activeCategory;
        var matchesQuery = tokens.length === 0 || tokens.every(function (token) {
          return item.haystack.indexOf(token) !== -1;
        });
        var visible = matchesCategory && matchesQuery;
        item.el.hidden = !visible;
        if (visible) visibleTotal += 1;
      });

      sections.forEach(function (section) {
        var sectionCards = section.querySelectorAll('[data-calc-card]');
        var visibleInSection = 0;
        for (var i = 0; i < sectionCards.length; i++) {
          if (!sectionCards[i].hidden) visibleInSection += 1;
        }
        section.hidden = visibleInSection === 0;

        var subsections = section.querySelectorAll('.category-subsection');
        for (var s = 0; s < subsections.length; s++) {
          var subCards = subsections[s].querySelectorAll('[data-calc-card]');
          var visSub = 0;
          for (var j = 0; j < subCards.length; j++) {
            if (!subCards[j].hidden) visSub += 1;
          }
          subsections[s].hidden = visSub === 0;
        }

        var countEl = section.querySelector('.category-header__meta');
        if (countEl) {
          if (isEn) {
            countEl.textContent = visibleInSection === 1
              ? '1 calculator'
              : visibleInSection + ' calculators';
          } else {
            countEl.textContent = visibleInSection === 1
              ? '1 calculadora'
              : visibleInSection + ' calculadoras';
          }
        }
      });

      if (emptyState) {
        emptyState.hidden = visibleTotal > 0;
      }

      if (statusEl) {
        if (query || !isAllFilter(activeCategory)) {
          if (visibleTotal === 0) {
            statusEl.textContent = isEn
              ? 'No results for the current filters.'
              : 'Sin resultados para los filtros actuales.';
          } else if (visibleTotal === 1) {
            statusEl.textContent = isEn
              ? 'Showing 1 calculator.'
              : 'Mostrando 1 calculadora.';
          } else {
            statusEl.textContent = isEn
              ? 'Showing ' + visibleTotal + ' calculators.'
              : 'Mostrando ' + visibleTotal + ' calculadoras.';
          }
        } else {
          var liveCount = cards.filter(function (c) { return c.dataset.status === 'live'; }).length;
          if (isEn) {
            var liveLabelEn = liveCount === 1 ? '1 available now' : liveCount + ' available now';
            statusEl.textContent = cards.length + ' tools cataloged · ' + liveLabelEn;
          } else {
            var liveLabel = liveCount === 1 ? '1 disponible ahora' : liveCount + ' disponibles ahora';
            statusEl.textContent = cards.length + ' herramientas catalogadas · ' + liveLabel;
          }
        }
      }
    }

    searchInput.addEventListener('input', applyFilters);

    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        searchInput.value = '';
        applyFilters();
        searchInput.focus();
      });
    }

    pills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        setActiveCategory(pill.dataset.filter || allKey);
        applyFilters();
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        searchInput.value = '';
        setActiveCategory(allKey);
        applyFilters();
        searchInput.focus();
      });
    }

    // Atajos de teclado: '/' para buscar, 'Escape' para limpiar
    document.addEventListener('keydown', function (e) {
      var target = e.target;
      var inEditable = target && (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      );

      if (e.key === '/' && !inEditable && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      } else if (e.key === 'Escape' && target === searchInput && searchInput.value) {
        searchInput.value = '';
        applyFilters();
      }
    });

    applyFilters();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
