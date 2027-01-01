# UI KIT - MAYA CRM

Este documento define la nueva estética de la plataforma, orientada a una experiencia B2C/B2B2C ultra-moderna, limpia, elegante y altamente responsiva. Tomando inspiración de aplicaciones líderes de food-delivery y hospitalidad premium.

## 1. Filosofía Visual
- **Amigable y Apetitoso:** Uso de formas orgánicas, redondeadas y espacios amplios que invitan a la interacción.
- **Elegancia Moderna:** No más interfaces rígidas de "software corporativo". El B2B debe verse tan bien como el B2C.
- **Jerarquía Clara:** Uso dramático de tipografía gruesa para encabezados y fondos blancos puros sobre tintes muy sutiles para resaltar contenido.

## 2. Paleta de Colores
- **Marca del panel:** `--color-brand` `#0B6E78` (azul maya oscurecido, admite texto blanco). Botones principales y acentos.
- **Campos de color de la web pública (HU152):** `--color-maya` `#35C5CF`, `--color-achiote` `#FF6A45`, `--color-maiz` `#FFD23F` y `--color-ink` `#06262D`. Sobre maya, achiote y maíz el texto va **siempre en tinta**; el blanco solo sobre tinta.
- **CTA de la web pública:** `.btn-accent` (achiote con texto en tinta).
- **Brand Light (Fondo suave):** `#E2F6F7`. Para fondos de cabecera, secciones destacadas y estados hover sutiles.
- **Surface / Cards:** `#FFFFFF` (Blanco puro).
- **Background App:** `--color-bg-app`.
- **Texto Principal:** `#06262D` (tinta).
- **Texto Secundario:** `#6B7280` (Gris medio).
- **Bordes:** `#E5E7EB` (Gris muy claro, casi invisible).

## 3. Tipografía
- **Títulos y logo:** `Gabarito` (`--font-heading`, 700–900).
- **Textos y UI:** `Figtree` (`--font-base`, 400–600).
- Las dos se sirven desde `public/fonts` (licencia OFL). No se cargan fuentes de terceros.

## 4. Bordes y Formas (Border Radius)
La plataforma abandona los bordes duros. Todo es suave y táctil:
- **Botones y Badges:** `9999px` (Pill shape / Totalmente redondeados).
- **Tarjetas (Cards) e Imágenes:** `20px` a `24px`. Curvas pronunciadas que dan un aspecto premium de app móvil.
- **Inputs / Search:** `9999px` para barras de búsqueda, `16px` para formularios regulares.

## 5. Sombras y Profundidad (Shadows)
- **Soft Floating:** Sombras amplias, difusas y con baja opacidad. Nada de sombras cortas y duras.
- Ejemplo: `box-shadow: 0 10px 40px -10px rgba(11, 110, 120, 0.15)` para tarjetas destacadas, y `0 10px 25px -5px rgba(0,0,0, 0.05)` para tarjetas normales.

## 6. Responsive y Layout
- **Mobile-First Real:** Elementos flotantes en la parte inferior (Bottom Navs, FABs), tarjetas de ancho completo con padding interno, scrolling horizontal ocultando scrollbars para categorías.
- **Desktop:** Las tarjetas se agrupan en grid, pero conservan su padding masivo (24px - 32px) y bordes redondeados.

## 7. Animaciones
- **Web pública:** CSS ligado al scroll (`animation-timeline`), sin librerías, dentro de `@supports` y de `prefers-reduced-motion: no-preference`. El estado base siempre es visible. Los fotogramas clave que abren una regla van en `styles.scss` con prefijo `maya-`: Angular no renombra bien los del componente.
- **Sutiles y Fluidas:** Curvas `cubic-bezier(0.4, 0, 0.2, 1)`.
- **Interacciones:** Al hacer hover, las tarjetas se elevan muy sutilmente (`transform: translateY(-4px)`) y la sombra se expande. Botones se escalan ligeramente (`transform: scale(1.02)`).

## 8. App Shell móvil (PWA)

La plataforma se instala en el teléfono y se comporta como una app nativa. El
`ShellComponent` (`frontend/src/app/layout/shell/shell.ts`) monta tres piezas:

- **Cabecera fija** (`.mobile-topbar`): alto `--app-header-h` (56px) más
  `env(safe-area-inset-top)` para el notch. Muestra el logo arriba del todo y,
  en cuanto el contenido se desplaza 24px, lo cruza con el título de la pantalla
  — así no se repite el `<h1>` que ya pinta cada página. A la derecha van la
  campana de notificaciones (`<app-push-center>`) y el avatar, que abre "Más".
- **Barra inferior** (`.tabbar`): cuatro destinos según el rol
  (`TAB_PRIORITY`) más el botón **Más**. Alto `--app-tabbar-h` (62px) más
  `env(safe-area-inset-bottom)`. Lleva insignia de no leídos en Conversaciones,
  alimentada por `ConversationsRealtimeService`.
- **Hoja "Más"** (bottom sheet): el menú completo agrupado, el perfil y salir.

Reglas que se aplican solas y no hay que repetir en cada página:

- `.shell` usa `100dvh` (no `100vh`): con `vh` la barra inferior queda fuera de
  pantalla cuando el navegador móvil contrae su propia barra.
- El contenido reserva el alto de cabecera y barra inferior con `padding`, y
  lleva `overscroll-behavior-y: contain` para que el scroll no dispare el
  "tirar para recargar" del navegador.
- **Modo inmersivo**: `AppChromeService.immersive` esconde cabecera y barra
  inferior. Lo activa la bandeja de entrada al abrir un chat, para que el hilo
  ocupe la pantalla entera como cualquier app de mensajería.

### Áreas seguras

`--safe-top` / `--safe-bottom` (en `styles.scss`) envuelven
`env(safe-area-inset-*)`. Fuera de un dispositivo con muescas valen `0`, así
que se pueden sumar siempre. Toda pantalla a pantalla completa fuera del shell
(login, registro, onboarding, cambio de contraseña) las suma a su `padding`.

### Tablas → tarjetas

En móvil una tabla no se arrastra de lado: se convierte en tarjetas. Añade
`.table-cards` al contenedor y `data-label="Columna"` a cada `<td>`; el `<td>`
sin `data-label` ocupa la fila entera sin etiqueta (título de la tarjeta o fila
de botones). La regla vive en `styles.scss` y usa `!important` a propósito:
Angular encapsula los estilos de componente añadiendo un atributo a cada
selector, así que una `.mi-celda` de una página gana en especificidad a
cualquier selector razonable de la hoja global.

### Modales: `.modal-card` y alturas en `dvh`

- La tarjeta de un modal lleva `.modal-card` (global, `styles.scss`): `max-height` en `dvh` menos las áreas seguras, scroll interno y `overscroll-behavior: contain`. Un `.modal-actions` hijo directo queda pegado abajo (sticky), así "Guardar" se ve aunque el formulario sea largo o el teclado esté abierto.
- Cada componente sigue definiendo ancho (`calc(100% - 48px)`), `max-width`, padding y radio.
- **Nunca `vh` solo**: escribe el valor en `vh` y, justo detrás, el mismo en `dvh` (`max-height: 90vh; max-height: 90dvh;`). En el móvil `100vh` incluye la barra del navegador y corta el pie del modal.

### Hojas inferiores (bottom sheets)

Patrón de la campana de notificaciones y del menú "Más": `.overlay` a pantalla
completa con `align-items: flex-end`, tarjeta al 100% de ancho con radio solo
arriba, `padding-bottom` que suma `env(safe-area-inset-bottom)` y entrada con
`--transition-spring`. Recuerda el "grip" (`.sheet-grip`) para que se lea como
una hoja arrastrable.

## 9. Desbordamiento horizontal en móvil

Un panel que se estira más que la pantalla es el fallo de maquetación más
frecuente aquí, y casi nunca lo causa el elemento ancho: lo causa su
contenedor, que **no puede encoger**.

Un item de grid o de flex usa `min-width: auto`, que le impide bajar del ancho
mínimo de su contenido. Basta un `<select>` con una opción larga, un nombre de
cuenta o una URL sin espacios para estirar toda la columna. En la bandeja el
panel de chats llegó a medir 691px dentro de una pantalla de 360.

```scss
.inbox { display: grid; grid-template-columns: 360px 1fr; }
.chat-list, .thread { min-width: 0; }   // sin esto, no encogen
```

Reglas que evitan la recaída:

- `min-width: 0` en **todo** item de grid/flex que contenga texto variable.
- `overflow-wrap: anywhere` en el texto que venga del cliente (URLs, tokens).
  `word-break: break-word` no es fiable entre navegadores.
- `max-width: 100%` y `min-width: 0` en `<select>`: reclama el ancho de su
  opción más larga.
- Tiras de filtros: `overflow-x: auto` en el contenedor y `flex: 0 0 auto` en
  los chips, con márgenes negativos para que sangren hasta el borde.

Cómo comprobarlo sin abrir el navegador a mano: recorrer el DOM comparando
`getBoundingClientRect().right` contra `document.documentElement.clientWidth`
a 320, 360 y 390px, **con datos hostiles** (nombres largos, URLs, archivos con
nombre kilométrico). Con datos de ejemplo cortos el fallo no aparece.

### Puntos de corte

Solo tres: **968 px** (el shell pasa a móvil: cabecera y barra inferior), **768 px** (teléfono/tablet: tablas a tarjetas, una columna) y **480 px** (teléfono pequeño). Entre 769 y 968 px `styles.scss` ya reduce el padding de `.page` a 24 px; no añadas cortes sueltos nuevos (1100, 900, 720…).

### Tamaño de letra en el teléfono

Los tamaños pensados para una columna de escritorio se quedan cortos en la
mano: en la bandeja el texto del mensaje estaba a 14px y la vista previa a
12,5px. En móvil suben a 16px y 14,5px dentro del `@media`, sin tocar el
escritorio. Como referencia, iOS usa ~17px de cuerpo y Material 14–16sp.

## 10. Formularios a pantalla completa (`app-form-page`)

Crear/editar registros con más de 5 campos, asistentes y fichas de detalle se
abren a pantalla completa, no en paneles laterales. Los modales centrados
quedan para formularios simples (≤ 5 campos) y confirmaciones.

```html
@if (formOpen()) {
  <app-form-page
    [title]="editing ? 'Editar contacto' : 'Nuevo contacto'"
    subtitle="Datos de contacto y etiquetas"
    backLabel="Contactos"
    [urlKey]="editingId || 'nuevo'"
    [dirty]="isDirty()"
    (closed)="closeForm()">
    <ng-container formActions>
      <button type="submit" form="contact-form" class="btn btn-primary">Guardar</button>
    </ng-container>
    <form id="contact-form" (ngSubmit)="save()">…campos…</form>
  </app-form-page>
}
```

- Barra superior fija: flecha de volver (con el nombre de la pantalla de
  origen), título, subtítulo y acciones. Cuerpo con `padding: 32px 40px`
  (16 px en móvil, con zonas seguras).
- `urlKey` añade `?form=<clave>` a la URL: el botón atrás del navegador o del
  móvil cierra el formulario y deja el listado como estaba.
- `dirty`: compara con `snapshotOf(form)` tomado al abrir (o al terminar de
  cargar); si hay cambios, volver/ESC piden confirmación con `ConfirmService`.
- ESC cierra, salvo que haya un modal o confirmación abierto encima.
- Un botón de envío en la cabecera se enlaza al `<form>` con `form="<id>"`.
- Usa el ancho: grids de 2 columnas en escritorio, 1 columna en ≤ 768 px.


## 11. Accesibilidad

- **Texto pequeño de color:** usa `--color-success-text`, `--color-warning-text`, `--color-error-text`, `--color-info-text`, `--color-ai-text`, `--color-brand-text` y `--color-text-subtle`. Los tonos sin `-text` son para iconos, rellenos y bordes: como texto sobre fondos suaves no llegan a AA.
- **Diálogos:** `role="dialog"`, un nombre (`aria-labelledby` o `aria-label`) y la directiva `appDialogFocus` (`src/app/shared/dialog-focus.ts`) con `(dialogEscape)` en el mismo elemento. Retiene el foco, cierra con Escape y devuelve el foco. No añadas otro manejador de Escape.
- **Foco visible:** es global. No lo quites con `outline: none`.
- **Solo para lectores de pantalla:** clase `.sr-only`.
- **Patrón lista + hilo + detalles:** `pages/inbox/conversation-panel.ts`. Columna si cabe, encima si no, pantalla completa en móvil.

## 12. Piezas compartidas

Úsalas antes de escribir la tuya. Están en `src/app/shared/ui.ts` y `src/app/shared/filter-bar.ts`.

**Cabecera de página** — un `<h1>`, una línea de ayuda (oculta en móvil) y acciones. Máximo una acción primaria; lo ocasional va en un menú «Más».

```html
<app-page-header title="Clientes" subtitle="Todas tus personas en un sitio.">
  <button actions class="btn btn-primary">Nuevo contacto</button>
</app-page-header>
```

**Búsqueda y filtros** — la búsqueda siempre a la vista; el resto, en el panel «Filtros», con una píldora por cada filtro aplicado.

```html
<app-filter-bar [(query)]="query" placeholder="Buscar cliente" [chips]="chips()" [total]="rows().length"
  (removed)="removeFilter($event)" (cleared)="clearFilters()">
  <app-field filters label="Origen"><select class="select">…</select></app-field>
</app-filter-bar>
```

**Estado vacío** — qué falta y qué hacer.

```html
<app-empty-state [icon]="Users" title="Aún no hay clientes" text="Crea el primero o importa un archivo.">
  <button class="btn btn-primary">Nuevo contacto</button>
</app-empty-state>
```

**Campo** — une etiqueta, ayuda y error al control que lleva dentro (`aria-describedby`, `aria-invalid`).

```html
<app-field label="Correo" hint="Para enviarle campañas" [error]="emailError()" [required]="true">
  <input class="input" type="email" />
</app-field>
```

**Menú** — las páginas se declaran en `layout/shell/nav-model.ts`; de ahí salen el lateral, la barra del móvil y el buscador (Ctrl + K). Añade en `words` los sinónimos con los que alguien la buscaría.

Una página con filtros que tienen ruta propia (Plantillas) es **una** entrada con `also: [...]`, no varias.

**Ficha al lado de la lista** — `<app-form-page [side]="true">`: a partir de 1200 px se abre junto a la lista, que sigue usable; por debajo, a pantalla completa. Solo para consultar un registro; crear y editar siguen a pantalla completa (§10).

**Menú «Más»** — acciones ocasionales. Flechas para recorrerlo, Escape para cerrarlo.

```html
<app-action-menu name="Más acciones" label="Más">
  <button role="menuitem" (click)="export()">Exportar</button>
</app-action-menu>
```

**Sección de Configuración** — se declara en `pages/settings/settings-sections.ts`; de ahí salen la ruta, la lista y el buscador global. Si tiene formulario, expón `hasUnsavedChanges()`.

## 13. Control automático

`frontend/e2e/a11y.e2e.ts` revisa todas las páginas del menú, Configuración y los formularios principales a 1440 y 390 px: axe (WCAG 2.2 AA), controles cortados y desplazamiento horizontal. Una página nueva del menú entra sola; un diálogo o formulario importante se añade a `screens`.

Los pendientes están en `e2e/a11y-pendientes.json` y solo pueden bajar. Si la prueba falla, corrige la pantalla; no amplíes la lista. Al resolver uno, bórralo o ejecuta `A11Y_UPDATE=1 npx playwright test a11y`, que solo quita lo resuelto.

Para subir archivos o elegir tarjetas, el `input` va dentro de su `label` con `class="sr-only"`. Con `hidden` o `display:none` no se llega con el teclado, y axe no lo avisa.
