# Despliegue — Coolify + Cloudflare + GitHub Actions

Monorepo con dos aplicaciones desplegadas en la misma instancia de Coolify
(`98.87.37.45`, `https://coolify.marcostorresalarcon.com`), cada una con su imagen, que construye GitHub:

| App        | Ruta        | Dominio                | Puerto | UUID en Coolify            |
| ---------- | ----------- | ---------------------- | ------ | -------------------------- |
| Backend    | `backend/`  | `api.mayacrm.site`     | 3080   | `rnpftccijri2129swfvt5y0l` |
| Frontend   | `frontend/` | `mayacrm.site` (+`www`)| 4000   | `lt1sd98ttf38pbd9oi3jmagm` |

El frontend es Angular con SSR: la imagen final ejecuta el servidor Express que
genera `@angular/build` (`dist/frontend/server/server.mjs`), no un nginx
estático. La landing sigue prerenderizada (`/` se sirve como SSG) y el resto de
rutas las resuelve el shell de cliente.

## DNS (Cloudflare, sin túnel)

`mayacrm.site`, `www.mayacrm.site` y `api.mayacrm.site` son registros **A** que
apuntan directamente a `SERVER_IP`. Van **en gris** (`proxied: false`) porque
Traefik emite los certificados por el reto HTTP-01 de Let's Encrypt y el proxy
naranja lo interceptaría. Solo activa `CLOUDFLARE_PROXIED=true` cuando los
certificados ya estén emitidos y quieras el CDN delante.

```bash
npm run dns:check   # informa diferencias, no escribe
npm run dns         # crea/actualiza los registros
```

## Aprovisionamiento de Coolify

`scripts/provision.js` es idempotente: crea las aplicaciones si faltan y, si
existen, alinea dominios, puertos, `watch_paths` y variables de entorno con el
`.env`. También deja `is_auto_deploy_enabled: false` en ambas para que el único
disparador de despliegues sea GitHub Actions (con el webhook de la GitHub App
activo habría dos despliegues por cada push).

Los secretos del backend (Mongo, JWT, claves de terceros, VAPID, Firebase…)
salen de `backend/.env`: `provision` sube como variables solo-runtime todo lo
que haya ahí, salvo lo vacío, lo que apunta a `localhost` y lo que ya deriva de
los dominios (`PORT`, `NODE_ENV`, `FRONTEND_URL`, `PUBLIC_API_URL`,
`CORS_ORIGINS`). Coolify no es la fuente de verdad: un secreto que solo exista
en su panel se pierde si se pierde la instancia.

Si `COOLIFY_GITHUB_APP_UUID` está vacío, las apps se crean clonando el
repositorio como público (HTTPS sin credenciales). En la instancia actual las
dos apps ya existían y clonan con la GitHub App de Coolify, así que funcionan
aunque el repo sea privado.

### Historial de instancias

- Hasta 2026-10-06 y desde 2026-11-30: `coolify.marcostorresalarcon.com`
  (`98.87.37.45`).
- 2026-10-06 → 2026-11-30: `coolify.ignia.site` (`52.1.145.159`). El
  2026-11-30 el servidor dejó de responder y producción volvió a la instancia
  anterior. Sus valores quedan en el `.env` raíz como `*_IGNIA`.
- El panel viejo tenía `EMAIL_ENCRYPTION_KEY`, pero en ignia no estaba y todo lo
  cifrado desde octubre usa `JWT_SECRET`. Se quitó del panel; el valor antiguo
  está en el `.env` raíz (`EMAIL_ENCRYPTION_KEY_OLD_PANEL`) por si algún dato de
  antes de octubre no se puede descifrar. No volver a ponerla sin migrar esos
  datos.

### Dominios cortos (links con seguimiento)

Un dominio propio para links cortos (`ir.empresa.com/abc1234`) lo sirve el
backend, no el frontend, y **se da de alta solo**: quien lo registra en
**Links → Dominios** únicamente crea un registro **A** hacia `SERVER_IP`
(sin proxy de Cloudflare). Cuando el DNS apunta bien, el backend:

1. añade el dominio a los dominios de su propia app por la API de Coolify,
2. lanza un redespliegue para que Traefik lo enrute y emita el certificado,
3. marca el dominio como *Activo* cuando `https://<dominio>/__maya-ping`
   responde. Tarda unos minutos.

Para eso `npm run provision` le pasa al backend `COOLIFY_URL`,
`COOLIFY_TOKEN` y `COOLIFY_APP_UUID` (su propio UUID). Sin esas variables el
alta deja de ser automática y hay que añadir el dominio a
`SHORT_LINK_DOMAINS` y volver a aprovisionar.

Dos consecuencias a tener presentes:

- **Cada alta redespliega el backend.** El despliegue es rodante, pero corta
  las conexiones en vivo (websocket del inbox) durante el relevo.
- **El token de Coolify vive en el contenedor del backend.** Tiene permiso de
  escritura y despliegue sobre la instancia: trátalo como un secreto más.

`provision` conserva los dominios que la app haya añadido por su cuenta; solo
se quitan eliminándolos desde la plataforma.

La geolocalización de los clics es opcional: `GEOIP_URL` en `backend/.env`
(por ejemplo `https://ipwho.is/{ip}`). Sin ella no se envía ninguna IP a
terceros y el dashboard simplemente no muestra países.

MongoDB es Atlas y filtra por IP: la IP del servidor (`SERVER_IP`) tiene que
estar en *Network Access* del cluster o el backend arranca pero responde 502.

La lista de no contactar (`docs/no-contactar.md`) no necesita configuración:
crea sus índices sola al arrancar.

Las notificaciones push necesitan además `VAPID_PUBLIC_KEY`,
`VAPID_PRIVATE_KEY` y (opcional) `VAPID_SUBJECT` en el backend — ver
[docs/notificaciones-push.md](notificaciones-push.md). Sin ellas el backend
arranca igual y las notificaciones quedan desactivadas.

```bash
npm run coolify:list      # proyectos, servidores, GitHub Apps y aplicaciones
npm run provision:check   # dry-run
npm run provision         # aplica; imprime los UUID para los secrets
```

### Dominios propios de landings de eventos (HU25)

La landing de un evento (`mayacrm.site/e/<slug>`) puede verse en un dominio del
cliente. Se registra en el evento → **Marketing → Dominio propio**, y el cliente
crea un **CNAME** hacia `mayacrm.site` (subdominio, p. ej. `fiesta.empresa.com`)
o un registro **A** hacia `SERVER_IP` (dominio raíz), sin proxy de Cloudflare,
y además el **TXT** `_maya-verify.<dominio>` = `maya-verify=<token>` que muestra
la tarjeta: es la prueba de que el dominio es suyo (un CNAME hacia la
plataforma lo podría aprovechar cualquier empresa). Al pulsar «Verificar» con
DNS y TXT bien, el backend:

1. busca la app del **frontend** en Coolify (la que tiene el dominio de
   `FRONTEND_URL`, o `COOLIFY_FRONTEND_APP_UUID` si está definida),
2. le añade el dominio y la redespliega (Traefik emite el certificado),
3. marca el dominio *Activo* cuando `https://<dominio>/healthz` responde.

En un dominio que no es de la plataforma, `server.ts` entrega la app de cliente
(`index.csr.html`) en vez de la landing de marketing, y la ruta raíz monta la
landing del evento que `GET /public/landing-domains/resolve?host=` asigna a ese
host (dominio activo y evento publicado). Las rutas `/public/events*` y
`/public/landing-domains*` aceptan cualquier origen (CORS).

- **Cada alta redespliega el frontend** (rodante: unos segundos de relevo).
- Usa las mismas `COOLIFY_URL` y `COOLIFY_TOKEN` que los dominios de links.
- Si algún día `mayacrm.site` se pone con proxy naranja, los CNAME de los
  clientes dejarán de apuntar a `SERVER_IP` y no validarán.
- Un mismo host no puede ser a la vez dominio de links y de landing.
- Máximo 10 dominios por empresa y un alta en Coolify cada 10 min por dominio.
- Un dominio que otra empresa registró y no verificó se libera a las 72 h.
- En el dominio del cliente solo existe `/`: cualquier otra ruta redirige ahí.
- Quitar un dominio lo saca de Coolify sin redesplegar: deja de servirse en el
  siguiente despliegue del frontend.

## Imágenes (HU151)

**El servidor no compila.** GitHub construye cada imagen con `Dockerfile.build`,
la prueba y la publica en `ghcr.io/marcostor13/maya-bar-backend` y
`maya-bar-frontend`, etiquetada con el commit. El `Dockerfile` de cada app, que es
el que usa Coolify, solo tiene `FROM <imagen>:${IMAGE_TAG}`.

- `IMAGE_TAG` es una variable de cada app en Coolify; la fija `deploy.js --tag`.
  Un redespliegue lanzado desde el panel, o por un dominio nuevo, repite la última.
- Los paquetes tienen que ser **públicos**: Coolify los descarga sin credenciales.
  Si no lo son, el despliegue se para antes de tocar producción.
- No añadas `RUN` ni `COPY` al `Dockerfile`: volvería a compilar en el servidor.

**Volver a una versión anterior**, sin reconstruir:

```bash
node scripts/deploy.js backend --tag <hash completo del commit>
```

Solo sirven commits que construyeron **esa** app (uno que solo tocó el backend no
tiene imagen del frontend) y posteriores a la HU151. Para ir más atrás hay que
revertir el PR de la HU151, que devuelve la construcción a Coolify.

### Primer despliegue con imágenes

Antes de fusionar, en Coolify:

1. **Servers → Terminal**, `uname -m` tiene que decir `x86_64`. Las imágenes son
   `amd64`; en un servidor ARM (`aarch64`) no arrancan.
2. En las dos apps, **Docker Build Secrets** (Advanced) tiene que estar
   desactivado: con él, Coolify no pasa `IMAGE_TAG` y la construcción falla.

Después de fusionar, si `deploy-backend` y `deploy-frontend` fallan con «no se
puede descargar sin credenciales», GitHub creó los paquetes como privados.
Producción sigue con la versión anterior. En GitHub, **Packages →** cada uno de los
**dos** paquetes **→ Package settings → Change visibility → Public**, y en el
workflow, **Re-run failed jobs**.

Hasta que termine, no redespliegues desde el panel de Coolify ni des de alta
dominios: todavía no existe `IMAGE_TAG` y la construcción fallaría.

Motivo: el 31-dic-2026 el servidor construía el frontend y la web, la API y
Coolify dejaron de responder unos 13 minutos.

## CI/CD

`.github/workflows/deploy.yml` corre en cada push a `main`:

1. **changes** — `git diff` contra el commit anterior decide si cambió
   `backend/`, `frontend/` o la infraestructura común (`scripts/`,
   `package.json`, `.github/workflows/`, que redespliegan ambas).
2. **ci** — invoca `.github/workflows/ci.yml` (reusable) solo para las partes
   que cambiaron: lint, typecheck, tests y build.
3. **images** — a la vez que `ci`, construye, prueba y publica las imágenes de
   lo que cambió (`images.yml`).
4. **deploy-backend / deploy-frontend** — solo si `ci` e `images` pasan. Llaman a
   `scripts/deploy.js --tag <commit>`, que comprueba la imagen, lanza el
   despliegue por la API de Coolify y espera a que termine. Si Coolify deja de
   contestar mientras tanto, sigue preguntando hasta 20 minutos.
5. **smoke** — tras desplegar, comprueba que `https://mayacrm.site/healthz`,
   `https://api.mayacrm.site/healthz` y la portada responden 200 desde fuera
   (DNS, Traefik y certificado incluidos). Reintenta durante 2 minutos.

**ci** incluye los e2e de navegador (Playwright): ningún despliegue sale con un
flujo de punta a punta roto. Cada push a `main` tarda unos 15 minutos en total.
Basta con `git push`; no hace falta `npm run deploy` (construiría dos veces).

`main` está protegida: no admite force push ni borrado, y en un PR exige que
pasen `backend`, `frontend` y `e2e`. El administrador puede seguir subiendo
directo a `main` (la protección no se aplica a administradores); el despliegue
igualmente no sale si la CI falla.

La app Android tiene su propio workflow, `.github/workflows/android.yml`: ver
`docs/android-app.md` › *Compilación en GitHub*.

`workflow_dispatch` permite lanzar `all | backend | frontend` a mano.

**Los dos despliegues van en serie, no en paralelo**, para que el servidor
descargue y arranque una imagen cada vez. Por eso `deploy-frontend` declara
`needs: deploy-backend` aunque no dependan entre sí, y usa `!cancelled()` para
desplegarse igual si el backend no cambió o si su despliegue falló.

Si un despliegue vuelve a morir con `exit 255` y sin salida del build, el
problema está en el servidor, no en el código: mira memoria libre, `dmesg -T |
grep -i oom` y `docker system df` antes de tocar nada del repositorio.

### Secrets requeridos en GitHub

Repo → Settings → Secrets and variables → Actions:

| Secret                   | Valor                                          |
| ------------------------ | ---------------------------------------------- |
| `COOLIFY_URL`            | `https://coolify.marcostorresalarcon.com`|
| `COOLIFY_TOKEN`          | API token de Coolify (`<id>|<secreto>`)        |
| `COOLIFY_BACKEND_UUID`   | `rnpftccijri2129swfvt5y0l`                     |
| `COOLIFY_FRONTEND_UUID`  | `lt1sd98ttf38pbd9oi3jmagm`                     |

Con el CLI de GitHub:

```bash
gh secret set COOLIFY_URL --body "https://coolify.marcostorresalarcon.com"
gh secret set COOLIFY_TOKEN --body "<token>"
gh secret set COOLIFY_BACKEND_UUID --body "rnpftccijri2129swfvt5y0l"
gh secret set COOLIFY_FRONTEND_UUID --body "lt1sd98ttf38pbd9oi3jmagm"
```

Los jobs usan el environment `production`; si tiene reglas de aprobación, el
despliegue queda en espera hasta que se apruebe.

## Despliegue manual

```bash
npm run deploy               # ambas, con la imagen que ya tienen
npm run deploy:backend
npm run deploy:frontend
node scripts/deploy.js all --force      # ignora la caché de Docker
node scripts/deploy.js backend --no-wait
```

## Recuperar el acceso del superadmin (emergencia)

`SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD` solo crean el superadmin si no existe:
cambiarlas después no cambia su contraseña. Si el superadmin no puede entrar
(contraseña perdida, correo de recuperación que no llega):

1. En Coolify, variables del backend: pon `SEED_ADMIN_EMAIL` (tu correo),
   `SEED_ADMIN_PASSWORD` (la nueva, 8+ caracteres) y `SEED_ADMIN_RESET=true`.
2. Redespliega el backend. En el log debe salir `Superadmin reiniciado desde
   SEED_ADMIN_RESET`. Si sale `reinicio omitido`, el motivo va en la misma línea
   (el correo es de un usuario de empresa, o hay varios superadmins).
3. Entra con ese correo y esa contraseña.
4. **Quita `SEED_ADMIN_RESET`** y redespliega. Mientras esté puesta, cada
   arranque vuelve a esa contraseña y cierra todas las sesiones del superadmin.

El reinicio deja la cuenta activa, con el correo confirmado, sin empresa
asociada y sin cambio de contraseña obligatorio. Nunca convierte en superadmin a
un usuario de empresa.

Si el correo de recuperación no llega, busca en el log del backend
`Failed to send email to …`: trae el motivo que devolvió Resend.

## Variables que incrusta el build del frontend

`frontend/scripts/set-env.js` reescribe `src/environments/environment.prod.ts`
en cada build a partir de `BACKEND_URL`, `SITE_URL` y `WHATSAPP_NUMBER`, cuyos
valores están en `frontend/Dockerfile.build`. `COMPANY_RUC` y `COMPANY_LEGAL_NAME`
salen de las **variables del repositorio en GitHub** (Settings → Secrets and
variables → Actions → Variables). Las que haya en Coolify con esos nombres **ya
no tienen efecto**. Cambiar cualquiera exige construir y desplegar de nuevo.

`NG_ALLOWED_HOSTS` sí es de runtime: amplía la lista de hosts permitidos de
`angular.json` (`build.options.security.allowedHosts`). Angular valida tanto la
cabecera `Host` como `X-Forwarded-Host`; Traefik reenvía ambas con el dominio
público, por eso el SSR no degrada a render de cliente.
