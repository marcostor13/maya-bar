# Páginas legales para la app de Meta de una empresa (HU105)

Para las empresas que conectan WhatsApp con **su propia app de Meta** (cuenta añadida a mano, no con el botón "Conectar con Facebook").

## 1. Generar las URL en Maya CRM

1. Entra como administrador de la empresa → **Configuración** → **Páginas legales**.
2. Pulsa **Completar ficha**: razón social, RUC, dirección, correo de privacidad, sitio web y cuántos meses conservas los datos.
3. Lee la **vista previa** de los tres textos, al pie de la ficha (pestañas Privacidad, Términos y Eliminación de datos). Se actualiza con lo que escribes.
4. Marca **Publicar mis páginas legales** y **Revisé el texto y lo adopto como mío**. Guarda.
5. Aparecen tres URL con el formato `https://mayacrm.site/l/<slug-de-la-empresa>/...`:
   - Política de privacidad: `.../privacidad`
   - Términos del servicio: `.../terminos`
   - Eliminación de datos: `.../eliminacion-datos`

Las mismas URL se ven en **Configuración → WhatsApp**, en cada cuenta añadida a mano.

## 2. Ponerlas en la app de Meta (lo hace la empresa)

1. Abre [developers.facebook.com](https://developers.facebook.com) → **Mis apps** → tu app.
2. **Configuración de la app → Básica**.
3. Pega cada URL:
   - **URL de la política de privacidad**
   - **URL de las condiciones del servicio**
   - **Eliminación de datos de usuario**: elige "URL de instrucciones para la eliminación de datos" y pega la URL de eliminación de datos.
4. Guarda los cambios y pasa la app a modo **Live** (en vivo).

Maya CRM no entra a la consola de Meta: estos pasos los hace la empresa.

## 3. Solicitudes de eliminación de datos

- Un contacto llena el formulario de la página de eliminación de datos y recibe un código de seguimiento.
- La empresa recibe un aviso push (si lo tiene activado) y un correo en el correo de privacidad.
- En **Configuración → Páginas legales → Solicitudes**, el administrador pulsa:
  - **Borrar datos**: se borran de esa empresa el contacto, sus notas, sus oportunidades, sus conversaciones y sus mensajes. No se puede deshacer.
  - **Rechazar**: con un motivo (por ejemplo, si no es contacto de la empresa).
- El contacto ve el estado con su código en `.../eliminacion-datos/estado/<código>`.

## Aviso

Los textos son una plantilla, no asesoría legal. La empresa los adopta bajo su responsabilidad al marcar la casilla de aceptación.
