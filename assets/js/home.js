(function () {
  'use strict';
  const { $, money, num, weightText, gearArt, productCard, Store, productById, mountChrome, esc } = window.App;

  mountChrome('home');

  /* Арт в hero */
  $('#heroArt').insertAdjacentHTML('afterbegin', gearArt('cameras'));

  /* Сценарии */
  $('#scenarioGrid').innerHTML = SCENARIOS.map(
    (s, i) => `
    <a class="scenario" href="catalog.html?scenario=${s.id}">
      <div>
        <div class="scenario-num">0${i + 1} / СЦЕНАРИЙ</div>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </div>
      <div class="scenario-meta">${esc(s.meta)}</div>
    </a>`
  ).join('');

  /* Популярные камеры */
  const popular = PRODUCTS.filter((p) => p.category === 'cameras')
    .sort((a, b) => b.popular - a.popular)
    .slice(0, 6);
  $('#popularGrid').innerHTML = popular.map(productCard).join('');

  /* Готовые сеты */
  const baseByPreset = { interview: 'sony-a7iv', reportage: 'sony-a7iv', cinema: 'sony-fx3' };

  function resolvePreset(preset) {
    const camera = productById(baseByPreset[preset.id]) || PRODUCTS.find((p) => p.category === 'cameras');
    const items = preset.items
      .map((slot) => {
        const found = slot.match
          .map(productById)
          .filter(Boolean)
          .find((p) => p.mount === camera.mount || p.mount === 'universal');
        return found ? { product: found, qty: slot.qty } : null;
      })
      .filter(Boolean);
    return { camera, items };
  }

  $('#setGrid').innerHTML = PRESETS.map((preset, i) => {
    const { camera, items } = resolvePreset(preset);
    const total = camera.price + items.reduce((s, it) => s + it.product.price * it.qty, 0);
    const weight = camera.weight + items.reduce((s, it) => s + it.product.weight * it.qty, 0);
    const count = 1 + items.reduce((s, it) => s + it.qty, 0);
    return `
      <article class="set-card">
        <div class="set-top">
          <div class="set-tag mono">СЕТ 0${i + 1} · ${count} ПОЗИЦИЙ</div>
          <h3>${esc(preset.title)}</h3>
          <p>${esc(preset.text)}</p>
        </div>
        <ul class="set-items">
          <li><span>${esc(camera.name)}</span><b>${num(camera.price)} ₽</b></li>
          ${items
            .slice(0, 5)
            .map((it) => `<li><span>${esc(it.product.name)}${it.qty > 1 ? ' × ' + it.qty : ''}</span><b>${num(it.product.price * it.qty)} ₽</b></li>`)
            .join('')}
          ${items.length > 5 ? `<li class="set-more"><span>ещё ${items.length - 5} позиций</span><b>в конфигураторе</b></li>` : ''}
        </ul>
        <div class="set-foot">
          <div class="set-prices">
            <span class="mono set-weight">${weightText(weight)}</span>
            <span class="set-total mono">${num(total)} ₽<small>/ сутки</small></span>
          </div>
          <a class="btn btn-primary btn-sm" href="product.html?id=${camera.id}&preset=${preset.id}">Открыть сет</a>
        </div>
      </article>`;
  }).join('');

  /* Условия залога */
  const TERMS = {
    standard: {
      rows: [
        ['Залог', '30% от суммы сметы'],
        ['Документы', 'Паспорт РФ'],
        ['Проверка', 'На месте, 20–30 минут'],
        ['Возврат залога', '3–5 банковских дней'],
        ['Повреждения', 'Удержание из залога'],
        ['Выдача', 'В шоуруме после подписания']
      ],
      noteTitle: 'Классический вариант',
      note: 'Подходит, если у вас есть время на оформление в шоуруме. Залог фиксируется в договоре и возвращается после проверки техники. Сумму можно уточнить до подписания.',
      badge: 'Договор и залог на месте'
    },
    verified: {
      rows: [
        ['Залог', '0 ₽ — по желанию'],
        ['Документы', 'Паспорт + селфи с паспортом'],
        ['Проверка', 'Онлайн, 5 минут'],
        ['Возврат залога', 'Не требуется'],
        ['Повреждения', 'Защита +10% к смете'],
        ['Выдача', 'Курьером или в шоуруме']
      ],
      noteTitle: 'Без залога после онлайн-верификации',
      note: 'Вы заполняете короткую анкету и подтверждаете личность через селфи. Мы проверяем данные за 5 минут и резервируем технику без денежного залога. Средства за аренду списываются при получении.',
      badge: 'Верификация онлайн · 5 минут'
    }
  };

  function renderTerms(mode) {
    const data = TERMS[mode] || TERMS.verified;
    $('#termsList').innerHTML = data.rows
      .map(
        ([k, v], i) =>
          `<div class="terms-row"><span>${esc(k)}</span><b class="${mode === 'verified' && (i === 0 || i === 3) ? 'pos' : ''}">${esc(v)}</b></div>`
      )
      .join('');
    $('#termsNote').innerHTML = `
      <h4>${esc(data.noteTitle)}</h4>
      <p>${esc(data.note)}</p>
      <ul class="product-points" style="background:transparent;border:0;padding:0">
        ${['Все единицы проверены перед выдачей', 'Замена на аналогичную модель при поломке', 'Скидка от 2 суток считается автоматически']
          .map(
            (t) =>
              `<li><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12l5 5L20 6"/></svg>${t}</li>`
          )
          .join('')}
      </ul>
      <a class="btn btn-dark btn-sm" href="catalog.html" style="align-self:flex-start">Выбрать технику</a>`;
    $('#termsBadge').innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg> ' +
      data.badge;
    document.querySelectorAll('#termsSwitch button').forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('active', on);
      b.classList.toggle('accent', on && mode === 'verified');
    });
  }

  document.querySelectorAll('#termsSwitch button').forEach((b) => {
    b.addEventListener('click', () => renderTerms(b.dataset.mode));
  });
  renderTerms('verified');

  /* Обновление сетки при смене дат и корзины */
  document.addEventListener('dates:change', () => {
    $('#popularGrid').innerHTML = popular.map(productCard).join('');
  });
  document.addEventListener('cart:change', () => {
    $('#popularGrid').innerHTML = popular.map(productCard).join('');
  });
})();
