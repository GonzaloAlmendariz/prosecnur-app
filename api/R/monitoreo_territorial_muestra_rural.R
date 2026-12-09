# monitoreo_territorial_muestra_rural.R — avance por centro poblado de la muestra rural (ADR 0158 §9).
#
# Cómo llega la muestra a Monitoreo: la lee guardada en el proyecto (clave `hojas_ruta_muestra_rural`), igual que
# Material de campo. No hay un envío aparte porque la muestra rural ya es una foto fija: sólo cambia cuando alguien
# vuelve a pulsar "Calcular" en Hojas de ruta, con su semilla, y entonces Material y Monitoreo leen la misma muestra
# nueva. Un tercer tipo de envío obligaría a mantener dos copias que pueden separarse sin aviso.
#
# Base, grano y denominador:
#   - grano: la encuesta que cuenta en el avance territorial (efectiva de la plataforma, sin anuladas, dentro del
#     filtro de edad del estudio: `monitoreo_territorial_filtro_edad_casos()$cuenta`), la misma base que el avance
#     por cuotas y por UMP;
#   - cada encuesta dice su centro poblado en la columna `_centro_poblado` del mapeo de dimensiones, con el código
#     del Censo 2017 (10 dígitos; un código que perdió el cero inicial se completa);
#   - `meta` de un centro elegido: sus encuestas de la muestra; `efectivas`: encuestas hechas en el centro o en
#     cualquiera de los centros agrupados con él, más las de su reemplazo, que lleva las mismas encuestas
#     (ADR 0158 §6); `cuenta = min(efectivas, meta)`; `falta = max(0, meta - efectivas)`, sin compensar entre centros;
#   - `fuera_de_muestra`: encuestas con un centro del distrito (por código) que no es elegido ni reemplazo.
# Sin la columna atada no hay cifras: `efectivas = NA` y se avisa (nunca 0).

MONITOREO_TERRITORIAL_MUESTRA_RURAL_SCHEMA <- "monitoreo_territorial_muestra_rural_v1"

# Código del Censo 2017 tal como lo deja la base: sin espacios, sin ".0" de una exportación numérica y con el cero
# inicial que pierde una celda leída como número.
.mtmrr_codigo <- function(x) {
  v <- trimws(as.character(x))
  v[is.na(v)] <- ""
  v <- sub("\\.0+$", "", v)
  num <- grepl("^[0-9]{9}$", v)
  v[num] <- paste0("0", v[num])
  v
}

#' La muestra rural, tal como la lee Monitoreo: por distrito, los centros elegidos con su reemplazo.
#' Lo arma el contexto territorial del router; lista vacía sin muestra.
#' @keywords internal
monitoreo_territorial_muestra_rural_contexto <- function(s, fase = NULL) {
  todo <- .hrr_todo(s)
  if (!length(todo$distritos)) return(list())
  mapeo <- tryCatch(monitoreo_territorial_dimensiones_fase(s, .monitoreo_territorial_phase(fase %||% "pilot", "pilot")),
                    error = function(e) list())
  distritos <- lapply(names(todo$distritos), function(ubigeo) {
    m <- todo$distritos[[ubigeo]]
    capa <- tryCatch(hojas_ruta_centros_poblados(ubigeo), error = function(e) list())
    list(ubigeo = ubigeo, distrito = .mtcp_nombre_propio(capa$distrito %||% ""),
         provincia = .mtcp_nombre_propio(capa$provincia %||% ""),
         centros = lapply(m$centros, function(c) list(
           upm = as.character(c$upm), centros = as.character(unlist(c$centros)),
           nombres = vapply(unlist(c$nombres), .mtcp_nombre_propio, ""),
           encuestas = as.integer(c$encuestas %||% 0L), titular = isTRUE(c$titular), cierto = isTRUE(c$cierto),
           reemplazo = as.character(c$reemplazo %||% ""), reemplaza_a = as.character(c$reemplaza_a %||% "")
         )))
  })
  list(distritos = distritos, columna = .monitoreo_scalar(mapeo[["_centro_poblado"]], ""))
}

.mtmrr_aviso <- function(code, message, ...) c(list(level = "warn", code = code, message = message), list(...))

#' Avance por centro poblado de la muestra rural. Puro.
#' @param rural `monitoreo_territorial_muestra_rural_contexto()`.
#' @param audit el audit territorial ya sin anuladas.
#' @param data la base cruda alineada con `audit$row_index`.
#' @param filtro_edad el filtro de edad del estudio (o NULL).
#' @return NULL sin muestra rural; si no, list(schema, disponible, columna, motivo, distritos, total, avisos).
#' @keywords internal
monitoreo_territorial_muestra_rural_avance <- function(rural, audit, data = data.frame(), filtro_edad = NULL) {
  if (!is.list(rural) || !length(rural$distritos)) return(NULL)
  if (!is.data.frame(audit)) audit <- data.frame()
  n <- nrow(audit)
  cuenta <- monitoreo_territorial_filtro_edad_casos(audit, filtro_edad)$cuenta
  col <- .mtcf_columna_operativa("_centro_poblado", list(`_centro_poblado` = rural$columna %||% ""), data, audit)
  disponible <- identical(col$estado, "mapeada")
  centro <- if (disponible) .mtmrr_codigo(col$valores) else rep("", n)
  ubigeo_caso <- trimws(as.character(audit$ubigeo %||% rep("", n)))
  ubigeo_caso[is.na(ubigeo_caso)] <- ""
  avisos <- list()
  if (!disponible) {
    avisos[[1]] <- .mtmrr_aviso("W_MONITOREO_RURAL_SIN_CENTRO",
      if (identical(col$motivo, "columna_ausente"))
        sprintf("La columna del centro poblado (%s) no está en la base: el avance de la muestra rural queda sin cifras.", col$columna)
      else "Falta atar la columna del centro poblado en el mapeo de dimensiones: el avance de la muestra rural queda sin cifras.",
      motivo = col$motivo, columna = col$columna)
  }
  cuenta_en <- function(codigos) if (disponible) as.integer(sum(cuenta & centro %in% codigos)) else NA_integer_
  distritos <- lapply(rural$distritos, function(d) {
    por_upm <- stats::setNames(d$centros, vapply(d$centros, function(c) c$upm, ""))
    titulares <- Filter(function(c) isTRUE(c$titular), d$centros)
    en_muestra <- unique(unlist(lapply(d$centros, function(c) c$centros)))
    filas <- lapply(titulares, function(c) {
      rem <- if (nzchar(c$reemplazo)) por_upm[[c$reemplazo]] else NULL
      en_tit <- cuenta_en(c$centros)
      en_rem <- if (is.null(rem)) (if (disponible) 0L else NA_integer_) else cuenta_en(rem$centros)
      ef <- if (disponible) en_tit + en_rem else NA_integer_
      estado <- if (!disponible) "sin_variable" else if (ef >= c$encuestas) "completo" else if (ef > 0L) "en_curso" else "sin_iniciar"
      list(upm = c$upm, nombres = as.list(c$nombres), cierto = c$cierto, meta = c$encuestas,
           en_titular = en_tit, en_reemplazo = en_rem, efectivas = ef,
           cuenta = if (disponible) as.integer(min(ef, c$encuestas)) else NA_integer_,
           falta = if (disponible) as.integer(max(0L, c$encuestas - ef)) else NA_integer_,
           exceso = if (disponible) as.integer(max(0L, ef - c$encuestas)) else NA_integer_,
           reemplazo = c$reemplazo, reemplazo_nombres = as.list(rem$nombres %||% character(0)),
           usa_reemplazo = isTRUE(en_rem > 0L), en_ambos = isTRUE(en_tit > 0L && en_rem > 0L), estado = estado)
    })
    del_distrito <- disponible & cuenta & nzchar(centro) & (substr(centro, 1L, 6L) == d$ubigeo | ubigeo_caso == d$ubigeo)
    fuera <- if (disponible) as.integer(sum(del_distrito & !centro %in% en_muestra)) else NA_integer_
    meta <- as.integer(sum(vapply(filas, function(f) f$meta, 0L)))
    suma <- function(campo) if (disponible) as.integer(sum(vapply(filas, function(f) f[[campo]], 0L))) else NA_integer_
    estados <- vapply(filas, function(f) f$estado, "")
    list(ubigeo = d$ubigeo, distrito = d$distrito, provincia = d$provincia, centros = filas, meta = meta,
         efectivas = suma("efectivas"), cuenta = suma("cuenta"), falta = suma("falta"),
         completos = as.integer(sum(estados == "completo")), en_curso = as.integer(sum(estados == "en_curso")),
         sin_iniciar = as.integer(sum(estados == "sin_iniciar")), fuera_de_muestra = fuera)
  })
  nombre_de <- function(d) if (nzchar(d$distrito)) d$distrito else d$ubigeo
  for (d in distritos) {
    ambos <- Filter(function(f) isTRUE(f$en_ambos), d$centros)
    if (length(ambos)) {
      avisos[[length(avisos) + 1L]] <- .mtmrr_aviso("W_MONITOREO_RURAL_TITULAR_Y_REEMPLAZO",
        sprintf("%s: %d %s encuestas en el centro elegido y en su reemplazo (%s). El reemplazo entra sólo si el centro elegido no se puede trabajar.",
                nombre_de(d), length(ambos), if (length(ambos) == 1L) "centro tiene" else "centros tienen",
                paste(vapply(utils::head(ambos, 5L), function(f) paste(unlist(f$nombres), collapse = ", "), ""), collapse = "; ")),
        ubigeo = d$ubigeo, n = length(ambos))
    }
    if (isTRUE(d$fuera_de_muestra > 0L)) {
      avisos[[length(avisos) + 1L]] <- .mtmrr_aviso("W_MONITOREO_RURAL_FUERA_DE_MUESTRA",
        sprintf("%s: %d %s en centros poblados que no son elegidos ni reemplazos; no %s al avance de la muestra rural.",
                nombre_de(d), d$fuera_de_muestra, if (d$fuera_de_muestra == 1L) "encuesta" else "encuestas",
                if (d$fuera_de_muestra == 1L) "suma" else "suman"),
        ubigeo = d$ubigeo, n = d$fuera_de_muestra)
    }
  }
  suma_d <- function(campo) {
    v <- vapply(distritos, function(d) as.numeric(d[[campo]] %||% NA_real_), 0)
    if (anyNA(v)) NA_integer_ else as.integer(sum(v))
  }
  list(
    schema = MONITOREO_TERRITORIAL_MUESTRA_RURAL_SCHEMA,
    disponible = disponible, columna = col$columna, motivo = col$motivo,
    distritos = distritos,
    total = list(meta = suma_d("meta"), efectivas = suma_d("efectivas"), cuenta = suma_d("cuenta"), falta = suma_d("falta"),
                 centros = as.integer(sum(vapply(distritos, function(d) length(d$centros), 0L))),
                 completos = suma_d("completos"), fuera_de_muestra = suma_d("fuera_de_muestra")),
    avisos = avisos
  )
}

#' Lo que llama el motor (una línea en monitoreo_engine.R): el avance rural del tablero, o NULL sin muestra.
#' @keywords internal
monitoreo_territorial_muestra_rural_tablero <- function(context, audit, data = data.frame()) {
  rural <- if (is.list(context)) context$muestra_rural else NULL
  if (!is.list(rural) || !length(rural$distritos)) return(NULL)
  monitoreo_territorial_muestra_rural_avance(rural, audit, data, monitoreo_territorial_filtro_edad_de(context))
}
