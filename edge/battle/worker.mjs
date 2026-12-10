const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const FORMAT = 'duanlian-v1';
const MAX_MESSAGE = 24576;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function to64(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function from64(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}
async function signingKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}

export async function admitGame(id, authorization, env) {
  const signed = authorization?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
  if (!signed || signed.length > 8192) return null;
  const url = new URL('/rest/v1/rpc/online_game', env.SUPABASE_URL);
  const response = await fetch(url, {
    method:'POST', redirect:'manual', cache:'no-store', signal:AbortSignal.timeout(2500),
    headers:{ authorization, apikey:env.SUPABASE_PUBLISHABLE_KEY, 'content-type':'application/json' },
    body:JSON.stringify({p_game:id})
  });
  if (!response.ok) return null;
  const game = await response.json();
  if (!game || !UUID.test(game.host) || !UUID.test(game.guest) || game.host === game.guest ||
      game.setup?.protocol !== Number(env.GAME_PROTOCOL || 35)) return null;
  // PostgREST has validated the signed JWT and only returned this game to its two players.
  const play = JSON.parse(decoder.decode(from64(signed.split('.')[1]))).sub;
  return play === game.host || play === game.guest ? play : null;
}

export async function makeTicket(id, uid, secret) {
  const claim = { id, uid, exp:Math.floor(Date.now() / 1000) + 25, nonce:crypto.randomUUID() };
  const payload = to64(encoder.encode(JSON.stringify(claim)));
  const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), encoder.encode(payload));
  return payload + '.' + to64(new Uint8Array(signature));
}

export async function readTicket(ticket, id, secret) {
  if (!/^[\w-]{1,360}\.[\w-]{43}$/.test(ticket || '')) return null;
  try {
    const [payload, signature] = ticket.split('.');
    if (!await crypto.subtle.verify('HMAC', await signingKey(secret), from64(signature), encoder.encode(payload))) return null;
    const claim = JSON.parse(decoder.decode(from64(payload)));
    return claim.id === id && UUID.test(claim.uid) && UUID.test(claim.nonce) &&
      Number.isInteger(claim.exp) && claim.exp >= Math.floor(Date.now() / 1000) ? claim : null;
  } catch (_) { return null; }
}

export function acceptsBattleMessage(message) {
  if (typeof message !== 'string' || message.length > MAX_MESSAGE) return false;
  try {
    const { event, payload } = JSON.parse(message);
    if (!payload || typeof payload !== 'object') return false;
    if (event === 'in') return message.length <= 1800 && Number.isInteger(payload.f) && payload.f >= 0 && payload.f <= 432020 &&
      typeof payload.b === 'string' && payload.b.length <= 128;
    return event === 'rtc' && ['offer','answer','ice'].includes(payload.k) && Number.isInteger(payload.n);
  } catch (_) { return false; }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') return Response.json({ relay:FORMAT });
    const route = /^\/battle\/([0-9a-f-]+)(\/ticket)?$/.exec(url.pathname);
    if (!route || !UUID.test(route[1])) return new Response(null, {status:404});
    const [, id, ticketPath] = route;
    const origin = request.headers.get('origin');
    const origins = (env.ALLOWED_ORIGINS || 'https://duanliangame.github.io,https://localhost').split(',').map(x => x.trim());
    if (!origins.includes(origin)) return new Response(null, {status:403});
    const headers = {
      'access-control-allow-origin':origin, 'vary':'Origin', 'cache-control':'no-store',
      'access-control-allow-methods':'POST, OPTIONS', 'access-control-allow-headers':'authorization'
    };
    if (request.method === 'OPTIONS' && ticketPath) return new Response(null, {status:204,headers});
    if (!env.EDGE_TICKET_SECRET || encoder.encode(env.EDGE_TICKET_SECRET).length < 32 ||
        !env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY) return new Response(null, {status:503,headers});

    if (ticketPath && request.method === 'POST') {
      try {
        const uid = await admitGame(id, request.headers.get('authorization'), env);
        if (!uid) return new Response(null, {status:403,headers});
        return Response.json({ticket:await makeTicket(id, uid, env.EDGE_TICKET_SECRET)}, {headers});
      } catch (_) { return new Response(null, {status:503,headers}); }
    }
    if (ticketPath || request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, {status:426,headers});
    const offered = (request.headers.get('sec-websocket-protocol') || '').split(',').map(x => x.trim());
    const ticket = offered.find(x => x.startsWith('ticket.'))?.slice(7);
    const claim = offered.includes(FORMAT) && await readTicket(ticket, id, env.EDGE_TICKET_SECRET);
    if (!claim) return new Response(null, {status:403,headers});
    const privateHeaders = new Headers(request.headers);
    privateHeaders.delete('sec-websocket-protocol');
    privateHeaders.set('x-duanlian-player', claim.uid);
    privateHeaders.set('x-duanlian-ticket', claim.nonce);
    privateHeaders.set('x-duanlian-ticket-exp', String(claim.exp));
    return env.MATCHES.get(env.MATCHES.idFromName(id)).fetch(new Request(request, {headers:privateHeaders}));
  }
};

export class BattleRoom {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const uid = request.headers.get('x-duanlian-player');
    const nonce = request.headers.get('x-duanlian-ticket');
    const exp = Number(request.headers.get('x-duanlian-ticket-exp'));
    if (!UUID.test(uid) || !UUID.test(nonce) || !Number.isInteger(exp)) return new Response(null, {status:403});
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Math.floor(Date.now() / 1000);
      const recent = (await this.ctx.storage.get('tickets') || []).filter(([, expires]) => expires >= now);
      if (exp < now || recent.some(([used]) => used === nonce)) return new Response(null, {status:403});
      if (recent.length >= 120) return new Response(null, {status:429});
      await this.ctx.storage.put('tickets', [...recent, [nonce, exp]]);
      const sockets = this.ctx.getWebSockets();
      for (const old of sockets) if (old.deserializeAttachment()?.uid === uid) old.close(4000, 'Replaced');
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1], [uid]);
      pair[1].serializeAttachment({ uid, at:0, count:0 });
      this.presence();
      return new Response(null, {status:101, webSocket:pair[0], headers:{ 'sec-websocket-protocol':FORMAT }});
    });
  }

  presence(exclude) {
    const sockets = this.ctx.getWebSockets().filter(socket => socket !== exclude && socket.readyState === 1);
    for (const socket of sockets) {
      const uid = socket.deserializeAttachment()?.uid;
      const peer = sockets.some(other => other.deserializeAttachment()?.uid !== uid);
      try { socket.send(JSON.stringify({event:'ready',peer})); } catch (_) {}
    }
  }

  webSocketMessage(socket, message) {
    if (!acceptsBattleMessage(message)) return;
    const state = socket.deserializeAttachment();
    if (!state) return;
    const second = Math.floor(Date.now() / 1000);
    if (state.at !== second) { state.at = second; state.count = 0; }
    if (state.count >= 90) return;
    state.count++;
    socket.serializeAttachment(state);
    for (const peer of this.ctx.getWebSockets()) {
      if (peer.readyState !== 1 || peer.deserializeAttachment()?.uid === state.uid) continue;
      try { peer.send(message); } catch (_) {}
    }
  }

  webSocketClose(socket) { this.presence(socket); }
  webSocketError(socket) { this.presence(socket); }
}
