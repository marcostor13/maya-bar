'use strict';

const REGISTRY = 'https://ghcr.io';
const IMAGES = {
  backend: 'marcostor13/maya-bar-backend',
  frontend: 'marcostor13/maya-bar-frontend',
};

const ACCEPT = [
  'application/vnd.oci.image.index.v1+json',
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.docker.distribution.manifest.list.v2+json',
  'application/vnd.docker.distribution.manifest.v2+json',
].join(', ');

/**
 * Comprueba que la imagen se descarga SIN credenciales, que es como la pide el
 * servidor de Coolify. Se hace antes de tocar Coolify: así un paquete privado o
 * una etiqueta que no existe no llega a lanzar un despliegue.
 */
async function assertPullable(name, tag, registry = REGISTRY) {
  const image = IMAGES[name];
  const signal = () => AbortSignal.timeout(30_000);
  const auth = await fetch(`${registry}/token?scope=repository:${image}:pull`, { signal: signal() });
  const token = auth.ok ? (await auth.json()).token : '';
  const res = await fetch(`${registry}/v2/${image}/manifests/${tag}`, {
    method: 'HEAD',
    headers: { Accept: ACCEPT, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    signal: signal(),
  });
  if (res.ok) return;
  throw new Error(
    `La imagen ghcr.io/${image}:${tag} no se puede descargar sin credenciales (${res.status}). ` +
      'No se ha tocado producción. Comprueba que el workflow la publicó y que el paquete es ' +
      'público en GitHub (Packages > Package settings > Change visibility).',
  );
}

module.exports = { IMAGES, assertPullable };
