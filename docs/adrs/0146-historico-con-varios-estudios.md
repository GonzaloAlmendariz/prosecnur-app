# ADR 0146: Histórico con varios estudios en Cálculo de muestra de aulas

Estado: Propuesto
Fecha: 2026-11-14
Autoridad: Gonzalo aprobó el 2026-11-13 implementar el Histórico con varios estudios (D2 de `docs/qa/plan-implementacion-maquetas-calc-muestra-2026-11-13.md`). Queda como Propuesto hasta que él resuelva las decisiones de la sección "Decisiones abiertas" y lo acepte, porque cambia la forma del `state.rds` y la tasa con la que se dimensionan las aulas.
Relacionados: ADR 0060 (vocabulario del embudo), ADR 0066 (lo sorteado no se redimensiona), ADR 0122 §7 (migraciones al abrir sin marcar cambios).

## Contexto

Hoy un proyecto guarda un solo estudio anterior:

- `calc_muestra_referencia_asistencia` (agregado `calc_muestra_referencia_asistencia_v2`, `owner = "estudio_historico_externo"`) y `calc_muestra_referencia_criterios`. Se escriben solo en `.cm_criterios_referencia_guardar` (`api/R/router_calc_muestra_criterios.R:22-47`), que llama `POST /api/calc-muestra/asistencia/referencia` (`api/R/router_calc_muestra.R:724-859`). Ninguna ruta lo borra.
- El archivo viaja en `files/` del `.pulso` por el binding `role = "referencia_asistencia"` del workspace (`api/R/project_pulso.R:1951-1998`); al guardar se sanea con `.pulso_sanitize_calc_muestra_asistencia` y al abrir se migran las tasas imposibles (`project_pulso.R:617`, `:2776`).
- La tasa entra al cálculo por facultad: `POST /marco/construir` sella `calc_muestra_aulas_config$efectividad` con el multiplicador por facultad (observado entre esperado, ponderado por elegibles, k ≥ 12; decisión de Gonzalo del 2026-08-25) y la curva por tamaño (`api/R/calc_muestra_aulas_efectividad_sello.R:41-220`). Luego `calc_muestra_aulas_resolver_tau_estratos` la copia a cada estrato.
- La leen, además: la certificación (`calc_muestra_aulas_certificacion.R:183`), las anclas históricas del marco, la importación a Monitoreo (`router_monitoreo.R:5445`, archivo congelado) y en el front Cálculo › Diseño, "De dónde sale la tasa", Entrega › Coincidencia y otras nueve pestañas de aulas. El front recalcula τ por facultad en `sustentoDimensionamientoModel.ts:107` (`tauPropioPorFacultad`).
- No se captura el año del estudio: el nombre es el del archivo y `periodo` llega vacío (`CalcMuestraPage.tsx:1649-1653`).
- El sello no se rehace si ya existe (`efectividad_sello.R:183`): cambiar de estudio de referencia hoy no movería la tasa.

La maqueta de aulas (pestaña Datos › Histórico) pide una lista de estudios anteriores con uno de referencia, una forma de elegir qué efectividad usa el cálculo y un panel de efectividad por facultad con una columna por año.

## Decisión

1. **Estado nuevo, persistible**: clave de sesión `calc_muestra_estudios_anteriores`, `schema = "calc_muestra_estudios_anteriores/v1"`, censada en `api/R/session_schema.R`:
   - `estudios`: lista de `{id, nombre, anio, archivo: {file_id, file_name, sheet_name}, filtros_corte, referencia_asistencia, referencia_criterios, cargado_en}`. `referencia_asistencia` es el agregado v2 ya calculado, sin cambios de forma. `filtros_corte` va por estudio.
   - `referencia_id`: id del estudio de referencia o `NULL`. Es la única fuente; "es referencia" se deriva al servir.
   - `efectividad_modo`: `"referencia"`, `"promedio"` o `"por_facultad"`.
   - `eleccion_por_facultad`: lista de `{facultad_clave, facultad, estudio_id}`, solo con modo `"por_facultad"`.
2. **Las claves viejas quedan como copia del estudio de referencia** (`calc_muestra_referencia_asistencia`, `calc_muestra_referencia_criterios`), escritas solo por el motor nuevo. Sus consumidores, incluido `router_monitoreo.R`, no cambian. (Decisión abierta D-4.)
3. **Una sola función decide la tasa por facultad**: `calc_muestra_historico_efectividad_por_facultad(estado)` en el engine nuevo `api/R/calc_muestra_historico_estudios.R`. Devuelve por facultad `{facultad, clave, por_estudio: [{estudio_id, tasa, k, peso}], usa: {origen, estudio_id, tasa, multiplicador, k}}`. El sello la consume en lugar de leer las cadenas de una sola referencia, y `GET /state` la publica como `historico.efectividad_por_facultad`. El front deja de calcular `tauPropioPorFacultad` y muestra lo que publica el motor.
4. **Rutas** en un router delgado nuevo `api/R/router_calc_muestra_historico.R`, montado en `plumber_app.R` junto a `mount_calc_muestra` (fuera del modo público). Todas responden `{ok, historico, state}`:
   - `GET /api/calc-muestra/historico`
   - `POST /api/calc-muestra/historico/estudios` con `{archivo_file_id, archivo_sheet, nombre, anio, filtros_corte?}`; reutiliza `calc_muestra_asistencia_referencia`; el primer estudio queda de referencia.
   - `DELETE /api/calc-muestra/historico/estudios/<id>`
   - `POST /api/calc-muestra/historico/referencia` con `{estudio_id}`
   - `POST /api/calc-muestra/historico/efectividad` con `{modo, eleccion_por_facultad}`
   - `POST /api/calc-muestra/asistencia/referencia` sigue por compatibilidad: reemplaza al estudio de referencia, o lo agrega si no hay ninguno.
5. **Errores nuevos** registrados en `errors_registry.R`: `E_CALC_MUESTRA_HISTORICO_NO_EXISTE` (404), `E_CALC_MUESTRA_HISTORICO_INPUT` (400: falta nombre o archivo, año inválido), `E_CALC_MUESTRA_HISTORICO_DUPLICADO` (409: mismo archivo y hoja), `E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO` (409, si D-3 queda en (a)), `E_CALC_MUESTRA_HISTORICO_MODO` (400) y `E_CALC_MUESTRA_HISTORICO_FACULTAD_AUSENTE` (400). La lectura de la base sigue con `E_CALC_MUESTRA_ASISTENCIA_*`.
6. **El sello deriva y se invalida.** El sello derivado del histórico lleva `origen = "historico_derivado"` y una firma de los estudios, la referencia y el modo. Si la firma cambia, el sello derivado se limpia y la pantalla pide reconstruir el marco; lo declarado a mano no se toca. Por ADR 0066, lo ya sorteado no se redimensiona: el cambio rige desde la próxima construcción del marco y la pantalla lo dice.
7. **Facultad ausente en un estudio**: con modo "referencia", igual que hoy (multiplicador 1 y la pantalla lo declara); con "promedio", se promedia sobre los estudios que la tienen y, si ninguno la tiene, multiplicador 1; con "por_facultad", elegir un estudio que no la tiene da `E_CALC_MUESTRA_HISTORICO_FACULTAD_AUSENTE`. Las facultades que no se emparejan entre estudios se listan en `advertencias`; nunca se descartan en silencio. El emparejamiento es por la clave normalizada que ya usa el motor (`.cm_criterios_fac_key`).
8. **Migración** al abrir y al leer, idempotente y sin marcar `project_dirty` (ADR 0122 §7): si falta la clave nueva y la referencia vieja existe, se arma una lista de un estudio con `id = referencia$estudio$id`, `nombre = estudio$label`, `anio` leído de `periodo` o NA, `archivo` del binding `referencia_asistencia`, y los agregados guardados sin recalcular; `referencia_id` es ese id y el modo es `"referencia"`. La tasa por facultad sale idéntica. Al guardar, cada agregado se sanea con `.pulso_sanitize_calc_muestra_asistencia`; al abrir, cada uno pasa por `.pulso_migrate_asistencia_tasas_imposibles`. `.pulso_collect_calc_muestra_fids` recolecta el archivo de cada estudio.
9. **Compatibilidad con apps anteriores**: se suma la capacidad `estudios_anteriores` a `PULSO_CAPACIDADES` (`api/R/pulso_version_minima.R:35`) para que una versión vieja no guarde un proyecto con varios estudios y deje la lista desfasada de la copia.
10. **Año y nombre**: el asistente "Agregar estudio anterior" pide Nombre y Año; la carga actual sigue funcionando sin ellos.

## Decisiones abiertas (las resuelve Gonzalo antes de aceptar)

| Id | Qué se decide | Opciones | Qué cambia con cada una | Recomendación |
|---|---|---|---|---|
| D-1 | Qué tasa se combina entre estudios | (a) efectivas entre elegibles, la que usa hoy el cálculo; (b) la efectividad de ADR 0060, efectivas entre elegibles presentes | (a) las cifras del dimensionamiento no cambian y la columna de la tabla se rotula con el término de ADR 0060 para esa tasa; (b) cambian las cifras del dimensionamiento de todos los proyectos | (a) |
| D-2 | Peso del promedio entre estudios | (a) la meta de la facultad en cada estudio (exige la hoja `cuotas`); (b) los elegibles, es decir, juntar las aulas de todos los estudios | (a) un estudio sin hoja `cuotas` se excluye del promedio o lo bloquea, y el rótulo dice "ponderado por meta" como la maqueta; (b) no depende de la hoja `cuotas`, sigue el criterio que Gonzalo fijó para el sello el 2026-08-25 y el rótulo dice "Promedio de los estudios" sin "por meta" | (b), con k ≥ 12 sobre la suma de los estudios |
| D-3 | Quitar el estudio de referencia cuando hay otros | (a) se bloquea hasta marcar otro; (b) pasa a referencia el más reciente por año; (c) queda sin referencia y el cálculo vuelve a la calibración embebida | (a) nada cambia la tasa sin que alguien lo elija; (b) y (c) la tasa cambia como efecto de un borrado | (a) |
| D-4 | Claves viejas | (a) se mantienen como copia del estudio de referencia; (b) se retiran y todos los consumidores leen la lista | (a) no se tocan los quince consumidores ni `router_monitoreo.R` (congelado); (b) cambio mucho más grande, con Monitoreo incluido | (a) |
| D-5 | Peso de `GET /state` | (a) todos los agregados completos; (b) resumen de cada estudio y agregado completo solo del de referencia, el resto por `GET /api/calc-muestra/historico/estudios/<id>` | (a) más simple, pero el estado crece con cada estudio; (b) el estado no crece y el desglose de otro estudio se pide al elegirlo en el selector "Estudio" | (b) |
| D-6 | Qué sube el asistente en "Base del campo" y "Hoja de asistencia" | (a) el mismo libro agregado por curso-horario que se usa hoy (con sus hojas opcionales `diseno` y `cuotas`); (b) la base por persona del campo más una hoja de asistencia aparte | (a) sin datos personales en el `.pulso` y sin cambiar el motor de lectura; (b) el `.pulso` llevaría datos personales, el anonimizador hoy no cubre las claves de Cálculo y el motor de lectura cambia | (a): los cuatro pasos de la maqueta quedan como Archivo, Hoja, Columnas y Revisión sobre ese libro |

## Consecuencias

- Archivos nuevos: `api/R/calc_muestra_historico_estudios.R`, `api/R/router_calc_muestra_historico.R` y funciones de cliente en un módulo de dominio de `frontend/src/api/` (no en `client.ts`). `api/R/calc_muestra_aulas.R` está congelado sin margen y no se toca; `router_calc_muestra.R`, `project_pulso.R` y `calcMuestra.ts` no están congelados. Los componentes nuevos de Datos › Histórico van en archivo propio (`HistoricoEstudioPanel.tsx` ya tiene 1663 líneas).
- Tests nuevos (testthat): migración de un estudio con la misma tasa por facultad antes y después; promedio con dos y tres estudios; facultad ausente en un estudio; quitar el de referencia; invalidación del sello al cambiar la firma; archivos de varios estudios dentro de `files/`. Siguen vigentes los de `test-project-pulso-asistencia.R`, `test-calc-muestra-asistencia-*.R`, `test-calc-muestra-aulas-efectividad-sello.R`, `test-session-schema.R`, `test-errors-registry.R` y `test-namespace-contract.R`.
- Riesgo conocido de jobs: `on_complete` de la construcción del marco guarda la referencia del momento en que se lanzó (`router_calc_muestra.R:934-937`). Si la referencia cambia durante la construcción, las anclas salen del estudio anterior; la firma del punto 6 lo detecta y la pantalla pide reconstruir.
- El proyecto de referencia `hsvg2026` no trae estudio anterior: la revisión de Diseño, Cursos-horario requeridos y Coincidencia (punto 5.4 del plan) y la prueba de migración necesitan un fixture sintético o un `.pulso` con estudio anterior.
- Defectos encontrados al preparar este ADR, que se corrigen en la misma oleada porque tocan este contrato:
  1. `efectividad_sello.R:202` lee `referencia$periodo` en la raíz, pero el periodo vive en `estudio$periodo`: el periodo del sello queda siempre vacío.
  2. `router_calc_muestra.R:809` lee `workspace_vigente$aulas$config`, pero el campo se llama `aulas_config`: es probable que los grupos de tamaño no lleguen al motor (falta reproducirlo).
  3. `filtros_corte` se pierde en la lista blanca del binding (`calc_muestra_engine.R:402-431`) cuando el workspace llega normalizado.
  4. `CertificacionFacultadCard.tsx` tiene el año "2025" escrito a mano (`:83`, `:91`, `:219-221`); debe salir del año del estudio de referencia.
- La descripción de `calc_muestra_referencia_asistencia` en `session_schema.R:443` ("la fuente raw no viaja") está desactualizada y se corrige al censar la clave nueva.
