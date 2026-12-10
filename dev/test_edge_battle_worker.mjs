import assert from 'node:assert/strict';
import relay, { acceptsBattleMessage, admitGame, makeTicket, readTicket } from '../edge/battle/worker.mjs';

const id = '11111111-1111-1111-1111-111111111111';
const host = '22222222-2222-2222-2222-222222222222';
const guest = '33333333-3333-3333-3333-333333333333';
const other = '44444444-4444-4444-4444-444444444444';
const secret = 'a-local-fixture-key-only-at-least-32-bytes';
const env = {
  SUPABASE_URL:'https://example.invalid',
  SUPABASE_PUBLISHABLE_KEY:'fixture',
  EDGE_TICKET_SECRET:secret
};
const tokenFor = uid => 'Bearer e30.' + Buffer.from(JSON.stringify({sub:uid})).toString('base64url') + '.test';
let calls = 0;
globalThis.fetch = async (url, init) => {
  calls++;
  assert.equal(url.href, 'https://example.invalid/rest/v1/rpc/online_game');
  assert.deepEqual(JSON.parse(init.body), {p_game:id});
  assert.equal(init.redirect, 'manual');
  return Response.json({host,guest,setup:{protocol:35}});
};

assert.equal(await admitGame(id, tokenFor(host), env), host);
assert.equal(await admitGame(id, tokenFor(guest), env), guest);
assert.equal(await admitGame(id, tokenFor(other), env), null);
assert.equal(await admitGame(id, undefined, env), null);
const ticket = await makeTicket(id, host, secret);
assert.equal((await readTicket(ticket, id, secret)).uid, host);
assert.equal(await readTicket(ticket, other, secret), null);
assert.equal(await readTicket('A' + ticket.slice(1), id, secret), null);
const originalNow = Date.now;
Date.now = () => originalNow() + 26000;
assert.equal(await readTicket(ticket, id, secret), null);
Date.now = originalNow;

const request = (origin, suffix, headers = {}) => new Request('https://relay.invalid/battle/' + id + suffix, {
  method:suffix ? 'POST' : 'GET', headers:{ origin, ...headers }
});
const allowed = 'https://duanliangame.github.io';
assert.equal((await relay.fetch(request('https://unlisted.invalid', '/ticket', {
  Authorization:tokenFor(host)
}), env)).status, 403);
assert.equal((await relay.fetch(request(allowed, '', {
  Upgrade:'websocket', 'Sec-WebSocket-Protocol':'duanlian-v1,ticket.invalid'
}), env)).status, 403);
assert.equal(calls, 3);
assert.equal(acceptsBattleMessage(JSON.stringify({event:'in',payload:{ f:32, b:'AQAAAA==' }})), true);
assert.equal(acceptsBattleMessage(JSON.stringify({event:'in',payload:{ f:-1, b:'' }})), false);
assert.equal(acceptsBattleMessage(JSON.stringify({event:'ready',peer:true})), false);
assert.equal(acceptsBattleMessage(JSON.stringify({event:'rtc',payload:{ k:'ice', n:1, d:{} }})), true);
console.log('Membership, ticket scope and expiry, denied origins, and relay packet validation passed');
