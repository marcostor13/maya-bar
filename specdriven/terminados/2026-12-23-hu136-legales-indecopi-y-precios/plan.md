# HU136 · Plan técnico

## Estado actual

Precios solo como sección de la landing; términos mínimos; sin política de devoluciones,
libro ni enlaces visibles a redes. Cada grupo de páginas repite su cabecera y su pie.

## Diseño

- **Datos:** colección `complaint_sheets`, índice único `{year, number}`. No hay borrado
  (art. 12: dos años). El correlativo es «último + 1» con el índice como árbitro.
- **API:** `POST /public/complaints` (throttle 5/15 min, Turnstile);
  `GET /admin/complaints`, `POST /admin/complaints/:id/respond|resend` (superadmin).
- **Interfaz:** `shared/site-header.ts`, `shared/site-footer.ts`, `pages/pricing/*`,
  `pages/legal/complaints-book.ts`, `pages/admin/complaints-admin.ts`.
- **Configuración:** `COMPANY_RUC`, `COMPANY_LEGAL_NAME`, `COMPLAINTS_EMAIL` (opcional).

## Seguridad

Datos personales de reclamos: solo superadmin, HTML escapado en correos, sin datos en
logs, límite por IP y captcha. Respuesta auditada.

## Observabilidad

Log con el número de hoja si falla un correo; aviso si falta `COMPANY_RUC`.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Publicar sin RUC | Aviso en el build y en el log; pendiente del usuario (C14) |
| Perder SEO al recortar | El contenido de funciones y comparativas sigue en el HTML, plegado |

## Estrategia de pruebas

Unitarias de backend y frontend, e2e de API y de navegador, revisión visual.
