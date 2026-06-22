import { getAdminClient } from '../_shared/supabaseAdmin.ts';
import { normalizeSport, computeLoadPoints } from '../_shared/loadModel.ts';

const STRAVA_API = 'https://www.strava.com/api/v3';

async function refreshTokenIfNeeded(admin: ReturnType<typeof getAdminClient>, conn: Record<string, unknown>) {
  const expiresAt = new Date(String(conn.expires_at)).getTime();
  if (Date.now() < expiresAt - 60000) return conn;

  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: Deno.env.get('STRAVA_CLIENT_ID'),
      client_secret: Deno.env.get('STRAVA_CLIENT_SECRET'),
      grant_type: 'refresh_token',
      refresh_token: conn.refresh_token,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Token refresh failed');

  const updated = {
    ...conn,
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: new Date(data.expires_at * 1000).toISOString(),
  };
  await admin.from('strava_connections').update({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: updated.expires_at,
  }).eq('user_id', conn.user_id);
  return updated;
}

function activityToRow(userId: string, a: Record<string, unknown>) {
  const sport = normalizeSport(String(a.type || 'Workout'));
  const row = {
    user_id: userId,
    strava_id: a.id,
    sport,
    name: a.name,
    started_at: a.start_date,
    duration_s: a.moving_time || a.elapsed_time || 0,
    distance_m: a.distance,
    elevation_m: a.total_elevation_gain,
    avg_hr: a.average_heartrate,
    max_hr: a.max_heartrate,
    avg_power: a.average_watts,
    raw: a,
  };
  return { ...row, load_points: computeLoadPoints(row) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type' } });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });

    const admin = getAdminClient();
    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const full = body.full === true;

    const { data: conn, error: connErr } = await admin
      .from('strava_connections')
      .select('*')
      .eq('user_id', user.id)
      .single();
    if (connErr || !conn) return new Response(JSON.stringify({ error: 'Strava not connected' }), { status: 400 });

    const refreshed = await refreshTokenIfNeeded(admin, conn);
    let page = 1;
    let synced = 0;
    let hasMore = true;
    const perPage = 100;
    let before: number | undefined = full ? undefined : undefined;
    let after: number | undefined = full ? undefined : undefined;

    if (!full && conn.last_sync_at) {
      after = Math.floor(new Date(conn.last_sync_at).getTime() / 1000) - 86400;
    }

    while (hasMore && page <= 20) {
      const params = new URLSearchParams({ page: String(page), per_page: String(perPage) });
      if (before) params.set('before', String(before));
      if (after) params.set('after', String(after));

      const res = await fetch(`${STRAVA_API}/athlete/activities?${params}`, {
        headers: { Authorization: `Bearer ${refreshed.access_token}` },
      });
      const activities = await res.json();
      if (!res.ok) throw new Error(activities.message || 'Strava fetch failed');
      if (!Array.isArray(activities) || activities.length === 0) break;

      const rows = activities.map((a) => activityToRow(user.id, a));
      const { error: upsertErr } = await admin.from('activities').upsert(rows, { onConflict: 'user_id,strava_id' });
      if (upsertErr) throw upsertErr;
      synced += rows.length;

      if (activities.length < perPage) hasMore = false;
      else page += 1;
    }

    await admin.from('strava_connections').update({ last_sync_at: new Date().toISOString() }).eq('user_id', user.id);

    return new Response(JSON.stringify({ synced }), {
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
});
