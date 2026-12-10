import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const code = await readFile(new URL('../functions/api/sb/[[path]].js', import.meta.url), 'utf8');
const { onRequest } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
const prefix = 'https://edge.invalid/api/sb/';
const origin = 'https://duanliangame.github.io';
let calls = [];

globalThis.fetch = async (url, init) => {
  calls.push({ url, ...init });
  return new Response(JSON.stringify({ id: 'fixture' }), {
    status:201, headers:{
      'content-type':'application/json', 'content-range':'0-0/1',
      'set-cookie':'upstream=ignore'
    }
  });
};

const invoke = (rest, method = 'GET', env = {}, source = origin, body) => onRequest({
  request:new Request(prefix + rest, {
    method, body, headers:{
      origin:source, authorization:'Bearer fake', cookie:'local=only',
      'x-supabase-api-version':'2024-01-01', 'content-type':'application/json'
    }
  }),
  params:{path:rest.split('?')[0].split('/')}, env
});

const denied = await invoke('rest/v1/profiles', 'GET', {}, 'https://unlisted.invalid');
assert.equal(denied.status, 403);
assert.equal(denied.headers.get('access-control-allow-origin'), null);
assert.equal((await invoke('realtime/v1/websocket')).status, 404);
assert.equal((await invoke('rest/v1/profiles', 'GET', {SUPABASE_UPSTREAM_URL:'https://untrusted.invalid'})).status, 503);
assert.equal(calls.length, 0);

const preflight = await invoke('rest/v1/profiles', 'OPTIONS');
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/);
assert.equal(calls.length, 0);

const reply = await invoke('rest/v1/rpc/room_create?fixture=1', 'POST', {}, origin, '{"hello":1}');
assert.equal(reply.status, 201);
assert.equal(reply.headers.get('cache-control'), 'no-store');
assert.equal(reply.headers.get('content-range'), '0-0/1');
assert.equal(reply.headers.get('set-cookie'), null);
assert.equal((await reply.json()).id, 'fixture');
assert.equal(calls.length, 1);
assert.match(calls[0].url, /^https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\/rpc\/room_create\?fixture=1$/);
assert.equal(calls[0].headers.get('authorization'), 'Bearer fake');
assert.equal(calls[0].headers.get('cookie'), null);
assert.equal(calls[0].redirect, 'manual');
assert.equal(await new Response(calls[0].body).text(), '{"hello":1}');

globalThis.fetch = async () => Response.redirect('https://untrusted.invalid', 302);
assert.equal((await invoke('auth/v1/health')).status, 502);
console.log('Edge routing: cross-origin policy, upstream boundary, headers, streaming, and redirect handling passed');
