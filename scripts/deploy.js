#!/usr/bin/env node
'use strict';
const { config } = require('./lib/config');
const { Coolify } = require('./lib/coolify');
const { assertPullable } = require('./lib/registry');

/**
 * Dispara despliegues en Coolify y espera a que terminen. Lo usa el workflow
 * de GitHub Actions y también sirve en local.
 *
 * El servidor no compila nada: descarga de GHCR la imagen del commit que diga
 * IMAGE_TAG (HU151). `--tag` la cambia; sin él se repite la que ya tenga la app.
 *
 *   node scripts/deploy.js backend --tag <sha>   despliega (o vuelve a) ese commit
 *   node scripts/deploy.js frontend              repite la imagen actual
 *   node scripts/deploy.js all --force
 *   node scripts/deploy.js backend --no-wait
 */
const POLL_MS = 10_000;
const TIMEOUT_MS = 20 * 60 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Un corte de red o un 5xx se arregla esperando; un 4xx no. */
const isTransient = (err) => !err.status || err.status >= 500 || err.status === 429;

async function waitForDeployment(api, uuid, label, { pollMs = POLL_MS, timeoutMs = TIMEOUT_MS } = {}) {
  const started = Date.now();
  let last = '';
  while (Date.now() - started < timeoutMs) {
    await sleep(pollMs);
    let status;
    try {
      status = (await api.get(`/api/v1/deployments/${uuid}`)).status || 'unknown';
    } catch (err) {
      // El despliegue sigue en el servidor aunque Coolify no conteste: rendirse
      // aquí marcaba como fallido uno que terminó bien (31-dic-2026).
      if (!isTransient(err)) throw err;
      status = 'sin respuesta de Coolify, se sigue esperando';
    }
    if (status !== last) {
      console.log(`[deploy] ${label}: ${status}`);
      last = status;
    }
    if (['finished', 'success'].includes(status)) return true;
    if (['failed', 'cancelled-by-user', 'cancelled'].includes(status)) {
      throw new Error(`El despliegue de ${label} terminó en estado "${status}"`);
    }
  }
  throw new Error(`Timeout esperando el despliegue de ${label}`);
}

/** `--tag <sha>`: solo un hash completo de commit, que es como se etiquetan. */
function parseTag(argv) {
  const i = argv.indexOf('--tag');
  if (i < 0) return '';
  const tag = argv[i + 1] || '';
  if (!/^[0-9a-f]{40}$/.test(tag)) throw new Error('--tag espera el hash completo del commit (40 caracteres)');
  return tag;
}

async function setImageTag(api, uuid, tag) {
  const envs = await api.envs(uuid);
  const exists = envs.some((e) => e.key === 'IMAGE_TAG' && !e.is_preview);
  await api.upsertEnv(uuid, 'IMAGE_TAG', tag, { exists });
}

async function main(argv = process.argv.slice(2), { registry, ...wait } = {}) {
  const cfg = config();
  const api = new Coolify(cfg.coolify);

  const tag = parseTag(argv);
  const target = (argv[0] && !argv[0].startsWith('--') ? argv[0] : 'all').toLowerCase();
  const force = argv.includes('--force');

  const targets = {
    backend: cfg.coolify.backendUuid,
    frontend: cfg.coolify.frontendUuid,
  };
  const selected =
    target === 'all' ? Object.keys(targets) : target.split(',').map((t) => t.trim());

  const invalid = selected.filter((t) => !(t in targets));
  if (invalid.length) throw new Error(`Destino desconocido: ${invalid.join(', ')}`);

  const missing = selected.filter((t) => !targets[t]);
  if (missing.length) {
    throw new Error(
      `Falta el UUID de: ${missing.join(', ')}. Define COOLIFY_${missing[0].toUpperCase()}_UUID (ver \`npm run coolify:list\`).`,
    );
  }

  if (tag) for (const name of selected) await assertPullable(name, tag, registry);

  const started = [];
  for (const name of selected) {
    if (tag) {
      await setImageTag(api, targets[name], tag);
      console.log(`[deploy] ${name}: imagen ${tag}`);
    }
    const res = await api.deploy(targets[name], force);
    const dep = (res && (res.deployments || [])[0]) || {};
    console.log(`[deploy] ${name} (${targets[name]}) lanzado: ${dep.deployment_uuid || JSON.stringify(res)}`);
    if (dep.deployment_uuid) started.push({ name, uuid: dep.deployment_uuid });
  }

  if (argv.includes('--no-wait') || !started.length) return;
  await Promise.all(started.map((d) => waitForDeployment(api, d.uuid, d.name, wait)));
  console.log('[deploy] todos los despliegues terminaron correctamente');
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`[deploy] ${err.message}`);
    process.exit(1);
  });
}

module.exports = { main };
