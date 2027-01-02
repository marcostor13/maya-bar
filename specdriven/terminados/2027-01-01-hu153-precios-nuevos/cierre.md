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

- **Roles a medida, API, promotores y registro de actividad** se anuncian como exclusivos de Clínica, pero el servidor no
  los bloquea en Recepción IA. Es anterior a esta historia.
- Pegar en producción las instrucciones v8 del agente de ventas y cambiar el precio de los anuncios activos [usuario].
- El reporte mensual de citas y la revisión mensual del agente se hacen a mano.

## Cupón FUNDADOR y agencias (decisión del usuario, 2027-01-01)

- `FUNDADOR` se retira una sola vez al arrancar (`retiredAt`); si se reactiva en el panel, se respeta. Los descuentos ya
  concedidos viven en cada suscripción y no cambian. El aviso de la web se oculta solo cuando el cupón está inactivo.
- Las sub-cuentas nuevas de agencias nacen en Recepción IA: frente a Crece, 1 número de WhatsApp en vez de 2, 1 agente de
  IA en vez de 3 y sin campañas de WhatsApp. Las existentes siguen en Crece.

## Después del despliegue: guías publicadas

Al revisar producción, 8 guías escritas por la IA (guardadas en la base de datos) seguían citando los planes retirados, y 6 mostraban notas internas «[VERIFICAR …]».

- `backend/src/seo/guide-fixes.ts` guarda cada texto anterior y el nuevo; se aplica al arrancar y solo donde coincide letra por letra.
- El filtro de publicación detecta cualquier variante de `[VERIFICAR` y los planes o precios retirados.
- El piloto de contenidos vuelve a revisar los precios de una pieza aprobada justo antes de publicarla.
- CI también destapó cifras anteriores en las pruebas de cupones, comprobantes, renovación y guías; los cálculos del producto eran correctos.
