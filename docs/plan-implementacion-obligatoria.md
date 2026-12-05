# Plan: implementación obligatoria en el pago — Maya CRM

Fecha: 2026-12-04 · Estado: plan, sin ejecutar · Complementa `docs/plan-clientes-implementacion.md` y la HU55.

## 1. Qué cambia

Hoy la implementación es **opcional**: el checkout trae "Lo configuro yo" y la FAQ de la landing dice "No es obligatorio".
El cambio es que **toda compra nueva de un plan pagado lleve una implementación**. Cuál paquete exactamente depende de la decisión D1.

Por qué:
- La implementación paga la adquisición. El plan de captación la usa como el producto de entrada.
- El cliente que nadie acompaña no llega a tener el agente respondiendo. Ese cliente se va en el mes 1–3.
- Se vende "tu agente funcionando en 72 h", no un software que el cliente tiene que armar.

## 2. Cómo funciona hoy (HU55) y qué hay que cambiar

| Punto | Hoy | Problema para hacerla obligatoria |
|---|---|---|
| Selector en `/checkout` | "Lo configuro yo / Puesta / Pro", por defecto "Lo configuro yo" | Hay que quitar la opción gratis |
| API (`CreateCheckoutDto.setup`) | Opcional | El backend también tiene que exigirla. Si no, se salta llamando a la API directo |
| Trimestral y anual | Plan e implementación en una sola preferencia | Ya sirve |
| **Mensual** | Primero se autoriza la suscripción (`preapproval`). La implementación queda como un **pago aparte** que se ofrece después | **El cliente puede activar la cuenta y no pagar nunca la implementación** |
| Cupones | Solo descuentan el plan | No permiten el `VERANO` a S/ 390 sobre la Puesta ni exonerar la implementación en una venta negociada |
| Landing, FAQ y guías | "No es obligatorio… sin costo" | Hay que cambiar el texto, y el precio mostrado tiene que incluir la implementación |
| Prueba de 14 días | Al terminar, el cliente elige un plan en `/billing/checkout` sin implementación | Tiene que pasar por la misma regla (D2) |

## 3. Propuesta

### 3.1 Regla
- Es obligatoria en toda **primera compra de un plan**, sea desde la landing o desde una cuenta en prueba.
- **No se cobra en estos casos:**
  - renovaciones, subidas de plan y add-ons;
  - empresas que ya pagaron una implementación (ya tienen una `onboarding_task`);
  - clientes legacy, cuentas demo y precio acordado (`agreed-price`).
- El superadmin puede exonerarla con un cupón al 100 % sobre la implementación. Así queda registrado (3.3).
- El backend la valida: si falta, `create()` responde 400 con "Elige un paquete de implementación".

### 3.2 Mensual: un solo pago hoy (recomendado)
Mercado Pago no permite cobrar un monto de inicio dentro de una suscripción. Por eso se propone esto:

1. **Pago de hoy, con Checkout Pro:** implementación + primer mes en una sola preferencia. Acepta tarjeta, Yape y PagoEfectivo.
2. **Al aprobarse:**
   - se crea la cuenta (HU47);
   - se registra el primer periodo pagado;
   - se crea la tarea de onboarding;
   - sale el comprobante con dos líneas (HU49).
3. **En el mismo regreso del pago:** se pide autorizar la suscripción con `auto_recurring.start_date` a +1 mes. El primer cobro automático cae en el mes 2.
4. **Si no autoriza la suscripción:**
   - recordatorios por correo y un aviso en "Mi plan";
   - al vencer el mes entra el flujo normal de pago fallido y gracia (HU51).

Alternativa más simple: mantener el flujo actual, pero mandar primero a pagar la implementación y recién después a la suscripción.
Se descarta porque son dos pagos con tarjeta seguidos y la cuenta queda a medias si el cliente abandona entre uno y otro.

### 3.3 Cupones para la implementación
- Campo nuevo `appliesTo: 'plan' | 'setup' | 'both'`. Por defecto vale `plan`, así los cupones que ya existen no cambian.
- Con esto funcionan:
  - el `VERANO` (Puesta a S/ 390);
  - la exoneración al 100 % en ventas negociadas;
  - un descuento de aliado o agencia.

### 3.4 Precio a la vista
- Las tarjetas de planes de la landing muestran "Hoy pagas S/ X" en una línea. Ejemplo para Crece mensual con Puesta: (249 + 490) + IGV = S/ 872,02.
- La FAQ "¿Tengo que pagar la implementación?" pasa a "Sí, una sola vez…". Se explican la garantía de 7 días y el descuento anual.
- Se quita "sin costo extra" del checkout y de la guía de `guias.ts`, donde aplique.
- Se actualiza el guion del agente de ventas (`docs/agente-ventas-maya.md`) con la objeción "¿por qué pago implementación?".

### 3.5 Garantía de 7 días
- Primera versión: devolución manual por el superadmin desde Mercado Pago.
- En `/admin/onboarding`:
  - se marca "Garantía aplicada";
  - se calcula el plazo, que vence a los 7 días del pago.
- La devolución automática por API queda fuera.

### 3.6 Capacidad
Cada venta pasa a ser horas de entrega. Por eso se propone esto:
- Un cupo mensual configurable (`SETUP_MONTHLY_CAP`). Al llenarse, el checkout muestra "Próximo cupo: <fecha>" y deja agendar sin cobrar.
- Kits por segmento (academias, clínicas e inmobiliarias) para bajar la Puesta en marcha de ~7 h a ~4 h.

## 4. Impacto comercial (supuesto)

| Plan (mensual, PEN + IGV) | Hoy pagas sin implementación | Con Puesta (S/ 490) | Con `VERANO` (S/ 390) |
|---|---|---|---|
| Inicia S/ 99 | 116,82 | 695,02 | 577,02 |
| Crece S/ 249 | 293,82 | 872,02 | 754,02 |
| Escala S/ 549 | 647,82 | 1.226,02 | 1.108,02 |

- **Riesgo:** baja la conversión del autoservicio, sobre todo en Inicia, donde la implementación cuesta 5 meses del plan.
- **A favor:**
  - la caja por cliente es 3–4 veces mayor el primer mes;
  - se espera menos bajas en los meses 1–3;
  - el CAC queda cubierto desde la venta.
- **Medir 30 días:**
  - tasa de pago en el checkout antes y después;
  - abandono en el paso de la suscripción;
  - bajas al mes 1;
  - horas por implementación.

## 5. Historias para el backlog

| HU | Título | Qué incluye |
|---|---|---|
| HU98 | Implementación obligatoria en la primera compra | Regla y exenciones (3.1) en `checkout.service.ts`. Selector sin "Lo configuro yo", con Puesta por defecto. Validación en el DTO y el servicio. Pruebas unitarias y e2e de API |
| HU99 | Mensual con un solo pago hoy | Preferencia con implementación + primer mes y `preapproval` con `start_date` +1 mes (3.2). Ajustar `subscription-lifecycle`, reconciliación y comprobante. Recordatorio si falta autorizar |
| HU100 | Cupones sobre la implementación | `appliesTo` en cupones (3.3), admin de cupones y cotización. Crear `VERANO` |
| HU101 | Textos y precio "hoy pagas" | Landing, FAQ, guías, checkout y agente de ventas (3.4). Revisar el texto con el SEO (FAQ con schema) |
| HU102 | Garantía y cupo de implementaciones | Garantía con plazo en `/admin/onboarding` y cupo mensual (3.5 y 3.6) |

Orden: HU98 y HU100 juntas (sin la 100 no hay cómo exonerar) → HU99 → HU101 → HU102.
**HU101 no se publica antes que HU98.** Si no, la landing diría "obligatoria" con un checkout que la deja saltar.

## 6. Decisiones del usuario (2026-12-04)

- **D1 — Inicia:** la implementación es obligatoria también en Inicia, con la Puesta en marcha como mínimo.
- **D2 — Prueba gratis:** no existe desde la HU87. El alta solo es con pago, en el checkout público.
  - Por eso la regla aplica al **checkout público** (alta de una cuenta nueva).
  - El checkout desde una cuenta existente (`/billing/checkout`) no la cobra, por D4.
- **D3 — Mensual:** **hoy se paga solo la implementación**, con Checkout Pro.
  - Al aprobarse el pago, se crea la cuenta y se pide autorizar la suscripción con `start_date` futuro.
  - Supuesto: el plan empieza a cobrarse a los 30 días, configurable con `SETUP_PLAN_START_DAYS`. Ese tiempo cubre la puesta en marcha.
  - Si la suscripción no se autoriza, al llegar esa fecha la cuenta pasa al flujo de pago fallido (HU51).
  - Trimestral y anual siguen igual: plan e implementación en un mismo pago.
  - Esto reemplaza la sección 3.2.
- **D4 — Clientes actuales:** no se les cobra la implementación.
- **D5 — Cupo:** 15 implementaciones al mes.
