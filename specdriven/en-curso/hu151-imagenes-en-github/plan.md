# HU151 — Plan técnico

## Diseño

- `Dockerfile.build` es el de siempre; lo usa GitHub.
- `Dockerfile`, el que Coolify ya tiene configurado, pasa a ser
  `FROM ghcr.io/…:${IMAGE_TAG}`. Así no se recrea ni se reconfigura ninguna app.
- `IMAGE_TAG` es una variable de cada app en Coolify; `deploy.js --tag` la fija.
  Los redespliegues que lanza el backend por un dominio nuevo reutilizan la última.
- `images.yml`: en un PR construye y prueba; llamado desde `deploy.yml`, publica.
- `deploy.js`: comprueba que la imagen se descarga sin credenciales, fija la
  etiqueta, despliega y espera tolerando cortes.

## Seguridad

- `packages: write` solo se da al llamar desde `deploy.yml`; en un PR el token es de lectura.
- `.dockerignore` excluye `.env`, y el workflow lo comprueba dentro de la imagen.
- La etiqueta se valida como hash de commit antes de enviarla.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Imagen privada en GHCR | Se comprueba antes de tocar Coolify |
| Servidor ARM | Falla la construcción y sigue la versión anterior |
| «Docker Build Secrets» activado en Coolify | Se comprueba antes de fusionar (`docs/deploy.md`) |
| Falta `IMAGE_TAG` | Sin valor por defecto: falla a la vista, no despliega algo viejo |
| Hay que deshacer el cambio | Revertir el PR devuelve la construcción a Coolify |

## Estrategia de pruebas

`node --test scripts` con un Coolify y un registro simulados; en el PR, imágenes
reales. Manual: C7, en horario de poca atención.
