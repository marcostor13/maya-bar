# Prospección programada, por canal y con costo

Guía de uso de lo que añaden HU106, HU107 y HU108 al módulo **Prospección**.

## Qué hace

- **Programar** una búsqueda para que se repita cada X horas, días o semanas.
  Cada ejecución trae empresas nuevas (no repite las ya guardadas).
- **Elegir el canal** que necesitas: correo (mailing), WhatsApp, Instagram o
  contacto directo (teléfono). Sin marcar ninguno guarda todas, con los canales
  que encuentre.
- **Elegir la zona** en el mapa con un radio de 1 a 50 km.
- **Dar indicaciones** al agente de IA ("solo negocios con más de una sede",
  "evita franquicias").
- **Ver el costo estimado** de cada búsqueda, investigación y material.

## Cómo programar una búsqueda

1. Prospección → **Programar**.
2. Escribe los servicios, el cliente ideal y las indicaciones.
3. "Repetir cada": número y unidad (entre 1 hora y 12 semanas).
4. Zona: escribe la ciudad o distrito y pulsa **Ubicar en el mapa**; elige el
   lugar y el radio.
5. Marca los canales y la fuente.
6. Opcional: **Tope de gasto (US$)**. Al alcanzarlo la programación se pausa.
7. **Programar**. La primera búsqueda sale al guardar.

En la pestaña **Programadas** puedes ejecutar ahora, pausar, editar o eliminar.
Solo administradores y gerentes pueden crearlas o cambiarlas. Máximo 10 por
empresa.

Se pausa sola si alcanza el tope de gasto, si falla 3 veces seguidas (por
ejemplo, sin saldo en el proveedor de IA) o si 3 ejecuciones seguidas no traen
empresas nuevas (la zona ya está agotada: amplía el radio o cambia las
indicaciones). "Ejecutar ahora" también respeta el tope de gasto. Las
programaciones de una empresa suspendida no se ejecutan. Cada ejecución le pide
a la IA consultas distintas a las de las tres anteriores. El motivo aparece en la tarjeta; al
reanudarla se borra.

## Fuentes

| Fuente | Costo | Qué trae |
|---|---|---|
| OpenStreetMap | Gratis | Nombre, dirección y, si están cargados, teléfono, web, correo, Instagram |
| Google Places | De pago (tu API key) | Más negocios, teléfono, web, valoración y reseñas |
| Serper | De pago (tu API key) | Resultados de Google Maps, si no hay key de Places |

"Automática" usa Google Places si tienes la key configurada y, si no,
OpenStreetMap. Si eliges una fuente a propósito y no puede responder (Google
Places sin key, OpenStreetMap sin negocios en la zona), la búsqueda falla con el
motivo en vez de inventar empresas. Tras encontrar las empresas, Maya lee la web de cada una (gratis)
para sacar correo, WhatsApp e Instagram.

OpenStreetMap tiene menos negocios que Google y pocos traen datos de contacto
(en Lima, cerca de 1 de cada 10 tiene web o teléfono cargado). Maya pone
primero los que sí los traen. Si una búsqueda trae pocos resultados, amplía el
radio o usa Google Places. Los servidores públicos de OpenStreetMap a veces
están saturados: la búsqueda prueba hasta 5 y puede tardar medio minuto más.

## Canales

- **Correo**: el de OpenStreetMap o el publicado en la web del negocio.
- **WhatsApp**: enlace `wa.me` de la web, etiqueta de OpenStreetMap o un móvil
  peruano (+51 9XX XXX XXX; sin prefijo solo si la zona está en Perú). Es
  *probable*: no se comprueba que el número tenga WhatsApp.
- **Instagram**: perfil enlazado en la web o cargado en OpenStreetMap.
- **Contacto directo**: teléfono del negocio.

## Costo

El costo es **estimado**, en US$, y se calcula así:

| Concepto | Tarifa usada |
|---|---|
| IA | tokens reales de cada respuesta × tarifa pública del modelo |
| Llamadas rechazadas por Google Places o Serper en una búsqueda | no se cuentan |
| Google Places, búsqueda | US$ 0.040 por llamada |
| Google Places, ficha (investigación) | US$ 0.025 por llamada |
| Serper | US$ 0.001 por llamada |
| OpenStreetMap, lectura de webs, PageSpeed | US$ 0 |
| Hunter | se cuenta la llamada; va incluido en tu plan |

Las tarifas están en `backend/src/prospecting/prospecting-cost.ts` y en
`backend/src/billing/ai-cost.ts`. Si un proveedor cambia precios, se actualizan
ahí. El gasto real lo confirma la consola de cada proveedor.

El costo se guarda aunque la búsqueda o el informe fallen, y se acumula si se
repiten.

Dónde se ve: en la tarjeta de cada búsqueda, en su detalle (con desglose), en la
ficha del prospecto (investigación y material) y, acumulado, en cada
programación.

## Requisitos

- La prospección usa **Claude** si hay una key de Claude (la de la empresa en
  Configuración o la del servidor). Sin ella sigue el orden habitual: DeepSeek,
  OpenAI, Gemini. Si la empresa no tiene ninguna key propia y la IA de la
  plataforma está activa, manda la de la plataforma.
- Una API key de IA configurada (o la IA de la plataforma) y con saldo. Sin
  saldo, la búsqueda falla y la programación se pausa a la tercera.
- Para Google Places: la key en Configuración.
