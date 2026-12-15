# HU114 — Resultados por anuncio · Especificación

Historia: `backlog/hu114-resultados-por-anuncio.md` · Fecha: 2026-12-14 · Estado: aprobada

## Objetivo

Maya ya guarda de qué anuncio salió cada chat (`campaign.kind = 'ad'`). Falta mostrar, por
anuncio, qué pasó después: si se calificó, si compró y por cuánto, y si Meta lo recibió.
Así la empresa ve qué anuncio vende sin abrir el Administrador de anuncios.

## Usuarios

- Admin, gerente o quien vea Reportes (módulo `dashboard`).

## Alcance

- Incluye: tabla "Resultados por anuncio" al inicio de Reportes con periodo de 7, 30 o 90
  días; columnas Anuncio, Chats, Calificados, Ventas, Monto, Enviados a Meta; totales.
- **Fuera de alcance:** gasto del anuncio y costo por venta (necesita la API de anuncios);
  exportar; gráficos.

## Requisitos (EARS)

- **R1** — Cuando se piden los resultados de un periodo, el sistema debe agrupar los chats de
  la empresa que vinieron de un anuncio en ese periodo por anuncio, con su nombre.
- **R2** — Por anuncio, el sistema debe contar: chats; contactos calificados (con una
  oportunidad en la etapa "calificado" o posterior, sin contar perdidas); ventas (contactos
  con oportunidad ganada más compras del checkout atribuidas al anuncio) y su monto;
  conversiones enviadas a Meta con éxito.
- **R3** — El periodo admitido es 7, 30 o 90 días (por defecto 30); otro valor → 30.
- **R4** — Solo datos del tenant del JWT; permiso del módulo de reportes.
- **R5** — La interfaz debe mostrar estados de carga, vacío y error, y ser una tabla
  accesible (encabezados `th`, `scope`).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dados chats de dos anuncios, cuando se piden 30 días, entonces vuelve una fila por anuncio con su nombre y chats | unitaria |
| C2 | R2 | Un contacto con oportunidad ganada de 490 cuenta como 1 venta y S/ 490; uno en "calificado" cuenta como calificado; uno perdido no | unitaria |
| C3 | R2 | Una compra del checkout (`refType: checkout`) del anuncio suma venta y monto una sola vez aunque haya ido a Ignia y a Meta | unitaria |
| C4 | R2 | "Enviados a Meta" cuenta solo eventos `destination: meta`, `status: sent` | unitaria |
| C5 | R3 | `days=15` → se usan 30 | unitaria |
| C6 | R4 | Endpoint bajo `ReportsController` (`ModuleGuard('dashboard')`), tenant del JWT | revisión |
| C7 | R5 | La tabla muestra filas y totales; vacío muestra el mensaje; cambiar periodo vuelve a pedir | prueba de frontend |

## Supuestos y decisiones por defecto

- El periodo se mide por la fecha en que el chat llegó del anuncio (`campaign.at`).
- Moneda mostrada: la de la oportunidad (casi siempre PEN); se suma tal cual.

## Preguntas abiertas

- Ninguna.
