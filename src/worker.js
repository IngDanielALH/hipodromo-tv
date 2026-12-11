// Hipódromo: Worker + una sala (Durable Object) por código.
// La sala guarda la partida, corre el motor de reglas y lanza los dados del lado del servidor.
import { DurableObject } from 'cloudflare:workers';
import H from '../public/engine.js';

const LAPS = [1000, 2000, 3000, 5000];
const ROOM_TTL_MS = 48 * 3600 * 1000;   // una sala sin actividad se borra a las 48 h
const CODE_RE = /^[A-Z0-9]{4,8}$/;

const rng = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
const fresh = () => ({
  v: 0, screen: 'setup',
  cfg: { n: 3, names: Array(20).fill(''), chars: Array.from({ length: 20 }, (_, i) => i % 10), entry: 100, L: 2000 },
  bets: [], game: null, log: [], rollSeq: 0, last: null,
});

class Bad extends Error {}
const need = (cond, msg) => { if (!cond) throw new Bad(msg); };
const playerNames = cfg => cfg.names.slice(0, cfg.n).map((x, i) => (x || '').trim() || 'Jugador ' + (i + 1));

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || fresh(); });
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(req) {
    const role = new URL(req.url).searchParams.get('rol') === 'tv' ? 'tv' : 'control';
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [role]);
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  count(tag, except) {
    return this.ctx.getWebSockets(tag).filter(w => w !== except && w.readyState === 1).length;
  }

  broadcast(except) {
    const msg = JSON.stringify({ t: 'state', s: this.s, ctl: this.count('control', except), tv: this.count('tv', except) });
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      try { w.send(msg); } catch (e) { /* socket cerrándose */ }
    }
  }

  async webSocketMessage(ws, data) {
    let m;
    try { m = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)); } catch (e) { return; }
    if (!this.ctx.getTags(ws).includes('control')) return;   // la tele solo mira
    if (m.t === 'hello') { this.broadcast(); return; }
    try {
      this.apply(m);
    } catch (e) {
      const msg = e instanceof Bad ? e.message : 'Esa jugada no se puede hacer ahora.';
      ws.send(JSON.stringify({ t: 'error', msg }));
      return;
    }
    this.s.v++;
    await this.ctx.storage.put('s', this.s);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    this.broadcast();
  }

  async webSocketClose(ws) { try { ws.close(); } catch (e) {} this.broadcast(ws); }
  async webSocketError(ws) { this.broadcast(ws); }
  async alarm() { await this.ctx.storage.deleteAll(); this.s = fresh(); }

  apply(m) {
    const S = this.s, g = S.game, n = S.cfg.n;
    const log = e => { S.log.push(e); if (S.log.length > 80) S.log.shift(); };
    switch (m.t) {
      case 'cfg': {
        need(S.screen === 'setup', 'La carrera ya empezó.');
        const c = m.cfg || {};
        const nn = Math.round(+c.n), entry = Math.round(+c.entry * 100) / 100, L = +c.L;
        need(nn >= 3 && nn <= 20, 'Se juega de 3 a 20 jugadores.');
        need(entry > 0 && entry <= 1e6, 'Escribe una entrada mayor que cero.');
        need(LAPS.includes(L), 'Elige un largo de vuelta.');
        const names = (Array.isArray(c.names) ? c.names : []).slice(0, 20).map(x => String(x == null ? '' : x).slice(0, 18));
        while (names.length < 20) names.push('');
        const chars = (Array.isArray(c.chars) ? c.chars : []).slice(0, 20).map((x, i) => (Number.isInteger(x) && x >= 0 && x < 10) ? x : i % 10);
        while (chars.length < 20) chars.push(chars.length % 10);
        S.cfg = { n: nn, names, chars, entry, L };
        break;
      }
      case 'toBets':
        need(S.screen === 'setup', 'Ya estás en las apuestas.');
        S.screen = 'bets'; S.bets = Array(n).fill(null);
        break;
      case 'bets': {
        need(S.screen === 'bets', 'Las apuestas ya se cerraron.');
        const b = m.bets;
        need(Array.isArray(b) && b.length === n, 'Apuestas incompletas.');
        const seen = new Set();
        b.forEach((h, i) => {
          if (h == null) return;
          need(Number.isInteger(h) && h >= 0 && h < n && h !== i && !seen.has(h), 'Esa apuesta no es válida.');
          seen.add(h);
        });
        S.bets = b.map(h => (h == null ? null : h));
        break;
      }
      case 'randBets':
        need(S.screen === 'bets', 'Las apuestas ya se cerraron.');
        S.bets = H.randomBets(n, rng);
        break;
      case 'start':
        need(S.screen === 'bets', 'La carrera ya empezó.');
        need(H.validBets(S.bets, n), 'Faltan apuestas.');
        S.game = H.newGame({ names: playerNames(S.cfg), entry: S.cfg.entry, L: S.cfg.L, bets: S.bets });
        S.screen = 'race'; S.log = []; S.last = null;
        break;
      case 'mode': {
        need(S.screen === 'race', 'No hay carrera en curso.');
        need(m.v === 'win' || m.v === 'avoid', 'Modo no válido.');
        H.chooseMode(g, m.v);
        log({ k: 'mode', p: g.cur, v: m.v });
        break;
      }
      case 'roll': {
        need(S.screen === 'race', 'No hay carrera en curso.');
        need(H.canRoll(g), 'Ahora no se puede lanzar.');
        const p = g.cur, start = g.turn.start;
        H.roll(g, null, rng);
        S.rollSeq++;
        const t = g.turn;
        S.last = { k: 'roll', p, dice: t.dice, r: t.roll, start, acc: t.acc, seq: S.rollSeq };
        log({ k: 'roll', p, dice: t.dice, r: t.roll, start });
        break;
      }
      case 'stand': {
        need(S.screen === 'race', 'No hay carrera en curso.');
        const why = H.standBlock(g);
        need(!why, why === 'empate' ? 'Estás empatado con el líder: tienes que seguir tirando.'
          : why === 'rebasar' ? 'Vas por la victoria: primero tienes que rebasar al líder.' : 'Todavía no tienes puntos para plantarte.');
        const p = g.cur;
        H.stand(g);
        S.last = { k: 'stand', p, pos: g.players[p].pos };
        log({ k: 'stand', p, pos: g.players[p].pos });
        break;
      }
      case 'next': {
        need(S.screen === 'race', 'No hay carrera en curso.');
        need(g.turn.ended, 'El turno no ha terminado.');
        const was = g.phase, p = g.cur;
        H.advance(g);
        if (was === 'play' && g.phase === 'last') log({ k: 'lap', p, pos: g.players[p].pos });
        if (g.phase === 'over') S.screen = 'result';
        break;
      }
      case 'rematch':
        need(S.screen === 'result', 'La carrera no ha terminado.');
        S.screen = 'bets'; S.bets = Array(n).fill(null); S.game = null; S.last = null; S.log = [];
        break;
      case 'backSetup':
        S.screen = 'setup'; S.bets = []; S.game = null; S.last = null; S.log = [];
        break;
      default:
        throw new Bad('Acción desconocida.');
    }
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ws') {
      const code = (url.searchParams.get('sala') || '').toUpperCase();
      if (!CODE_RE.test(code)) return new Response('Código de sala no válido', { status: 400 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Se esperaba un WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
