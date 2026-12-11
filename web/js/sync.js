// Sincronização opcional com o servidor Python (python run.py).
// O app nunca depende disso: sem servidor, tudo continua funcionando offline.

import { getState, getRev, applyMerged, setSyncSettings } from './state.js';

let timer = null;
let busy = false;
let again = false;
const listeners = new Set();
let status = { kind: 'idle', message: 'Sincronização desligada' };

export const getSyncStatus = () => status;
export function onSyncStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function setStatus(kind, message) {
  status = { kind, message };
  listeners.forEach((fn) => fn(status));
}

/** Servidores candidatos: o configurado + a origem de onde o app foi aberto. */
function candidates() {
  const list = [];
  const custom = getState().sync.serverUrl.trim().replace(/\/+$/, '');
  if (custom) list.push(custom);
  if (/^https?:$/.test(location.protocol) && !list.includes(location.origin)) list.push(location.origin);
  return list;
}

async function request(base, path, { method = 'GET', body, timeout = 6000, auth = true } = {}) {
  const sync = getState().sync;
  const token = sync.token.trim();
  const authToken = sync.authToken.trim();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(base + path, {
      method,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'X-Token': token } : {}),
        ...(auth && authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) {
      if (auth) setSyncSettings({ authToken: '' }); // sessão expirou/inválida: exige novo login
      throw Object.assign(new Error('Faça login de novo'), { code: 401, status: 401 });
    }
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).detail; } catch { /* sem corpo */ }
      throw Object.assign(new Error(typeof detail === 'string' && detail ? detail : `Erro ${res.status}`), { status: res.status });
    }
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/** Envia o estado deste aparelho, recebe o mesclado e aplica. Retorna true se sincronizou. */
export async function syncNow({ quiet = false } = {}) {
  if (busy) {
    again = true;
    return false;
  }
  const bases = candidates();
  if (!bases.length) {
    if (!quiet) setStatus('idle', 'Nenhum servidor configurado');
    return false;
  }
  if (!getState().sync.authToken.trim()) {
    if (!quiet) setStatus('idle', 'Entre com usuário e senha para sincronizar');
    return false;
  }
  busy = true;
  if (!quiet) setStatus('busy', 'Sincronizando…');
  try {
    for (const base of bases) {
      try {
        await request(base, '/api/health', { timeout: 2500, auth: false });
      } catch {
        continue; // tenta o próximo candidato
      }
      const s = getState();
      const sentRev = getRev();
      const merged = await request(base, '/api/sync', {
        method: 'POST',
        body: { state: { updatedAt: s.updatedAt, profile: s.profile, tasks: s.tasks, sessions: s.sessions } },
      });
      if (getRev() !== sentRev) {
        again = true; // mudou durante o envio: manda de novo em vez de sobrescrever
      } else {
        applyMerged(merged);
      }
      setSyncSettings({ lastSync: Date.now() });
      setStatus('ok', `Sincronizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
      return true;
    }
    setStatus('offline', getState().sync.serverUrl.trim()
      ? 'Servidor fora do ar — usando só este aparelho'
      : 'Nenhum servidor encontrado — usando só este aparelho');
    return false;
  } catch (err) {
    setStatus('error', err.code === 401 ? 'Sessão expirada — faça login de novo' : 'Não foi possível sincronizar');
    return false;
  } finally {
    busy = false;
    if (again) {
      again = false;
      scheduleSync(1500);
    }
  }
}

/**
 * Cria conta ou entra numa já existente. Guarda o token de sessão (e o
 * memberId) em `sync`; a partir daí `syncNow()` já consegue sincronizar.
 * Erros: code 'noserver'/'offline', ou o status HTTP com a mensagem do servidor
 * (422 = usuário/senha inválidos, 401 = convite errado, 409 = usuário já existe).
 */
async function authCall(path, memberId, password) {
  const bases = candidates();
  if (!bases.length) throw Object.assign(new Error('Configure o endereço do servidor antes'), { code: 'noserver' });
  for (const base of bases) {
    try {
      await request(base, '/api/health', { timeout: 2500, auth: false });
    } catch {
      continue;
    }
    const info = await request(base, path, { method: 'POST', body: { memberId, password }, auth: false });
    setSyncSettings({ memberId: info.memberId, authToken: info.token });
    return info;
  }
  throw Object.assign(new Error('Servidor fora do ar'), { code: 'offline' });
}

export const signup = (memberId, password) => authCall('/api/auth/signup', memberId, password);
export const login = (memberId, password) => authCall('/api/auth/login', memberId, password);

export function logout() {
  setSyncSettings({ authToken: '' });
  setStatus('idle', 'Desconectado');
}

export function scheduleSync(delay = 4000) {
  if (!candidates().length) return;
  clearTimeout(timer);
  timer = setTimeout(() => syncNow({ quiet: true }), delay);
}

/** Testa uma URL digitada pela pessoa (botão "Testar"). */
export async function testServer(url) {
  const base = url.trim().replace(/\/+$/, '');
  const info = await request(base, '/api/health', { timeout: 4000 });
  return info;
}

/**
 * Chamada ao servidor para recursos que precisam dele (modo cooperativo).
 * Erros: code 'noserver' (nada configurado), 'offline' (ninguém respondeu) ou o status HTTP com a mensagem do servidor.
 */
export async function serverCall(path, opts = {}) {
  const bases = candidates();
  if (!bases.length) throw Object.assign(new Error('Nenhum servidor configurado'), { code: 'noserver' });
  for (const base of bases) {
    try {
      await request(base, '/api/health', { timeout: 2500 });
    } catch {
      continue;
    }
    return request(base, path, opts); // erro do servidor (422, 404, 409…) sobe com a mensagem dele
  }
  throw Object.assign(new Error('Servidor fora do ar'), { code: 'offline' });
}
