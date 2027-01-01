# HU152 — Cierre

- **Fecha:** 2027-01-01 · **Estado:** terminada con pendientes
- **Qué cambió:** logo, iconos, colores y tipografía en web, panel y correos; portada nueva enfocada en clínicas con cuatro
  actos animados por CSS; acabado de precios, contenido y legales; JavaScript diferido en páginas prerenderizadas.
- **Verificación independiente:** una vuelta. 5 CUMPLE, 3 PARCIAL, 1 NO VERIFICADO. Hallazgos corregidos después y
  comprobados por quien implementó, sin segunda vuelta.

| Comprobación | Resultado |
|---|---|
| Lighthouse móvil, producción → nueva (mediana de 3, alternadas; la nueva en local) | 80 → 96; LCP 4,2 → 1,7 s; TBT 160 → 230 ms; accesibilidad 96 → 100; SEO 92 → 100 |
| Desplazamiento horizontal a 360, 390, 768 y 1440 px en portada, precios y clínicas | Ninguno |
| Sin JavaScript y con movimiento reducido | La portada se lee completa |
| e2e de navegador | Pasan accesibilidad, acceso, CRM, bandeja, usuarios, facturación y legales; llamadas e integraciones, en CI |
| Unitarias del frontend | En la corrida completa local, 4 de 1.358 fallaron por la carga de la máquina; aisladas pasan |

## Desviaciones y pendientes

- El TBT no mejora (R7).
- Las láminas automáticas para redes usan los colores nuevos, pero siguen con Poppins e Inter.
- `CLAUDE.md` y `GEMINI.md` citan la tipografía y los colores anteriores: lo decide el usuario.
- El rojo anterior queda a propósito en las landings de eventos de los clientes.
- Repetir Lighthouse en producción tras el despliegue.
