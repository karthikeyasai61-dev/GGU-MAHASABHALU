# 4వ ప్రపంచ తెలుగు మహాసభలు — 4th World Telugu Mahasabhalu

Production-ready, mobile-first bilingual (Telugu & English) event registration, QR Digital ID Pass, offline-capable attendance scanner, and admin portal running **100% on free tiers with no credit card**.

## Stack
- **Frontend & Server Routes**: Next.js (App Router), TypeScript, Tailwind CSS, Zod, `html-to-image`, `qrcode`, `html5-qrcode`
- **Database & Auth**: Firebase Spark Plan (**Firestore + Firebase Auth only** — no Firebase Storage, no Cloud Functions)
- **Email**: Brevo Transactional Email REST API (300 emails/day free)
- **Hosting**: Vercel Hobby (free)

---

## Step-by-Step Free Setup

### 1. Firebase (Spark Plan — Free, No Credit Card)
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (Spark plan).
2. Enable **Authentication** -> Sign-in method -> **Email/Password**.
   - Create staff user accounts for your Admins and Volunteers.
3. Enable **Firestore Database** in production mode.
4. Deploy `firestore.rules` and `firestore.indexes.json` using Firebase CLI:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules,firestore:indexes
   ```
5. Get **Web App** config (Project Settings -> General -> Your apps -> Web) and set `NEXT_PUBLIC_FIREBASE_*` in `.env.local` / Vercel.
6. Generate a **Service Account** key (Project Settings -> Service Accounts -> Generate New Private Key) and paste the JSON as `FIREBASE_SERVICE_ACCOUNT_JSON` in `.env.local` / Vercel (**never** expose this to the client).

### 2. Brevo (Free 300 Emails/Day)
1. Create a free account at [Brevo](https://www.brevo.com/).
2. Verify your sender email under **Senders, Domains & Dedicated IPs**.
3. Create an API key under **SMTP & API -> API Keys** and set `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME`.
4. To process the 2-minute link-only email fallback queue, call `GET /api/email-queue/process` with `Authorization: Bearer <CRON_SECRET>` (can be triggered by a free cron service like cron-job.org every 2-5 minutes, or by an Admin).

### 3. Event Configuration & Assets
1. Edit `event.config.ts` to fill in:
   - Exact venue address, Google Maps share link, Google Maps embed URL
   - Daily timings and helpdesk phone numbers
   - `ownColleges` list and `maxSchoolGroupStudents`
2. Replace placeholder files:
   - `/public/poster.jpg` (desktop poster)
   - `/public/poster-mobile.webp` (compressed 200-300 KB WebP for mobile)
   - `/public/logos/emblem.svg`, `ggu.svg`, `csp.svg`, `kims.svg`

### 4. Local Development, Seed & Tests
```bash
cp .env.example .env.local
npm install
npm test
npm run seed   # seeds 6 sample registrations (requires .env.local Firebase Admin)
npm run dev
```
Visit `/dev/card-test` to visually inspect Telugu Dhurjati & Anek Telugu conjuncts (`శ్రీ`, `క్ష`, `స్త్ర`) across all 6 card categories.

### 5. Deploy to Vercel (Free)
1. Push repository to GitHub and import into [Vercel](https://vercel.com/).
2. Add all variables from `.env.example` in Vercel Project Settings -> Environment Variables.
3. Set `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` domain.

---

## Firestore Spark Quota Safety (20K Writes / 50K Reads per Day)
- **Registration writes**: Strictly `<= 5` writes per registration (`registrations/{code}`, `photos/{code}`, `stats/summary`, `email_queue/{code}` if email present, `audit_logs/{id}`).
- **Attendance scan**: `1` registration read + `1` photo read + `1` immutable `attendance_history` write (plus registration/stats/audit updates on server).
- **Admin Dashboard**: Reads **1 single document** (`stats/summary`) for all totals and breakdowns instead of scanning collections. All tables are paginated to **25 rows**.
- **If daily quota is approached**:
  1. Pause CSV exports and `Close Day` batch operations until the daily UTC midnight reset.
  2. Volunteers on `/scan` can continue scanning using the **IndexedDB offline queue** and sync after quota resets.
  3. Avoid unnecessary `/admin` refreshes during peak check-in hours.
