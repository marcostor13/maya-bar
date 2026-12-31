# HU151 — Construir las imágenes en GitHub · Especificación

Historia: `hu.md` · Fecha: 2026-12-31 · Estado: aprobada por el usuario para preparar en rama

## Objetivo

Que desplegar no consuma la CPU ni la memoria con la que se atiende a los clientes.

## Alcance

- Incluye: backend y frontend, publicación en GHCR, despliegue por commit,
  vuelta atrás y tolerancia a cortes de red durante la espera.
- **Fuera de alcance:** recrear las apps de Coolify, ampliar el servidor y
  cambiar el workflow de Android.

## Requisitos (EARS)

- **R1** — Cuando llega un push a `main`, GitHub debe construir y publicar la
  imagen de cada parte que cambió, etiquetada con el commit.
- **R2** — Cuando Coolify despliega, debe usar esa imagen sin instalar
  dependencias ni compilar.
- **R3** — Las apps de Coolify deben conservar UUID, dominios, etiquetas,
  variables y healthcheck.
- **R4** — Si la imagen no existe o no se puede descargar sin credenciales, el
  despliegue debe parar antes de tocar Coolify y decir qué hacer.
- **R5** — Si Coolify no responde mientras se espera, el script debe seguir
  preguntando hasta el límite de tiempo; un rechazo (4xx) debe fallar al momento.
- **R6** — El operador debe poder volver a un commit anterior sin reconstruir.
- **R7** — Las imágenes no deben contener `.env` ni secretos.
- **R8** — Un PR debe construir las imágenes y comprobar que arrancan, sin
  publicarlas.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1, R8 | En un PR, las dos imágenes se construyen, arrancan y no se publican | workflow «Imágenes» del PR |
| C2 | R2, R3 | El `Dockerfile` que usa Coolify no tiene `RUN` ni `COPY`, y el del frontend conserva el `HEALTHCHECK` | prueba de `scripts` y workflow |
| C3 | R4 | Con una imagen ausente o privada, `deploy.js` falla sin llamar a Coolify | prueba de `scripts` |
| C4 | R5 | Con cortes de red y 5xx intercalados, termina bien; con 401 falla al momento | prueba de `scripts` |
| C5 | R6 | `--tag <sha>` fija `IMAGE_TAG` antes de desplegar, exista o no la variable | prueba de `scripts` |
| C6 | R7 | Las imágenes no contienen archivos `.env` | workflow «Imágenes» |
| C7 **[usuario]** | R1–R3 | Tras aprobarlo, un despliegue real no interrumpe la web ni la API | despliegue vigilado |

## Supuestos y decisiones por defecto

- El repositorio es público, así que las imágenes también: solo llevan el código
  compilado, que ya es público. Coolify no necesita credenciales.
- El servidor es `amd64`. Si fuera ARM, el despliegue fallaría y seguiría
  sirviendo la versión anterior.
- Los valores que incrusta el frontend son los del Dockerfile: coinciden con los
  publicados el 31/12/2026. RUC y razón social pasan a variables del repositorio.

## Preguntas abiertas

- Por confirmar con el usuario: arquitectura del servidor (`uname -m`) y que
  «Docker Build Secrets» esté desactivado en las dos apps.
