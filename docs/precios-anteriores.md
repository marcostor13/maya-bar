# Precios anteriores de Maya CRM

Vigentes hasta el 1 de enero de 2027. Desde la HU153 no se venden. **Quien ya los tiene contratados los conserva**: siguen
en `backend/src/billing/plans.catalog.ts` (`RETIRED_PLAN_IDS`) porque de ahí salen sus renovaciones y complementos.

Precios sin IGV. En dólares no se cobra IGV.

## Planes

| | Inicia | Crece | Escala | Empresa |
|---|---|---|---|---|
| Mensual | S/ 99 · US$ 29 | S/ 249 · US$ 79 | S/ 549 · US$ 169 | A medida |
| Trimestral (−5 %) | S/ 282 · US$ 83 | S/ 710 · US$ 225 | S/ 1.565 · US$ 482 | A medida |
| Anual (10 meses) | S/ 990 · US$ 290 | S/ 2.490 · US$ 790 | S/ 5.490 · US$ 1.690 | A medida |
| Usuarios | 2 | 5 | 12 | A medida |
| Números de WhatsApp | 1 | 2 | 5 | A medida |
| Contactos | 2.000 | 15.000 | 60.000 | A medida |
| Buzones de correo | 1 | 3 | 10 | A medida |
| Agentes de IA | 1 | 3 | Ilimitados | A medida |
| Eventos activos | 1 | Ilimitados | Ilimitados | A medida |
| Emails de campaña al mes | 1.000 | 10.000 | 40.000 | A medida |
| Créditos de IA al mes | 500 | 3.000 | 10.000 | A medida |
| Campañas de WhatsApp | No | Sí | Sí | Sí |
| Automatizaciones y reparto | No | Sí | Sí | Sí |
| Recuperación, varias sedes, roles, promotores y API | No | No | Sí | Sí |

## Implementación (pago único)

| | Puesta en marcha | Implementación Pro |
|---|---|---|
| Precio | S/ 490 · US$ 149 | S/ 1.490 · US$ 449 |

Campaña de recuperación de clientes llave en mano, plan Escala: S/ 690 por campaña.

## Complementos

No cambian con la HU153: usuario S/ 39, número de WhatsApp S/ 49 y 10.000 contactos S/ 35, al mes; 1.000 créditos S/ 49,
5.000 créditos S/ 199 y 10.000 emails S/ 29, por recarga.

## Cupón FUNDADOR y agencias

- `FUNDADOR`: −30 % de por vida en trimestral o anual, 30 cupos. Retirado el 2027-01-01; quien ya lo tenía lo conserva.
  Se reactiva en el panel de superadmin, en Cupones, y un reinicio no lo vuelve a apagar.
- Las sub-cuentas de agencias nacían en Crece. Las nuevas nacen en Recepción IA; las anteriores no cambian.

## Cómo volver a venderlos

1. En `plans.catalog.ts`, pasar `inicia`, `crece` y `escala` de `RETIRED_PLAN_IDS` a `SOLD_PLAN_IDS` y revisar `PLAN_MOVES`.
2. En `setup.catalog.ts`, devolver los precios de implementación.
3. `npm run catalog` en `frontend`, y recuperar los textos de `landing.data.ts`, `pricing` y `content/data` del commit anterior a la HU153.
