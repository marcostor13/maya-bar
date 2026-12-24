# Conectar tu tienda WooCommerce

Sirve para tiendas hechas en WordPress con WooCommerce. Un WordPress sin WooCommerce no tiene productos ni pedidos que leer.

## Qué ganas

- En la ficha de cada contacto y en la Bandeja aparece **Ver pedidos**, con los pedidos hechos con su teléfono o correo.
- El agente de IA informa el estado de un pedido, solo a quien lo hizo.
- Al importar productos para cotizar, la dirección de la tienda ya viene puesta.

Buscar productos, precio y stock no necesita esta conexión: basta con la dirección de la tienda en **Agentes IA → Tienda**.

## Conectar

Necesitas ser administrador de tu empresa en Maya y de tu WordPress.

1. Entra a **Configuración → Tienda online** y escribe la dirección de tu tienda.
2. Pulsa **Conectar WooCommerce**. Se abre tu WordPress: entra con tu usuario y pulsa **Aprobar**.
3. Vuelves a Maya con la tienda conectada.

Maya pide permiso de **solo lectura**: no puede cambiar productos, precios ni pedidos.

### Si no funciona

Algunos plugins de seguridad bloquean esa pantalla. Usa **¿No funciona? Conectar con claves**:

1. En WordPress: **WooCommerce → Ajustes → Avanzado → API REST → Añadir clave**, permiso **Lectura**.
2. Copia en Maya la clave del cliente (`ck_…`) y la clave secreta (`cs_…`).

Si Maya dice que la tienda rechazó la clave, pide a tu hosting que permita la cabecera `Authorization`.

## Cómo encuentra productos el agente

- Maya guarda una copia de tu catálogo público: revisa los cambios recientes cada 15 minutos, lo relee entero cada 6 horas y busca por palabras: no hace falta el nombre exacto.
- Antes de responder confirma el precio y el stock en tu tienda. Si la tienda no contesta, el agente dice que son referenciales.
- Si el cliente pega el enlace de un producto, el agente lo reconoce.
- Los enlaces que envía son los de tu tienda.
- ¿Publicaste muchos productos? **Configuración → Tienda online → Actualizar catálogo**.

## Consulta de pedidos por el agente

Por WhatsApp comprueba que el teléfono del chat sea el del pedido. Si no coincide, pide el correo de la compra; en ese caso dice el estado y el total, pero no los productos. Si no puede comprobarlo, no dice si el pedido existe.

## Privacidad y desconexión

Los pedidos no se copian a Maya: se consultan al momento. Las claves se guardan cifradas. Al **Desconectar** se borran; elimina también la clave en WooCommerce → Ajustes → Avanzado → API REST.
