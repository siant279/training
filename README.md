# Training Plan

Personal training app: sync Strava history, profile yourself as an athlete (Base / Wear / Readiness), and plan future training with weekly suggestions you can accept or edit.

## Stack

- React + Vite
- Supabase (Auth, Postgres, Edge Functions)
- Strava API

## Setup

1. **Supabase project**
   - Run `supabase/schema.sql` in the SQL editor
   - Enable email auth (or your preferred provider)

2. **Environment**
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

3. **Strava API**
   - Create an app at https://www.strava.com/settings/api
   - Authorization callback: `https://<project>.supabase.co/functions/v1/strava-oauth/callback`

4. **Deploy Edge Functions** (Supabase CLI)
   ```bash
   supabase secrets set STRAVA_CLIENT_ID=... STRAVA_CLIENT_SECRET=... APP_URL=http://localhost:5173
   supabase functions deploy strava-oauth
   supabase functions deploy strava-sync
   ```

5. **Run locally**
   ```bash
   npm install
   npm run dev
   ```

## Load model

| Term | Meaning |
|------|---------|
| Load Points | Per-session difficulty |
| Base | Long-term fitness (42-day EMA) |
| Wear | Recent fatigue (7-day EMA) |
| Readiness | Base − Wear |

## Pages

- **Dashboard** — profile, Base/Wear/Readiness chart, recent activities
- **Plan** — weekly calendar, generate suggestions, manual edits
- **Races** — add A/B/C races for race-aware suggestions
- **Strava** — connect and sync
- **Settings** — weekly hours, daily availability, sport mix

## This project

- **GitHub:** https://github.com/siant279/training
- **Supabase:** https://supabase.com/dashboard/project/vowzwbfsclbqfdytklqe
- **API URL:** `https://vowzwbfsclbqfdytklqe.supabase.co`

### GitHub Actions secrets (repo Settings → Secrets)

| Secret | Where to get it |
|--------|-----------------|
| `SUPABASE_ACCESS_TOKEN` | [Supabase account tokens](https://supabase.com/dashboard/account/tokens) |
| `SUPABASE_DB_PASSWORD` | Supabase project → Settings → Database |

### Supabase edge function secrets

```bash
supabase secrets set --project-ref vowzwbfsclbqfdytklqe \
  STRAVA_CLIENT_ID=your_id \
  STRAVA_CLIENT_SECRET=your_secret \
  APP_URL=http://localhost:5173
```

Strava callback URL:
`https://vowzwbfsclbqfdytklqe.supabase.co/functions/v1/strava-oauth/callback`
