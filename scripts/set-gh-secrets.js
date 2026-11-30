#!/usr/bin/env node
'use strict';
/**
 * Copia a los secrets de GitHub Actions la instancia de Coolify del `.env`
 * raíz (COOLIFY_URL, COOLIFY_TOKEN y los dos UUID). No imprime el token.
 *
 *   node scripts/set-gh-secrets.js
 */
const { execFileSync } = require('child_process');
const { config } = require('./lib/config');

const { coolify } = config();
const secrets = {
  COOLIFY_URL: coolify.url,
  COOLIFY_TOKEN: coolify.token,
  COOLIFY_BACKEND_UUID: coolify.backendUuid,
  COOLIFY_FRONTEND_UUID: coolify.frontendUuid,
};
// `config()` carga el `.env`, cuyo GITHUB_TOKEN tiene prioridad sobre la sesión
// de `gh` y puede estar vencido: se quita para usar la sesión del usuario.
const env = { ...process.env };
delete env.GITHUB_TOKEN;
delete env.GH_TOKEN;
for (const [key, value] of Object.entries(secrets)) {
  if (!value) throw new Error(`Falta ${key} en el .env`);
  execFileSync('gh', ['secret', 'set', key], { input: value, env, stdio: ['pipe', 'inherit', 'inherit'] });
}
console.log(`Secrets actualizados -> ${coolify.url}`);
