# CycleScreen — Launch-ready SaaS

**Voor launch — 2 opties:**

- ☁️ **100% cloud, geen bestanden op je laptop** → [`setup/CLOUD-LAUNCH.md`](setup/CLOUD-LAUNCH.md) (aanbevolen)
- 💻 **Klassiek met lokale bestanden** → [`setup/LAUNCH.md`](setup/LAUNCH.md)

Beide leiden naar live op cyclescreen.io.

---

## 🎮 Test direct (demo modus)

Dubbelklik `index.html`. Alles werkt in browser (localStorage).

**Demo logins:**
- 🛠️ Admin: `admin@cyclescreen.io` / `demo1234`
- 🏪 Shop: `tom@velektro.be` / `demo1234`

**Test de flow:**
1. Open `kiosk.html` → doorloop de 6 vragen → geef telefoonnummer
2. Login als Tom → lead verschijnt **realtime** in zijn dashboard
3. Login als admin → ziet alle leads + Pi devices

---

## 🚀 Live mode (productie)

Open `config.js`, voeg je Supabase credentials toe → de site werkt vanzelf met
echte database, multi-device sync, en realtime updates.

Volledige stappen: [`setup/LAUNCH.md`](setup/LAUNCH.md)

---

## Bestanden

### Frontend pages
| Bestand | Voor wie | Wat |
|---|---|---|
| `index.html` | Bezoekers | Premium marketing homepage |
| `demo.html` | Prospects | Demo-aanvraag formulier |
| `signup.html` | **Nieuwe winkels** | **Self-service registratie** |
| `shop-login.html` | Winkeliers | Login |
| `shop.html` | Winkeliers | Realtime leads dashboard + temp promoties |
| `admin.html` | Operator (jij) | Alle leads, Pi devices, winkels |
| `kiosk.html` | Klanten in winkel | Touchscreen-app, vangt leads |

### Core SDK
| Bestand | Wat |
|---|---|
| `assets/cs.js` | Auth + leads + devices + promotions. Dual-mode (demo/Supabase) |
| `config.js` | Plek waar je Supabase credentials zet |

### Production setup
| Bestand | Wat |
|---|---|
| `setup/LAUNCH.md` | **Stap-voor-stap launch in 2 uur** |
| `setup/SUPABASE.md` | Volledige SQL migratie + RLS policies |
| `setup/edge-function-notify.ts` | Email notificatie bij nieuwe lead (via Resend) |
| `setup/PI-HEARTBEAT.md` | Raspberry Pi setup |
| `setup/cs-pi-client.py` | Heartbeat sender + kiosk launcher |
| `setup/cyclescreen.service` | systemd auto-start |

---

## Architectuur

```
   Klant in winkel              Winkelier               Operator (jij)
        │                          │                         │
        │                          │                         │
   [kiosk.html]──┐         [shop-login.html]          [shop-login.html]
   6 vragen     │              ↓                            ↓
   lead capture │         [shop.html]                  [admin.html]
                ↓         leads + status                alle leads
                │         temp promoties                Pi devices
                │              ↑                         winkels
                │              │                            ↑
                ↓              │                            │
        ┌───────────────────────────────────────────────────┐
        │              Supabase Postgres + Auth             │
        │  shops · bikes · leads · devices · promotions     │
        └───────────────────┬───────────────────────────────┘
                            │ webhook on lead INSERT
                            ↓
                  [edge-function-notify.ts]
                            │
                            ↓
                       Resend.com → email
                            │
                            ↓
                  📧 winkelier: nieuwe lead!
```

---

## Wat werkt nu écht (in live mode)

✅ **Multi-device sync** — Kiosk in winkel → lead verschijnt instant in dashboard van winkelier thuis
✅ **Real-time updates** — Supabase realtime channel pusht nieuwe leads zonder refresh
✅ **Multi-tenant** — Elke winkel ziet alleen eigen leads (Row Level Security)
✅ **Echte auth** — Email/password via Supabase Auth + auto profile creation
✅ **Self-service signup** — Nieuwe winkels registreren zichzelf op `/signup.html`
✅ **Email notificaties** — Bij nieuwe lead krijgt winkelier mail via Resend
✅ **Raspberry Pi integratie** — Pi stuurt heartbeat, admin ziet online status
✅ **Per-winkel branding** — Eigen kleur op kiosk-scherm

## Wat nog NIET in v1

❌ Stripe billing (winkels betalen nu via factuur)
❌ Catalog CRUD via admin UI (je beheert master bikes via Supabase Table Editor)
❌ SMS notificaties
❌ 2FA voor admin

Allemaal v2-features — niet nodig voor launch.

---

## Data resetten (demo mode)

Browser console (F12):
```js
CS.seed.reset(); location.reload();
```

## Volgende stappen na launch

1. **Pilot met Velektro** — eerste klant onboarden, 2 weken meten
2. **Stripe billing** — automatische maandelijkse incasso (vraag me om dit te bouwen)
3. **Custom branding upload** — winkels kunnen eigen logo uploaden
4. **Catalogus editor in admin** — UI om master bikes toe te voegen (nu via Supabase)
5. **SMS notificaties** via Twilio
6. **Analytics dashboard** met grafieken

Vraag me wat je als eerste wilt na launch.
