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

async function request(base, path, { method = 'GET', body, timeout = 6000 } = {}) {
  const token = getState().sync.token.trim();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(base + path, {
      method,
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Token': token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) throw Object.assign(new Error('Token inválido'), { code: 401, status: 401 });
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
  busy = true;
  if (!quiet) setStatus('busy', 'Sincronizando…');
  try {
    for (const base of bases) {
      try {
        await request(base, '/api/health', { timeout: 2500 });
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
    setStatus('error', err.code === 401 ? 'Token incorreto' : 'Não foi possível sincronizar');
    return false;
  } finally {
    busy = false;
    if (again) {
      again = false;
      scheduleSync(1500);
    }
  }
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
