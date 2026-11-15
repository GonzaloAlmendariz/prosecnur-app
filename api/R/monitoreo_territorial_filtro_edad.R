# monitoreo_territorial_filtro_edad.R — el filtro de edad del envío en el avance territorial (ADR 0147 §10).
#
# Pregunta única: ¿esta encuesta efectiva cuenta para la meta de su zona según el envío? Un envío por cuotas con
# dimensiones declaradas puede traer `filtro_edad = {min, max}`; el caso fuera de ese rango no cuenta en ninguna
# celda ni en las efectivas de su zona (decisión de Gonzalo: "Tampoco cuenta en la zona"). Antes sólo lo aplicaba
# el tablero de cuotas (Faltante) y el avance general no: Resumen decía "225 / 200" y Faltante "35 de 200" para
# la misma zona (checklist de zonas, Z21).
#
# Dónde se aplica: el motor (`monitoreo_territorial_reportes`, monitoreo_engine.R) llama una vez a
# `monitoreo_territorial_filtro_edad_aplicar()` sobre el audit recién armado. Igual que el menor de edad, el caso
# fuera del filtro deja de ser efectiva para el avance (`advance_valid = FALSE`, incidencia `fuera_filtro_edad`)
# y queda marcado en la columna `fuera_filtro_edad`; así lo leen igual la cabecera, los distritos, el ritmo
# diario, el equipo, la hoja del cliente, el PDF y el tablero de cuotas, que lee la marca con
# `monitoreo_territorial_filtro_edad_casos()`.
#
# Base, grano y denominador:
#   - grano: la encuesta del audit territorial (antes de quitar las anuladas; el conteo publicado es sin anuladas);
#   - `fuera_del_filtro$n`: encuestas que pasaban el criterio de efectiva y cuya edad queda fuera del rango; es
#     un subconjunto de `no_validas`, como el menor de edad;
#   - `fuera_del_filtro$sin_edad`: efectivas sin edad legible. Cuentan en su zona (sin edad no se puede decir que
#     estén fuera) y se avisan con su conteo, nunca se descartan en silencio.
# Envío heredado o sin `filtro_edad`: nada cambia (la función devuelve el audit intacto).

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
#' Lee el audit tal como llegue: si el motor ya aplicó el filtro (columna `fuera_filtro_edad`), la marca manda y la
#' efectiva antes del filtro se reconstruye; si no (fixtures, cortes anteriores), se calcula con la edad.
#' @param audit el audit territorial.
#' @param filtro_edad list(min, max) o NULL.
#' @return list(efectiva, fuera, sin_edad, cuenta, observacion).
#' @keywords internal
monitoreo_territorial_filtro_edad_casos <- function(audit, filtro_edad) {
  n <- if (is.data.frame(audit)) nrow(audit) else 0L
  m <- .monitoreo_territorial_mascaras_efectivas(audit)
  if (!n) return(list(efectiva = logical(0), fuera = logical(0), sin_edad = logical(0), cuenta = logical(0), observacion = logical(0)))
  marcada <- if ("fuera_filtro_edad" %in% names(audit)) audit$fuera_filtro_edad %in% TRUE else rep(FALSE, n)
  efectiva <- m$efectiva | marcada
  f <- monitoreo_territorial_filtro_edad_mascara(audit$age %||% rep(NA_real_, n), filtro_edad)
  fuera <- efectiva & (marcada | f$fuera)
  list(efectiva = efectiva, fuera = fuera, sin_edad = efectiva & !fuera & f$sin_edad,
       cuenta = efectiva & !fuera, observacion = m$observacion & !fuera)
}

#' Aplica el filtro de edad del envío al audit territorial (lo llama el motor en una línea).
#' @param audit el audit recién armado (`advance_valid`, `age`, estados e `issues`).
#' @param context el contexto territorial.
#' @return el audit; con filtro, la columna `fuera_filtro_edad` y los casos fuera del filtro sin contar.
#' @keywords internal
monitoreo_territorial_filtro_edad_aplicar <- function(audit, context) {
  fe <- monitoreo_territorial_filtro_edad_de(context)
  if (is.null(fe) || !is.data.frame(audit) || !nrow(audit) || !"advance_valid" %in% names(audit)) return(audit)
  fuera <- (audit$advance_valid %in% TRUE) & monitoreo_territorial_filtro_edad_mascara(audit$age, fe)$fuera
  audit$fuera_filtro_edad <- fuera
  if (!any(fuera)) return(audit)
  audit$advance_valid[fuera] <- FALSE
  if ("advance_status" %in% names(audit)) audit$advance_status[fuera] <- "no_defendible"
  if ("validation_status" %in% names(audit)) audit$validation_status[fuera] <- "no_defendible"
  if ("observation_status" %in% names(audit)) audit$observation_status[fuera] <- "no_valida"
  if ("issues" %in% names(audit)) {
    previas <- as.character(audit$issues[fuera]); previas[is.na(previas)] <- ""
    audit$issues[fuera] <- ifelse(nzchar(previas), paste(previas, "fuera_filtro_edad", sep = ";"), "fuera_filtro_edad")
  }
  audit
}

.mtfe_rango <- function(fe) {
  if (is.finite(fe$min) && is.finite(fe$max)) return(sprintf("de %d a %d años", fe$min, fe$max))
  if (is.finite(fe$min)) return(sprintf("desde %d años", fe$min))
  sprintf("hasta %d años", fe$max)
}

#' Conteo publicado del filtro de edad (el mismo para el avance general y el tablero de cuotas).
#' @param casos `monitoreo_territorial_filtro_edad_casos()`.
#' @param filtro_edad list(min, max) o NULL.
#' @return list(n, sin_edad, min, max, message, aviso_sin_edad).
#' @keywords internal
monitoreo_territorial_filtro_edad_resumen <- function(casos, filtro_edad) {
  fe <- .mtfe_normalizar(filtro_edad)
  n <- as.integer(sum(casos$fuera))
  sin_edad <- if (is.null(fe)) 0L else as.integer(sum(casos$sin_edad))
  list(
    n = n, sin_edad = sin_edad, min = fe$min %||% NA_integer_, max = fe$max %||% NA_integer_,
    message = if (n > 0L) sprintf("%d %s fuera del filtro de edad: no %s en ninguna celda ni en su zona.",
                                  n, if (n == 1L) "encuesta queda" else "encuestas quedan", if (n == 1L) "cuenta" else "cuentan") else "",
    aviso_sin_edad = if (sin_edad > 0L) sprintf("%d %s sin edad: %s en su zona porque sin la edad no se puede aplicar el filtro %s.",
                                                sin_edad, if (sin_edad == 1L) "encuesta efectiva" else "encuestas efectivas",
                                                if (sin_edad == 1L) "cuenta" else "cuentan", .mtfe_rango(fe)) else ""
  )
}

#' Publica `fuera_del_filtro` en el avance general y, por distrito, su conteo (lo llama el motor en una línea).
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
    d
  }
  if (is.null(names(advance))) return(lapply(advance, por_distrito))
  advance$fuera_del_filtro <- monitoreo_territorial_filtro_edad_resumen(casos, fe)
  if (is.list(advance$district_progress)) advance$district_progress <- lapply(advance$district_progress, por_distrito)
  advance
}
