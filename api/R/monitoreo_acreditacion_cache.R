# Cache de reportes de Acreditación, por scope y dentro del `.pulso`.
#
# El problema que resuelve, medido en acrconta: el snapshot guarda UN dashboard
# —el de `advance_summary`, según `dashboard_report_scope`— y la interfaz pide
# cuatro scopes al abrir (`source`, `advance_summary`, `queries_summary`,
# `phone_summary`). Los otros tres nunca encuentran token válido, así que se
# recalculan enteros en cada apertura y en cada guardado de configuración. En
# los logs eso se ve como `report_cache= cache_hit=0` en todas las líneas de
# acreditación, y en la máquina como tres procesos de R al 97%.
#
# Territorial ya resolvió esto con un cache por entradas dentro del snapshot
# (`.monitoreo_territorial_report_cache_*`). Este archivo replica ese patrón
# para acreditación y telefónico, con dos diferencias deliberadas:
#
#   1. No hay fase ni hash de rutas: en acreditación el corte no depende de una
#      fase activa.
#   2. El hash de configuración se calcula sobre la configuración COMPLETA, no
#      sobre una lista de campos elegidos. Enumerar campos es más preciso y más
#      rápido, pero olvidar uno significa servir un reporte viejo después de
#      cambiar el estudio —y un número desactualizado que parece fresco es peor
#      que esperar—. Cualquier cambio en la configuración invalida el cache.

# La version del esquema es parte de la clave, y por eso hay que SUBIRLA cada
# vez que cambia la forma de calcular los reportes —no solo cuando cambia la
# forma de guardarlos—. Un cambio de codigo no altera ni los datos ni la
# configuracion, asi que sin subirla el cache sigue sirviendo lo que calculo la
# version anterior del motor. Paso justo eso al conectar las variables de
# interes con el reporte de control: la vista seguia mostrando "0 variables"
# con el motor ya arreglado.
#
#   v1 -> v2: los controles del reporte pasan a respetar `interest_variables`.
#   v2 -> v3: el reporte del cliente trae `estado_marco` (Avance › Por segmento).
#   v3 -> v4: la hoja telefónica del multiactor trae la supervisión por público
#             (`supervision_*` y `discrepancias_telefonicas` con "Público").
#   v4 -> v5: mismos números; cambia cómo se guarda. Cada entrada con casos
#             lleva su transporte al navegador (`cliente`) y en el `.pulso`
#             `case_rollup` va como posiciones dentro de `cases`
#             (monitoreo_acreditacion_compacto.R). Una versión anterior de la
#             app no sabe leer eso: con el esquema nuevo no sirve estas
#             entradas y las rearma.
.MONITOREO_ACR_CACHE_SCHEMA <- "monitoreo_acreditacion_report_cache_v5"

# Versiones anteriores cuyo corte se puede mostrar al abrir mientras no cambien
# los datos ni la configuración (`.monitoreo_acr_cache_lookup_previo`). Se
# eligen una por una al subir la versión: entra la anterior solo si sus números
# siguen siendo correctos y la nueva solo AGREGA. v2 entra (v3 sumó
# `estado_marco`) y v3 también (v4 sumó la supervisión por público: hasta
# actualizar, Supervisión pide actualizar); v1 no, porque sus controles
# ignoraban `interest_variables`. v4 entra con todo: v5 sólo cambió cómo se
# guarda.
.MONITOREO_ACR_CACHE_SCHEMAS_LEGIBLES <- c("monitoreo_acreditacion_report_cache_v4", "monitoreo_acreditacion_report_cache_v3", "monitoreo_acreditacion_report_cache_v2")

# Tope de seguridad: la poda deja una entrada por scope (cuatro por familia),
# así que en uso normal no se alcanza.
.MONITOREO_ACR_CACHE_LIMIT <- 12L

.monitoreo_acr_cache_families <- c("acreditacion", "telefonico")

#' ¿Esta familia y este scope usan el cache de reportes de acreditación?
.monitoreo_acr_cache_aplica <- function(family, report_scope, include_reports = TRUE) {
  if (!isTRUE(include_reports)) return(FALSE)
  if (!.monitoreo_scalar(family, "") %in% .monitoreo_acr_cache_families) return(FALSE)
  .monitoreo_report_scope(report_scope) %in% c("source", "advance_summary", "queries_summary", "phone_summary")
}

#' Identidad de un reporte: mismos datos + misma configuración + mismo scope.
.monitoreo_acr_cache_key_info <- function(snapshot, data, cfg, report_scope = "full") {
  scope <- .monitoreo_report_scope(report_scope)
  snapshot_hash <- monitoreo_data_fingerprint(data, snapshot$synced_at %||% "")
  config_hash <- .monitoreo_cache_digest(cfg)
  key <- .monitoreo_cache_digest(list(
    schema = .MONITOREO_ACR_CACHE_SCHEMA,
    report_scope = scope,
    snapshot_hash = snapshot_hash,
    config_hash = config_hash
  ))
  list(
    key = key,
    report_scope = scope,
    snapshot_hash = snapshot_hash,
    config_hash = config_hash
  )
}

.monitoreo_acr_cache_get <- function(snapshot) {
  cache <- snapshot$acreditacion_report_cache
  if (!is.list(cache) || !identical(.monitoreo_scalar(cache$schema, ""), .MONITOREO_ACR_CACHE_SCHEMA)) {
    # Lo de una versión anterior se aparta en `previas` en lugar de perderse:
    # el primer alcance que se recalcula guarda su entrada y, si esto lo
    # descartaba todo, los demás alcances ya no encontraban su corte guardado
    # (`.monitoreo_acr_cache_lookup_previo`).
    previas <- .monitoreo_acr_cache_previas(cache)
    cache <- list(schema = .MONITOREO_ACR_CACHE_SCHEMA, entries = list())
    if (!is.null(previas)) cache$previas <- previas
  }
  if (!is.list(cache$entries)) cache$entries <- list()
  cache
}

#' Entradas de una versión anterior del esquema, si las hay.
#'
#' Vienen del cache crudo de un `.pulso` guardado antes de subir la versión, o
#' de `previas` cuando ese cache ya se convirtió. Un esquema que no es de este
#' cache no cuenta.
#' @keywords internal
.monitoreo_acr_cache_previas <- function(cache) {
  if (!is.list(cache)) return(NULL)
  schema <- .monitoreo_scalar(cache$schema, "")
  if (identical(schema, .MONITOREO_ACR_CACHE_SCHEMA)) {
    previas <- cache$previas
    if (!is.list(previas) || !is.list(previas$entries) || !length(previas$entries)) return(NULL)
    return(previas)
  }
  if (!schema %in% .MONITOREO_ACR_CACHE_SCHEMAS_LEGIBLES) return(NULL)
  if (!is.list(cache$entries) || !length(cache$entries)) return(NULL)
  list(schema = schema, entries = cache$entries)
}

#' Busca una entrada válida.
#'
#' No basta con que la clave coincida: se revalidan los tres componentes. La
#' clave es un digest y un digest puede colisionar; servir el reporte de otro
#' corte por una colisión sería invisible y catastrófico.
#'
#' Si no hay entrada de esta versión, se acepta la de una versión anterior del
#' esquema con los MISMOS datos y la MISMA configuración
#' (`.monitoreo_acr_cache_lookup_previo`).
.monitoreo_acr_cache_lookup <- function(snapshot, key_info) {
  if (!is.list(snapshot) || !is.list(key_info) || !nzchar(.monitoreo_scalar(key_info$key, ""))) {
    return(NULL)
  }
  cache <- .monitoreo_acr_cache_get(snapshot)
  entry <- cache$entries[[key_info$key]]
  if (!is.list(entry) || !is.list(entry$dashboard)) return(.monitoreo_acr_cache_lookup_previo(snapshot, key_info))
  if (!identical(entry$key, key_info$key) ||
      !identical(entry$report_scope, key_info$report_scope) ||
      !identical(entry$snapshot_hash, key_info$snapshot_hash) ||
      !identical(entry$config_hash, key_info$config_hash)) {
    return(.monitoreo_acr_cache_lookup_previo(snapshot, key_info))
  }
  entry
}

#' Corte guardado por una versión anterior del motor, con los mismos datos y la
#' misma configuración.
#'
#' Subir `.MONITOREO_ACR_CACHE_SCHEMA` invalidaba el corte guardado en todos los
#' `.pulso` y la apertura siguiente lo rearmaba entero dentro del warm start.
#' Medido el 2026-11-26 con Acreditación Institucional PUCP (54.663 filas, 9
#' públicos): el `.pulso` traía el corte de `advance_summary` con la versión v2,
#' datos y configuración idénticos a los de la apertura, y el paso tardaba 219 s
#' en lugar de leerse.
#'
#' Al abrir se muestra ese corte, porque sus números son los del último corte
#' guardado: los datos y la configuración son los mismos. Lo que puede faltarle
#' es lo que agregó la versión nueva (v3: `estado_marco`). Por eso el reporte
#' lleva `corte_guardado` con la versión que lo calculó, y se recalcula con la
#' versión actual en cuanto cambian los datos (Actualizar cambia `synced_at`) o
#' la configuración. Un cambio de configuración no encuentra entrada previa con
#' su `config_hash` y se rearma como siempre.
#' @keywords internal
.monitoreo_acr_cache_lookup_previo <- function(snapshot, key_info) {
  previas <- .monitoreo_acr_cache_previas(if (is.list(snapshot)) snapshot$acreditacion_report_cache else NULL)
  if (is.null(previas)) return(NULL)
  schema <- .monitoreo_scalar(previas$schema, "")
  for (entry in previas$entries) {
    if (!is.list(entry) || !is.list(entry$dashboard)) next
    if (!identical(entry$report_scope, key_info$report_scope) ||
        !identical(entry$snapshot_hash, key_info$snapshot_hash) ||
        !identical(entry$config_hash, key_info$config_hash)) {
      next
    }
    if (is.list(entry$dashboard$acreditacion_reports)) {
      entry$dashboard$acreditacion_reports$corte_guardado <- list(
        version_anterior = TRUE,
        schema = schema,
        stored_at = .monitoreo_scalar(entry$stored_at, "")
      )
    }
    return(entry)
  }
  NULL
}

#' Deja la entrada más reciente de cada scope, dentro del límite.
#'
#' Los datos del reporte (`display_data`) sólo dependen del estado de la sesión,
#' así que por scope hay UNA clave vigente: la entrada anterior de ese scope es
#' de otra configuración u otro corte y sólo volvería a servir si el estado
#' regresara exactamente atrás. Guardarla costaba caro: 388 MB por entrada en un
#' proyecto de 45 mil casos, que viajaban en el warm start y en el `.pulso`
#' (test-monitoreo-acreditacion-cache-peso.R).
.monitoreo_acr_cache_prune <- function(entries) {
  if (!is.list(entries) || length(entries) <= 1L) return(entries)
  stamps <- vapply(entries, function(entry) .monitoreo_scalar(entry$stored_at, ""), character(1))
  # `stored_at` tiene resolución de segundos: en un empate gana la insertada
  # después (una clave nueva se agrega al final de la lista).
  entries <- entries[order(stamps, seq_along(entries), decreasing = TRUE)]
  scopes <- vapply(entries, function(entry) .monitoreo_scalar(entry$report_scope, ""), character(1))
  entries <- entries[!duplicated(scopes)]
  if (length(entries) > .MONITOREO_ACR_CACHE_LIMIT) entries <- entries[seq_len(.MONITOREO_ACR_CACHE_LIMIT)]
  entries
}

#' Guarda el dashboard recién construido bajo su clave.
#'
#' Con `family`, la entrada lleva además el transporte al navegador ya calculado
#' (monitoreo_acreditacion_cache_cliente.R).
.monitoreo_acr_cache_store <- function(snapshot, key_info, dashboard, build_ms = NA_real_, family = NULL) {
  if (!is.list(key_info) || !nzchar(.monitoreo_scalar(key_info$key, "")) || !is.list(dashboard)) {
    return(snapshot)
  }
  if (!is.list(snapshot)) snapshot <- list()
  cache <- .monitoreo_acr_cache_get(snapshot)
  cache$entries[[key_info$key]] <- list(
    key = key_info$key,
    report_scope = key_info$report_scope,
    snapshot_hash = key_info$snapshot_hash,
    config_hash = key_info$config_hash,
    dashboard = dashboard,
    build_ms = if (is.finite(build_ms)) as.numeric(build_ms) else NA_real_,
    stored_at = .monitoreo_now_iso()
  )
  if (!is.null(family)) {
    cache$entries[[key_info$key]] <- .monitoreo_acr_cliente_en_entrada(cache$entries[[key_info$key]], family)
  }
  cache$entries <- .monitoreo_acr_cache_prune(cache$entries)
  # Recalculado este alcance, su corte de la versión anterior ya no se sirve.
  if (is.list(cache$previas)) {
    scopes_previos <- vapply(cache$previas$entries, function(entry) .monitoreo_scalar(entry$report_scope, ""), character(1))
    cache$previas$entries <- cache$previas$entries[scopes_previos != key_info$report_scope]
    if (!length(cache$previas$entries)) cache$previas <- NULL
  }
  snapshot$acreditacion_report_cache <- cache
  snapshot
}

#' Fusiona el cache que viene en un `.pulso` con el de la sesión.
#'
#' Lo entrante no pisa lo ya calculado en esta sesión: si una clave existe en
#' ambos, gana la de la sesión, que se construyó con los datos que el usuario
#' tiene delante. Entre claves distintas del mismo scope decide la poda, y ahí
#' gana la más reciente: al abrir un `.pulso`, lo vigente es lo que trae el
#' warm start. Si la configuración cambió mientras el warm start corría, puede
#' quedar la entrada del worker y ese scope se reconstruye una vez; nunca se
#' sirve, porque el lookup revalida la clave.
.monitoreo_acr_cache_merge <- function(snapshot, incoming) {
  if (!is.list(incoming)) return(snapshot)
  if (!identical(.monitoreo_scalar(incoming$schema, ""), .MONITOREO_ACR_CACHE_SCHEMA)) return(snapshot)
  if (!is.list(snapshot)) snapshot <- list()
  cache <- .monitoreo_acr_cache_get(snapshot)
  entrantes <- incoming$entries
  if (!is.list(entrantes) || !length(entrantes)) return(snapshot)
  for (clave in names(entrantes)) {
    if (!nzchar(clave)) next
    entry <- entrantes[[clave]]
    if (is.list(entry)) entry$dashboard <- .monitoreo_acr_tablero_iq(entry$dashboard, .monitoreo_acr_rollup_expandir_iq)
    if (!is.null(cache$entries[[clave]])) {
      # Misma clave, mismo corte: si el entrante trae el transporte calculado y
      # el de la sesión no, se toma; sin esto el warm start lo calculaba y se
      # perdía al volver (monitoreo_acreditacion_cache_cliente.R).
      if (is.list(entry) && is.list(entry$cliente) && !is.list(cache$entries[[clave]]$cliente)) {
        cache$entries[[clave]]$cliente <- entry$cliente
        # El campo de sesión apunta a este mismo tablero: su próximo GET ya no transporta.
        familia <- .monitoreo_scalar(entry$cliente$family, "")
        cliente <- .monitoreo_acr_cliente_de_entrada(cache$entries[[clave]], familia)
        if (!is.null(cliente)) {
          .monitoreo_acr_cliente_sembrar(cache$entries[[clave]]$dashboard, familia, .monitoreo_acr_cliente_salida(cache$entries[[clave]]$dashboard, cliente))
        }
      }
      next
    }
    if (!is.list(entry) || !is.list(entry$dashboard)) next
    cache$entries[[clave]] <- entry
  }
  cache$entries <- .monitoreo_acr_cache_prune(cache$entries)
  snapshot$acreditacion_report_cache <- cache
  snapshot
}
