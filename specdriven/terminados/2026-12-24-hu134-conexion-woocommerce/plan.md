# HU134 — Conectar WooCommerce desde Configuración · Plan técnico

## Estado actual

El agente (`storeUrl`) y la importación de productos (`quotes.service.ts`) usan la API pública. No hay acceso a pedidos.

## Diseño

- **Datos:** `woo_connections` (`tenantId` único): tienda, claves cifradas con `SecretBox`, último error y autorización pendiente (hash del código y vencimiento).
- **API:** `GET /store/enabled` (CRM), `GET /store/status` (administrador y encargado), `POST /store/connect`, `POST /store/connect-manual`, `DELETE /store` (administrador), `POST /store/sync`, `GET /customers/:id/store-orders` (CRM con acceso al contacto) y `POST /public/store/woocommerce/callback`.
- **Interfaz:** tarjeta «Tienda online» en Configuración y bloque «Pedidos de la tienda» en la ficha y en la Bandeja.
- **Agente:** herramienta `consultar_pedido` si la tienda del agente es la conectada.
- **Integración:** `wc-auth` y `wc/v3/orders` con autenticación Basic sobre HTTPS; 10 s de límite.

## Seguridad

| Amenaza | Defensa |
|---|---|
| Entrega de claves falsa | Código aleatorio de 192 bits, guardado como hash, de un solo uso y con vencimiento |
| Robo de claves | Cifradas; solo lectura; nunca en respuestas ni registros; `redirect: manual` |
| Ver pedidos ajenos por chat | Verificación por teléfono o correo en el servidor, no en el modelo; respuesta única |
| Acceso a la red interna | `normalizeStoreUrl` + `assertPublicHost` |

## Observabilidad

El último error queda en la conexión y se ve en la tarjeta. Conectar y desconectar van al registro de actividad.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Un plugin de seguridad bloquea `wc-auth` | Alternativa con claves |
| El hosting descarta la cabecera Authorization | Se explica en el error |
| Teléfono guardado con espacios en la tienda | También se busca por correo |

## Estrategia de pruebas

Unitarias del servicio y las herramientas; e2e de API con la tienda simulada; unitarias de la interfaz; conexión real por el usuario.

## Fases

1. Conexión y estado. 2. Pedidos en la ficha. 3. Herramienta del agente.

## ADRs

- `decisiones/0008-pedidos-de-la-tienda-al-momento.md`
