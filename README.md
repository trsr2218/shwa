# SHWA — Swap. Convert. Cash Out.

P2P off-ramp: users swap ETH / USDC / USDT (Base or Solana) to Zambian Kwacha, paid out to
Airtel Money, MTN MoMo or Zamtel Kwacha. The admin receives crypto on their Binance deposit
addresses, confirms each deposit in the admin panel, sends the Kwacha, and both sides confirm.
Every step is recorded in an append-only event log as evidence.

## How the flow works

1. **User** signs up, creates a swap (asset, network, amount, mobile money details). The rate is
   locked at creation.
2. The order shows the **admin's Binance deposit address** for that network. User sends crypto
   from any wallet and pastes the transaction hash.
3. **Admin** sees the order under "Verify deposit", checks the deposit arrived in Binance, and
   clicks **Confirm crypto received**.
4. Admin sends the Kwacha via mobile money, enters the transaction reference, and clicks
   **Mark Kwacha sent**.
5. **User** confirms receipt and the order closes as **Completed**. The order page doubles as a
   printable receipt; the event log is append-only (no updates or deletes possible), which is the
   evidence trail.

Status flow: `pending_deposit → deposit_marked → deposit_confirmed → paid → completed`
(cancellable before the deposit is confirmed). Transitions are enforced in the database by a
trigger, so nobody can skip steps even with direct API calls.

## Go-live checklist (about 20 minutes)

### 1. Create the Supabase backend (free)
1. Go to [supabase.com](https://supabase.com) → New project.
2. In the project: **SQL Editor** → paste the whole of `supabase/schema.sql` → Run, then paste
   `supabase/hardening.sql` → Run (server-side security rules).
3. **Project Settings → API**: copy the Project URL and the `anon` public key.
4. In this folder: copy `.env.example` to `.env` and paste those two values.
5. (Recommended) **Authentication → Providers → Email**: turn OFF "Confirm email" for instant
   signups, or leave it on for extra security.

### 2. Make yourself admin
1. Run the app, sign up with your own email.
2. In Supabase **SQL Editor** run:
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'YOUR-EMAIL-HERE');
   ```
3. Refresh the app. You now see the **Admin** and **Rates** menus.

### 3. Configure rates and wallets (in the app, Admin → Rates)
- Set ZMW rates for USDT, USDC and ETH (your rate = your margin, update any time).
- Paste your **Binance deposit addresses**:
  - Base address: Binance → Deposit → USDC (or USDT/ETH) → network **Base**.
  - Solana address: Binance → Deposit → USDC (or USDT) → network **Solana**.
  - **Important:** confirm in Binance that the coin you expect is supported on that network for
    deposits, and that the two addresses you paste accept ALL the assets offered on that network.
- Set min/max order limits, then tick **Swaps live**.

### 4. Run locally
```
npm install
npm run dev
```

### 5. Deploy (Vercel, free)
```
npm i -g vercel
vercel
```
Add the two `VITE_...` environment variables in the Vercel project settings, then `vercel --prod`.
(Netlify works the same; `vercel.json` already handles SPA routing.)

## Day-to-day operation
- Keep **Admin → Orders → Needs action** open; it auto-refreshes every 15 seconds.
- Verify each deposit inside Binance (match amount + tx hash) before confirming.
- Always enter the mobile money reference when marking Kwacha sent; it becomes part of the
  permanent record.
- Use the **Swaps live** toggle to pause instantly (e.g. while updating rates during volatility).

## Security model
Everything below is enforced inside the database (RLS + triggers), so it holds even against
direct API calls that bypass the app UI:
- New orders are validated against live settings: current rate, amount x rate consistency,
  min/max limits, the real deposit address, live toggle on, max 5 open orders per user.
- Core order fields (amounts, rate, address, owner) are locked forever after creation.
- Tx hash can only be set by the owner when marking the deposit sent; payout reference only by
  admin when marking Kwacha sent; mobile money details lock once the deposit is marked sent.
- Status can only move through the legal flow; users cannot self-confirm deposits.
- The event log is append-only and users cannot write entries labelled as admin.
- Users can never grant themselves admin; profile rows are created by a server-side trigger.
- Passwords require 8+ characters; production headers deny framing (clickjacking) via
  `vercel.json`.

## Notes
- ETH is offered on Base only (native ETH does not exist on Solana).
- Users can only move orders forward through legal steps; order amounts, rates and addresses are
  locked at creation and enforced server-side.
- The event log (`order_events`) has no update/delete policies, making it append-only evidence.
- Regulatory note: operating a crypto-to-fiat exchange service in Zambia may require
  registration/licensing (Bank of Zambia / SEC Zambia guidance on virtual assets). Please verify
  your compliance obligations before public launch.
