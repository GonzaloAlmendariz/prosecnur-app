# monitoreo_territorial_mascara_validas.R — una sola máscara de encuestas válidas para el territorial
# (checklist de zonas Z23 a, c y d; ADR 0147 §10 y sus precisiones de Gonzalo del 2026-11-15).
#
# Problema que cierra: tres rutas publicaban "válidas" con reglas distintas. El avance (`monitoreo_territorial_reportes`)
# quitaba menores de edad, duplicados, estados no aceptables y el filtro de edad del envío; el resumen de ruta
# (`.monitoreo_territorial_route_summary_report`, que alimenta Modelo) y la caché de puntos GPS
# (`.monitoreo_territorial_gps_entry`) sólo miraban la efectiva de la plataforma. En el proyecto sintético la cabecera
# decía 733 en Modelo y 723 en Avance para la misma base.
#
# Regla única, por caso (`monitoreo_territorial_validas_mascara()`), sobre la efectiva de la plataforma y el cruce de
# ruta que ya trae cada ruta en `advance_valid`:
#   - menor de edad: edad legible < 18 SÓLO si el estudio no declara `filtro_edad`; con filtro, manda el filtro (un
#     estudio de 15 a 19 cuenta a los de 15 a 17);
#   - filtro de edad declarado: edad legible fuera del rango -> estado propio `no_elegible`, rótulo
#     "Fuera del filtro de edad (no elegible)"; no es rechazo ni "no defendible";
#   - sin edad legible con filtro declarado: no cuenta mientras no se corrija la edad (estado `sin_edad`) y se avisa
#     con su conteo por unidad; sin filtro declarado la edad no es criterio de elegibilidad y el caso sigue contando;
#   - identificador duplicado, estado de la plataforma no aceptable y distrito fuera del marco: no cuentan.
#
# Base, grano y denominador: el grano es la encuesta de la base de la fase (antes de quitar las anuladas, que cada
# ruta resta después); la máscara no cambia el denominador de nadie, sólo decide qué casos son válidos.

MONITOREO_TERRITORIAL_ESTADO_NO_ELEGIBLE <- "no_elegible"
MONITOREO_TERRITORIAL_ESTADO_SIN_EDAD <- "sin_edad"
MONITOREO_TERRITORIAL_ROTULO_NO_ELEGIBLE <- "Fuera del filtro de edad (no elegible)"
MONITOREO_TERRITORIAL_ROTULO_SIN_EDAD <- "Sin edad legible (no cuenta hasta corregirla)"

#' Menor de edad para el avance: edad legible < 18, salvo que el envío declare un filtro de edad (manda el filtro).
#' @param age vector de edades (NA = sin edad).
#' @param context el contexto territorial.
#' @return vector lógico.
#' @keywords internal
monitoreo_territorial_validas_menor <- function(age, context) {
  age <- suppressWarnings(as.numeric(age))
  if (!is.null(monitoreo_territorial_filtro_edad_de(context))) return(rep(FALSE, length(age)))
  is.finite(age) & age < 18
}

# La edad de cada caso, leída como la lee el avance (candidatos de la variable de edad y su parser).
.mtmv_edad <- function(data, tcfg) {
  if (!is.data.frame(data) || !nrow(data)) return(numeric(0))
  raw <- .monitoreo_territorial_source_first_value(data, .monitoreo_territorial_age_candidates(tcfg), default = "",
                                                   ref = tcfg$variable_refs$age %||% NULL)
  suppressWarnings(as.numeric(.monitoreo_territorial_parse_age_values(raw)))
}

# ¿La base trae una columna de edad? (la misma resolución que el tablero de cuotas).
.mtmv_edad_en_base <- function(data, tcfg) {
  if (!is.data.frame(data) || !ncol(data)) return(FALSE)
  for (c in .monitoreo_territorial_age_candidates(tcfg)) {
    if (nzchar(c %||% "") && nzchar(.monitoreo_territorial_resolve_data_col(data, c))) return(TRUE)
  }
  FALSE
}

#' La máscara de válidas por caso (única para avance, resumen de ruta y caché GPS). Pura.
#' @param data la base de la fase (filas alineadas con el audit que se va a marcar).
#' @param tcfg configuración territorial.
#' @param context el contexto territorial (filtro de edad del envío).
#' @param ubigeo ubigeo de cada caso según el cruce de distritos ("" = fuera del marco).
#' @return list(edad, menor, duplicado, estado_ok, distrito_ok, fuera, sin_edad, elegible), un vector por campo.
#' @keywords internal
monitoreo_territorial_validas_mascara <- function(data, tcfg, context, ubigeo) {
  n <- if (is.data.frame(data)) nrow(data) else 0L
  vacio <- logical(0)
  if (!n) return(list(edad = numeric(0), menor = vacio, duplicado = vacio, estado_ok = vacio, distrito_ok = vacio,
                      fuera = vacio, sin_edad = vacio, elegible = vacio))
  edad <- .mtmv_edad(data, tcfg)
  id_key <- trimws(as.character(.monitoreo_territorial_source_value(data, tcfg$id_var)))
  id_key[is.na(id_key)] <- ""
  duplicado <- nzchar(id_key) & (duplicated(id_key) | duplicated(id_key, fromLast = TRUE))
  status_key <- vapply(.monitoreo_territorial_source_value(data, tcfg$status_var), .monitoreo_safe_name, character(1))
  estado_ok <- !nzchar(tcfg$status_var %||% "") | !(tcfg$status_var %||% "") %in% names(data) | !length(tcfg$valid_statuses) |
    status_key %in% vapply(.monitoreo_chr_vec(tcfg$valid_statuses), .monitoreo_safe_name, character(1))
  ubigeo <- as.character(ubigeo %||% rep("", n))
  ubigeo[is.na(ubigeo)] <- ""
  distrito_ok <- nzchar(ubigeo)
  fe <- monitoreo_territorial_filtro_edad_de(context)
  f <- monitoreo_territorial_filtro_edad_mascara(edad, fe)
  menor <- monitoreo_territorial_validas_menor(edad, context)
  # Sin la columna de edad en la base el filtro no se puede aplicar a nadie: el caso cuenta y el tablero lo avisa
  # (W_MONITOREO_CUOTA_FILTRO_SIN_EDAD). Con la columna, la celda vacía es un caso por corregir y no cuenta.
  sin_edad <- if (is.null(fe) || !.mtmv_edad_en_base(data, tcfg)) rep(FALSE, n) else f$sin_edad
  list(edad = edad, menor = menor, duplicado = duplicado, estado_ok = estado_ok, distrito_ok = distrito_ok,
       fuera = f$fuera, sin_edad = sin_edad,
       elegible = !menor & !duplicado & estado_ok & distrito_ok & !f$fuera & !sin_edad)
}

.mtmv_issue <- function(issues, mask, code) {
  if (!any(mask)) return(issues)
  previas <- as.character(issues[mask]); previas[is.na(previas)] <- ""
  ya <- vapply(strsplit(previas, ";", fixed = TRUE), function(x) code %in% x, logical(1))
  issues[mask] <- ifelse(ya, previas, ifelse(nzchar(previas), paste(previas, code, sep = ";"), code))
  issues
}

.mtmv_estado <- function(audit, mask, valor) {
  for (col in c("advance_status", "validation_status")) if (col %in% names(audit)) audit[[col]][mask] <- valor
  if ("observation_status" %in% names(audit)) audit$observation_status[mask] <- "no_valida"
  audit
}

#' Aplica la máscara única a un audit (avance, resumen de ruta o puntos GPS). Lo llama cada ruta en una línea.
#'
#' `audit$advance_valid` trae lo que cada ruta ya sabe (efectiva de la plataforma y cruce con la ruta); la máscara le
#' agrega lo demás. Con filtro de edad declarado, deja las columnas `fuera_filtro_edad` y `sin_edad_filtro`.
#' @param audit data.frame con `advance_valid` y `ubigeo`, filas alineadas con `data`.
#' @param data la base de la fase.
#' @param tcfg configuración territorial.
#' @param context el contexto territorial.
#' @return el audit marcado.
#' @keywords internal
monitoreo_territorial_validas_aplicar <- function(audit, data, tcfg, context) {
  if (!is.data.frame(audit) || !nrow(audit) || !"advance_valid" %in% names(audit)) return(audit)
  if (!is.data.frame(data) || nrow(data) != nrow(audit)) {
    stop_api(500, "E_MONITOREO_TERRITORIAL_MASCARA_DESALINEADA",
             "La base y el registro de casos del avance territorial no tienen las mismas filas.",
             details = list(filas_base = if (is.data.frame(data)) nrow(data) else 0L, filas_registro = nrow(audit)))
  }
  m <- monitoreo_territorial_validas_mascara(data, tcfg, context, audit$ubigeo %||% rep("", nrow(audit)))
  base <- audit$advance_valid %in% TRUE
  otros_ok <- !m$menor & !m$duplicado & m$estado_ok & m$distrito_ok
  fuera <- base & otros_ok & m$fuera
  sin_edad <- base & otros_ok & !fuera & m$sin_edad
  descartada <- base & !otros_ok
  audit$advance_valid <- base & otros_ok & !fuera & !sin_edad
  audit <- .mtmv_estado(audit, descartada, "no_defendible")
  audit <- .mtmv_estado(audit, fuera, MONITOREO_TERRITORIAL_ESTADO_NO_ELEGIBLE)
  audit <- .mtmv_estado(audit, sin_edad, MONITOREO_TERRITORIAL_ESTADO_SIN_EDAD)
  if ("issues" %in% names(audit)) {
    audit$issues <- .mtmv_issue(audit$issues, base & m$menor, "menor_edad")
    audit$issues <- .mtmv_issue(audit$issues, base & m$duplicado, "id_duplicado")
    audit$issues <- .mtmv_issue(audit$issues, base & !m$distrito_ok, "distrito_fuera_marco")
    audit$issues <- .mtmv_issue(audit$issues, base & !m$estado_ok, "estado_kobo_no_aceptable")
    audit$issues <- .mtmv_issue(audit$issues, fuera, "fuera_filtro_edad")
    audit$issues <- .mtmv_issue(audit$issues, sin_edad, "sin_edad_filtro")
  }
  if (!is.null(monitoreo_territorial_filtro_edad_de(context))) {
    audit$fuera_filtro_edad <- fuera
    audit$sin_edad_filtro <- sin_edad
  }
  audit
}

#' Rótulo de un estado de avance territorial propio de esta máscara ("" si no es suyo).
#' @keywords internal
monitoreo_territorial_validas_rotulo <- function(estado) {
  estado <- as.character(estado %||% "")
  out <- rep("", length(estado))
  out[estado == MONITOREO_TERRITORIAL_ESTADO_NO_ELEGIBLE] <- MONITOREO_TERRITORIAL_ROTULO_NO_ELEGIBLE
  out[estado == MONITOREO_TERRITORIAL_ESTADO_SIN_EDAD] <- MONITOREO_TERRITORIAL_ROTULO_SIN_EDAD
  out
}

# -----------------------------------------------------------------------------
# Desglose de lo que no cuenta (revisión metodológica de Z23, B1)
# -----------------------------------------------------------------------------
# "No defendible" es un descarte (menor de edad sin filtro, duplicado, estado no aceptable, distrito fuera del marco,
# GPS o cruce de ruta). Fuera del filtro de edad (`no_elegible`) y sin edad legible (`sin_edad`) son estados propios y
# no se suman a los no defendibles. Invariante por fila de distrito, UMP, equipo y kpis:
#   no_validas = no_defendibles + no_elegibles + sin_edad.

#' Por caso, si quedó fuera del filtro de edad o sin edad legible. Pura.
#' Lee las columnas de la máscara (`fuera_filtro_edad`, `sin_edad_filtro`) o, en su defecto, el estado del caso.
#' @param audit el audit territorial.
#' @return list(no_elegible, sin_edad), vectores lógicos excluyentes.
#' @keywords internal
monitoreo_territorial_no_validas_motivo <- function(audit) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  if (!n) return(list(no_elegible = logical(0), sin_edad = logical(0)))
  estado <- function(col) if (col %in% names(audit)) as.character(audit[[col]]) else rep("", n)
  est <- estado("advance_status")
  est_v <- estado("validation_status")
  marca <- function(col) if (col %in% names(audit)) audit[[col]] %in% TRUE else rep(FALSE, n)
  no_eleg <- marca("fuera_filtro_edad") | est %in% MONITOREO_TERRITORIAL_ESTADO_NO_ELEGIBLE | est_v %in% MONITOREO_TERRITORIAL_ESTADO_NO_ELEGIBLE
  sin <- !no_eleg & (marca("sin_edad_filtro") | est %in% MONITOREO_TERRITORIAL_ESTADO_SIN_EDAD | est_v %in% MONITOREO_TERRITORIAL_ESTADO_SIN_EDAD)
  list(no_elegible = no_eleg, sin_edad = sin)
}

#' La cuenta única de efectivas territoriales con el desglose de lo que no cuenta (la usa
#' `.monitoreo_territorial_efectivas()` en distrito, UMP, equipo, día y kpis). Pura.
#' @param audit el audit (o sus filas de un distrito, UMP o persona).
#' @return list(efectivas, en_observacion, no_validas, no_defendibles, no_elegibles, sin_edad).
#' @keywords internal
monitoreo_territorial_cuenta_efectivas <- function(audit) {
  m <- .monitoreo_territorial_mascaras_efectivas(audit)
  valid <- m$efectiva
  motivo <- monitoreo_territorial_no_validas_motivo(audit)
  no_eleg <- !valid & motivo$no_elegible
  sin <- !valid & motivo$sin_edad
  list(
    efectivas = as.integer(sum(valid)),
    en_observacion = as.integer(sum(m$observacion)),
    no_validas = as.integer(sum(!valid)),
    no_defendibles = as.integer(sum(!valid & !no_eleg & !sin)),
    no_elegibles = as.integer(sum(no_eleg)),
    sin_edad = as.integer(sum(sin))
  )
}

#' No defendibles de una máscara de no válidas, sin los fuera del filtro ni los sin edad (para lectores que ya traen
#' su propia máscara, como la asignación por encuestador). Pura.
#' @keywords internal
monitoreo_territorial_no_defendible_mascara <- function(no_valida, audit) {
  motivo <- monitoreo_territorial_no_validas_motivo(audit)
  if (length(motivo$no_elegible) != length(no_valida)) return(no_valida)
  no_valida & !motivo$no_elegible & !motivo$sin_edad
}

#' Los puntos GPS cuentan como el avance: sin las respuestas anuladas (revisión de Z24, M5). Lo llama la caché de
#' puntos en una línea, después de la máscara única.
#'
#' La anulación se reconoce por las mismas claves que en el avance (código Pulso, encuestador asignado, quien envió y
#' el id de la respuesta), así que el punto lleva esas columnas con la misma derivación. Un punto anulado queda con
#' `advance_valid = FALSE` y `production_annulled = TRUE`; no se borra.
#' @param geo los puntos (con `submitted_by`, `response_id`, `ubigeo`, `distrito`, `geo_estado`, `advance_valid`).
#' @param data la base de la fase, alineada con `geo`.
#' @param tcfg configuración territorial.
#' @param district_raw el distrito crudo de cada caso.
#' @param ump_raw la UMP reportada de cada caso.
#' @param phase "pilot" o "field".
#' @return `geo` marcado.
#' @keywords internal
monitoreo_territorial_gps_sin_anuladas <- function(geo, data, tcfg, district_raw, ump_raw, phase) {
  n <- if (is.data.frame(geo)) nrow(geo) else 0L
  if (!n || !length(.monitoreo_territorial_active_production_annulments(tcfg, phase))) {
    if (n) geo$production_annulled <- rep(FALSE, n)
    return(geo)
  }
  pp <- .monitoreo_territorial_pulso_code_payload(data, tcfg, district_raw = district_raw, distrito = geo$distrito,
                                                  ubigeo = geo$ubigeo, ump_raw = ump_raw, geo_estado = geo$geo_estado,
                                                  phase = phase)
  claves <- data.frame(response_id = as.character(geo$response_id %||% rep("", n)),
                       submitted_by = as.character(geo$submitted_by %||% rep("", n)),
                       pulso_code = as.character(pp$pulso_code %||% rep("", n)),
                       enumerator_assigned = as.character(pp$enumerator_assigned %||% rep("", n)),
                       stringsAsFactors = FALSE)
  # El rótulo del responsable, como lo arma el avance.
  asignado <- trimws(claves$enumerator_assigned); asignado[is.na(asignado)] <- ""
  codigo <- trimws(claves$pulso_code); codigo[is.na(codigo)] <- ""
  reconocido <- pp$pulso_code_recognized %in% TRUE
  display <- trimws(claves$submitted_by); display[is.na(display) | !nzchar(display)] <- "Sin encuestador asignado"
  con_codigo <- nzchar(asignado) & reconocido & nzchar(codigo)
  display[con_codigo] <- paste(codigo[con_codigo], asignado[con_codigo], sep = " · ")
  display[nzchar(asignado) & !con_codigo] <- asignado[nzchar(asignado) & !con_codigo]
  display[!nzchar(asignado) & nzchar(codigo)] <- "Responsable no identificado"
  claves$responsible_display <- display
  anulada <- .monitoreo_territorial_production_annulment_mask(claves, tcfg, phase) %in% TRUE
  geo$production_annulled <- anulada
  geo$advance_valid <- (geo$advance_valid %in% TRUE) & !anulada
  geo
}
