/* Макет «Тондэмун»: приложение клиента и экран ресторана в одной странице.
   Всё хранится в браузере (localStorage), сервера нет. Оплата и SMS — имитация.
   Меню и цены — из действующего меню ресторана (data.js). Акции, баллы, второй ресторан,
   остатки, зона и цена доставки — примеры: их задаёт ресторан в админке.
   Структура данных (рестораны, остатки по ресторану, акции, баллы и их история) повторяет ту,
   что будет в базе готового приложения. */
(() => {
  'use strict';

  const KEY = 'tondemun-mock-v2';
  const SEED = window.MENU;
  const PLACE = window.PLACE;
  const COURIERS = ['Ерлан', 'Данияр', 'Айбек'];
  const OUT_ZONE = ['белкөл', 'белкол', 'тасбөгет', 'тасбогет'];
  const TABS = ['menu', 'orders', 'promos', 'profile'];
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const MAX_QTY = 20;

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');
  const money = (n) => num(n) + ' ₸';
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const pts = (n) => num(n) + ' ' + plural(Math.abs(n), 'балл', 'балла', 'баллов');
  const isoDay = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => isoDay(new Date());
  const dayText = (iso) => { const [, m, d] = iso.split('-'); return +d + ' ' + MONTHS[+m - 1]; };

  /* Меню живёт в состоянии: его меняет раздел «Меню» на экране ресторана. Оно одно на всю сеть. */
  const dish = (id) => state.menu.dishes.find((d) => d.id === id);
  const addon = (id) => state.menu.addons.find((a) => a.id === id);
  const shown = () => state.menu.dishes.filter((d) => !d.hidden);
  const catsOf = (sec) => { const list = shown(); return state.menu.categories.filter((c) => c.sec === sec && list.some((d) => d.cat === c.id)); };
  const secs = () => state.menu.sections.filter((s) => catsOf(s.id).length);
  const dishAddons = (d) => (d.addons || []).map(addon).filter(Boolean);
  const NOPH = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#26282B"/><g fill="none" stroke="#6A6D72" stroke-width="2.5" stroke-linecap="round"><circle cx="48" cy="48" r="20"/><circle cx="48" cy="48" r="11"/></g></svg>');
  /* img: 1 — фото из папки img/ (пришло с сайта ресторана), строка — фото, загруженное в админке. */
  const picSrc = (id, img, thumb) => (img === 1 ? `img/${id}${thumb ? '-t' : ''}.jpg` : img || '');
  const pic = (d, thumb) => (d && picSrc(d.id, d.img, thumb)) || NOPH;
  function seedMenu() {
    const m = JSON.parse(JSON.stringify(SEED));
    const all = m.addons.map((a) => a.id);
    m.dishes.forEach((d) => {
      d.meta = d.meta || '';
      d.desc = d.desc || '';
      d.vars = d.vars || [];
      d.hidden = false;
      d.addons = d.sauces ? [...all] : [];
      delete d.sauces;
      delete d.out;
    });
    return m;
  }
  const seedId = (name) => (SEED.dishes.find((d) => d.name === name) || SEED.dishes[0]).id;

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
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>'),
    star: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
    shop: svg('<path d="M4 10l1.5-5h13L20 10M5 10v10h14V10M4 10h16M10 20v-5h4v5"/>')
  };

  /* ---------- Состояние ---------- */
  function seedBranches() {
    return [
      { id: 'b1', name: 'Тондэмун на Жахаева', addr: PLACE.address, hours: 'Пн–сб 11:00–01:00, вс 12:00–01:00', phone: '+7 (776) 399-77-02', on: true, fee: 500, freeFrom: 7000 },
      { id: 'b2', name: 'Второй ресторан (пример)', addr: 'Айтеке би, 27', hours: 'Ежедневно 11:00–23:00', phone: '', on: true, fee: 500, freeFrom: 7000, example: true }
    ];
  }
  /* Остатки и стоп-лист у каждого ресторана свои. Нет записи — блюдо есть, количество не ограничено. */
  function seedStock() {
    return {
      b1: { [seedId('Сет Токио')]: { qty: 4 }, [seedId('Чизкейк')]: { qty: 2 }, [seedId('Урамаки с лососем')]: { out: true } },
      b2: { [seedId('Том ям с морепродуктами')]: { out: true }, [seedId('Филадельфия')]: { qty: 6 } }
    };
  }
  function seedPromos() {
    const end = new Date();
    end.setDate(end.getDate() + ((7 - end.getDay()) % 7 || 7));
    return [
      { id: 'p1', kind: 'dish', title: '', text: 'Скидка действует в приложении при доставке и самовывозе.', pct: 15, dish: seedId('Сет Токио'), cat: '', code: '', min: 0, until: isoDay(end), on: true, top: true, img: '' },
      { id: 'p2', kind: 'code', title: '−10% на первый заказ в приложении', text: 'Введите промокод в корзине или примените его сразу.', pct: 10, dish: '', cat: '', code: 'ТОНДЭМУН10', min: 0, until: '', on: true, top: false, img: '' },
      { id: 'p3', kind: 'info', title: 'Баллы за каждый заказ', text: 'Возвращаем баллами часть суммы. Баллами можно оплатить до 10% следующего заказа.', pct: 0, dish: '', cat: '', code: '', min: 0, until: '', on: true, top: false, img: '' }
    ];
  }
  const seedLoyalty = () => ({ on: true, earnPct: 5, payPct: 10, welcome: 1000 });
  function seedClients(now) {
    const day = 86400000;
    return {
      clients: [
        { id: 'k1', name: 'Айгерим', phone: '+7 (700) 000-10-48', points: 1240, example: true },
        { id: 'k2', name: 'Нурлан', phone: '+7 (700) 000-10-47', points: 380, example: true },
        { id: 'k3', name: 'Мадина', phone: '+7 (700) 000-10-46', points: 2115, example: true }
      ],
      ledger: [
        { id: 'l5', c: 'k1', ts: now - 2 * day, d: 240, why: 'Начислено за заказ № 1031' },
        { id: 'l4', c: 'k3', ts: now - 3 * day, d: -310, why: 'Оплата заказа № 1024' },
        { id: 'l3', c: 'k3', ts: now - 3 * day, d: 425, why: 'Начислено за заказ № 1024' },
        { id: 'l2', c: 'k2', ts: now - 5 * day, d: 380, why: 'Начислено за заказ № 1009' },
        { id: 'l1', c: 'k1', ts: now - 9 * day, d: 1000, why: 'Приветственные баллы' }
      ]
    };
  }

  function mkItems(list) {
    return list.map(([name, qty, adds = []]) => {
      const d = SEED.dishes.find((x) => x.name === name) || SEED.dishes[0];
      const ad = adds.map((n) => SEED.addons.find((x) => x.name === n)).filter(Boolean);
      const unitPrice = d.price + ad.reduce((s, a) => s + a.price, 0);
      return { id: d.id, v: 0, name: d.name, addons: ad.map((a) => a.name), raw: ad.map((a) => a.id), qty, sum: unitPrice * qty };
    });
  }

  function seedOrders(now) {
    const mk = (num, status, minsAgo, o) => {
      const items = mkItems(o.items);
      const subtotal = items.reduce((s, it) => s + it.sum, 0);
      const fee = o.mode === 'pickup' || subtotal >= 7000 ? 0 : 500;
      const t = { new: now - minsAgo * 60000 };
      if (status !== 'new') t.cooking = t.new + 60000;
      if (['ready', 'onway', 'done'].includes(status)) t.ready = t.new + 14 * 60000;
      if (['onway', 'done'].includes(status)) t.onway = t.new + 16 * 60000;
      if (status === 'done') t.done = t.new + 38 * 60000;
      return Object.assign({
        id: 'seed' + num, num, mine: false, branch: 'b1', client: null, status, t, items, cutlery: 2, subtotal, discount: 0, promo: null, fee, points: 0,
        total: subtotal + fee, when: 'asap', change: 'none', courier: null,
        addr: { street: '', apt: '', entrance: '', floor: '', comment: '' }
      }, o, { items });
    };
    return [
      mk(1048, 'cooking', 6, { client: 'k1', items: [['Филадельфия', 2], ['Гамбургер с сыром', 1, ['Соус сырный']]], mode: 'delivery', name: 'Айгерим', phone: '+7 (700) 000-10-48', pay: 'kaspi', paid: true, addr: { street: 'Коркыт Ата, 105', apt: '12', entrance: '2', floor: '4', comment: '' } }),
      mk(1047, 'onway', 27, { client: 'k2', items: [['Том ям с морепродуктами', 1], ['Багет чесночный с маслом', 2]], mode: 'delivery', name: 'Нурлан', phone: '+7 (700) 000-10-47', pay: 'cash', paid: false, change: '10000', courier: 'Данияр', addr: { street: 'Желтоксан, 40', apt: '', entrance: '', floor: '', comment: 'Частный дом, синие ворота' } }),
      mk(1046, 'done', 74, { client: 'k3', items: [['Теплый салат с баклажанами', 2]], mode: 'pickup', name: 'Мадина', phone: '+7 (700) 000-10-46', pay: 'card', paid: true }),
      mk(1045, 'cooking', 9, { branch: 'b2', client: null, items: [['Мини пигоди с курицей', 3]], mode: 'pickup', name: 'Тимур', phone: '+7 (700) 000-10-45', pay: 'qr', paid: false })
    ];
  }

  function fresh() {
    const now = Date.now();
    const cl = seedClients(now);
    return {
      v: 2, user: null, cart: [], cutlery: 2, promo: null, usePts: false, addrSaved: false, lang: 'ru', branch: 'b1',
      co: { mode: 'delivery', street: '', apt: '', entrance: '', floor: '', comment: '', name: '', when: 'asap', pay: 'kaspi', change: 'none' },
      notif: { status: true, promo: true }, seq: 1049, orders: seedOrders(now), menu: seedMenu(),
      branches: seedBranches(), stock: seedStock(), promos: seedPromos(), loyalty: seedLoyalty(), clients: cl.clients, ledger: cl.ledger
    };
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 2 && Array.isArray(s.orders) && s.menu && Array.isArray(s.branches)) return s;
    } catch (e) { /* хранилище недоступно или повреждено — начинаем заново */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; /* без сохранения макет всё равно работает */ }
  }

  let state = load();
  const freshUi = () => ({
    route: { name: 'menu' }, stack: [], sec: '', sub: 'all', q: '',
    draft: null, promoErr: '', coErr: {}, langNote: false,
    login: { step: 'phone', phone: '', code: '', error: '', next: 'profile', resendAt: 0 },
    payTimer: 0, smsTimer: 0, toastTimer: 0, map: null,
    op: { sel: null, pane: 'list', confirm: false, courier: null, arrived: null, tab: 'orders', branch: 'b1',
      adm: { sec: 'dishes', sel: null, draft: null, base: '', err: {}, confirm: null, next: null, q: '', fsec: '', pq: '', only: false, saved: 0, note: '', last: {}, adj: { n: '', why: '' } } }
  });
  let ui = freshUi();

  /* ---------- Рестораны и остатки ---------- */
  const branches = () => state.branches.filter((b) => b.on);
  const br = (id) => state.branches.find((b) => b.id === id);
  const cur = () => br(state.branch) || branches()[0] || state.branches[0];
  const stk = (id, b = state.branch) => (state.stock[b] && state.stock[b][id]) || {};
  const leftOf = (id, b) => { const s = stk(id, b); return typeof s.qty === 'number' ? s.qty : null; };
  const soldOut = (id, b) => { const s = stk(id, b); return !!s.out || s.qty === 0; };
  const maxQty = (id) => { const l = leftOf(id); return l == null ? MAX_QTY : Math.min(MAX_QTY, l); };
  function setStk(id, b, patch) {
    const m = state.stock[b] || (state.stock[b] = {});
    const s = Object.assign({}, m[id], patch);
    if (typeof s.qty !== 'number') delete s.qty;
    if (!s.out) delete s.out;
    if (Object.keys(s).length) m[id] = s; else delete m[id];
  }

  /* ---------- Акции ---------- */
  const promoLive = (p) => p.on && (!p.until || p.until >= today()) && (p.kind !== 'dish' || (!!dish(p.dish) && !dish(p.dish).hidden)) && (p.kind !== 'cat' || state.menu.categories.some((c) => c.id === p.cat));
  const livePromos = () => state.promos.filter(promoLive);
  const promoFor = (d) => livePromos().filter((p) => p.pct > 0 && ((p.kind === 'dish' && p.dish === d.id) || (p.kind === 'cat' && p.cat === d.cat))).sort((a, b) => b.pct - a.pct)[0] || null;
  const codePromo = (code) => livePromos().find((p) => p.kind === 'code' && p.code && p.code.toUpperCase() === String(code || '').toUpperCase()) || null;
  function promoTitle(p) {
    if (p.title.trim()) return p.title.trim();
    if (p.kind === 'dish') { const d = dish(p.dish); return `−${p.pct}% на ${d ? '«' + d.name + '»' : 'блюдо'}`; }
    if (p.kind === 'cat') { const c = state.menu.categories.find((x) => x.id === p.cat); return `−${p.pct}% на ${c ? '«' + c.name + '»' : 'категорию'}`; }
    if (p.kind === 'code') return `−${p.pct}% по промокоду ${p.code}`;
    return 'Акция';
  }
  const promoUntil = (p) => (p.until ? 'До ' + dayText(p.until) : 'Без срока');

  /* ---------- Баллы ---------- */
  const me = () => (state.user ? state.clients.find((c) => c.id === state.user.id) || null : null);
  function addPts(clientId, delta, why) {
    const c = state.clients.find((x) => x.id === clientId);
    if (!c || !delta) return;
    c.points = Math.max(0, c.points + delta);
    state.ledger.unshift({ id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), c: c.id, ts: Date.now(), d: delta, why });
  }

  /* ---------- Расчёты ---------- */
  const basePrice = (d, v) => (v && d.vars && d.vars[v - 1] ? d.vars[v - 1].price : d.price);
  const cut = (p, pct) => (pct ? Math.round(p * (100 - pct) / 100) : p);
  const priceOf = (d, v) => { const p = promoFor(d); return cut(basePrice(d, v), p ? p.pct : 0); };
  const varLabel = (d, v) => (v && d.vars && d.vars[v - 1] ? d.vars[v - 1].label : d.vars && d.vars.length ? d.meta : '');
  const unit = (it) => priceOf(dish(it.id), it.v) + it.addons.reduce((s, a) => s + (addon(a) ? addon(a).price : 0), 0);
  const qtyOf = (id) => state.cart.reduce((s, it) => s + (it.id === id ? it.qty : 0), 0);
  function totals() {
    const b = cur();
    const sub = state.cart.reduce((s, it) => s + unit(it) * it.qty, 0);
    const count = state.cart.reduce((s, it) => s + it.qty, 0);
    const cp = state.promo ? codePromo(state.promo) : null;
    const codeOk = !!cp && sub >= (cp.min || 0);
    const discount = codeOk ? Math.round(sub * cp.pct / 100) : 0;
    const goods = sub - discount;
    /* freeFrom = 0 значит «порога нет»: доставка всегда стоит fee. */
    const fee = !count || state.co.mode === 'pickup' ? 0 : b.freeFrom && goods >= b.freeFrom ? 0 : b.fee;
    const L = state.loyalty;
    const c = me();
    const ptsMax = L.on && c ? Math.min(c.points, Math.floor(goods * L.payPct / 100)) : 0;
    const usePts = state.usePts ? ptsMax : 0;
    const total = goods + fee - usePts;
    const earn = L.on ? Math.floor((goods - usePts) * L.earnPct / 100) : 0;
    return { sub, count, cp, codeOk, discount, goods, fee, ptsMax, usePts, total, earn };
  }
  const isOut = (street) => OUT_ZONE.some((w) => street.toLowerCase().includes(w));
  const myOrders = () => state.orders.filter((o) => o.mine);
  const isLive = (o) => !['done', 'cancelled'].includes(o.status);
  const people = (n) => 'На ' + n + ' ' + (n === 1 ? 'человека' : 'человек');
  const feeText = () => { const b = cur(); return !b.fee ? 'Доставка бесплатная.' : b.freeFrom ? `Доставка ${money(b.fee)}, от ${money(b.freeFrom)} — бесплатно.` : `Доставка ${money(b.fee)}.`; };
  const pickupAt = (o) => { const b = br(o ? o.branch : state.branch) || cur(); return b.addr; };

  function addToCart(id, adds = [], qty = 1, v = 0) {
    const d = dish(id);
    if (!d || d.hidden || soldOut(id)) return 0;
    const room = maxQty(id) - qtyOf(id);
    const n = Math.min(qty, room);
    if (n <= 0) return 0;
    const vv = v && d.vars && d.vars[v - 1] ? v : 0;
    const a = adds.filter((x) => d.addons.includes(x) && addon(x)).sort();
    const key = id + '|' + vv + '|' + a.join(',');
    const it = state.cart.find((x) => x.key === key);
    if (it) it.qty += n; else state.cart.push({ key, id, v: vv, addons: a, qty: n });
    save();
    return n;
  }
  function changeQty(key, delta) {
    const it = state.cart.find((x) => x.key === key);
    if (!it) return;
    if (delta > 0 && qtyOf(it.id) >= maxQty(it.id)) return;
    it.qty += delta;
    if (it.qty <= 0) state.cart = state.cart.filter((x) => x !== it);
    save();
  }
  function decDish(id) {
    const it = [...state.cart].reverse().find((x) => x.id === id);
    if (it) changeQty(it.key, -1);
  }
  /* Корзина не должна обещать то, чего в выбранном ресторане нет или меньше, чем просят. */
  function fitCart() {
    const gone = [];
    const seen = {};
    state.cart = state.cart.filter((it) => {
      const d = dish(it.id);
      if (!d || d.hidden) return false;
      if (soldOut(it.id)) { gone.push(d.name); return false; }
      const room = maxQty(it.id) - (seen[it.id] || 0);
      if (room <= 0) { gone.push(d.name); return false; }
      if (it.qty > room) { it.qty = room; gone.push(d.name); }
      seen[it.id] = (seen[it.id] || 0) + it.qty;
      return true;
    });
    return [...new Set(gone)];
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
    /* Выбранный раздел должен остаться на виду в прокручиваемой строке. */
    view.querySelectorAll('.chips').forEach((n) => { const p = n.querySelector('[aria-pressed="true"]'); if (p) n.scrollLeft = Math.max(0, p.offsetLeft - 20 - (n.clientWidth - 40 - p.offsetWidth) / 2); });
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

  const stepper = (dec, inc, attr, val, n, name, full = false) =>
    `<span class="step"><button type="button" data-act="${dec}" data-${attr}="${esc(val)}" aria-label="Убрать одну: ${esc(name)}">${I.minus}</button><b>${n}</b><button type="button" data-act="${inc}" data-${attr}="${esc(val)}" aria-label="Добавить ещё: ${esc(name)}" ${full ? 'disabled' : ''}>${I.plus}</button></span>`;
  /* У блюда с размерами «+» открывает карточку: сначала надо выбрать размер. */
  const addBtn = (d) => `<button type="button" class="add" data-act="${d.vars.length ? 'dish' : 'add'}" data-id="${d.id}" aria-label="${d.vars.length ? 'Выбрать размер' : 'Добавить'}: ${esc(d.name)}">${I.plus}</button>`;
  const rowCtl = (d) => { const q = qtyOf(d.id); return soldOut(d.id) ? '' : q && !d.vars.length ? stepper('dec', 'add', 'id', d.id, q, d.name, q >= maxQty(d.id)) : addBtn(d); };
  const priceHtml = (d, v = 0) => { const p = promoFor(d); const from = !v && d.vars.length && d.vars.some((x) => x.price < d.price); const base = from ? Math.min(d.price, ...d.vars.map((x) => x.price)) : basePrice(d, v); return `${from ? 'от ' : ''}${money(cut(base, p ? p.pct : 0))}${p ? `<s>${money(base)}</s>` : ''}`; };
  const leftNote = (id) => { const l = leftOf(id); return l != null && l > 0 && l <= 5 ? `<span class="leftnote">Осталось ${l}</span>` : ''; };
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
    if (o.status === 'ready' && o.mode === 'pickup') return 'Ждём вас: ' + pickupAt(o);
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
    const L = state.loyalty;
    if (st === 'cancelled') {
      /* Отмена возвращает блюда на остаток и баллы клиенту. */
      o.items.forEach((it) => { const l = leftOf(it.id, o.branch); if (l != null && o.taken) setStk(it.id, o.branch, { qty: l + it.qty }); });
      if (o.client && o.points) addPts(o.client, o.points, 'Возврат баллов: заказ № ' + o.num + ' отменён');
      admStockEcho();
    }
    if (st === 'done' && o.client && L.on && !o.earned) {
      o.earned = Math.floor((o.subtotal - o.discount - (o.points || 0)) * L.earnPct / 100);
      addPts(o.client, o.earned, 'Начислено за заказ № ' + o.num);
    }
    save();
    if (o.mine && state.notif.status) {
      const pick = o.mode === 'pickup';
      const done = (pick ? 'Заказ выдан' : 'Заказ доставлен') + (o.earned ? '. Начислили ' + pts(o.earned) : '');
      const text = { cooking: 'Ресторан принял заказ', ready: pick ? 'Заказ готов, можно забирать' : '', onway: 'Курьер выехал', done, cancelled: 'Ресторан отменил заказ' }[st];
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
    const out = soldOut(d.id);
    const price = out
      ? '<span class="outnote">Закончилось на сегодня</span>'
      : `<span class="price">${priceHtml(d)}</span>${leftNote(d.id)}`;
    const sub = d.meta && d.desc ? d.meta + ' · ' + d.desc : d.meta || d.desc;
    return `<article class="row ${out ? 'out' : ''}">
      <button type="button" class="row-main" data-act="dish" data-id="${d.id}">
        <img class="row-ph" src="${pic(d, true)}" alt="" width="92" height="92" loading="lazy">
        <span class="row-txt"><b>${esc(d.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}${price}</span>
      </button>${rowCtl(d)}
    </article>`;
  }

  /* Карточка акции на главной и на экране «Акции». */
  function promoAct(p) {
    if (p.kind === 'dish' && dish(p.dish) && !dish(p.dish).hidden) return `data-act="dish" data-id="${p.dish}"`;
    if (p.kind === 'cat' && state.menu.categories.some((c) => c.id === p.cat)) return `data-act="open-cat" data-id="${p.cat}"`;
    return 'data-act="tab" data-to="promos"';
  }
  function promoImg(p, thumb) {
    if (p.img) return p.img;
    const d = p.kind === 'dish' ? dish(p.dish) : p.kind === 'cat' ? shown().find((x) => x.cat === p.cat && x.img) : null;
    return d && d.img ? pic(d, thumb) : '';
  }

  function menuBody() {
    const q = ui.q.trim().toLowerCase();
    if (q) {
      const found = shown().filter((d) => (d.name + ' ' + d.desc).toLowerCase().includes(q));
      return found.length
        ? `<h2>Нашлось: ${found.length}</h2>${found.slice(0, 60).map(row).join('')}${found.length > 60 ? '<p class="hint">Показали первые 60. Уточните запрос, чтобы найти быстрее.</p>' : ''}`
        : `<div class="empty">${I.search}<h2>Ничего не нашли</h2><p>По запросу «${esc(ui.q.trim())}» блюд нет. Попробуйте короче: «суп» или «ролл».</p></div>`;
    }
    const all = secs();
    if (!all.length) return `<div class="empty">${I.search}<h2>Меню пока пустое</h2><p>Ресторан ещё не добавил блюда. Загляните чуть позже.</p></div>`;
    if (!all.some((s) => s.id === ui.sec)) { ui.sec = all[0].id; ui.sub = 'all'; }
    const cl = catsOf(ui.sec);
    if (!cl.some((c) => c.id === ui.sub)) ui.sub = 'all';
    let h = state.intro ? '' : `<p class="intro"><span>Это макет. Меню и цены настоящие, акции и баллы — примеры.</span><button type="button" class="link" data-act="intro-ok">Понятно</button></p>`;
    const live = myOrders().find(isLive);
    const last = myOrders().find((o) => o.status === 'done');
    if (live) {
      h += `<button type="button" class="strip" data-act="status" data-id="${live.id}"><i class="dot"></i><span><b>${statusTitle(live)}</b><small>Заказ № ${live.num} · открыть</small></span>${I.right}</button>`;
    } else if (last) {
      h += `<section class="again"><small>В прошлый раз вы брали</small><div class="again-row"><div class="thumbs">${last.items.slice(0, 3).map((it) => `<img src="${pic(dish(it.id), true)}" alt="" width="44" height="44">`).join('')}</div>
        <button type="button" class="btn btn-primary btn-s" data-act="repeat" data-id="${last.id}">Повторить · ${money(last.subtotal)}</button></div></section>`;
    }
    if (ui.sec === all[0].id && ui.sub === 'all') {
      const d = dish(state.menu.hero);
      if (d && !d.hidden) {
        h += `<h2>Сегодня советуем</h2>
        <article class="hero ${d.name.split(' ').some((w) => w.length > 10) || d.name.length > 22 ? 'long' : ''}">
          <span class="ghost" aria-hidden="true">${esc(d.name.split(' ')[0])}</span>
          <h3>${esc(d.name)}</h3>${d.meta ? `<p class="meta">${esc(d.meta)}</p>` : ''}
          <span class="cost">${priceHtml(d)}</span>
          ${d.img ? `<img src="${pic(d)}" alt="" width="262" height="262">` : ''}
          <button type="button" class="hero-open" data-act="dish" data-id="${d.id}" aria-label="Открыть: ${esc(d.name)}"></button>
          ${soldOut(d.id) ? '<span class="hero-out">Закончилось на сегодня</span>' : rowCtl(d)}
        </article>`;
      }
      livePromos().filter((p) => p.top).slice(0, 2).forEach((p) => {
        const im = promoImg(p, true);
        h += `<button type="button" class="promo-card ${im ? '' : 'no-img'}" ${promoAct(p)}>
          <h3>${esc(promoTitle(p))}</h3><p>${promoUntil(p)}</p>
          ${im ? `<img src="${im}" alt="" width="164" height="116">` : ''}
        </button>`;
      });
    }
    const list = shown();
    cl.filter((c) => ui.sub === 'all' || c.id === ui.sub).forEach((c) => { h += `<h2>${esc(c.name)}</h2>${list.filter((x) => x.cat === c.id).map(row).join('')}`; });
    return h;
  }
  /* Второй ряд чипов: категории внутри выбранного раздела. */
  function subChips() {
    const cl = catsOf(ui.sec);
    if (ui.q.trim() || cl.length < 2) return '';
    const chip = (id, name) => `<button type="button" class="chip chip-s" data-act="sub" data-id="${id}" aria-pressed="${ui.sub === id}">${name}</button>`;
    return `<nav class="chips chips-sub" aria-label="Категории раздела">${chip('all', 'Все')}${cl.map((c) => chip(c.id, esc(c.name))).join('')}</nav>`;
  }

  const SCREENS = {
    menu() {
      const c = state.co;
      const hasAddr = state.addrSaved && c.street;
      const pick = c.mode === 'pickup';
      const all = secs();
      if (all.length && !all.some((s) => s.id === ui.sec)) { ui.sec = all[0].id; ui.sub = 'all'; }
      const chip = (id, name) => `<button type="button" class="chip" data-act="sec" data-id="${id}" aria-pressed="${ui.sec === id && !ui.q}">${name}</button>`;
      const many = branches().length > 1;
      return `<div class="scroll">
        <header class="home-top">
          <button type="button" class="where" data-act="go" data-to="address">
            <span class="lbl">${pick ? 'Заберу сам' : hasAddr ? 'Доставим на' : 'Куда привезти?'}</span>
            <b><span>${pick ? esc(pickupAt()) : hasAddr ? esc(c.street) : 'Указать адрес'}</span>${I.down}</b>
          </button>
          <span class="eta">${pick ? '20 мин' : '40 мин'}</span>
        </header>
        ${many ? `<button type="button" class="branch-row" data-act="go" data-to="branch">${I.shop}<span>Ресторан: <b>${esc(cur().name)}</b></span>${I.right}</button>` : ''}
        <label class="search">${I.search}<input type="search" data-in="q" placeholder="Найти блюдо" value="${esc(ui.q)}" aria-label="Поиск по меню" autocomplete="off" enterkeyhint="search"></label>
        <nav class="chips" aria-label="Разделы меню">${all.map((x) => chip(x.id, esc(x.name))).join('')}</nav>
        <div id="menu-sub">${subChips()}</div>
        <div id="menu-body">${menuBody()}</div>
      </div>`;
    },

    branch() {
      const item = (b) => `<button type="button" class="pay" role="radio" aria-checked="${b.id === cur().id}" data-act="branch" data-id="${b.id}"><i class="radio"></i><span><b>${esc(b.name)}</b><small>${esc(b.addr)}${b.hours ? ' · ' + esc(b.hours) : ''}</small></span></button>`;
      return `<div class="scroll">${topBar('Ресторан')}
        <p class="lead">Из какого ресторана готовим заказ. Остатки блюд и самовывоз считаются по нему.</p>
        <div role="radiogroup" aria-label="Ресторан">${branches().map(item).join('')}</div>
        <p class="hint">В готовом приложении ресторан для доставки подбирается сам по вашему адресу.</p>
      </div>`;
    },

    dish(r) {
      const d = dish(r.id);
      const dr = ui.draft;
      const out = soldOut(d.id);
      const ads = dishAddons(d);
      const p = promoFor(d);
      const vr = d.vars.length
        ? `<h2>Размер</h2><div class="seg ${d.vars.length > 1 ? 'seg-n' : ''}" role="group" aria-label="Размер">${[{ label: d.meta || 'Стандарт', price: d.price }, ...d.vars].map((x, i) => `<button type="button" data-act="var" data-id="${i}" aria-pressed="${dr.v === i}">${esc(x.label)} · ${money(cut(x.price, p ? p.pct : 0))}</button>`).join('')}</div>`
        : '';
      const opts = out || !ads.length ? '' : `<h2>Добавить к блюду</h2>${ads.map((a) => `<label class="opt"><input type="checkbox" data-in="addon" data-v="${a.id}" ${dr.addons.includes(a.id) ? 'checked' : ''}><span>${esc(a.name)}</span><em>${a.price ? '+' + money(a.price) : 'бесплатно'}</em></label>`).join('')}`;
      const l = leftOf(d.id);
      return `<div class="scroll">
        <div class="dish-ph"><img src="${pic(d)}" alt=""><button type="button" class="ib" data-act="back" aria-label="Назад в меню">${I.back}</button></div>
        <h1>${esc(d.name)}</h1>${d.meta && !d.vars.length ? `<p class="dish-meta">${esc(d.meta)}</p>` : ''}
        ${p ? `<p class="dish-old"><b>${money(priceOf(d, dr.v))}</b><s>${money(basePrice(d, dr.v))}</s><span>${esc(promoTitle(p))} · ${promoUntil(p).toLowerCase()}</span></p>` : ''}
        ${!out && l != null && l <= 5 ? `<p class="hint">Осталось ${l} — больше в этот заказ добавить не получится.</p>` : ''}
        ${d.desc ? `<p class="dish-desc">${esc(d.desc)}</p>` : ''}${vr}${opts}
      </div><div class="bar" id="dish-bar">${dishBar()}</div>`;
    },

    cart() {
      const t = totals();
      if (!t.count) {
        return `<div class="scroll">${topBar('Корзина')}<div class="empty">${I.bag}<h2>В корзине пусто</h2><p>Добавьте блюда из меню — они появятся здесь.</p><button type="button" class="btn btn-primary" data-act="tab" data-to="menu">Перейти в меню</button></div></div>`;
      }
      const lines = state.cart.map((it) => {
        const d = dish(it.id);
        const note = [varLabel(d, it.v), ...it.addons.map((a) => addon(a).name)].filter(Boolean).map(esc).join(', ');
        return `<div class="line"><img src="${pic(d, true)}" alt="" width="64" height="64"><span class="line-txt"><b>${esc(d.name)}</b>${note ? `<small>${note}</small>` : ''}<span class="price">${money(unit(it) * it.qty)}</span></span>${stepper('cdec', 'cinc', 'key', it.key, it.qty, d.name, qtyOf(it.id) >= maxQty(it.id))}</div>`;
      }).join('');
      const promo = state.promo
        ? `<div class="promo-on"><span>${esc(state.promo)}${t.cp ? ' · −' + t.cp.pct + '%' : ''}</span><button type="button" class="ib" data-act="promo-off" aria-label="Убрать промокод">${I.close}</button></div>${t.cp && !t.codeOk ? `<p class="hint">Промокод сработает от ${money(t.cp.min)}. Сейчас в корзине ${money(t.sub)}.</p>` : ''}${t.cp ? '' : '<p class="hint">Этот промокод больше не действует.</p>'}`
        : `<div class="promo-in"><input type="text" id="promo" placeholder="Промокод" aria-label="Промокод" autocomplete="off" autocapitalize="characters" data-enter="promo-apply"><button type="button" class="btn btn-quiet btn-s" data-act="promo-apply">Применить</button></div>${errLine(ui.promoErr)}`;
      const pick = state.co.mode === 'pickup';
      const b = cur();
      const hint = !pick && t.fee && b.freeFrom ? `<p class="hint">Ещё ${money(b.freeFrom - t.goods)} в заказе — и доставка бесплатная.</p>` : '';
      return `<div class="scroll">${topBar('Корзина')}${lines}
        <div class="util"><span><b>Приборы и палочки</b><small>${state.cutlery ? people(state.cutlery) : 'Не нужны'}</small></span>${stepper('cut-dec', 'cut-inc', 'id', 'cutlery', state.cutlery, 'приборы')}</div>
        ${promo}
        ${ptsBlock(t)}
        ${sumHtml(t)}${hint}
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
        ${ptsBlock(t)}
        ${sumHtml(t)}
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
        ${pick ? li(st(2), 'Готов к выдаче: ' + esc(pickupAt(o)), o.t.ready) : li(i >= 4 ? 'done' : i >= 2 ? 'now' : '', i === 2 ? 'Передаём курьеру' : 'В пути' + (o.courier ? ' · курьер ' + o.courier : ''), o.t.onway)}
        ${li(i >= 4 ? 'done' : '', pick ? 'Выдан' : 'Доставлен', o.t.done)}
      </ol>`;
      const addr = pick ? 'Самовывоз: ' + esc(pickupAt(o)) : esc(o.addr.street) + (o.addr.apt ? ', кв. ' + esc(o.addr.apt) : '');
      const actions = o.status === 'done' || cancelled
        ? `<button type="button" class="btn btn-primary" data-act="repeat" data-id="${o.id}">Повторить заказ</button><button type="button" class="btn btn-quiet" data-act="tab" data-to="menu">В меню</button>`
        : `<button type="button" class="btn btn-quiet" data-act="call">${I.phone}Позвонить в ресторан</button>`;
      return `<div class="scroll">${topBar('Заказ № ' + o.num)}
        <div class="st-head"><h1>${statusTitle(o)}</h1><p class="eta-big">${statusSub(o)}</p></div>
        ${steps}
        <h2>Что в заказе</h2>
        ${o.items.map((it) => `<div class="line"><img src="${pic(dish(it.id), true)}" alt="" width="64" height="64"><span class="line-txt"><b>${it.qty > 1 ? it.qty + ' × ' : ''}${esc(it.name)}</b>${it.addons.length ? `<small>${esc(it.addons.join(', '))}</small>` : ''}</span><span class="price">${money(it.sum)}</span></div>`).join('')}
        <dl class="kv"><div><dt>Куда</dt><dd>${addr}</dd></div><div><dt>Оплата</dt><dd>${payText(o)}${cancelled && o.paid ? '. Деньги возвращаем' : ''}</dd></div>${o.points ? `<div><dt>Баллами</dt><dd>−${money(o.points)}${cancelled ? '. Баллы вернули' : ''}</dd></div>` : ''}<div><dt>Итого</dt><dd><b>${money(o.total)}</b></dd></div>${o.earned ? `<div><dt>Начислено</dt><dd>+${pts(o.earned)}</dd></div>` : ''}</dl>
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
      const L = state.loyalty;
      const c = me();
      const card = (p) => {
        const im = promoImg(p, false);
        const title = `<h3>${esc(promoTitle(p))}</h3>`;
        const text = `<p>${p.until ? promoUntil(p) + '. ' : ''}${esc(p.text)}</p>`;
        if (p.kind === 'code') {
          const on = state.promo === p.code;
          return `<article class="offer offer-code">${title}${text}${p.min ? `<p>Для заказа от ${money(p.min)}.</p>` : ''}<span class="code">${esc(p.code)}</span><button type="button" class="btn btn-s" data-act="promo-take" data-id="${p.id}" ${on ? 'disabled' : ''}>${on ? 'Промокод применён' : 'Применить к корзине'}</button></article>`;
        }
        if (p.kind === 'info') return `<article class="offer offer-free">${title}${text}</article>`;
        const d = p.kind === 'dish' ? dish(p.dish) : null;
        const price = d ? `${money(priceOf(d, 0))} вместо ${money(d.price)}. ` : '';
        return `<article class="offer offer-set ${im ? '' : 'no-img'}">${title}<p>${p.until ? promoUntil(p) + '. ' : ''}${price}${esc(p.text)}</p>${im ? `<img src="${im}" alt="" width="220" height="176">` : ''}<button type="button" class="btn btn-s" ${promoAct(p)}>${p.kind === 'dish' ? 'Смотреть блюдо' : 'Смотреть блюда'}</button></article>`;
      };
      const list = livePromos();
      const bonus = !L.on ? '' : c
        ? `<button type="button" class="pts-card" data-act="go" data-to="points"><span><small>Ваши баллы</small><b>${num(c.points)}</b></span><span class="pts-go">История${I.right}</span></button>`
        : `<article class="offer offer-free"><h3>Баллы за заказы</h3><p>Возвращаем ${L.earnPct}% баллами. Ими можно оплатить до ${L.payPct}% следующего заказа.</p><button type="button" class="btn btn-s btn-quiet" data-act="login">Войти и копить</button></article>`;
      return `<div class="scroll"><header class="top"><h1>Акции</h1></header>
        ${bonus}
        ${list.length ? list.map(card).join('') : `<div class="empty">${I.promos}<h2>Сейчас акций нет</h2><p>Когда ресторан запустит новую, она появится здесь.</p></div>`}
        ${cur().fee && cur().freeFrom ? `<article class="offer offer-free"><h3>Доставка 0&nbsp;₸ от ${money(cur().freeFrom)}</h3><p>Если заказ меньше — ${money(cur().fee)} по городу.</p></article>` : ''}
      </div>`;
    },

    points() {
      const L = state.loyalty;
      const c = me();
      if (!c) return `<div class="scroll">${topBar('Баллы')}<div class="empty">${I.star}<h2>Войдите, чтобы копить баллы</h2><p>Баллы привязаны к номеру телефона.</p><button type="button" class="btn btn-primary" data-act="login">Войти</button></div></div>`;
      const rows = state.ledger.filter((x) => x.c === c.id).map((x) => `<div class="pts-line"><span><b>${esc(x.why)}</b><small>${new Date(x.ts).getDate()} ${MONTHS[new Date(x.ts).getMonth()]}, ${hhmm(x.ts)}</small></span><span class="${x.d > 0 ? 'plus' : 'minus'}">${x.d > 0 ? '+' : '−'}${num(Math.abs(x.d))}</span></div>`).join('');
      return `<div class="scroll">${topBar('Баллы')}
        <div class="pts-big"><small>На счёте</small><b>${num(c.points)}</b><span>1 балл = 1 ₸</span></div>
        <ul class="pts-rules"><li>За каждый заказ возвращаем ${L.earnPct}% баллами — после того как заказ доставлен.</li><li>Баллами можно оплатить до ${L.payPct}% стоимости блюд в заказе.</li><li>Если заказ отменён, списанные баллы возвращаются.</li></ul>
        <h2>История</h2>
        ${rows || '<p class="hint">Пока пусто. Баллы появятся после первого заказа.</p>'}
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
      /* Баллы — первое, что видно в профиле: счёт у вошедшего, правило и вход у гостя. */
      const L = state.loyalty;
      const bonus = !L.on ? '' : me()
        ? `<button type="button" class="pts-card" data-act="go" data-to="points"><span><small>Ваши баллы</small><b>${num(me().points)}</b><small>1 балл = 1 ₸ · до ${L.payPct}% заказа</small></span><span class="pts-go">История${I.right}</span></button>`
        : `<div class="pts-card pts-guest"><span><small>Баллы за заказы</small><b>${L.earnPct}%</b><small>Возвращаем баллами, ими можно оплатить до ${L.payPct}% следующего заказа. Счёт появится после входа.</small></span></div>`;
      return `<div class="scroll"><header class="top"><h1>Профиль</h1></header>${bonus}${head}
        ${branches().length > 1 ? `<div class="prow"><span><small>Ресторан</small><b>${esc(cur().name)}</b></span><button type="button" class="link" data-act="go" data-to="branch">Изменить</button></div>` : ''}
        <h2>Язык</h2>
        <div class="seg">${lang('ru', 'Русский')}${lang('kk', 'Қазақша')}</div>
        ${state.lang === 'kk' ? '<p class="hint">Казахский появится в готовом приложении. В макете тексты только на русском.</p>' : ''}
        <h2>Уведомления</h2>
        ${sw('status', 'Статус заказа', 'Принят, в пути, доставлен')}${sw('promo', 'Акции и скидки', 'Не чаще раза в неделю')}
        ${u ? '<div class="stack"><button type="button" class="btn btn-line" data-act="logout">Выйти</button></div>' : ''}
        <div class="demo"><p>Это макет. Меню и цены взяты из действующего меню ресторана, акции, баллы и второй ресторан — примеры.</p>
          <button type="button" class="btn btn-quiet btn-s only-mobile" data-act="to-operator">Показать экран ресторана</button>
          <button type="button" class="btn btn-quiet btn-s" data-act="reset">Начать макет заново</button>
        </div>
      </div>`;
    }
  };

  function dishBar() {
    const dr = ui.draft;
    const d = dish(dr.id);
    if (soldOut(d.id)) return '<button type="button" class="btn" disabled>Закончилось на сегодня</button>';
    const room = maxQty(d.id) - qtyOf(d.id);
    if (room <= 0) return '<button type="button" class="btn" disabled>В корзине уже всё, что осталось</button>';
    if (dr.qty > room) dr.qty = room;
    const sum = (priceOf(d, dr.v) + dr.addons.reduce((s, a) => s + (addon(a) ? addon(a).price : 0), 0)) * dr.qty;
    return `${stepper('dq-dec', 'dq-inc', 'id', d.id, dr.qty, d.name, dr.qty >= room)}<button type="button" class="btn btn-primary" data-act="draft-add">В корзину · ${money(sum)}</button>`;
  }

  /* Сумма заказа: одна и та же разбивка в корзине и на оплате. */
  function sumHtml(t) {
    const pick = state.co.mode === 'pickup';
    return `<div class="sum"><div><span>Блюда</span><span>${money(t.sub)}</span></div>
      ${t.discount ? `<div class="minus"><span>Скидка по промокоду</span><span>−${money(t.discount)}</span></div>` : ''}
      <div><span>${pick ? 'Самовывоз' : 'Доставка'}</span><span>${t.fee ? money(t.fee) : pick ? '0&nbsp;₸' : 'бесплатно'}</span></div>
      ${t.usePts ? `<div class="minus"><span>Оплата баллами<small>не больше ${state.loyalty.payPct}% стоимости блюд</small></span><span>−${money(t.usePts)}</span></div>` : t.ptsMax ? `<div class="soft"><span>Можно оплатить баллами<small>до ${state.loyalty.payPct}% стоимости блюд</small></span><span>до ${money(t.ptsMax)}</span></div>` : ''}
      <div class="total"><span>${t.usePts ? 'К оплате' : 'Итого'}</span><span>${money(t.total)}</span></div>
      ${t.earn && state.loyalty.on ? `<div class="earn"><span>Начислим после доставки</span><span>+${pts(t.earn)}</span></div>` : ''}</div>`;
  }
  /* Оплата баллами: тумблер списывает максимум — не больше доли заказа, заданной рестораном. */
  function ptsBlock(t) {
    const L = state.loyalty;
    if (!L.on || !t.count) return '';
    const c = me();
    if (!c) return `<p class="hint">Войдите при оформлении — за заказ начислим ${pts(t.earn)}.</p>`;
    if (!c.points) return '';
    const cap = Math.floor(t.goods * L.payPct / 100);
    return `<div class="util pts-util"><span><b>Списать ${pts(t.ptsMax)}</b><small>У вас ${num(c.points)}. Баллами можно оплатить до ${L.payPct}% стоимости блюд — в этом заказе до ${money(cap)}.</small></span><button type="button" class="sw" role="switch" aria-checked="${!!state.usePts}" aria-label="Списать баллы" data-act="use-pts" ${t.ptsMax ? '' : 'disabled'}></button></div>`;
  }

  function slots() {
    const t = new Date(Date.now() + 60 * 60000);
    t.setMinutes(t.getMinutes() <= 30 ? 30 : 60, 0, 0);
    return Array.from({ length: 6 }, (_, i) => hhmm(t.getTime() + i * 30 * 60000));
  }
  function zoneHtml() {
    const s = state.co.street.trim();
    if (s.length < 3) return '';
    if (isOut(s)) return `<div class="note bad" role="alert"><b>Сюда пока не возим</b>Можно забрать заказ самому: ${esc(pickupAt())}.<button type="button" class="btn btn-quiet btn-s" data-act="mode" data-id="pickup">Выбрать самовывоз</button></div>`;
    return `<p class="hint ok">Привезём за 35–45 минут. ${feeText()}</p>`;
  }
  function deliveryScreen(only) {
    const c = state.co;
    const e = ui.coErr;
    const pick = c.mode === 'pickup';
    const f = (key, label, ph = '', cls = '', extra = '') => `<label class="field ${cls} ${e[key] ? 'bad' : ''}"><span>${label}</span><input type="text" data-co="${key}" value="${esc(c[key])}" placeholder="${ph}" ${extra}></label>`;
    const sg = (v) => `<button type="button" class="chip" data-act="sugg" data-id="${esc(v)}">${v}</button>`;
    const where = pick
      ? `<div class="note"><b>Заберу сам: ${esc(pickupAt())}</b>${esc(cur().name)}${cur().hours ? ', ' + esc(cur().hours) : ''}. Заказ будет готов через 20 минут после подтверждения. За доставку платить не нужно.${branches().length > 1 ? '<button type="button" class="btn btn-quiet btn-s" data-act="go" data-to="branch">Выбрать другой ресторан</button>' : ''}</div>`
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
  /* Улицы, адреса и точка ресторана настоящие (OpenStreetMap), зона доставки условная. */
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
        <button type="button" class="btn btn-quiet" data-act="map-pickup">Заберу сам: ${esc(pickupAt())}</button>`;
    }
    const sub = !m.hit ? 'Подвиньте карту, чтобы булавка встала на дом или улицу.'
      : m.hit.house ? `Привезём за 35–45 минут. ${feeText()}`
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
      el.innerHTML = `<i>${I.msg}</i><span><b>Сообщения · сейчас</b><span>Тондэмун: код для входа ${l.code}</span></span>`;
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
    const phone = fmtPhone(l.phone);
    let c = state.clients.find((x) => x.phone === phone);
    if (!c) {
      c = { id: 'k' + Date.now().toString(36), name: state.co.name.trim(), phone, points: 0 };
      state.clients.unshift(c);
      if (state.loyalty.on && state.loyalty.welcome) addPts(c.id, state.loyalty.welcome, 'Приветственные баллы');
    }
    state.user = { id: c.id, phone };
    save();
    const next = l.next;
    ui.login = freshUi().login;
    if (next === 'delivery') go('delivery', {}, true);
    else { ui.route = ui.stack.pop() || { name: 'profile' }; renderApp(); toast('Вы вошли'); }
  }

  /* ---------- Оформление ---------- */
  function placeOrder(paid) {
    const lost = fitCart();
    if (lost.length || !state.cart.length) {
      save();
      ui.stack = [{ name: 'menu' }];
      ui.route = { name: 'cart' };
      renderApp();
      toast(lost.join(', ') + ' — столько уже нет. Проверьте корзину');
      return;
    }
    const t = totals();
    const c = state.co;
    const now = Date.now();
    const u = me();
    const items = state.cart.map((it) => { const d = dish(it.id); const vl = varLabel(d, it.v); return { id: it.id, v: it.v, name: d.name + (vl ? ', ' + vl : ''), addons: it.addons.map((a) => addon(a).name), raw: [...it.addons], qty: it.qty, sum: unit(it) * it.qty }; });
    const o = {
      id: 'o' + now, num: state.seq++, mine: true, branch: cur().id, client: u ? u.id : null, status: 'new', t: { new: now }, items, cutlery: state.cutlery,
      subtotal: t.sub, discount: t.discount, promo: t.codeOk ? state.promo : null, fee: t.fee, points: t.usePts, total: t.total, mode: c.mode, taken: true,
      addr: { street: c.street, apt: c.apt, entrance: c.entrance, floor: c.floor, comment: c.comment },
      name: c.name.trim(), phone: state.user.phone, when: c.when, pay: c.pay, change: c.pay === 'cash' ? c.change : 'none', paid, courier: null
    };
    /* Заказ сразу занимает блюда на остатке и списывает баллы. */
    items.forEach((it) => { const l = leftOf(it.id, o.branch); if (l != null) setStk(it.id, o.branch, { qty: Math.max(0, l - it.qty) }); });
    if (u) { if (o.points) addPts(u.id, -o.points, 'Оплата заказа № ' + o.num); if (o.name && !u.name) u.name = o.name; }
    admStockEcho();
    state.orders.unshift(o);
    state.cart = [];
    state.promo = null;
    state.usePts = false;
    if (c.mode === 'delivery') state.addrSaved = true;
    save();
    ui.stack = [{ name: 'orders' }];
    ui.route = { name: 'status', id: o.id };
    ui.op.branch = o.branch;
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
    o.items.forEach((it) => { if (addToCart(it.id, it.raw, it.qty, it.v) < it.qty) skipped.push(it.name); });
    ui.stack = [{ name: 'menu' }];
    ui.route = { name: 'cart' };
    renderApp();
    if (skipped.length) toast(skipped.join(', ') + ' — столько уже нет, остальное в корзине');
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
    sec: (el) => { ui.sec = el.dataset.id; ui.sub = 'all'; ui.q = ''; renderApp(true); $('#view .scroll').scrollTop = 0; },
    sub: (el) => {
      ui.sub = el.dataset.id;
      renderApp(true);
      const sc = $('#view .scroll');
      const top = $('#menu-body').getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 128;
      if (sc.scrollTop > top) sc.scrollTop = Math.max(0, top);
    },
    'open-cat': (el) => { const c = state.menu.categories.find((x) => x.id === el.dataset.id); if (!c) return; ui.sec = c.sec; ui.sub = c.id; ui.q = ''; tab('menu'); },
    branch: (el) => {
      state.branch = el.dataset.id;
      const lost = fitCart();
      save();
      back();
      toast(lost.length ? lost.join(', ') + ' — в этом ресторане столько нет, убрали из корзины' : 'Ресторан: ' + cur().name);
    },
    dish: (el) => { if (!dish(el.dataset.id)) return; ui.draft = { id: el.dataset.id, v: 0, qty: 1, addons: [] }; go('dish', { id: el.dataset.id }); },
    var: (el) => { ui.draft.v = +el.dataset.id; renderApp(true); },
    'use-pts': () => { state.usePts = !state.usePts; save(); renderApp(true); },
    add: (el) => { if (addToCart(el.dataset.id)) { renderApp(true); bump(); } else { renderApp(true); toast('Больше нет: это всё, что осталось'); } },
    dec: (el) => { decDish(el.dataset.id); renderApp(true); },
    'dq-inc': () => { ui.draft.qty = Math.min(maxQty(ui.draft.id) - qtyOf(ui.draft.id), ui.draft.qty + 1); $('#dish-bar').innerHTML = dishBar(); ($('#dish-bar [data-act="dq-inc"]:not([disabled])') || $('#dish-bar [data-act="dq-dec"]')).focus(); },
    'dq-dec': () => { ui.draft.qty = Math.max(1, ui.draft.qty - 1); $('#dish-bar').innerHTML = dishBar(); $('#dish-bar [data-act="dq-dec"]').focus(); },
    'draft-add': () => { addToCart(ui.draft.id, ui.draft.addons, ui.draft.qty, ui.draft.v); back(); bump(); },
    cinc: (el) => { changeQty(el.dataset.key, 1); renderApp(true); },
    cdec: (el) => { changeQty(el.dataset.key, -1); renderApp(true); },
    'cut-inc': () => { state.cutlery = Math.min(12, state.cutlery + 1); save(); renderApp(true); },
    'cut-dec': () => { state.cutlery = Math.max(0, state.cutlery - 1); save(); renderApp(true); },
    'promo-apply': () => {
      const v = ($('#promo').value || '').trim().toUpperCase();
      if (!v) ui.promoErr = 'Введите промокод.';
      else if (!codePromo(v)) ui.promoErr = 'Такого промокода нет или он уже закончился. Проверьте буквы и цифры.';
      else { state.promo = codePromo(v).code; ui.promoErr = ''; save(); }
      renderApp(true);
    },
    'promo-off': () => { state.promo = null; save(); renderApp(true); },
    'promo-take': (el) => { const p = state.promos.find((x) => x.id === el.dataset.id); if (!p) return; state.promo = p.code; save(); renderApp(true); toast(state.cart.length ? 'Промокод применён: −' + p.pct + '%' : 'Промокод применён. Скидка появится в корзине'); },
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
    q: (el) => { ui.q = el.value; $('#menu-body').innerHTML = menuBody(); $('#menu-sub').innerHTML = subChips(); document.querySelectorAll('.chips:not(.chips-sub) .chip').forEach((c) => c.setAttribute('aria-pressed', String(!ui.q && c.dataset.id === ui.sec))); },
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
    uname: (el) => { state.co.name = el.value; const c = me(); if (c) c.name = el.value.trim(); save(); }
  };

  /* ---------- Экран ресторана: заказы ---------- */
  const OP_LABEL = { new: 'Новый', cooking: 'Готовится', ready: 'Готов', onway: 'В пути', done: 'Выполнен', cancelled: 'Отменён' };
  const OP_TABS = [['orders', 'Заказы'], ['menu', 'Меню'], ['promos', 'Акции'], ['points', 'Баллы'], ['branches', 'Рестораны']];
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
      return `<div class="op-act"><p>Отменить заказ № ${o.num}? ${o.paid ? 'Клиент уже оплатил — деньги вернутся ему автоматически.' : 'Клиент увидит отмену в приложении.'}${o.points ? ' Списанные баллы вернутся.' : ''}</p>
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
    const addr = pick ? 'Самовывоз, ' + esc(pickupAt(o)) : esc(a.street) + (a.apt ? ', кв. ' + esc(a.apt) : '');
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
          ${o.points ? `<tr><td></td><td>Оплачено баллами</td><td>−${money(o.points)}</td></tr>` : ''}
          <tr class="tot"><td></td><td>${o.points ? 'К оплате' : 'Итого'}</td><td>${money(o.total)}</td></tr>
          ${o.earned ? `<tr><td></td><td>Начислено клиенту</td><td>+${pts(o.earned)}</td></tr>` : ''}
        </tfoot>
      </table>
    </div>${opActions(o)}`;
  }

  function renderOp() {
    const op = $('#op');
    const act = document.activeElement;
    const s = act && op.contains(act) && act.dataset ? sig(act) : null;
    const p = ui.op;
    if (!br(p.branch)) p.branch = state.branches[0].id;
    const adm = p.tab !== 'orders';
    const was = { k: op.dataset.k, tab: op.dataset.tab, list: ($('.op-list', op) || {}).scrollTop || 0, det: ($('.op-detail', op) || {}).scrollTop || 0 };
    const all = state.orders.filter((o) => o.branch === p.branch);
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
    const fresh = state.orders.filter((o) => o.status === 'new').length;
    const tabBtn = ([id, label]) => `<button type="button" data-oact="tab" data-id="${id}" aria-pressed="${p.tab === id}">${label}${id === 'orders' && fresh ? `<i class="badge" aria-label="новых: ${fresh}">${fresh}</i>` : ''}</button>`;
    const body = adm ? admBody() : `<div class="op-body">
        <nav class="op-list" aria-label="Очередь заказов">${list || '<p class="adm-none">Здесь появятся заказы этого ресторана.</p>'}</nav>
        <section class="op-detail" aria-label="Заказ">${sel ? opDetail(sel) : '<p class="op-empty">В этом ресторане заказов пока нет. Новый заказ появится здесь сам.</p>'}</section>
      </div>`;
    const pane = adm && ADM_SOLO.includes(p.adm.sec) ? 'solo' : p.pane === 'solo' ? 'list' : p.pane;
    const k = adm ? p.tab + '|' + p.adm.sec + '|' + p.adm.sel : 'orders|' + p.branch + '|' + p.sel;
    const title = { orders: 'Заказ', menu: p.adm.sel === 'new' ? 'Новое блюдо' : 'Блюдо', promos: 'Акция', points: 'Баллы', branches: 'Ресторан' }[p.tab];
    /* Ресторан выбирают там, где от него что-то зависит: в заказах и в наличии блюд. */
    const pickB = (p.tab === 'orders' || p.tab === 'menu') && state.branches.length > 1
      ? `<label class="op-branch"><span class="vh">Ресторан</span><select data-osel="branch">${state.branches.map((b) => `<option value="${b.id}" ${b.id === p.branch ? 'selected' : ''}>${esc(b.name)}${b.on ? '' : ' · выключен'}</option>`).join('')}</select></label>`
      : '';
    op.dataset.pane = pane;
    op.dataset.tab = p.tab;
    op.dataset.k = k;
    op.innerHTML = `<header class="op-top">
        <button type="button" class="op-back" data-oact="list" aria-label="К списку">${I.back}</button>
        <h1>${title}</h1>
        <div class="op-tabs" role="group" aria-label="Раздел">${OP_TABS.map(tabBtn).join('')}</div>
        ${pickB}
        <time>${hhmm(Date.now())}</time>
        <button type="button" class="op-tophone" data-oact="phone">К телефону</button>
      </header>${body}`;
    p.arrived = null;
    if (was.tab === p.tab) { const l = $('.op-list', op); if (l) l.scrollTop = was.list; }
    if (was.k === k) { const d = $('.op-detail', op); if (d) d.scrollTop = was.det; }
    refocus(op, s);
  }

  /* ---------- Админка: меню, остатки, акции, баллы, рестораны ---------- */
  const ADM_SOLO = ['addons', 'cats', 'secs', 'stock'];
  const ADM_ITEMS = ['dishes', 'promos', 'branches'];
  const ADM_NUMS = ['price', 'pct', 'min', 'earnPct', 'payPct', 'welcome', 'fee', 'freeFrom'];
  const PROMO_KINDS = [['dish', 'Скидка на блюдо', 'На блюдо'], ['cat', 'Скидка на категорию', 'На категорию'], ['code', 'Промокод', 'Промокод'], ['info', 'Объявление', 'Объявление']];
  const admDirty = () => { const a = ui.op.adm; return !!a.draft && JSON.stringify(a.draft) !== a.base; };
  const admSet = (o) => Object.assign(ui.op.adm, { err: {}, confirm: null, next: null }, o);
  /* Категории в порядке разделов; fsec — фильтр по разделу в списках админки. */
  const admCats = (all) => { const a = ui.op.adm; const m = state.menu; return m.sections.filter((s) => all || !a.fsec || s.id === a.fsec).flatMap((s) => m.categories.filter((c) => c.sec === s.id)); };
  const stockDraft = (id) => { const o = {}; state.branches.forEach((b) => { const s = id ? stk(id, b.id) : {}; o[b.id] = { out: !!s.out, qty: typeof s.qty === 'number' ? String(s.qty) : '' }; }); return o; };

  function admOpenDish(id) {
    const a = ui.op.adm;
    const m = state.menu;
    const d = id === 'new' ? null : dish(id);
    const dr = d
      ? { id: d.id, name: d.name, cat: d.cat, price: String(d.price), meta: d.meta || '', desc: d.desc || '', vars: (d.vars || []).map((v) => ({ label: v.label, price: String(v.price) })), hidden: !!d.hidden, hero: m.hero === d.id, img: d.img || '', addons: [...(d.addons || [])], stock: stockDraft(d.id) }
      : { id: 'new', name: '', cat: (admCats()[0] || m.categories[0] || {}).id || '', price: '', meta: '', desc: '', vars: [], hidden: false, hero: false, img: '', addons: [], stock: stockDraft(null) };
    admSet({ sec: 'dishes', sel: id, draft: dr, base: JSON.stringify(dr) });
    if (d) a.last.dishes = id;
  }
  function admOpenPromo(id) {
    const m = state.menu;
    const p = id === 'new' ? null : state.promos.find((x) => x.id === id);
    const dr = p
      ? { id: p.id, kind: p.kind, title: p.title, text: p.text, pct: p.pct ? String(p.pct) : '', dish: p.dish, cat: p.cat, code: p.code, min: p.min ? String(p.min) : '', until: p.until, on: p.on, top: p.top, img: p.img || '' }
      : { id: 'new', kind: 'dish', title: '', text: '', pct: '10', dish: (m.dishes[0] || {}).id || '', cat: (m.categories[0] || {}).id || '', code: '', min: '', until: '', on: true, top: false, img: '' };
    admSet({ sec: 'promos', sel: id, draft: dr, base: JSON.stringify(dr) });
    if (p) ui.op.adm.last.promos = id;
  }
  function admOpenPts(id) {
    const a = ui.op.adm;
    a.adj = { n: '', why: '' };
    if (id !== 'settings' && state.clients.some((c) => c.id === id)) { admSet({ sec: 'points', sel: id, draft: null, base: '' }); return; }
    const L = state.loyalty;
    const dr = { on: L.on, earnPct: String(L.earnPct), payPct: String(L.payPct), welcome: String(L.welcome) };
    admSet({ sec: 'points', sel: 'settings', draft: dr, base: JSON.stringify(dr) });
  }
  function admOpenBranch(id) {
    const b = id === 'new' ? null : br(id);
    const dr = b
      ? { id: b.id, name: b.name, addr: b.addr, hours: b.hours, phone: b.phone, fee: String(b.fee), freeFrom: b.freeFrom ? String(b.freeFrom) : '', on: b.on }
      : { id: 'new', name: '', addr: '', hours: '', phone: '', fee: '500', freeFrom: '7000', on: true };
    admSet({ sec: 'branches', sel: id, draft: dr, base: JSON.stringify(dr) });
    if (b) ui.op.adm.last.branches = id;
  }
  const admOpenItem = (id) => ({ dishes: admOpenDish, promos: admOpenPromo, points: admOpenPts, branches: admOpenBranch }[ui.op.adm.sec](id));
  function admOpenSec(sec) {
    const a = ui.op.adm;
    const m = state.menu;
    const none = () => admSet({ sec, sel: null, draft: null, base: '' });
    if (sec === 'dishes') { const d = dish(a.last.dishes) || m.dishes[0]; if (d) admOpenDish(d.id); else none(); return; }
    if (sec === 'promos') { const p = state.promos.find((x) => x.id === a.last.promos) || state.promos[0]; if (p) admOpenPromo(p.id); else none(); return; }
    if (sec === 'points') { admOpenPts('settings'); return; }
    if (sec === 'branches') { admOpenBranch((br(a.last.branches) || state.branches[0]).id); return; }
    if (sec === 'stock') { none(); return; }
    const list = sec === 'addons' ? m.addons.map((x) => ({ id: x.id, name: x.name, price: String(x.price) }))
      : sec === 'cats' ? m.categories.map((x) => ({ id: x.id, name: x.name, sec: x.sec }))
        : m.sections.map((x) => ({ id: x.id, name: x.name }));
    const dr = { list };
    admSet({ sec, sel: null, draft: dr, base: JSON.stringify(dr) });
  }
  /* Уйти с несохранённой правкой нельзя молча: сначала спросим. */
  function admLeave(fn) {
    const a = ui.op.adm;
    if (!admDirty()) { fn(); return; }
    a.confirm = 'leave';
    a.next = fn;
    renderOp();
  }
  /* После правки в админке корзина и открытые экраны телефона не должны ссылаться на то, чего уже нет. */
  function admSync() {
    if (!br(state.branch) || !br(state.branch).on) state.branch = (branches()[0] || state.branches[0]).id;
    state.cart = state.cart.filter((it) => { const d = dish(it.id); return d && !d.hidden; });
    const merged = [];
    state.cart.forEach((it) => {
      const d = dish(it.id);
      it.addons = it.addons.filter((x) => addon(x) && d.addons.includes(x));
      if (!d.vars[it.v - 1]) it.v = 0;
      it.key = it.id + '|' + it.v + '|' + it.addons.join(',');
      const same = merged.find((x) => x.key === it.key);
      if (same) same.qty += it.qty; else merged.push(it);
    });
    state.cart = merged;
    fitCart();
    if (!state.loyalty.on) state.usePts = false;
    const alive = (r) => r.name !== 'dish' || (dish(r.id) && !dish(r.id).hidden);
    ui.stack = ui.stack.filter(alive);
    if (!alive(ui.route)) ui.route = ui.stack.pop() || { name: 'menu' };
    if (ui.route.name === 'dish') {
      const d = dish(ui.route.id);
      ui.draft.addons = ui.draft.addons.filter((x) => addon(x) && d.addons.includes(x));
      if (!d.vars[ui.draft.v - 1]) ui.draft.v = 0;
    }
    const ok = save();
    renderApp(true);
    return ok;
  }
  /* Заказ или отмена поменяли остаток — открытая карточка блюда показывает свежие числа. */
  function admStockEcho() {
    const a = ui.op.adm;
    if (a.sec !== 'dishes' || !a.draft || a.draft.id === 'new') return;
    const now = stockDraft(a.draft.id);
    const base = JSON.parse(a.base);
    base.stock = now;
    a.base = JSON.stringify(base);
    a.draft.stock = JSON.parse(JSON.stringify(now));
  }
  function admSaved(note) {
    const a = ui.op.adm;
    a.saved = Date.now();
    a.note = note;
  }
  function admFail(e) {
    admSet({ err: e });
    renderOp();
    const bad = $('#op .ofield.bad input, #op .ofield.bad select, #op .ofield.bad textarea');
    if (bad) bad.focus();
    return false;
  }
  const PHOTO_FULL = 'Фото не поместилось в память макета, остальное сохранено. В готовой админке такого ограничения не будет.';

  function admSaveDish() {
    const a = ui.op.adm;
    const dr = a.draft;
    const m = state.menu;
    const e = {};
    const name = dr.name.trim();
    const price = parseInt(dr.price, 10) || 0;
    if (!name) e.name = 'Напишите название блюда.';
    if (!price) e.price = 'Укажите цену.';
    if (!m.categories.some((c) => c.id === dr.cat)) e.cat = 'Выберите категорию.';
    dr.vars.forEach((v, i) => { if (!v.label.trim()) e['vl' + i] = 1; if (!(parseInt(v.price, 10) > 0)) e['vp' + i] = 1; });
    if (dr.vars.some((v, i) => e['vl' + i] || e['vp' + i])) e.vars = 'У каждого размера нужны название и цена.';
    if (dr.vars.length && !dr.meta.trim()) e.meta = 'Назовите основной размер: например, «8 шт» или «1 л».';
    if (Object.keys(e).length) return admFail(e);
    const isNew = dr.id === 'new';
    const prev = isNew ? null : dish(dr.id);
    const d = { id: isNew ? 'd' + Date.now().toString(36) : dr.id, cat: dr.cat, name, meta: dr.meta.trim(), price, desc: dr.desc.trim(), vars: dr.vars.map((v) => ({ label: v.label.trim(), price: parseInt(v.price, 10) })), hidden: dr.hidden, addons: dr.addons.filter((x) => addon(x)) };
    if (dr.img) d.img = dr.img;
    if (isNew) m.dishes.push(d); else m.dishes[m.dishes.indexOf(prev)] = d;
    if (dr.hero) m.hero = d.id; else if (m.hero === d.id) m.hero = null;
    state.branches.forEach((b) => { const s = dr.stock[b.id] || {}; setStk(d.id, b.id, { out: !!s.out, qty: s.qty === '' || s.qty == null ? null : +s.qty }); });
    let photoErr = '';
    if (!admSync() && d.img && d.img !== (prev && prev.img)) {
      if (prev && prev.img) d.img = prev.img; else delete d.img;
      photoErr = PHOTO_FULL;
      admSync();
    }
    admOpenDish(d.id);
    if (photoErr) a.err = { photo: photoErr };
    admSaved(isNew ? 'Блюдо добавлено. В приложении оно уже есть.' : 'Сохранено. В приложении уже обновилось.');
    renderOp();
    return true;
  }
  function admSavePromo() {
    const a = ui.op.adm;
    const dr = a.draft;
    const e = {};
    const disc = dr.kind !== 'info';
    const pct = parseInt(dr.pct, 10) || 0;
    const code = dr.code.trim().toUpperCase();
    if (disc && (pct < 1 || pct > 90)) e.pct = 'Скидка от 1 до 90%.';
    if (dr.kind === 'dish' && !dish(dr.dish)) e.dish = 'Выберите блюдо.';
    if (dr.kind === 'cat' && !state.menu.categories.some((c) => c.id === dr.cat)) e.cat = 'Выберите категорию.';
    if (dr.kind === 'code' && !code) e.code = 'Придумайте промокод: буквы и цифры без пробелов.';
    else if (dr.kind === 'code' && state.promos.some((x) => x.id !== dr.id && x.kind === 'code' && x.code.toUpperCase() === code)) e.code = 'Такой промокод уже есть в другой акции.';
    if (dr.kind === 'info' && !dr.title.trim()) e.title = 'Напишите, о чём объявление.';
    if (Object.keys(e).length) return admFail(e);
    const isNew = dr.id === 'new';
    const prev = isNew ? null : state.promos.find((x) => x.id === dr.id);
    const p = { id: isNew ? 'p' + Date.now().toString(36) : dr.id, kind: dr.kind, title: dr.title.trim(), text: dr.text.trim(), pct: disc ? pct : 0, dish: dr.kind === 'dish' ? dr.dish : '', cat: dr.kind === 'cat' ? dr.cat : '', code: dr.kind === 'code' ? code : '', min: dr.kind === 'code' ? parseInt(dr.min, 10) || 0 : 0, until: dr.until, on: dr.on, top: dr.top, img: dr.img || '' };
    if (isNew) state.promos.unshift(p); else state.promos[state.promos.indexOf(prev)] = p;
    let photoErr = '';
    if (!admSync() && p.img && p.img !== (prev && prev.img)) { p.img = (prev && prev.img) || ''; photoErr = PHOTO_FULL; admSync(); }
    admOpenPromo(p.id);
    if (photoErr) a.err = { photo: photoErr };
    admSaved(isNew ? 'Акция добавлена. Клиенты её уже видят.' : 'Сохранено. В приложении уже обновилось.');
    renderOp();
    return true;
  }
  function admSavePts() {
    const dr = ui.op.adm.draft;
    const e = {};
    const earn = dr.earnPct === '' ? NaN : parseInt(dr.earnPct, 10);
    const pay = dr.payPct === '' ? NaN : parseInt(dr.payPct, 10);
    if (isNaN(earn) || earn > 50) e.earnPct = 'От 0 до 50%.';
    if (isNaN(pay) || pay < 1 || pay > 100) e.payPct = 'От 1 до 100%.';
    if (Object.keys(e).length) return admFail(e);
    state.loyalty = { on: dr.on, earnPct: earn, payPct: pay, welcome: parseInt(dr.welcome, 10) || 0 };
    admSync();
    admOpenPts('settings');
    admSaved('Сохранено. Новые правила уже действуют в приложении.');
    renderOp();
    return true;
  }
  function admSaveBranch() {
    const a = ui.op.adm;
    const dr = a.draft;
    const e = {};
    if (!dr.name.trim()) e.name = 'Напишите, как ресторан называется в приложении.';
    if (!dr.addr.trim()) e.addr = 'Укажите адрес: по нему клиент приходит за самовывозом.';
    if (!dr.on && !state.branches.some((b) => b.id !== dr.id && b.on)) e.all = 'Это единственный работающий ресторан: выключить его нельзя, иначе заказывать будет негде.';
    if (Object.keys(e).length) return admFail(e);
    const isNew = dr.id === 'new';
    const prev = isNew ? null : br(dr.id);
    const b = Object.assign({}, prev, { id: isNew ? 'b' + Date.now().toString(36) : dr.id, name: dr.name.trim(), addr: dr.addr.trim(), hours: dr.hours.trim(), phone: dr.phone.trim(), on: dr.on, fee: parseInt(dr.fee, 10) || 0, freeFrom: parseInt(dr.freeFrom, 10) || 0 });
    if (isNew) state.branches.push(b); else state.branches[state.branches.indexOf(prev)] = b;
    admSync();
    admOpenBranch(b.id);
    admSaved(isNew ? 'Ресторан добавлен. Меню у него общее, остатки — свои.' : 'Сохранено. В приложении уже обновилось.');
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
    else if (!add && !a.draft.list.length) e.all = a.sec === 'cats' ? 'Нужна хотя бы одна категория, иначе блюдам негде лежать.' : 'Нужен хотя бы один раздел, иначе категориям негде лежать.';
    if (e.all) { admSet({ err: e }); renderOp(); return false; }
    if (add) {
      const next = a.draft.list.map((x) => ({ id: x.id, name: x.name.trim(), price: parseInt(x.price, 10) || 0 }));
      m.addons = next;
      m.dishes.forEach((d) => { d.addons = (d.addons || []).filter((id) => next.some((x) => x.id === id)); });
    } else if (a.sec === 'cats') {
      m.categories = a.draft.list.map((x) => ({ id: x.id, sec: m.sections.some((s) => s.id === x.sec) ? x.sec : m.sections[0].id, name: x.name.trim() }));
    } else {
      m.sections = a.draft.list.map((x) => ({ id: x.id, name: x.name.trim() }));
    }
    admSync();
    admOpenSec(a.sec);
    admSaved('Сохранено. В приложении уже обновилось.');
    renderOp();
    return true;
  }
  const admSave = () => ({ dishes: admSaveDish, promos: admSavePromo, points: admSavePts, branches: admSaveBranch }[ui.op.adm.sec] || admSaveList)();
  function admDelete() {
    const a = ui.op.adm;
    const m = state.menu;
    let note = '';
    if (a.sec === 'dishes') {
      m.dishes = m.dishes.filter((d) => d.id !== a.sel);
      if (m.hero === a.sel) m.hero = null;
      Object.values(state.stock).forEach((s) => { delete s[a.sel]; });
      note = 'Блюдо удалено из меню.';
    } else if (a.sec === 'promos') {
      state.promos = state.promos.filter((p) => p.id !== a.sel);
      note = 'Акция удалена.';
    } else {
      if (state.orders.some((o) => o.branch === a.sel && isLive(o))) { admSet({ err: { all: 'У этого ресторана есть незавершённые заказы. Сначала закройте их.' } }); renderOp(); return; }
      state.branches = state.branches.filter((b) => b.id !== a.sel);
      delete state.stock[a.sel];
      if (ui.op.branch === a.sel) ui.op.branch = state.branches[0].id;
      note = 'Ресторан удалён.';
    }
    a.last[a.sec] = null;
    admSync();
    admOpenSec(a.sec);
    admSaved(note);
    ui.op.pane = 'list';
    renderOp();
  }
  /* Фото уменьшаем прямо в браузере: длинная сторона до 720 px, JPEG. */
  function admPhoto(file) {
    const a = ui.op.adm;
    if (!a.draft || !['dishes', 'promos'].includes(a.sec) || !file) return;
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
  function admRefill() {
    const a = ui.op.adm;
    const el = $('#adm-rows');
    if (el) el.innerHTML = a.sec === 'stock' ? admStockRows() : a.sec === 'points' ? admPtsRows() : admRows();
  }
  function admInput(t) {
    const a = ui.op.adm;
    const k = t.dataset.adm;
    const digits = (n) => { t.value = t.value.replace(/\D/g, '').slice(0, n); };
    if (k === 'q' || k === 'pq' || k === 'fsec') { a[k] = t.value; admRefill(); return; }
    if (k === 'qty') { digits(3); setStk(t.dataset.id, ui.op.branch, { qty: t.value === '' ? null : +t.value }); admSync(); return; }
    if (k === 'adjn') { digits(6); a.adj.n = t.value; return; }
    if (k === 'adjwhy') { a.adj.why = t.value; return; }
    const dr = a.draft;
    if (!dr) return;
    if (k === 'file') { admPhoto(t.files[0]); t.value = ''; return; }
    if (k === 'addon') dr.addons = t.checked ? [...new Set([...dr.addons, t.dataset.id])] : dr.addons.filter((x) => x !== t.dataset.id);
    else if (k === 'row') {
      if (t.dataset.f === 'price') digits(6);
      dr.list[+t.dataset.i][t.dataset.f] = t.value;
    } else if (k === 'var') {
      if (t.dataset.f === 'price') digits(7);
      dr.vars[+t.dataset.i][t.dataset.f] = t.value;
    } else if (k === 'stkqty') {
      digits(3);
      dr.stock[t.dataset.id].qty = t.value;
    } else {
      if (ADM_NUMS.includes(k)) digits(k === 'pct' || k === 'earnPct' || k === 'payPct' ? 3 : 7);
      if (k === 'code') t.value = t.value.toUpperCase().replace(/\s/g, '').slice(0, 16);
      dr[k] = t.value;
    }
    a.saved = 0;
    const bar = $('#adm-act');
    if (bar) bar.innerHTML = admBarHtml();
  }
  function admBarHtml() {
    const a = ui.op.adm;
    const dirty = admDirty();
    const item = ADM_ITEMS.includes(a.sec);
    const isNew = a.sel === 'new';
    if (a.confirm === 'delete') {
      const text = a.sec === 'dishes' ? `Удалить «${esc(dish(a.sel).name)}»? Блюдо пропадёт из меню и из корзин клиентов. В уже сделанных заказах оно останется.`
        : a.sec === 'promos' ? `Удалить акцию «${esc(promoTitle(state.promos.find((p) => p.id === a.sel)))}»? Скидка перестанет действовать сразу.`
          : `Удалить «${esc(br(a.sel).name)}»? Его стоп-лист и остатки пропадут. Сделанные заказы останутся в истории клиентов.`;
      return `<p>${text}</p>
        <button type="button" class="obtn obtn-bad" data-oact="adm-del-yes">Да, удалить</button><button type="button" class="obtn obtn-quiet" data-oact="adm-keep">Оставить</button>`;
    }
    if (a.confirm === 'leave') {
      return `<p>Изменения не сохранены. Что с ними сделать?</p>
        <button type="button" class="obtn obtn-main" data-oact="adm-leave-save">Сохранить</button><button type="button" class="obtn obtn-quiet" data-oact="adm-leave-drop">Не сохранять</button><button type="button" class="obtn obtn-quiet" data-oact="adm-keep">Остаться</button>`;
    }
    const note = a.err.all ? `<p class="bad" role="alert">${a.err.all}</p>` : !dirty && a.saved ? `<p class="ok" role="status">${a.note}</p>` : '';
    const label = !isNew ? 'Сохранить' : { dishes: 'Добавить в меню', promos: 'Добавить акцию', branches: 'Добавить ресторан' }[a.sec];
    const canDel = item && !isNew && (a.sec !== 'branches' || state.branches.length > 1);
    return `${note}<button type="button" class="obtn obtn-main" data-oact="adm-save" ${dirty ? '' : 'disabled'}>${label}</button>
      ${dirty ? '<button type="button" class="obtn obtn-quiet" data-oact="adm-reset">Отменить изменения</button>' : ''}
      ${canDel ? '<button type="button" class="obtn obtn-bad" data-oact="adm-del">Удалить</button>' : ''}`;
  }
  const ofield = (dr, e, key, label, o = {}) => `<label class="ofield ${e[key] ? 'bad' : ''} ${o.cls || ''}"><span>${label}</span>${o.area
    ? `<textarea data-adm="${key}" placeholder="${o.ph || ''}">${esc(dr[key])}</textarea>`
    : `<input type="${o.type || 'text'}" data-adm="${key}" value="${esc(dr[key])}" placeholder="${o.ph || ''}" ${o.num ? 'inputmode="numeric"' : ''} ${o.min ? `min="${o.min}"` : ''} autocomplete="off">`}${e[key] ? `<small class="oerr" role="alert">${e[key]}</small>` : o.hint ? `<small class="ohint">${o.hint}</small>` : ''}</label>`;
  const osw = (key, on, title, sub) => `<button type="button" class="orow" role="switch" aria-checked="${on}" data-oact="adm-toggle" data-id="${key}"><span><b>${title}</b><small>${sub}</small></span><i class="osw" aria-hidden="true"></i></button>`;
  const admPhotoHtml = (src, e, hint) => `<div class="adm-photo">
      <div class="ph ${src ? 'has' : ''}">${src ? `<img src="${src}" alt="Фото">` : `<span>${I.photo}Фото пока нет.<br>Перетащите файл сюда</span>`}</div>
      <div class="adm-photo-act"><label class="obtn obtn-quiet obtn-s adm-file">${src ? 'Заменить' : 'Загрузить фото'}<input type="file" class="vh" accept="image/*" data-adm="file"></label>${src ? '<button type="button" class="obtn obtn-quiet obtn-s" data-oact="adm-photo-off">Убрать</button>' : ''}</div>
      ${e.photo ? `<small class="oerr" role="alert">${e.photo}</small>` : `<small class="ohint">${hint}</small>`}
    </div>`;
  const secSelect = () => `<label class="ofield adm-fsec"><span class="vh">Раздел меню</span><select data-adm="fsec"><option value="">Все разделы</option>${state.menu.sections.map((s) => `<option value="${s.id}" ${s.id === ui.op.adm.fsec ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`;

  function admRows() {
    const a = ui.op.adm;
    const m = state.menu;
    const b = ui.op.branch;
    const q = a.q.trim().toLowerCase();
    const rowHtml = (d) => {
      const s = stk(d.id, b);
      const l = leftOf(d.id, b);
      const pr = promoFor(d);
      const tags = [s.out ? '<span class="otag cancelled">Стоп-лист</span>' : l === 0 ? '<span class="otag cancelled">Закончилось</span>' : l != null ? `<span class="otag">Осталось ${l}</span>` : '',
        d.hidden && '<span class="otag">Скрыто</span>', m.hero === d.id && '<span class="otag new">Советуем</span>', pr && `<span class="otag new">−${pr.pct}%</span>`].filter(Boolean).join('');
      return `<div class="adm-row ${d.hidden ? 'is-hidden' : ''}" ${d.id === a.sel ? 'aria-current="true"' : ''}>
        <button type="button" class="adm-main" data-oact="adm-sel" data-id="${d.id}">
          ${d.img ? `<img class="adm-th" src="${pic(d, true)}" alt="" width="48" height="48" loading="lazy">` : `<span class="adm-th none">${I.photo}</span>`}
          <span class="t"><b>${esc(d.name)}</b><small>${money(d.price)}${d.meta ? ' · ' + esc(d.meta) : ''}</small>${tags ? `<span class="tags">${tags}</span>` : ''}</span>
        </button>
        <button type="button" class="adm-stop" role="switch" aria-checked="${!s.out}" aria-label="В наличии: ${esc(d.name)}" title="В наличии сегодня" data-oact="adm-stock" data-id="${d.id}"><i class="osw" aria-hidden="true"></i></button>
      </div>`;
    };
    let h = a.sel === 'new' ? `<div class="adm-row" aria-current="true"><span class="adm-main"><span class="adm-th none">${I.plus}</span><span class="t"><b>Новое блюдо</b><small>Ещё не сохранено</small></span></span></div>` : '';
    const list = m.dishes.filter((d) => !q || d.name.toLowerCase().includes(q));
    admCats().forEach((c) => {
      const arr = list.filter((d) => d.cat === c.id);
      if (arr.length) h += `<h2>${esc(c.name)} · ${arr.length}</h2>${arr.map(rowHtml).join('')}`;
    });
    return h || `<p class="adm-none">${q ? `По запросу «${esc(a.q.trim())}» блюд нет.` : 'Здесь пока нет блюд. Нажмите «Добавить блюдо».'}</p>`;
  }
  function admDishForm() {
    const a = ui.op.adm;
    const dr = a.draft;
    const e = a.err;
    const m = state.menu;
    const field = (k, l, o) => ofield(dr, e, k, l, o);
    const hero = dish(m.hero);
    const heroSub = dr.hero ? 'Большая карточка вверху меню. Такое блюдо одно.' : hero && hero.id !== dr.id ? `Большая карточка вверху меню. Сейчас там «${esc(hero.name)}» — включите, и заменим.` : 'Большая карточка вверху меню. Сейчас там пусто.';
    const pr = dr.id === 'new' ? null : promoFor(dish(dr.id));
    const vars = dr.vars.map((v, i) => `<div class="adm-line var">
        <label class="ofield ${e['vl' + i] ? 'bad' : ''}"><span class="vh">Размер</span><input type="text" data-adm="var" data-i="${i}" data-f="label" value="${esc(v.label)}" placeholder="Например: 16 шт" autocomplete="off"></label>
        <label class="ofield ${e['vp' + i] ? 'bad' : ''}"><span class="vh">Цена, ₸</span><input type="text" data-adm="var" data-i="${i}" data-f="price" value="${esc(v.price)}" placeholder="Цена, ₸" inputmode="numeric" autocomplete="off"></label>
        <button type="button" class="oib bad" data-oact="adm-var-del" data-i="${i}" aria-label="Удалить размер ${esc(v.label) || i + 1}">${I.trash}</button>
      </div>`).join('');
    const stock = state.branches.map((b) => {
      const s = dr.stock[b.id] || { out: false, qty: '' };
      return `<div class="adm-stk">
        <button type="button" class="orow" role="switch" aria-checked="${!s.out}" data-oact="adm-stk-out" data-id="${b.id}"><span><b>${esc(b.name)}</b><small>${s.out ? 'В стоп-листе: заказать нельзя' : s.qty === '0' ? 'Остаток 0: заказать нельзя' : 'В наличии'}</small></span><i class="osw" aria-hidden="true"></i></button>
        <label class="ofield"><span>Остаток, порций</span><input type="text" data-adm="stkqty" data-id="${b.id}" value="${esc(s.qty)}" placeholder="Без ограничения" inputmode="numeric" autocomplete="off"></label>
      </div>`;
    }).join('');
    return `<div class="op-d-scroll adm-form">
      <div class="op-d-head"><h2>${dr.id === 'new' ? 'Новое блюдо' : esc(dish(dr.id).name)}</h2></div>
      <div class="adm-grid">
        ${admPhotoHtml(picSrc(dr.id, dr.img, false), e, 'JPG или PNG, блюдо по центру кадра.')}
        <div class="adm-fields">
          ${field('name', 'Название', { ph: 'Например: Филадельфия' })}
          <label class="ofield ${e.cat ? 'bad' : ''}"><span>Категория</span><select data-adm="cat">${m.sections.map((s) => `<optgroup label="${esc(s.name)}">${m.categories.filter((c) => c.sec === s.id).map((c) => `<option value="${c.id}" ${c.id === dr.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select>${e.cat ? `<small class="oerr" role="alert">${e.cat}</small>` : ''}</label>
          ${field('desc', 'Описание', { area: true, ph: 'Из чего блюдо и на сколько человек' })}
        </div>
      </div>
      <div class="adm-three two">
        ${field('meta', 'Порция', { ph: '8 шт · 260 г' })}
        ${field('price', 'Цена, ₸', { num: true, ph: '0' })}
      </div>
      ${pr ? `<p class="ohint">Сейчас на блюдо действует акция «${esc(promoTitle(pr))}»: клиент видит ${money(priceOf(dish(dr.id), 0))}. Скидки задаются в разделе «Акции».</p>` : '<p class="ohint">Скидку на блюдо задаёт раздел «Акции»: там же срок и показ на главной.</p>'}
      <h3>Другие размеры</h3>
      ${vars}${e.vars ? `<small class="oerr" role="alert">${e.vars}</small>` : ''}
      <button type="button" class="obtn obtn-quiet obtn-s adm-addrow" data-oact="adm-var-add">${I.plus}Добавить размер</button>
      <p class="ohint">Например, 8 и 16 штук или 0,5 и 1 л. Основной размер — поля «Порция» и «Цена» выше, клиент выбирает один.</p>
      <h3>Наличие и остаток</h3>
      ${stock}
      <p class="ohint">Остаток уменьшается с каждым заказом и возвращается при отмене. Дойдёт до нуля — блюдо само станет «закончилось». Пустое поле — готовим без ограничения.</p>
      <h3>Показ в приложении</h3>
      ${osw('hidden', !dr.hidden, 'Показывать в меню', 'Выключите, чтобы убрать блюдо из меню во всех ресторанах, не удаляя его.')}
      ${osw('hero', dr.hero, 'Сегодня советуем', heroSub)}
      <h3>Добавки к блюду</h3>
      ${m.addons.length ? `<div class="ochecks">${m.addons.map((x) => `<label class="ocheck"><input type="checkbox" data-adm="addon" data-id="${x.id}" ${dr.addons.includes(x.id) ? 'checked' : ''}><span>${esc(x.name)}</span><em>${x.price ? '+' + money(x.price) : 'бесплатно'}</em></label>`).join('')}</div>` : '<p class="ohint">Добавок пока нет.</p>'}
      <button type="button" class="olink" data-oact="adm-sec" data-id="addons">Изменить список добавок и цены</button>
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }

  /* Остатки: одна таблица на день, правка сохраняется сразу. */
  function admStockRows() {
    const a = ui.op.adm;
    const b = ui.op.branch;
    const q = a.q.trim().toLowerCase();
    const list = state.menu.dishes.filter((d) => (!q || d.name.toLowerCase().includes(q)) && (!a.only || Object.keys(stk(d.id, b)).length));
    const row = (d) => {
      const s = stk(d.id, b);
      return `<div class="adm-line stock">
        <span class="adm-nm"><b>${esc(d.name)}</b>${d.hidden ? '<small>Скрыто из меню</small>' : ''}</span>
        <label class="ofield"><span class="vh">Остаток: ${esc(d.name)}</span><input type="text" data-adm="qty" data-id="${d.id}" value="${typeof s.qty === 'number' ? s.qty : ''}" placeholder="Без ограничения" inputmode="numeric" autocomplete="off"></label>
        <button type="button" class="adm-stop" role="switch" aria-checked="${!s.out}" aria-label="В наличии: ${esc(d.name)}" data-oact="adm-stock" data-id="${d.id}"><i class="osw" aria-hidden="true"></i></button>
      </div>`;
    };
    let h = '';
    admCats().forEach((c) => {
      const arr = list.filter((d) => d.cat === c.id);
      if (arr.length) h += `<h3>${esc(c.name)}</h3>${arr.map(row).join('')}`;
    });
    return h || `<p class="adm-none">${a.only ? 'В этом ресторане нет блюд с остатком или в стоп-листе.' : q ? `По запросу «${esc(a.q.trim())}» блюд нет.` : 'В меню пока нет блюд.'}</p>`;
  }
  function admStockBody() {
    const a = ui.op.adm;
    const b = br(ui.op.branch);
    return `<div class="op-d-scroll adm-table">
      <div class="op-d-head"><h2>Остатки</h2><span class="otag">${esc(b.name)}</span></div>
      <p class="ohint lead">Сколько порций можно продать. Остаток уменьшается с каждым заказом, на нуле блюдо становится «закончилось». Пустое поле — без ограничения. Выключатель — стоп-лист: блюда нет, сколько бы ни было записано. Сохраняется сразу.</p>
      <div class="adm-filters">
        <label class="adm-search">${I.search}<input type="search" data-adm="q" value="${esc(a.q)}" placeholder="Найти блюдо" aria-label="Найти блюдо" autocomplete="off"></label>
        ${secSelect()}
        <button type="button" class="obtn obtn-quiet obtn-s" data-oact="adm-only" aria-pressed="${!!a.only}">Только с остатком и стопом</button>
      </div>
      <div class="adm-line stock head"><span>Блюдо</span><span>Остаток, порций</span><span>В наличии</span></div>
      <div id="adm-rows">${admStockRows()}</div>
    </div>`;
  }

  function admListForm() {
    const a = ui.op.adm;
    const m = state.menu;
    const e = a.err;
    const add = a.sec === 'addons';
    const cat = a.sec === 'cats';
    const n = a.draft.list.length;
    const rows = a.draft.list.map((x, i) => {
      const cnt = add ? m.dishes.filter((d) => (d.addons || []).includes(x.id)).length : cat ? m.dishes.filter((d) => d.cat === x.id).length : m.categories.filter((c) => c.sec === x.id).length;
      const isNew = !(add ? m.addons : cat ? m.categories : m.sections).some((y) => y.id === x.id);
      const cntText = isNew ? (add ? 'отметьте в карточках блюд' : 'новая строка')
        : add ? (cnt ? 'в ' + cnt + ' ' + plural(cnt, 'блюде', 'блюдах', 'блюдах') : 'нигде не предлагается')
          : cat ? (cnt ? cnt + ' ' + plural(cnt, 'блюдо', 'блюда', 'блюд') : 'пустая')
            : cnt ? cnt + ' ' + plural(cnt, 'категория', 'категории', 'категорий') : 'пустой';
      const nm = esc(x.name.trim()) || 'строка ' + (i + 1);
      return `<div class="adm-line ${add ? '' : cat ? 'cat sec' : 'cat'}">
        ${add ? '' : `<span class="adm-ord"><button type="button" class="oib" data-oact="adm-row-up" data-i="${i}" aria-label="Выше: ${nm}" ${i ? '' : 'disabled'}>${I.up}</button><button type="button" class="oib" data-oact="adm-row-down" data-i="${i}" aria-label="Ниже: ${nm}" ${i < n - 1 ? '' : 'disabled'}>${I.down}</button></span>`}
        <label class="ofield ${e['n' + i] ? 'bad' : ''}"><span class="vh">Название</span><input type="text" data-adm="row" data-i="${i}" data-f="name" value="${esc(x.name)}" placeholder="${add ? 'Например: Соус сырный' : cat ? 'Например: Горячее' : 'Например: Корейская кухня'}" autocomplete="off"></label>
        ${add ? `<label class="ofield ${e['p' + i] ? 'bad' : ''}"><span class="vh">Цена, ₸</span><input type="text" data-adm="row" data-i="${i}" data-f="price" value="${esc(x.price)}" placeholder="0" inputmode="numeric" autocomplete="off"></label>` : ''}
        ${cat ? `<label class="ofield"><span class="vh">Раздел</span><select data-adm="row" data-i="${i}" data-f="sec">${m.sections.map((s) => `<option value="${s.id}" ${s.id === x.sec ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
        <span class="adm-cnt">${cntText}</span>
        <button type="button" class="oib bad" data-oact="adm-row-del" data-i="${i}" aria-label="Удалить: ${nm}" ${!add && cnt ? 'disabled' : ''}>${I.trash}</button>
      </div>`;
    }).join('');
    const title = add ? 'Добавки' : cat ? 'Категории' : 'Разделы';
    const lead = add ? 'Соусы и всё, что клиент докладывает к блюду. К каким блюдам предлагать добавку, отмечается в карточке блюда.'
      : cat ? 'Категории в том порядке, в каком их видит клиент. У каждой есть раздел — верхняя строка меню в приложении. Категорию с блюдами удалить нельзя: сначала перенесите блюда в другую.'
        : 'Разделы — верхняя строка меню в приложении, внутри них лежат категории. Раздел с категориями удалить нельзя: сначала перенесите их в другой.';
    return `<div class="op-d-scroll adm-table">
      <div class="op-d-head"><h2>${title}</h2></div>
      <p class="ohint lead">${lead}</p>
      ${n ? `<div class="adm-line head ${add ? '' : cat ? 'cat sec' : 'cat'}">${add ? '' : '<span>Порядок</span>'}<span>Название</span>${add ? '<span>Цена, ₸</span>' : ''}${cat ? '<span>Раздел</span>' : ''}<span class="adm-cnt">${add ? 'Где предлагается' : cat ? 'Блюд' : 'Категорий'}</span><span></span></div>` : ''}
      ${rows || `<p class="adm-none">Пока пусто.</p>`}
      <button type="button" class="obtn obtn-quiet obtn-s adm-addrow" data-oact="adm-row-add">${I.plus}${add ? 'Добавить добавку' : cat ? 'Добавить категорию' : 'Добавить раздел'}</button>
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }

  /* Акции */
  const promoTarget = (p) => (p.kind === 'dish' ? !!dish(p.dish) : p.kind === 'cat' ? state.menu.categories.some((c) => c.id === p.cat) : true);
  const promoState = (p) => (!promoTarget(p) ? ['cancelled', p.kind === 'dish' ? 'Блюда больше нет' : 'Категории больше нет'] : !p.on ? ['', 'Выключена'] : p.until && p.until < today() ? ['cancelled', 'Закончилась'] : ['new', 'Идёт']);
  function admPromoRows() {
    const a = ui.op.adm;
    const row = (p) => {
      const [cls, text] = promoState(p);
      const kind = PROMO_KINDS.find((k) => k[0] === p.kind)[1];
      return `<div class="adm-row" ${p.id === a.sel ? 'aria-current="true"' : ''}>
        <button type="button" class="adm-main" data-oact="adm-sel" data-id="${p.id}">
          <span class="t"><b>${esc(promoTitle(p))}</b><small>${kind} · ${promoUntil(p).toLowerCase()}</small><span class="tags"><span class="otag ${cls}">${text}</span>${p.top ? '<span class="otag">На главной</span>' : ''}</span></span>
        </button>
        <button type="button" class="adm-stop" role="switch" aria-checked="${!!p.on}" aria-label="Включена: ${esc(promoTitle(p))}" data-oact="adm-promo-on" data-id="${p.id}"><i class="osw" aria-hidden="true"></i></button>
      </div>`;
    };
    const fresh = a.sel === 'new' ? `<div class="adm-row" aria-current="true"><span class="adm-main"><span class="t"><b>Новая акция</b><small>Ещё не сохранена</small></span></span></div>` : '';
    return fresh + (state.promos.map(row).join('') || (fresh ? '' : '<p class="adm-none">Акций пока нет. Нажмите «Добавить акцию».</p>'));
  }
  function admPromoForm() {
    const a = ui.op.adm;
    const dr = a.draft;
    const e = a.err;
    const m = state.menu;
    const field = (k, l, o) => ofield(dr, e, k, l, o);
    const saved = state.promos.find((p) => p.id === dr.id);
    const st = saved ? promoState(saved) : null;
    const target = dr.kind === 'dish'
      ? `<label class="ofield ${e.dish ? 'bad' : ''}"><span>Блюдо</span><select data-adm="dish">${dish(dr.dish) ? '' : '<option value="" selected>Выберите блюдо</option>'}${admCats(true).map((c) => `<optgroup label="${esc(c.name)}">${m.dishes.filter((d) => d.cat === c.id).map((d) => `<option value="${d.id}" ${d.id === dr.dish ? 'selected' : ''}>${esc(d.name)} · ${money(d.price)}</option>`).join('')}</optgroup>`).join('')}</select>${e.dish ? `<small class="oerr" role="alert">${e.dish}</small>` : ''}</label>`
      : dr.kind === 'cat'
        ? `<label class="ofield ${e.cat ? 'bad' : ''}"><span>Категория</span><select data-adm="cat">${admCats(true).map((c) => `<option value="${c.id}" ${c.id === dr.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${e.cat ? `<small class="oerr" role="alert">${e.cat}</small>` : ''}</label>`
        : dr.kind === 'code' ? field('code', 'Промокод', { ph: 'Например: ТОНДЭМУН10', hint: 'Клиент вводит его в корзине. Буквы и цифры без пробелов.' }) : '';
    const dd = dr.kind === 'dish' ? dish(dr.dish) : dr.kind === 'cat' ? m.dishes.find((x) => x.cat === dr.cat && x.img) : null;
    const src = dr.img || (dd && dd.img ? pic(dd, false) : '');
    return `<div class="op-d-scroll adm-form">
      <div class="op-d-head"><h2>${dr.id === 'new' ? 'Новая акция' : esc(promoTitle(saved))}</h2>${st ? `<span class="otag ${st[0]}">${st[1]}</span>` : ''}</div>
      <div class="op-tabs adm-kind" role="group" aria-label="Тип акции">${PROMO_KINDS.map(([id, , label]) => `<button type="button" data-oact="adm-kind" data-id="${id}" aria-pressed="${dr.kind === id}">${label}</button>`).join('')}</div>
      <div class="adm-grid">
        ${admPhotoHtml(src, e, dr.img ? 'Своё фото акции.' : dr.kind === 'dish' || dr.kind === 'cat' ? 'Пока своё не загружено, берём фото блюда.' : 'Необязательно.')}
        <div class="adm-fields">
          ${target}
          ${field('title', 'Заголовок', dr.kind === 'info' ? { ph: 'Например: Работаем до двух ночи в праздники' } : { ph: 'Подставим сами', hint: 'Можно оставить пустым: напишем размер скидки и на что она.' })}
          ${field('text', 'Пояснение', { area: true, ph: 'Одно-два предложения: условия акции' })}
        </div>
      </div>
      <div class="adm-three">
        ${dr.kind === 'info' ? '' : field('pct', 'Скидка, %', { num: true, ph: '10' })}
        ${dr.kind === 'code' ? field('min', 'Для заказа от, ₸', { num: true, ph: 'Любая сумма' }) : ''}
        ${field('until', 'Действует до', { type: 'date', min: today(), hint: 'Пусто — без срока.' })}
      </div>
      <h3>Показ в приложении</h3>
      ${osw('on', dr.on, 'Акция включена', 'Выключите, чтобы остановить акцию, не удаляя её.')}
      ${osw('top', dr.top, 'Показывать на главной', 'Карточка под блюдом дня в начале меню. Остальные акции — во вкладке «Акции».')}
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }

  /* Баллы */
  function admPtsRows() {
    const a = ui.op.adm;
    const q = (a.pq || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const list = state.clients.filter((c) => !q || (c.name || '').toLowerCase().includes(q) || (digits && c.phone.replace(/\D/g, '').includes(digits)));
    const row = (c) => `<div class="adm-row" ${c.id === a.sel ? 'aria-current="true"' : ''}>
        <button type="button" class="adm-main" data-oact="adm-sel" data-id="${c.id}">
          <span class="t"><b>${esc(c.name || 'Без имени')}</b><small>${esc(c.phone)}${c.example ? ' · пример' : ''}</small></span><span class="adm-bal">${num(c.points)}</span>
        </button>
      </div>`;
    return list.map(row).join('') || `<p class="adm-none">${q ? 'Таких клиентов нет.' : 'Клиентов пока нет. Они появятся после первого входа в приложение.'}</p>`;
  }
  function admPtsForm() {
    const a = ui.op.adm;
    const e = a.err;
    if (a.sel === 'settings') {
      const dr = a.draft;
      const field = (k, l, o) => ofield(dr, e, k, l, o);
      return `<div class="op-d-scroll adm-form">
        <div class="op-d-head"><h2>Правила программы</h2><span class="otag ${state.loyalty.on ? 'new' : ''}">${state.loyalty.on ? 'Работает' : 'Выключена'}</span></div>
        <p class="ohint lead">1 балл = 1 ₸. Баллы начисляются, когда заказ доставлен или выдан. Если заказ отменён, списанные баллы возвращаются клиенту.</p>
        <div class="adm-three">
          ${field('earnPct', 'Начисляем, %', { num: true, ph: '5', hint: 'За каждый заказ, от стоимости блюд после скидок.' })}
          ${field('payPct', 'Оплата баллами, до %', { num: true, ph: '10', hint: 'Баллами можно закрыть не больше этой доли стоимости блюд в заказе.' })}
          ${field('welcome', 'За регистрацию', { num: true, ph: '0', hint: 'Баллы новому клиенту при первом входе.' })}
        </div>
        <h3>Программа</h3>
        ${osw('on', dr.on, 'Баллы включены', 'Выключите — приложение перестанет начислять и принимать баллы. Накопленное у клиентов сохранится.')}
      </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
    }
    const c = state.clients.find((x) => x.id === a.sel);
    const hist = state.ledger.filter((x) => x.c === c.id);
    const orders = state.orders.filter((o) => o.client === c.id).length;
    return `<div class="op-d-scroll adm-form">
      <div class="op-d-head"><h2>${esc(c.name || 'Без имени')}</h2>${c.example ? '<span class="otag">Пример</span>' : ''}</div>
      <dl class="op-kv">
        <div><dt>Телефон</dt><dd>${esc(c.phone)}</dd></div>
        <div><dt>Заказов</dt><dd>${orders}</dd></div>
        <div class="wide"><dt>Баллы</dt><dd class="adm-big">${num(c.points)}</dd></div>
      </dl>
      <h3>Начислить или списать вручную</h3>
      <div class="adm-adj">
        <label class="ofield ${e.adjn ? 'bad' : ''}"><span>Сколько баллов</span><input type="text" data-adm="adjn" value="${esc(a.adj.n)}" placeholder="0" inputmode="numeric" autocomplete="off"></label>
        <label class="ofield"><span>Причина — её увидит клиент</span><input type="text" data-adm="adjwhy" value="${esc(a.adj.why)}" placeholder="Например: извинение за опоздание курьера" autocomplete="off"></label>
      </div>
      ${e.adjn ? `<small class="oerr" role="alert">${e.adjn}</small>` : a.saved ? `<small class="ohint ok" role="status">${a.note}</small>` : ''}
      <div class="adm-adj-act"><button type="button" class="obtn obtn-main" data-oact="adm-pts" data-id="add">Начислить</button><button type="button" class="obtn obtn-quiet" data-oact="adm-pts" data-id="sub">Списать</button></div>
      <h3>История</h3>
      ${hist.length ? `<table class="op-items adm-hist"><tbody>${hist.map((x) => `<tr><td>${new Date(x.ts).getDate()} ${MONTHS[new Date(x.ts).getMonth()].slice(0, 3)}</td><td>${esc(x.why)}</td><td class="${x.d > 0 ? 'plus' : 'minus'}">${x.d > 0 ? '+' : '−'}${num(Math.abs(x.d))}</td></tr>`).join('')}</tbody></table>` : '<p class="ohint">Пока пусто.</p>'}
    </div>`;
  }

  /* Рестораны сети */
  function admBranchRows() {
    const a = ui.op.adm;
    const row = (b) => {
      const live = state.orders.filter((o) => o.branch === b.id && isLive(o)).length;
      return `<div class="adm-row" ${b.id === a.sel ? 'aria-current="true"' : ''}>
        <button type="button" class="adm-main" data-oact="adm-sel" data-id="${b.id}">
          <span class="t"><b>${esc(b.name)}</b><small>${esc(b.addr)}</small><span class="tags">${b.on ? `<span class="otag new">Принимает заказы</span>` : '<span class="otag">Выключен</span>'}${live ? `<span class="otag">В работе: ${live}</span>` : ''}</span></span>
        </button>
      </div>`;
    };
    return (a.sel === 'new' ? `<div class="adm-row" aria-current="true"><span class="adm-main"><span class="t"><b>Новый ресторан</b><small>Ещё не сохранён</small></span></span></div>` : '') + state.branches.map(row).join('');
  }
  function admBranchForm() {
    const a = ui.op.adm;
    const dr = a.draft;
    const field = (k, l, o) => ofield(dr, a.err, k, l, o);
    const b = br(dr.id);
    return `<div class="op-d-scroll adm-form">
      <div class="op-d-head"><h2>${b ? esc(b.name) : 'Новый ресторан'}</h2>${b && b.example ? '<span class="otag">Пример</span>' : ''}</div>
      <p class="ohint lead">Меню, цены, акции и баллы общие для всей сети. У каждого ресторана свои заказы, стоп-лист и остатки: они переключаются в разделах «Заказы» и «Меню».</p>
      <div class="adm-fields">
        ${field('name', 'Название в приложении', { ph: 'Например: Тондэмун на Абая' })}
        ${field('addr', 'Адрес', { ph: 'Улица и дом' })}
      </div>
      <div class="adm-three two">
        ${field('hours', 'Часы работы', { ph: 'Ежедневно 11:00–23:00' })}
        ${field('phone', 'Телефон', { ph: '+7 (___) ___-__-__' })}
      </div>
      <h3>Доставка</h3>
      <div class="adm-three two">
        ${field('fee', 'Цена доставки, ₸', { num: true, ph: '0' })}
        ${field('freeFrom', 'Бесплатно при заказе от, ₸', { num: true, ph: 'Всегда платная' })}
      </div>
      <p class="ohint">В готовой админке здесь же рисуются зоны доставки на карте, у каждой зоны своя цена.</p>
      <h3>Работа</h3>
      ${osw('on', dr.on, 'Принимает заказы', 'Выключите на время ремонта или до открытия: клиенты перестанут видеть ресторан.')}
    </div><div class="op-act" id="adm-act">${admBarHtml()}</div>`;
  }

  function admBody() {
    const p = ui.op;
    const a = p.adm;
    const addBtn = (label) => `<button type="button" class="obtn obtn-quiet obtn-s" data-oact="adm-new">${I.plus}${label}</button>`;
    const two = (bar, label, head, rows, detail) => `${bar}<div class="op-body adm">
        <nav class="op-list" aria-label="${label}">${head}<div id="adm-rows">${rows}</div></nav>
        <section class="op-detail" aria-label="${label}">${detail}</section>
      </div>`;
    if (p.tab === 'promos') {
      return two(`<div class="adm-bar"><p class="adm-title">Клиент видит акции во вкладке «Акции» и на главной</p>${addBtn('Добавить акцию')}</div>`, 'Акции',
        '<p class="adm-colhead" aria-hidden="true"><span>Акция</span><span>Включена</span></p>', admPromoRows(),
        a.draft ? admPromoForm() : '<p class="op-empty">Акций пока нет. Нажмите «Добавить акцию».</p>');
    }
    if (p.tab === 'points') {
      const total = state.clients.reduce((s, c) => s + c.points, 0);
      const L = state.loyalty;
      const head = `<div class="adm-row" ${a.sel === 'settings' ? 'aria-current="true"' : ''}><button type="button" class="adm-main" data-oact="adm-sel" data-id="settings"><span class="adm-th none">${I.star}</span><span class="t"><b>Правила программы</b><small>${L.on ? `Начисляем ${L.earnPct}%, оплата до ${L.payPct}%` : 'Программа выключена'}</small></span></button></div>
        <h2>Клиенты · ${state.clients.length}</h2>
        <label class="adm-search">${I.search}<input type="search" data-adm="pq" value="${esc(a.pq || '')}" placeholder="Имя или телефон" aria-label="Найти клиента" autocomplete="off"></label>
        <p class="adm-colhead" aria-hidden="true"><span>Клиент</span><span>Баллы</span></p>`;
      return two(`<div class="adm-bar"><p class="adm-title">На счетах клиентов: <b>${pts(total)}</b></p></div>`, 'Баллы', head, admPtsRows(), admPtsForm());
    }
    if (p.tab === 'branches') {
      return two(`<div class="adm-bar"><p class="adm-title">Рестораны сети: ${state.branches.length}</p>${addBtn('Добавить ресторан')}</div>`, 'Рестораны', '', admBranchRows(), admBranchForm());
    }
    const seg = (id, label) => `<button type="button" data-oact="adm-sec" data-id="${id}" aria-pressed="${a.sec === id}">${label}</button>`;
    const bar = `<div class="adm-bar"><div class="op-tabs adm-seg" role="group" aria-label="Что редактировать">${seg('dishes', 'Блюда')}${seg('stock', 'Остатки')}${seg('addons', 'Добавки')}${seg('cats', 'Категории')}${seg('secs', 'Разделы')}</div>${a.sec === 'dishes' ? addBtn('Добавить блюдо') : ''}</div>`;
    if (a.sec === 'stock') return `${bar}<div class="op-body one"><section class="op-detail" aria-label="Остатки">${admStockBody()}</section></div>`;
    if (a.sec !== 'dishes') return `${bar}<div class="op-body one"><section class="op-detail" aria-label="Список">${admListForm()}</section></div>`;
    return two(bar, 'Блюда',
      `<label class="adm-search">${I.search}<input type="search" data-adm="q" value="${esc(a.q)}" placeholder="Найти блюдо" aria-label="Найти блюдо" autocomplete="off"></label>${secSelect()}<p class="adm-colhead" aria-hidden="true"><span>Блюдо</span><span>В наличии</span></p>`,
      admRows(), a.draft ? admDishForm() : '<p class="op-empty">В меню пока нет блюд. Нажмите «Добавить блюдо».</p>');
  }

  const selOrder = () => state.orders.find((o) => o.id === ui.op.sel);
  const OACT = {
    sel: (el) => { ui.op.sel = el.dataset.id; ui.op.pane = 'detail'; ui.op.confirm = false; ui.op.courier = null; renderOp(); },
    list: () => {
      if (ui.op.tab !== 'orders') { admLeave(() => { if (ui.op.adm.sel === 'new') admOpenSec(ui.op.adm.sec); ui.op.pane = 'list'; renderOp(); }); return; }
      ui.op.pane = 'list';
      renderOp();
    },
    tab: (el) => {
      const id = el.dataset.id;
      if (id === ui.op.tab) return;
      const open = () => { ui.op.tab = id; ui.op.pane = 'list'; ui.op.adm.saved = 0; if (id !== 'orders') admOpenSec(id === 'menu' ? 'dishes' : id); renderOp(); };
      if (ui.op.tab !== 'orders') admLeave(open); else open();
    },
    'adm-sec': (el) => {
      const id = el.dataset.id;
      if (id === ui.op.adm.sec) return;
      admLeave(() => { ui.op.adm.saved = 0; admOpenSec(id); ui.op.pane = 'list'; renderOp(); });
    },
    'adm-sel': (el) => {
      const id = el.dataset.id;
      if (id === ui.op.adm.sel) { ui.op.pane = 'detail'; renderOp(); return; }
      admLeave(() => { ui.op.adm.saved = 0; admOpenItem(id); ui.op.pane = 'detail'; renderOp(); });
    },
    'adm-new': () => admLeave(() => {
      admOpenItem('new');
      ui.op.pane = 'detail';
      renderOp();
      const n = $('#op .adm-fields input, #op .adm-fields select');
      if (n) n.focus();
    }),
    'adm-stock': (el) => {
      const id = el.dataset.id;
      setStk(id, ui.op.branch, { out: !stk(id, ui.op.branch).out });
      admStockEcho();
      admSync();
      renderOp();
    },
    'adm-only': () => { const a = ui.op.adm; a.only = !a.only; renderOp(); },
    'adm-stk-out': (el) => { const a = ui.op.adm; const s = a.draft.stock[el.dataset.id]; s.out = !s.out; a.saved = 0; renderOp(); },
    'adm-var-add': () => {
      const a = ui.op.adm;
      a.draft.vars.push({ label: '', price: '' });
      a.saved = 0;
      renderOp();
      const inp = $(`#op [data-adm="var"][data-i="${a.draft.vars.length - 1}"][data-f="label"]`);
      if (inp) inp.focus();
    },
    'adm-var-del': (el) => { const a = ui.op.adm; a.draft.vars.splice(+el.dataset.i, 1); a.err = {}; a.saved = 0; renderOp(); },
    'adm-kind': (el) => { const a = ui.op.adm; a.draft.kind = el.dataset.id; a.err = {}; a.saved = 0; renderOp(); },
    'adm-promo-on': (el) => {
      const a = ui.op.adm;
      const p = state.promos.find((x) => x.id === el.dataset.id);
      p.on = !p.on;
      if (a.draft && a.draft.id === p.id) { const b = JSON.parse(a.base); b.on = p.on; a.base = JSON.stringify(b); a.draft.on = p.on; }
      admSync();
      renderOp();
    },
    'adm-pts': (el) => {
      const a = ui.op.adm;
      const c = state.clients.find((x) => x.id === a.sel);
      const n = parseInt(a.adj.n, 10) || 0;
      const sub = el.dataset.id === 'sub';
      const err = !n ? 'Напишите, сколько баллов.' : sub && n > c.points ? `У клиента только ${pts(c.points)}: больше списать нельзя.` : '';
      if (err) { a.err = { adjn: err }; a.saved = 0; renderOp(); const i = $('#op [data-adm="adjn"]'); if (i) i.focus(); return; }
      addPts(c.id, sub ? -n : n, a.adj.why.trim() || (sub ? 'Списано рестораном' : 'Начислено рестораном'));
      a.adj = { n: '', why: '' };
      a.err = {};
      admSaved(sub ? `Списали ${pts(n)}. Клиент увидит это в истории.` : `Начислили ${pts(n)}. Клиент увидит это в истории.`);
      admSync();
      renderOp();
    },
    'adm-toggle': (el) => { const a = ui.op.adm; a.draft[el.dataset.id] = !a.draft[el.dataset.id]; a.saved = 0; renderOp(); },
    'adm-photo-off': () => { const a = ui.op.adm; a.draft.img = ''; delete a.err.photo; a.saved = 0; renderOp(); },
    'adm-save': () => admSave(),
    'adm-reset': () => {
      const a = ui.op.adm;
      if (a.sel === 'new') { admOpenSec(a.sec); ui.op.pane = 'list'; } else if (a.sel) admOpenItem(a.sel); else admOpenSec(a.sec);
      renderOp();
    },
    'adm-del': () => { ui.op.adm.confirm = 'delete'; renderOp(); },
    'adm-del-yes': () => admDelete(),
    'adm-keep': () => { admSet({ err: ui.op.adm.err }); renderOp(); },
    'adm-leave-save': () => {
      const next = ui.op.adm.next;
      if (admSave() && next) next();
    },
    'adm-leave-drop': () => {
      const a = ui.op.adm;
      const next = a.next;
      admSet({ draft: null, base: '' });
      if (next) next();
    },
    'adm-row-add': () => {
      const a = ui.op.adm;
      const id = { addons: 'a', cats: 'c', secs: 's' }[a.sec] + Date.now().toString(36);
      a.draft.list.push(a.sec === 'addons' ? { id, name: '', price: '' } : a.sec === 'cats' ? { id, name: '', sec: (state.menu.sections[0] || {}).id || '' } : { id, name: '' });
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
    if (ticks % 20 === 0 && operatorVisible() && ui.op.tab === 'orders') renderOp();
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
    else if (t.dataset.osel === 'branch') {
      const v = t.value;
      const go = () => { Object.assign(ui.op, { branch: v, sel: null, confirm: false, courier: null }); renderOp(); };
      if (ui.op.tab === 'orders') go(); else admLeave(go);
    }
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
  /* Адрес с #operator открывает экран ресторана, #menu, #promos, #points и #branches — сразу нужный раздел. */
  const hashTab = location.hash.slice(1);
  if (hashTab === 'operator' || OP_TABS.some((x) => x[0] === hashTab)) setView('operator');
  if (hashTab !== 'orders' && OP_TABS.some((x) => x[0] === hashTab)) { ui.op.tab = hashTab; admOpenSec(hashTab === 'menu' ? 'dishes' : hashTab); }
  renderApp();
  renderOp();
  tick();
  setInterval(tick, 1000);
})();
