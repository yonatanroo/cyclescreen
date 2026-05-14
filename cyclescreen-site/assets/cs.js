/* ════════════════════════════════════════════════════════════════════════════
 *  CycleScreen — Client SDK (v2 · launch-ready)
 *  ────────────────────────────────────────────────────────────────────────────
 *  Dual-mode async API:
 *    • DEMO mode (default):  localStorage backend, works in-browser instantly
 *    • LIVE mode:            Supabase backend, multi-device, realtime
 *
 *  To enable LIVE mode, add to your HTML BEFORE loading cs.js:
 *
 *    <script>
 *      window.CS_CONFIG = {
 *        supabaseUrl: 'https://xxxxx.supabase.co',
 *        supabaseAnonKey: 'eyJhbGc...',
 *      };
 *    </script>
 *    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 *    <script src="assets/cs.js"></script>
 *
 *  API (all data methods return Promise):
 *    await CS.auth.signIn(email, password) → user | null
 *    await CS.auth.signUp(email, password, shop) → user
 *    await CS.auth.signOut()
 *    CS.auth.user() → cached user (sync)
 *
 *    await CS.leads.create({...}) → lead
 *    await CS.leads.listForShop(slug) → leads[]
 *    await CS.leads.listAll() → leads[]
 *    await CS.leads.updateStatus(id, status) → lead
 *    await CS.leads.stats(slug?) → { total, new, converted, revenue, ... }
 *    CS.leads.subscribe(callback) → unsub
 *
 *    await CS.devices.list() → devices[]
 *    await CS.devices.heartbeat({ device_id, firmware, ip })
 *
 *    await CS.promotions.listForShop(slug) → promotions[]
 *    await CS.promotions.create({...})
 *
 *    CS.shops.get(slug) → shop (sync, hardcoded — overrideable via Supabase later)
 *    CS.catalog.recommend(answers) → bike (sync, deterministic)
 *    CS.utils.fmtPhone(p), fmtEur(n), timeAgo(iso)
 * ══════════════════════════════════════════════════════════════════════════ */
(function (window) {
  'use strict';

  // ═══════════════ CONFIG ═══════════════
  const cfg = window.CS_CONFIG || {};
  const LIVE = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase?.createClient);
  const supa = LIVE
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      })
    : null;

  // ═══════════════ LOCAL STORE (demo + cache) ═══════════════
  const DB_KEY = 'cs_data_v2';
  const SESS_KEY = 'cs_session_v2';
  function loadDB() {
    try { return JSON.parse(localStorage.getItem(DB_KEY)) || { leads: [], promotions: [], devices: [] }; }
    catch { return { leads: [], promotions: [], devices: [] }; }
  }
  function saveDB(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} }

  // ═══════════════ SHOPS REGISTRY (hardcoded — uses Supabase shops in live mode) ═══════════════
  const SHOPS = [
    { slug: 'velektro', name: 'Velektro', city: 'Hasselt',    primary_color: '#D69845', plan: 'PRO',     locations: ['Hasselt','Gent','Pelt'] },
    { slug: 'cyclehub', name: 'CycleHub', city: 'Antwerpen',  primary_color: '#2563EB', plan: 'MULTI',   locations: ['Antwerpen','Brussel'] },
    { slug: 'ridemore', name: 'RideMore', city: 'Mechelen',   primary_color: '#10B981', plan: 'STARTER', locations: ['Mechelen'] },
    { slug: 'pedalo',   name: 'Pedalo',   city: 'Brugge',     primary_color: '#7C3AED', plan: 'PRO',     locations: ['Brugge'] },
  ];

  // Live mode: cache shops from Supabase on init
  let SHOPS_CACHE = [...SHOPS];
  async function loadShopsFromSupabase() {
    if (!LIVE) return;
    const { data } = await supa.from('shops').select('*');
    if (data) SHOPS_CACHE = data.map(s => ({
      id: s.id, slug: s.slug, name: s.name, city: s.city,
      primary_color: s.primary_color || '#D69845',
      plan: s.plan, locations: s.locations || [s.city],
    }));
  }

  // ═══════════════ MASTER BIKE CATALOG ═══════════════
  const BIKES = [
    { id:'leone-urban',      brand:'Leone',            name:'Urban C7',                category:'city',          electric:true,  msrp:1999, lease:39,  range_km:70,  uses:['woonwerk','recreatief'],          terrains:['stad','plat'],          features:['Eigen Velektro-merk · uitstekende prijs/kwaliteit','Bafang middenmotor, 70 km bereik','Riemaandrijving — onderhoudsvrij','Geïntegreerde verlichting & bagagedrager'] },
    { id:'gazelle-ultimate', brand:'Gazelle',          name:'Ultimate C8 HMB',         category:'city',          electric:true,  msrp:3299, lease:65,  range_km:100, uses:['woonwerk','recreatief'],          terrains:['stad','plat'],          features:['Bosch Performance Line motor','Bereik tot 100 km','Comfortabele rechte zit','5 jaar garantie'] },
    { id:'cube-touring',     brand:'Cube',             name:'Touring Hybrid Pro 625',  category:'city',          electric:true,  msrp:2899, lease:56,  range_km:110, uses:['woonwerk','recreatief'],          terrains:['stad','plat','gravel'], features:['Bosch Performance Line CX','625 Wh accu — bereik 110 km','Schwalbe Marathon banden','12 versnellingen Shimano Deore'] },
    { id:'cowboy-4st',       brand:'Cowboy',           name:'4 ST',                    category:'city',          electric:true,  msrp:2490, lease:49,  range_km:70,  uses:['woonwerk'],                       terrains:['stad'],                 features:['Belgisch design · ingebouwde GPS','App-gestuurd, automatische ondersteuning','Lichtgewicht 18,9 kg','Diefstalbeveiliging via app'] },
    { id:'stromer-st3',      brand:'Stromer',          name:'ST3 Pinion',              category:'speed-pedelec', electric:true,  msrp:6890, lease:98,  range_km:180, uses:['woonwerk','sportief'],            terrains:['stad','plat'],          features:['Speed-pedelec — tot 45 km/u','Bereik tot 180 km','Pinion-versnellingsbak','ABS-remsysteem'] },
    { id:'rm-charger',       brand:'Riese & Müller',   name:'Charger4 GT Touring',     category:'city',          electric:true,  msrp:5999, lease:119, range_km:140, uses:['woonwerk','sportief','recreatief'], terrains:['stad','plat','gravel'], features:['Bosch Performance Line CX','Volledige uitrusting voor lange ritten','Comfort vering','Made in Germany'] },
    { id:'rm-nevo',          brand:'Riese & Müller',   name:'Nevo4 Vario',             category:'comfort',       electric:true,  msrp:5299, lease:105, range_km:120, uses:['recreatief','woonwerk'],          terrains:['stad','plat'],          features:['Lage instap, ideaal comfort','Bosch automatische versnellingen','Geveerde voorvork','Premium afwerking'] },
    { id:'gazelle-easyflow', brand:'Gazelle',          name:'Easyflow HMB',            category:'comfort',       electric:true,  msrp:3799, lease:75,  range_km:90,  uses:['recreatief','woonwerk'],          terrains:['stad','plat'],          features:['Extra lage instap','Bosch motor, stille rit','7 versnellingen Shimano Nexus','Onbezorgd ouder worden op de fiets'] },
    { id:'cube-reaction',    brand:'Cube',             name:'Reaction Hybrid Pro 750', category:'mtb',           electric:true,  msrp:3099, lease:60,  range_km:100, uses:['sportief','recreatief'],          terrains:['mtb','gravel'],         features:['Bosch CX motor, 750 Wh accu','Hardtail — 100mm voorvering','12-speed Shimano Deore','Voor pittige boswegen'] },
    { id:'specialized-levo', brand:'Specialized',      name:'Turbo Levo Comp',         category:'mtb',           electric:true,  msrp:5999, lease:119, range_km:100, uses:['sportief'],                       terrains:['mtb'],                  features:['Full-suspension e-MTB','Specialized 2.2 motor','Bereik 5+ uur','Voor pittige trails'] },
    { id:'tern-gsd',         brand:'Tern',             name:'GSD S10',                 category:'cargo',         electric:true,  msrp:4999, lease:99,  range_km:80,  uses:['kinderen','woonwerk','recreatief'], terrains:['stad','plat'],          features:['Compact e-cargo','Bosch Cargo Line','Tot 200 kg laadvermogen','Plek voor 2 kindjes'] },
    { id:'urban-arrow',      brand:'Urban Arrow',      name:'Family',                  category:'cargo',         electric:true,  msrp:5299, lease:105, range_km:70,  uses:['kinderen','recreatief'],          terrains:['stad','plat'],          features:['De bakfiets-referentie','Bosch Performance Cargo Line','Voor 2-3 kinderen','Modulaire bak'] },
    { id:'specialized-allez',brand:'Specialized',      name:'Allez Sport',             category:'road',          electric:false, msrp:1899, lease:0,   range_km:0,   uses:['sportief'],                       terrains:['plat','stad','gravel'], features:['Klassieke racefiets','Shimano 105 schakeling','Lichtgewicht','Ideaal voor kilometers maken'] },
    { id:'ridley-kanzo',     brand:'Ridley',           name:'Kanzo A',                 category:'gravel',        electric:false, msrp:2199, lease:0,   range_km:0,   uses:['sportief','recreatief'],          terrains:['gravel','plat'],        features:['Belgische topbouw','Gravelbanden 40mm','Shimano GRX','Avontuur op én naast de weg'] },
    { id:'woom-4',           brand:'Woom',             name:'4',                       category:'kids',          electric:false, msrp:549,  lease:0,   range_km:0,   uses:['kinderen'],                       terrains:['stad','plat','mtb'],    features:['Voor kinderen 6-9 jaar','Lichtgewicht 7,7 kg','Kindvriendelijke remhandvatten','8 versnellingen'] },
  ];

  // ═══════════════ DEMO USERS (only used in demo mode) ═══════════════
  const DEMO_USERS = [
    { email: 'admin@cyclescreen.io', password: 'demo1234', role: 'admin', name: 'Stijn Roosen' },
    { email: 'tom@velektro.be',       password: 'demo1234', role: 'shop',  name: 'Tom Verstraeten',  shop_slug: 'velektro', shop_name: 'Velektro' },
    { email: 'sofie@cyclehub.be',     password: 'demo1234', role: 'shop',  name: 'Sofie Janssens',   shop_slug: 'cyclehub', shop_name: 'CycleHub' },
    { email: 'bart@ridemore.be',      password: 'demo1234', role: 'shop',  name: 'Bart De Wilde',    shop_slug: 'ridemore', shop_name: 'RideMore' },
  ];

  // ═══════════════ CACHED SESSION ═══════════════
  let cachedUser = null;
  try { cachedUser = JSON.parse(localStorage.getItem(SESS_KEY)); } catch {}

  // ═══════════════ AUTH (dual-mode) ═══════════════
  const auth = {
    // Sync getter — returns cached
    user() { return cachedUser; },

    async signIn(email, password) {
      email = (email || '').toLowerCase().trim();
      if (LIVE) {
        const { data, error } = await supa.auth.signInWithPassword({ email, password });
        if (error || !data?.user) return null;
        // Load profile
        const { data: profile } = await supa.from('profiles').select('*, shops(slug, name, locations)').eq('id', data.user.id).maybeSingle();
        if (!profile) return null;
        cachedUser = {
          id: data.user.id, email: data.user.email,
          name: profile.name || data.user.email,
          role: profile.role || 'shop',
          shop_slug: profile.shops?.slug,
          shop_name: profile.shops?.name,
          shop_locations: profile.shops?.locations || [],
        };
        try { localStorage.setItem(SESS_KEY, JSON.stringify(cachedUser)); } catch {}
        return cachedUser;
      }
      // Demo mode
      const u = DEMO_USERS.find(x => x.email === email && x.password === password);
      if (!u) return null;
      cachedUser = { email: u.email, role: u.role, name: u.name, shop_slug: u.shop_slug, shop_name: u.shop_name };
      try { localStorage.setItem(SESS_KEY, JSON.stringify(cachedUser)); } catch {}
      return cachedUser;
    },

    /**
     * Sign up a new shop owner with their shop.
     * @param {object} opts - { email, password, name, shopName, shopCity, shopColor }
     */
    async signUp(opts) {
      const { email, password, name, shopName, shopCity, shopColor } = opts;
      const slug = (shopName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      if (LIVE) {
        // 1. Auth signup
        const { data: signupData, error: signupError } = await supa.auth.signUp({ email, password });
        if (signupError) throw new Error(signupError.message);
        const userId = signupData.user?.id;
        if (!userId) throw new Error('Signup faalde — geen user_id ontvangen.');

        // 2. Create shop
        const { data: shop, error: shopError } = await supa.from('shops').insert({
          slug, name: shopName, city: shopCity,
          primary_color: shopColor || '#D69845',
          locations: [shopCity],
          plan: 'STARTER',
          active: true,
        }).select().single();
        if (shopError) throw new Error('Winkel aanmaken faalde: ' + shopError.message);

        // 3. Update profile (auto-created via trigger) to link to shop
        await supa.from('profiles').update({
          name, role: 'shop', shop_id: shop.id,
        }).eq('id', userId);

        // 4. Auto-login (if email confirmation disabled)
        await this.signIn(email, password);
        return { user_id: userId, shop };
      }
      // Demo mode: just create in localStorage
      DEMO_USERS.push({
        email: email.toLowerCase(), password,
        role: 'shop', name, shop_slug: slug, shop_name: shopName,
      });
      SHOPS.push({ slug, name: shopName, city: shopCity, primary_color: shopColor || '#D69845', plan: 'STARTER', locations: [shopCity] });
      SHOPS_CACHE = [...SHOPS];
      return this.signIn(email, password);
    },

    async signOut() {
      if (LIVE) await supa.auth.signOut();
      cachedUser = null;
      try { localStorage.removeItem(SESS_KEY); } catch {}
    },

    /** Redirect to login if not authenticated, or to home if wrong role. */
    require(role) {
      const u = this.user();
      if (!u) { window.location.href = 'shop-login.html'; return null; }
      if (role && u.role !== role) { window.location.href = 'index.html'; return null; }
      return u;
    },
  };

  // ═══════════════ LEADS ═══════════════
  function broadcastLead(lead) {
    try { window.dispatchEvent(new CustomEvent('cs:lead', { detail: lead })); } catch {}
  }

  const leads = {
    async create(data) {
      const payload = Object.assign({
        status: 'NEW',
        created_at: new Date().toISOString(),
        contacted_at: null,
      }, data);

      if (LIVE) {
        // Look up shop_id from slug
        const { data: shop } = await supa.from('shops').select('id').eq('slug', payload.shop_slug).maybeSingle();
        const { data: lead, error } = await supa.from('leads').insert({
          shop_id: shop?.id,
          shop_location: payload.shop_location,
          phone: payload.phone,
          name: payload.name,
          bike_id: payload.bike_id,
          bike_brand: payload.bike_brand,
          bike_name: payload.bike_name,
          bike_price: payload.bike_price,
          bike_lease: payload.bike_lease,
          answers: payload.answers,
          status: 'NEW',
        }).select().single();
        if (error) throw error;
        broadcastLead(lead);
        return lead;
      }
      // Demo mode
      const db = loadDB();
      const lead = Object.assign({ id: 'lead_' + Math.random().toString(36).slice(2,11) + Date.now().toString(36) }, payload);
      db.leads.unshift(lead);
      saveDB(db);
      broadcastLead(lead);
      return lead;
    },

    async listForShop(slug) {
      if (LIVE) {
        const { data } = await supa.from('leads').select('*, shops!inner(slug, name)').eq('shops.slug', slug).order('created_at', { ascending: false });
        return (data || []).map(normalizeLead);
      }
      return loadDB().leads.filter(l => l.shop_slug === slug);
    },

    async listAll() {
      if (LIVE) {
        const { data } = await supa.from('leads').select('*, shops(slug, name)').order('created_at', { ascending: false }).limit(200);
        return (data || []).map(normalizeLead);
      }
      return loadDB().leads.slice();
    },

    async updateStatus(id, status) {
      if (LIVE) {
        const patch = { status };
        if (status === 'CONTACTED') patch.contacted_at = new Date().toISOString();
        const { data } = await supa.from('leads').update(patch).eq('id', id).select().single();
        broadcastLead(data);
        return data;
      }
      const db = loadDB();
      const lead = db.leads.find(l => l.id === id);
      if (!lead) return null;
      lead.status = status;
      if (status === 'CONTACTED' && !lead.contacted_at) lead.contacted_at = new Date().toISOString();
      saveDB(db);
      broadcastLead(lead);
      return lead;
    },

    async stats(slug) {
      const list = slug ? await this.listForShop(slug) : await this.listAll();
      const now = Date.now();
      const week = 7 * 86400000;
      const sumPrice = (a) => a.reduce((s, l) => s + (l.bike_price || 0), 0);
      const sold = list.filter(l => l.status === 'CONVERTED');
      return {
        total: list.length,
        new: list.filter(l => l.status === 'NEW').length,
        contacted: list.filter(l => l.status === 'CONTACTED').length,
        converted: sold.length,
        lost: list.filter(l => l.status === 'LOST').length,
        weekTotal: list.filter(l => new Date(l.created_at).getTime() > now - week).length,
        revenue: sumPrice(sold),
        avgTicket: sold.length ? Math.round(sumPrice(sold) / sold.length) : 0,
        conversionRate: list.length ? Math.round((sold.length / list.length) * 100) : 0,
      };
    },

    /** Subscribe to lead changes (Supabase realtime in live, custom event in demo) */
    subscribe(fn) {
      const handler = (e) => fn(e.detail || null);
      window.addEventListener('cs:lead', handler);
      window.addEventListener('storage', (e) => { if (e.key === DB_KEY) fn(null); });

      let unsubSupa = () => {};
      if (LIVE) {
        const channel = supa
          .channel('cs-leads')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, (payload) => fn(payload.new))
          .subscribe();
        unsubSupa = () => supa.removeChannel(channel);
      }
      return () => { window.removeEventListener('cs:lead', handler); unsubSupa(); };
    },
  };

  function normalizeLead(l) {
    return {
      ...l,
      shop_slug: l.shops?.slug || l.shop_slug,
      shop_name: l.shops?.name || l.shop_name,
    };
  }

  // ═══════════════ DEVICES ═══════════════
  const devices = {
    async list() {
      if (LIVE) {
        const { data } = await supa.from('devices').select('*, shops(slug, name)').order('id');
        return (data || []).map(d => ({
          ...d,
          shop_slug: d.shops?.slug,
          shop_name: d.shops?.name,
        }));
      }
      return loadDB().devices || [];
    },
    async listForShop(slug) {
      const all = await this.list();
      return all.filter(d => d.shop_slug === slug);
    },
    async heartbeat({ device_id, firmware, ip }) {
      if (LIVE) {
        const patch = { last_heartbeat: new Date().toISOString() };
        if (firmware) patch.firmware = firmware;
        if (ip) patch.ip = ip;
        const { data } = await supa.from('devices').update(patch).eq('id', device_id).select().single();
        return data;
      }
      const db = loadDB();
      const d = (db.devices || []).find(x => x.id === device_id);
      if (!d) return null;
      d.last_heartbeat = new Date().toISOString();
      if (firmware) d.firmware = firmware;
      if (ip) d.ip = ip;
      saveDB(db);
      return d;
    },
    isOnline(d) {
      if (!d?.last_heartbeat) return false;
      return Date.now() - new Date(d.last_heartbeat).getTime() < 5 * 60_000;
    },
  };

  // ═══════════════ PROMOTIONS ═══════════════
  const promotions = {
    async list() {
      if (LIVE) {
        const { data } = await supa.from('promotions').select('*, shops(slug, name)').order('starts_at', { ascending: false });
        return data || [];
      }
      return loadDB().promotions || [];
    },
    async listForShop(slug) {
      if (LIVE) {
        const { data } = await supa.from('promotions').select('*, shops(slug)').or(`shop_id.is.null,shops.slug.eq.${slug}`);
        return data || [];
      }
      return (loadDB().promotions || []).filter(p => !p.shop_slug || p.shop_slug === slug);
    },
    async create(data) {
      if (LIVE) {
        const { data: p, error } = await supa.from('promotions').insert(data).select().single();
        if (error) throw error;
        return p;
      }
      const db = loadDB();
      db.promotions = db.promotions || [];
      const promo = Object.assign({ id: 'promo_' + Math.random().toString(36).slice(2,11), active: true, impressions: 0, taps: 0 }, data);
      db.promotions.unshift(promo);
      saveDB(db);
      return promo;
    },
    async delete(id) {
      if (LIVE) {
        await supa.from('promotions').delete().eq('id', id);
        return;
      }
      const db = loadDB();
      db.promotions = (db.promotions || []).filter(p => p.id !== id);
      saveDB(db);
    },
  };

  // ═══════════════ SHOPS (read-only in cs.js — managed via admin) ═══════════════
  const shops = {
    get list() { return SHOPS_CACHE; },
    get(slug) { return SHOPS_CACHE.find(s => s.slug === slug); },
    async reload() { await loadShopsFromSupabase(); return SHOPS_CACHE; },
  };

  // ═══════════════ CATALOG ═══════════════
  const catalog = {
    list() { return BIKES.slice(); },
    get(id) { return BIKES.find(b => b.id === id); },
    recommend(answers) {
      const budget = parseInt(answers.budget) || 2250;
      const scored = BIKES.map(b => {
        let s = 0;
        if (b.uses.includes(answers.use)) s += 35;
        if ((answers.electric === 'ja') === b.electric) s += 30; else s -= 25;
        if (b.terrains.includes(answers.terrain)) s += 25;
        if (answers.leasing === 'ja' && b.lease > 0) s += 12;
        if (answers.leasing === 'nee' && b.lease === 0) s += 4;
        const diff = Math.abs(b.msrp - budget);
        if (diff < 400) s += 30;
        else if (diff < 900) s += 18;
        else if (diff < 1800) s += 6;
        else s -= 8;
        if (b.msrp > budget * 1.6) s -= 35;
        return { b, s };
      });
      scored.sort((x, y) => y.s - x.s);
      return scored[0]?.b;
    },
  };

  // ═══════════════ UTILS ═══════════════
  const utils = {
    timeAgo(iso) {
      if (!iso) return 'nooit';
      const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
      if (s < 60) return `${s}s`;
      const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
      const h = Math.floor(m / 60); if (h < 24) return `${h}u`;
      const d = Math.floor(h / 24); if (d < 30) return `${d}d`;
      return new Intl.DateTimeFormat('nl-BE', { day:'2-digit', month:'2-digit' }).format(new Date(iso));
    },
    fmtPhone(p) {
      if (!p) return '';
      const d = p.replace(/\D/g, '');
      if (d.startsWith('32') && d.length === 11) return `+32 ${d.slice(2,5)} ${d.slice(5,7)} ${d.slice(7,9)} ${d.slice(9,11)}`;
      return p;
    },
    fmtEur(n) { return '€ ' + (n || 0).toLocaleString('nl-BE'); },
  };

  // ═══════════════ SEED (demo mode only) ═══════════════
  const seed = {
    async run() {
      if (LIVE) return; // production data comes from Supabase
      const db = loadDB();
      if (db.leads.length > 0) return;
      const now = Date.now();
      const min = 60_000, hour = 3_600_000, day = 86_400_000;

      db.leads = [
        { id:'lead_seed1', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Hasselt', phone:'+32477123456', bike_id:'stromer-st3',       bike_brand:'Stromer',       bike_name:'ST3 Pinion',          bike_price:6890, bike_lease:98,  status:'NEW',       created_at:new Date(now - 2*min).toISOString(),  contacted_at:null, answers:{use:'woonwerk',electric:'ja',budget:6000,height:182,terrain:'stad',leasing:'ja'} },
        { id:'lead_seed2', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Gent',    phone:'+32486987654', bike_id:'gazelle-ultimate',  bike_brand:'Gazelle',       bike_name:'Ultimate C8 HMB',     bike_price:3299, bike_lease:65,  status:'NEW',       created_at:new Date(now - 18*min).toISOString(), contacted_at:null, answers:{use:'recreatief',electric:'ja',budget:2250,height:168,terrain:'plat',leasing:'misschien'} },
        { id:'lead_seed3', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Hasselt', phone:'+32499555111', bike_id:'cube-reaction',     bike_brand:'Cube',          bike_name:'Reaction Hybrid Pro', bike_price:3099, bike_lease:60,  status:'CONTACTED', created_at:new Date(now - hour).toISOString(),    contacted_at:new Date(now - 30*min).toISOString(), answers:{use:'sportief',electric:'ja',budget:3750,height:178,terrain:'mtb',leasing:'ja'} },
        { id:'lead_seed4', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Pelt',    phone:'+32478112233', bike_id:'urban-arrow',       bike_brand:'Urban Arrow',   bike_name:'Family',              bike_price:5299, bike_lease:105, status:'CONVERTED', created_at:new Date(now - 3*hour).toISOString(),  contacted_at:new Date(now - 2*hour).toISOString(), answers:{use:'kinderen',electric:'ja',budget:6000,height:175,terrain:'stad',leasing:'ja'} },
        { id:'lead_seed5', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Gent',    phone:'+32472334455', bike_id:'specialized-allez', bike_brand:'Specialized',   bike_name:'Allez Sport',         bike_price:1899, bike_lease:0,   status:'NEW',       created_at:new Date(now - 5*hour).toISOString(),  contacted_at:null, answers:{use:'sportief',electric:'nee',budget:2250,height:181,terrain:'plat',leasing:'nee'} },
        { id:'lead_seed6', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Hasselt', phone:'+32489112299', bike_id:'rm-nevo',           bike_brand:'Riese & Müller', bike_name:'Nevo4 Vario',         bike_price:5299, bike_lease:105, status:'CONTACTED', created_at:new Date(now - day).toISOString(),     contacted_at:new Date(now - 22*hour).toISOString(), answers:{use:'recreatief',electric:'ja',budget:3750,height:172,terrain:'stad',leasing:'ja'} },
        { id:'lead_seed7', shop_slug:'velektro', shop_name:'Velektro', shop_location:'Gent',    phone:'+32477998877', bike_id:'specialized-allez', bike_brand:'Specialized',   bike_name:'Allez Sport',         bike_price:1899, bike_lease:0,   status:'LOST',      created_at:new Date(now - 2*day).toISOString(),   contacted_at:new Date(now - 1.5*day).toISOString(), answers:{use:'sportief',electric:'nee',budget:2250,height:179,terrain:'plat',leasing:'nee'} },
        { id:'lead_seed8', shop_slug:'cyclehub', shop_name:'CycleHub', shop_location:'Antwerpen', phone:'+32472665544', bike_id:'rm-charger',      bike_brand:'Riese & Müller', bike_name:'Charger4 GT',         bike_price:5999, bike_lease:119, status:'NEW',       created_at:new Date(now - 25*min).toISOString(), contacted_at:null, answers:{use:'sportief',electric:'ja',budget:6000,height:185,terrain:'gravel',leasing:'ja'} },
        { id:'lead_seed9', shop_slug:'cyclehub', shop_name:'CycleHub', shop_location:'Antwerpen', phone:'+32488112233', bike_id:'cube-touring',    bike_brand:'Cube',          bike_name:'Touring Hybrid Pro',  bike_price:2899, bike_lease:56,  status:'CONVERTED', created_at:new Date(now - 4*hour).toISOString(),  contacted_at:new Date(now - 3*hour).toISOString(), answers:{use:'woonwerk',electric:'ja',budget:2250,height:174,terrain:'stad',leasing:'ja'} },
        { id:'lead_seed10', shop_slug:'ridemore', shop_name:'RideMore', shop_location:'Mechelen', phone:'+32475554433', bike_id:'leone-urban',     bike_brand:'Leone',          bike_name:'Urban C7',             bike_price:1999, bike_lease:39,  status:'CONTACTED', created_at:new Date(now - 2*hour).toISOString(),  contacted_at:new Date(now - hour).toISOString(), answers:{use:'woonwerk',electric:'ja',budget:2250,height:170,terrain:'stad',leasing:'misschien'} },
      ];

      db.devices = [
        { id:'cs-pi-001', shop_slug:'velektro', shop_name:'Velektro Hasselt', location:'Ingang',        ip:'192.168.1.42', mac:'b8:27:eb:4a:7c:1d', firmware:'v2.1.4', last_heartbeat:new Date(now - 30*1000).toISOString(),  uptime_days:4,  finish:'Matte Black' },
        { id:'cs-pi-002', shop_slug:'velektro', shop_name:'Velektro Gent',    location:'E-bike sectie', ip:'192.168.2.18', mac:'b8:27:eb:5e:91:a4', firmware:'v2.1.4', last_heartbeat:new Date(now - 12*1000).toISOString(),  uptime_days:12, finish:'Pearl White' },
        { id:'cs-pi-003', shop_slug:'velektro', shop_name:'Velektro Pelt',    location:'Kassa',         ip:'192.168.3.7',  mac:'b8:27:eb:1f:88:e2', firmware:'v2.1.4', last_heartbeat:new Date(now - 45*1000).toISOString(),  uptime_days:7,  finish:'Brushed Silver' },
        { id:'cs-pi-004', shop_slug:'cyclehub', shop_name:'CycleHub Antwerpen', location:'Centraal',    ip:'192.168.5.12', mac:'b8:27:eb:33:a1:9f', firmware:'v2.1.4', last_heartbeat:new Date(now - 15*1000).toISOString(),  uptime_days:21, finish:'Matte Black' },
        { id:'cs-pi-005', shop_slug:'pedalo',   shop_name:'Pedalo Brugge',    location:'Etalage',       ip:'192.168.7.4',  mac:'b8:27:eb:91:32:7a', firmware:'v2.1.3', last_heartbeat:new Date(now - 20*1000).toISOString(),  uptime_days:38, finish:'Matte Black' },
        { id:'cs-pi-006', shop_slug:'ridemore', shop_name:'RideMore Mechelen', location:'Ingang',       ip:'192.168.9.20', mac:'b8:27:eb:de:45:11', firmware:'v2.1.4', last_heartbeat:new Date(now - 50*1000).toISOString(),  uptime_days:2,  finish:'Brushed Silver' },
      ];

      db.promotions = [
        { id:'promo_seed1', shop_slug:null, title:'Lente-actie: gratis fietshelm', description:'Bij elke nieuwe e-bike krijgt de klant een Bell Trace helm cadeau (t.w.v. €89).', starts_at:new Date(now - 7*day).toISOString(), ends_at:new Date(now + 3*day + 14*hour).toISOString(), active:true, impressions: 2842, taps: 312 },
      ];

      saveDB(db);
    },
    reset() {
      try { localStorage.removeItem(DB_KEY); localStorage.removeItem(SESS_KEY); cachedUser = null; } catch {}
    },
  };

  // ═══════════════ INIT ═══════════════
  if (LIVE) {
    // Refresh session on load
    supa.auth.getSession().then(({ data }) => {
      if (data?.session?.user) {
        // Re-load profile to refresh cached user
        supa.from('profiles').select('*, shops(slug, name, locations)').eq('id', data.session.user.id).maybeSingle().then(({ data: p }) => {
          if (p) {
            cachedUser = {
              id: data.session.user.id, email: data.session.user.email,
              name: p.name, role: p.role,
              shop_slug: p.shops?.slug, shop_name: p.shops?.name,
              shop_locations: p.shops?.locations || [],
            };
            try { localStorage.setItem(SESS_KEY, JSON.stringify(cachedUser)); } catch {}
          }
        });
      }
    });
    loadShopsFromSupabase();
  } else {
    seed.run();
  }

  // ═══════════════ EXPORT ═══════════════
  window.CS = {
    config: { mode: LIVE ? 'live' : 'demo' },
    auth, leads, devices, promotions, shops, catalog, utils, seed,
    /** Convenience: subscribe to all data changes */
    onUpdate(fn) {
      window.addEventListener('cs:lead', fn);
      window.addEventListener('storage', (e) => { if (e.key === DB_KEY) fn(e); });
    },
  };

})(window);
