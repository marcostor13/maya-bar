# HU153 — Precios nuevos · Especificación

Historia: `hu.md` · Fecha: 2027-01-01 · Estado: aprobada (petición del usuario)

## Alcance

- Incluye: catálogo, cobro, cambio de plan, panel de superadmin, portada, precios, checkout, comparativas, guías y páginas
  por rubro, instrucciones del agente de ventas y textos de anuncios del repositorio.
- **Fuera de alcance:** recordatorios automáticos de citas; cambiar el precio a clientes actuales; complementos y cupones;
  pegar las instrucciones en el agente de producción y editar los anuncios activos (lo hace el usuario).

## Requisitos (EARS)

- **R1** — El sistema debe vender en línea Recepción IA (S/ 449, US$ 139) y Clínica (S/ 799, US$ 249), y la implementación
  a S/ 990 y S/ 1.990 (US$ 299 y 599).
- **R2** — Si alguien sin ese plan pide pagar Inicia, Crece o Escala, entonces el sistema debe rechazarlo.
- **R3** — Mientras un cliente tenga un plan retirado, el sistema debe conservarle precio, límites y funciones, también al
  renovar o comprar un complemento.
- **R4** — Cuando un cliente cambia de plan, el sistema debe ofrecer solo subidas a planes en venta que no le quitan funciones.
- **R5** — La web no debe afirmar nada falso con los precios nuevos: ni «el más barato» ni funciones de otro plan.
- **R6** — Los precios anteriores deben quedar documentados en `docs/precios-anteriores.md`.

## Criterios de aceptación

| # | Req. | Dado / Cuando / Entonces | Cómo se verifica |
|---|---|---|---|
| C1 | R1 | El catálogo público trae Recepción IA, Clínica y Empresa con sus precios | unitaria |
| C2 | R1 | El checkout cobra el plan y la implementación nuevos, con IGV | e2e de API |
| C3 | R2 | Visitante, o empresa con otro plan, cotiza un plan retirado → 400 | e2e de API |
| C4 | R3 | Un cliente de Crece cotiza el año de Crece → S/ 2.490 | e2e de API |
| C5 | R3 | Un cliente de un plan retirado compra un complemento → su base no cambia | e2e de API (HU53) |
| C6 | R4 | Ninguna subida quita funciones ni lleva a un plan retirado | unitaria + e2e de API |
| C7 | R1 | Portada, precios y checkout muestran los dos planes sin desborde a 390 y 1440 px | unitaria + captura |
| C8 | R5 | Comparativas y guías usan cifras del catálogo y no llaman a Maya la más barata | unitaria + lectura |
| C9 | R5 | Ningún texto público ofrece campañas de WhatsApp en Recepción IA | lectura |
| C10 | R6 | Existe el `.md` con precios, límites e implementación anteriores | lectura |

## Supuestos y decisiones por defecto

- Ids nuevos (`recepcion`, `clinica`) en vez de cambiar las cifras de los viejos: el precio pactado de un cliente se calcula
  del catálogo al añadir un complemento, y cambiarlas se lo subiría.
- Crece no puede pasar a Recepción IA porque perdería las campañas de WhatsApp; puede subir a Clínica.
- El reporte mensual de citas y la revisión mensual del agente los hace una persona: no hay automatización.
- Un plan retirado puesto por el superadmin, aunque no tenga suscripción, también cuenta como propio.
- Pasar de Crece a Recepción IA por el checkout cuenta como bajada: espera al fin del periodo pagado.
