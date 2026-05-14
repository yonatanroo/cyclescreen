# Production setup — Supabase

Stap-voor-stap gids om van **localStorage demo** naar **echte productie-database**
te gaan. Doorlooptijd: ~30 minuten.

---

## 1. Supabase account aanmaken (5 min)

1. Ga naar [supabase.com](https://supabase.com) → **Start your project**
2. Login met GitHub (snel)
3. **New project** → kies organisatie, naam (`cyclescreen`), database-wachtwoord
4. Regio: **Frankfurt** of **Amsterdam** (laagste latency in BE)
5. Wacht tot de database up is (~2 min)

---

## 2. Database schema aanmaken (5 min)

1. In Supabase → **SQL Editor** → **+ New query**
2. Plak het script hieronder en run

```sql
-- ═══════════════ SHOPS ═══════════════
create table shops (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique not null,
  name        text not null,
  city        text not null,
  primary_color text default '#D69845',
  plan        text default 'STARTER',     -- STARTER | PRO | MULTI
  active      boolean default true,
  locations   text[] default array[]::text[],
  created_at  timestamptz default now()
);

-- ═══════════════ BIKES (master catalog) ═══════════════
create table bikes (
  id          text primary key,
  brand       text not null,
  name        text not null,
  category    text not null,
  electric    boolean default true,
  msrp        integer not null,
  lease_36mo  integer default 0,
  range_km    integer,
  motor       text,
  uses        text[] default array[]::text[],
  terrains    text[] default array[]::text[],
  features    text[] default array[]::text[],
  image_url   text,
  active      boolean default true,
  created_at  timestamptz default now()
);

-- ═══════════════ SHOP_BIKES (m2m) ═══════════════
create table shop_bikes (
  shop_id     uuid references shops(id) on delete cascade,
  bike_id     text references bikes(id) on delete cascade,
  enabled     boolean default true,
  featured    boolean default false,
  custom_price integer,
  primary key (shop_id, bike_id)
);

-- ═══════════════ DEVICES (Raspberry Pi) ═══════════════
create table devices (
  id              text primary key,    -- e.g. 'cs-pi-001'
  shop_id         uuid references shops(id) on delete cascade,
  location        text,                -- 'Ingang', 'E-bike sectie', etc.
  finish          text default 'Matte Black',
  firmware        text default 'v1.0.0',
  ip              text,
  mac             text,
  last_heartbeat  timestamptz,
  uptime_days     integer default 0,
  created_at      timestamptz default now()
);

-- ═══════════════ LEADS ═══════════════
create table leads (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid references shops(id) on delete cascade,
  shop_location   text,
  phone           text not null,
  name            text,
  bike_id         text references bikes(id) on delete set null,
  bike_brand      text,
  bike_name       text,
  bike_price      integer,
  bike_lease      integer,
  answers         jsonb,            -- { use, electric, budget, height, terrain, leasing }
  status          text default 'NEW',  -- NEW | CONTACTED | CONVERTED | LOST
  notes           text,
  contacted_at    timestamptz,
  created_at      timestamptz default now()
);
create index idx_leads_shop on leads(shop_id);
create index idx_leads_status on leads(status);
create index idx_leads_created on leads(created_at desc);

-- ═══════════════ PROMOTIONS ═══════════════
create table promotions (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid references shops(id) on delete cascade, -- null = globaal
  title           text not null,
  description     text,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  active          boolean default true,
  impressions     integer default 0,
  taps            integer default 0,
  created_at      timestamptz default now()
);

-- ═══════════════ PROFILES (auth.users uitbreiden) ═══════════════
create table profiles (
  id          uuid primary key references auth.users on delete cascade,
  email       text unique not null,
  name        text,
  role        text not null default 'shop',  -- admin | shop
  shop_id     uuid references shops(id) on delete set null,
  created_at  timestamptz default now()
);

-- Auto-create profile bij signup
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ═══════════════ ROW-LEVEL SECURITY ═══════════════
alter table shops      enable row level security;
alter table bikes      enable row level security;
alter table shop_bikes enable row level security;
alter table devices    enable row level security;
alter table leads      enable row level security;
alter table promotions enable row level security;
alter table profiles   enable row level security;

-- Helper: is huidige user een admin?
create or replace function is_admin()
returns boolean as $$
  select exists(
    select 1 from profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer stable;

-- Helper: shop_id van huidige user
create or replace function my_shop_id()
returns uuid as $$
  select shop_id from profiles where id = auth.uid();
$$ language sql security definer stable;

-- ── SHOPS: admin all, shop sees own
create policy shops_admin_all on shops for all using (is_admin());
create policy shops_self_read on shops for select using (id = my_shop_id());

-- ── BIKES: everyone can read, admin can write
create policy bikes_read on bikes for select using (true);
create policy bikes_admin_write on bikes for all using (is_admin());

-- ── SHOP_BIKES: admin all, shop sees own
create policy shop_bikes_admin on shop_bikes for all using (is_admin());
create policy shop_bikes_self_read on shop_bikes for select using (shop_id = my_shop_id());

-- ── DEVICES: admin all, shop sees own
create policy devices_admin on devices for all using (is_admin());
create policy devices_self_read on devices for select using (shop_id = my_shop_id());
-- Pi heartbeat endpoint (public, gebruikt eigen device_id auth — zie heartbeat.py)

-- ── LEADS: admin all, shop sees/updates own, kiosk can insert
create policy leads_admin on leads for all using (is_admin());
create policy leads_self_read on leads for select using (shop_id = my_shop_id());
create policy leads_self_update on leads for update using (shop_id = my_shop_id());
create policy leads_kiosk_insert on leads for insert with check (true);  -- kiosk is anoniem

-- ── PROMOTIONS: admin all, shop owns own, alle shops zien globale
create policy promotions_admin on promotions for all using (is_admin());
create policy promotions_self_read on promotions for select using (shop_id is null or shop_id = my_shop_id());
create policy promotions_self_write on promotions for all using (shop_id = my_shop_id());

-- ── PROFILES: jezelf lezen
create policy profiles_self_read on profiles for select using (id = auth.uid());
create policy profiles_admin_all on profiles for all using (is_admin());
```

---

## 3. Seed data inserten (5 min)

Run dit script om de site direct demo-klaar te maken:

```sql
-- Shops
insert into shops (slug, name, city, primary_color, plan, locations) values
  ('velektro', 'Velektro', 'Hasselt', '#D69845', 'PRO',     array['Hasselt','Gent','Pelt']),
  ('cyclehub', 'CycleHub', 'Antwerpen', '#2563EB', 'MULTI', array['Antwerpen','Brussel']),
  ('ridemore', 'RideMore', 'Mechelen', '#10B981', 'STARTER', array['Mechelen']);

-- Bikes (een subset — vul aan uit cs.js)
insert into bikes (id, brand, name, category, electric, msrp, lease_36mo, range_km, uses, terrains, features) values
  ('stromer-st3', 'Stromer', 'ST3 Pinion', 'speed-pedelec', true, 6890, 98, 180, array['woonwerk','sportief'], array['stad','plat'], array['Speed-pedelec — tot 45 km/u','Bereik tot 180 km','Pinion-versnellingsbak','ABS-remsysteem']),
  ('gazelle-ultimate', 'Gazelle', 'Ultimate C8 HMB', 'city', true, 3299, 65, 100, array['woonwerk','recreatief'], array['stad','plat'], array['Bosch Performance Line motor','Bereik tot 100 km','Comfortabele rechte zit','5 jaar garantie']);

-- Devices
insert into devices (id, shop_id, location, finish, firmware, ip, mac, uptime_days) values
  ('cs-pi-001', (select id from shops where slug='velektro'), 'Ingang Hasselt',  'Matte Black', 'v2.1.4', '192.168.1.42', 'b8:27:eb:4a:7c:1d', 4),
  ('cs-pi-002', (select id from shops where slug='velektro'), 'E-bike sectie Gent', 'Pearl White', 'v2.1.4', '192.168.2.18', 'b8:27:eb:5e:91:a4', 12);

-- Maak de eerste admin (na signup op je site)
-- Vervang <ADMIN_USER_ID> met de UUID die je krijgt na je eerste registratie:
-- update profiles set role = 'admin' where email = 'admin@cyclescreen.io';
```

---

## 4. Credentials in de site plakken (2 min)

1. In Supabase → **Settings** → **API**
2. Kopieer **Project URL** en **anon public key**
3. Open elke HTML-pagina en voeg dit bovenaan toe (voor `<script src="assets/cs.js">`):

```html
<script>
  window.CS_CONFIG = {
    supabaseUrl: 'https://xxxxx.supabase.co',
    supabaseAnonKey: 'eyJhbGciOi...'
  };
</script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script src="assets/cs.js"></script>
```

> ⚠️ De huidige `cs.js` werkt op localStorage. De Supabase-adapter laag is
> voorbereid maar moet nog uitgewerkt worden. Voor productie gebruik: vraag
> me om de `cs-supabase.js` adapter te bouwen.

---

## 5. Pi devices koppelen

Volg de gids in [`PI-HEARTBEAT.md`](./PI-HEARTBEAT.md) om elke Raspberry Pi
periodiek z'n heartbeat te laten sturen naar je Supabase database.

---

## 6. Hosten

**Netlify** (snelste): sleep de `cyclescreen-site` map op
[netlify.com/drop](https://app.netlify.com/drop).

**Eigen domein:** Settings → Domain management → koppel `cyclescreen.io`.

**Auto-deploys:** push naar GitHub, Netlify deployt automatisch elke push.

---

## Schaal-overwegingen

- **Free tier limieten** (genereus): 500 MB DB, 2 GB bandbreedte, 50.000 monthly active users
- **Pro tier** ($25/m): 8 GB DB, 50 GB bandbreedte — genoeg voor 100+ winkels
- **Backups**: dagelijks ingebouwd, point-in-time recovery vanaf Pro
- **Realtime**: Supabase pusht live updates naar dashboards (geen polling nodig)

---

## Vragen?

Mail hello@cyclescreen.io (laat me weten als je vastloopt, ik help direct).
