# HU136 — Legales INDECOPI, precios y menos texto · Especificación

Historia: `hu.md` · Fecha: 2026-12-23 · Estado: aprobada

## Objetivo

Que mayacrm.site muestre la información legal que se le observó, con un Libro de
Reclamaciones propio conforme al D.S. 011-2011-PCM (y modificatorias) y la Ley
31435, y que la web venda mejor: una página de precios y mucho menos texto.

## Usuarios

- Consumidor: leer condiciones, registrar un reclamo o queja y recibir su copia.
- Visitante: entender precio, primer pago y diferencias entre planes en segundos.
- Superadmin: ver las hojas y responder dentro del plazo.

## Alcance

- Incluye: páginas públicas de la plataforma, módulo `complaints`, panel superadmin.
- **Fuera de alcance:** libro de reclamaciones de cada empresa cliente, cambios de
  precios o del cobro, comentarios de redes, commit y despliegue.

## Requisitos (EARS)

- **R1** — En toda página pública de Maya, el sistema debe mostrar en el pie enlaces a
  Términos y Condiciones, Cambios y devoluciones, Privacidad y el aviso del Libro de
  Reclamaciones (Anexo III).
  El checkout enlaza los mismos documentos y el libro sin el pie completo; el acceso,
  la demo y el CRM son pantallas de aplicación y quedan fuera.
- **R2** — El sistema debe enlazar en el pie las redes oficiales a su perfil.
- **R3** — Cuando el consumidor envía la hoja, el sistema debe registrarla con los campos
  del Anexo I, correlativo sin huecos, fecha y hora, permitir imprimirla y enviarla
  automáticamente a su correo.
- **R4** — Si faltan los datos mínimos o son inválidos, el sistema debe rechazarla y decir qué falta.
- **R5** — Si el correo falla, el sistema debe conservar la hoja, decirlo y permitir reenviarla.
- **R6** — Cuando el superadmin responde, el sistema debe enviar la respuesta al correo del
  consumidor y solo entonces marcarla respondida, con fecha y autor.
- **R7** — Solo el superadmin puede ver o responder hojas.
- **R8** — El sistema debe tener `/precios` con planes, total con IGV en soles, primer pago
  calculado, comparativa, implementación, complementos y preguntas, desde el catálogo.
- **R9** — La landing y las páginas de contenido deben reducir su texto visible sin perder el
  contenido indexable de las páginas de contenido.
- **R10** — Las páginas nuevas deben prerenderizarse y estar en el sitemap y `llms.txt`.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R3 | Una hoja válida → código `000000001-AAAA`, datos del proveedor, copia por correo escapada y aviso interno | e2e API |
| C2 | R4 | Sin DNI válido, domicilio, correo, detalle, pedido (reclamo), conformidad o representante del menor → 400 | e2e API |
| C3 | R3 | Hojas simultáneas → sin números repetidos ni huecos | e2e API |
| C4 | R5 | Correo caído → hoja registrada, `copySent: false` y reenvío | e2e API + unitaria web |
| C5 | R6 | Responder con correo caído → 502 y sigue abierta; con correo → respondida | e2e API |
| C6 | R7 | Sin sesión 401; empresa 403 | e2e API |
| C7 | R1, R2 | Pie de landing, precios, legales, libro y contenido con los enlaces, el aviso y las 5 redes | unitaria + navegador |
| C8 | R3 | `/libro-de-reclamaciones`: formulario propio, confirmación con código e impresión de la hoja | unitaria + navegador |
| C9 | R1 | `/terminos` se titula «Términos y Condiciones»; `/cambios-y-devoluciones` explica cambios, devoluciones y reclamos | unitaria |
| C10 | R8 | `/precios`: precios del catálogo, total con IGV en soles, primer pago igual al del checkout | unitaria |
| C11 | R9 | Las palabras visibles de la landing bajan al menos 50 % | medición |
| C12 | R10 | Rutas, prerender, sitemap y `llms.txt` | unitaria + build |
| C13 | R6 | `/admin/reclamaciones` lista por vencimiento y responde | unitaria |
| C14 | R3 | RUC y razón social reales configurados en producción **[usuario]** | manual |
| C15 | R1 | Compromisos de la política de devoluciones aprobados **[usuario]** | manual |

## Supuestos y decisiones por defecto

- El plazo interno de 15 días hábiles no descuenta feriados: vence antes que el legal.
- El RUC y la razón social no están en el repositorio: se leen de `COMPANY_RUC` y
  `COMPANY_LEGAL_NAME`; no se inventan.
- La política de devoluciones solo promete lo que el sistema ya permite.

## Preguntas abiertas

- Ninguna que bloquee; C14 y C15 dependen del usuario.
