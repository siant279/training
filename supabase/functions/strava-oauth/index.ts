import { getAdminClient } from '../_shared/supabaseAdmin.ts';

const STRAVA_AUTH = 'https://www.strava.com/oauth/authorize';
const STRAVA_TOKEN = 'https://www.strava.com/oauth/token';

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function redirect(url: string) {
  return new Response(null, { status: 302, headers: { Location: url } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const appUrl = Deno.env.get('APP_URL') || 'http://localhost:5173';
  const path = url.pathname.split('/').pop();

  if (path === 'authorize') {
    const userId = url.searchParams.get('user_id');
    if (!userId) return json({ error: 'user_id required' }, 400);

    const params = new URLSearchParams({
      client_id: Deno.env.get('STRAVA_CLIENT_ID')!,
      redirect_uri: `${Deno.env.get('SUPABASE_URL')}/functions/v1/strava-oauth/callback`,
      response_type: 'code',
      approval_prompt: 'auto',
      scope: 'activity:read_all,profile:read_all',
      state: userId,
    });
    return redirect(`${STRAVA_AUTH}?${params}`);
  }

  if (path === 'callback') {
    const code = url.searchParams.get('code');
    const userId = url.searchParams.get('state');
    const err = url.searchParams.get('error');

    if (err || !code || !userId) {
      return redirect(`${appUrl}/strava?strava=error&message=${encodeURIComponent(err || 'missing code')}`);
    }

    const tokenRes = await fetch(STRAVA_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: Deno.env.get('STRAVA_CLIENT_ID'),
        client_secret: Deno.env.get('STRAVA_CLIENT_SECRET'),
        code,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok) {
      return redirect(`${appUrl}/strava?strava=error&message=${encodeURIComponent(tokenData.message || 'token error')}`);
    }

    const expiresAt = new Date(tokenData.expires_at * 1000).toISOString();
    const admin = getAdminClient();
    await admin.from('strava_connections').upsert({
      user_id: userId,
      strava_athlete_id: tokenData.athlete.id,
      access_token: tokenData.access_token,
      refresh_token: tokenData.refresh_token,
      expires_at: expiresAt,
    });

    return redirect(`${appUrl}/strava?strava=connected`);
  }

  return json({ error: 'Not found' }, 404);
});
