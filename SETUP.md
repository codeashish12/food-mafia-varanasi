# Food Mafia — A Unit Of Pihu Foods (Setup & Deployment Guide)

## 1. Local Development Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### First-Run Admin, Kitchen & Rider Access (Local Preview Mode)
When Supabase environment variables are left blank, the application uses a local `.data/store.json` store (or `os.tmpdir()` + memory fallback on serverless hosts like Vercel) seeded with clearly labelled **Sample / Demo Menu Items** and Food Mafia's verified business facts.

1. **Admin Dashboard (`/admin/login` → `/admin`)**: Create your owner email & password on first visit (or configure `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` in `.env.local`).
2. **Kitchen Display System (`/kitchen`)**: Shares staff authentication (`owner`, `manager`, or `kitchen` role) and isolates kitchen staff from financial/customer billing data.
3. **Delivery Rider Panel (`/rider`)**: Add riders with a 10-digit mobile number and 4+ digit access PIN under **Admin → Delivery & Riders**, then log in at `/rider`.
4. **QR Table Ordering (`/table/[tableNumber]?token=...`)**: Generate and print scannable table QR codes under **Admin → QR & Coupons**.

---

## 2. Production Supabase Setup (PostgreSQL, Auth & Storage)

1. Create a project on [Supabase](https://supabase.com).
2. Run all SQL migrations in order inside the **SQL Editor**:
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
   - [`supabase/migrations/002_full_platform_upgrade.sql`](supabase/migrations/002_full_platform_upgrade.sql)
   - [`supabase/migrations/003_media_assets_and_places.sql`](supabase/migrations/003_media_assets_and_places.sql)
   - [`supabase/migrations/004_security_and_draft_gating.sql`](supabase/migrations/004_security_and_draft_gating.sql)
   - [`supabase/migrations/005_razorpay_test_mode.sql`](supabase/migrations/005_razorpay_test_mode.sql)
   - [`supabase/migrations/006_whatsapp_cloud_api.sql`](supabase/migrations/006_whatsapp_cloud_api.sql)
   - [`supabase/migrations/007_whatsapp_retry_support.sql`](supabase/migrations/007_whatsapp_retry_support.sql)
   - [`supabase/migrations/008_whatsapp_twilio_provider.sql`](supabase/migrations/008_whatsapp_twilio_provider.sql)
   - [`supabase/migrations/009_whatsapp_order_status_events.sql`](supabase/migrations/009_whatsapp_order_status_events.sql)
3. Create your admin/kitchen user(s) in **Authentication → Users**, then insert their UUID into `public.admin_profiles` with role `'owner'`, `'manager'`, or `'kitchen'`:
   ```sql
   insert into public.admin_profiles (id, email, full_name, role)
   values ('<AUTH_USER_UUID>', 'owner@yourdomain.com', 'Food Mafia Owner', 'owner');
   ```
4. Configure environment variables in `.env.local` (or Vercel Project Settings):
   ```env
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_SESSION_SECRET=generate-a-strong-32-char-random-secret
   ```

---

## 3. Razorpay Test Checkout & Future Integrations

- **Razorpay:** Official Checkout is enabled in **Test Mode only** on Vercel Preview deployments. Set `RAZORPAY_KEY_ID`, its matching `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `PAYMENT_MODE=test` in the Vercel **Preview** environment, then redeploy. Vercel Production blocks Razorpay Test Mode; live payments are not enabled.
- Vercel environment variables are deployment-scoped. `.env.local` is only for local development and does not override Vercel Preview or Production variables. After changing Preview variables, redeploy and check `/api/payments/razorpay/config` on that exact Preview URL; it returns deployment and presence flags only, never secrets.
- Set `ADMIN_SESSION_SECRET` separately in Vercel environments, with at least 16 non-whitespace characters. Use a stable value across deployments of the same environment so signed order-access cookies remain verifiable. The create-order route checks this before making a Razorpay order.
- Payment verification requires a valid checkout signature and a server-side Razorpay payment fetch that matches the stored order, INR amount, and `captured` status. Never mark an order paid from a browser response alone.
- **WhatsApp notifications:** Choose either [Meta Cloud API](#4-meta-whatsapp-business-cloud-api-preview-first) or [Twilio WhatsApp Sandbox](#5-twilio-whatsapp-sandbox-local-and-preview-only) in Admin → Settings. Notifications use an actual server-generated PDF invoice, explicit optional consent, STOP opt-outs, durable duplicate protection, and signed delivery callbacks. WhatsApp failures do not change payment or order results.

---

## 4. Meta WhatsApp Business Cloud API (Preview-first)

The server-side provider can be selected in Admin → Settings. `WHATSAPP_PROVIDER` is the initial provider default (`meta` or `twilio`); an administrator's saved selection takes precedence. The checkout consent box is optional and unchecked by default. Customers who reply `STOP` or `UNSUBSCRIBE` are added to the opt-out list. WhatsApp failures do not change payment or order success.

### Meta setup

1. In Meta for Developers, create/select a Business app, add the **WhatsApp** product, connect the restaurant WhatsApp Business Account and phone number, and verify the business phone number.
2. Create and submit two **Utility** templates for approval, in the exact language code configured below:
   - Order confirmation: a **Document** header and six body variables: customer name `{{1}}`, order ID `{{2}}`, paid amount `{{3}}`, payment status `{{4}}`, invoice number `{{5}}`, tracking URL `{{6}}`. Example: `Hi {{1}}, payment for order {{2}} of {{3}} is {{4}}. Invoice {{5}} is attached. Track: {{6}}.`
   - Order status: three body variables: order code `{{1}}`, status `{{2}}`, tracking URL `{{3}}`.
   Template wording must be transactional; do not add promotions. Put the approved template names in the matching environment variables.
3. Create a System User token with `whatsapp_business_messaging` permission for the connected account/phone number. Keep it server-side. Temporary tokens from the Meta API Setup panel expire and are only suitable for a short test.
4. Configure the Meta app webhook callback as `https://<preview-host>/api/integrations/whatsapp/webhook`, set the verify token, subscribe the app to the WhatsApp Business Account, and enable the `messages` webhook field. The app secret is used to validate Meta's `X-Hub-Signature-256` request signature; do not paste it into client-side settings.

### Environment variables

Set these only in Vercel Project Settings → Environment Variables (or local `.env.local`), never with a `NEXT_PUBLIC_` prefix. These are needed when Meta is selected:

```env
WHATSAPP_ACCESS_TOKEN=<server-only Meta access token>
WHATSAPP_PHONE_NUMBER_ID=<Meta phone number ID>
WHATSAPP_GRAPH_API_VERSION=<supported version, for example vXX.X>
WHATSAPP_ENVIRONMENT=test
WHATSAPP_TEST_RECIPIENT=<Meta-allowed Indian mobile number>
WHATSAPP_TEMPLATE_ORDER_CONFIRMATION=<approved confirmation template name>
WHATSAPP_TEMPLATE_ORDER_STATUS=<approved status template name>
WHATSAPP_TEMPLATE_LANGUAGE=en_US
META_APP_SECRET=<Meta app secret>
WHATSAPP_WEBHOOK_VERIFY_TOKEN=<private webhook verification string>
```

For Meta testing, set `WHATSAPP_ENVIRONMENT=test`, use Meta's API Setup test Phone Number ID/token, and add the customer's test number as an authorized recipient in Meta. Set that same number as `WHATSAPP_TEST_RECIPIENT` and enter it at checkout with WhatsApp consent enabled. Temporary Meta tokens can expire; use an appropriate server-side token for longer Preview testing.

In Vercel **Preview**, set `WHATSAPP_ENVIRONMENT=test` and an allow-listed `WHATSAPP_TEST_RECIPIENT`. A Preview notification is sent only for a test order when the opted-in checkout number is that same test recipient; it is never redirected to a different person's phone. Production notifications remain blocked unless `WHATSAPP_PRODUCTION_ENABLED=true`, the production provider is configured, and the Admin notification switch is enabled. Twilio Sandbox is always rejected in Production.

Before testing, apply migrations `006_whatsapp_cloud_api.sql`, `007_whatsapp_retry_support.sql`, `008_whatsapp_twilio_provider.sql`, and `009_whatsapp_order_status_events.sql` to the target Supabase database and redeploy Preview after setting its variables. The dashboard shows provider, message SID, and `queued`, `sent`, `delivered`, `read`, `failed`, and skipped records. `Sent` means the provider accepted the API request—not confirmed delivery. Status updates are accepted only from signed provider webhooks. Admins can manually retry eligible failures up to three times; ambiguous network failures are not retryable because the provider may have accepted the original send.

## 5. Twilio WhatsApp Sandbox (local and Preview only)

Twilio uses the official Node.js SDK. The sender is restricted to `WHATSAPP_ENVIRONMENT=test`, non-Production deployments, and the single normalized `WHATSAPP_TEST_RECIPIENT`. Twilio cannot be selected for Production sends. Order notifications still require checkout WhatsApp consent; invoice messages additionally require a paid test order with a verified Razorpay signature/capture.

### Twilio environment variables

Set these server-side only in local `.env.local` or the matching Vercel Preview environment:

```env
WHATSAPP_PROVIDER=twilio
WHATSAPP_ENVIRONMENT=test
WHATSAPP_TEST_RECIPIENT=+91XXXXXXXXXX
WHATSAPP_PUBLIC_BASE_URL=https://your-public-preview-or-tunnel-host
WHATSAPP_MEDIA_SIGNING_SECRET=<at-least-32-random-characters>
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=<server-only Twilio Auth Token>
TWILIO_WEBHOOK_SHARED_KEY=<only if Twilio sends X-Twilio-Webhooks-Signature-Settings>
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

Generate a signing secret locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Do not commit the generated value or expose any Twilio values with a `NEXT_PUBLIC_` prefix. The Admin provider selection is persisted in Supabase; it takes precedence over `WHATSAPP_PROVIDER` after an administrator saves a selection.

Inbound signatures use the fixed HTTPS URL built from `WHATSAPP_PUBLIC_BASE_URL` and the webhook path; forwarded host/protocol headers never override it. The default signature key is `TWILIO_AUTH_TOKEN`. If Twilio includes `X-Twilio-Webhooks-Signature-Settings`, configure its corresponding secret as `TWILIO_WEBHOOK_SHARED_KEY`; the handler uses the algorithm from that header and does not fall back to the Auth Token.

### Connect and test the Sandbox

1. In Twilio Console, open **Messaging → Try it out → Send a WhatsApp message** (WhatsApp Sandbox). Copy the Account SID and Auth Token from the account console into the server-only variables above. Keep the Sandbox sender as `whatsapp:+14155238886`.
2. From the authorized test phone, send the Sandbox `join <code>` message shown in Twilio Console. Configure the Sandbox **When a message comes in** webhook as `https://<public-host>/api/integrations/whatsapp/twilio/inbound` using `POST`. The signed inbound webhook records the customer's 24-hour session window and handles STOP/START opt-out keywords.
3. Configure `WHATSAPP_TEST_RECIPIENT` to that same authorized number. Twilio Sandbox recipients must have joined the Sandbox; other numbers are rejected by the server.
4. For local testing, run one Next.js server and expose the same port through a trusted HTTPS tunnel. For this setup, use `npm run dev -- --port 3001` and `ngrok http 3001`. Keep `WHATSAPP_PUBLIC_BASE_URL` set to the tunnel's HTTPS origin (not `localhost`) and point the Twilio Sandbox inbound webhook at that same tunnel URL. Do not run a second local server against the JSON fallback store: separate process snapshots can overwrite inbound sessions and notification logs. When the tunnel URL changes, update the variable and webhook. For Preview, use that exact HTTPS Preview deployment origin.
5. In Admin → Settings, select **Twilio WhatsApp Sandbox**, enable WhatsApp notifications, and save. Use **Send test message** to verify the Sandbox connection. To test a PDF, select an eligible paid, signature-verified test order whose checkout had WhatsApp consent and whose phone equals the configured test recipient, then choose **Send test PDF invoice**. **Resend invoice** sends another separately logged copy of that selected test order's invoice.
6. Twilio's status callback URL is set on each outbound message to `https://<public-host>/api/integrations/whatsapp/twilio/status`. Callbacks are validated using the Twilio SDK and the configured signature key; do not add an unsigned status endpoint.

The invoice media endpoint returns `application/pdf` and requires an HMAC-signed URL that expires after 20 minutes. Twilio can fetch it only over public HTTPS; the order must still be paid, signature-verified, opted in, and addressed to the allow-listed test number. Generated PDFs are limited to 500 KB for Twilio's accepted non-image media limit. PDFs retain the existing invoice layout and show **TEST INVOICE - NO REAL MONEY COLLECTED** for test payments.

WhatsApp free-form text/media requires an open 24-hour customer-service window. A Sandbox join alone is not enough indefinitely: send a fresh inbound WhatsApp message to the Sandbox within 24 hours of the order notification. If the window is closed, the app does not send the invoice; the Admin log records `TWILIO_24_HOUR_SESSION_WINDOW_CLOSED`. After the customer sends another message, use **Retry notification**. No approved Twilio content template is configured by this integration; outside the window, an approved template would be required, and WhatsApp does not support attaching this PDF as a template media message in that flow.

## 6. Production Verification & Deployment

```bash
npm run typecheck
npm run lint
npm run build
```
