'use strict';
const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { main } = require('./deploy');

// Coolify y registro simulados: nada de esto sale de la máquina.
const SHA = 'a'.repeat(40);
let server, base, calls, envs, statuses, imageStatus;

beforeEach(async () => {
  calls = [];
  envs = [];
  statuses = ['finished'];
  imageStatus = 200;
  server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const send = (code, json) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(json === undefined ? '' : JSON.stringify(json));
      };
      if (req.url.startsWith('/token')) return send(200, { token: 't' });
      if (req.url.startsWith('/v2/')) return send(imageStatus);
      calls.push([req.method, req.url.split('?')[0], body ? JSON.parse(body) : undefined]);
      if (req.url.endsWith('/envs')) return send(200, req.method === 'GET' ? envs : {});
      if (req.url.startsWith('/api/v1/deploy?')) return send(200, { deployments: [{ deployment_uuid: 'd1' }] });
      const next = statuses.length > 1 ? statuses.shift() : statuses[0];
      if (next === 'corte') return req.socket.destroy();
      return typeof next === 'number' ? send(next, {}) : send(200, { status: next });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  Object.assign(process.env, {
    COOLIFY_URL: base, COOLIFY_TOKEN: 'x', COOLIFY_BACKEND_UUID: 'back', COOLIFY_FRONTEND_UUID: 'front',
  });
});
afterEach(() => server.close());

const run = (...argv) => main(argv, { registry: base, pollMs: 5, timeoutMs: 3000 });
const envCall = () => calls.find(([m, u]) => m !== 'GET' && u.endsWith('/envs'));

test('fija IMAGE_TAG antes de desplegar; la crea si no existe', async () => {
  await run('frontend', '--tag', SHA);
  const [method, url, body] = envCall();
  assert.equal(method, 'POST');
  assert.equal(url, '/api/v1/applications/front/envs');
  assert.deepEqual([body.key, body.value, body.is_buildtime], ['IMAGE_TAG', SHA, true]);
  assert.ok(calls.indexOf(envCall()) < calls.findIndex(([, u]) => u === '/api/v1/deploy'));
});

test('actualiza IMAGE_TAG si ya existe, para volver a un commit anterior', async () => {
  envs = [{ key: 'IMAGE_TAG', value: 'b'.repeat(40) }];
  await run('backend', '--tag', SHA);
  assert.equal(envCall()[0], 'PATCH');
});

test('sin --tag repite la imagen actual', async () => {
  await run('backend');
  assert.equal(envCall(), undefined);
});

test('si la imagen falta o es privada, no llama a Coolify', async () => {
  imageStatus = 401;
  await assert.rejects(run('backend', '--tag', SHA), /sin credenciales \(401\)/);
  assert.deepEqual(calls, []);
});

test('rechaza una etiqueta que no es un commit', async () => {
  await assert.rejects(run('backend', '--tag', 'main'), /hash completo/);
  assert.deepEqual(calls, []);
});

test('un corte de red o un 5xx durante la espera no da por fallido el despliegue', async () => {
  statuses = ['in_progress', 'corte', 502, 'corte', 'in_progress', 'finished'];
  await run('frontend', '--tag', SHA);
  assert.equal(statuses.length, 1);
});

test('un 401 o un despliegue fallido sí falla', async () => {
  statuses = [401];
  await assert.rejects(run('frontend'), /401/);
  statuses = ['failed'];
  await assert.rejects(run('frontend'), /"failed"/);
});

test('el Dockerfile de Coolify no compila nada y conserva el healthcheck', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const health = (s) => s.split(/\r?\n/).find((l) => l.startsWith('HEALTHCHECK'));
  for (const app of ['backend', 'frontend']) {
    const thin = read(`${app}/Dockerfile`);
    assert.doesNotMatch(thin, /^\s*(RUN|COPY|ADD)\b/im);
    assert.match(thin, new RegExp(`^FROM ghcr\\.io/marcostor13/maya-bar-${app}:\\$\\{IMAGE_TAG\\}`, 'm'));
    assert.equal(health(thin), health(read(`${app}/Dockerfile.build`)));
  }
});
