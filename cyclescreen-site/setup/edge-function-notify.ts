// ════════════════════════════════════════════════════════════════════
//  Supabase Edge Function — Lead notification email
//  ──────────────────────────────────────────────────────────────────
//  Triggered automatically on every new lead INSERT.
//  Sends an email to the shop owner via Resend (https://resend.com).
//
//  DEPLOY:
//    1. Make a Resend account (free tier: 3000 emails/month)
//    2. Verify your domain (cyclescreen.io) in Resend
//    3. Install Supabase CLI:
//         brew install supabase/tap/supabase
//    4. Login + link your project:
//         supabase login
//         supabase link --project-ref <your-ref>
//    5. Set secrets:
//         supabase secrets set RESEND_API_KEY=re_xxx
//         supabase secrets set FROM_EMAIL=leads@cyclescreen.io
//    6. Deploy this function:
//         supabase functions deploy notify-lead
//    7. Create database webhook:
//         Supabase Dashboard → Database → Webhooks → New
//           Table: leads · Events: Insert · Type: HTTP Request
//           URL: https://<project>.supabase.co/functions/v1/notify-lead
//           HTTP Headers: Authorization: Bearer <SERVICE_ROLE_KEY>
// ════════════════════════════════════════════════════════════════════

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!
const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'leads@cyclescreen.io'
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const supa = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

interface WebhookPayload {
  type: 'INSERT' | 'UPDATE' | 'DELETE'
  table: string
  record: {
    id: string
    shop_id: string
    shop_location: string | null
    phone: string
    bike_brand: string | null
    bike_name: string | null
    bike_price: number | null
    bike_lease: number | null
    answers: any
    created_at: string
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const payload: WebhookPayload = await req.json()
  if (payload.type !== 'INSERT' || payload.table !== 'leads') {
    return new Response('Ignored', { status: 200 })
  }

  const lead = payload.record

  // 1. Find shop + owner email
  const { data: shop } = await supa
    .from('shops')
    .select('id, name, slug')
    .eq('id', lead.shop_id)
    .single()
  if (!shop) {
    return new Response('Shop not found', { status: 404 })
  }

  const { data: owner } = await supa
    .from('profiles')
    .select('email, name')
    .eq('shop_id', shop.id)
    .eq('role', 'shop')
    .maybeSingle()
  if (!owner?.email) {
    return new Response('No shop owner email', { status: 200 })
  }

  // 2. Format phone NL-BE
  function fmtPhone(p: string) {
    const d = (p || '').replace(/\D/g, '')
    if (d.startsWith('32') && d.length === 11) {
      return `+32 ${d.slice(2,5)} ${d.slice(5,7)} ${d.slice(7,9)} ${d.slice(9,11)}`
    }
    return p
  }

  // 3. Compose email
  const subject = `🚴 Nieuwe lead — ${lead.bike_brand || ''} ${lead.bike_name || ''}`.trim()
  const html = `<!DOCTYPE html>
<html><body style="font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;background:#F8F6F2;padding:32px;color:#0A0A0B;line-height:1.5">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:540px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px rgba(10,10,11,0.08)">
    <tr><td style="background:#0A0A0B;color:#F4B860;padding:20px 32px;font-size:11px;letter-spacing:0.18em;font-weight:600">NIEUWE LEAD · ${shop.name.toUpperCase()}</td></tr>
    <tr><td style="padding:32px">
      <p style="margin:0 0 8px;color:#71717A;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;font-weight:600">${lead.shop_location || ''}</p>
      <h1 style="margin:0 0 16px;font-size:28px;font-weight:600;letter-spacing:-0.02em">Bel terug naar<br><a href="tel:${lead.phone}" style="color:#D69845;text-decoration:none">${fmtPhone(lead.phone)}</a></h1>
      <div style="background:#FEF7E8;border-radius:12px;padding:16px;margin:24px 0">
        <p style="margin:0 0 4px;font-size:11px;color:#A87432;font-weight:700;letter-spacing:0.1em;text-transform:uppercase">Geïnteresseerd in</p>
        <p style="margin:0;font-size:18px;font-weight:600">${lead.bike_brand || ''} ${lead.bike_name || ''}</p>
        <p style="margin:6px 0 0;color:#71717A;font-size:13px">
          €${(lead.bike_price || 0).toLocaleString('nl-BE')}${lead.bike_lease ? ' · lease €' + lead.bike_lease + '/m' : ''}
        </p>
      </div>
      ${lead.answers ? `
      <p style="margin:24px 0 8px;font-size:11px;color:#71717A;font-weight:700;letter-spacing:0.1em;text-transform:uppercase">Profiel klant</p>
      <table cellpadding="6" cellspacing="0" style="width:100%;font-size:13px;color:#3F3F46">
        ${lead.answers.use ? `<tr><td style="color:#71717A">Gebruik</td><td style="text-align:right;font-weight:500">${lead.answers.use}</td></tr>` : ''}
        ${lead.answers.electric ? `<tr><td style="color:#71717A">E-bike</td><td style="text-align:right;font-weight:500">${lead.answers.electric}</td></tr>` : ''}
        ${lead.answers.budget ? `<tr><td style="color:#71717A">Budget</td><td style="text-align:right;font-weight:500">€${lead.answers.budget.toLocaleString('nl-BE')}</td></tr>` : ''}
        ${lead.answers.terrain ? `<tr><td style="color:#71717A">Terrein</td><td style="text-align:right;font-weight:500">${lead.answers.terrain}</td></tr>` : ''}
        ${lead.answers.leasing ? `<tr><td style="color:#71717A">Leasing</td><td style="text-align:right;font-weight:500">${lead.answers.leasing}</td></tr>` : ''}
        ${lead.answers.height ? `<tr><td style="color:#71717A">Lengte</td><td style="text-align:right;font-weight:500">${lead.answers.height} cm</td></tr>` : ''}
      </table>
      ` : ''}
      <table cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-top:32px">
        <tr><td align="center">
          <a href="tel:${lead.phone}" style="display:inline-block;background:#0A0A0B;color:white;text-decoration:none;padding:14px 28px;border-radius:99px;font-weight:600;font-size:14px">📞 Bel terug nu</a>
          &nbsp;
          <a href="https://app.cyclescreen.io/shop.html" style="display:inline-block;background:white;color:#0A0A0B;text-decoration:none;padding:14px 28px;border-radius:99px;font-weight:600;font-size:14px;border:1px solid #E4E4E7">Open dashboard</a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:16px 32px;background:#FCFBF8;color:#A1A1AA;font-size:11px;text-align:center">CycleScreen · ${new Date(lead.created_at).toLocaleString('nl-BE')}</td></tr>
  </table>
</body></html>`

  // 4. Send via Resend
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `CycleScreen <${FROM_EMAIL}>`,
      to: [owner.email],
      subject,
      html,
      reply_to: 'hello@cyclescreen.io',
    }),
  })

  if (!resp.ok) {
    const err = await resp.text()
    console.error('Resend error:', err)
    return new Response(`Resend failed: ${err}`, { status: 500 })
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
