(function () {
  'use strict';
  const { $, $$, esc, num, money, weightText, gearArt, Store, productById, isBusy, statusChip, mountChrome, MOUNTS, CATEGORIES, toast } = window.App;

  mountChrome('catalog');

  const params = new URLSearchParams(location.search);
  const base = productById(params.get('id')) || PRODUCTS.find((p) => p.category === 'cameras');
  document.title = base.name + ' — аренда | РЕНТАЛ.ФОТО';

  const selected = new Map(); // id -> qty
  let activeTab = base.category === 'lenses' ? 'lenses' : 'lenses';
  let galleryView = 'a';
  let activePreset = params.get('preset') || '';

  /* Совместимость: только нужный байонет плюс универсальные аксессуары */
  function compatible(p) {
    if (p.id === base.id) return false;
    if (p.category === 'cameras') return false;
    if (base.mount === 'universal') return true;
    return p.mount === base.mount || p.mount === 'universal';
  }

  const TABS = [
    {
      id: 'lenses',
      title: 'Объективы',
      cat: 'lenses',
      hint: base.mount === 'universal'
        ? 'Показаны объективы всех байонетов. Проверьте крепление перед заказом.'
        : 'Показаны только объективы, совместимые с байонетом ' + MOUNTS[base.mount] + '.'
    },
    {
      id: 'support',
      title: 'Штативы и стабилизация',
      cat: 'support',
      hint: 'Штативы и стабилизаторы подобраны под вес техники: от лёгкого фотоштатива до флюидной головы для камеры с телевиком.'
    },
    { id: 'light', title: 'Свет', cat: 'light', hint: 'Компактный накамерный свет для акцентов и студийный моноблок с софтбоксом для мягкого ключевого света.' },
    { id: 'sound', title: 'Звук', cat: 'sound', hint: 'Беспроводные петлички на два канала и микрофон-пушка для речи. Все системы подключаются к камере напрямую.' },
    { id: 'power', title: 'Питание и память', cat: 'power', hint: 'Запасные аккумуляторы, скоростные карты и внешний монитор. Берите минимум два аккумулятора на смену.' }
  ];

  function itemsOf(tab) {
    return PRODUCTS.filter((p) => p.category === tab.cat && compatible(p)).sort((a, b) => b.popular - a.popular);
  }

  /* ------------------------------- Галерея ------------------------------- */
  function renderGallery() {
    const views = [
      ['a', 'Общий вид'],
      ['b', 'Другой ракурс'],
      ['c', 'Крупный план']
    ];
    $('#gallery').innerHTML = `
      <div class="gallery-main">
        <span class="gallery-tag">${esc(CATEGORIES[base.category])} · ${esc(MOUNTS[base.mount])}</span>
        <div id="galleryArt">${gearArt(base.category, galleryView)}</div>
      </div>
      <div class="gallery-thumbs">
        ${views
          .map(
            ([v, label]) => `
          <button class="thumb ${galleryView === v ? 'active' : ''}" data-view="${v}" aria-label="${esc(label)}">${gearArt(base.category, v)}</button>`
          )
          .join('')}
      </div>
      <div class="product-kit-strip">
        ${base.tags.map((t) => `<span>${esc(t)}</span>`).join('')}
        <span>${weightText(base.weight)}</span>
      </div>`;
    $$('#gallery [data-view]').forEach((btn) =>
      btn.addEventListener('click', () => {
        galleryView = btn.dataset.view;
        renderGallery();
      })
    );
  }

  /* ------------------------------ Информация ------------------------------ */
  function renderInfo() {
    const busy = isBusy(base);
    const cmp = Store.getCompare().includes(base.id);
    $('#crumbs').innerHTML = `
      <a href="index.html">Главная</a><span>/</span>
      <a href="catalog.html?category=${base.category}">${esc(CATEGORIES[base.category])}</a><span>/</span>
      <span>${esc(base.name)}</span>`;

    $('#productInfo').innerHTML = `
      <div class="pcard-brand mono">${esc(base.brand)} · ${esc(MOUNTS[base.mount])}</div>
      <h1>${esc(base.name)}</h1>
      <div class="product-meta">
        ${statusChip(base)}
        <span class="tag">${weightText(base.weight)}</span>
        <span class="tag">В наличии: ${base.stock} шт.</span>
      </div>
      <div class="product-price"><b>${num(base.price)} ₽</b><span>за 1 смену (сутки)</span></div>
      <p class="product-desc">${esc(base.description)}</p>

      <div class="product-cta">
        <button class="btn btn-primary" id="scrollConfig">Собрать комплект</button>
        <button class="btn btn-outline" id="addBase" ${busy ? 'disabled' : ''}>${busy ? 'Занято на ваши даты' : 'В корзину'}</button>
        <button class="btn btn-outline" data-compare="${base.id}" aria-pressed="${cmp}">${cmp ? 'В сравнении' : 'Сравнить'}</button>
      </div>

      <ul class="product-points">
        <li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l5 5L20 6"/></svg>Проверено перед выдачей: матрица, стабилизация, разъёмы и звук</li>
        <li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l5 5L20 6"/></svg>Выдача за 15 минут в шоуруме или доставка на площадку</li>
        <li><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l5 5L20 6"/></svg>Замена на такую же модель при поломке по нашей вине</li>
      </ul>

      <div class="included">
        <h4>В базовой комплектации</h4>
        <ul>${base.included.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      </div>

      <details class="specs-block" open>
        <summary>Технические характеристики</summary>
        <table class="spec-table">
          ${Object.entries(base.specs)
            .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`)
            .join('')}
        </table>
      </details>`;

    $('#scrollConfig').addEventListener('click', () => {
      $('#configurator').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('#addBase').addEventListener('click', () => {
      if (isBusy(base)) return;
      Store.addItem(base.id, 1);
      toast(base.name + ' добавлен в смету');
    });
    const cmpBtn = $('#productInfo [data-compare]');
    document.addEventListener('compare:change', () => {
      const on = Store.getCompare().includes(base.id);
      cmpBtn.setAttribute('aria-pressed', String(on));
      cmpBtn.textContent = on ? 'В сравнении' : 'Сравнить';
    });
  }

  /* ------------------------------- Пресеты ------------------------------- */
  function resolvePreset(preset) {
    return preset.items
      .map((slot) => {
        const found = slot.match
          .map(productById)
          .filter(Boolean)
          .find((p) => p.mount === base.mount || p.mount === 'universal');
        return found ? { product: found, qty: slot.qty } : null;
      })
      .filter(Boolean);
  }

  function applyPreset(preset) {
    selected.clear();
    resolvePreset(preset).forEach(({ product, qty }) => selected.set(product.id, qty));
    activePreset = preset.id;
    renderPresets();
    renderTabs();
    renderSummary();
    toast('Применён «' + preset.title + '». Проверьте состав.');
  }

  function renderPresets() {
    if (base.category !== 'cameras') {
      $('#presets').innerHTML = '<span class="section-sub" style="margin:0">Пресеты доступны для камер — добавьте технику вручную.</span>';
      return;
    }
    $('#presets').innerHTML = PRESETS.map(
      (p) => `<button class="preset-btn ${activePreset === p.id ? 'active' : ''}" data-preset="${p.id}">${esc(p.title)}<span>↗</span></button>`
    ).join('');
    $$('#presets [data-preset]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const preset = PRESETS.find((p) => p.id === btn.dataset.preset);
        if (!preset) return;
        if (activePreset === preset.id) {
          selected.clear();
          activePreset = '';
          renderPresets();
          renderTabs();
          renderSummary();
          return;
        }
        applyPreset(preset);
      })
    );
  }

  /* ------------------------------ Конфигуратор ------------------------------ */
  function renderTabs() {
    const tabs = TABS.filter((t) => itemsOf(t).length);
    if (!tabs.find((t) => t.id === activeTab)) activeTab = tabs[0].id;

    $('#confSubtitle').textContent =
      base.category === 'cameras'
        ? 'Показаны только позиции, совместимые с ' + base.name + ' (' + MOUNTS[base.mount] + '). Отметьте нужное и задайте количество.'
        : 'Дополните комплект: ' + MOUNTS[base.mount] + '. Несовместимые позиции скрыты автоматически.';

    $('#confMain').innerHTML = `
      <div class="conf-tabs" role="tablist">
        ${tabs
          .map(
            (t) => `
          <button class="conf-tab ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}" role="tab" aria-selected="${activeTab === t.id}">
            ${esc(t.title)}<span class="tab-count">${itemsOf(t).length}</span>
          </button>`
          )
          .join('')}
      </div>
      <div class="conf-panel" id="confPanel"></div>`;

    $$('#confMain [data-tab]').forEach((btn) =>
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        renderTabs();
      })
    );
    renderPanel(tabs.find((t) => t.id === activeTab));
  }

  function renderPanel(tab) {
    if (!tab) return;
    const items = itemsOf(tab);
    $('#confPanel').innerHTML = `
      <div class="conf-hint">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/></svg>
        ${esc(tab.hint)}
      </div>
      ${items
        .map((p) => {
          const checked = selected.has(p.id);
          const qty = selected.get(p.id) || 1;
          return `
        <div class="conf-item ${checked ? 'checked' : ''}" data-row="${p.id}">
          <div class="conf-thumb"><a href="product.html?id=${p.id}" aria-label="${esc(p.name)}">${gearArt(p.category)}</a></div>
          <div class="conf-info">
            <label class="check conf-title">
              <input type="checkbox" data-item="${p.id}" ${checked ? 'checked' : ''}>
              <span class="box"></span>
              <span class="conf-name">${esc(p.name)}</span>
            </label>
            <p class="conf-desc">${esc(p.short)}</p>
            <div class="conf-meta">
              <span>${weightText(p.weight)}</span>
              <span>${esc(MOUNTS[p.mount])}</span>
              <span>${esc(p.tags[0])}</span>
            </div>
          </div>
          <div class="conf-right">
            <div class="conf-price">${num(p.price)} ₽<small>+ к смене</small></div>
            <div class="qty">
              <button type="button" data-dec="${p.id}" ${!checked || qty <= 1 ? 'disabled' : ''} aria-label="Меньше">−</button>
              <input type="number" min="1" max="99" value="${qty}" data-qty="${p.id}" ${checked ? '' : 'disabled'} aria-label="Количество">
              <button type="button" data-inc="${p.id}" ${checked ? '' : 'disabled'} aria-label="Больше">+</button>
            </div>
          </div>
        </div>`;
        })
        .join('')}`;

    const panel = $('#confPanel');
    panel.onchange = (e) => {
      const cb = e.target.closest('[data-item]');
      if (cb) {
        const id = cb.dataset.item;
        if (cb.checked) selected.set(id, 1);
        else selected.delete(id);
        activePreset = '';
        renderPresets();
        renderPanel(tab);
        renderTabsCounts();
        renderSummary();
        return;
      }
      const q = e.target.closest('[data-qty]');
      if (q) {
        const id = q.dataset.qty;
        const val = Math.max(1, Math.min(99, parseInt(q.value, 10) || 1));
        selected.set(id, val);
        renderSummary();
        renderTabsCounts();
      }
    };

    panel.onclick = (e) => {
      const inc = e.target.closest('[data-inc]');
      const dec = e.target.closest('[data-dec]');
      if (!inc && !dec) return;
      const id = (inc || dec).dataset.inc || (inc || dec).dataset.dec;
      const cur = selected.get(id) || 1;
      const next = inc ? Math.min(99, cur + 1) : Math.max(1, cur - 1);
      selected.set(id, next);
      renderPanel(tab);
      renderSummary();
    };
  }

  function renderTabsCounts() {
    $$('#confMain [data-tab]').forEach((btn) => {
      const tab = TABS.find((t) => t.id === btn.dataset.tab);
      if (!tab) return;
      const n = itemsOf(tab).filter((p) => selected.has(p.id)).length;
      const el = btn.querySelector('.tab-count');
      if (el) el.textContent = n ? n + ' ✓' : itemsOf(tab).length;
    });
  }

  /* --------------------------------- Итог --------------------------------- */
  function depositFor(perDay) {
    return Math.max(2000, Math.round((perDay * 5) / 500) * 500);
  }

  function currentItems() {
    return Array.from(selected.entries()).map(([id, qty]) => ({ product: productById(id), qty }));
  }

  function renderSummary() {
    const extras = currentItems();
    const perDay = base.price + extras.reduce((s, x) => s + x.product.price * x.qty, 0);
    const weight = base.weight + extras.reduce((s, x) => s + x.product.weight * x.qty, 0);
    const positions = 1 + extras.reduce((s, x) => s + x.qty, 0);
    const verified = Store.isVerified();
    const deposit = verified ? 0 : depositFor(perDay);
    const days = Store.days();
    const pct = Store.discountPercent(days);
    const totalPeriod = Math.round(perDay * days * (1 - pct / 100));

    $('#summary').innerHTML = `
      <div class="summary-head"><h3>Ваш комплект</h3><span>${days} ${days === 1 ? 'смена' : days < 5 ? 'смены' : 'смен'}</span></div>
      <div class="summary-lines">
        <div class="summary-line">
          <span class="ln-name">${esc(base.name)}</span>
          <span class="ln-price">${num(base.price)} ₽</span>
          <span class="ln-sub">${weightText(base.weight)} · основа</span>
        </div>
        ${extras
          .map(
            (x) => `
          <div class="summary-line">
            <span class="ln-name">${esc(x.product.name)}</span>
            <span class="ln-price">${num(x.product.price * x.qty)} ₽</span>
            <span class="ln-sub">${x.qty} × ${num(x.product.price)} ₽ · ${weightText(x.product.weight * x.qty)}</span>
          </div>`
          )
          .join('')}
        ${extras.length ? '' : '<div class="summary-line muted">Пока без дополнений — отметьте нужное слева.</div>'}
      </div>
      <div class="summary-totals">
        <div class="summary-total-row"><span>Позиций в комплекте</span><b>${positions}</b></div>
        <div class="summary-total-row"><span>Общий вес</span><b>${weightText(weight)}</b></div>
        <div class="summary-total-row"><span>Залог</span><b>${deposit ? money(deposit) : '0 ₽ · верификация'}</b></div>
        <div class="summary-total-row"><span>Скидка за ${days} ${days === 1 ? 'смену' : 'смены'}</span><b>${pct ? '-' + pct + '%' : 'нет'}</b></div>
      </div>
      <label class="verify-box">
        <input type="checkbox" id="verifyCheck" ${verified ? 'checked' : ''}>
        <span>
          <b>Онлайн-верификация</b>
          Залог <span class="zalog">${deposit ? money(deposit) + ' → 0 ₽' : '0 ₽'}</span>. Анкета на 5 минут, без визита в офис.
        </span>
      </label>
      <div class="summary-total-row big"><span>Цена за 1 сутки</span><b>${num(perDay)} ₽</b></div>
      ${days > 1 ? `<div class="summary-total-row"><span>За ${days} смены${pct ? ' со скидкой' : ''}</span><b>${num(totalPeriod)} ₽</b></div>` : ''}
      <div style="margin-top:14px">
        <button class="btn btn-primary" id="addKit">Добавить весь комплект в корзину</button>
      </div>
      <p class="summary-note">Комплект добавится одной группой — потом можно изменить количество в смете.</p>`;

    $('#verifyCheck').addEventListener('change', (e) => {
      Store.setVerified(e.target.checked);
      renderSummary();
    });

    $('#addKit').addEventListener('click', () => {
      if (isBusy(base)) {
        toast('Основная позиция занята на выбранные даты');
        return;
      }
      const items = [{ id: base.id, qty: 1 }].concat(extras.map((x) => ({ id: x.product.id, qty: x.qty })));
      Store.addKit({
        title: base.name + (extras.length ? ' + ' + extras.length + ' доп.' : ''),
        cameraId: base.category === 'cameras' ? base.id : null,
        items
      });
      toast('Комплект из ' + positions + ' позиций добавлен в смету');
    });
  }

  /* -------------------------------- Запуск -------------------------------- */
  renderGallery();
  renderInfo();
  renderPresets();
  renderTabs();
  renderSummary();

  if (activePreset) {
    const preset = PRESETS.find((p) => p.id === activePreset);
    if (preset) applyPreset(preset);
  }

  document.addEventListener('dates:change', renderSummary);
})();
