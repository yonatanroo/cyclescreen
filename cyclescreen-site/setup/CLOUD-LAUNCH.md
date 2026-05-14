# ☁️ Launch zonder iets lokaal te bewaren

100% cloud workflow. Alles via je browser. Geen IDE, geen Terminal, geen
bestanden op je laptop.

**Total time: ~90 minuten · 4 gratis accounts**

---

## Wat je krijgt

- Code in **GitHub** (private repo, jouw eigendom)
- Live website op **Netlify** (auto-deploy bij elke wijziging)
- Database + auth op **Supabase**
- E-mail notificaties via **Resend**
- Eigen domein gekoppeld
- **Edits → web editor → save → 30 sec later live**

Geen enkel bestand op je computer.

---

## Stap 1 · GitHub repo (10 min)

### Account
1. Ga naar [github.com](https://github.com) → **Sign up** (gratis)
2. Verifieer e-mail
3. **+** rechtsboven → **New repository**
4. Naam: `cyclescreen` · zet op **Private** · klik **Create repository**

### Code uploaden (zonder lokaal te clonen)

5. Op de nieuwe lege repo-pagina: klik **uploading an existing file**
6. **In een ander tabblad:** open de ZIP-download op je computer
7. Sleep ALLE bestanden uit de uitgepakte map op het GitHub upload-veld
   (selecteer alles binnen `cyclescreen-site/` — niet de map zelf)
8. Scroll naar beneden, klik **Commit changes**

> 💡 Daarna kan je de download veilig wissen. Vanaf nu zit alles in GitHub.

---

## Stap 2 · Supabase setup (15 min)

Volg [`SUPABASE.md`](./SUPABASE.md) volledig — alles browser-based:

1. [supabase.com](https://supabase.com) → New project
2. SQL Editor → plak het schema + run
3. SQL Editor → plak seed data + run
4. **Settings → API** — kopieer **URL** + **anon key**

---

## Stap 3 · Config bewerken in GitHub (5 min)

1. In je GitHub repo → klik **`config.js`**
2. Klik **✏️ Edit** (potlood, rechtsboven)
3. Vervang de inhoud door:

```js
window.CS_CONFIG = {
  supabaseUrl: 'https://JOUW-PROJECT.supabase.co',
  supabaseAnonKey: 'eyJhbGciOi...JOUW-KEY',
};
```

4. Plak je credentials uit stap 2
5. Klik **Commit changes** → groen vinkje

✓ Code is nu live-ready in GitHub.

---

## Stap 4 · Netlify deploy (10 min)

### Account + repo koppelen

1. [netlify.com](https://netlify.com) → **Sign up with GitHub** (één klik)
2. **Add new site** → **Import an existing project**
3. Kies **GitHub** → autoriseer Netlify → kies `cyclescreen` repo
4. **Build settings:**
   - Branch: `main`
   - Build command: *(leeg laten — pure static site)*
   - Publish directory: `/` *(of leeg)*
5. **Deploy site**

Na ~30 sec krijg je een URL: `https://wonderful-name-abc123.netlify.app`

### Eerste check

6. Open de URL in je browser
7. Klik **Inloggen** → **Registreer uw winkel**
8. Maak je admin-account aan
9. In Supabase → Table Editor → `profiles` → wijzig jouw `role` naar `admin`
10. Refresh netlify-url → je bent admin ✓

---

## Stap 5 · Eigen domein (10 min)

1. Netlify → **Domain management** → **Add custom domain**
2. Type `cyclescreen.io` (of jouw domein)
3. Netlify toont DNS-records die je moet zetten
4. Bij je domein-registrar (Combell, GoDaddy, Cloudflare, ...) **in hun webinterface**:
   - Add **CNAME** voor `www` → `<jouw-site>.netlify.app`
   - Add **A** record voor root → Netlify's IP
5. Wacht 10-30 min tot DNS propageert
6. Netlify → **HTTPS** → klik **Verify DNS configuration** → klik **Provision certificate**

✓ `https://cyclescreen.io` is nu live.

---

## Stap 6 · E-mail notificaties (20 min)

Volg [`LAUNCH.md` stap 3](./LAUNCH.md#stap-3--lead-notificatie-15-min) —
maar er is één lokale stap (Supabase CLI). Alternatief 100% cloud:

### Supabase Studio in-browser deploy

1. Supabase dashboard → **Edge Functions** → **+ New function**
2. Naam: `notify-lead`
3. Klik **Create function**
4. In de online editor: kopieer alle code uit
   [`setup/edge-function-notify.ts`](./edge-function-notify.ts) (lees ze via GitHub)
   en plak in de Supabase editor
5. Klik **Deploy**

### Secrets instellen

6. Supabase → **Edge Functions** → **Manage secrets**
7. Voeg toe:
   - `RESEND_API_KEY` = `re_xxx` (van [resend.com](https://resend.com))
   - `FROM_EMAIL` = `leads@cyclescreen.io`

### Webhook configureren

8. Supabase → **Database** → **Webhooks** → **+ Create webhook**
9. Naam: `notify-lead`
10. Tabel: `leads` · Event: **Insert**
11. Type: **Supabase Edge Functions** → select `notify-lead`
12. **Save**

✓ Elke nieuwe lead triggert nu automatisch een e-mail.

---

## Stap 7 · Eerste klant onboarden

1. Bel/mail Velektro met de live link
2. Stuur ze naar `https://cyclescreen.io/signup.html`
3. Ze maken zelf een account
4. In Supabase → `profiles` tabel → check dat hun account aangemaakt is
5. Voor Pi-installatie: zie [`PI-HEARTBEAT.md`](./PI-HEARTBEAT.md)
   - Pi is hardware bij Velektro, niet bij jou
   - Eénmalig configureren door iemand met SSH-kennis (installateur)

---

## Updates daarna · 100% browser

### Code wijzigen
1. GitHub repo → klik bestand → ✏️ Edit → wijzig → Commit
2. Netlify deployt automatisch binnen 60 sec
3. Refresh je site → wijziging zichtbaar

### Database wijzigen
1. Supabase → Table Editor → wijzig data direct in tabellen

### Bikes toevoegen / aanpassen
1. Supabase → Table Editor → `bikes` → **+ Insert row**
2. Vul brand, name, msrp, lease_36mo, etc.

### Nieuwe winkel onboarden
1. Laat ze zelf via `cyclescreen.io/signup.html`
2. Of: Supabase → `shops` → Insert row → `profiles` → koppel user

### Pi devices registreren
1. Supabase → `devices` → Insert row met `id`, `shop_id`, locatie
2. Bij Pi-installatie: `CS_DEVICE_ID` matchen met die id

---

## Wat je nooit hoeft te installeren

- ❌ Node.js
- ❌ Git CLI
- ❌ Supabase CLI
- ❌ Een IDE
- ❌ Bestanden op je laptop bewaren

Alles via web-interfaces.

---

## Vergelijking met "lokale" workflow

| Taak | Lokaal | Cloud-only |
|---|---|---|
| Code bewerken | VS Code | GitHub web editor |
| Deploy | Netlify Drop | GitHub commit → auto |
| Edge function deploy | Supabase CLI | Supabase web editor |
| Database edits | psql / GUI app | Supabase Studio |
| Pi opzetten | SSH vanaf je laptop | SSH via [shellngn.com](https://shellngn.com) of [termius.com](https://termius.com) (browser SSH) |

---

## Kosten overzicht (alle gratis tier kan starten)

| Service | Free tier | Wanneer betalen |
|---|---|---|
| GitHub | Unlimited private repos | Nooit (jouw use case) |
| Netlify | 100 GB bandwidth/m, unlimited sites | Bij hoge traffic |
| Supabase | 500 MB DB, 2 GB transfer | Bij ~50+ winkels |
| Resend | 3000 mails/maand | Bij ~100 leads/dag |
| Domein | n.v.t. | €10-15/jaar |

**Totaal eerste 6 maanden: ~€15** (alleen domein).

---

## Vraag voor mij?

Stuur me een screenshot waar je vastloopt. Ik los het in real-time op via de chat.
