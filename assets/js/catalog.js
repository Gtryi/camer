(function () {
  'use strict';
  const { $, $$, esc, money, num, weightText, gearArt, productCard, Store, isBusy, mountChrome, MOUNTS, CATEGORIES } = window.App;

  mountChrome('catalog');

  const params = new URLSearchParams(location.search);
  const state = {
    category: params.get('category') || '',
    brands: (params.get('brand') || '').split(',').filter(Boolean),
    mounts: (params.get('mount') || '').split(',').filter(Boolean),
    scenario: params.get('scenario') || '',
    avail: params.get('avail') === '1',
    sort: params.get('sort') || 'popular'
  };

  const brands = Array.from(new Set(PRODUCTS.map((p) => p.brand))).sort((a, b) => a.localeCompare(b, 'ru'));
  const mountsUsed = Object.keys(MOUNTS);

  function scenarioTitle(id) {
    const s = SCENARIOS.find((x) => x.id === id);
    return s ? s.title : '';
  }

  /* ------------------------------- Фильтры ------------------------------- */
  function renderFilters() {
    const catCount = (id) => PRODUCTS.filter((p) => p.category === id).length;
    const brandCount = (b) => PRODUCTS.filter((p) => p.brand === b).length;
    const mountCount = (m) => PRODUCTS.filter((p) => p.mount === m).length;

    $('#filters').innerHTML = `
      <div class="filters-head">
        <h3>Фильтры</h3>
        <button class="reset-link" id="resetFilters">Сбросить</button>
      </div>
      <button class="catalog-mobile-toggle" id="mobileFilters" type="button">
        <span>Показать фильтры</span>
        <span class="mono" id="filterCount"></span>
      </button>
      <div class="filter-body">
        <div class="filter-group">
          <h4>Категория</h4>
          <label class="check radio">
            <input type="radio" name="cat" value="" ${!state.category ? 'checked' : ''}>
            <span class="box"></span>Все категории<span class="count">${PRODUCTS.length}</span>
          </label>
          ${Object.keys(CATEGORIES)
            .map(
              (id) => `
            <label class="check radio">
              <input type="radio" name="cat" value="${id}" ${state.category === id ? 'checked' : ''}>
              <span class="box"></span>${CATEGORIES[id]}<span class="count">${catCount(id)}</span>
            </label>`
            )
            .join('')}
        </div>
        <div class="filter-group">
          <h4>Бренд</h4>
          ${brands
            .map(
              (b) => `
            <label class="check">
              <input type="checkbox" data-brand="${esc(b)}" ${state.brands.includes(b) ? 'checked' : ''}>
              <span class="box"></span>${esc(b)}<span class="count">${brandCount(b)}</span>
            </label>`
            )
            .join('')}
        </div>
        <div class="filter-group">
          <h4>Байонет</h4>
          ${mountsUsed
            .map(
              (m) => `
            <label class="check">
              <input type="checkbox" data-mount="${m}" ${state.mounts.includes(m) ? 'checked' : ''}>
              <span class="box"></span>${MOUNTS[m]}<span class="count">${mountCount(m)}</span>
            </label>`
            )
            .join('')}
        </div>
        <div class="switch-row">
          <label for="availOnly" style="cursor:pointer">Свободные на мои даты</label>
          <label class="switch">
            <input type="checkbox" id="availOnly" ${state.avail ? 'checked' : ''}>
            <span class="track"></span>
          </label>
        </div>
      </div>`;

    $('#mobileFilters').addEventListener('click', () => {
      const body = $('#filters .filter-body');
      const open = body.style.display !== 'none';
      body.style.display = open ? 'none' : 'block';
      $('#mobileFilters span').textContent = open ? 'Показать фильтры' : 'Скрыть фильтры';
    });

    $('#filters').addEventListener('change', (e) => {
      const t = e.target;
      if (t.name === 'cat') state.category = t.value;
      if (t.dataset.brand) {
        const b = t.dataset.brand;
        state.brands = t.checked ? state.brands.concat(b) : state.brands.filter((x) => x !== b);
      }
      if (t.dataset.mount) {
        const m = t.dataset.mount;
        state.mounts = t.checked ? state.mounts.concat(m) : state.mounts.filter((x) => x !== m);
      }
      if (t.id === 'availOnly') state.avail = t.checked;
      update();
    });

    $('#resetFilters').addEventListener('click', () => {
      state.category = '';
      state.brands = [];
      state.mounts = [];
      state.scenario = '';
      state.avail = false;
      renderFilters();
      update();
    });

    if (window.innerWidth <= 768) {
      $('#filters .filter-body').style.display = 'none';
    }
  }

  /* ------------------------------ Результаты ------------------------------ */
  function filtered() {
    return PRODUCTS.filter((p) => {
      if (state.category && p.category !== state.category) return false;
      if (state.brands.length && !state.brands.includes(p.brand)) return false;
      if (state.mounts.length && !state.mounts.includes(p.mount)) return false;
      if (state.scenario && !(p.scenarios || []).includes(state.scenario)) return false;
      if (state.avail && isBusy(p)) return false;
      return true;
    });
  }

  function sorted(list) {
    const copy = list.slice();
    if (state.sort === 'price-asc') copy.sort((a, b) => a.price - b.price);
    else if (state.sort === 'price-desc') copy.sort((a, b) => b.price - a.price);
    else copy.sort((a, b) => b.popular - a.popular);
    return copy;
  }

  function renderActiveChips() {
    const chips = [];
    if (state.category) chips.push(['category', CATEGORIES[state.category]]);
    state.brands.forEach((b) => chips.push(['brand:' + b, b]));
    state.mounts.forEach((m) => chips.push(['mount:' + m, MOUNTS[m]]));
    if (state.scenario) chips.push(['scenario', scenarioTitle(state.scenario)]);
    if (state.avail) chips.push(['avail', 'Свободные на даты']);
    $('#activeFilters').innerHTML = chips
      .map(
        ([key, label]) =>
          `<span class="filter-chip">${esc(label)}<button data-clear="${esc(key)}" aria-label="Убрать фильтр">×</button></span>`
      )
      .join('');
    $$('#activeFilters [data-clear]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const key = btn.dataset.clear;
        if (key === 'category') state.category = '';
        else if (key === 'scenario') state.scenario = '';
        else if (key === 'avail') state.avail = false;
        else if (key.startsWith('brand:')) state.brands = state.brands.filter((x) => x !== key.slice(6));
        else if (key.startsWith('mount:')) state.mounts = state.mounts.filter((x) => x !== key.slice(6));
        renderFilters();
        update();
      })
    );
  }

  function renderGrid(list) {
    const countEl = $('#resultCount');
    countEl.innerHTML = `Найдено <b>${list.length}</b> ${list.length === 1 ? 'позиция' : list.length < 5 ? 'позиции' : 'позиций'}`;
    if (!list.length) {
      $('#catalogGrid').innerHTML = `
        <div class="empty">
          <h3>Ничего не нашлось</h3>
          <p>Попробуйте убрать один из фильтров или выбрать другие даты в шапке.</p>
          <button class="btn btn-dark" id="emptyReset">Сбросить фильтры</button>
        </div>`;
      $('#emptyReset').addEventListener('click', () => $('#resetFilters').click());
      return;
    }
    $('#catalogGrid').innerHTML = list.map(productCard).join('');
  }

  function syncUrl() {
    const q = new URLSearchParams();
    if (state.category) q.set('category', state.category);
    if (state.brands.length) q.set('brand', state.brands.join(','));
    if (state.mounts.length) q.set('mount', state.mounts.join(','));
    if (state.scenario) q.set('scenario', state.scenario);
    if (state.avail) q.set('avail', '1');
    if (state.sort !== 'popular') q.set('sort', state.sort);
    const qs = q.toString();
    history.replaceState(null, '', 'catalog.html' + (qs ? '?' + qs : ''));
    const fc = $('#filterCount');
    if (fc) {
      const n = (state.category ? 1 : 0) + state.brands.length + state.mounts.length + (state.scenario ? 1 : 0) + (state.avail ? 1 : 0);
      fc.textContent = n ? n : '';
    }
  }

  function update() {
    const list = sorted(filtered());
    renderActiveChips();
    renderGrid(list);
    syncUrl();
    renderCompareBar();
  }

  /* ------------------------------- Сравнение ------------------------------- */
  const overlay = $('#compareOverlay');
  const drawer = $('#compareDrawer');

  function bestFor(p) {
    if (!p.scenarios || !p.scenarios.length) return 'Универсальная позиция';
    return p.scenarios.slice(0, 2).map(scenarioTitle).join(' · ');
  }

  function renderDrawer() {
    const ids = Store.getCompare();
    const items = ids.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);

    if (!items.length) {
      drawer.innerHTML = `
        <div class="drawer-head"><h2>Сравнение техники</h2><button class="drawer-close" data-close aria-label="Закрыть">×</button></div>
        <div class="drawer-body">
          <div class="empty">
            <h3>Пока ничего не выбрано</h3>
            <p>Нажмите на иконку сравнения на карточке товара. Можно сравнить до трёх позиций.</p>
            <button class="btn btn-dark" data-close>Вернуться в каталог</button>
          </div>
        </div>`;
      return;
    }

    const specKeys = Array.from(new Set(items.flatMap((p) => Object.keys(p.specs || {})))).filter(
      (k) => !['Вес', 'Байонет', 'Бренд'].includes(k)
    );
    const rows = [
      ['Цена за сутки', items.map((p) => num(p.price) + ' ₽')],
      ['Бренд', items.map((p) => p.brand)],
      ['Байонет', items.map((p) => MOUNTS[p.mount])],
      ['Вес', items.map((p) => weightText(p.weight))],
      ['Ключевые теги', items.map((p) => p.tags.join(', '))],
      ...specKeys.map((k) => [k, items.map((p) => (p.specs && p.specs[k]) || '—')]),
      ['Лучше для', items.map(bestFor)]
    ];

    const onlyDiff = drawer.dataset.diff === '1';
    const visibleRows = rows.filter(([, vals]) => !onlyDiff || new Set(vals).size > 1);

    drawer.innerHTML = `
      <div class="drawer-head">
        <h2>Сравнение техники</h2>
        <button class="drawer-close" data-close aria-label="Закрыть">×</button>
      </div>
      <div class="drawer-body">
        <label class="compare-diff-toggle">
          <span class="switch"><input type="checkbox" id="diffOnly" ${onlyDiff ? 'checked' : ''}><span class="track"></span></span>
          Показать только различия
        </label>
        <table class="compare-table">
          <thead>
            <tr>
              <th></th>
              ${items
                .map(
                  (p) => `
                <th>
                  <div class="compare-art">${gearArt(p.category)}</div>
                  <div class="compare-col-head">
                    <b>${esc(p.name)}</b>
                    <span>${num(p.price)} ₽ / сутки</span>
                    <button data-remove="${p.id}">Убрать из сравнения</button>
                  </div>
                </th>`
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${visibleRows
              .map(
                ([label, vals]) => `
              <tr>
                <th>${esc(label)}</th>
                ${vals.map((v, i) => `<td class="${new Set(vals).size === 1 ? 'same' : ''}">${esc(v)}</td>`).join('')}
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
        <div class="compare-hint">
          ${items
            .map(
              (p) =>
                `<div style="margin-bottom:6px"><b>${esc(p.name)}</b> — ${esc(bestFor(p))}. ${esc(p.short)}</div>`
            )
            .join('')}
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" data-close>Продолжить выбор</button>
          <button class="btn btn-sm" data-clear-compare style="margin-left:auto">Очистить сравнение</button>
        </div>
      </div>`;

    $('#diffOnly').addEventListener('change', (e) => {
      drawer.dataset.diff = e.target.checked ? '1' : '0';
      renderDrawer();
    });
    $$('[data-remove]', drawer).forEach((btn) =>
      btn.addEventListener('click', () => {
        Store.toggleCompare(btn.dataset.remove);
      })
    );
    $('[data-clear-compare]', drawer).addEventListener('click', () => {
      Store.clearCompare();
      renderDrawer();
      renderCompareBar();
    });
  }

  function renderCompareBar() {
    const ids = Store.getCompare();
    const bar = $('#compareBar');
    if (!ids.length) {
      bar.classList.remove('show');
      bar.innerHTML = '';
      return;
    }
    const items = ids.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    bar.innerHTML = `
      <div class="compare-bar-items">
        ${items
          .map((p) => `<div class="compare-mini" title="${esc(p.name)}">${gearArt(p.category)}</div>`)
          .join('')}
      </div>
      <div class="compare-bar-text">Выбрано <b>${items.length}</b> из 3</div>
      <button class="btn btn-primary btn-sm" id="openCompare">Сравнить</button>
      <button class="btn btn-ghost btn-sm" id="clearCompareBar">Очистить</button>`;
    bar.classList.add('show');
    $('#openCompare').addEventListener('click', openDrawer);
    $('#clearCompareBar').addEventListener('click', () => Store.clearCompare());
  }

  function openDrawer() {
    renderDrawer();
    overlay.classList.add('show');
    drawer.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function closeDrawer() {
    overlay.classList.remove('show');
    drawer.classList.remove('show');
    document.body.style.overflow = '';
  }

  overlay.addEventListener('click', closeDrawer);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
  });

  /* ------------------------------- Слушатели ------------------------------- */
  $('#sortSelect').value = state.sort;
  $('#sortSelect').addEventListener('change', (e) => {
    state.sort = e.target.value;
    update();
  });

  document.addEventListener('compare:change', () => {
    renderCompareBar();
    if (drawer.classList.contains('show')) renderDrawer();
  });
  document.addEventListener('dates:change', update);

  renderFilters();
  update();

  if (params.get('compare') === '1' && Store.getCompare().length) openDrawer();
})();
