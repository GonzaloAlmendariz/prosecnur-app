# Checklist: apertura lenta del proyecto de Acreditación Institucional (2026-11-26)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-26
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: abrir "Monitoreo Acreditación Institucional PUCP 2026.pulso" tardaba más de 5 minutos. Medir dónde se va el
tiempo, diagnosticar la causa y arreglarlo para que la apertura muestre el último corte guardado en segundos; recalcular
queda para "Actualizar".

Medición: copia del `.pulso` en el scratchpad de la sesión (el archivo de Gonzalo no se tocó), 54,663 filas y 121 columnas
en el snapshot. Antes: paquete instalado 0.11.0. Después: código del árbol, byte-compilado para medir igual.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Medir la apertura con su desglose | Scripts de medición en el scratchpad (`load_pulso` + `.project_warmup_run` con `project` y `monitoreo`, que es el plan del proyecto) | Hecho. Ver "Tiempos" |
| 2 | Hipótesis: al abrir se rearma el corte de avance | `api/R/monitoreo_acreditacion_cache.R` | Confirmada. El `.pulso` trae el corte de `advance_summary` con esquema v2; datos y configuración idénticos a los de la apertura (`snapshot_hash` y `config_hash` comparados). La subida a v3 del 26/11 (commit 81db20ba8) lo invalidaba y el warm start lo rearmaba: 292.2 s |
| 3 | Hipótesis: el cruce por persona no está vectorizado | `.monitoreo_acreditacion_internal_queries` (monitoreo_engine.R, monitoreo_reconciliacion_memo.R) | Confirmada en parte, no arreglada. El perfil le da unos 150 s: `.monitoreo_internal_declared_evidence`, llaves por fila (`.monitoreo_report_key_details_base`) y `.monitoreo_text_key`. Con el corte guardado ya no corre al abrir. Queda como pendiente |
| 4 | Hipótesis: se resincroniza SurveyMonkey al abrir | `frontend/src/features/monitoreo/sync/ejecutarActualizacion.ts` | Descartada. `/api/monitoreo/sync` solo se llama desde "Actualizar"; el warm start corrió sin red ni credenciales |
| 5 | Abrir muestra el último corte guardado | `.monitoreo_acr_cache_lookup_previo` en `monitoreo_acreditacion_cache.R` | Hecho. Con los mismos datos y la misma configuración se sirve el corte de la versión anterior, marcado con `acreditacion_reports$corte_guardado`; queda en `previas` hasta que ese alcance se recalcula. Actualizar (nuevo `synced_at`) o un cambio de configuración recalculan |
| 6 | `monitoreo_normalize_config` recorría las filas una por una | `.monitoreo_source_declared_actor_units` y `.monitoreo_source_rows_enabled` en `api/R/monitoreo_actor_contract.R` | Hecho. Vectorizado con test de paridad contra la versión anterior |
| 7 | La herencia de público se recalculaba en cada alcance | `monitoreo_heredar_actor_del_padron` en `api/R/monitoreo_actor_por_padron.R` | Hecho. Memoizada por digest exacto de la data y el perfil |
| 8 | Consultas rearmaba el cruce dentro del warm start | `api/R/project_warmup_acr_consultas.R` | Hecho. Sin corte guardado ni cruce en memoria, `queries_summary` queda "skipped" y la página lo pide en segundo plano |
| 9 | Tests que fijan cada fix | `api/tests/testthat/test-monitoreo-apertura-acreditacion.R` | Hecho. Verde con el cambio; contra el código anterior fallan 10 expectativas (tiempo, memoria y corte guardado) |

## Tiempos

| Paso | Antes | Después |
|---|---|---|
| `load_pulso` | 1.2 s | 2.4 s |
| Estado liviano | 15.9 s | 27.7 s con la CPU compartida (7.5 s en una corrida sin carga) |
| Fuentes (`source`) | 16.4 s | 5.0 s |
| Avance (`advance_summary`) | 292.2 s | 0.1 s (corte guardado) |
| Consultas (`queries_summary`) | Sin tiempo: el presupuesto de 320 s se agotó | Se prepara después de entrar |
| Warm start completo | 325.9 s | 36.2 s (34.5 s en una segunda corrida) |
| Segunda apertura, guardando el proyecto después de la primera | Igual que la primera | 14.3 s: Fuentes y avance guardados (0.1 s cada uno), estado liviano 10.3 s |

El 318.6 s registrado el 23/11 es el tope del presupuesto del warm start (`.project_warmup_default_budget_ms` = 320 s), no
el costo real: Consultas nunca alcanzaba a prepararse y por eso su corte no llegaba al `.pulso`.

## Pendiente

| # | Tema | Estado |
|---|---|---|
| 10 | La reconciliación por persona (unos 150 s con este estudio) corre en el backend cuando se abre Consultas | Pendiente. Mientras corre, el backend no atiende otras peticiones |
| 11 | Avisar en Avance que el corte viene de una versión anterior | Pendiente. El campo es `corte_guardado`; la vista de Avance es de la sesión de segmentos |
| 12 | Los cortes que arma la apertura solo llegan al `.pulso` si el proyecto se guarda después | Medido: guardando y reabriendo, el warm start pasa a 14.3 s. Sin guardar, cada apertura repite Fuentes (unos 5 s) |
| 13 | El estado liviano (sin reportes) se rearma en cada apertura: 7.5 a 27.7 s según la carga de la máquina | Pendiente. Su tablero no viaja en el `.pulso` (`.pulso_strip_caches`) |
