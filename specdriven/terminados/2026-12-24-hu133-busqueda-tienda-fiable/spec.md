# HU133 — El agente encuentra los productos de la tienda · Especificación

Historia: `backlog/hu133-busqueda-tienda-fiable.md` · Fecha: 2026-12-23 · Estado: aprobada

## Objetivo

Que el agente no niegue un producto publicado. Afecta a toda empresa cuyo agente tiene `storeUrl`.

## Usuarios

- Cliente final: pregunta con sus palabras, con errores o pegando el enlace.
- Empresa: no pierde la venta y ve enlaces de su propio dominio.

## Alcance

- Incluye: copia del catálogo público, búsqueda por palabras, confirmación de precio y stock en vivo, enlace de producto pegado, enlaces directos.
- **Fuera de alcance:** variaciones (tallas), búsqueda semántica, elegir a quién derivar (configuración de cada empresa).

## Requisitos (EARS)

- **R1** — Cuando se busca un producto, el sistema debe encontrarlo sin exigir la frase exacta: sin distinguir tildes, signos, plural ni orden.
- **R2** — Cuando hay coincidencias, el sistema debe confirmar precio y stock en vivo con una sola consulta a la tienda.
- **R3** — Si la tienda no responde y hay copia, entonces debe devolver los productos marcando el precio como no confirmado.
- **R4** — Si nada coincide de forma relevante, entonces debe decir que no hay resultados, sin ofrecer productos ajenos.
- **R5** — Cuando el mensaje trae el enlace de un producto de la tienda, el agente debe recibir ese producto ya identificado.
- **R6** — Los enlaces de la tienda deben enviarse tal cual, sin el acortador de Maya.
- **R7** — El catálogo debe renovarse solo cada 6 horas; si una lectura falla a medias, debe conservarse la copia anterior.
- **R8** (rendimiento) — Como máximo dos consultas simultáneas a una misma tienda.
- **R9** (seguridad) — La copia solo sale de la API pública y el servidor no debe consultar direcciones internas.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | Dado el catálogo con «OFF! Extra Duración Repelente de insectos», cuando se busca sin «!», `repelentes`, `OFF repelente` o `repelente con deet`, entonces aparece primero | unitaria |
| C2 | R2 | Cuando hay coincidencias, entonces se hace una consulta con los ids y manda el precio en vivo | unitaria |
| C3 | R3 | Dada una tienda caída con copia, entonces devuelve el producto con `precio_confirmado: false` | unitaria |
| C4 | R4 | Cuando se busca `Biltricide 600 mg tabletas` o `Pitaceal`, entonces no hay resultados | unitaria |
| C5 | R5 | Dado un mensaje con el enlace de un producto, entonces el producto va en el prompt y sirve para la foto y el pago | unitaria |
| C6 | R6 | Cuando responde con un enlace de la tienda, entonces sale el de la tienda | unitaria |
| C7 | R7 | Dada una lectura que falla en la página 2, entonces la copia anterior sigue y queda el error | integración (Mongo en memoria) |
| C8 | R8 | Cuando llegan 5 consultas a la vez, entonces nunca hay más de 2 en curso | unitaria |
| C9 | R9 | Dada una tienda que resuelve a una IP privada, entonces no se consulta | unitaria |
| C10 | R1 | Sin copia todavía, cuando la frase exacta no da nada, entonces se intenta con la palabra más distintiva | unitaria |

## Supuestos y decisiones por defecto

- Errores de una letra en palabras de 6 o más se toleran solo si la palabra no existe en el catálogo; el resultado se marca «aproximada» para que el agente confirme.
- Las palabras que no están en ningún producto cuentan como una sola: así `repelente para mosquitos niños` da repelentes. A cambio, una marca ausente junto a un tipo poco frecuente (`Cicaplast Baume Roche Posay crema`) puede devolver otras cremas, marcadas «parcial» para que el agente las ofrezca solo como opción.
- (2026-12-24) También se busca en marca, categoría y comienzo de la ficha, con menos peso que el nombre; si nada coincide en el nombre el resultado va como «relacionada».
- (2026-12-24) Las unidades de la caja (`x50und`) no cuentan como dosis: `levotiroxina 50` no da por exacta la de 100 mcg.
- (2026-12-24) «Requiere receta» sale también del nombre y la ficha, no solo de la categoría.
- Se pierde el conteo de clics de esos enlaces (aceptado por el usuario); el UTM del link de pago se mantiene.

## Preguntas abiertas

- Ninguna que bloquee. A qué número derivar lo decide cada empresa.
