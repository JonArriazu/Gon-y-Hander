// Acceso a Firestore con la sesión de `firebase login` (sin claves de cuenta de servicio en el proyecto).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { createRequire } from 'node:module';
import { Firestore } from '@google-cloud/firestore';
process.removeAllListeners('warning');
export function credencial() {
  const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.config', 'configstore', 'firebase-tools.json'), 'utf8'));
  if (!cfg.tokens?.refresh_token) throw new Error('Ejecuta antes `firebase login`');
  const npmGlobal = process.env.APPDATA ? path.join(process.env.APPDATA, 'npm', 'node_modules') : '/usr/local/lib/node_modules';
  const api = createRequire(path.join(npmGlobal, 'firebase-tools', 'package.json'))('./lib/api.js');
  return { type: 'authorized_user', client_id: api.clientId(), client_secret: api.clientSecret(), refresh_token: cfg.tokens.refresh_token };
}
const avisos = console.warn; console.warn = (...a) => { if (!String(a[0]).includes('credentials')) avisos(...a); };
export const db = (projectId) => new Firestore({ projectId, credentials: credencial() });
export const PROYECTO = 'gon-y-hander';
// puntuación única (igual que public/js/comun.js)
export const curva = (exceso, escala) => (exceso <= 0 ? 100 : Math.max(0, Math.round(100 * Math.exp(-exceso / escala))));
export const ptsAnio = (modo, r, a) => curva(Math.abs(r - a) - 5, modo === 'his-fotos' ? (a >= 1950 ? 8 : a >= 1900 ? 12 : 20) : (a >= 1900 ? 5 : a >= 1800 ? 15 : a >= 1500 ? 40 : 100));
export const fmtMadrid = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });
export const masDias = (f, n) => { const [y, m, d] = f.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
// escribe en lotes de 400
export async function escribir(base, ops, { simular = false } = {}) {
  if (simular) return ops.length;
  for (let i = 0; i < ops.length; i += 400) {
    const b = base.batch();
    for (const [ruta, datos] of ops.slice(i, i + 400)) b.set(base.doc(ruta), datos);
    await b.commit();
  }
  return ops.length;
}
