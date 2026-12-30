# Video C — Conversiones de WhatsApp

Permiso: `whatsapp_business_manage_events`. Duración: 2–3 min.
Subtítulos: `captions/conversiones.srt` (ajusta los tiempos a tu grabación).
Textos para pegar: [notas-revisor.md](notas-revisor.md).

## Antes de grabar

1. **Política de privacidad**: tiene que estar publicada la versión que explica las
   conversiones y el público de compradores (28 de diciembre de 2026).
2. **Configuración de conexión**: para que la ventana de Meta muestre el permiso,
   la configuración `1075415515523668` tiene que incluirlo. Es la que usan los
   clientes: añádelo solo mientras grabas, con la cuenta que administra la app, y
   quítalo al terminar. No está comprobado qué ve un cliente sin rol en la app
   mientras el permiso siga en acceso estándar.
3. Usa un número de prueba que puedas reconectar y la cuenta de Meta que
   administra la app (tiene rol, así que puede conceder el permiso).
4. Ten un anuncio de Click-to-WhatsApp activo hacia ese número. Sin un chat que
   venga de un anuncio no hay `ctwa_clid` y Maya no envía eventos.
5. Graba solo la pestaña del navegador, no el escritorio. Oculta contraseñas.

## Escenas

| # | Qué se ve |
|---|---|
| 1 | Login en Maya con la cuenta de prueba. |
| 2 | Configuración > WhatsApp. |
| 3 | **«Conectar con WhatsApp»**: ventana de Meta completa, sin cortes, con la pantalla de permisos donde aparece el de eventos. Aceptar. |
| 4 | De vuelta en Maya: número conectado. |
| 5 | Activar **«Enviar conversiones a Meta Ads»**. Aparece el ID del dataset. |
| 6 | Desde un teléfono, tocar el anuncio y escribir al número. El chat llega a Conversaciones. |
| 7 | En ese chat, **Clasificar > Marcar como venta**, escribir el monto y guardar. |
| 8 | Configuración > WhatsApp: sube el contador «Enviados» y no hay error. |
| 9 | Administrador de eventos de Meta: abrir el **mismo dataset** y mostrar el evento de compra. Tarda unos 20 minutos: corta aquí y une las dos tomas. |

```bash
./burn-captions.sh grabacion-conversiones.mov captions/conversiones.srt video-C-conversiones.mp4
```
