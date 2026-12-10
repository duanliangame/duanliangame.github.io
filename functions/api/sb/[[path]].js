// 《断链》专用 Cloudflare Pages Function。只转发 HTTP，Realtime 和 WebRTC 不走这里。
const PRODUCTION_UPSTREAM = 'https://gldzmkdvbiloitgkzqsy.supabase.co';
const FORWARDED = [
  'accept', 'accept-profile', 'apikey', 'authorization', 'content-profile', 'content-type',
  'prefer', 'range', 'range-unit', 'x-client-info', 'x-supabase-api-version'
];
const METHODS = ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'];

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  const extraOrigins = (env.DUANLIAN_WEB_ORIGINS || '').split(',').map(value => value.trim());
  const origins = [url.origin, 'https://duanliangame.github.io', 'https://localhost', ...extraOrigins];
  const headers = new Headers({ 'cache-control':'no-store', 'vary':'Origin', 'x-content-type-options':'nosniff' });
  if (origin && !origins.includes(origin)) return new Response(null, { status:403, headers });
  if (origin) headers.set('access-control-allow-origin', origin);
  if (!METHODS.includes(request.method)) return new Response(null, { status:405, headers });

  const path = Array.isArray(params.path) ? params.path : [params.path];
  if (!['auth','rest'].includes(path[0]) || path[1] !== 'v1' ||
      path.some(segment => !/^[a-zA-Z0-9_-]+$/.test(segment))) {
    return new Response(null, { status:404, headers });
  }
  if (request.method === 'OPTIONS') {
    headers.set('access-control-allow-methods', METHODS.join(', '));
    headers.set('access-control-allow-headers', FORWARDED.join(', '));
    headers.set('access-control-max-age', '600');
    return new Response(null, { status:204, headers });
  }

  const upstream = (env.SUPABASE_UPSTREAM_URL || PRODUCTION_UPSTREAM).replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(upstream)) return new Response(null, { status:503, headers });
  const upstreamHeaders = new Headers();
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value !== null) upstreamHeaders.set(name, value);
  }

  let response;
  try {
    response = await fetch(upstream + '/' + path.join('/') + url.search, {
      method:request.method, headers:upstreamHeaders, body:request.body,
      redirect:'manual', cache:'no-store'
    });
  } catch (_) { return new Response(null, { status:502, headers }); }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    return new Response(null, { status:502, headers });
  }
  const exposed = ['content-range', 'preference-applied', 'retry-after', 'www-authenticate'];
  for (const name of ['content-type', ...exposed]) {
    const value = response.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  headers.set('access-control-expose-headers', exposed.join(', '));
  return new Response(response.body, { status:response.status, headers });
}
