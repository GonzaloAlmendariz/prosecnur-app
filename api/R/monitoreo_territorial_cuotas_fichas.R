# monitoreo_territorial_cuotas_fichas.R — avance por ficha y consumo del tope por centro poblado
# (ADR 0147 §6 y §11).
#
# Ficha: metas fijas por celda (las dimensiones que van dentro de la ficha) más su estrato (las que no). Una
# encuesta pertenece a la ficha cuyo número trae en la columna `_ficha` del mapeo de dimensiones; dentro de la
# ficha cuenta en la meta cuya celda y estrato casan por código.
#   - grano: la encuesta efectiva dentro del filtro de edad;
#   - `efectivas` de una meta: encuestas de la ficha en esa celda; `cuenta = min(efectivas, meta)`: el
#     excedente no suma al avance de la ficha (`excedente` aparte);
#   - la ficha se cierra sólo con todas sus metas completas.
# Sin la columna `_ficha` no hay avance por ficha: las metas salen con `efectivas = NA` y se avisa.
#
# Tope por centro poblado: en un área de centros poblados, cada encuesta dice su centro en la columna
# `_centro_poblado`. Las encuestas del área son las de sus fichas (si se conoce la ficha) o, sin ella, las de la
# sede cuyo centro está en la lista. Una encuesta del área sin centro se avisa: no se descuenta de ningún tope.

.mtcf_num <- function(x) {
  v <- trimws(as.character(x)); v[is.na(v)] <- ""
  out <- rep(NA_integer_, length(v))
  ok <- grepl("^[0-9]+(\\.0+)?$", v)
  out[ok] <- as.integer(as.numeric(v[ok]))
  out
}

# La columna operativa `clave` del mapeo, alineada con el audit; NULL si no está o la base no la trae.
.mtcf_columna_operativa <- function(clave, mapeo, data, audit) {
  asignada <- .monitoreo_scalar(mapeo[[clave]], "")
  if (!nzchar(asignada)) return(list(estado = "sin_variable", motivo = "sin_mapear", columna = "", valores = NULL))
  col <- .mtcd_resolver(data, asignada)
  if (!nzchar(col)) return(list(estado = "sin_variable", motivo = "columna_ausente", columna = asignada, valores = NULL))
  list(estado = "mapeada", motivo = "", columna = col, valores = .mtcd_columna(data, col, audit))
}

# Una meta de la ficha: la celda completa es la meta más el estrato.
.mtcf_meta <- function(mt, f, en_f, lect, dims) {
  celda <- c(lapply(mt$celda, as.character), lapply(f$estrato %||% list(), as.character))
  meta <- as.integer(mt$n %||% 0L)
  casa <- if (is.null(en_f)) NULL else .mtcd_casa(celda, lect, en_f)
  ef <- if (is.null(casa)) NA_integer_ else as.integer(sum(casa))
  list(celda = lapply(mt$celda, as.character), rotulo = collection_territorial_cuotas_rotulo(mt$celda, dims), meta = meta,
       efectivas = ef,
       cuenta = if (is.na(ef)) NA_integer_ else as.integer(min(ef, meta)),
       excedente = if (is.na(ef)) NA_integer_ else as.integer(max(0L, ef - meta)),
       falta = if (is.na(ef)) NA_integer_ else as.integer(max(0L, meta - ef)),
       completa = if (is.na(ef)) NA else ef >= meta,
       mascara = casa)
}

# Quién llegó a una ficha: código y encuestas que cuentan, de más a menos. Una encuesta sin código no es una segunda
# persona: va aparte en `sin_codigo` de la ficha (.mtcf_sin_codigo) y no dispara el aviso de varias personas.
.mtcf_personas <- function(cs, en_f) {
  cod <- as.character(cs$codigo %||% character(0)); cod[is.na(cod)] <- ""
  con <- en_f & nzchar(trimws(cod))
  if (!any(con)) return(list())
  t <- sort(table(cod[con]), decreasing = TRUE)
  lapply(seq_along(t), function(i) list(codigo = names(t)[[i]], encuestas = as.integer(t[[i]])))
}

.mtcf_sin_codigo <- function(cs, en_f) {
  cod <- as.character(cs$codigo %||% character(0)); cod[is.na(cod)] <- ""
  as.integer(sum(en_f & !nzchar(trimws(cod))))
}

#' Avance por ficha (ADR 0147 §6). Puro.
#' @return list(resumen = NULL si el envío no trae fichas, o `{disponible, columna, items, total, completas,
#'   en_curso, sin_iniciar, sin_ficha}`; avisos; ficha_de = número de ficha por caso o NULL).
#' @keywords internal
monitoreo_territorial_cuotas_fichas <- function(canon, lect, cs, audit, data, mapeo, asignacion = list()) {
  fichas <- Filter(is.list, canon$fichas %||% list())
  if (!length(fichas)) return(list(resumen = NULL, avisos = list(), ficha_de = NULL))
  col <- .mtcf_columna_operativa("_ficha", mapeo, data, audit)
  disponible <- identical(col$estado, "mapeada")
  num <- if (disponible) .mtcf_num(col$valores) else NULL
  codigo_de <- list()
  for (a in asignacion) codigo_de[[.monitoreo_scalar(a$id_manzana %||% a$id_zona, "")]] <- .monitoreo_scalar(a$codigo, "")
  umps <- vapply(fichas, function(f) .hojas_ruta_envio_int(f$ump), 0L)
  avisos <- list()
  items <- lapply(fichas, function(f) {
    ump <- .hojas_ruta_envio_int(f$ump)
    en_f <- if (disponible) cs$en_filtro & !is.na(num) & num == ump else NULL
    metas <- lapply(Filter(is.list, f$metas %||% list()), .mtcf_meta, f = f, en_f = en_f, lect = lect, dims = canon$dimensiones)
    en_metas <- if (disponible) Reduce(`|`, lapply(metas, function(m) m$mascara %||% rep(FALSE, cs$n)), rep(FALSE, cs$n)) else NULL
    metas <- lapply(metas, function(m) { m$mascara <- NULL; m })
    meta <- as.integer(sum(vapply(metas, function(m) m$meta, 0L)))
    avance <- .mtcd_suma(metas, "cuenta")
    completa <- if (!disponible || anyNA(vapply(metas, function(m) m$completa, NA))) NA else length(metas) > 0L && all(vapply(metas, function(m) m$completa, TRUE))
    id <- collection_territorial_ficha_id(ump)
    personas <- if (disponible) .mtcf_personas(cs, en_f) else list()
    list(
      id = id, ump = ump, sede = f$sede %||% NA_character_, zona_o_area = as.character(f$zona_o_area %||% ""),
      estrato = f$estrato %||% list(), estrato_rotulo = collection_territorial_cuotas_rotulo(f$estrato %||% list(), canon$dimensiones),
      rango_encuestas = f$rango_encuestas, area_asignada = f$area_asignada %||% list(), tope_por_punto = f$tope_por_punto,
      encuestador = codigo_de[[id]] %||% "",
      # ADR 0149 §6: una ficha es de un solo encuestador; quienes llegaron se publican y la segunda persona se avisa.
      llegaron = personas,
      varias_personas = length(personas) > 1L,
      sin_codigo = if (disponible) .mtcf_sin_codigo(cs, en_f) else NA_integer_,
      metas = metas, meta = meta, avance = avance,
      excedente = .mtcd_suma(metas, "excedente"), falta = .mtcd_suma(metas, "falta"),
      efectivas = if (disponible) as.integer(sum(en_f)) else NA_integer_,
      fuera_de_celda = if (disponible) as.integer(sum(en_f & !en_metas)) else NA_integer_,
      completa = completa,
      estado = if (!disponible) "sin_variable" else if (isTRUE(completa)) "completa" else if (isTRUE(sum(en_f) > 0L)) "en_curso" else "sin_iniciar"
    )
  })
  sin_ficha <- NA_integer_
  if (!disponible) {
    avisos[[1]] <- .mtcd_aviso("W_MONITOREO_CUOTA_FICHA_SIN_VARIABLE",
      if (identical(col$motivo, "columna_ausente"))
        sprintf("La columna de la ficha (%s) no está en la base: el avance por ficha queda sin cifras hasta corregir el mapeo.", col$columna)
      else "Falta atar la columna del número de ficha en el mapeo de dimensiones: el avance por ficha queda sin cifras.",
      motivo = col$motivo, columna = col$columna)
  } else {
    huerf <- cs$en_filtro & !is.na(cs$unidad) & (is.na(num) | !num %in% umps)
    sin_ficha <- as.integer(sum(huerf))
    if (sin_ficha > 0L) {
      vals <- utils::head(sort(table(ifelse(nzchar(trimws(col$valores[huerf])), trimws(col$valores[huerf]), "(vacío)")), decreasing = TRUE), 5L)
      avisos[[1]] <- .mtcd_aviso("W_MONITOREO_CUOTA_SIN_FICHA",
        sprintf("%d %s sin ficha: el número no es el de una ficha del envío (%s). Cuentan en su zona, no en una ficha.",
                sin_ficha, if (sin_ficha == 1L) "encuesta queda" else "encuestas quedan",
                paste(sprintf("\"%s\": %d", names(vals), as.integer(vals)), collapse = ", ")),
        n = sin_ficha)
    }
  }
  varias <- Filter(function(x) isTRUE(x$varias_personas), items)
  if (length(varias)) {
    avisos[[length(avisos) + 1L]] <- .mtcd_aviso("W_MONITOREO_CUOTA_FICHA_VARIAS_PERSONAS",
      sprintf("%d %s de más de un encuestador (%s): una ficha es el recorrido de una sola persona.",
              length(varias), if (length(varias) == 1L) "ficha trae encuestas" else "fichas traen encuestas",
              paste(vapply(utils::head(varias, 5L), function(x) sprintf("%s: %s", x$id, paste(vapply(x$llegaron, function(p) p$codigo, ""), collapse = ", ")), ""), collapse = "; ")),
      n = length(varias), fichas = lapply(varias, function(x) x$id))
  }
  estados <- vapply(items, function(x) x$estado, "")
  list(
    resumen = list(disponible = disponible, columna = col$columna, items = items, total = length(items),
                   completas = as.integer(sum(estados == "completa")), en_curso = as.integer(sum(estados == "en_curso")),
                   sin_iniciar = as.integer(sum(estados == "sin_iniciar")), sin_ficha = sin_ficha),
    avisos = avisos,
    ficha_de = num
  )
}

# Las áreas de centros poblados de las sedes del envío.
.mtcf_areas <- function(canon) {
  out <- list()
  for (s in canon$sedes %||% list()) for (a in s$ambitos %||% list()) {
    if (identical(a$tipo, "area")) out[[length(out) + 1L]] <- list(sede = s$id, area = a)
  }
  out
}

#' Consumo del tope por centro poblado (ADR 0147 §11). Puro.
#' @param fichas el resultado de `monitoreo_territorial_cuotas_fichas()` (para saber qué encuesta es de qué ficha).
#' @return list(areas, avisos); `areas` vacía si el envío no tiene áreas de centros poblados.
#' @keywords internal
monitoreo_territorial_cuotas_topes <- function(canon, cs, audit, data, mapeo, fichas = list()) {
  areas <- .mtcf_areas(canon)
  if (!length(areas)) return(list(areas = list(), avisos = list()))
  col <- .mtcf_columna_operativa("_centro_poblado", mapeo, data, audit)
  disponible <- identical(col$estado, "mapeada")
  centro <- if (disponible) .mtcd_norm(col$valores) else NULL
  num <- fichas$ficha_de
  avisos <- list()
  ids_sede <- vapply(canon$unidades, function(u) u$id, "")
  out <- lapply(areas, function(x) {
    a <- x$area
    tope <- suppressWarnings(as.integer(a$tope_por_punto))
    centros <- a$centros_poblados %||% list()
    codigos <- .mtcd_norm(vapply(centros, function(cp) as.character(cp$codigo), ""))
    nombres <- .mtcd_norm(vapply(centros, function(cp) as.character(cp$nombre %||% ""), ""))
    umps_area <- vapply(Filter(function(f) identical(as.character(f$zona_o_area %||% ""), a$id) && identical(f$sede %||% "", x$sede),
                               canon$fichas %||% list()), function(f) .hojas_ruta_envio_int(f$ump), 0L)
    i_sede <- match(x$sede, ids_sede)
    en_sede <- if (is.na(i_sede)) rep(FALSE, cs$n) else cs$en_filtro & cs$unidad %in% i_sede
    por_ficha <- !is.null(num) && length(umps_area)
    del_area <- if (por_ficha) cs$en_filtro & !is.na(num) & num %in% umps_area
                else if (disponible) en_sede & centro %in% codigos else rep(FALSE, cs$n)
    nombre <- if (nzchar(a$nombre %||% "")) a$nombre else a$id
    filas <- lapply(seq_along(centros), function(j) {
      ef <- if (disponible) as.integer(sum(del_area & centro == codigos[[j]])) else NA_integer_
      list(codigo = centros[[j]]$codigo, nombre = centros[[j]]$nombre %||% "", tope = tope, efectivas = ef,
           exceso = if (is.na(ef)) NA_integer_ else as.integer(max(0L, ef - tope)),
           disponibles = if (is.na(ef)) NA_integer_ else as.integer(max(0L, tope - ef)),
           estado = if (is.na(ef)) "sin_variable" else if (ef > tope) "excede" else if (ef == tope) "en_tope" else "disponible")
    })
    sin_centro <- if (disponible) as.integer(sum(del_area & !nzchar(centro))) else NA_integer_
    fuera <- if (disponible) del_area & nzchar(centro) & !centro %in% codigos else rep(FALSE, cs$n)
    con_nombre <- if (disponible) as.integer(sum(fuera & centro %in% nombres)) else 0L
    if (!disponible) {
      avisos[[length(avisos) + 1L]] <<- .mtcd_aviso("W_MONITOREO_CUOTA_TOPE_SIN_CENTRO",
        sprintf("Falta atar la columna del centro poblado: el consumo del tope de %s queda sin cifras (no se cuenta como 0).", nombre),
        sede = x$sede, ambito = a$id, motivo = col$motivo)
    } else if (sin_centro > 0L) {
      avisos[[length(avisos) + 1L]] <<- .mtcd_aviso("W_MONITOREO_CUOTA_TOPE_SIN_CENTRO",
        sprintf("%d %s de %s sin centro poblado: no se %s de ningún tope.", sin_centro,
                if (sin_centro == 1L) "encuesta" else "encuestas", nombre, if (sin_centro == 1L) "descuenta" else "descuentan"),
        sede = x$sede, ambito = a$id, n = sin_centro)
    }
    if (con_nombre > 0L) {
      avisos[[length(avisos) + 1L]] <<- .mtcd_aviso("W_MONITOREO_CUOTA_BASE_CON_ETIQUETAS",
        sprintf("La columna del centro poblado trae nombres en lugar de códigos en %s (%d %s): exporta la base con los valores.",
                nombre, con_nombre, if (con_nombre == 1L) "encuesta" else "encuestas"),
        sede = x$sede, ambito = a$id, n = con_nombre)
    }
    list(sede = x$sede, ambito = a$id, nombre = nombre, tope_por_punto = tope, disponible = disponible,
         por_ficha = por_ficha, centros = filas, sin_centro = sin_centro,
         fuera_de_lista = as.integer(sum(fuera)),
         excedidos = as.integer(sum(vapply(filas, function(f) identical(f$estado, "excede"), TRUE))))
  })
  list(areas = out, avisos = avisos)
}
