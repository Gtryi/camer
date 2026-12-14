(function () {
  'use strict';
  const { $, $$, esc, num, money, dateText, weightText, gearArt, Store, productById, mountChrome, toast, copyText, MOUNTS } = window.App;

  mountChrome('');

  const ZONES = {
    mkad: { label: 'Внутри МКАД', price: 1500 },
    near: { label: 'До 20 км от МКАД', price: 2500 },
    region: { label: 'До 40 км, область', price: 4000 }
  };

  const opts = {
    protection: false,
    delivery: 'pickup',
    zone: 'mkad'
  };

  const DISCOUNT_STEPS = [
    { label: '1 смена', range: [1, 1], pct: 0 },
    { label: '2–3 смены', range: [2, 3], pct: 10 },
    { label: '4–6 смен', range: [4, 6], pct: 15 },
    { label: 'от 7 смен', range: [7, Infinity], pct: 25 }
  ];

  /* ------------------------------ Пустая смета ------------------------------ */
  function renderEmpty() {
    $('#checkoutMain').innerHTML = `
      <div class="empty-cart">
        <svg viewBox="0 0 24 24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M4 6h16l-1.5 12h-13z"/><path d="M9 6a3 3 0 016 0"/></svg>
        <h2>В смете пока пусто</h2>
        <p>Соберите комплект в конфигураторе или добавьте технику из каталога. Скидка и вес посчитаются сразу.</p>
        <a class="btn btn-primary" href="catalog.html">Перейти в каталог</a>
      </div>`;
  }

  if (!Store.cartCount()) {
    renderEmpty();
    return;
  }

  /* --------------------------------- Даты --------------------------------- */
  function renderDates() {
    const d = Store.getDates();
    const days = Store.days();
    const pct = Store.discountPercent(days);
    const totals = Store.cartTotals();

    $('#datesPanel').innerHTML = `
      <div class="rental-dates">
        <div class="field">
          <label for="coStart">Получение</label>
          <input type="datetime-local" id="coStart" class="mono" value="${d.start}">
        </div>
        <span class="date-sep">→</span>
        <div class="field">
          <label for="coEnd">Возврат</label>
          <input type="datetime-local" id="coEnd" class="mono" value="${d.end}">
        </div>
      </div>
      ${
        pct
          ? `<div class="discount-note">
              <span>Прогрессивная скидка <b>${pct}%</b> действует на весь комплект.</span>
              <span style="margin-left:auto">Вы экономите <b>${money(totals.discount)}</b></span>
            </div>`
          : `<div class="discount-note" style="background:#f7f8fa;border-color:var(--line);color:var(--muted)">
              Арендуете 2 смены и больше — скидка вырастет до 10%. От 7 смен — до 25%.
            </div>`
      }
      <div class="discount-scale">
        ${DISCOUNT_STEPS.map(
          (s) =>
            `<div class="discount-step ${days >= s.range[0] && days <= s.range[1] ? 'active' : ''}">
              <b>${s.pct}%</b>${s.label}
            </div>`
        ).join('')}
      </div>`;

    const start = $('#coStart');
    const end = $('#coEnd');
    const apply = () => {
      if (!Store.setDates({ start: start.value, end: end.value })) {
        toast('Дата возврата должна быть позже получения');
        return false;
      }
      renderAll();
      return true;
    };
    start.addEventListener('change', apply);
    end.addEventListener('change', apply);
  }

  /* --------------------------------- Состав --------------------------------- */
  function renderCart() {
    const cart = Store.getCart();
    if (!cart.kits.length) {
      renderEmpty();
      return false;
    }

    $('#cartPanel').innerHTML = `
      <div class="panel-head">
        <div>
          <span class="step-label">02 · Состав</span>
          <h2>Техника в смете · ${Store.cartCount()}</h2>
        </div>
        <span class="mono" style="font-size:12px;color:var(--muted)">${money(Store.cartPerDay())} / сутки</span>
      </div>
      <div class="panel-body tight" id="cartKits">
        ${cart.kits
          .map(
            (kit) => `
          <div class="kit-group">
            <div class="kit-head">
              <h4>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h4l2-2h6l2 2h4v12H3z"/><circle cx="12" cy="13" r="4"/></svg>
                ${esc(kit.title)}
              </h4>
              <button class="kit-del" data-kit="${kit.id}">Удалить сет</button>
            </div>
            ${kit.items
              .map((it) => {
                const p = productById(it.id);
                if (!p) return '';
                return `
              <div class="cart-line">
                <div class="cart-thumb">${gearArt(p.category)}</div>
                <div class="cart-name">
                  <h5>${esc(p.name)}</h5>
                  <span>${esc(MOUNTS[p.mount])} · ${weightText(p.weight)}</span>
                </div>
                <div class="qty">
                  <button type="button" data-q-dec="${kit.id}|${p.id}" ${it.qty <= 1 ? 'disabled' : ''} aria-label="Меньше">−</button>
                  <input type="number" min="1" max="99" value="${it.qty}" data-q-in="${kit.id}|${p.id}" aria-label="Количество">
                  <button type="button" data-q-inc="${kit.id}|${p.id}" aria-label="Больше">+</button>
                </div>
                <div class="cart-line-price">${num(p.price * it.qty)} ₽<small>${num(p.price)} ₽ / сутки</small></div>
              </div>`;
              })
              .join('')}
          </div>`
          )
          .join('')}
      </div>`;

    $('#cartPanel').onclick = (e) => {
      const del = e.target.closest('[data-kit]');
      if (del) {
        Store.removeKit(del.dataset.kit);
        return;
      }
      const btn = e.target.closest('[data-q-inc]') || e.target.closest('[data-q-dec]');
      if (!btn) return;
      const raw = btn.dataset.qInc || btn.dataset.qDec;
      const [kitId, productId] = raw.split('|');
      const cartNow = Store.getCart();
      const kit = cartNow.kits.find((k) => k.id === kitId);
      const line = kit && kit.items.find((i) => i.id === productId);
      if (!line) return;
      Store.setQty(kitId, productId, btn.dataset.qInc ? line.qty + 1 : line.qty - 1);
    };

    $('#cartPanel').onchange = (e) => {
      const input = e.target.closest('[data-q-in]');
      if (!input) return;
      const [kitId, productId] = input.dataset.qIn.split('|');
      Store.setQty(kitId, productId, parseInt(input.value, 10) || 1);
    };

    return true;
  }

  /* --------------------------------- Опции --------------------------------- */
  function calc() {
    const t = Store.cartTotals();
    const protection = opts.protection ? Math.round(t.total * 0.1) : 0;
    const delivery = opts.delivery === 'courier' ? ZONES[opts.zone].price : 0;
    const verified = Store.isVerified();
    const deposit = verified ? 0 : Math.max(2000, Math.round((t.perDay * 5) / 500) * 500);
    return Object.assign({}, t, {
      protection,
      delivery,
      deliveryLabel: opts.delivery === 'courier' ? ZONES[opts.zone].label : 'Самовывоз',
      deposit,
      total: t.total + protection + delivery
    });
  }

  function renderOptions() {
    const c = calc();
    $('#optionsPanel').innerHTML = `
      <div class="option-row">
        <input type="checkbox" id="optProtect" ${opts.protection ? 'checked' : ''}>
        <div>
          <label for="optProtect">Защита от случайных повреждений</label>
          <p>Снимает финансовую ответственность за царапины и сколы корпуса. Не покрывает утопление и утерю.</p>
        </div>
        <span class="option-price">+10% · ${c.protection ? money(c.protection) : money(Math.round(c.total * 0.1))}</span>
      </div>
      <div class="option-row" style="display:block">
        <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px">
          <div style="font-size:13.5px;font-weight:600">Способ получения</div>
        </div>
        <div style="display:grid;gap:8px">
          <label class="radio-card ${opts.delivery === 'pickup' ? 'selected' : ''}">
            <input type="radio" name="delivery" value="pickup" ${opts.delivery === 'pickup' ? 'checked' : ''}>
            <span><b>Самовывоз из шоурума</b><span>Москва, Нижняя Сыромятническая, 10, стр. 2 · бесплатно</span></span>
            <span class="option-price delivery-free" style="margin-left:auto">0 ₽</span>
          </label>
          <label class="radio-card ${opts.delivery === 'courier' ? 'selected' : ''}">
            <input type="radio" name="delivery" value="courier" ${opts.delivery === 'courier' ? 'checked' : ''}>
            <span><b>Доставка курьером на площадку</b><span>Привезём к началу смены и заберём после возврата</span></span>
            <span class="option-price" style="margin-left:auto">${money(ZONES[opts.zone].price)}</span>
          </label>
        </div>
        <div class="field ${opts.delivery === 'courier' ? '' : 'zone-hidden'}" id="zoneField" style="margin-top:10px;${opts.delivery === 'courier' ? '' : 'display:none'}">
          <label for="zoneSelect">Зона доставки</label>
          <select id="zoneSelect">
            ${Object.entries(ZONES)
              .map(([k, z]) => `<option value="${k}" ${opts.zone === k ? 'selected' : ''}>${z.label} — ${num(z.price)} ₽</option>`)
              .join('')}
          </select>
        </div>
      </div>`;

    $('#optProtect').onchange = (e) => {
      opts.protection = e.target.checked;
      renderOptions();
      renderSummary();
    };
    $$('#optionsPanel input[name="delivery"]').forEach((r) => {
      r.onchange = () => {
        opts.delivery = r.value;
        renderOptions();
        renderSummary();
      };
    });
    const zone = $('#zoneSelect');
    if (zone)
      zone.onchange = (e) => {
        opts.zone = e.target.value;
        renderOptions();
        renderSummary();
      };
  }

  /* -------------------------------- Сводка -------------------------------- */
  function renderSummary() {
    const c = calc();
    const verified = Store.isVerified();
    const days = c.days;
    const dayWord = days === 1 ? 'смена' : days < 5 ? 'смены' : 'смен';

    $('#summaryBody').innerHTML = `
      <div class="cs-row"><span>Аренда · ${days} ${dayWord}</span><b>${money(c.gross)}</b></div>
      <div class="cs-row pos"><span>Скидка ${c.pct}%</span><b>${c.discount ? '−' + money(c.discount) : '0 ₽'}</b></div>
      <div class="cs-row"><span>Защита от повреждений</span><b>${c.protection ? '+' + money(c.protection) : '—'}</b></div>
      <div class="cs-row"><span>Доставка</span><b class="${opts.delivery === 'pickup' ? 'delivery-free' : ''}">${opts.delivery === 'pickup' ? 'Бесплатно' : money(c.delivery)}</b></div>
      <div class="cs-row"><span>Залог</span><b>${c.deposit ? money(c.deposit) : '0 ₽'}</b></div>
      <div class="cs-divider"></div>
      <div class="cs-row"><span>За 1 смену</span><b>${money(c.perDay)}</b></div>
      <div class="cs-row"><span>Позиций</span><b>${Store.cartCount()}</b></div>
      <div class="cs-total"><span>Итого</span><b>${money(c.total)}</b></div>
      <div class="cs-note">${c.deposit ? 'Залог возвращается после проверки техники.' : 'Залог 0 ₽ — после онлайн-верификации.'} ${c.pct ? 'Скидка ' + c.pct + '% уже учтена.' : ''}</div>
      <div class="cs-actions">
        <button class="btn btn-primary" id="submitOrder">Подтвердить бронь</button>
        <button class="btn btn-outline" id="pdfBtn">Скачать смету в PDF</button>
        <button class="btn btn-outline" id="copyBtn">Скопировать списком</button>
      </div>`;

    $('#submitOrder').addEventListener('click', () => $('#bookForm').requestSubmit());
    $('#pdfBtn').addEventListener('click', openEstimate);
    $('#copyBtn').addEventListener('click', copyEstimate);
  }

  /* ------------------------------- Экспорт ------------------------------- */
  function estimateRows() {
    const rows = [];
    Store.getCart().kits.forEach((kit) => {
      kit.items.forEach((it) => {
        const p = productById(it.id);
        if (p) rows.push({ kit: kit.title, name: p.name, qty: it.qty, price: p.price, weight: p.weight });
      });
    });
    return rows;
  }

  function estimateText() {
    const c = calc();
    const d = Store.getDates();
    const rows = estimateRows();
    const lines = [
      'СМЕТА НА АРЕНДУ ТЕХНИКИ — РЕНТАЛ.ФОТО',
      'Период: ' + dateText(d.start) + ' — ' + dateText(d.end) + ' (' + c.days + ' смен)',
      '',
      ...rows.map((r) => '• ' + r.name + (r.qty > 1 ? ' × ' + r.qty : '') + ' — ' + num(r.price * r.qty) + ' ₽/сутки'),
      '',
      'Аренда за период: ' + num(c.gross) + ' ₽',
      'Скидка ' + c.pct + '%: −' + num(c.discount) + ' ₽',
      'Защита от повреждений: ' + (c.protection ? '+' + num(c.protection) + ' ₽' : 'нет'),
      'Доставка: ' + (opts.delivery === 'pickup' ? 'самовывоз, бесплатно' : ZONES[opts.zone].label + ', ' + num(c.delivery) + ' ₽'),
      'Залог: ' + (c.deposit ? num(c.deposit) + ' ₽' : '0 ₽ (онлайн-верификация)'),
      'ИТОГО: ' + num(c.total) + ' ₽'
    ];
    return lines.join('\n');
  }

  function copyEstimate() {
    copyText(estimateText())
      .then(() => toast('Смета скопирована — вставьте в мессенджер'))
      .catch(() => toast('Не удалось скопировать. Попробуйте ещё раз.'));
  }

  function estimateHtml() {
    const c = calc();
    const d = Store.getDates();
    const rows = estimateRows();
    return `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Смета аренды — РЕНТАЛ.ФОТО</title>
      <style>
        @page { size: A4; margin: 16mm; }
        * { box-sizing: border-box; }
        body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f1115; font-size: 11.5px; margin: 0; }
        .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f1115; padding-bottom: 12px; }
        .brand { font-size: 18px; font-weight: 800; letter-spacing: -.02em; }
        .brand span { color: #ff5500; }
        .brand small { display: block; font-size: 9px; letter-spacing: .14em; font-weight: 500; color: #6b7280; text-transform: uppercase; margin-top: 3px; }
        .doc-meta { text-align: right; font-size: 10px; color: #6b7280; line-height: 1.5; }
        .doc-meta b { color: #0f1115; font-family: 'Courier New', monospace; font-size: 11px; }
        h1 { font-size: 16px; margin: 20px 0 4px; }
        .period { font-size: 12px; font-family: 'Courier New', monospace; color: #333; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: .08em; color: #6b7280; border-bottom: 1px solid #0f1115; padding: 6px 4px; }
        td { padding: 7px 4px; border-bottom: 1px solid #e2e5ea; vertical-align: top; }
        td.num, th.num { text-align: right; font-family: 'Courier New', monospace; white-space: nowrap; }
        tr.kit td { background: #f5f6f8; font-size: 9px; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; padding: 5px 4px; }
        .totals { margin-top: 14px; margin-left: auto; width: 58%; }
        .totals div { display: flex; justify-content: space-between; padding: 4px 0; font-size: 11px; }
        .totals div b { font-family: 'Courier New', monospace; }
        .totals .big { border-top: 2px solid #0f1115; margin-top: 6px; padding-top: 8px; font-size: 14px; font-weight: 700; }
        .totals .big b { font-size: 16px; }
        .footer { margin-top: 22px; border-top: 1px solid #e2e5ea; padding-top: 10px; font-size: 9px; color: #6b7280; line-height: 1.6; }
        .note { margin-top: 10px; padding: 8px 10px; background: #fff4ee; border-left: 3px solid #ff5500; font-size: 10px; }
      </style></head><body>
      <div class="top">
        <div class="brand">РЕНТАЛ<span>.</span>ФОТО<small>Аренда фото-, видео- и кинооборудования</small></div>
        <div class="doc-meta">Смета № <b>РНТ-${String(Math.floor(Math.random() * 90000) + 10000)}</b><br>от ${dateText(new Date().toISOString())}<br>Москва, Нижняя Сыромятническая, 10, стр. 2<br>+7 495 120-44-15</div>
      </div>
      <h1>Смета аренды оборудования</h1>
      <div class="period">${dateText(d.start)} — ${dateText(d.end)} · ${c.days} смен</div>
      <table>
        <thead><tr><th>Позиция</th><th class="num">Кол-во</th><th class="num">₽ / сутки</th><th class="num">Сумма</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (r, i) =>
                (i === 0 || rows[i - 1].kit !== r.kit ? `<tr class="kit"><td colspan="4">${esc(r.kit)}</td></tr>` : '') +
                `<tr><td>${esc(r.name)}</td><td class="num">${r.qty}</td><td class="num">${num(r.price)}</td><td class="num">${num(r.price * r.qty)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div class="totals">
        <div><span>Аренда за ${c.days} смен</span><b>${num(c.gross)} ₽</b></div>
        <div><span>Скидка ${c.pct}%</span><b>−${num(c.discount)} ₽</b></div>
        <div><span>Защита от повреждений</span><b>${c.protection ? num(c.protection) + ' ₽' : '—'}</b></div>
        <div><span>Доставка</span><b>${opts.delivery === 'pickup' ? 'самовывоз' : num(c.delivery) + ' ₽'}</b></div>
        <div><span>Залог</span><b>${c.deposit ? num(c.deposit) + ' ₽' : '0 ₽'}</b></div>
        <div class="big"><span>Итого</span><b>${num(c.total)} ₽</b></div>
      </div>
      <div class="note">${c.deposit ? 'Залог возвращается на карту после проверки оборудования.' : 'Залог не требуется: клиент прошёл онлайн-верификацию.'} Прогрессивная скидка применена автоматически.</div>
      <div class="footer">Смета сформирована на сайте rental.foto и не является счётом. Итоговая стоимость подтверждается менеджером при бронировании. Выдача 24/7 по предзаказу.</div>
      </body></html>`;
  }

  function openEstimate() {
    const w = window.open('', '_blank');
    if (!w) {
      toast('Разрешите всплывающие окна, чтобы сохранить PDF');
      return;
    }
    w.document.open();
    w.document.write(estimateHtml());
    w.document.close();
    w.focus();
    setTimeout(() => {
      try {
        w.print();
      } catch (e) {
        /* печать отменена пользователем */
      }
    }, 400);
  }

  /* ----------------------------- Подтверждение ----------------------------- */
  function maskPhone(value) {
    let d = value.replace(/\D/g, '');
    if (!d) return '';
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    let out = '+7';
    if (d.length > 1) out += ' (' + d.slice(1, 4);
    if (d.length >= 4) out += ') ' + d.slice(4, 7);
    if (d.length >= 7) out += '-' + d.slice(7, 9);
    if (d.length >= 9) out += '-' + d.slice(9, 11);
    return out;
  }

  function markInvalid(input, on) {
    const field = input.closest('.field');
    if (field) field.classList.toggle('invalid', on);
  }

  function icsHref(order) {
    const d = Store.getDates();
    const fmt = (s) => new Date(s).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//RENTAL.FOTO//RU',
      'BEGIN:VEVENT',
      'UID:' + order.number + '@rental.foto',
      'DTSTAMP:' + fmt(new Date().toISOString()),
      'DTSTART:' + fmt(d.start),
      'DTEND:' + fmt(d.end),
      'SUMMARY:Аренда техники — РЕНТАЛ.ФОТО (' + order.number + ')',
      'DESCRIPTION:' + (order.deliveryText + '. Позиций: ' + order.count + '. Итого: ' + num(order.total) + ' ₽.') + '\\nТелефон шоурума: +7 495 120-44-15',
      'LOCATION:Москва, Нижняя Сыромятническая, 10, стр. 2',
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      'DESCRIPTION:Напоминание: сегодня получение техники',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
  }

  function showSuccess(order) {
    $('#checkoutMain').innerHTML = `
      <div class="success">
        <div class="success-top">
          <div class="success-icon">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 12l5 5L20 6"/></svg>
          </div>
          <h1>Бронь оформлена</h1>
          <p>Заявка ушла менеджеру. Подтверждение придёт в ${esc(order.messenger)} в течение 15 минут — звонок не нужен.</p>
          <div class="order-number">Заявка ${esc(order.number)}</div>
        </div>
        <div class="success-body">
          <h3>Резюме заказа</h3>
          <div class="success-list">
            <div><span>Срок аренды</span><b>${dateText(order.dates.start)} → ${dateText(order.dates.end)}</b></div>
            <div><span>Смен</span><b>${order.days}</b></div>
            <div><span>Позиций</span><b>${order.count}</b></div>
            <div><span>Получение</span><b>${esc(order.deliveryText)}</b></div>
            <div><span>Верификация</span><b>${order.verified ? 'Онлайн-анкета, без залога' : 'Залог при получении'}</b></div>
            <div><span>Залог</span><b>${order.deposit ? money(order.deposit) : '0 ₽'}</b></div>
            <div><span>Итого</span><b>${money(order.total)}</b></div>
          </div>
          <div class="success-actions">
            <a class="btn btn-primary" href="${icsHref(order)}" download="rental-${esc(order.number)}.ics" id="icsBtn">Добавить в календарь</a>
            <button class="btn btn-outline" id="pdfBtnSuccess">Скачать смету в PDF</button>
            <button class="btn btn-outline" id="copyBtnSuccess">Скопировать списком</button>
          </div>
          <div class="note-box">
            Что дальше: менеджер проверит доступность и пришлёт подтверждение в мессенджер. Забрать технику можно
            в шоуруме на Нижней Сыромятнической, 10, стр. 2 или дождаться курьера на площадке.
            <br><br>Напоминание поставлено за 2 часа до выдачи.
          </div>
          <div class="success-actions">
            <a class="btn btn-outline" href="catalog.html">Вернуться в каталог</a>
          </div>
        </div>
      </div>`;
    $('#pdfBtnSuccess').addEventListener('click', openEstimate);
    $('#copyBtnSuccess').addEventListener('click', copyEstimate);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* --------------------------------- Форма --------------------------------- */
  const phone = $('#phone');
  phone.addEventListener('input', () => {
    phone.value = maskPhone(phone.value);
    markInvalid(phone, false);
  });

  $$('#verificationCards input[name="verification"]').forEach((r) =>
    r.addEventListener('change', () => {
      $$('#verificationCards .radio-card').forEach((card) => card.classList.toggle('selected', card.contains(r) && r.checked));
      Store.setVerified(r.value === 'online');
      renderSummary();
    })
  );

  $('#bookForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fio = $('#fio');
    const messengerValue = $('#messengerValue');
    let ok = true;

    if (fio.value.trim().length < 2) {
      markInvalid(fio, true);
      ok = false;
    } else markInvalid(fio, false);

    if (phone.value.replace(/\D/g, '').length !== 11) {
      markInvalid(phone, true);
      ok = false;
    } else markInvalid(phone, false);

    if (!ok) {
      toast('Проверьте имя и телефон');
      return;
    }

    const c = calc();
    const d = Store.getDates();
    const messengerType = $('#messengerType').value;
    const order = {
      number: 'РНТ-' + String(Math.floor(Math.random() * 90000) + 10000),
      dates: d,
      days: c.days,
      count: Store.cartCount(),
      total: c.total,
      deposit: c.deposit,
      verified: Store.isVerified(),
      messenger: messengerType,
      deliveryText: opts.delivery === 'pickup' ? 'Самовывоз из шоурума' : 'Курьер: ' + ZONES[opts.zone].label
    };

    showSuccess(order);
    toast('Бронь ' + order.number + ' создана');
  });

  /* -------------------------------- Запуск -------------------------------- */
  function renderAll() {
    if (!renderCart()) return;
    renderDates();
    renderOptions();
    renderSummary();
    const d = Store.getDates();
    const days = Store.days();
    $('#csShifts').textContent = days + ' ' + (days === 1 ? 'смена' : days < 5 ? 'смены' : 'смен');
  }

  renderAll();

  document.addEventListener('dates:change', renderAll);
  document.addEventListener('cart:change', () => {
    if (!Store.cartCount()) {
      renderEmpty();
      return;
    }
    renderAll();
  });
})();
