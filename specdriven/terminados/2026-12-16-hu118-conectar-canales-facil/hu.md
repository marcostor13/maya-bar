# HU118 — Conectar Instagram y Messenger en un minuto

## Historia

**Como** dueño de una empresa nueva en Maya,
**quiero** conectar mi Instagram y mi Página de Facebook en pocos clics, elegir qué conecto y saber al momento si quedó funcionando,
**para** empezar a atender sin ayuda técnica.

## Contexto (análisis de UX del estado actual)

`frontend/src/app/pages/settings/instagram-settings.ts` y `messenger-settings.ts`:

1. A todas las empresas se les muestra la caja "Webhook de la app" (URL de devolución y verify token de la app de Maya). Eso es configuración del superadmin: confunde al cliente y expone un dato interno.
2. "Añadir manualmente (avanzado)" pide pegar tokens: inseguro y confuso para un cliente.
3. Messenger conecta **todas** las Páginas que devuelve Facebook. IGNIA ya tiene 14 conectadas, entre ellas "Cheleros Artesanales" y "Viatika". No hay forma de elegir.
4. El estado no se ve solo: hay que pulsar "Verificar estado". Dos botones usan el mismo icono `RefreshCw` ("Renovar token" y "Verificar estado"). Los botones de solo icono usan `title` sin `aria-label`.
5. Los errores de Meta llegan en crudo o genéricos. No se explica el caso típico: "tu Instagram es personal: pásalo a Profesional" o "no eres admin de la Página".
6. Tras conectar no hay un siguiente paso: ni asignar un agente de IA ni probar que llega un mensaje.
7. Colores fijos (`#FCE7F3`, `#DB2777`, `#16A34A`, `#E0EAFF`, `#0866FF`) en lugar de las variables de `styles.scss`.
8. Una misma Página o cuenta de Instagram puede quedar activa en dos empresas y los mensajes van a una cualquiera.

## Propuesta

1. **Tarjeta "Canales"** en Configuración: WhatsApp, Instagram y Messenger, cada uno con:
   - estado automático (insignia Funcionando / Por vencer / Reconectar / Sin conectar);
   - último mensaje recibido;
   - botón principal según el estado: Conectar / Reconectar / Gestionar.
2. **Selector de Páginas** después del OAuth de Facebook:
   - pantalla intermedia con las Páginas concedidas (nombre, foto, si ya están en otra empresa), casillas y "Conectar seleccionadas";
   - el token de usuario se guarda unos minutos, cifrado, solo para este paso;
   - "Añadir otra Página" reutiliza el selector.
3. **Asistente posterior a la conexión** (modal de 3 pasos):
   1. "Conectado" con el nombre y la foto de la cuenta;
   2. asignar un agente de IA o dejarlo para el equipo;
   3. "Escríbele a tu cuenta desde otro perfil": Maya detecta el mensaje en vivo y marca el paso como hecho, con un enlace a la Bandeja.
4. **Errores en lenguaje claro:** mapear los códigos y casos de Meta (cuenta personal, permisos no marcados en el diálogo, sin rol en la Página, app en desarrollo) a mensajes con la acción y un enlace de ayuda.
5. **Unicidad:** una Página o cuenta de Instagram solo puede estar activa en una empresa.
   - Si se conecta desde otra, se pide confirmar "Mover a esta empresa", se desactiva en la anterior y se avisa a sus admin.
6. Caja de webhook y alta manual solo para SUPERADMIN (o en `/admin`).
7. Accesibilidad: `aria-label` en los botones de icono, iconos distintos por acción, estados con texto (no solo color), foco y Esc en los modales. Variables de `styles.scss`.
8. En móvil (Capacitor), el OAuth abre en el navegador del sistema y vuelve a la app.

## Criterios de aceptación (borrador)

- C1: un TENANT_ADMIN no ve la caja de webhook ni el alta manual; un SUPERADMIN sí.
- C2: después de Facebook Login se muestran las Páginas y solo se conectan las marcadas.
- C3: el estado de cada cuenta se ve sin pulsar nada, con texto e icono.
- C4: conectar una Página activa en otra empresa pide confirmación y la mueve; la anterior queda desactivada y avisada.
- C5: el asistente detecta el primer mensaje entrante (prueba con un webhook simulado) y marca el paso.
- C6: los errores conocidos de Meta muestran el texto en español con la acción (pruebas por caso).
- C7: pruebas de frontend del selector, del asistente y de los estados; sin colores fijos.
- C8 **[usuario]**: conectar una cuenta real de Instagram y una Página real desde una empresa nueva en menos de 2 minutos.
