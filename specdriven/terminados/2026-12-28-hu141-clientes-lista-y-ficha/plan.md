# HU141 — Plan

`app-form-page` gana la entrada `side`: misma URL, foco y aviso de cambios, distinta disposición. `customers-model.ts` separa los filtros de la vista. `GET /conversations?customerId=` resuelve «Abrir chat» sin traer toda la bandeja.

Riesgo: la ficha abierta pierde `?form=` al navegar con `?view=`; se cierra primero y se abre la nueva al terminar la navegación.
