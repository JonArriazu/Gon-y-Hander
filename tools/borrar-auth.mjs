// Borra de Firebase Auth las cuentas dadas de baja desde el panel de administración (colección bajas/{uid}).
// El panel ya borra sus datos y les bloquea la escritura; esto elimina además la cuenta de acceso
// (en el plan gratuito no se puede hacer desde la web). Uso: node borrar-auth.mjs [--simular]
import { createRequire } from 'node:module'; import path from 'node:path';
import { db, PROYECTO, credencial } from './comun.mjs';
const SIMULAR = process.argv.includes('--simular');
const bajas = (await db(PROYECTO).collection('bajas').get()).docs.map((d) => d.id);
if (!bajas.length) { console.log('No hay bajas.'); process.exit(0); }
console.log(`Bajas: ${bajas.length}`);
if (SIMULAR) process.exit(0);
const { GoogleAuth } = createRequire(path.join(path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1'), 'package.json'))('google-auth-library');
const cliente = new GoogleAuth({ credentials: credencial(), scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
const r = await (await cliente.getClient()).request({
  url: `https://identitytoolkit.googleapis.com/v1/projects/${PROYECTO}/accounts:batchDelete`, method: 'POST',
  headers: { 'x-goog-user-project': PROYECTO }, data: { localIds: bajas, force: true },
});
console.log(r.data.errors?.length ? `Errores: ${JSON.stringify(r.data.errors)}` : `Borradas de Auth: ${bajas.length}`);
