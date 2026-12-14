/* Общее ядро: хранилище, шапка, подвал, корзина, сравнение, отрисовка карточек */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const num = (n) => new Intl.NumberFormat('ru-RU').format(Math.round(n));
  const money = (n) => num(n) + ' ₽';
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const weightText = (g) => (g >= 1000 ? (g / 1000).toFixed(g % 1000 === 0 ? 0 : 2).replace('.', ',') + ' кг' : g + ' г');

  const DAY = 86400000;

  /* ------------------------------ Хранилище ------------------------------ */
  const KEYS = {
    dates: 'rental.dates.v1',
    cart: 'rental.cart.v1',
    compare: 'rental.compare.v1',
    verified: 'rental.verified.v1'
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* хранилище недоступно — работаем в памяти */
    }
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }
  function toInput(d) {
    return (
      d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    );
  }
  function defaultDates() {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(10, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start: toInput(start), end: toInput(end) };
  }
  function validDates(d) {
    if (!d || !d.start || !d.end) return false;
    return new Date(d.end) > new Date(d.start);
  }

  const Store = {
    days() {
      const d = this.getDates();
      const ms = new Date(d.end) - new Date(d.start);
      return Math.max(1, Math.ceil(ms / DAY));
    },
    discountPercent(days) {
      const n = days || this.days();
      if (n >= 7) return 25;
      if (n >= 4) return 15;
      if (n >= 2) return 10;
      return 0;
    },
    getDates() {
      const d = read(KEYS.dates, null);
      if (validDates(d)) return d;
      const def = defaultDates();
      write(KEYS.dates, def);
      return def;
    },
    setDates(next) {
      if (!validDates(next)) return false;
      write(KEYS.dates, next);
      this.refreshChrome();
      document.dispatchEvent(new CustomEvent('dates:change', { detail: next }));
      return true;
    },

    getCart() {
      const c = read(KEYS.cart, null);
      if (!c || !Array.isArray(c.kits)) return { kits: [] };
      // убираем позиции, которых больше нет в базе
      c.kits.forEach((k) => (k.items = k.items.filter((i) => productById(i.id))));
      c.kits = c.kits.filter((k) => k.items.length);
      return c;
    },
    saveCart(cart) {
      write(KEYS.cart, cart);
      this.refreshChrome();
      document.dispatchEvent(new CustomEvent('cart:change'));
    },
    addKit(kit) {
      const cart = this.getCart();
      const exists = cart.kits.find(
        (k) => k.cameraId === (kit.cameraId || null) && k.items.length === 1 && kit.items.length === 1 && k.items[0].id === kit.items[0].id
      );
      if (exists) exists.items[0].qty += kit.items[0].qty || 1;
      else cart.kits.push(Object.assign({ id: 'kit-' + Date.now() + '-' + Math.floor(Math.random() * 999) }, kit));
      this.saveCart(cart);
    },
    addItem(id, qty = 1) {
      const p = productById(id);
      if (!p) return;
      this.addKit({ title: p.name, cameraId: p.category === 'cameras' ? id : null, items: [{ id, qty }] });
    },
    removeKit(kitId) {
      const cart = this.getCart();
      cart.kits = cart.kits.filter((k) => k.id !== kitId);
      this.saveCart(cart);
    },
    removeItem(kitId, productId) {
      const cart = this.getCart();
      cart.kits.forEach((k) => {
        if (k.id === kitId) {
          k.items = k.items.filter((i) => i.id !== productId);
          if (!k.items.length) k.items.push({ id: k.items[0] ? k.items[0].id : productId, qty: 0 });
        }
      });
      cart.kits = cart.kits.filter((k) => k.items.some((i) => i.qty > 0));
      this.saveCart(cart);
    },
    setQty(kitId, productId, qty) {
      const cart = this.getCart();
      cart.kits.forEach((k) => {
        if (k.id !== kitId) return;
        const it = k.items.find((i) => i.id === productId);
        if (it) it.qty = Math.max(1, Math.min(99, qty));
      });
      this.saveCart(cart);
    },
    cartCount() {
      return this.getCart().kits.reduce((s, k) => s + k.items.reduce((a, i) => a + i.qty, 0), 0);
    },
    cartPerDay() {
      return this.getCart().kits.reduce(
        (s, k) => s + k.items.reduce((a, i) => a + (productById(i.id)?.price || 0) * i.qty, 0),
        0
      );
    },
    cartTotals() {
      const days = this.days();
      const perDay = this.cartPerDay();
      const gross = perDay * days;
      const pct = this.discountPercent(days);
      const discount = Math.round((gross * pct) / 100);
      return { days, perDay, gross, pct, discount, total: gross - discount };
    },

    getCompare() {
      const list = read(KEYS.compare, []);
      return Array.isArray(list) ? list.filter((id) => productById(id)).slice(0, 3) : [];
    },
    toggleCompare(id) {
      let list = this.getCompare();
      if (list.includes(id)) list = list.filter((x) => x !== id);
      else {
        if (list.length >= 3) {
          toast('В сравнении уже 3 позиции. Уберите одну.');
          return false;
        }
        list.push(id);
      }
      write(KEYS.compare, list);
      this.refreshChrome();
      document.dispatchEvent(new CustomEvent('compare:change'));
      return list.includes(id);
    },
    clearCompare() {
      write(KEYS.compare, []);
      this.refreshChrome();
      document.dispatchEvent(new CustomEvent('compare:change'));
    },
    isVerified() {
      const v = read(KEYS.verified, null);
      return v === null ? true : !!v;
    },
    setVerified(v) {
      write(KEYS.verified, !!v);
    },

    refreshChrome() {
      const count = this.cartCount();
      const totals = this.cartTotals();
      $$('#cartCount').forEach((el) => (el.textContent = count));
      $$('#cartTotal').forEach((el) => (el.textContent = money(totals.total)));
      $$('#cmpCount').forEach((el) => (el.textContent = this.getCompare().length));
      $$('.cart-btn').forEach((el) => el.classList.toggle('has-items', count > 0));
    }
  };

  /* ------------------------------- Утилиты ------------------------------- */
  function productById(id) {
    return PRODUCTS.find((p) => p.id === id) || null;
  }

  function isBusy(p) {
    if (!p || p.stock === 0) return true;
    if (!p.bookedDates || !p.bookedDates.length) return false;
    const d = Store.getDates();
    const start = new Date(d.start);
    start.setHours(0, 0, 0, 0);
    const end = new Date(d.end);
    end.setHours(0, 0, 0, 0);
    for (let t = start.getTime(); t <= end.getTime(); t += DAY) {
      const day = toInput(new Date(t)).slice(0, 10);
      if (p.bookedDates.includes(day)) return true;
    }
    return false;
  }

  function statusChip(p) {
    if (p.stock === 0) return '<span class="chip chip-busy">Нет в наличии</span>';
    if (isBusy(p)) return '<span class="chip chip-busy">Занято на ваши даты</span>';
    if (p.stock === 1) return '<span class="chip chip-warn">Остался 1 комплект</span>';
    return '<span class="chip chip-free">Свободно сегодня</span>';
  }

  function dateText(d) {
    if (!d) return '';
    const dt = new Date(d);
    const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    return dt.getDate() + ' ' + months[dt.getMonth()] + ', ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes());
  }

  function toast(message) {
    let el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject();
      } catch (e) {
        reject(e);
      }
      document.body.removeChild(ta);
    });
  }

  /* --------------------------- Иллюстрации техники --------------------------- */
  const ART = {
    cameras: `
      <rect x="42" y="52" width="156" height="66" rx="10"/>
      <path d="M70 52v-10h34l8 10" />
      <circle cx="120" cy="85" r="30"/>
      <circle cx="120" cy="85" r="21" class="accent"/>
      <circle cx="120" cy="85" r="12"/>
      <rect x="162" y="44" width="22" height="8" rx="2"/>
      <circle cx="182" cy="100" r="6"/>
      <path d="M42 62v46" class="dim"/>
      <path d="M198 58v54" class="dim"/>`,
    lenses: `
      <rect x="88" y="30" width="64" height="112" rx="12"/>
      <path d="M88 50h64M88 68h64M88 112h64M88 128h64" class="dim"/>
      <ellipse cx="120" cy="30" rx="32" ry="9"/>
      <ellipse cx="120" cy="30" rx="18" ry="5" class="accent"/>
      <rect x="100" y="120" width="40" height="10" rx="3"/>
      <path d="M152 72h12v40h-12" class="dim"/>`,
    support: `
      <rect x="96" y="26" width="48" height="16" rx="4"/>
      <path d="M120 42v40"/>
      <circle cx="120" cy="58" r="7" class="accent"/>
      <path d="M120 82L74 138M120 82l46 56M120 82v56"/>
      <path d="M96 118h48" class="dim"/>
      <path d="M84 100c10-10 62-10 72 0" class="dim"/>`,
    light: `
      <rect x="56" y="34" width="112" height="70" rx="6"/>
      <path d="M56 48h112M56 90h112" class="dim"/>
      <circle cx="120" cy="69" r="14" class="accent"/>
      <path d="M120 104v18M92 138l28-16 28 16"/>
      <path d="M74 118h92" class="dim"/>`,
    sound: `
      <rect x="48" y="58" width="58" height="46" rx="8"/>
      <circle cx="77" cy="81" r="13"/>
      <circle cx="77" cy="81" r="6" class="accent"/>
      <path d="M118 48v66M136 44v74M154 56v52M172 64v36M190 72v20" class="dim"/>
      <path d="M48 92h58" class="dim"/>`,
    power: `
      <rect x="54" y="44" width="62" height="76" rx="8"/>
      <rect x="74" y="34" width="22" height="10" rx="3"/>
      <path d="M85 60l-12 26h14l-6 22 22-30H89l8-18z" class="accent"/>
      <rect x="136" y="42" width="66" height="48" rx="6"/>
      <rect x="142" y="48" width="54" height="36" rx="3" class="dim"/>
      <path d="M156 112h26l6 16h-38z" class="dim"/>`
  };

  function gearArt(category, variant) {
    const body = ART[category] || ART.cameras;
    const v = variant || 'a';
    const transform =
      v === 'b'
        ? 'transform="translate(240,0) scale(-1,1)"'
        : v === 'c'
        ? 'transform="translate(-24,-10) scale(1.22)"'
        : '';
    return `<svg class="gear-art" viewBox="0 0 240 160" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><g ${transform}>${body}</g></svg>`;
  }

  /* -------------------------------- Карточка -------------------------------- */
  function productCard(p) {
    const cmp = Store.getCompare();
    const inCart = Store.getCart().kits.some((k) => k.items.some((i) => i.id === p.id));
    const busy = isBusy(p);
    return `
      <article class="pcard" data-id="${p.id}">
        <a class="pcard-link" href="product.html?id=${p.id}" aria-label="${esc(p.name)}"></a>
        <div class="pcard-media">
          ${gearArt(p.category)}
          <div class="pcard-top">
            ${statusChip(p)}
            <button class="cmp-toggle ${cmp.includes(p.id) ? 'active' : ''}" data-compare="${p.id}" aria-pressed="${cmp.includes(p.id)}" title="Добавить к сравнению">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 4v16M16 4v16M4 8h4M16 8h4M4 16h4M16 16h4"/></svg>
            </button>
          </div>
        </div>
        <div class="pcard-body">
          <div class="pcard-brand mono">${esc(p.brand)} · ${esc(MOUNTS[p.mount])}</div>
          <h3>${esc(p.name)}</h3>
          <div class="tags">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <div class="pcard-foot">
            <div class="price"><b>${num(p.price)} ₽</b><span class="mono">/ сутки</span></div>
            <div class="pcard-actions">
              <a class="btn btn-ghost btn-sm" href="product.html?id=${p.id}">Собрать комплект</a>
              <button class="btn btn-add btn-sm ${inCart ? 'in-cart' : ''}" data-add="${p.id}" ${busy ? 'disabled' : ''}>${inCart ? 'В корзине' : 'В корзину'}</button>
            </div>
          </div>
        </div>
      </article>`;
  }

  /* ---------------------------- Шапка и подвал ---------------------------- */
  function headerHTML(page) {
    const nav = [
      ['catalog', 'Каталог', 'catalog.html'],
      ['sets', 'Готовые сеты', 'index.html#sets'],
      ['terms', 'Условия и залог', 'index.html#terms'],
      ['contacts', 'Контакты', 'index.html#contacts']
    ];
    return `
    <header class="site-header">
      <div class="container header-main">
        <a class="logo" href="index.html">
          <span class="logo-mark">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h4l2-2h6l2 2h4v12H3z"/><circle cx="12" cy="13" r="4"/></svg>
          </span>
          <span class="logo-text">РЕНТАЛ<span>.</span>ФОТО</span>
        </a>
        <nav class="main-nav" id="mainNav">
          ${nav.map(([id, label, href]) => `<a href="${href}" class="${page === id ? 'active' : ''}">${label}</a>`).join('')}
        </nav>
        <div class="header-actions">
          <a class="hbtn cmp-btn" href="catalog.html?compare=1" aria-label="Сравнение">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 4v16M16 4v16M4 8h4M16 8h4M4 16h4M16 16h4"/></svg>
            <span class="hbtn-label">Сравнение</span>
            <span class="count" id="cmpCount">0</span>
          </a>
          <a class="hbtn cart-btn" href="checkout.html" aria-label="Корзина и смета">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16l-1.5 12h-13z"/><path d="M9 6a3 3 0 016 0"/></svg>
            <span class="hbtn-label">Смета</span>
            <span class="cart-sum mono" id="cartTotal">0 ₽</span>
            <span class="count" id="cartCount">0</span>
          </a>
          <button class="burger" id="burger" aria-label="Открыть меню" aria-expanded="false"><span></span></button>
        </div>
      </div>
      <div class="datebar">
        <div class="container datebar-inner">
          <div class="date-field">
            <label for="dateStart">Получение</label>
            <input type="datetime-local" id="dateStart">
          </div>
          <span class="date-sep" aria-hidden="true">→</span>
          <div class="date-field">
            <label for="dateEnd">Возврат</label>
            <input type="datetime-local" id="dateEnd">
          </div>
          <button class="btn btn-primary btn-sm" id="dateApply">Подобрать технику</button>
          <div class="date-hint mono" id="dateHint"></div>
        </div>
      </div>
    </header>`;
  }

  function footerHTML() {
    return `
    <footer class="site-footer" id="contacts">
      <div class="container footer-grid">
        <div class="footer-col footer-brand">
          <a class="logo logo-light" href="index.html">
            <span class="logo-mark"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h4l2-2h6l2 2h4v12H3z"/><circle cx="12" cy="13" r="4"/></svg></span>
            <span class="logo-text">РЕНТАЛ<span>.</span>ФОТО</span>
          </a>
          <p class="footer-note">Фото-, видео- и кинооборудование в аренду. Выдача в шоуруме и доставка на площадку курьером.</p>
          <div class="footer-contacts">
            <a href="tel:+74951204415" class="footer-phone mono">+7 495 120-44-15</a>
            <div class="messengers">
              <a href="https://t.me/" target="_blank" rel="noopener">Telegram</a>
              <a href="https://wa.me/74951204415" target="_blank" rel="noopener">WhatsApp</a>
              <a href="mailto:hello@rental.foto">hello@rental.foto</a>
            </div>
          </div>
        </div>
        <div class="footer-col">
          <h4>Каталог</h4>
          <a href="catalog.html?category=cameras">Камеры</a>
          <a href="catalog.html?category=lenses">Объективы</a>
          <a href="catalog.html?category=support">Штативы и стабилизация</a>
          <a href="catalog.html?category=light">Свет</a>
          <a href="catalog.html?category=sound">Звук</a>
          <a href="catalog.html?category=power">Питание и мониторы</a>
        </div>
        <div class="footer-col">
          <h4>Аренда</h4>
          <a href="index.html#terms">Условия и залог</a>
          <a href="index.html#terms">Онлайн-верификация</a>
          <a href="index.html#steps">Как проходит аренда</a>
          <a href="checkout.html">Смета и бронирование</a>
          <a href="index.html#sets">Готовые сеты</a>
        </div>
        <div class="footer-col">
          <h4>Шоурум и выдача</h4>
          <p class="footer-note">Москва, Нижняя Сыромятническая, 10, стр. 2<br>Шоурум 214, вход со двора</p>
          <p class="footer-note"><span class="mono">Пн–Сб 10:00–21:00</span><br>Выдача 24/7 по предзаказу</p>
          <p class="footer-note">Доставка по Москве и области на съёмочную площадку.</p>
        </div>
      </div>
      <div class="container footer-bottom">
        <span>© 2026 РЕНТАЛ.ФОТО. Демонстрационный проект без бэкенда.</span>
        <span class="mono">Цены указаны за 1 сутки аренды</span>
      </div>
    </footer>`;
  }

  function mountChrome(page) {
    document.body.insertAdjacentHTML('afterbegin', headerHTML(page));
    document.body.insertAdjacentHTML('beforeend', footerHTML());

    const start = $('#dateStart');
    const end = $('#dateEnd');
    const hint = $('#dateHint');
    const dates = Store.getDates();
    start.value = dates.start;
    end.value = dates.end;

    const updateHint = () => {
      const d = Store.days();
      hint.textContent = d + ' ' + (d === 1 ? 'смена' : d < 5 ? 'смены' : 'смен') + ' · скидка ' + Store.discountPercent(d) + '%';
    };
    updateHint();

    const apply = () => {
      const ok = Store.setDates({ start: start.value, end: end.value });
      if (!ok) {
        toast('Дата возврата должна быть позже получения');
        return false;
      }
      updateHint();
      return true;
    };

    start.addEventListener('change', apply);
    end.addEventListener('change', apply);
    $('#dateApply').addEventListener('click', () => {
      if (!apply()) return;
      const pageName = location.pathname.split('/').pop() || 'index.html';
      if (pageName === 'index.html' || pageName === '') location.href = 'catalog.html';
      else toast('Даты обновлены. Цены пересчитаны.');
    });

    const burger = $('#burger');
    burger.addEventListener('click', () => {
      const nav = $('#mainNav');
      const open = nav.classList.toggle('open');
      burger.classList.toggle('active', open);
      burger.setAttribute('aria-expanded', String(open));
    });

    Store.refreshChrome();

    document.addEventListener('click', (e) => {
      const add = e.target.closest('[data-add]');
      if (add) {
        e.preventDefault();
        const p = productById(add.dataset.add);
        if (!p) return;
        if (isBusy(p)) {
          toast('Эта позиция занята на выбранные даты');
          return;
        }
        Store.addItem(p.id, 1);
        add.classList.add('in-cart');
        add.textContent = 'В корзине';
        toast(p.name + ' добавлен в смету');
      }
      const cmp = e.target.closest('[data-compare]');
      if (cmp) {
        e.preventDefault();
        const p = productById(cmp.dataset.compare);
        const on = Store.toggleCompare(p.id);
        cmp.classList.toggle('active', on);
        cmp.setAttribute('aria-pressed', String(on));
        toast(on ? p.name + ' — в сравнении' : p.name + ' убран из сравнения');
      }
    });
  }

  window.App = {
    $,
    $$,
    num,
    money,
    esc,
    weightText,
    Store,
    productById,
    isBusy,
    statusChip,
    dateText,
    toast,
    copyText,
    gearArt,
    productCard,
    mountChrome,
    MOUNTS,
    CATEGORIES
  };
})();
