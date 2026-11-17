# =============================================================================
# Lecturas de Monitoreo para el Home cuando la vista viva todavía no se abrió
# =============================================================================
#
# Dos huecos de la tarjeta de Monitoreo del Home (`.overview_monitoreo_facts`,
# project_overview.R), medidos sobre los demos de referencia (2026-11-17):
#
#   1. Territorial recién abierto: el espejo `territorial_overview_facts` se
#      escribe al abrir Monitoreo, así que el Home publicaba 0 de 0 sobre un
#      corte con 597 respuestas. El tablero `advance_summary` del MISMO corte
#      viaja en el `.pulso` (warm start, ver `.pulso_strip_caches`) y trae los
#      KPIs con la definición de Monitoreo › Avance: es el respaldo.
#   2. Casos por revisar: en acreditación y telefónico la tarjeta mostraba
#      `dashboard$kpis$inconsistencies` del bloque genérico (1,671 filas sobre
#      1,401 casos en el demo telefónico). `por_revisar` publica la cifra que
#      cuenta la insignia de Control de cada modo, desde los mismos bloques del
#      reporte que lee el frente.
#
# Toda lectura devuelve NULL cuando su fuente no está: el overview omite el
# campo y el frente dice "Por leer" o no publica cifra. Nunca un cero inventado.

# Tablero cacheado de un scope si pertenece al corte vigente. El token lo arma
# `.monitoreo_dashboard_cache_token` y lleva el `synced_at` del corte como campo
# propio entre barras; un tablero de otro corte no se usa.
.monitoreo_overview_cache_del_corte <- function(s, scope) {
  cache <- s[[paste0("monitoreo_dashboard_cache_", scope)]]
  if (!is.list(cache) || !length(cache)) return(NULL)
  token <- .monitoreo_scalar(s[[paste0("monitoreo_dashboard_cache_token_", scope)]], "")
  corte <- .monitoreo_scalar((s$monitoreo_snapshot %||% list())$synced_at, "")
  if (!nzchar(token) || !nzchar(corte)) return(NULL)
  if (!grepl(paste0("|", corte, "|"), paste0(token, "|"), fixed = TRUE)) return(NULL)
  cache
}

# KPIs territoriales del corte guardado: los de Avance (`advance_summary`) y,
# si ese scope no está, los del tablero completo. Misma forma que el espejo.
monitoreo_territorial_overview_facts_guardados <- function(s) {
  for (scope in c("advance_summary", "full")) {
    facts <- monitoreo_territorial_overview_facts(.monitoreo_overview_cache_del_corte(s, scope))
    if (!is.null(facts)) return(facts)
  }
  NULL
}

# --- Casos por revisar, con la definición de la insignia de Control ----------

# Clave de comparación de rótulos y valores: sin tildes, minúsculas y solo
# letras, dígitos, "@" y "." (la misma que `normalizeCaseSearch` del frente).
.monitoreo_overview_clave <- function(x) {
  x <- stringi::stri_trans_general(as.character(x %||% ""), "Latin-ASCII")
  trimws(gsub("[^a-z0-9@.]+", " ", tolower(x)))
}

# Primer valor no vacío de una fila entre varias columnas candidatas; las
# columnas se reconocen sin distinguir tildes ni mayúsculas.
.monitoreo_overview_fila_texto <- function(row, keys) {
  nms <- names(row)
  if (is.null(nms)) return("")
  claves <- .monitoreo_overview_clave(nms)
  for (key in keys) {
    idx <- match(.monitoreo_overview_clave(key), claves)
    if (is.na(idx)) next
    valor <- .monitoreo_scalar(row[[idx]], "")
    if (!is.na(valor) && nzchar(valor)) return(trimws(valor))
  }
  ""
}

.monitoreo_overview_fila_si <- function(row, keys) {
  valor <- .monitoreo_overview_clave(.monitoreo_overview_fila_texto(row, keys))
  if (valor %in% c("si", "s", "yes", "true", "1")) return(TRUE)
  if (valor %in% c("no", "false", "0", "")) return(FALSE)
  numero <- suppressWarnings(as.numeric(valor))
  is.finite(numero) && numero != 0
}

# Filas de un tabular que puede venir como data.frame, lista de registros o
# lista de columnas (transporte columnar del reporte).
.monitoreo_overview_filas <- function(tabular) {
  if (is.data.frame(tabular)) return(.monitoreo_overview_actor_rows(tabular))
  if (!is.list(tabular) || !length(tabular)) return(list())
  columnar <- !is.null(names(tabular)) && all(nzchar(names(tabular))) &&
    all(vapply(tabular, is.atomic, logical(1)))
  if (columnar) {
    largo <- unique(lengths(tabular))
    if (length(largo) != 1L) return(list())
    return(lapply(seq_len(largo), function(i) lapply(tabular, `[[`, i)))
  }
  tabular
}

# Filas de los bloques `ids` de la hoja `hoja_id` de un reporte de efectividad.
.monitoreo_overview_bloques <- function(reports, hoja_id, ids) {
  hojas <- (reports %||% list())$sheets
  if (!is.list(hojas)) return(NULL)
  filas <- NULL
  for (hoja in .monitoreo_overview_filas(hojas)) {
    if (!is.list(hoja) || !identical(.monitoreo_scalar(hoja$id, ""), hoja_id)) next
    for (bloque in .monitoreo_overview_filas(hoja$blocks)) {
      if (!is.list(bloque) || !tolower(.monitoreo_scalar(bloque$id, "")) %in% ids) next
      filas <- c(filas %||% list(), .monitoreo_overview_filas(bloque$rows))
    }
  }
  filas
}

# Telefónico: casos en que la llamada y la plataforma no dicen lo mismo sobre la
# efectiva. Reproduce `phonePlatformComparisonTotals(...).mismatch`, que es la
# insignia de Control (`barraTelefonica.ts`): se excluyen las entrevistas de
# prueba y cuenta una fila comparable con las dos marcas distintas.
monitoreo_telefonico_por_revisar <- function(reports) {
  filas <- .monitoreo_overview_bloques(
    reports, "monitoreo_telefonico", c("comparacion_codpulso", "campo_vs_plataforma_codpulso")
  )
  if (is.null(filas)) return(NULL)
  claves_prueba <- c(
    "Es prueba", "Prueba", "Tipo entrevista", "Tipo de entrevista", "Entrevista",
    "Entrevista real", "Detalles de la entrevista / ¿Es una entrevista real?"
  )
  casos <- vapply(filas, function(row) {
    if (!is.list(row)) return(FALSE)
    prueba <- .monitoreo_overview_clave(.monitoreo_overview_fila_texto(row, claves_prueba))
    if (grepl("prueba", prueba, fixed = TRUE) || grepl("test", prueba, fixed = TRUE)) return(FALSE)
    tel <- .monitoreo_overview_fila_si(row, c("Efectiva telefónica", "Efectiva telefonica"))
    plataforma <- .monitoreo_overview_fila_si(row, c("Efectiva Kobo", "Plataforma completa"))
    coinciden <- .monitoreo_overview_clave(.monitoreo_overview_fila_texto(row, "Coinciden efectivas"))
    (tel || plataforma || identical(coinciden, "no")) && tel != plataforma
  }, logical(1))
  as.integer(sum(casos))
}

# Acreditación: casos que esperan decisión del supervisor (`casos.esperan`,
# `tiposDeCaso.ts`): suma de `count` de los cuatro tipos que piden decisión.
.MONITOREO_OVERVIEW_TIPOS_QUE_ESPERAN <- c(
  "fuera_base", "sin_llave", "conflicto_telefonico", "parcial_no_identificable"
)

monitoreo_acreditacion_por_revisar <- function(reports) {
  issues <- ((reports %||% list())$internal_queries %||% list())$issues
  if (is.null(issues)) return(NULL)
  total <- 0
  for (row in .monitoreo_overview_filas(issues)) {
    if (!is.list(row)) next
    tipo <- gsub("\\s+", "_", tolower(trimws(.monitoreo_scalar(row$issue_type, ""))))
    if (!tipo %in% .MONITOREO_OVERVIEW_TIPOS_QUE_ESPERAN) next
    n <- suppressWarnings(as.numeric(.monitoreo_scalar(row$count, "")))
    total <- total + if (is.finite(n) && n > 0) n else 1
  }
  as.integer(total)
}

# Territorial: casos en observación de Control › Bandeja
# (`casosEnObservacion`), que el motor ya publica como `review_cases_total` en
# el scope de consultas. Sin ese total no se reconstruye la regla de la bandeja.
monitoreo_territorial_por_revisar <- function(s) {
  cache <- .monitoreo_overview_cache_del_corte(s, "queries_summary")
  total <- ((cache$territorial_reports %||% list())$internal_queries %||% list())$review_cases_total
  n <- suppressWarnings(as.numeric(.monitoreo_scalar(total, "")))
  if (!is.finite(n) || n < 0) return(NULL)
  as.integer(n)
}

# Reportes de efectividad para leer la insignia: el scope que la sección de
# Control pide (si es del corte vigente) y, si no está, el tablero guardado.
.monitoreo_overview_reports_efectividad <- function(s, family) {
  scope <- if (identical(family, "telefonico")) "phone_summary" else "queries_summary"
  cache <- .monitoreo_overview_cache_del_corte(s, scope)
  reports <- (cache %||% list())$acreditacion_reports
  if (is.list(reports)) return(reports)
  ((s$monitoreo_snapshot %||% list())$dashboard %||% list())$acreditacion_reports
}

# Casos por revisar de la familia, o NULL si su fuente no está.
monitoreo_overview_por_revisar <- function(s, family) {
  family <- .monitoreo_scalar(family, "")
  if (identical(family, "territorial")) return(monitoreo_territorial_por_revisar(s))
  if (!family %in% c("telefonico", "acreditacion")) return(NULL)
  reports <- .monitoreo_overview_reports_efectividad(s, family)
  if (!is.list(reports)) return(NULL)
  if (identical(family, "telefonico")) monitoreo_telefonico_por_revisar(reports) else monitoreo_acreditacion_por_revisar(reports)
}
