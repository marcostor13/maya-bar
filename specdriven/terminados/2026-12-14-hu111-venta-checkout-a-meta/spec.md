# HU111 — Las ventas del checkout de Maya CRM llegan a Meta Ads · Especificación

Historia: `backlog/hu111-venta-checkout-a-meta.md` · Fecha: 2026-12-14 · Estado: aprobada

## Objetivo

Maya CRM se vende con anuncios de Click-to-WhatsApp que atiende la empresa de ventas de la
plataforma (IGNIA, número 991). Quien compra paga en el checkout de mayacrm.site, fuera de
esa empresa, así que la compra nunca vuelve al chat del anuncio ni a Meta. Esta historia
une el pago con el chat del anuncio por el teléfono del comprador y reporta `Purchase`.

## Usuarios

- Dueño de la plataforma: quiere que Meta optimice hacia quien paga.

## Alcance

- Incluye: al quedar pagada una compra nueva de plan en el checkout (incluida el alta
  mensual que se paga con la implementación), reportar `purchase` en la empresa de ventas
  configurada, con el monto pagado; variable `PLATFORM_SALES_TENANT_ID`.
- **Fuera de alcance:** renovaciones, subidas de plan y add-ons (no son clientes nuevos de un
  anuncio); mover el embudo de IGNIA; empresas dadas de alta a mano por el superadmin (se
  registran con "Marcar como venta", HU110).

## Requisitos (EARS)

- **R1** — Cuando una sesión de checkout de tipo plan (no renovación) queda pagada, el
  sistema debe reportar `purchase` en la empresa `PLATFORM_SALES_TENANT_ID`, con el teléfono,
  correo y nombre del comprador y el monto pagado en ese cobro.
- **R2** — El monto debe ser el cobrado hoy: la implementación en el alta mensual
  (`setup.first`); el plan más la implementación si se cobró junto; solo el plan si no hay
  implementación.
- **R3** — Si `PLATFORM_SALES_TENANT_ID` no está configurada o no es un id válido, entonces
  el sistema no debe reportar nada ni fallar el cobro.
- **R4** — Si el reporte falla, entonces el cobro y el alta de la cuenta deben seguir igual
  (el reporte nunca lanza).
- **R5** — La misma sesión no debe reportarse dos veces aunque el aviso de pago llegue
  repetido (deduplicación por `refType: 'checkout'` + `publicId`).
- **R6** (privacidad) — A Meta no se le envían nombre, teléfono ni correo (lo garantiza el
  envío de HU109, que solo manda `ctwa_clid`).

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dada una sesión de plan pagada con teléfono, cuando se notifica el pago, entonces se llama a `report` con `event: purchase`, `refType: checkout`, `refId: publicId`, tenant de ventas | unitaria |
| C2 | R2 | Alta mensual → valor = `setup.total`; anual con implementación junta → `total + setup.total`; sin implementación → `total` | unitaria |
| C3 | R1 | Renovación, subida o add-on → no se reporta | unitaria |
| C4 | R3 | Sin variable o con valor inválido → no se reporta y no lanza | unitaria |
| C5 | R4 | `report` rechaza → el handler no lanza | unitaria |
| C6 | R5 | `checkout` está en los tipos de referencia y la clave única deduplica | revisión de esquema + unitaria existente de duplicado |
| C7 | — | El usuario define `PLATFORM_SALES_TENANT_ID` en Coolify **[usuario]** | `docs/meta-conversiones-whatsapp.md` |

## Supuestos y decisiones por defecto

- El monto va con IGV (lo que pagó el cliente).
- Se usa la búsqueda por teléfono que ya hace `ConversionsService.resolve`; si el
  comprador escribió desde otro número, no se atribuye (se puede marcar a mano).

## Preguntas abiertas

- Ninguna.
