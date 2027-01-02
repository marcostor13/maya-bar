# HU153 — Cierre

Fecha: 2027-01-01 · Estado: terminada con pendientes

## Qué cambió

- Se venden Recepción IA (S/ 449, US$ 139) y Clínica (S/ 799, US$ 249); implementación a S/ 990 y S/ 1.990.
- Inicia, Crece y Escala quedan retirados: los vuelve a pagar solo quien ya los tiene, a su precio.
- El cambio de plan ofrece únicamente subidas a planes en venta que no quitan funciones.
- Portada, precios, checkout, comparativas, guías, rubros, `llms.txt` y panel de superadmin al día.
- El contenido automático (guías SEO y piloto) ya no recibe ni acepta los precios retirados.
- Precios anteriores: `docs/precios-anteriores.md`.

## Verificación

- Backend: unitarias de cobro, empresas, SEO y piloto; e2e de API de pago, cambio de plan, cupones, complementos,
  referidos, altas y correos. Frontend: unitarias de portada, precios, contenido, checkout, panel y ajustes; build.
- Capturas a 390 y 1440 px de portada, precios y checkout, sin desborde.
- Independiente (`spec-verifier`), una vuelta: 7 CUMPLE, 1 PARCIAL, 1 NO CUMPLE, 1 NO VERIFICADO. Se corrigieron los
  textos que ofrecían campañas al precio de Recepción IA, el contenido automático, el enlace de los correos de cobro, el
  cambio de Crece a Recepción IA y los planes activados a mano. Sin segunda vuelta.

## Pendientes

- **Agencias:** sus sub-cuentas nuevas siguen naciendo con Crece; lo decide el usuario.
- **Roles a medida, API, promotores y registro de actividad** se anuncian como exclusivos de Clínica, pero el servidor no
  los bloquea en Recepción IA. Es anterior a esta historia.
- Pegar en producción las instrucciones v8 del agente de ventas y cambiar el precio de los anuncios activos [usuario].
- El reporte mensual de citas y la revisión mensual del agente se hacen a mano.
