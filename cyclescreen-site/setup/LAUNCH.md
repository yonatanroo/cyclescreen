# 🚀 Launch in 2 uur

Concrete checklist om CycleScreen live te krijgen op cyclescreen.io,
met echte database, e-mail notificaties en je eigen domein.

---

## Vooraf

- ✅ Domein geregistreerd (cyclescreen.io of vergelijkbaar)
- ✅ Vercel of Netlify account
- ✅ Supabase account

---

## Stap 1 · Supabase project (10 min)

1. Login op [supabase.com](https://supabase.com) → **New project**
2. Naam: `cyclescreen` · regio: **Frankfurt** of **Amsterdam**
3. Wachtwoord: gebruik een password manager, sla op
4. Wacht ~2 minuten tot de DB up is

### Run SQL migratie

5. In Supabase → **SQL Editor** → **+ New query**
6. Open lokaal `setup/SUPABASE.md` → kopieer het **complete SQL script** (de eerste ```sql block) → plak in editor → **Run**
7. Run dan ook het **seed-data script** (tweede ```sql block) zodat je startdata hebt

### Auth instellingen

8. In Supabase → **Authentication** → **Providers** → **Email** → schakel **Confirm email** UIT (voor demo) of houd aan voor productie
9. **Authentication** → **URL Configuration** → Site URL: `https://cyclescreen.io` (of je domein)

### Credentials kopiëren

10. **Settings** → **API** — kopieer:
    - **Project URL** (`https://xxxxx.supabase.co`)
    - **anon public** key (lange JWT string)
    - **service_role secret** key (voor edge function later)

---

## Stap 2 · Site activeren (5 min)

1. Open `config.js` in een editor
2. Verwijder de `//` voor `window.CS_CONFIG`
3. Plak je Supabase URL en anon key:

```js
window.CS_CONFIG = {
  supabaseUrl: 'https://xxxxx.supabase.co',
  supabaseAnonKey: 'eyJhbGciOi...',
};
```

4. Save. Open `index.html` lokaal in je browser
5. Klik **Inloggen** → klik **Registreer uw winkel**
6. Maak je eerste account aan (= jouw admin-account)
7. In Supabase → **Table Editor** → `profiles` → vind jouw user → wijzig `role` van `shop` naar `admin`
8. Refresh → je bent nu super-admin

✓ **De site werkt nu met echte database.**

---

## Stap 3 · Lead-notificatie (15 min)

Als er een lead binnenkomt moet de winkelier een mail krijgen.

### Maak een Resend account

1. [resend.com](https://resend.com) → signup (gratis 3000 mails/maand)
2. **Domains** → **Add domain** → `cyclescreen.io`
3. Plak de DNS-records (TXT/MX) bij je domeinregistrar
4. Wacht 5-10 min tot Resend "Verified" toont
5. **API Keys** → maak een key aan, kopieer

### Deploy de edge function

```bash
# Install Supabase CLI (eenmalig)
brew install supabase/tap/supabase  # Mac
# of: npm install -g supabase

# Vanuit je project folder
cd cyclescreen-site
supabase login
supabase link --project-ref <jouw-project-ref>  # zie URL in Supabase dashboard

# Set environment secrets
supabase secrets set RESEND_API_KEY=re_xxx
supabase secrets set FROM_EMAIL=leads@cyclescreen.io

# Deploy edge function
mkdir -p supabase/functions/notify-lead
cp setup/edge-function-notify.ts supabase/functions/notify-lead/index.ts
supabase functions deploy notify-lead
```

### Database webhook

1. Supabase → **Database** → **Webhooks** → **+ Create webhook**
2. Naam: `notify-lead`
3. Tabel: `leads` · Event: **Insert**
4. Type: **HTTP Request**
5. URL: `https://<your-project>.supabase.co/functions/v1/notify-lead`
6. HTTP Headers:
   - `Authorization`: `Bearer <SERVICE_ROLE_KEY>`
   - `Content-Type`: `application/json`
7. Save

✓ **Bij elke nieuwe lead krijgt de winkelier nu automatisch een mail.**

---

## Stap 4 · Deploy naar Netlify (5 min)

1. [app.netlify.com/drop](https://app.netlify.com/drop)
2. Sleep de hele `cyclescreen-site` map erop
3. Klaar — je krijgt een URL zoals `https://wonderful-bike-abc123.netlify.app`

### Koppel je domein

4. In Netlify → **Domain settings** → **Add custom domain**
5. Type `cyclescreen.io`
6. Bij je domeinregistrar (DNS settings):
   - Add **CNAME** voor `www` → `<jouw-site>.netlify.app`
   - Add **A** records voor root → Netlify IPs (Netlify toont deze)
7. Wacht 5-30 min tot DNS propageert
8. Netlify → **Enable HTTPS** (gratis Let's Encrypt)

✓ **cyclescreen.io is live.**

---

## Stap 5 · Onboard je eerste klant (Velektro)

1. Bel of mail Velektro met de demo-link
2. Laat ze zelf registreren op `cyclescreen.io/signup.html`
3. Of: maak hun account aan in Supabase Table Editor:
   - `shops` → insert: slug=velektro, name=Velektro, city=Hasselt, primary_color=#D69845
   - `profiles` → vind de user na signup → set role=`shop`, shop_id=Velektro's UUID

### Pi installeren bij Velektro

4. Bestel een Raspberry Pi 4 + 32" touchscreen (~€550)
5. Volg `setup/PI-HEARTBEAT.md` om de Pi op te zetten
6. Set `/etc/cyclescreen.env`:
   ```env
   CS_DEVICE_ID=cs-pi-001
   CS_API_URL=https://xxxxx.supabase.co
   CS_API_KEY=<anon-key>
   CS_SHOP_SLUG=velektro
   ```
7. In Supabase → `devices` tabel → INSERT row met id='cs-pi-001', shop_id=Velektro's UUID
8. Plaats Pi in de winkel, sluit aan op stroom + WiFi
9. Pi start automatisch, kiosk verschijnt, heartbeat begint

✓ **Eerste winkel live.**

---

## Stap 6 · Verkopen aan meer winkels

Je bent nu klaar om aan andere fietsenwinkels te verkopen:

### Sales flow

1. Bel/mail prospect → demo
2. Stuur ze naar `cyclescreen.io` → laat ze "Registreer uw winkel" klikken
3. Ze maken zelf account aan (Starter €49/m of Pro €99/m met hardware)
4. Voor Pro: jij/installeur plaatst de Pi binnen 1 week
5. Lead start binnen 24u nadat de kiosk live staat

### Stripe billing (optioneel — kan ook achteraf)

Voor automatisch incasseren:
- Maak een Stripe account
- Voeg producten toe: Starter €49/m · Pro €99/m
- Integreer Stripe Checkout via een nieuwe page `billing.html`
- (Vraag me om dit te bouwen wanneer je daar klaar voor bent)

---

## Stap 7 · Marketing kick-off

- Update social media met je domein
- Stuur cold email naar 50 premium fietsenwinkels in BE/NL
- Vraag Velektro om een testimonial te schrijven na 2 weken
- Voeg Google Analytics toe (Settings → script tag in elke HTML)

---

## Troubleshooting

**"Signup faalde"** in live mode
- Check Supabase Auth → email confirmations uit?
- Run de SQL migratie opnieuw als `profiles` tabel ontbreekt

**Geen email bij nieuwe lead**
- Test edge function direct: `supabase functions invoke notify-lead --data '{...}'`
- Check Resend dashboard → Logs → zie waarom mail niet verstuurd is
- Verifieer SERVICE_ROLE_KEY in webhook headers

**Pi blijft offline**
- SSH naar de Pi: `ssh pi@<ip>`
- Check service: `systemctl status cyclescreen`
- Check logs: `journalctl -u cyclescreen -n 50`

---

## Wat is er nog NIET in v1?

- ❌ **Stripe billing** — winkels moeten nu manueel betalen (factuur)
- ❌ **Email confirmation flow** — staat uit voor snelle signup
- ❌ **2FA** voor admin
- ❌ **Per-winkel branding upload** in dashboard (admin moet kleur handmatig in Supabase aanpassen)
- ❌ **Catalog edit** in admin UI (master bikes worden centraal beheerd via Supabase Table Editor)
- ❌ **SMS notificaties** als email niet snel genoeg is

Allemaal achteraf in te bouwen. Voor v1 launch is dit genoeg.

---

## Total time budget

| Stap | Tijd |
|------|------|
| Supabase + SQL migratie | 10 min |
| Site config + eerste account | 5 min |
| Resend + Edge Function deploy | 15 min |
| Netlify deploy + domein | 30 min |
| Eerste klant onboarden | 20 min |
| Pi setup (eenmalig per Pi) | 30 min |
| **Totaal tot live** | **~2 uur** |

---

🚀 **Veel succes met de launch.**
