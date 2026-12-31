# Libro de Reclamaciones y páginas legales

Qué hay publicado, qué falta de tu lado y cómo atender una hoja (HU136).

## Qué hay

| Página | Ruta |
|---|---|
| Términos y Condiciones | `/terminos` |
| Política de cambios y devoluciones | `/cambios-y-devoluciones` |
| Libro de Reclamaciones | `/libro-de-reclamaciones` |
| Política de privacidad | `/privacidad` |

Los enlaces, el aviso del libro y las redes están en el pie de todas las páginas
públicas de Maya CRM.

El libro es propio: guarda cada hoja en la base de datos de Maya con número
correlativo, fecha y hora, la envía al correo del consumidor y permite imprimirla.

## Antes de publicar

1. **RUC y razón social.** Define `COMPANY_RUC` y `COMPANY_LEGAL_NAME` en Coolify (backend) y también en las variables del repositorio de GitHub (frontend, ver `docs/deploy.md`)
   en el **backend** (variables de entorno) y en el **frontend** (build args).
   Tienen que ser los de tu ficha RUC. Sin ellos la hoja sale incompleta y no
   cumple con el Anexo I del reglamento.
2. **Domicilio.** Si el de tu ficha RUC no es el que muestra el pie de la web, define
   `COMPANY_ADDRESS` en el backend y corrige `frontend/src/app/shared/company.ts`.
3. **Avisos internos.** `COMPLAINTS_EMAIL` en el backend: a quién le llega cada hoja.
   Si lo dejas vacío, usa `SALES_NOTIFY_EMAIL`.
4. **Política de devoluciones.** Léela y confirma que puedes cumplirla. Dos
   compromisos son decisión tuya: devolver completa la implementación que no se haya
   iniciado y responder los pedidos en 15 días hábiles.
5. **Revisión legal.** Pide a un abogado que valide los textos.

## Cómo atender una hoja

1. Llega un correo de aviso. La hoja está en **Plataforma > Reclamaciones**, con la
   que vence antes arriba.
2. Ábrela, escribe la respuesta y envíala. Sale al correo del consumidor.
3. Solo si el correo se envió, la hoja queda como respondida. Si falla, sigue abierta
   con el texto que escribiste.

- **Plazo:** 15 días hábiles, sin prórroga. El panel no descuenta feriados, así que
  su fecha es igual o anterior a la legal.
- **Conservación:** al menos 2 años. No borres la colección `complaint_sheets`.
- **Copia no enviada:** la hoja muestra el botón «Reenviar copia».

## Cómo hacer una devolución

- **Total:** en **Plataforma > Suscripciones**, reembolsa el pago. Devuelve el dinero por
  Mercado Pago y dispara la nota de crédito.
- **Parcial** (cobro de más, o la implementación dentro de un pago trimestral o anual):
  el panel no la hace. Devuélvela desde tu cuenta de Mercado Pago y emite la nota de
  crédito a mano en Nubefact.

## Si atiendes público en un local

El reglamento pide además un libro físico de respaldo en el local y el aviso a la
vista. La web no lo reemplaza.

## Fuentes

- [Reglamento del Libro de Reclamaciones, D.S. 011-2011-PCM](https://www.sat.gob.pe/Transparenciav3/Portals/0/Docs/NormasOtrasEntidades/DS_011-2011-PCM_v2.pdf)
- [INDECOPI: los comercios electrónicos también están obligados](https://www.gob.pe/institucion/indecopi/noticias/1286430-comercios-electronicos-tambien-estan-obligados-a-contar-con-libro-de-reclamaciones-activo-y-visible)
