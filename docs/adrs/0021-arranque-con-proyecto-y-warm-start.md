# ADR 0021: Arranque con proyecto y warm start

Estado: Aceptado

Fecha: 2026-06-24

## Contexto

Prosecnur carga una suite local con modulos pesados: mapas, graficos,
dashboard, monitoreo, hojas de ruta y editores. En computadores modestos, una
entrada rapida a Home podia trasladar el costo de carga a cada cambio de
modulo, produciendo loaders largos cuando el analista ya estaba trabajando.

El formato `.pulso` es el contenedor canonico del proyecto y la app de
escritorio es local-first. Por tanto, la aplicacion puede aceptar una espera
inicial mayor si esa espera ocurre despues de escoger el proyecto y antes de
montar la suite completa.

## Decision

El arranque interactivo de Prosecnur se divide en dos capas:

1. `BootGate`: puerta minima que solo negocia health/session, obliga a abrir o
   crear un `.pulso`, muestra recientes y errores de apertura, y dispara el
   warmup.
2. `AppSuite`: suite principal cargada dinamicamente despues de tener proyecto
   activo y de iniciar la precarga local.

La app principal no debe montar `Layout`, Home ni rutas de modulo sin proyecto
activo. Cerrar proyecto vuelve al `BootGate`.

Se agrega `POST /api/project/warmup` con contrato:

```json
{ "mode": "full", "budget_ms": 320000 }
```

La respuesta inmediata es:

```json
{ "ok": true, "job_id": "...", "kind": "project.warmup" }
```

El resultado del job reporta tareas por modulo con estado `ready`, `skipped`,
`timeout` o `error`. El warmup solo prepara caches locales y estados derivados:
no sincroniza SurveyMonkey/Kobo/Sheets, no genera entregables finales y no
persiste secretos. Las caches persistidas deben ser compactas y aprobadas por
arquitectura, como las caches territoriales de Monitoreo.

## Consecuencias

La espera inicial puede crecer por defecto hasta 320 segundos cuando el proyecto
justifica una hidratacion real, especialmente en Monitoreo. El warmup no
precarga todos los modulos indiscriminadamente: primero calcula un plan liviano
segun el contenido del `.pulso` y prepara el nucleo mas los modulos probables
del proyecto. Los modulos no incluidos cargan bajo demanda la primera vez que se
abren, con pantalla de carga propia.

Los proyectos con Monitoreo de acreditacion preparan los scopes compactos
`source`, `advance_summary`, `queries_summary` y `phone_summary` durante el
warmup para que Fuentes, Avance, Consultas y Telefonico no paguen esos costos en
el primer ingreso. Estos scopes no sincronizan fuentes externas, no generan
entregables y no persisten secretos.

El proyecto pasa a ser obligatorio para el uso normal de escritorio. Esto
reduce estados efimeros ambiguos y alinea el arranque con el formato `.pulso`.

Si el presupuesto inicial se agota, la app entra igualmente y las tareas no
criticas continuan en background con estado discreto. Los errores parciales no
bloquean la entrada si otras caches quedaron listas. Ninguna tarea individual
debe monopolizar el arranque; cartografia y reportes pesados tienen limites
propios y pueden continuar como trabajo local posterior. Monitoreo territorial
puede preparar piloto y campo cuando el perfil lo justifica, restaura la fase
activa original y conserva solo caches compactas de reportes y mapas.

El modo publico/exportado queda fuera de esta puerta: puede cargar la suite
directamente porque no representa una sesion de edicion local.

## Cumplimiento

- `frontend/src/main.tsx` no debe importar la suite principal ni `theme.css` de
  forma estatica.
- `BootGate` debe ser el primer render en modo escritorio y debe cargar
  `AppSuite` mediante `import("./app/AppSuite")`.
- `POST /api/project/warmup` debe devolver un job `project.warmup`.
- `GET /api/project/warmup-plan` debe devolver los modulos backend/frontend que
  el proyecto sugiere precargar.
- `Layout` debe envolver las rutas principales con una frontera de warmup por
  modulo. Si un modulo no fue preparado por el plan inicial, esa frontera debe
  preparar sus chunks y caches locales al primer ingreso, mostrar avance real y
  marcarlo como listo para no repetir la espera en la misma sesion.
- Las pruebas deben cubrir que el registry de precarga frontend enumera todos
  los modulos instalados.
- El warmup backend debe tener pruebas que verifiquen que reporta tareas por
  modulo y no genera entregables.
- Revision de PR: cualquier cache nueva en warmup debe declarar que no contiene
  secretos ni datos externos nuevos.

## Notas

Relacionado con ADR 0002 (`.pulso`), ADR 0005 (secretos fuera del proyecto),
ADR 0011 (cache persistida de mapas de Monitoreo territorial) y ADR 0016
(Monitoreo publica solo Google Sheets, sin sincronizacion implicita en warmup).

## Enmienda 2026-12-15: corte de acreditación compacto

Medido con DCI (58.120 filas, 54.702 contactos), el warm start de Monitoreo
de acreditación tardaba 30 s con la máquina libre (136 a 171 s con swap), el
primer pedido de Consultas tardaba 3 s y la sesión abierta ocupaba 2.9 GB. La
causa era guardar y mover copias, no calcular. Se decide:

- **Corte por scope sin copias.** El `.pulso` guarda una vez cada tablero de
  acreditación y telefónico. El campo de sesión `monitoreo_dashboard_cache_<scope>`
  que ya está en `monitoreo_snapshot$acreditacion_report_cache` (o en
  `monitoreo_snapshot$dashboard`) va como referencia a ese corte, con su token,
  y `load_pulso` lo vuelve a enlazar al mismo objeto. Mantiene la decisión del
  2026-07-23 (los scopes viajan) sin escribirlos dos veces.
- **`case_rollup` como posiciones.** En el `.pulso` y en la sesión que va al
  worker, `case_rollup` va como posiciones dentro de `cases`
  (`rollup_indices_v1`); al abrir se rearma compartiendo los casos.
- **Transporte guardado.** Cada entrada del corte con casos guarda su
  transporte al navegador (`cliente`, versión `cliente_v1`). La versión se sube
  cuando cambia la reparación de caché o el transporte; uno de otra versión no
  se sirve.
- **Tablero liviano.** `monitoreo_dashboard_light_cache` y su token viajan
  sólo en acreditación y telefónico, cuyo token lleva el esquema del corte.
- **Parche del warm start.** Sólo trae lo que el worker calculó de nuevo.
- **Versiones.** El esquema del corte pasa a `monitoreo_acreditacion_report_cache_v5`.
  Al abrir, un corte v4 se pasa a v5 sin recalcular (sólo cambió cómo se
  guarda). Una versión anterior de la app no lee v5 y rearma los scopes: tarda,
  pero no sirve nada mal leído. No hace falta `requiere` en el manifiesto.
- **Datos.** `cliente` y el tablero liviano son derivados de datos que el
  `.pulso` ya guarda (el corte de Monitoreo); no agregan secretos ni datos
  externos nuevos.

Implementación: `api/R/monitoreo_acreditacion_compacto.R`,
`api/R/monitoreo_acreditacion_cache_cliente.R`,
`api/R/project_warmup_acr_peso.R`. Pruebas:
`api/tests/testthat/test-monitoreo-acreditacion-apertura-rapida.R`.
