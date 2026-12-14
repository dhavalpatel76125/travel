# L D Tours & Travels: bus booking demo

Next.js 16 + Supabase (Postgres) + Tailwind. Hosted on Vercel.

| Part | URL |
|---|---|
| Home + search | `/` |
| Search results | `/search?from=RJT&to=STV&date=YYYY-MM-DD` |
| Berth selection + passenger details | `/book/LD101?from=RJT&to=STV&date=...` |
| UPI payment (test mode) | `/pay/<PNR>` |
| E-ticket (print / WhatsApp) | `/ticket/<PNR>` |
| Manage / cancel booking | `/manage` |
| Live tracking (timetable based) | `/track/<PNR>` |
| Admin panel | `/admin` |

Buses (berth layout, blocked berths, lower-berth extra), timings, stops, fares and settings (phone, hold time,
booking window, GST, refund rules) are managed in the admin panel and stored in Supabase.
`lib/config.js` keeps only fixed facts and the defaults used before the database is set up.

## 1. Create the Supabase database (free plan)

1. Sign up at https://supabase.com and create a new project (region: Mumbai `ap-south-1`).
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, click **Run**.
   Then a new query with all of `supabase/002_admin_network.sql`, click **Run**
   (stops, buses, berth layouts, timings, fares and settings that the admin panel manages).
3. Open **Project Settings → API Keys** and copy the **Secret key** (`sb_secret_...`).
   The older `service_role` key also works.
4. Open **Project Settings → Data API** and copy the **Project URL**.

## 2. Run it on your PC

```powershell
Copy-Item .env.example .env.local
```

Fill in `.env.local`:

```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
ADMIN_PASSWORD=choose-a-strong-password
```

```powershell
npm install
npm run seed -- --reset
npm run dev
```

`npm run seed` fills the last 45 days with demo bookings and expenses, so the admin dashboard has data.
Open http://localhost:3000 and http://localhost:3000/admin.

## 3. Deploy to Vercel

1. Push this folder to a GitHub repository (`.env.local` is ignored by git, keep it that way).
2. On https://vercel.com: **Add New → Project → Import** the repository. Framework: Next.js (auto).
3. Before clicking Deploy, open **Environment Variables** and add `SUPABASE_URL`,
   `SUPABASE_SECRET_KEY` and `ADMIN_PASSWORD`.
4. Click **Deploy**. Later, add the client's domain under **Settings → Domains**.

## Keep the free Supabase project awake

Free projects pause after 7 days with no activity. Any page view that books or searches keeps it awake.
For a demo link that may sit unused, open the site once a week, or add a Vercel cron that calls `/search`.

## Notes

- Berths are sold per part of the route: a berth booked Rajkot → Ahmedabad can be sold again
  Ahmedabad → Surat. The database blocks double booking (exclusion constraint), even at the same second.
- Unpaid bookings hold their berths for 10 minutes, then expire.
- Payment is a test-mode UPI screen (no money moves). For real payments add Razorpay / PhonePe PG.
- Tracking is estimated from the timetable until GPS trackers are fitted.
- All database access runs on the server with the secret key; Row Level Security blocks the public key.
"# travel" 
