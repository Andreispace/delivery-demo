/* Макет «Ақ күріш»: приложение клиента и экран оператора в одной странице.
   Всё хранится в браузере (localStorage), сервера нет. Оплата и SMS — имитация. */
(() => {
  'use strict';

  const KEY = 'akkurish-mock-v1';
  const SEED = window.MENU;
  const FEE = 500;
  const FREE_FROM = 7000;
  const PICKUP = 'Желтоксан, 12';
  const COURIERS = ['Ерлан', 'Данияр', 'Айбек'];
  const PROMOS = { 'РИС10': 10 };
  const OUT_ZONE = ['белкөл', 'белкол', 'тасбөгет', 'тасбогет'];
  const TABS = ['menu', 'orders', 'promos', 'profile'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₸';
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  /* Меню живёт в состоянии: его меняет раздел «Меню» на экране ресторана. */
  const dish = (id) => state.menu.dishes.find((d) => d.id === id);
  const addon = (id) => state.menu.addons.find((a) => a.id === id);
  const shown = () => state.menu.dishes.filter((d) => !d.hidden);
  const cats = () => state.menu.categories.filter((c) => shown().some((d) => d.cat === c.id));
  const promoSet = () => { const d = dish('syrdarya'); return d && !d.hidden && d.old ? d : null; };
  const dishAddons = (d) => (d.addons || []).map(addon).filter(Boolean);
  const NOPH = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#26282B"/><g fill="none" stroke="#6A6D72" stroke-width="2.5" stroke-linecap="round"><circle cx="48" cy="48" r="20"/><circle cx="48" cy="48" r="11"/></g></svg>');
  const pic = (d, thumb) => (!d ? NOPH : d.img ? d.img : d.seed ? `img/${d.id}${thumb ? '-t' : ''}.jpg` : NOPH);
  function seedMenu() {
    const m = JSON.parse(JSON.stringify(SEED));
    m.dishes.forEach((d) => { d.seed = true; d.out = !!d.out; d.hidden = false; d.addons = m.addons.map((a) => a.id); });
    return m;
  }

  const svg = (d, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${d}</svg>`;
  const I = {
    menu: svg('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    orders: svg('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    promos: svg('<path d="M3 12V4h8l10 10-8 8z"/><circle cx="8" cy="8" r="1.5"/>'),
    profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    bag: svg('<path d="M6 8h12l-1 12H7z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    right: svg('<path d="M9 5l7 7-7 7"/>'),
    down: svg('<path d="M6 9l6 6 6-6"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    up: svg('<path d="M6 15l6-6 6 6"/>'),
    trash: svg('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
    photo: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4 17l5-4 4 3 3-2 4 3"/>'),
    pin: svg('<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
    alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>'),
    msg: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>')
  };

  /* ---------- Состояние ---------- */
  function mkItems(list) {
    return list.map(([id, qty, adds = []]) => {
      const d = SEED.dishes.find((x) => x.id === id);
      const ad = (a) => SEED.addons.find((x) => x.id === a);
      const unit = d.price + adds.reduce((s, a) => s + ad(a).price, 0);
      return { id, name: d.name, addons: adds.map((a) => ad(a).name), raw: adds, qty, sum: unit * qty };
    });
  }

  function seedOrders(now) {
    const mk = (num, status, minsAgo, o) => {
      const items = mkItems(o.items);
      const subtotal = items.reduce((s, it) => s + it.sum, 0);
      const fee = o.mode === 'pickup' || subtotal >= FREE_FROM ? 0 : FEE;
      const t = { new: now - minsAgo * 60000 };
      if (status !== 'new') t.cooking = t.new + 60000;
      if (['ready', 'onway', 'done'].includes(status)) t.ready = t.new + 14 * 60000;
      if (['onway', 'done'].includes(status)) t.onway = t.new + 16 * 60000;
      if (status === 'done') t.done = t.new + 38 * 60000;
      return Object.assign({
        id: 'seed' + num, num, mine: false, status, t, items, cutlery: 2, subtotal, discount: 0, promo: null, fee,
        total: subtotal + fee, when: 'asap', change: 'none', courier: null,
        addr: { street: '', apt: '', entrance: '', floor: '', comment: '' }
      }, o, { items });
    };
    return [
      mk(1048, 'cooking', 6, { items: [['phila', 2], ['calif', 1, ['soy']]], mode: 'delivery', name: 'Айгерим', phone: '+7 (700) 000-10-48', pay: 'kaspi', paid: true, addr: { street: 'Коркыт Ата, 105', apt: '12', entrance: '2', floor: '4', comment: '' } }),
      mk(1047, 'onway', 27, { items: [['jibek', 1], ['nigiri-salmon', 2]], mode: 'delivery', name: 'Нурлан', phone: '+7 (700) 000-10-47', pay: 'cash', paid: false, change: '10000', courier: 'Данияр', addr: { street: 'Желтоксан, 40', apt: '', entrance: '', floor: '', comment: 'Частный дом, синие ворота' } }),
      mk(1046, 'done', 74, { items: [['bowl', 2]], mode: 'pickup', name: 'Мадина', phone: '+7 (700) 000-10-46', pay: 'card', paid: true })
    ];
  }

  function fresh() {
    return {
      v: 1, user: null, cart: [], cutlery: 2, promo: null, addrSaved: false, lang: 'ru',
      co: { mode: 'delivery', street: '', apt: '', entrance: '', floor: '', comment: '', name: '', when: 'asap', pay: 'kaspi', change: 'none' },
      notif: { status: true, promo: true }, seq: 1049, orders: seedOrders(Date.now()), menu: seedMenu()
    };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1 && Array.isArray(s.orders)) { if (!s.menu) s.menu = seedMenu(); return s; }
    } catch (e) { /* хранилище недоступно или повреждено — начинаем заново */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; /* без сохранения макет всё равно работает */ }
  }

  let state = load();
  const freshUi = () => ({
    route: { name: 'menu' }, stack: [], cat: 'all', q: '',
    draft: null, promoErr: '', coErr: {}, langNote: false,
    login: { step: 'phone', phone: '', code: '', error: '', next: 'profile', resendAt: 0 },
    payTimer: 0, smsTimer: 0, toastTimer: 0, map: null,
    op: { sel: null, pane: 'list', confirm: false, courier: null, arrived: null, tab: 'orders',
      adm: { sec: 'dishes', sel: null, draft: null, base: '', err: {}, confirm: null, next: null, q: '', saved: 0, note: '', lastDish: null } }
  });
  let ui = freshUi();

  /* ---------- Расчёты ---------- */
  const unit = (it) => dish(it.id).price + it.addons.reduce((s, a) => s + (addon(a) ? addon(a).price : 0), 0);
  const qtyOf = (id) => state.cart.reduce((s, it) => s + (it.id === id ? it.qty : 0), 0);
  function totals() {
    const sub = state.cart.reduce((s, it) => s + unit(it) * it.qty, 0);
    const count = state.cart.reduce((s, it) => s + it.qty, 0);
    const pct = state.promo ? PROMOS[state.promo] : 0;
    const discount = Math.round(sub * pct / 100);
    const goods = sub - discount;
    const fee = !count || state.co.mode === 'pickup' ? 0 : goods >= FREE_FROM ? 0 : FEE;
    return { sub, count, discount, goods, fee, total: goods + fee };
  }
  const isOut = (street) => OUT_ZONE.some((w) => street.toLowerCase().includes(w));
  const myOrders = () => state.orders.filter((o) => o.mine);
  const isLive = (o) => !['done', 'cancelled'].includes(o.status);
  const people = (n) => 'На ' + n + ' ' + (n === 1 ? 'человека' : 'человек');

  function addToCart(id, adds = [], qty = 1) {
    const d = dish(id);
    if (!d || d.out || d.hidden) return false;
    const a = adds.filter((x) => d.addons.includes(x) && addon(x)).sort();
    const key = id + '|' + a.join(',');
    const it = state.cart.find((x) => x.key === key);
    if (it) it.qty += qty; else state.cart.push({ key, id, addons: a, qty });
    save();
    return true;
  }
  function changeQty(key, delta) {
    const it = state.cart.find((x) => x.key === key);
    if (!it) return;
    it.qty += delta;
    if (it.qty <= 0) state.cart = state.cart.filter((x) => x !== it);
    save();
  }
  function decDish(id) {
    const it = [...state.cart].reverse().find((x) => x.id === id);
    if (it) changeQty(it.key, -1);
  }

  /* ---------- Навигация и отрисовка ---------- */
  function sig(el) {
    const d = el.dataset;
    return [d.act, d.oact, d.id, d.to, d.key, d.in, d.co, d.v, d.adm, d.i, d.f].join('|');
  }
  function refocus(root, s) {
    if (!s) return;
    const el = [...root.querySelectorAll('[data-act],[data-oact],[data-in],[data-co],[data-adm]')].find((x) => sig(x) === s);
    if (el) { el.focus({ preventScroll: true }); caretEnd(el); }
  }
  function caretEnd(el) {
    if (el.tagName !== 'INPUT' || !/^(text|tel|search)$/.test(el.type)) return;
    const n = el.value.length;
    el.setSelectionRange(n, n);
  }

  function renderApp(keep) {
    const view = $('#view');
    const act = document.activeElement;
    const s = keep && act && view.contains(act) && act.dataset ? sig(act) : null;
    const old = $('.scroll', view);
    const top = old ? old.scrollTop : 0;
    const r = ui.route;
    const isTab = TABS.includes(r.name);
    view.innerHTML = `<div class="screen ${isTab ? 'tab' : ''} ${keep ? '' : 'enter'}" tabindex="-1" data-s="${r.name}">${SCREENS[r.name](r)}</div>${isTab ? dock() : ''}`;
    if (keep) {
      const n = $('.scroll', view);
      if (n) n.scrollTop = top;
      refocus(view, s);
    } else {
      const n = $('.scroll', view);
      if (n && r.scroll) n.scrollTop = r.scroll;
      const auto = $('[data-autofocus]', view);
      if (auto) { auto.focus(); caretEnd(auto); } else $('.screen', view).focus({ preventScroll: true });
    }
    if (r.name === 'map') mapApply();
  }
  function go(name, params = {}, replace = false) {
    const sc = $('#view .scroll');
    ui.route.scroll = sc ? sc.scrollTop : 0;
    if (!replace) ui.stack.push(ui.route);
    ui.route = Object.assign({ name }, params);
    renderApp();
  }
  function back() {
    clearTimeout(ui.payTimer);
    ui.route = ui.stack.pop() || { name: 'menu' };
    renderApp();
  }
  function tab(name) {
    ui.stack = [];
    ui.route = { name };
    renderApp();
  }
  function bump() {
    const b = $('.bag');
    if (!b) return;
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
  }
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
  }

  const stepper = (dec, inc, attr, val, n, name) =>
    `<span class="step"><button type="button" data-act="${dec}" data-${attr}="${esc(val)}" aria-label="Убрать одну: ${esc(name)}">${I.minus}</button><b>${n}</b><button type="button" data-act="${inc}" data-${attr}="${esc(val)}" aria-label="Добавить ещё: ${esc(name)}">${I.plus}</button></span>`;
  const addBtn = (d) => `<button type="button" class="add" data-act="add" data-id="${d.id}" aria-label="Добавить: ${esc(d.name)}">${I.plus}</button>`;
  const errLine = (text) => (text ? `<p class="err" role="alert">${I.alert}<span>${text}</span></p>` : '');
  const topBar = (title) => `<header class="top"><button type="button" class="ib" data-act="back" aria-label="Назад">${I.back}</button><h1>${title}</h1></header>`;

  function dock() {
    const t = totals();
    const r = ui.route.name;
    const b = (to, label, icon) => `<button type="button" data-act="tab" data-to="${to}" ${r === to ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></button>`;
    return `<div class="dockwrap">
      <nav class="dock" aria-label="Разделы">${b('menu', 'Меню', I.menu)}${b('orders', 'Заказы', I.orders)}${b('promos', 'Акции', I.promos)}${b('profile', 'Профиль', I.profile)}</nav>
      <button type="button" class="bag ${t.count ? '' : 'is-empty'}" data-act="go" data-to="cart" aria-label="${t.count ? 'Корзина: ' + money(t.goods) : 'Корзина пуста'}">${I.bag}${t.count ? `<span>${money(t.goods)}</span>` : ''}</button>
    </div>`;
  }

  /* ---------- Статусы заказа ---------- */
  const IDX = { new: 0, cooking: 1, ready: 2, onway: 3, done: 4 };
  function statusTitle(o) {
    const pick = o.mode === 'pickup';
    switch (o.status) {
      case 'new': return 'Заказ отправлен в ресторан';
      case 'cooking': return 'Готовим ваш заказ';
      case 'ready': return pick ? 'Заказ готов, можно забирать' : 'Заказ готов, передаём курьеру';
      case 'onway': return `Курьер ${o.courier || ''} в пути`;
      case 'done': return pick ? 'Заказ выдан' : 'Заказ доставлен';
      default: return 'Ресторан отменил заказ';
    }
  }
  function etaText(o) {
    const pick = o.mode === 'pickup';
    const at = o.when === 'asap' ? hhmm(o.t.new + (pick ? 20 : 40) * 60000) : o.when;
    return (pick ? 'Будет готов к ' : 'Привезём к ') + at;
  }
  function statusSub(o) {
    if (o.status === 'new') return 'Ресторан подтвердит его в течение пары минут.';
    if (o.status === 'done') return 'Приятного аппетита!';
    if (o.status === 'cancelled') return o.paid ? 'Деньги вернутся тем же способом, каким вы платили. Обычно в течение дня.' : 'Оплата не списывалась. Если это ошибка, позвоните в ресторан.';
    if (o.status === 'ready' && o.mode === 'pickup') return 'Ждём вас: ' + PICKUP;
    return etaText(o);
  }
  function payText(o) {
    const at = o.mode === 'pickup' ? 'при получении' : 'курьеру';
    if (o.pay === 'kaspi') return 'Оплачен через Kaspi';
    if (o.pay === 'card') return 'Оплачен картой';
    if (o.pay === 'qr') return 'Kaspi QR ' + at;
    return 'Наличными ' + at + (o.change !== 'none' ? ', сдача с ' + money(+o.change) : ', без сдачи');
  }
  function setStatus(o, st) {
    o.status = st;
    o.t[st] = Date.now();
    save();
    if (o.mine && state.notif.status) {
      const pick = o.mode === 'pickup';
      const text = { cooking: 'Ресторан принял заказ', ready: pick ? 'Заказ готов, можно забирать' : '', onway: 'Курьер выехал', done: pick ? 'Заказ выдан' : 'Заказ доставлен', cancelled: 'Ресторан отменил заказ' }[st];
      if (text) toast(text);
    }
    const a = document.activeElement;
    const typing = a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (!typing) renderApp(true);
    renderOp();
  }

  /* ---------- Экраны клиента ---------- */
  function untilSunday() {
    const d = new Date();
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return `До воскресенья, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }

  function row(d) {
    const q = qtyOf(d.id);
    const ctl = d.out ? '' : q ? stepper('dec', 'add', 'id', d.id, q, d.name) : addBtn(d);
    const price = d.out
      ? '<span class="outnote">Закончилось на сегодня</span>'
      : `<span class="price">${money(d.price)}${d.old ? `<s>${money(d.old)}</s>` : ''}</span>`;
    return `<article class="row ${d.out ? 'out' : ''}">
      <button type="button" class="row-main" data-act="dish" data-id="${d.id}">
        <img class="row-ph" src="${pic(d, true)}" alt="" width="92" height="92" loading="lazy">
        <span class="row-txt"><b>${esc(d.name)}</b><small>${esc(d.meta)}</small>${price}</span>
      </button>${ctl}
    </article>`;
  }

  function menuBody() {
    const q = ui.q.trim().toLowerCase();
    if (q) {
      const found = shown().filter((d) => (d.name + ' ' + d.desc).toLowerCase().includes(q));
      return found.length
        ? `<h2>Нашлось: ${found.length}</h2>${found.map(row).join('')}`
        : `<div class="empty">${I.search}<h2>Ничего не нашли</h2><p>По запросу «${esc(ui.q.trim())}» блюд нет. Попробуйте короче: «лосось» или «сет».</p></div>`;
    }
    if (ui.cat !== 'all') {
      const c = cats().find((x) => x.id === ui.cat);
      if (c) return `<h2>${esc(c.name)}</h2>${shown().filter((d) => d.cat === c.id).map(row).join('')}`;
      ui.cat = 'all';
    }
    let h = state.intro ? '' : `<p class="intro"><span>Это макет: название, меню, цены и акции — примеры.</span><button type="button" class="link" data-act="intro-ok">Понятно</button></p>`;
    const live = myOrders().find(isLive);
    const last = myOrders().find((o) => o.status === 'done');
    if (live) {
      h += `<button type="button" class="strip" data-act="status" data-id="${live.id}"><i class="dot"></i><span><b>${statusTitle(live)}</b><small>Заказ № ${live.num} · открыть</small></span>${I.right}</button>`;
    } else if (last) {
      h += `<section class="again"><small>В прошлый раз вы брали</small><div class="again-row"><div class="thumbs">${last.items.slice(0, 3).map((it) => `<img src="${pic(dish(it.id), true)}" alt="" width="44" height="44">`).join('')}</div>
        <button type="button" class="btn btn-primary btn-s" data-act="repeat" data-id="${last.id}">Повторить · ${money(last.subtotal)}</button></div></section>`;
    }
    const d = dish(state.menu.hero);
    if (d && !d.hidden) {
      const hq = qtyOf(d.id);
      const ctl = d.out ? '<span class="hero-out">Закончилось на сегодня</span>' : hq ? stepper('dec', 'add', 'id', d.id, hq, d.name) : addBtn(d);
      h += `<h2>Сегодня советуем</h2>
      <article class="hero">
        <span class="ghost" aria-hidden="true">${esc(d.name.split(' ')[0])}</span>
        <h3>${esc(d.name)}</h3><p class="meta">${esc(d.meta)}</p>
        <span class="cost">${money(d.price)}</span>
        ${d.img || d.seed ? `<img src="${pic(d)}" alt="" width="262" height="262">` : ''}
        <button type="button" class="hero-open" data-act="dish" data-id="${d.id}" aria-label="Открыть: ${esc(d.name)}"></button>
        ${ctl}
      </article>`;
    }
    const promo = promoSet();
    if (promo) {
      h += `<button type="button" class="promo-card" data-act="dish" data-id="syrdarya">
        <h3>−15% на сет «Сырдария»</h3><p>${untilSunday()}</p>
        <img src="${pic(promo, true)}" alt="" width="164" height="116">
      </button>`;
    }
    const list = shown();
    if (!list.length) h += `<div class="empty">${I.search}<h2>Меню пока пустое</h2><p>Ресторан ещё не добавил блюда. Загляните чуть позже.</p></div>`;
    cats().forEach((c) => { h += `<h2>${esc(c.name)}</h2>${list.filter((x) => x.cat === c.id).map(row).join('')}`; });
    return h;
  }

  const SCREENS = {
    menu() {
      const c = state.co;
      const hasAddr = state.addrSaved && c.street;
      const pick = c.mode === 'pickup';
      const chip = (id, name) => `<button type="button" class="chip" data-act="cat" data-id="${id}" aria-pressed="${ui.cat === id && !ui.q}">${name}</button>`;
      return `<div class="scroll">
        <header class="home-top">
          <button type="button" class="where" data-act="go" data-to="address">
            <span class="lbl">${pick ? 'Заберу сам' : hasAddr ? 'Доставим на' : 'Куда привезти?'}</span>
            <b><span>${pick ? PICKUP : hasAddr ? esc(c.street) : 'Указать адрес'}</span>${I.down}</b>
          </button>
          <span class="eta">${pick ? '20 мин' : '35 мин'}</span>
        </header>
        <label class="search">${I.search}<input type="search" data-in="q" placeholder="Найти ролл или сет" value="${esc(ui.q)}" aria-label="Поиск по меню" autocomplete="off" enterkeyhint="search"></label>
        <nav class="chips" aria-label="Категории">${chip('all', 'Всё')}${cats().map((x) => chip(x.id, esc(x.name))).join('')}</nav>
        <div id="menu-body">${menuBody()}</div>
      </div>`;
    },

    dish(r) {
      const d = dish(r.id);
      const dr = ui.draft;
      const ads = dishAddons(d);
      const opts = d.out || !ads.length ? '' : `<h2>Добавить к блюду</h2>${ads.map((a) => `<label class="opt"><input type="checkbox" data-in="addon" data-v="${a.id}" ${dr.addons.includes(a.id) ? 'checked' : ''}><span>${esc(a.name)}</span><em>${a.price ? '+' + money(a.price) : 'бесплатно'}</em></label>`).join('')}`;
      return `<div class="scroll">
        <div class="dish-ph"><img src="${pic(d)}" alt=""><button type="button" class="ib" data-act="back" aria-label="Назад в меню">${I.back}</button></div>
        <h1>${esc(d.name)}</h1><p class="dish-meta">${esc(d.meta)}</p>${d.old ? `<p class="dish-old"><b>${money(d.price)}</b><s>${money(d.old)}</s><span>−15% ${untilSunday().toLowerCase()}</span></p>` : ''}<p class="dish-desc">${esc(d.desc)}</p>${opts}
      </div><div class="bar" id="dish-bar">${dishBar()}</div>`;
    },

    cart() {
      const t = totals();
      if (!t.count) {
        return `<div class="scroll">${topBar('Корзина')}<div class="empty">${I.bag}<h2>В корзине пусто</h2><p>Добавьте блюда из меню — они появятся здесь.</p><button type="button" class="btn btn-primary" data-act="tab" data-to="menu">Перейти в меню</button></div></div>`;
      }
      const lines = state.cart.map((it) => {
        const d = dish(it.id);
        return `<div class="line"><img src="${pic(d, true)}" alt="" width="64" height="64"><span class="line-txt"><b>${esc(d.name)}</b>${it.addons.length ? `<small>${it.addons.map((a) => esc(addon(a).name)).join(', ')}</small>` : ''}<span class="price">${money(unit(it) * it.qty)}</span></span>${stepper('cdec', 'cinc', 'key', it.key, it.qty, d.name)}</div>`;
      }).join('');
      const promo = state.promo
        ? `<div class="promo-on"><span>${state.promo} · −${PROMOS[state.promo]}%</span><button type="button" class="ib" data-act="promo-off" aria-label="Убрать промокод">${I.close}</button></div>`
        : `<div class="promo-in"><input type="text" id="promo" placeholder="Промокод" aria-label="Промокод" autocomplete="off" autocapitalize="characters" data-enter="promo-apply"><button type="button" class="btn btn-quiet btn-s" data-act="promo-apply">Применить</button></div>${errLine(ui.promoErr)}`;
      const pick = state.co.mode === 'pickup';
      const feeRow = pick ? '<div><span>Самовывоз</span><span>0&nbsp;₸</span></div>' : `<div><span>Доставка</span><span>${t.fee ? money(t.fee) : 'бесплатно'}</span></div>`;
      const hint = !pick && t.fee ? `<p class="hint">Ещё ${money(FREE_FROM - t.goods)} в заказе — и доставка бесплатная.</p>` : '';
      return `<div class="scroll">${topBar('Корзина')}${lines}
        <div class="util"><span><b>Приборы и палочки</b><small>${state.cutlery ? people(state.cutlery) : 'Не нужны'}</small></span>${stepper('cut-dec', 'cut-inc', 'id', 'cutlery', state.cutlery, 'приборы')}</div>
        ${promo}
        <div class="sum"><div><span>Блюда</span><span>${money(t.sub)}</span></div>${t.discount ? `<div class="minus"><span>Скидка по промокоду</span><span>−${money(t.discount)}</span></div>` : ''}${feeRow}<div class="total"><span>Итого</span><span>${money(t.total)}</span></div></div>${hint}
      </div><div class="bar"><button type="button" class="btn btn-primary" data-act="checkout">Оформить заказ · ${money(t.total)}</button></div>`;
    },

    login() {
      const l = ui.login;
      if (l.step === 'phone') {
        return `<div class="scroll">${topBar('Вход по номеру')}
          <p class="lead">Пришлём код в SMS. Пароль не нужен.</p>
          <label class="field login-in"><span>Номер телефона</span><input type="tel" inputmode="tel" autocomplete="tel" data-in="phone" data-autofocus data-enter="send-code" value="${esc(fmtPhone(l.phone))}"></label>
          ${errLine(l.error)}
        </div><div class="bar"><button type="button" class="btn btn-primary" data-act="send-code">Получить код</button></div>`;
      }
      return `<div class="scroll">${topBar('Код из SMS')}
        <p class="lead">Отправили на ${esc(fmtPhone(l.phone))}. <button type="button" class="link" data-act="edit-phone">Изменить номер</button></p>
        <label class="field code-in"><span>Четыре цифры из сообщения</span><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="4" data-in="code" data-autofocus value=""></label>
        ${errLine(l.error)}
        <p class="resend" id="resend">${resendHtml()}</p>
      </div>`;
    },

    delivery(r) { return deliveryScreen(false); },
    address(r) { return deliveryScreen(true); },
    map(r) {
      return `<div class="map" id="map" tabindex="0" role="application" aria-label="Карта. Двигайте её, чтобы булавка встала на ваш дом. Стрелки на клавиатуре тоже двигают карту, плюс и минус меняют масштаб.">
          <div class="map-layer" id="map-layer">${mapBuild().full}</div>
          <i class="map-spot" aria-hidden="true"></i>
          <div class="map-pin" aria-hidden="true"><svg viewBox="0 0 36 46"><path d="M18 44S33 28.5 33 17A15 15 0 0 0 3 17c0 11.5 15 27 15 27z"/><circle cx="18" cy="17" r="5.5"/></svg></div>
          <button type="button" class="ib map-back" data-act="back" aria-label="Назад">${I.back}</button>
          <div class="map-zoom"><button type="button" class="ib" data-act="map-zoom" data-id="1" aria-label="Приблизить">${I.plus}</button><button type="button" class="ib" data-act="map-zoom" data-id="-1" aria-label="Отдалить">${I.minus}</button></div>
          <p class="map-attr">© OpenStreetMap</p>
        </div>
        <div class="bar map-sheet"><div id="map-sheet" aria-live="polite"></div><p class="map-demo">В приложении здесь будет карта 2ГИС.</p></div>`;
    },

    payment() {
      const c = state.co;
      const t = totals();
      const pick = c.mode === 'pickup';
      const at = pick ? 'при получении' : 'курьеру';
      const opt = (id, title, sub, extra = '') => `<button type="button" class="pay" role="radio" aria-checked="${c.pay === id}" data-act="pay" data-id="${id}"><i class="radio"></i><span><b>${title}</b><small>${sub}</small></span></button>${c.pay === id ? extra : ''}`;
      const ch = (v, label) => `<button type="button" class="chip" data-act="change" data-id="${v}" aria-pressed="${c.change === v}">${label}</button>`;
      const change = `<div class="change"><span>С какой суммы нужна сдача</span><div class="sugg">${ch('none', 'Без сдачи')}${ch('10000', money(10000))}${ch('20000', money(20000))}</div></div>`;
      const label = { kaspi: `Оплатить через Kaspi · ${money(t.total)}`, card: `Оплатить картой · ${money(t.total)}`, cash: `Заказать · ${money(t.total)} наличными`, qr: `Заказать · ${money(t.total)} по Kaspi QR` }[c.pay];
      return `<div class="scroll">${topBar('Оплата')}
        <div role="radiogroup" aria-label="Способ оплаты">
          ${opt('kaspi', 'Kaspi', 'Подтвердите оплату в приложении Kaspi')}
          ${opt('card', 'Картой', 'Visa или Mastercard, на странице банка')}
          ${opt('cash', 'Наличными ' + at, 'Оплата, когда получите заказ', change)}
          ${opt('qr', 'Kaspi QR ' + at, pick ? 'Покажем код на кассе' : 'Курьер покажет код, оплатите при получении')}
        </div>
        <div class="sum"><div><span>Блюда</span><span>${money(t.sub)}</span></div>${t.discount ? `<div class="minus"><span>Скидка по промокоду</span><span>−${money(t.discount)}</span></div>` : ''}<div><span>${pick ? 'Самовывоз' : 'Доставка'}</span><span>${t.fee ? money(t.fee) : pick ? '0&nbsp;₸' : 'бесплатно'}</span></div><div class="total"><span>Итого</span><span>${money(t.total)}</span></div></div>
      </div><div class="bar"><button type="button" class="btn btn-primary" data-act="place">${label}</button></div>`;
    },

    paying() {
      const kaspi = state.co.pay === 'kaspi';
      return `<div class="paying"><div class="spin" aria-hidden="true"></div>
        <h1>Ждём подтверждения оплаты</h1>
        <p class="lead">${kaspi ? 'Подтвердите платёж в приложении Kaspi.' : 'Введите данные карты на странице банка.'}</p>
        <div class="note"><b>Это макет</b>В готовом приложении здесь откроется ${kaspi ? 'Kaspi' : 'страница банка'}. Сейчас деньги не списываются, оплата пройдёт сама через пару секунд.</div>
      </div><div class="bar"><button type="button" class="btn btn-line" data-act="back">Отменить оплату</button></div>`;
    },

    status(r) {
      const o = state.orders.find((x) => x.id === r.id);
      if (!o) return `<div class="scroll">${topBar('Заказ')}<div class="empty">${I.orders}<h2>Заказ не найден</h2><p>Возможно, макет начали заново.</p><button type="button" class="btn btn-primary" data-act="tab" data-to="menu">В меню</button></div></div>`;
      const pick = o.mode === 'pickup';
      const i = IDX[o.status];
      const cancelled = o.status === 'cancelled';
      const st = (n) => (i > n ? 'done' : i === n ? 'now' : '');
      const li = (cls, label, ts) => `<li class="${cls}"><span>${label}</span>${ts ? `<time>${hhmm(ts)}</time>` : ''}</li>`;
      const steps = cancelled ? '' : `<ol class="steps">
        ${li(i >= 1 ? 'done' : 'now', i >= 1 ? 'Принят рестораном' : 'Ждём подтверждения ресторана', i >= 1 ? o.t.cooking : o.t.new)}
        ${li(st(1), 'Готовится', o.t.ready)}
        ${pick ? li(st(2), 'Готов к выдаче: ' + PICKUP, o.t.ready) : li(i >= 4 ? 'done' : i >= 2 ? 'now' : '', i === 2 ? 'Передаём курьеру' : 'В пути' + (o.courier ? ' · курьер ' + o.courier : ''), o.t.onway)}
        ${li(i >= 4 ? 'done' : '', pick ? 'Выдан' : 'Доставлен', o.t.done)}
      </ol>`;
      const addr = pick ? 'Самовывоз: ' + PICKUP : esc(o.addr.street) + (o.addr.apt ? ', кв. ' + esc(o.addr.apt) : '');
      const actions = o.status === 'done' || cancelled
        ? `<button type="button" class="btn btn-primary" data-act="repeat" data-id="${o.id}">Повторить заказ</button><button type="button" class="btn btn-quiet" data-act="tab" data-to="menu">В меню</button>`
        : `<button type="button" class="btn btn-quiet" data-act="call">${I.phone}Позвонить в ресторан</button>`;
      return `<div class="scroll">${topBar('Заказ № ' + o.num)}
        <div class="st-head"><h1>${statusTitle(o)}</h1><p class="eta-big">${statusSub(o)}</p></div>
        ${steps}
        <h2>Что в заказе</h2>
        ${o.items.map((it) => `<div class="line"><img src="${pic(dish(it.id), true)}" alt="" width="64" height="64"><span class="line-txt"><b>${it.qty > 1 ? it.qty + ' × ' : ''}${esc(it.name)}</b>${it.addons.length ? `<small>${esc(it.addons.join(', '))}</small>` : ''}</span><span class="price">${money(it.sum)}</span></div>`).join('')}
        <dl class="kv"><div><dt>Куда</dt><dd>${addr}</dd></div><div><dt>Оплата</dt><dd>${payText(o)}${cancelled && o.paid ? '. Деньги возвращаем' : ''}</dd></div><div><dt>Итого</dt><dd><b>${money(o.total)}</b></dd></div></dl>
        <div class="stack">${actions}</div>
      </div>`;
    },

    orders() {
      const list = myOrders();
      if (!list.length) {
        return `<div class="scroll"><header class="top"><h1>Заказы</h1></header><div class="empty">${I.orders}<h2>Заказов пока нет</h2><p>Сделайте первый — потом его можно будет повторить одной кнопкой.</p><button type="button" class="btn btn-primary" data-act="tab" data-to="menu">Выбрать блюда</button></div></div>`;
      }
      const card = (o) => {
        const live = isLive(o);
        const names = o.items.map((it) => (it.qty > 1 ? it.qty + ' × ' : '') + it.name).join(', ');
        const tag = live ? `<span class="tag live">${statusTitle(o)}</span>` : o.status === 'cancelled' ? '<span class="tag off">Отменён</span>' : `<span class="tag">${o.mode === 'pickup' ? 'Выдан' : 'Доставлен'}</span>`;
        const btn = live
          ? `<button type="button" class="btn btn-quiet btn-s" data-act="status" data-id="${o.id}">Следить за заказом</button>`
          : `<button type="button" class="btn btn-primary btn-s" data-act="repeat" data-id="${o.id}">Повторить</button>`;
        return `<article class="ord"><div class="ord-head"><b>№ ${o.num}</b><span>сегодня, ${hhmm(o.t.new)}</span></div><p>${names}</p><div class="ord-foot"><span class="price">${money(o.total)}</span>${btn}</div><div class="ord-foot">${tag}${live ? '' : `<button type="button" class="link" data-act="status" data-id="${o.id}">Подробнее</button>`}</div></article>`;
      };
      return `<div class="scroll"><header class="top"><h1>Заказы</h1></header>${list.map(card).join('')}</div>`;
    },

    promos() {
      const on = state.promo === 'РИС10';
      return `<div class="scroll"><header class="top"><h1>Акции</h1></header>
        ${promoSet() ? `<article class="offer offer-set"><h3>−15% на сет «Сырдария»</h3><p>${untilSunday()}. ${money(promoSet().price)} вместо ${money(promoSet().old)}.</p><img src="${pic(promoSet())}" alt="" width="220" height="176"><button type="button" class="btn btn-s" data-act="dish" data-id="syrdarya">Смотреть сет</button></article>` : ''}
        <article class="offer offer-code"><h3>−10% на первый заказ в приложении</h3><p>Введите промокод в корзине или примените его сразу.</p><span class="code">РИС10</span><button type="button" class="btn btn-s" data-act="promo-take" ${on ? 'disabled' : ''}>${on ? 'Промокод применён' : 'Применить к корзине'}</button></article>
        <article class="offer offer-free"><h3>Доставка 0&nbsp;₸ от ${money(FREE_FROM)}</h3><p>Если заказ меньше — ${money(FEE)} по городу.</p></article>
      </div>`;
    },

    profile() {
      const u = state.user;
      const c = state.co;
      const lang = (id, name) => `<button type="button" data-act="lang" data-id="${id}" aria-pressed="${state.lang === id}">${name}</button>`;
      const sw = (id, title, sub) => `<div class="prow"><span><b>${title}</b><small>${sub}</small></span><button type="button" class="sw" role="switch" aria-checked="${state.notif[id]}" aria-label="${title}" data-act="notif" data-id="${id}"></button></div>`;
      const head = u
        ? `<label class="field"><span>Имя</span><input type="text" data-in="uname" value="${esc(c.name)}" placeholder="Как к вам обращаться" autocomplete="given-name"></label>
           <div class="prow"><span><small>Телефон</small><b>${esc(u.phone)}</b></span></div>
           <div class="prow"><span><small>Адрес доставки</small><b>${state.addrSaved && c.street ? esc(c.street) + (c.apt ? ', кв. ' + esc(c.apt) : '') : 'Не указан'}</b></span><button type="button" class="link" data-act="go" data-to="address">Изменить</button></div>`
        : `<p class="lead">Войдите, чтобы видеть свои заказы и не вводить адрес заново.</p><div class="stack"><button type="button" class="btn btn-primary" data-act="login">Войти по номеру телефона</button></div>`;
      return `<div class="scroll"><header class="top"><h1>Профиль</h1></header>${head}
        <h2>Язык</h2>
        <div class="seg">${lang('ru', 'Русский')}${lang('kk', 'Қазақша')}</div>
        ${state.lang === 'kk' ? '<p class="hint">Казахский появится в готовом приложении. В макете тексты только на русском.</p>' : ''}
        <h2>Уведомления</h2>
        ${sw('status', 'Статус заказа', 'Принят, в пути, доставлен')}${sw('promo', 'Акции и скидки', 'Не чаще раза в неделю')}
        ${u ? '<div class="stack"><button type="button" class="btn btn-line" data-act="logout">Выйти</button></div>' : ''}
        <div class="demo"><p>Это макет. Название, меню и цены условные.</p>
          <button type="button" class="btn btn-quiet btn-s only-mobile" data-act="to-operator">Показать экран ресторана</button>
          <button type="button" class="btn btn-quiet btn-s" data-act="reset">Начать макет заново</button>
        </div>
      </div>`;
    }
  };

  function dishBar() {
    const dr = ui.draft;
    const d = dish(dr.id);
    if (d.out) return '<button type="button" class="btn" disabled>Закончилось на сегодня</button>';
    const sum = (d.price + dr.addons.reduce((s, a) => s + (addon(a) ? addon(a).price : 0), 0)) * dr.qty;
    return `${stepper('dq-dec', 'dq-inc', 'id', d.id, dr.qty, d.name)}<button type="button" class="btn btn-primary" data-act="draft-add">В корзину · ${money(sum)}</button>`;
  }

  function slots() {
    const t = new Date(Date.now() + 60 * 60000);
    t.setMinutes(t.getMinutes() <= 30 ? 30 : 60, 0, 0);
    return Array.from({ length: 6 }, (_, i) => hhmm(t.getTime() + i * 30 * 60000));
  }
  function zoneHtml() {
    const s = state.co.street.trim();
    if (s.length < 3) return '';
    if (isOut(s)) return `<div class="note bad" role="alert"><b>Сюда пока не возим</b>Можно забрать заказ самому: ${PICKUP}.<button type="button" class="btn btn-quiet btn-s" data-act="mode" data-id="pickup">Выбрать самовывоз</button></div>`;
    return `<p class="hint ok">Привезём за 35–45 минут. Доставка ${money(FEE)}, от ${money(FREE_FROM)} — бесплатно.</p>`;
  }
  function deliveryScreen(only) {
    const c = state.co;
    const e = ui.coErr;
    const pick = c.mode === 'pickup';
    const f = (key, label, ph = '', cls = '', extra = '') => `<label class="field ${cls} ${e[key] ? 'bad' : ''}"><span>${label}</span><input type="text" data-co="${key}" value="${esc(c[key])}" placeholder="${ph}" ${extra}></label>`;
    const sg = (v) => `<button type="button" class="chip" data-act="sugg" data-id="${esc(v)}">${v}</button>`;
    const where = pick
      ? `<div class="note"><b>Заберу сам: ${PICKUP}</b>Заказ будет готов через 20 минут после подтверждения. За доставку платить не нужно.</div>`
      : `${f('street', 'Улица и дом', 'Например: Абая, 48', '', 'autocomplete="street-address"')}${errLine(e.street)}
         ${mapTeaser()}
         <div class="sugg" aria-label="Примеры адресов для макета">${sg('Абая, 48')}${sg('Коркыт Ата, 105')}${sg('пос. Белкөл, Достық, 7')}</div>
         <div id="zone">${zoneHtml()}</div>
         <div class="cols">${f('apt', 'Квартира', '', '', 'inputmode="numeric"')}${f('entrance', 'Подъезд', '', '', 'inputmode="numeric"')}${f('floor', 'Этаж', '', '', 'inputmode="numeric"')}</div>
         <label class="field"><span>Комментарий курьеру</span><textarea data-co="comment" placeholder="Например: домофон не работает, позвоните">${esc(c.comment)}</textarea></label>`;
    const rest = only ? '' : `${f('name', 'Ваше имя', 'Как к вам обращаться', '', 'autocomplete="given-name"')}${errLine(e.name)}
      <h2>Когда</h2>
      <div class="seg"><button type="button" data-act="when" data-id="asap" aria-pressed="${c.when === 'asap'}">Как можно скорее</button><button type="button" data-act="when" data-id="time" aria-pressed="${c.when !== 'asap'}">Ко времени</button></div>
      ${c.when !== 'asap' ? `<label class="field"><span>${pick ? 'Заберу в' : 'Привезти к'}</span><select data-in="slot">${slots().map((s) => `<option ${s === c.when ? 'selected' : ''}>${s}</option>`).join('')}</select></label>` : ''}`;
    return `<div class="scroll">${topBar(only ? 'Адрес доставки' : 'Доставка')}
      <div class="seg"><button type="button" data-act="mode" data-id="delivery" aria-pressed="${!pick}">Доставка</button><button type="button" data-act="mode" data-id="pickup" aria-pressed="${pick}">Самовывоз</button></div>
      ${where}${rest}
    </div><div class="bar"><button type="button" class="btn btn-primary" data-act="${only ? 'addr-save' : 'to-pay'}">${only ? 'Сохранить' : 'К оплате'}</button></div>`;
  }
  /* ---------- Карта ---------- */
  /* Улицы и адреса настоящие (OpenStreetMap), зона доставки и точка ресторана условные. */
  const M = window.MAP;
  const zoomOf = () => M.zooms[ui.map.zi];
  let mapIx = null;
  let mapParts = null;
  function mapIndex() {
    if (mapIx) return mapIx;
    const cell = 60;
    const cols = Math.ceil(M.w / cell) + 1;
    const key = (x, y) => Math.floor(Math.max(0, Math.min(M.h, y)) / cell) * cols + Math.floor(Math.max(0, Math.min(M.w, x)) / cell);
    const A = new Map();
    const R = new Map();
    const put = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
    M.addrs.forEach((a) => put(A, key(a[0], a[1]), a));
    M.roads.forEach((r) => {
      if (r[1] < 0) return;
      const p = r[2];
      for (let i = 0; i + 3 < p.length; i += 2) {
        const s = [p[i], p[i + 1], p[i + 2], p[i + 3], r[1]];
        const n = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / (cell / 2)));
        let last = -1;
        for (let j = 0; j <= n; j++) {
          const k = key(s[0] + (s[2] - s[0]) * j / n, s[1] + (s[3] - s[1]) * j / n);
          if (k !== last) { put(R, k, s); last = k; }
        }
      }
    });
    const near = (m, x, y) => {
      const out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = m.get(key(x + dx * cell, y + dy * cell));
        if (a) out.push(...a);
      }
      return out;
    };
    mapIx = { A, R, near };
    return mapIx;
  }
  function segDist(x, y, s) {
    const dx = s[2] - s[0];
    const dy = s[3] - s[1];
    const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t);
  }
  function mapNearestAddr(x, y, max) {
    const ix = mapIndex();
    let best = null;
    let bd = max;
    ix.near(ix.A, x, y).forEach((a) => { const d = Math.hypot(a[0] - x, a[1] - y); if (d < bd) { bd = d; best = a; } });
    return best;
  }
  /* Дом ближе 45 м — адрес с номером. Иначе улица ближе 90 м, номер человек допишет сам. */
  function mapLookup(x, y) {
    const a = mapNearestAddr(x, y, 15);
    if (a) return { text: M.streets[a[2]] + ', ' + a[3], house: true };
    const ix = mapIndex();
    let name = -1;
    let bd = 30;
    ix.near(ix.R, x, y).forEach((s) => { const d = segDist(x, y, s); if (d < bd) { bd = d; name = s[4]; } });
    return name >= 0 ? { text: M.names[name], house: false } : null;
  }
  function mapInZone(x, y) {
    const z = M.zone;
    let inside = false;
    for (let i = 0, j = z.length - 2; i < z.length; j = i, i += 2) {
      if ((z[i + 1] > y) !== (z[j + 1] > y) && x < (z[j] - z[i]) * (y - z[i + 1]) / (z[j + 1] - z[i + 1]) + z[i]) inside = !inside;
    }
    return inside;
  }
  function mapBuild() {
    if (mapParts) return mapParts;
    const line = (p) => { let s = 'M' + p[0] + ' ' + p[1]; for (let i = 2; i < p.length; i += 2) s += 'L' + p[i] + ' ' + p[i + 1]; return s; };
    const lines = (list) => list.map(line).join('');
    const polys = (list) => list.map((p) => line(p) + 'Z').join('');
    const cls = [[], [], []];
    M.roads.forEach((r) => cls[r[0]].push(r[2]));
    const zone = line(M.zone) + 'Z';
    const base = `<path class="m-green" d="${polys(M.green)}"/><path class="m-water" d="${polys(M.water)}"/><path class="m-river" d="${lines(M.river)}"/><path class="m-canal" d="${lines(M.canals)}"/>`;
    const roads = `<path class="m-r2" d="${lines(cls[2])}"/><path class="m-r1" d="${lines(cls[1])}"/><path class="m-r0" d="${lines(cls[0])}"/>`;
    const houses = `<path class="m-house" d="${M.addrs.map((a) => 'M' + a[0] + ' ' + a[1] + 'h0').join('')}"/>`;
    const rail = `<path class="m-rail" d="${lines(M.rail)}"/>`;
    const labels = M.labels.map((l) => `<text class="t${l[4]}" x="${l[0]}" y="${l[1]}" transform="rotate(${l[2]} ${l[0]} ${l[1]})">${esc(l[3])}</text>`).join('');
    const home = `<g class="m-home" style="transform: translate(${M.home[0]}px, ${M.home[1]}px) scale(calc(1 / var(--z)))"><circle r="9"/><circle class="m-home-dot" r="3.5"/><text x="15" y="0">Ресторан</text></g>`;
    mapParts = {
      full: `<svg class="map-svg" width="${M.w}" height="${M.h}" viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true">${base}${houses}${rail}${roads}<path class="m-out" fill-rule="evenodd" d="M-3000 -3000H${M.w + 3000}V${M.h + 3000}H-3000Z${zone}"/><path class="m-zone" d="${zone}"/><g class="m-labels">${labels}</g>${home}</svg>`,
      lite: base + roads
    };
    return mapParts;
  }
  function mapStart() {
    const p = state.co.pin;
    if (p) return { x: p.x, y: p.y };
    const a = mapNearestAddr(M.home[0] + 150, M.home[1] - 110, 60);
    return a ? { x: a[0], y: a[1] } : { x: M.home[0], y: M.home[1] };
  }
  function mapTeaser() {
    const p = state.co.pin || mapStart();
    const vw = 760;
    const vh = 220;
    return `<button type="button" class="maprow" data-act="map-open"><svg viewBox="${(p.x - vw / 2).toFixed(0)} ${(p.y - vh / 2).toFixed(0)} ${vw} ${vh}" preserveAspectRatio="xMidYMid slice" style="--z: .5" aria-hidden="true">${mapBuild().lite}</svg><span class="maprow-pin" aria-hidden="true"></span><span class="maprow-cap">${I.pin}Указать на карте</span></button>`;
  }
  function mapSheet() {
    const m = ui.map;
    m.hit = mapLookup(m.x, m.y);
    m.ok = mapInZone(m.x, m.y);
    const title = m.hit ? esc(m.hit.text) : 'Здесь нет адреса';
    if (!m.ok) {
      return `<p class="map-addr">${title}</p><p class="map-sub bad">Сюда пока не возим. Зона доставки на карте светлее.</p>
        <button type="button" class="btn btn-quiet" data-act="map-pickup">Заберу сам: ${PICKUP}</button>`;
    }
    const sub = !m.hit ? 'Подвиньте карту, чтобы булавка встала на дом или улицу.'
      : m.hit.house ? `Привезём за 35–45 минут. Доставка ${money(FEE)}, от ${money(FREE_FROM)} — бесплатно.`
      : 'Это улица без номера дома. Номер допишете на следующем шаге.';
    return `<p class="map-addr">${title}</p><p class="map-sub">${sub}</p>
      <button type="button" class="btn btn-primary" data-act="map-ok" ${m.hit ? '' : 'disabled'}>Доставить сюда</button>`;
  }
  function mapApply() {
    const el = $('#map');
    if (!el) return;
    const m = ui.map;
    const z = zoomOf();
    const L = $('#map-layer');
    L.style.setProperty('--z', z);
    L.dataset.z = m.zi;
    L.style.transform = `translate(${(el.clientWidth / 2 - m.x * z).toFixed(1)}px, ${((el.clientHeight - 20) / 2 - m.y * z).toFixed(1)}px) scale(${z})`;
    const sheet = $('#map-sheet');
    const html = mapSheet();
    if (sheet.dataset.h !== html) { sheet.dataset.h = html; sheet.innerHTML = html; }
    el.querySelectorAll('[data-act="map-zoom"]').forEach((b) => { b.disabled = m.zi + (+b.dataset.id) < 0 || m.zi + (+b.dataset.id) >= M.zooms.length; });
  }
  let mapRaf = 0;
  function mapMove(x, y) {
    ui.map.x = Math.max(0, Math.min(M.w, x));
    ui.map.y = Math.max(0, Math.min(M.h, y));
    if (!mapRaf) mapRaf = requestAnimationFrame(() => { mapRaf = 0; mapApply(); });
  }
  function mapZoom(delta) {
    const m = ui.map;
    const zi = Math.max(0, Math.min(M.zooms.length - 1, m.zi + delta));
    if (zi === m.zi) return;
    m.zi = zi;
    const L = $('#map-layer');
    L.classList.add('is-zoom');
    clearTimeout(m.zt);
    m.zt = setTimeout(() => L.classList.remove('is-zoom'), 380);
    mapApply();
  }

  function validateDelivery(only) {
    const c = state.co;
    const e = {};
    if (c.mode === 'delivery') {
      if (c.street.trim().length < 3) e.street = 'Напишите улицу и номер дома.';
      else if (isOut(c.street)) e.zone = true;
    }
    if (!only && !c.name.trim()) e.name = 'Напишите имя — так курьер поймёт, кому заказ.';
    ui.coErr = e;
    return !Object.keys(e).length;
  }

  /* ---------- Вход по SMS ---------- */
  function fmtPhone(d) {
    let s = '+7';
    if (d.length) s += ' (' + d.slice(0, 3);
    if (d.length >= 3) s += ') ' + d.slice(3, 6);
    if (d.length >= 6) s += '-' + d.slice(6, 8);
    if (d.length >= 8) s += '-' + d.slice(8, 10);
    return d.length ? s : s + ' ';
  }
  function resendHtml() {
    const left = Math.ceil((ui.login.resendAt - Date.now()) / 1000);
    return left > 0
      ? `Отправить код ещё раз можно через 0:${String(left).padStart(2, '0')}`
      : '<button type="button" class="link" data-act="send-code">Отправить код ещё раз</button>';
  }
  function sendCode() {
    const l = ui.login;
    if (l.phone.length < 10) {
      l.error = 'Введите номер полностью: 10 цифр после +7.';
      renderApp(true);
      return;
    }
    l.step = 'code';
    l.error = '';
    l.code = String(Math.floor(1000 + Math.random() * 9000));
    l.resendAt = Date.now() + 30000;
    renderApp(true);
    $('[data-in="code"]').focus();
    clearTimeout(ui.smsTimer);
    $('#sms').hidden = true;
    ui.smsTimer = setTimeout(() => {
      const el = $('#sms');
      el.innerHTML = `<i>${I.msg}</i><span><b>Сообщения · сейчас</b><span>Ақ күріш: код для входа ${l.code}</span></span>`;
      el.setAttribute('aria-label', 'SMS с кодом ' + l.code + '. Нажмите, чтобы подставить код');
      el.hidden = false;
      ui.smsTimer = setTimeout(() => { el.hidden = true; }, 12000);
    }, 1100);
  }
  function tryCode(v) {
    const l = ui.login;
    if (v !== l.code) {
      l.error = 'Код не подошёл. Проверьте SMS или запросите новый.';
      renderApp(true);
      $('[data-in="code"]').focus();
      return;
    }
    clearTimeout(ui.smsTimer);
    $('#sms').hidden = true;
    state.user = { phone: fmtPhone(l.phone) };
    save();
    const next = l.next;
    ui.login = freshUi().login;
    if (next === 'delivery') go('delivery', {}, true);
    else { ui.route = ui.stack.pop() || { name: 'profile' }; renderApp(); toast('Вы вошли'); }
  }

  /* ---------- Оформление ---------- */
  function placeOrder(paid) {
    const t = totals();
    const c = state.co;
    const now = Date.now();
    const items = state.cart.map((it) => ({ id: it.id, name: dish(it.id).name, addons: it.addons.map((a) => addon(a).name), raw: [...it.addons], qty: it.qty, sum: unit(it) * it.qty }));
    const o = {
      id: 'o' + now, num: state.seq++, mine: true, status: 'new', t: { new: now }, items, cutlery: state.cutlery,
      subtotal: t.sub, discount: t.discount, promo: state.promo, fee: t.fee, total: t.total, mode: c.mode,
      addr: { street: c.street, apt: c.apt, entrance: c.entrance, floor: c.floor, comment: c.comment },
      name: c.name.trim(), phone: state.user.phone, when: c.when, pay: c.pay, change: c.pay === 'cash' ? c.change : 'none', paid, courier: null
    };
    state.orders.unshift(o);
    state.cart = [];
    state.promo = null;
    if (c.mode === 'delivery') state.addrSaved = true;
    save();
    ui.stack = [{ name: 'orders' }];
    ui.route = { name: 'status', id: o.id };
    ui.op.sel = o.id;
    ui.op.arrived = o.id;
    ui.op.confirm = false;
    renderApp();
    renderOp();
  }
  function repeatOrder(id) {
    const o = state.orders.find((x) => x.id === id);
    if (!o) return;
    const skipped = [];
    o.items.forEach((it) => { if (!addToCart(it.id, it.raw, it.qty)) skipped.push(it.name); });
    ui.stack = [{ name: 'menu' }];
    ui.route = { name: 'cart' };
    renderApp();
    if (skipped.length) toast(skipped.join(', ') + ' — закончилось, остальное в корзине');
  }
  function resetAll() {
    clearTimeout(ui.payTimer);
    clearTimeout(ui.smsTimer);
    $('#sms').hidden = true;
    state = fresh();
    save();
    ui = freshUi();
    renderApp();
    renderOp();
    toast('Макет начат заново');
  }

  const ACT = {
    tab: (el) => tab(el.dataset.to),
    go: (el) => { ui.coErr = {}; ui.promoErr = ''; go(el.dataset.to); },
    back,
    cat: (el) => { ui.cat = el.dataset.id; ui.q = ''; renderApp(true); $('.scroll').scrollTop = 0; },
    dish: (el) => { ui.draft = { id: el.dataset.id, qty: 1, addons: [] }; go('dish', { id: el.dataset.id }); },
    add: (el) => { addToCart(el.dataset.id); renderApp(true); bump(); },
    dec: (el) => { decDish(el.dataset.id); renderApp(true); },
    'dq-inc': () => { ui.draft.qty = Math.min(20, ui.draft.qty + 1); $('#dish-bar').innerHTML = dishBar(); $('#dish-bar [data-act="dq-inc"]').focus(); },
    'dq-dec': () => { ui.draft.qty = Math.max(1, ui.draft.qty - 1); $('#dish-bar').innerHTML = dishBar(); $('#dish-bar [data-act="dq-dec"]').focus(); },
    'draft-add': () => { addToCart(ui.draft.id, ui.draft.addons, ui.draft.qty); back(); bump(); },
    cinc: (el) => { changeQty(el.dataset.key, 1); renderApp(true); },
    cdec: (el) => { changeQty(el.dataset.key, -1); renderApp(true); },
    'cut-inc': () => { state.cutlery = Math.min(12, state.cutlery + 1); save(); renderApp(true); },
    'cut-dec': () => { state.cutlery = Math.max(0, state.cutlery - 1); save(); renderApp(true); },
    'promo-apply': () => {
      const v = ($('#promo').value || '').trim().toUpperCase();
      if (!v) ui.promoErr = 'Введите промокод.';
      else if (!PROMOS[v]) ui.promoErr = 'Такого промокода нет. Проверьте буквы и цифры.';
      else { state.promo = v; ui.promoErr = ''; save(); }
      renderApp(true);
    },
    'promo-off': () => { state.promo = null; save(); renderApp(true); },
    'promo-take': () => { state.promo = 'РИС10'; save(); renderApp(true); toast(state.cart.length ? 'Промокод применён: −10%' : 'Промокод применён. Скидка появится в корзине'); },
    checkout: () => {
      ui.coErr = {};
      if (state.user) go('delivery');
      else { ui.login = Object.assign(freshUi().login, { next: 'delivery' }); go('login'); }
    },
    login: () => { ui.login = Object.assign(freshUi().login, { next: 'profile' }); go('login'); },
    'send-code': sendCode,
    'edit-phone': () => { ui.login.step = 'phone'; ui.login.error = ''; clearTimeout(ui.smsTimer); $('#sms').hidden = true; renderApp(true); $('[data-in="phone"]').focus(); },
    mode: (el) => { state.co.mode = el.dataset.id; ui.coErr = {}; save(); renderApp(true); },
    sugg: (el) => { state.co.street = el.dataset.id; delete state.co.pin; ui.coErr = {}; save(); renderApp(true); },
    'map-open': () => { ui.map = Object.assign(mapStart(), { zi: 2, drag: null }); go('map'); },
    'map-zoom': (el) => mapZoom(+el.dataset.id),
    'map-pickup': () => { state.co.mode = 'pickup'; ui.coErr = {}; save(); back(); },
    'map-ok': () => {
      const m = ui.map;
      mapApply();
      if (!m.hit || !m.ok) return;
      state.co.mode = 'delivery';
      state.co.street = m.hit.text + (m.hit.house ? '' : ', ');
      state.co.pin = { x: m.x, y: m.y };
      ui.coErr = {};
      save();
      back();
      if (m.hit.house) return;
      const inp = $('[data-co="street"]');
      if (inp) { inp.focus(); caretEnd(inp); }
      toast('Допишите номер дома');
    },
    when: (el) => { state.co.when = el.dataset.id === 'asap' ? 'asap' : slots()[0]; save(); renderApp(true); },
    'to-pay': () => {
      if (validateDelivery(false)) { go('payment'); return; }
      renderApp(true);
      const bad = $('.err, .note.bad');
      if (bad) bad.scrollIntoView({ block: 'center' });
    },
    'addr-save': () => {
      if (validateDelivery(true)) { if (state.co.mode === 'delivery') state.addrSaved = true; save(); back(); return; }
      renderApp(true);
    },
    pay: (el) => { state.co.pay = el.dataset.id; save(); renderApp(true); },
    change: (el) => { state.co.change = el.dataset.id; save(); renderApp(true); },
    place: () => {
      if (!state.cart.length) { tab('menu'); return; }
      if (state.co.pay === 'kaspi' || state.co.pay === 'card') {
        go('paying');
        ui.payTimer = setTimeout(() => placeOrder(true), 2600);
      } else placeOrder(false);
    },
    status: (el) => go('status', { id: el.dataset.id }),
    repeat: (el) => repeatOrder(el.dataset.id),
    call: () => toast('В приложении отсюда начнётся звонок в ресторан'),
    lang: (el) => { state.lang = el.dataset.id; save(); renderApp(true); },
    notif: (el) => { state.notif[el.dataset.id] = !state.notif[el.dataset.id]; save(); renderApp(true); },
    logout: () => { state.user = null; save(); renderApp(true); toast('Вы вышли'); },
    reset: resetAll,
    'intro-ok': () => { state.intro = true; save(); renderApp(true); },
    'to-operator': () => setView('operator')
  };

  const IN = {
    q: (el) => { ui.q = el.value; $('#menu-body').innerHTML = menuBody(); document.querySelectorAll('.chips .chip').forEach((c) => c.setAttribute('aria-pressed', String(!ui.q && c.dataset.id === ui.cat))); },
    addon: (el) => {
      const a = ui.draft.addons;
      const v = el.dataset.v;
      if (el.checked && !a.includes(v)) a.push(v);
      if (!el.checked) ui.draft.addons = a.filter((x) => x !== v);
      $('#dish-bar').innerHTML = dishBar();
    },
    phone: (el, e) => {
      const l = ui.login;
      const pasted = !el.value.includes('+7');
      let d = el.value.replace('+7', '').replace(/\D/g, '');
      if (pasted && d.length > 10 && /^[78]/.test(d)) d = d.slice(1);
      d = d.slice(0, 10);
      if (e.inputType && e.inputType.startsWith('delete') && d.length >= l.phone.length) d = l.phone.slice(0, -1);
      l.phone = d;
      el.value = fmtPhone(d);
      caretEnd(el);
    },
    code: (el) => {
      el.value = el.value.replace(/\D/g, '').slice(0, 4);
      if (el.value.length === 4) tryCode(el.value);
    },
    slot: (el) => { state.co.when = el.value; save(); },
    uname: (el) => { state.co.name = el.value; save(); }
  };

  /* ---------- Экран оператора ---------- */
  const OP_LABEL = { new: 'Новый', cooking: 'Готовится', ready: 'Готов', onway: 'В пути', done: 'Выполнен', cancelled: 'Отменён' };
  const ago = (ts) => {
    const m = Math.floor((Date.now() - ts) / 60000);
    return m < 1 ? 'только что' : m < 60 ? m + ' мин назад' : Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин назад';
  };
  const opPay = (o) => {
    const refund = o.status === 'cancelled' && o.paid ? '<small>Деньги возвращаются клиенту</small>' : '';
    if (o.pay === 'kaspi') return 'Оплачен через Kaspi' + refund;
    if (o.pay === 'card') return 'Оплачен картой' + refund;
    if (o.pay === 'qr') return 'Kaspi QR при получении<small>Не оплачен</small>';
    return 'Наличные' + `<small>${o.change !== 'none' ? 'Сдача с ' + money(+o.change) : 'Без сдачи'}</small>`;
  };

  function opActions(o) {
    const p = ui.op;
    if (p.confirm) {
      return `<div class="op-act"><p>Отменить заказ № ${o.num}? ${o.paid ? 'Клиент уже оплатил — деньги вернутся ему автоматически.' : 'Клиент увидит отмену в приложении.'}</p>
        <button type="button" class="obtn obtn-bad" data-oact="cancel-yes">Да, отменить</button><button type="button" class="obtn obtn-quiet" data-oact="cancel-no">Не отменять</button></div>`;
    }
    const cancel = '<button type="button" class="obtn obtn-bad" data-oact="cancel">Отменить</button>';
    if (o.status === 'new') return `<div class="op-act"><button type="button" class="obtn obtn-main" data-oact="accept">Принять заказ</button>${cancel}</div>`;
    if (o.status === 'cooking') return `<div class="op-act"><button type="button" class="obtn obtn-main" data-oact="ready">Заказ готов</button>${cancel}</div>`;
    if (o.status === 'ready' && o.mode === 'pickup') return `<div class="op-act"><p>Клиент заберёт сам.</p><button type="button" class="obtn obtn-main" data-oact="done">Выдан клиенту</button></div>`;
    if (o.status === 'ready') {
      const busy = (n) => state.orders.find((x) => x.status === 'onway' && x.courier === n);
      return `<div class="op-act"><div class="couriers" role="group" aria-label="Курьер">${COURIERS.map((n) => {
        const b = busy(n);
        return `<button type="button" class="cour" data-oact="courier" data-id="${n}" aria-pressed="${p.courier === n}">${n}<small>${b ? 'везёт № ' + b.num : 'свободен'}</small></button>`;
      }).join('')}</div><button type="button" class="obtn obtn-main" data-oact="send" ${p.courier ? '' : 'disabled'}>${p.courier ? 'Отдать курьеру: ' + p.courier : 'Выберите курьера'}</button></div>`;
    }
    if (o.status === 'onway') return `<div class="op-act"><p>Везёт ${esc(o.courier)}.</p><button type="button" class="obtn obtn-main" data-oact="done">Доставлен</button></div>`;
    return '';
  }

  function opDetail(o) {
    const pick = o.mode === 'pickup';
    const a = o.addr;
    const addr = pick ? 'Самовывоз, ' + PICKUP : esc(a.street) + (a.apt ? ', кв. ' + esc(a.apt) : '');
    const extra = pick ? '' : [a.entrance && 'подъезд ' + esc(a.entrance), a.floor && 'этаж ' + esc(a.floor), a.comment && esc(a.comment)].filter(Boolean).join(' · ');
    const label = o.status === 'done' && pick ? 'Выдан' : OP_LABEL[o.status];
    return `<div class="op-d-scroll">
      <div class="op-d-head"><h2>№ ${o.num}</h2><span class="otag ${o.status}">${label}</span><span class="ago">${ago(o.t.new)}</span></div>
      <dl class="op-kv">
        <div><dt>Клиент</dt><dd>${esc(o.name)}<small>${esc(o.phone)}</small></dd></div>
        <div><dt>Когда</dt><dd>${o.when === 'asap' ? 'Как можно скорее' : 'К ' + esc(o.when)}<small>Заказ пришёл в ${hhmm(o.t.new)}</small></dd></div>
        <div class="wide"><dt>${pick ? 'Получение' : 'Адрес'}</dt><dd>${addr}${extra ? `<small>${extra}</small>` : ''}</dd></div>
        <div><dt>Оплата</dt><dd>${opPay(o)}</dd></div>
        <div><dt>Приборы</dt><dd>${o.cutlery ? people(o.cutlery) : 'Не нужны'}</dd></div>
        ${o.courier ? `<div class="wide"><dt>Курьер</dt><dd>${esc(o.courier)}</dd></div>` : ''}
      </dl>
      <table class="op-items">
        <tbody>${o.items.map((it) => `<tr><td>${it.qty} ×</td><td>${esc(it.name)}${it.addons.length ? `<small>${esc(it.addons.join(', '))}</small>` : ''}</td><td>${money(it.sum)}</td></tr>`).join('')}</tbody>
        <tfoot>
          ${o.discount ? `<tr><td></td><td>Скидка ${esc(o.promo || '')}</td><td>−${money(o.discount)}</td></tr>` : ''}
          <tr><td></td><td>${pick ? 'Самовывоз' : 'Доставка'}</td><td>${money(o.fee)}</td></tr>
          <tr class="tot"><td></td><td>Итого</td><td>${money(o.total)}</td></tr>
        </tfoot>
      </table>
    </div>${opActions(o)}`;
  }

  function renderOp() {
    const op = $('#op');
    const act = document.activeElement;
    const s = act && op.contains(act) && act.dataset ? sig(act) : null;
    const p = ui.op;
    const menu = p.tab === 'menu';
    const was = { k: op.dataset.k, tab: op.dataset.tab, list: ($('.op-list', op) || {}).scrollTop || 0, det: ($('.op-detail', op) || {}).scrollTop || 0 };
    const all = state.orders;
    const groups = [
      ['Новые', all.filter((o) => o.status === 'new')],
      ['В работе', all.filter((o) => ['cooking', 'ready', 'onway'].includes(o.status))],
      ['Завершённые сегодня', all.filter((o) => ['done', 'cancelled'].includes(o.status))]
    ];
    if (!all.some((o) => o.id === p.sel)) p.sel = (groups[0][1][0] || groups[1][1][0] || groups[2][1][0] || {}).id || null;
    const sel = all.find((o) => o.id === p.sel);
    const item = (o) => `<button type="button" class="op-item ${o.status === 'new' ? 'is-new' : ''}" ${o.id === p.arrived ? '' : 'style="animation:none"'} data-oact="sel" data-id="${o.id}" ${o.id === p.sel ? 'aria-current="true"' : ''}>
      <span class="r1"><b>№ ${o.num}</b><span>${hhmm(o.t.new)}</span></span>
      <span class="r2">${esc(o.name)} · ${o.mode === 'pickup' ? 'самовывоз' : esc(o.addr.street)}</span>
      <span class="r3"><span class="otag ${o.status}">${o.status === 'done' && o.mode === 'pickup' ? 'Выдан' : OP_LABEL[o.status]}</span><span>${money(o.total)}</span></span>
    </button>`;
    const list = groups.map(([title, arr]) => (arr.length ? `<h2>${title} · ${arr.length}</h2>${arr.map(item).join('')}` : '')).join('');
    const fresh = groups[0][1].length;
    const tabBtn = (id, label, extra = '') => `<button type="button" data-oact="tab" data-id="${id}" aria-pressed="${p.tab === id}">${label}${extra}</button>`;
    const body = menu ? admBody() : `<div class="op-body">
        <nav class="op-list" aria-label="Очередь заказов">${list}</nav>
        <section class="op-detail" aria-label="Заказ">${sel ? opDetail(sel) : '<p class="op-empty">Заказов пока нет. Новый заказ появится здесь сам.</p>'}</section>
      </div>`;
    const pane = menu && p.adm.sec !== 'dishes' ? 'solo' : p.pane === 'solo' ? 'list' : p.pane;
    const k = menu ? 'menu|' + p.adm.sec + '|' + p.adm.sel : 'orders|' + p.sel;
    op.dataset.pane = pane;
    op.dataset.tab = p.tab;
    op.dataset.k = k;
    op.innerHTML = `<header class="op-top">
        <button type="button" class="op-back" data-oact="list" aria-label="${menu ? 'К списку блюд' : 'К списку заказов'}">${I.back}</button>
        <h1>${menu ? (p.adm.sel === 'new' ? 'Новое блюдо' : 'Блюдо') : 'Заказ'}</h1>
        <div class="op-tabs" role="group" aria-label="Раздел">${tabBtn('orders', 'Заказы', menu && fresh ? `<i class="badge" aria-label="новых: ${fresh}">${fresh}</i>` : '')}${tabBtn('menu', 'Меню')}</div>
        ${menu ? '' : `<span class="cnt">Новых: <b>${fresh}</b> · В работе: <b>${groups[1][1].length}</b></span>`}
        <time>${hhmm(Date.now())}</time>
        <button type="button" class="op-tophone" data-oact="phone">К телефону</button>
      </header>${body}`;
    p.arrived = null;
    if (was.tab === p.tab) { const l = $('.op-list', op); if (l) l.scrollTop = was.list; }
    if (was.k === k) { const d = $('.op-detail', op); if (d) d.scrollTop = was.det; }
    refocus(op, s);
  }

  /* ---------- Раздел «Меню»: блюда, добавки, категории ---------- */
  const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const admDirty = () => { const a = ui.op.adm; return !!a.draft && JSON.stringify(a.draft) !== a.base; };
  function admOpenDish(id) {
    const a = ui.op.adm;
    const m = state.menu;
    const d = id === 'new' ? null : dish(id);
    const dr = d
      ? { id: d.id, name: d.name, cat: d.cat, price: String(d.price), old: d.old ? String(d.old) : '', meta: d.meta || '', desc: d.desc || '', out: !!d.out, hidden: !!d.hidden, hero: m.hero === d.id, img: d.img || '', seed: !!d.seed, addons: [...(d.addons || [])] }
      : { id: 'new', name: '', cat: (m.categories[0] || {}).id || '', price: '', old: '', meta: '', desc: '', out: false, hidden: false, hero: false, img: '', seed: false, addons: m.addons.map((x) => x.id) };
    Object.assign(a, { sec: 'dishes', sel: id, draft: dr, base: JSON.stringify(dr), err: {}, confirm: null, next: null });
    if (d) a.lastDish = id;
  }
  function admOpenSec(sec) {
    const a = ui.op.adm;
    const m = state.menu;
    if (sec === 'dishes') {
      const d = dish(a.lastDish) || m.dishes[0];
      if (d) admOpenDish(d.id);
      else Object.assign(a, { sec, sel: null, draft: null, base: '', err: {}, confirm: null, next: null });
      return;
    }
    const dr = { list: sec === 'addons' ? m.addons.map((x) => ({ id: x.id, name: x.name, price: String(x.price) })) : m.categories.map((x) => ({ id: x.id, name: x.name })) };
    Object.assign(a, { sec, sel: null, draft: dr, base: JSON.stringify(dr), err: {}, confirm: null, next: null });
  }
  /* Уйти с несохранённой правкой нельзя молча: сначала спросим. */
  function admLeave(fn) {
    const a = ui.op.adm;
    if (!admDirty()) { fn(); return; }
    a.confirm = 'leave';
    a.next = fn;
    renderOp();
  }
  /* После правки меню корзина и открытые экраны телефона не должны ссылаться на то, чего уже нет. */
  function admSync() {
    state.cart = state.cart.filter((it) => { const d = dish(it.id); return d && !d.hidden; });
    const merged = [];
    state.cart.forEach((it) => {
      const d = dish(it.id);
      it.addons = it.addons.filter((x) => addon(x) && d.addons.includes(x));
      it.key = it.id + '|' + it.addons.join(',');
      const same = merged.find((x) => x.key === it.key);
      if (same) same.qty += it.qty; else merged.push(it);
    });
    state.cart = merged;
    const alive = (r) => r.name !== 'dish' || (dish(r.id) && !dish(r.id).hidden);
    ui.stack = ui.stack.filter(alive);
    if (!alive(ui.route)) ui.route = ui.stack.pop() || { name: 'menu' };
    if (ui.route.name === 'dish') { const d = dish(ui.route.id); ui.draft.addons = ui.draft.addons.filter((x) => addon(x) && d.addons.includes(x)); }
    const ok = save();
    renderApp(true);
    return ok;
  }
  function admSaved(note) {
    const a = ui.op.adm;
    a.saved = Date.now();
    a.note = note;
  }
  function admSaveDish() {
    const a = ui.op.adm;
    const dr = a.draft;
    const m = state.menu;
    const e = {};
    const name = dr.name.trim();
    const price = parseInt(dr.price, 10) || 0;
    const old = parseInt(dr.old, 10) || 0;
    if (!name) e.name = 'Напишите название блюда.';
    if (!price) e.price = 'Укажите цену.';
    if (old && price && old <= price) e.old = 'Должна быть больше цены. Если скидки нет, оставьте пустым.';
    if (!m.categories.some((c) => c.id === dr.cat)) e.cat = 'Выберите категорию.';
    if (Object.keys(e).length) {
      Object.assign(a, { err: e, confirm: null, next: null });
      renderOp();
      const bad = $('#op .ofield.bad input, #op .ofield.bad select');
      if (bad) bad.focus();
      return false;
    }
    const isNew = dr.id === 'new';
    const prev = isNew ? null : dish(dr.id);
    const d = { id: isNew ? 'd' + Date.now().toString(36) : dr.id, cat: dr.cat, name, meta: dr.meta.trim(), price, desc: dr.desc.trim(), out: dr.out, hidden: dr.hidden, seed: dr.seed, addons: dr.addons.filter((x) => addon(x)) };
    if (old) d.old = old;
    if (dr.img) d.img = dr.img;
    if (isNew) m.dishes.push(d); else m.dishes[m.dishes.indexOf(prev)] = d;
    if (dr.hero) m.hero = d.id; else if (m.hero === d.id) m.hero = null;
    let photoErr = '';
    if (!admSync() && d.img && d.img !== (prev && prev.img)) {
      if (prev && prev.img) d.img = prev.img; else delete d.img;
      d.seed = prev ? !!prev.seed : false;
      photoErr = 'Фото не поместилось в память макета, остальное сохранено. В готовой админке такого ограничения не будет.';
      admSync();
    }
    admOpenDish(d.id);
    if (photoErr) a.err = { photo: photoErr };
    admSaved(isNew ? 'Блюдо добавлено. В приложении оно уже есть.' : 'Сохранено. В приложении уже обновилось.');
    renderOp();
    return true;
  }
  function admSaveList() {
    const a = ui.op.adm;
    const m = state.menu;
    const add = a.sec === 'addons';
    const e = {};
    a.draft.list.forEach((x, i) => { if (!x.name.trim()) e['n' + i] = 1; if (add && x.price === '') e['p' + i] = 1; });
    if (Object.keys(e).length) e.all = add ? 'Заполните название и цену в выделенных строках. Если добавка бесплатная, поставьте 0.' : 'Заполните названия в выделенных строках.';
    else if (!add && !a.draft.list.length) e.all = 'Нужна хотя бы одна категория, иначе блюдам негде лежать.';
    if (e.all) { Object.assign(a, { err: e, confirm: null, next: null }); renderOp(); return false; }
    if (add) {
      const next = a.draft.list.map((x) => ({ id: x.id, name: x.name.trim(), price: parseInt(x.price, 10) || 0 }));
      const fresh = next.filter((x) => !m.addons.some((y) => y.id === x.id)).map((x) => x.id);
      m.addons = next;
      m.dishes.forEach((d) => { d.addons = (d.addons || []).filter((id) => next.some((x) => x.id === id)).concat(fresh); });
    } else {
      m.categories = a.draft.list.map((x) => ({ id: x.id, name: x.name.trim() }));
    }
    admSync();
    admOpenSec(a.sec);
    admSaved('Сохранено. В приложении уже обновилось.');
    renderOp();
    return true;
  }
  function admDeleteDish() {
    const a = ui.op.adm;
    const m = state.menu;
    m.dishes = m.dishes.filter((d) => d.id !== a.sel);
    if (m.hero === a.sel) m.hero = null;
    a.lastDish = null;
    admSync();
    admOpenSec('dishes');
    admSaved('Блюдо удалено из меню.');
    ui.op.pane = 'list';
    renderOp();
  }
  /* Фото уменьшаем прямо в браузере: длинная сторона до 720 px, JPEG. */
  function admPhoto(file) {
    const a = ui.op.adm;
    if (!a.draft || a.sec !== 'dishes' || !file) return;
    const fail = (text) => { a.err = Object.assign({}, a.err, { photo: text }); renderOp(); };
    if (!/^image\//.test(file.type)) { fail('Это не картинка. Нужен файл JPG или PNG.'); return; }
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 720 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      a.draft.img = c.toDataURL('image/jpeg', 0.8);
      delete a.err.photo;
      a.saved = 0;
      renderOp();
    };
    im.onerror = () => { URL.revokeObjectURL(url); fail('Не получилось открыть файл. Попробуйте другое фото.'); };
    im.src = url;
  }
  function admInput(t) {
    const a = ui.op.adm;
    const k = t.dataset.adm;
    if (k === 'q') { a.q = t.value; $('#adm-rows').innerHTML = admRows(); return; }
    const dr = a.draft;
    if (!dr) return;
    if (k === 'file') { admPhoto(t.files[0]); t.value = ''; return; }
    if (k === 'addon') dr.addons = t.checked ? [...new Set([...dr.addons, t.dataset.id])] : dr.addons.filter((x) => x !== t.dataset.id);
    else if (k === 'row') {
      if (t.dataset.f === 'price') t.value = t.value.replace(/\D/g, '').slice(0, 6);
      dr.list[+t.dataset.i][t.dataset.f] = t.value;
    } else {
      if (k === 'price' || k === 'old') t.value = t.value.replace(/\D/g, '').slice(0, 7);
      dr[k] = t.value;
    }
    a.saved = 0;
    const bar = $('#adm-act');
    if (bar) bar.innerHTML = admBarHtml();
  }
  function admBarHtml() {
    const a = ui.op.adm;
    const dirty = admDirty();
    const isDish = a.sec === 'dishes';
    if (a.confirm === 'delete') {
      return `<p>Удалить «${esc(dish(a.sel).name)}»? Блюдо пропадёт из меню и из корзин клиентов. В уже сделанных заказах оно останется.</p>
        <button type="button" class="obtn obtn-bad" data-oact="adm-del-yes">Да, удалить</button><button type="button" class="obtn obtn-quiet" data-oact="adm-keep">Оставить</button>`;
    }
    if (a.confirm === 'leave') {
      return `<p>Изменения не сохранены. Что с ними сделать?</p>
        <button type="button" class="obtn obtn-main" data-oact="adm-leave-save">Сохранить</button><button type="button" class="obtn obtn-quiet" data-oact="adm-leave-drop">Не сохранять</button><button type="button" class="obtn obtn-quiet" data-oact="adm-keep">Остаться</button>`;
    }
    const note = a.err.all ? `<p class="bad" role="alert">${a.err.all}</p>` : !dirty && a.saved ? `<p class="ok" role="status">${a.note}</p>` : '';
    return `${note}<button type="button" class="obtn obtn-main" data-oact="adm-save" ${dirty ? '' : 'disabled'}>${isDish && a.sel === 'new' ? 'Добавить в меню' : 'Сохранить'}</button>
      ${dirty ? '<button type="button" class="obtn obtn-quiet" data-oact="adm-reset">Отменить изменения</button>' : ''}
      ${isDish && a.sel !== 'new' ? '<button type="button" class="obtn obtn-bad" data-oact="adm-del">Удалить</button>' : ''}`;
  }
  function admRows() {
    const a = ui.op.adm;
    const m = state.menu;
    const q = a.q.trim().toLowerCase();
    const rowHtml = (d) => {
      const tags = [d.out && '<span class="otag cancelled">Закончилось</span>', d.hidden && '<span class="otag">Скрыто</span>', m.hero === d.id && '<span class="otag new">Советуем</span>'].filter(Boolean).join('');
      return `<div class="adm-row ${d.hidden ? 'is-hidden' : ''}" ${d.id === a.sel ? 'aria-current="true"' : ''}>
        <button type="button" class="adm-main" data-oact="adm-sel" data-id="${d.id}">
          ${d.img || d.seed ? `<img class="adm-th" src="${pic(d, true)}" alt="" width="48" height="48" loading="lazy">` : `<span class="adm-th none">${I.photo}</span>`}
          <span class="t"><b>${esc(d.name)}</b><small>${money(d.price)}${d.meta ? ' · ' + esc(d.meta) : ''}</small>${tags ? `<span class="tags">${tags}</span>` : ''}</span>
        </button>
        <button type="button" class="adm-stop" role="switch" aria-checked="${!d.out}" aria-label="В наличии: ${esc(d.name)}" title="В наличии сегодня" data-oact="adm-stock" data-id="${d.id}"><i class="osw" aria-hidden="true"></i></button>
      </div>`;
    };
    let h = a.sel === 'new' ? `<div class="adm-row" aria-current="true"><span class="adm-main"><span class="adm-th none">${I.plus}</span><span class="t"><b>Новое блюдо</b><small>Ещё не сохранено</small></span></span></div>` : '';
    const list = m.dishes.filter((d) => !q || d.name.toLowerCase().includes(q));
    if (!list.length) return h + `<p class="adm-none">${q ? `По запросу «${esc(a.q.trim())}» блюд нет.` : 'В меню пока нет блюд. Нажмите «Добавить блюдо».'}</p>`;
    m.categories.forEach((c) => {
      const arr = list.filter((d) => d.cat === c.id);
      if (arr.length) h += `<h2>${esc(c.name)} · ${arr.length}</h2>${arr.map(rowHtml).join('')}`;
    });
    return h;
  }
  function admDishForm() {
    const a = ui.op.adm;
    const dr = a.draft;
    const e = a.err;
    const m = state.menu;
    const field = (key, label, o = {}) => `<label class="ofield ${e[key] ? 'bad' : ''} ${o.cls || ''}"><span>${label}</span>${o.area
      ? `<textarea data-adm="${key}" placeholder="${o.ph || ''}">${esc(dr[key])}</textarea>`
      : `<input type="text" data-adm="${key}" value="${esc(dr[key])}" placeholder="${o.ph || ''}" ${o.num ? 'inputmode="numeric"' : ''} autocomplete="off">`}${e[key] ? `<small class="oerr" role="alert">${e[key]}</small>` : o.hint ? `<small class="ohint">${o.hint}</small>` : ''}</label>`;
    const sw = (key, on, title, sub) => `<button type="button" class="orow" role="switch" aria-checked="${on}" data-oact="adm-toggle" data-id="${key}"><span><b>${title}</b><small>${sub}</small></span><i class="osw" aria-hidden="true"></i></button>`;
    const src = dr.img || (dr.seed ? `img/${dr.id}.jpg` : '');
    const hero = dish(m.hero);
    const heroSub = dr.hero ? 'Большая карточка вверху меню. Такое блюдо одно.' : hero && hero.id !== dr.id ? `Большая карточка вверху меню. Сейчас там «${esc(hero.name)}» — включите, и заменим.` : 'Большая карточка вверху меню. Сейчас там пусто.';
    return `<div class="op-d-scroll adm-form">
      <div class="op-d-head"><h2>${dr.id === 'new' ? 'Новое блюдо' : esc(dish(dr.id).name)}</h2></div>
      <div class="adm-grid">
        <div class="adm-photo">
          <div class="ph ${src ? 'has' : ''}">${src ? `<img src="${src}" alt="Фото блюда">` : `<span>${I.photo}Фото пока нет.<br>Перетащите файл сюда</span>`}</div>
          <div class="adm-photo-act"><label class="obtn obtn-quiet obtn-s adm-file">${src ? 'Заменить' : 'Загрузить фото'}<input type="file" class="vh" accept="image/*" data-adm="file"></label>${src ? '<button type="button" class="obtn obtn-quiet obtn-s" data-oact="adm-photo-off">Убрать</button>' : ''}</div>
          ${e.photo ? `<small class="oerr" role="alert">${e.photo}</small>` : '<small class="ohint">JPG или PNG, блюдо по центру кадра.</small>'}
        </div>
        <div class="adm-fields">
          ${field('name', 'Название', { ph: 'Например: Филадельфия' })}
          <label class="ofield ${e.cat ? 'bad' : ''}"><span>Категория</span><select data-adm="cat">${m.categories.map((c) => `<option value="${c.id}" ${c.id === dr.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${e.cat ? `<small class="oerr" role="alert">${e.cat}</small>` : ''}</label>
          ${field('desc', 'Описание', { area: true, ph: 'Из чего блюдо и на сколько человек' })}
        </div>
      </div>
      <div class="adm-three">
        ${field('meta', 'Порция', { ph: '8 шт · 260 г' })}
        ${field('price', 'Цена, ₸', { num: true, ph: '0' })}
        ${field('old', 'Цена до скидки, ₸', { num: true, ph: 'Нет скидки', hint: 'Покажем зачёркнутой рядом с ценой.' })}
      </div>
      <h3>Показ в приложении</h3>
      ${sw('out', !dr.out, 'В наличии сегодня', 'Выключите, когда блюдо закончилось: в меню останется, но заказать нельзя.')}
      ${sw('hidden', !dr.hidden, 'Показывать в меню', 'Выключите, чтобы убрать блюдо из меню, не удаляя его.')}
      ${sw('hero', dr.hero, 'Сегодня советуем', heroSub)}
      <h3>Добавки к блюду</h3>
      ${m.addons.length ? `<div class="ochecks">${m.addons.map((x) => `<label class="ocheck"><input type="checkbox" data-adm="addon" data-id="${x.id}" ${dr.addons.includes(x.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${x.price ? '+' + money(x.price) : 'бесплатно'}</em></label>`).join('')}</div>` : '<p class="ohint">Добавок пока нет.</p>'}
      <button type="button" class="olink" data-oact="adm-sec" data-id="addons">Изменить список добавок и цены</button>
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }
  function admListForm() {
    const a = ui.op.adm;
    const m = state.menu;
    const e = a.err;
    const add = a.sec === 'addons';
    const n = a.draft.list.length;
    const rows = a.draft.list.map((x, i) => {
      const cnt = add ? m.dishes.filter((d) => (d.addons || []).includes(x.id)).length : m.dishes.filter((d) => d.cat === x.id).length;
      const isNew = !(add ? m.addons : m.categories).some((y) => y.id === x.id);
      const cntText = isNew ? (add ? 'добавим ко всем блюдам' : 'новая') : add ? (cnt ? 'в ' + cnt + ' ' + plural(cnt, 'блюде', 'блюдах', 'блюдах') : 'нигде не предлагается') : cnt ? cnt + ' ' + plural(cnt, 'блюдо', 'блюда', 'блюд') : 'пустая';
      const nm = esc(x.name.trim()) || 'строка ' + (i + 1);
      return `<div class="adm-line ${add ? '' : 'cat'}">
        ${add ? '' : `<span class="adm-ord"><button type="button" class="oib" data-oact="adm-row-up" data-i="${i}" aria-label="Выше: ${nm}" ${i ? '' : 'disabled'}>${I.up}</button><button type="button" class="oib" data-oact="adm-row-down" data-i="${i}" aria-label="Ниже: ${nm}" ${i < n - 1 ? '' : 'disabled'}>${I.down}</button></span>`}
        <label class="ofield ${e['n' + i] ? 'bad' : ''}"><span class="vh">Название</span><input type="text" data-adm="row" data-i="${i}" data-f="name" value="${esc(x.name)}" placeholder="${add ? 'Например: Соевый соус' : 'Например: Горячее'}" autocomplete="off"></label>
        ${add ? `<label class="ofield ${e['p' + i] ? 'bad' : ''}"><span class="vh">Цена, ₸</span><input type="text" data-adm="row" data-i="${i}" data-f="price" value="${esc(x.price)}" placeholder="0" inputmode="numeric" autocomplete="off"></label>` : ''}
        <span class="adm-cnt">${cntText}</span>
        <button type="button" class="oib bad" data-oact="adm-row-del" data-i="${i}" aria-label="Удалить: ${nm}" ${!add && cnt ? 'disabled' : ''}>${I.trash}</button>
      </div>`;
    }).join('');
    return `<div class="op-d-scroll adm-table">
      <div class="op-d-head"><h2>${add ? 'Добавки' : 'Категории'}</h2></div>
      <p class="ohint lead">${add
        ? 'Соусы, имбирь и всё, что клиент докладывает к блюду. К каким блюдам предлагать добавку, отмечается в карточке блюда.'
        : 'Разделы меню в том порядке, в каком их видит клиент. Категорию с блюдами удалить нельзя: сначала перенесите блюда в другую.'}</p>
      ${n ? `<div class="adm-line head ${add ? '' : 'cat'}">${add ? '' : '<span>Порядок</span>'}<span>Название</span>${add ? '<span>Цена, ₸</span>' : ''}<span class="adm-cnt">${add ? 'Где предлагается' : 'Блюд'}</span><span></span></div>` : ''}
      ${rows || `<p class="adm-none">${add ? 'Добавок пока нет.' : 'Категорий пока нет.'}</p>`}
      <button type="button" class="obtn obtn-quiet obtn-s adm-addrow" data-oact="adm-row-add">${I.plus}${add ? 'Добавить добавку' : 'Добавить категорию'}</button>
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }
  function admBody() {
    const a = ui.op.adm;
    const seg = (id, label) => `<button type="button" data-oact="adm-sec" data-id="${id}" aria-pressed="${a.sec === id}">${label}</button>`;
    const bar = `<div class="adm-bar"><div class="op-tabs adm-seg" role="group" aria-label="Что редактировать">${seg('dishes', 'Блюда')}${seg('addons', 'Добавки')}${seg('cats', 'Категории')}</div>${a.sec === 'dishes' ? `<button type="button" class="obtn obtn-quiet obtn-s" data-oact="adm-new">${I.plus}Добавить блюдо</button>` : ''}</div>`;
    if (a.sec !== 'dishes') return `${bar}<div class="op-body one"><section class="op-detail" aria-label="${a.sec === 'addons' ? 'Добавки' : 'Категории'}">${admListForm()}</section></div>`;
    return `${bar}<div class="op-body adm">
        <nav class="op-list" aria-label="Блюда"><label class="adm-search">${I.search}<input type="search" data-adm="q" value="${esc(a.q)}" placeholder="Найти блюдо" aria-label="Найти блюдо" autocomplete="off"></label><p class="adm-colhead" aria-hidden="true"><span>Блюдо</span><span>В наличии</span></p><div id="adm-rows">${admRows()}</div></nav>
        <section class="op-detail" aria-label="Блюдо">${a.draft ? admDishForm() : '<p class="op-empty">В меню пока нет блюд. Нажмите «Добавить блюдо».</p>'}</section>
      </div>`;
  }

  const selOrder = () => state.orders.find((o) => o.id === ui.op.sel);
  const OACT = {
    sel: (el) => { ui.op.sel = el.dataset.id; ui.op.pane = 'detail'; ui.op.confirm = false; ui.op.courier = null; renderOp(); },
    list: () => {
      if (ui.op.tab === 'menu') { admLeave(() => { if (ui.op.adm.sel === 'new') admOpenSec('dishes'); ui.op.pane = 'list'; renderOp(); }); return; }
      ui.op.pane = 'list';
      renderOp();
    },
    tab: (el) => {
      const id = el.dataset.id;
      if (id === ui.op.tab) return;
      const open = () => { ui.op.tab = id; ui.op.pane = 'list'; if (id === 'menu') admOpenSec('dishes'); renderOp(); };
      if (ui.op.tab === 'menu') admLeave(open); else open();
    },
    'adm-sec': (el) => {
      const id = el.dataset.id;
      if (id === ui.op.adm.sec) return;
      admLeave(() => { admOpenSec(id); ui.op.pane = 'list'; renderOp(); });
    },
    'adm-sel': (el) => {
      const id = el.dataset.id;
      if (id === ui.op.adm.sel) { ui.op.pane = 'detail'; renderOp(); return; }
      admLeave(() => { admOpenDish(id); ui.op.pane = 'detail'; renderOp(); });
    },
    'adm-new': () => admLeave(() => {
      admOpenDish('new');
      ui.op.pane = 'detail';
      renderOp();
      const n = $('#op [data-adm="name"]');
      if (n) n.focus();
    }),
    'adm-stock': (el) => {
      const d = dish(el.dataset.id);
      const a = ui.op.adm;
      d.out = !d.out;
      if (a.draft && a.draft.id === d.id) { const b = JSON.parse(a.base); b.out = d.out; a.base = JSON.stringify(b); a.draft.out = d.out; }
      admSync();
      renderOp();
    },
    'adm-toggle': (el) => { const a = ui.op.adm; a.draft[el.dataset.id] = !a.draft[el.dataset.id]; a.saved = 0; renderOp(); },
    'adm-photo-off': () => { const a = ui.op.adm; a.draft.img = ''; a.draft.seed = false; delete a.err.photo; a.saved = 0; renderOp(); },
    'adm-save': () => { if (ui.op.adm.sec === 'dishes') admSaveDish(); else admSaveList(); },
    'adm-reset': () => {
      const a = ui.op.adm;
      if (a.sec !== 'dishes') admOpenSec(a.sec);
      else if (a.sel === 'new') { admOpenSec('dishes'); ui.op.pane = 'list'; } else admOpenDish(a.sel);
      renderOp();
    },
    'adm-del': () => { ui.op.adm.confirm = 'delete'; renderOp(); },
    'adm-del-yes': () => admDeleteDish(),
    'adm-keep': () => { Object.assign(ui.op.adm, { confirm: null, next: null }); renderOp(); },
    'adm-leave-save': () => {
      const a = ui.op.adm;
      const next = a.next;
      const ok = a.sec === 'dishes' ? admSaveDish() : admSaveList();
      if (ok && next) next();
    },
    'adm-leave-drop': () => {
      const a = ui.op.adm;
      const next = a.next;
      Object.assign(a, { confirm: null, next: null, draft: null, base: '', err: {} });
      if (next) next();
    },
    'adm-row-add': () => {
      const a = ui.op.adm;
      const id = (a.sec === 'addons' ? 'a' : 'c') + Date.now().toString(36);
      a.draft.list.push(a.sec === 'addons' ? { id, name: '', price: '' } : { id, name: '' });
      a.saved = 0;
      renderOp();
      const inp = $(`#op [data-adm="row"][data-i="${a.draft.list.length - 1}"][data-f="name"]`);
      if (inp) inp.focus();
    },
    'adm-row-del': (el) => { const a = ui.op.adm; a.draft.list.splice(+el.dataset.i, 1); a.err = {}; a.saved = 0; renderOp(); },
    'adm-row-up': (el) => { const l = ui.op.adm.draft.list; const i = +el.dataset.i; [l[i - 1], l[i]] = [l[i], l[i - 1]]; ui.op.adm.err = {}; renderOp(); },
    'adm-row-down': (el) => { const l = ui.op.adm.draft.list; const i = +el.dataset.i; [l[i + 1], l[i]] = [l[i], l[i + 1]]; ui.op.adm.err = {}; renderOp(); },
    phone: () => setView('client'),
    accept: () => setStatus(selOrder(), 'cooking'),
    ready: () => setStatus(selOrder(), 'ready'),
    courier: (el) => { ui.op.courier = el.dataset.id; renderOp(); },
    send: () => { const o = selOrder(); o.courier = ui.op.courier; ui.op.courier = null; setStatus(o, 'onway'); },
    done: () => setStatus(selOrder(), 'done'),
    cancel: () => { ui.op.confirm = true; renderOp(); },
    'cancel-no': () => { ui.op.confirm = false; renderOp(); },
    'cancel-yes': () => { ui.op.confirm = false; setStatus(selOrder(), 'cancelled'); }
  };

  /* ---------- Сцена ---------- */
  const stage = $('#stage');
  function setView(v) {
    stage.dataset.view = v;
    document.querySelectorAll('.stage-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    if (v === 'operator') { ui.op.pane = 'list'; renderOp(); }
  }
  function operatorVisible() {
    return getComputedStyle($('.device-tablet')).display !== 'none';
  }
  function fit() {
    const bar = $('.stage-bar');
    const barH = bar.offsetHeight;
    const s = Math.max(0.5, Math.min(1, (window.innerHeight - barH - 66) / 864));
    document.documentElement.style.setProperty('--s', s.toFixed(3));
  }

  /* Без оператора (телефон заказчика) заказ идёт по статусам сам. */
  const AUTO = { new: ['cooking', 5000], cooking: ['ready', 9000], ready: ['onway', 4000], onway: ['done', 10000] };
  let ticks = 0;
  function tick() {
    ticks += 1;
    $('#clock').textContent = hhmm(Date.now());
    const rs = $('#resend');
    if (rs) rs.innerHTML = resendHtml();
    if (!operatorVisible()) {
      const now = Date.now();
      myOrders().filter(isLive).forEach((o) => {
        const [next, ms] = AUTO[o.status];
        if (now - o.t[o.status] < ms) return;
        if (next === 'onway' && o.mode === 'pickup') { setStatus(o, 'done'); return; }
        if (next === 'onway') o.courier = COURIERS[0];
        setStatus(o, next);
      });
    }
    if (ticks % 20 === 0 && operatorVisible() && ui.op.tab !== 'menu') renderOp();
  }

  /* ---------- События ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) { if (!a.disabled && ACT[a.dataset.act]) ACT[a.dataset.act](a, e); return; }
    const o = e.target.closest('[data-oact]');
    if (o) { if (!o.disabled && OACT[o.dataset.oact]) OACT[o.dataset.oact](o); return; }
    const sw = e.target.closest('.stage-switch button');
    if (sw) setView(sw.dataset.view);
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.in && IN[t.dataset.in]) IN[t.dataset.in](t, e);
    else if (t.dataset.adm) admInput(t);
    else if (t.dataset.co) {
      state.co[t.dataset.co] = t.value;
      save();
      if (t.dataset.co === 'street') { const z = $('#zone'); if (z) z.innerHTML = zoneHtml(); }
    }
  });
  /* Фото блюда можно бросить файлом на рамку. */
  const dropZone = (e) => (e.target.closest ? e.target.closest('.adm-photo') : null);
  document.addEventListener('dragover', (e) => { const z = dropZone(e); if (z) { e.preventDefault(); z.classList.add('is-over'); } });
  document.addEventListener('dragleave', (e) => { const z = dropZone(e); if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-over'); });
  document.addEventListener('drop', (e) => { const z = dropZone(e); if (!z) return; e.preventDefault(); z.classList.remove('is-over'); admPhoto(e.dataTransfer.files[0]); });
  /* Карта: тянем пальцем или мышью, колесо и клавиши тоже работают. */
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest ? e.target.closest('#map') : null;
    if (!el || e.target.closest('button')) return;
    ui.map.drag = { id: e.pointerId, px: e.clientX, py: e.clientY, x: ui.map.x, y: ui.map.y, k: el.getBoundingClientRect().width / el.clientWidth || 1 };
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
    el.classList.add('is-drag');
  });
  document.addEventListener('pointermove', (e) => {
    const d = ui.map && ui.map.drag;
    if (!d || d.id !== e.pointerId) return;
    const z = zoomOf();
    mapMove(d.x - (e.clientX - d.px) / d.k / z, d.y - (e.clientY - d.py) / d.k / z);
  });
  const mapDrop = (e) => {
    const d = ui.map && ui.map.drag;
    if (!d || d.id !== e.pointerId) return;
    ui.map.drag = null;
    const el = $('#map');
    if (el) el.classList.remove('is-drag');
  };
  document.addEventListener('pointerup', mapDrop);
  document.addEventListener('pointercancel', mapDrop);
  let wheelAt = 0;
  document.addEventListener('wheel', (e) => {
    if (!e.target.closest || !e.target.closest('#map')) return;
    e.preventDefault();
    if (Date.now() - wheelAt < 320 || Math.abs(e.deltaY) < 4) return;
    wheelAt = Date.now();
    mapZoom(e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  document.addEventListener('keydown', (e) => {
    if (e.target.id === 'map') {
      const step = 40 / zoomOf();
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv) { e.preventDefault(); mapMove(ui.map.x + mv[0], ui.map.y + mv[1]); return; }
      if (e.key === '+' || e.key === '=') { mapZoom(1); return; }
      if (e.key === '-') { mapZoom(-1); return; }
    }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); ACT[e.target.dataset.enter](e.target, e); }
  });
  $('#sms').addEventListener('click', () => {
    const inp = $('[data-in="code"]');
    $('#sms').hidden = true;
    if (inp) { inp.value = ui.login.code; tryCode(ui.login.code); }
  });
  $('#reset').addEventListener('click', resetAll);
  window.addEventListener('resize', () => { fit(); if (ui.route.name === 'map') mapApply(); });
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    renderApp(true);
    renderOp();
  });

  fit();
  if (location.hash === '#operator' || location.hash === '#menu') setView('operator');
  if (location.hash === '#menu') { ui.op.tab = 'menu'; admOpenSec('dishes'); }
  renderApp();
  renderOp();
  tick();
  setInterval(tick, 1000);
})();
