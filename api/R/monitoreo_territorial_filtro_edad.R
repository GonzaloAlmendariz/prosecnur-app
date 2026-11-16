# monitoreo_territorial_filtro_edad.R — el filtro de edad del envío en el avance territorial (ADR 0147 §10).
#
# Pregunta única: ¿esta encuesta efectiva cuenta para la meta de su zona según el envío? Un envío por cuotas con
# dimensiones declaradas puede traer `filtro_edad = {min, max}`; el caso fuera de ese rango no cuenta en ninguna
# celda ni en las efectivas de su zona (decisión de Gonzalo: "Tampoco cuenta en la zona"). Antes sólo lo aplicaba
# el tablero de cuotas (Faltante) y el avance general no: Resumen decía "225 / 200" y Faltante "35 de 200" para
# la misma zona (checklist de zonas, Z21).
#
# Dónde se aplica: la máscara única de válidas (monitoreo_territorial_mascara_validas.R) marca cada caso en las tres
# rutas (avance, resumen de ruta y puntos GPS). El caso fuera del filtro queda con estado propio `no_elegible`
# ("Fuera del filtro de edad (no elegible)"), no como rechazo ni como "no defendible"; la columna `fuera_filtro_edad`
# lo marca. El caso sin edad legible queda con estado `sin_edad` y la columna `sin_edad_filtro`.
#
# Base, grano y denominador:
#   - grano: la encuesta del audit territorial (antes de quitar las anuladas; el conteo publicado es sin anuladas);
#   - `fuera_del_filtro$n`: encuestas que pasaban el criterio de efectiva y cuya edad queda fuera del rango;
#   - `sin_edad$n` (clave hermana de `fuera_del_filtro`): efectivas sin edad legible. Precisión de Gonzalo
#     (2026-11-15): no cuentan en su zona mientras no tengan edad y se avisan con su conteo por unidad (zona o sede);
#     entran cuando se corrige la edad. Si la base no trae ninguna columna de edad, el filtro no se aplica y cuentan
#     (el tablero lo avisa con W_MONITOREO_CUOTA_FILTRO_SIN_EDAD).
#   - `fuera_del_filtro$sin_edad` se conserva con el mismo número que `sin_edad$n` para el lector anterior.
# Envío heredado o sin `filtro_edad`: nada cambia.

#' El filtro de edad del envío del contexto territorial, o NULL.
#' @param context el contexto del router (`cuotas_canonicas`) o el contexto canónico (`canonico`).
#' @return list(min, max) con al menos un límite finito, o NULL.
#' @keywords internal
monitoreo_territorial_filtro_edad_de <- function(context) {
  if (!is.list(context)) return(NULL)
  canon <- context$canonico %||% (if (is.list(context$cuotas_canonicas)) context$cuotas_canonicas$canonico else NULL)
  .mtfe_normalizar(if (is.list(canon)) canon$filtro_edad else NULL)
}

.mtfe_normalizar <- function(fe) {
  if (!is.list(fe) || !length(fe)) return(NULL)
  mn <- suppressWarnings(as.numeric(fe$min %||% NA)[1])
  mx <- suppressWarnings(as.numeric(fe$max %||% NA)[1])
  if (!is.finite(mn) && !is.finite(mx)) return(NULL)
  list(min = if (is.finite(mn)) as.integer(mn) else NA_integer_, max = if (is.finite(mx)) as.integer(mx) else NA_integer_)
}

#' Máscara del filtro sobre un vector de edades. Pura.
#' @param edad vector numérico (NA = sin edad).
#' @param filtro_edad list(min, max) o NULL.
#' @return list(fuera, sin_edad): `fuera` sólo con edad legible fuera del rango; sin filtro, todo FALSE.
#' @keywords internal
monitoreo_territorial_filtro_edad_mascara <- function(edad, filtro_edad) {
  edad <- suppressWarnings(as.numeric(edad))
  fe <- .mtfe_normalizar(filtro_edad)
  if (is.null(fe)) return(list(fuera = rep(FALSE, length(edad)), sin_edad = rep(FALSE, length(edad))))
  fuera <- is.finite(edad) & ((is.finite(fe$min) & edad < fe$min) | (is.finite(fe$max) & edad > fe$max))
  list(fuera = fuera, sin_edad = !is.finite(edad))
}

#' Por caso: efectiva antes del filtro, fuera del filtro, sin edad y si cuenta en su zona.
#'
#' Lee el audit tal como llegue: si la máscara única ya lo marcó (columnas `fuera_filtro_edad` y `sin_edad_filtro`),
#' las marcas mandan y la efectiva antes del filtro se reconstruye; si no (fixtures, cortes anteriores), se calcula
#' con la edad.
#' @param audit el audit territorial.
#' @param filtro_edad list(min, max) o NULL.
#' @return list(efectiva, fuera, sin_edad, cuenta, observacion).
#' @keywords internal
monitoreo_territorial_filtro_edad_casos <- function(audit, filtro_edad) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  m <- .monitoreo_territorial_mascaras_efectivas(audit)
  if (!n) return(list(efectiva = logical(0), fuera = logical(0), sin_edad = logical(0), cuenta = logical(0), observacion = logical(0)))
  fe <- .mtfe_normalizar(filtro_edad)
  marcada_fuera <- if ("fuera_filtro_edad" %in% names(audit)) audit$fuera_filtro_edad %in% TRUE else rep(FALSE, n)
  marcada_sin <- if ("sin_edad_filtro" %in% names(audit)) audit$sin_edad_filtro %in% TRUE else rep(FALSE, n)
  efectiva <- m$efectiva | marcada_fuera | marcada_sin
  if (is.null(fe)) {
    return(list(efectiva = efectiva, fuera = rep(FALSE, n), sin_edad = rep(FALSE, n), cuenta = efectiva, observacion = m$observacion))
  }
  f <- monitoreo_territorial_filtro_edad_mascara(audit$age %||% rep(NA_real_, n), fe)
  marcado <- "fuera_filtro_edad" %in% names(audit)
  fuera <- efectiva & (marcada_fuera | (!marcado & f$fuera))
  sin_edad <- efectiva & !fuera & (marcada_sin | (!marcado & f$sin_edad))
  list(efectiva = efectiva, fuera = fuera, sin_edad = sin_edad,
       cuenta = efectiva & !fuera & !sin_edad, observacion = m$observacion & !fuera & !sin_edad)
}

.mtfe_rango <- function(fe) {
  if (is.finite(fe$min) && is.finite(fe$max)) return(sprintf("de %d a %d años", fe$min, fe$max))
  if (is.finite(fe$min)) return(sprintf("desde %d años", fe$min))
  sprintf("hasta %d años", fe$max)
}

#' Conteo publicado del filtro de edad (el mismo para el avance general y el tablero de cuotas).
#' @param casos `monitoreo_territorial_filtro_edad_casos()`.
#' @param filtro_edad list(min, max) o NULL.
#' @return list(n, sin_edad, min, max, rotulo, message, aviso_sin_edad).
#' @keywords internal
monitoreo_territorial_filtro_edad_resumen <- function(casos, filtro_edad) {
  fe <- .mtfe_normalizar(filtro_edad)
  n <- as.integer(sum(casos$fuera))
  sin_edad <- if (is.null(fe)) 0L else as.integer(sum(casos$sin_edad))
  list(
    n = n, sin_edad = sin_edad, min = fe$min %||% NA_integer_, max = fe$max %||% NA_integer_,
    rotulo = MONITOREO_TERRITORIAL_ROTULO_NO_ELEGIBLE,
    message = if (n > 0L) sprintf("%d %s fuera del filtro de edad (no %s): no %s en ninguna celda ni en su zona.",
                                  n, if (n == 1L) "encuesta queda" else "encuestas quedan", if (n == 1L) "elegible" else "elegibles",
                                  if (n == 1L) "cuenta" else "cuentan") else "",
    aviso_sin_edad = .mtfe_aviso_sin_edad(sin_edad, fe)
  )
}

.mtfe_aviso_sin_edad <- function(sin_edad, fe) {
  if (is.null(fe) || sin_edad <= 0L) return("")
  sprintf("%d %s sin edad: no %s en su zona hasta que se corrija la edad, porque sin ella no se puede aplicar el filtro %s.",
          sin_edad, if (sin_edad == 1L) "encuesta efectiva" else "encuestas efectivas",
          if (sin_edad == 1L) "cuenta" else "cuentan", .mtfe_rango(fe))
}

#' La clave hermana `sin_edad`: conteo total y por unidad (zona o sede), para que el equipo corrija la edad.
#' @param casos `monitoreo_territorial_filtro_edad_casos()`.
#' @param filtro_edad list(min, max) o NULL.
#' @param unidad id de la unidad de cada caso (NA o "" = sin unidad).
#' @param nombres nombre de cada unidad, nombrado por id.
#' @param tipo "zona" o "sede" por id (opcional).
#' @return list(n, rotulo, message, por_unidad = [{id, nombre, tipo, n}]) o NULL sin filtro.
#' @keywords internal
monitoreo_territorial_sin_edad_resumen <- function(casos, filtro_edad, unidad, nombres = character(0), tipo = character(0)) {
  fe <- .mtfe_normalizar(filtro_edad)
  if (is.null(fe)) return(NULL)
  unidad <- as.character(unidad); unidad[is.na(unidad)] <- ""
  sin <- casos$sin_edad %in% TRUE
  ids <- sort(unique(unidad[sin]))
  por_unidad <- lapply(ids, function(id) {
    nombre <- if (nzchar(id) && id %in% names(nombres) && nzchar(nombres[[id]])) unname(nombres[[id]]) else if (nzchar(id)) id else "Sin zona"
    list(id = if (nzchar(id)) id else NA_character_, nombre = nombre,
         tipo = if (nzchar(id) && id %in% names(tipo)) unname(tipo[[id]]) else if (nzchar(id)) "zona" else "sin_zona",
         n = as.integer(sum(sin & unidad == id)))
  })
  n <- as.integer(sum(sin))
  list(n = n, rotulo = MONITOREO_TERRITORIAL_ROTULO_SIN_EDAD, message = .mtfe_aviso_sin_edad(n, fe), por_unidad = por_unidad)
}

#' Publica `fuera_del_filtro` y `sin_edad` en el avance general y, por distrito, sus conteos (lo llama el motor en
#' una línea).
#' @param advance el avance (`advance` o la lista `district_progress`).
#' @param audit el audit sin anuladas.
#' @param context el contexto territorial.
#' @return el mismo objeto con `fuera_del_filtro` (avance) o `fuera_del_filtro` por distrito (lista de distritos).
#'   Sin filtro declarado, intacto.
#' @keywords internal
monitoreo_territorial_filtro_edad_publicar <- function(advance, audit, context) {
  fe <- monitoreo_territorial_filtro_edad_de(context)
  if (is.null(fe) || !is.list(advance)) return(advance)
  casos <- monitoreo_territorial_filtro_edad_casos(audit, fe)
  ubigeo <- if (is.data.frame(audit) && nrow(audit)) trimws(as.character(audit$ubigeo %||% rep("", nrow(audit)))) else character(0)
  por_distrito <- function(d) {
    if (!is.list(d)) return(d)
    u <- trimws(as.character(d$ubigeo %||% ""))
    d$fuera_del_filtro <- as.integer(sum(casos$fuera & ubigeo == u))
    d$sin_edad <- as.integer(sum(casos$sin_edad & ubigeo == u))
    d
  }
  if (is.null(names(advance))) return(lapply(advance, por_distrito))
  advance$fuera_del_filtro <- monitoreo_territorial_filtro_edad_resumen(casos, fe)
  nombres <- if (is.list(advance$district_progress)) {
    stats::setNames(vapply(advance$district_progress, function(d) .monitoreo_scalar(d$distrito, ""), ""),
                    vapply(advance$district_progress, function(d) .monitoreo_scalar(d$ubigeo, ""), ""))
  } else character(0)
  # En el avance general la unidad es el distrito (ubigeo), no la zona del tablero de cuotas.
  advance$sin_edad <- monitoreo_territorial_sin_edad_resumen(casos, fe, ubigeo, nombres,
                                                            tipo = stats::setNames(rep("distrito", length(unique(ubigeo))), unique(ubigeo)))
  if (is.list(advance$district_progress)) advance$district_progress <- lapply(advance$district_progress, por_distrito)
  advance
}
