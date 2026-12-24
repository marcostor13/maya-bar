# HU134 — Conectar WooCommerce desde Configuración · Cierre

- **Cerrada:** 2026-12-24
- **Estado:** Terminada con pendiente del usuario
- **Verificación (spec-verifier):** 7 CUMPLE · 2 PARCIAL · 1 [usuario]; C4 y C5 corregidos después, sin segunda vuelta

Pedido: `hu.md` · Spec: `spec.md` · Plan: `plan.md` · Tareas: `tasks.md`

## Criterios de aceptación

| # | Estado | Evidencia |
|---|---|---|
| C1–C3, C6, C7 | CUMPLE | `backend/src/store/woo-connection.service.ts`, `backend/test/store-woocommerce.e2e-spec.ts` |
| C4, C5 | CUMPLE tras corrección | El verificador halló que se comparaban solo 9 dígitos: dos personas de México o EE. UU. pasaban por una. Ahora se compara el número entero: `woo-connection.service.spec.ts` |
| C8, C9 | CUMPLE | `store-settings.spec.ts`, `store-orders.spec.ts` |
| C10 | [usuario] | Conectar la tienda real, `docs/tienda-woocommerce.md` |

## Qué se implementó

- Conexión de solo lectura aprobada en el WordPress del dueño, o pegando las claves; cifradas y borradas al desconectar.
- Pedidos del contacto en su ficha y en la Bandeja, sin copiarlos; cada consulta queda en el registro de actividad.
- Herramienta `consultar_pedido` para el agente.

## Límites conocidos

- La pantalla de WordPress muestra para qué empresa se aprueba, pero nada más impide que alguien engañe al dueño de otra tienda para que apruebe.
- El límite de 3 consultas de pedido es por mensaje, no por conversación.
- Con numeración propia (`FC-7788`), si existe otro pedido con id interno 7788 el cliente recibe «no encontrado».
- La búsqueda por teléfono con espacios no está probada contra una tienda real.
