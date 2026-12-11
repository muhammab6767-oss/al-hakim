/* Общий код для сайта и админки Al Hakim: подключение к базе, демо-режим,
   иконки, форматирование. Менять ничего не нужно — настройки в config.js */
(function () {
  const CFG = Object.assign({ supabaseUrl: "", supabaseAnonKey: "", phone: "", telegram: "" }, window.AL_HAKIM_CONFIG || {});
  const LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);

  const ICONS = {
    briefs:'<path d="M12 28h76v10l-8 3q-14 8-20 33H40q-6-25-20-33l-8-3Z"/><path d="M12 38h76"/><path d="M40 74h20"/>',
    tshirt:'<path d="M35 15 20 22 8 38l12 8 6-6v48h48V40l6 6 12-8-12-16-15-7q-15 11-30 0Z"/>',
    hoodie:'<path d="M36 16q14-12 28 0l16 6 14 48-12 4-8-30v46H26V44l-8 30-12-4 14-48Z"/><path d="M36 16q14 18 28 0"/><path d="M37 64h26l-4 14H41Z"/>',
    pants:'<path d="M30 10h40l6 82H56l-6-56-6 56H24Z"/><path d="M30 19h40"/>',
    dress:'<path d="M40 10h20l2 22 18 58H20l18-58Z"/><path d="M38 34h24"/><path d="M40 10q10 8 20 0"/>',
    shirt:'<path d="M36 14 20 20 8 78l12 3 8-40v47h44V41l8 40 12-3-12-58-16-6-14 10Z"/><path d="M36 14l14 10 14-10"/><path d="M50 24v62"/><circle cx="50" cy="40" r="1.6"/><circle cx="50" cy="56" r="1.6"/><circle cx="50" cy="72" r="1.6"/>',
    jacket:'<path d="M38 12 20 20 8 80l12 3 8-38v47h44V45l8 38 12-3-12-60-18-8-12 12Z"/><path d="M38 12l12 12 12-12"/><path d="M50 24v68"/><path d="M32 62h10M58 62h10"/>',
    joggers:'<path d="M30 10h40l5 72H57l-7-46-7 46H25Z"/><path d="M30 19h40"/><path d="M25 82h18v8H25ZM57 82h18v8H57Z"/>',
    robe:'<path d="M38 12 22 18 8 62l12 4 8-24v50h44V42l8 24 12-4-14-44-16-6-12 14Z"/><path d="M38 12l12 14 12-14"/><path d="M50 26l-14 66"/><path d="M28 54h44"/>',
  };
  const ICON_NAMES = { briefs:"Трусы", tshirt:"Футболка", hoodie:"Худи", pants:"Брюки", dress:"Платье", shirt:"Рубашка / блузка", jacket:"Куртка", joggers:"Штаны на манжете", robe:"Халат" };
  const iconSvg = (name, color = "#1A1D23", w = 2.6) =>
    `<svg viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICONS[name] || ICONS.tshirt}</svg>`;

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const safeUrl = u => (typeof u === "string" && (/^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(u) || /^blob:/i.test(u))) ? u : "";
  const fmt = n => Number(n || 0).toLocaleString("ru-RU").replace(/ /g, " ");
  const money = n => "$" + (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dateRu = d => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleDateString("ru-RU"); };
  const dateTimeRu = d => { const x = new Date(d); return isNaN(x) ? "" : x.toLocaleString("ru-RU", { day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit" }); };

  // строка из базы → удобный объект товара
  const normProduct = r => ({
    id: r.id, art: r.art || "", cat: r.cat || "men", icon: r.icon || "tshirt",
    ru: r.name_ru || "", uz: r.name_uz || r.name_ru || "",
    sizes: String(r.sizes || "").split(/[,\s;]+/).filter(Boolean),
    price: Number(r.price) || 0, pack: Number(r.pack) || 1, stock: Math.max(0, Number(r.stock) || 0),
    photo: safeUrl(r.photo_url), active: r.active !== false, sort: Number(r.sort) || 0,
    updated_at: r.updated_at || r.created_at || null, raw: r,
  });

  /* ---------------- демо-режим (без Supabase) ----------------
     Данные лежат только в этом браузере. Нужен, чтобы посмотреть,
     как всё работает, до подключения настоящей базы. */
  const DEMO_PRODUCTS = [
    ["AH-100","men","briefs","Трусы мужские","Erkaklar trusiklari",0.95,150,30],
    ["AH-101","men","tshirt","Футболка мужская базовая","Erkaklar bazaviy futbolkasi",2.80,100,40],
    ["AH-102","men","hoodie","Худи мужское на флисе","Erkaklar flisli xudisi",9.50,30,12],
    ["AH-103","men","pants","Брюки мужские классические","Erkaklar klassik shimi",7.80,40,0],
    ["AH-201","women","dress","Платье женское трикотажное","Ayollar trikotaj ko'ylagi",6.50,50,25],
    ["AH-202","women","shirt","Блузка женская","Ayollar bluzkasi",4.20,60,3],
    ["AH-203","women","jacket","Куртка женская демисезонная","Ayollar mavsumiy kurtkasi",16.00,20,8],
  ].map(([art,cat,icon,name_ru,name_uz,price,pack,stock], i) => ({
    id: "demo-" + art, art, cat, icon, name_ru, name_uz, sizes: "48,50,52,54,56", price, pack, stock,
    photo_url: null, sort: i + 1, active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }));

  function demoClient() {
    const KEY = "alhakim-demo-db";
    let mem = null;
    const load = () => {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { mem = null; }
      if (!mem || !Array.isArray(mem.products)) mem = { products: DEMO_PRODUCTS.map(p => ({ ...p })), orders: [], nextOrder: 1 };
      mem.customers ||= [];
      return mem;
    };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
    let session = null;
    try { session = JSON.parse(sessionStorage.getItem("alhakim-demo-session") || "null"); } catch (e) {}

    class Q {
      constructor(t) { this.t = t; this.op = "select"; this.f = []; this.o = []; this.v = null; }
      select() { return this; }
      eq(k, v) { this.f.push([k, v]); return this; }
      order(k, opt) { this.o.push([k, !opt || opt.ascending !== false]); return this; }
      insert(v) { this.op = "insert"; this.v = v; return this; }
      upsert(v) { this.op = "upsert"; this.v = v; return this; }
      update(v) { this.op = "update"; this.v = v; return this; }
      delete() { this.op = "delete"; return this; }
      then(res, rej) { return new Promise(r => setTimeout(() => r(this.run()), 120)).then(res, rej); }
      run() {
        const db = load(), rows = db[this.t];
        if (!rows) return { data: null, error: { message: "Нет таблицы " + this.t } };
        const match = r => this.f.every(([k, v]) => r[k] === v);
        const now = new Date().toISOString();
        if (this.op === "upsert") {
          for (const v of [].concat(this.v)) { const r = rows.find(x => x.user_id === v.user_id); r ? Object.assign(r, v) : rows.push({ ...v }); }
          save(); return { data: null, error: null };
        }
        if (this.op === "insert") {
          for (const v of [].concat(this.v)) {
            if (this.t === "products") {
              if (rows.some(r => r.art === v.art)) return { error: { message: "Артикул " + v.art + " уже есть" } };
              rows.push({ id: "demo-" + Math.random().toString(36).slice(2), created_at: now, updated_at: now, active: true, sort: 0, ...v });
            } else if (this.t === "orders") rows.push({ id: db.nextOrder++, created_at: now, status: "new", note: "", user_id: session && session.user.id || null, ...v });
            else rows.push({ ...v });
          }
          save(); return { data: null, error: null };
        }
        if (this.op === "update") { rows.filter(match).forEach(r => Object.assign(r, this.v, this.t === "products" ? { updated_at: now } : {})); save(); return { data: null, error: null }; }
        if (this.op === "delete") { db[this.t] = rows.filter(r => !match(r)); save(); return { data: null, error: null }; }
        let out = rows.filter(match).map(r => ({ ...r }));
        for (const [k, asc] of this.o.slice().reverse()) out.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (asc ? 1 : -1));
        return { data: out, error: null };
      }
    }
    return {
      demo: true,
      from: t => new Q(t),
      rpc: async name => name === "my_orders"
        ? { data: session ? load().orders.filter(o => o.user_id === session.user.id).slice().reverse() : [], error: null }
        : { data: name === "is_admin" ? !!session : null, error: null },
      auth: {
        getSession: async () => ({ data: { session } }),
        signUp: async ({ email }) => {
          session = { user: { email, id: "demo-" + email, identities: [{}] } };
          try { sessionStorage.setItem("alhakim-demo-session", JSON.stringify(session)); } catch (e) {}
          return { data: { session, user: session.user }, error: null };
        },
        signInWithPassword: async ({ email }) => {
          session = { user: { email, id: "demo-" + email } };
          try { sessionStorage.setItem("alhakim-demo-session", JSON.stringify(session)); } catch (e) {}
          return { data: { session }, error: null };
        },
        signOut: async () => { session = null; try { sessionStorage.removeItem("alhakim-demo-session"); } catch (e) {} return { error: null }; },
      },
      storage: {
        from: () => ({
          upload: async (path, blob) => {
            const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
            (load().photos ||= {})[path] = url; save();
            return { data: { path }, error: null };
          },
          getPublicUrl: path => ({ data: { publicUrl: (load().photos || {})[path] || "" } }),
          remove: async paths => { const ph = load().photos || {}; paths.forEach(p => delete ph[p]); save(); return { error: null }; },
        }),
      },
    };
  }

  function makeClient() {
    if (LIVE) {
      // настоящая база; null — если библиотека Supabase не загрузилась (нет интернета)
      return (window.supabase && window.supabase.createClient)
        ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey)
        : null;
    }
    return demoClient();
  }

  window.AH = { CFG, LIVE, ICONS, ICON_NAMES, iconSvg, esc, safeUrl, fmt, money, dateRu, dateTimeRu, normProduct, makeClient, BUCKET: "product-photos" };
})();
