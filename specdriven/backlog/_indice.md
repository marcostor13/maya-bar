# Índice del backlog — benchmark 2026-11-23

Origen: benchmark global de Maya CRM (artifact "Benchmark Maya CRM 2026") y
`docs/plan-comercial-maya-crm.md`. Orden recomendado de implementación.

## Bloque A — Cobrar: planes, Mercado Pago y comprobantes (P0)

Flujo completo que cubren: elegir plan → pagar en Mercado Pago → webhook confirma →
se crea o activa la cuenta → correo de confirmación con acceso → comprobante
electrónico SUNAT por correo → renovación, fallo, cambio y cancelación.

| HU | Título | Depende de |
|---|---|---|
| HU40 | Catálogo único de planes y precios | — |
| HU41 | Prueba gratis de 14 días real | HU40 |
| HU42 | Límites por plan aplicados | HU40 |
| HU43 | Créditos de IA medidos | HU40 |
| HU44 | Pantalla "Mi plan y consumo" | HU42, HU43 |
| HU45 | Conexión con Mercado Pago y webhook seguro | HU40 |
| HU46 | Checkout desde la landing y desde la cuenta | HU45 |
| HU47 | Alta y acceso automático a la cuenta tras el pago | HU46 |
| HU48 | Ciclo de vida de la suscripción y renovaciones | HU45, HU47 |
| HU49 | Comprobante electrónico SUNAT (boleta/factura) | HU47 |
| HU50 | Correos de cobro: confirmación, recibo, avisos | HU47, HU49 |
| HU51 | Pago fallido, gracia y bloqueo suave | HU48 |
| HU52 | Cambio de plan y cancelación | HU48 |
| HU53 | Add-ons y recargas de créditos | HU46, HU43 |
| HU54 | Precio fundador y cupones | HU46 |
| HU55 | Implementación de pago único descontable | HU46 |
| HU56 | Precios nuevos en la landing | HU40 |
| HU57 | Panel de suscripciones e ingresos (superadmin) | HU48 |

## Bloque B — Lo que se pide en la demo (P1)

| HU | Título |
|---|---|
| HU58 | Automatizaciones y secuencias |
| HU59 | Reparto automático round-robin |
| HU60 | Meta Lead Ads → contactos |
| HU61 | Aperturas y clics de email |
| HU62 | Doble factor de acceso (2FA) |
| HU63 | Registro de actividad (auditoría) |
| HU64 | Reportes configurables |
| HU65 | Integración con Zapier y Make |
| HU66 | Prueba real de recuperación, SMS y email antes de venderlos |

## Bloque C — Crecer (P2)

| HU | Título |
|---|---|
| HU67 | Pago en línea de entradas de eventos |
| HU68 | Cotizaciones desde la oportunidad |
| HU69 | Chat web para la página del cliente |
| HU70 | Puntaje de leads con IA |
| HU71 | App iOS |
| HU72 | Plan agencia y marca blanca |
| HU73 | Agente de IA por voz |

## Bloque D — Instagram y Messenger con los permisos aprobados (2026-12-16)

Orden: primero la seguridad (D1), luego la conexión y la Bandeja (D2), después el crecimiento (D3).

| HU | Título | Grupo | Depende de |
|---|---|---|---|
| ~~HU115~~ | Webhooks seguros y sin pérdidas — **terminada 2026-12-16** | D1 | — |
| ~~HU116~~ | Tokens cifrados, renovados solos y nunca en el navegador — **terminada 2026-12-16** | D1 | — |
| ~~HU117~~ | Desautorización y borrado de datos que exige Meta — **terminada 2026-12-16** | D1 | HU116 |
| ~~HU118~~ | Conectar Instagram y Messenger en un minuto — **terminada 2026-12-16** | D2 | HU116 |
| ~~HU119~~ | Bandeja completa (24 h, ecos, leído, historias, contacto automático) — **terminada 2026-12-17** | D2 | HU115 |
| ~~HU120~~ | Botones, preguntas frecuentes y menú — **terminada 2026-12-17** | D3 | HU119 |
| ~~HU121~~ | Medir los anuncios a Instagram y Messenger — **terminada 2026-12-17** | D3 | HU115 |
| ~~HU122~~ | Automatizaciones y seguimiento — **terminada 2026-12-17** | D3 | HU119 |
| ~~HU123~~ | Salud de los canales y pruebas de punta a punta — **terminada 2026-12-17** | D1–D3 (se va completando) | HU115 |
| HU124 | Permisos de Meta adicionales | Decisión del usuario | — |
| ~~HU125~~ | Alta de WhatsApp robusta y guiada — **terminada 2026-12-18** | — | HU118 |
| ~~HU126~~ | Conexión oficial con Meta en la web — **terminada 2026-12-22** | — | — |
| ~~HU130~~ | Contenido automático diario en el blog y las redes — **terminada 2026-12-22** | — | HU104 |

## Bloque E — UX/UI y accesibilidad de toda la plataforma

Origen: `docs/plan-ux-plataforma.md` (2026-12-28). En orden recomendado.

| HU | Título | Depende de |
|---|---|---|
| ~~HU138~~ | Conversaciones: tres paneles, móvil limpio y accesible — **terminada 2026-12-28** | — |
| ~~HU139~~ | Menú simple y buscador global — **terminada 2026-12-28** | — |
| ~~HU140~~ | Piezas compartidas accesibles — **terminada 2026-12-28** | — |
| ~~HU141~~ | Clientes: lista y ficha — **terminada 2026-12-28** | HU140 |
| ~~HU142~~ | Configuración por secciones — **terminada 2026-12-28** | HU140 |
| ~~HU143~~ | Seguimiento usable en móvil y con teclado — **terminada 2026-12-28** | HU140 |
| ~~HU144~~ | Dashboard: primero lo que hay que atender — **terminada 2026-12-28** | HU140 |
| ~~HU145~~ | Campañas, plantillas y agentes más claros — **terminada 2026-12-28** | HU139, HU140 |
| ~~HU146~~ | Control automático de accesibilidad y diseño — **terminada 2026-12-28** | HU140 |

Fuera del backlog por ahora (no es para esta etapa): marketplace de apps,
objetos a medida, certificación SOC 2.

## Decisiones tomadas por defecto (revisables)

- Mensual = suscripción automática de Mercado Pago (tarjeta). Trimestral y anual
  = pago único por Checkout Pro (tarjeta, Yape, PagoEfectivo) con aviso de
  renovación; pueden pasar a suscripción si el usuario lo prefiere.
- Precios en soles + IGV para Perú; US$ para el resto de LATAM (Mercado Pago del
  país o, más adelante, Stripe).
- Comprobante SUNAT por un PSE/OSE con API (Nubefact por defecto). Mercado Pago no
  emite comprobantes SUNAT.
- Los mensajes de Meta siguen fuera del plan, sin recargo.
