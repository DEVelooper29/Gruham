# Gruham Order & Production Dashboard

A responsive Next.js + Supabase starter for a five-person internal team. It includes customer records, order entry, menu pricing, a five-stage task board, daily cumulative production totals, per-order-item prepared quantity updates, WhatsApp prefilled messages and realtime refresh. No login is required.

## 1. Create Supabase project
1. Create a project at https://supabase.com.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy Project URL and anon/public key.
4. The app is configured for shared no-login access.

## 2. Run locally
```bash
npm install
cp .env.local.example .env.local
# Add your Supabase URL and anon key to .env.local
npm run dev
```
Open http://localhost:3000.

## 3. Deploy to Vercel
1. Push this folder to a private GitHub repository.
2. Import the repository in Vercel.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Environment Variables.
4. Deploy.

## Important setup / production notes
- Never put the Supabase `service_role` key in browser code or a `NEXT_PUBLIC_` variable.
- The SQL policies grant anonymous read/write access so the app works without login. Anyone who obtains the app URL and public Supabase key can potentially read, change or delete records. This is convenient but is not private access control; do not store sensitive information. If access must be limited to the five people, add authentication or another access gate.
- WhatsApp opens a chat with a prefilled message. A teammate must review and press Send; the website cannot silently send a WhatsApp message. Store phone numbers in international format, preferably digits with country code (India: 91...).
- The starter stores prepared quantities against each order item. Team members should update the field with the new cumulative prepared total (e.g. change 0 to 3, then later 3 to 5), not enter only the latest batch.
- Order item prices are snapshotted at order creation. Future menu price changes do not alter existing orders.
- For a production deployment, add audit history (who changed status/quantity and when), backups, role permissions, and server-side validation. Consider restricting menu edits to an owner/manager.
- The starter's order form uses simple numeric quantities and units. If the business sells by weight and pieces, use consistent units per menu item.
- Realtime refresh is event-driven; the app reloads shared records after database changes. Supabase project limits and network connectivity apply.


## Quantity handling
For menu items whose unit is `kg`, order entry offers quick choices of 250g, 500g, 750g and 1kg, plus custom grams (for example 300g). Values are stored internally as decimal kilograms (300g = 0.3 kg), so bill calculations and daily totals remain consistent. Other units use a regular numeric quantity input.
