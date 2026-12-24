# HU134 — Conectar WooCommerce desde Configuración · Especificación

Historia: `backlog/hu134-conexion-woocommerce.md` · Fecha: 2026-12-23 · Estado: aprobada

## Factibilidad

Factible. Comprobado el 2026-12-23 en la tienda del cliente: `/wc-auth/v1/authorize` responde con la pantalla de acceso y `/wc/v3/orders` exige clave.
WordPress sin WooCommerce no tiene productos ni pedidos que traer, así que la conexión es con WooCommerce.

## Objetivo

Que el equipo vea los pedidos de un contacto sin salir del CRM y que el agente informe el estado de un pedido a su dueño.

## Usuarios

- Administrador: conecta y desconecta. Encargado: ve el estado. Vendedores: ven los pedidos de sus contactos.
- Cliente final: pregunta «¿dónde está mi pedido 20561?».

## Alcance

- Incluye: conexión con un clic o con claves, estado, renovar catálogo, importar al catálogo de cotizaciones, pedidos del contacto y consulta de pedido por el agente.
- **Fuera de alcance:** escribir en la tienda, copiar clientes o pedidos al CRM, webhooks de la tienda, varias tiendas por empresa.

## Requisitos (EARS)

- **R1** — Cuando el administrador escribe su tienda y pulsa Conectar, el sistema debe llevarlo a la autorización de su WordPress pidiendo solo lectura.
- **R2** — Cuando WooCommerce entrega las claves, el sistema debe guardarlas solo si el código es válido, no usado y no vencido (30 minutos).
- **R3** — Si la autorización automática no funciona, entonces el administrador debe poder pegar claves de solo lectura, que se comprueban antes de guardar.
- **R4** — Cuando un usuario con acceso al contacto pide sus pedidos, el sistema debe mostrar los que coinciden con su teléfono o correo.
- **R5** — Cuando un cliente pregunta por un pedido, el agente debe informarlo solo si el teléfono del chat o el correo que da coinciden con los del pedido; si no, no debe revelar si existe.
- **R6** — Cuando se desconecta, el sistema debe borrar las claves.
- **R7** (seguridad) — Claves cifradas, nunca en respuestas ni registros; aislamiento por empresa; sin redirecciones ni destinos internos al enviar claves.
- **R8** (privacidad) — Los pedidos no se guardan en Maya: se consultan al momento.
- **R9** — Si la tienda rechaza la clave o no responde, entonces se debe mostrar un mensaje que diga qué hacer.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Cuando el administrador conecta, entonces recibe una URL de su tienda con `scope=read` | e2e de API |
| C2 | R2 | Cuando llega la entrega con código válido, entonces queda conectada; repetida, vencida o inventada, se rechaza | e2e de API |
| C3 | R3 | Cuando pega claves que la tienda rechaza, entonces no se guardan y se explica | e2e de API |
| C4 | R4 | Cuando se piden los pedidos de un contacto, entonces salen solo los de su teléfono o correo | e2e de API |
| C5 | R5 | Dado un pedido de otro teléfono, entonces el agente recibe la misma respuesta que si no existiera | e2e de API y unitaria |
| C6 | R6, R7 | Cuando se consulta el estado, entonces no aparece ninguna clave; en la base están cifradas; al desconectar, desaparecen | e2e de API |
| C7 | R7 | Otra empresa no ve la conexión ni los pedidos; un vendedor no puede conectar | e2e de API |
| C8 | R1, R3, R6 | La tarjeta de Configuración conecta, muestra el estado y desconecta tras confirmar | unitaria frontend |
| C9 | R4 | La ficha muestra los pedidos al pedirlos y nada si no hay tienda | unitaria frontend |
| C10 | R1 | Conectar la tienda real desde WordPress **[usuario]** | manual, `docs/tienda-woocommerce.md` |

## Supuestos y decisiones por defecto

- Solo lectura y consulta al momento, sin copiar pedidos: en una farmacia son datos de salud.
- Una tienda por empresa. Los pedidos se consultan al pulsar, no al abrir cada contacto, para no cargar la tienda.

## Preguntas abiertas

- Ninguna.
