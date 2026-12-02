# =============================================================================
# Monitoreo › Avance › Por segmento: el avance de cada público partido por una
# columna de su marco (departamento, familia de puestos, unidad, cohorte…).
#
# Dos piezas:
#
#   1. El estado de cada persona del marco (completa, parcial, rechazo, sin
#      respuesta) se calcula UNA vez, al armar el corte, con el mismo cruce que
#      da el avance por público (`case_rollup`). Viaja en el modelo del cliente
#      como `estado_marco` y no sale al navegador
#      (`.monitoreo_sin_estado_marco`). Sin esto, cada corte nuevo exigía
#      rehacer el cruce, que con las 45 120 personas de Acreditación
#      Institucional PUCP 2026 tarda 3.6 min.
#
#   2. Un corte es una columna del marco de un público. Con el estado ya
#      calculado, la tabla de un corte es un conteo por categoría: sale en
#      milisegundos para cualquier columna, sin declarar nada antes.
#
# CONFIDENCIALIDAD. Una categoría con menos de `min_celda` personas en el marco
# (5 por defecto) no se publica sola: se suma a "Otras unidades" u "Otras
# categorías", para que nadie pueda saber quién respondió. Si lo agrupado no
# llega al mínimo, se le suma la categoría publicable más chica, y así hasta
# llegar. Las tablas nunca llevan detalle por persona.
#
# Nada se codifica para un estudio: el público y la columna son los del marco.
# =============================================================================

.MPSEG_MIN_CELDA <- 5L
# "Unidad" de Administrativos tiene 412 valores: es un corte real del estudio.
.MPSEG_MAX_CATEGORIAS <- 600L
.MPSEG_ESTADOS <- c("completa", "parcial", "rechazo", "sin_respuesta")

# --- 1. Estado de cada persona del marco -------------------------------------

# Índice del `case_rollup` por actor y llave: devuelve, para una persona de la
# base, la fila del rollup que la representa (la que cuenta en el avance antes
# que las demás). Es el emparejamiento que usaba la distribución por variable
# de control; vive aquí para que ella y los segmentos lean lo mismo.
.monitoreo_marco_indice_rollup <- function(rollup) {
  rollup_actor_key <- vapply(as.character(rollup$actor %||% ""), .monitoreo_report_unit_key, character(1))
  rollup_case_key <- trimws(as.character(rollup$case_key %||% ""))
  rollup_base_record <- trimws(as.character(rollup$base_record %||% ""))
  rollup_lookup <- c(
    paste(rollup_actor_key, "case", rollup_case_key, sep = "\r"),
    paste(rollup_actor_key, "record", rollup_base_record, sep = "\r")
  )
  rollup_rows <- c(seq_len(nrow(rollup)), seq_len(nrow(rollup)))
  rollup_positions <- list2env(split(seq_along(rollup_lookup), rollup_lookup), hash = TRUE, parent = emptyenv())
  rollup_rank <- function(idx) {
    advancement <- as.character(rollup$advancement[idx] %||% "")
    state <- .monitoreo_text_key(rollup$platform_state[idx] %||% "")
    if (advancement %in% c("effective", "included_review")) return(4L)
    if (identical(advancement, "partial")) return(3L)
    if (identical(advancement, "refusal")) return(2L)
    if (state %in% c("completa", "parcial", "rechazo")) return(1L)
    0L
  }
  function(actor, case_key, base_record) {
    actor_key <- .monitoreo_report_unit_key(actor)
    keys <- c(
      paste(actor_key, "case", trimws(as.character(case_key)), sep = "\r"),
      paste(actor_key, "record", trimws(as.character(base_record)), sep = "\r")
    )
    keys <- unique(keys[nzchar(sub("^[^\r]+\r[^\r]+\r", "", keys))])
    idx <- rollup_rows[sort(unlist(mget(keys, envir = rollup_positions, ifnotfound = list(NULL)), use.names = FALSE))]
    if (!length(idx)) return(NA_integer_)
    counts <- vapply(rollup$counts_in_advance[idx] %||% rep(FALSE, length(idx)), .monitoreo_bool, logical(1), default = FALSE)
    ranks <- vapply(idx, rollup_rank, integer(1))
    idx[order(counts, ranks, decreasing = TRUE)[[1L]]]
  }
}

# El rollup como data.frame; vacío con sus columnas si no hay.
.monitoreo_marco_rollup_df <- function(case_rollup, data = NULL, profile = list()) {
  rollup <- .monitoreo_workbook_df(case_rollup %||% list())
  if (!nrow(rollup) && is.data.frame(data) && nrow(data)) rollup <- .monitoreo_acreditacion_case_rollup_df(data, profile)
  if (!nrow(rollup)) {
    rollup <- data.frame(
      actor = character(), case_key = character(), base_record = character(),
      platform_state = character(), advancement = character(), counts_in_advance = logical(),
      stringsAsFactors = FALSE
    )
  }
  rollup
}

# Las personas del marco de un público y en qué quedó cada una. NULL si el
# público no tiene base.
.monitoreo_marco_estado_unidad <- function(data, unit, profile, match_row, rollup) {
  universe_mask <- .monitoreo_report_unit_mask(data, unit, roles = "universo")
  barrido_mask <- .monitoreo_report_unit_mask(data, unit, roles = "barrido")
  base_mask <- if (any(universe_mask, na.rm = TRUE)) universe_mask else barrido_mask
  if (!any(base_mask, na.rm = TRUE)) return(NULL)

  base <- data[base_mask, , drop = FALSE]
  base_idx <- which(base_mask)
  base_details <- .monitoreo_report_key_details(base, profile, "universo")
  base_ids <- .monitoreo_report_first_values(base, c(
    "CodPulso", "Cod Pulso", "Cód Pulso", "Codigo Pulso", "Código Pulso", "Código PUCP", "Codigo PUCP",
    "Código", "Codigo", "ID", "id", "correo", "email", "E-mail", "CORREO PUCP",
    "Nombre", "Nombres", "Apellidos"
  ))
  missing_ids <- !nzchar(trimws(base_ids)) | is.na(base_ids)
  base_ids[missing_ids] <- paste0("Fila base ", base_idx[missing_ids])
  base_case_keys <- vapply(seq_along(base_details), function(i) {
    .monitoreo_publication_accreditation_actor_advance_case_key(base_details[[i]], base_idx[[i]], base_ids[[i]])
  }, character(1))
  base_actors <- .monitoreo_report_trace_actor_values(base, profile)
  matched_rows <- vapply(seq_along(base_case_keys), function(i) {
    match_row(base_actors[[i]], base_case_keys[[i]], base_ids[[i]])
  }, integer(1))
  matched <- !is.na(matched_rows)
  matched_advancement <- rep("pending", length(matched_rows))
  matched_advancement[matched] <- as.character(rollup$advancement[matched_rows[matched]] %||% "")
  matched_counts <- rep(FALSE, length(matched_rows))
  matched_counts[matched] <- vapply(rollup$counts_in_advance[matched_rows[matched]] %||% rep(FALSE, sum(matched)), .monitoreo_bool, logical(1), default = FALSE)
  is_phone_profile <- identical((monitoreo_normalize_profile(profile)$family %||% ""), "telefonico")
  efectiva <- if (isTRUE(is_phone_profile)) matched_counts else matched_advancement %in% c("effective", "included_review")
  parcial <- !efectiva & matched_advancement == "partial"
  rechazo <- !efectiva & !parcial & matched_advancement == "refusal"
  list(base = base, base_idx = base_idx, efectiva = efectiva, parcial = parcial, rechazo = rechazo)
}

#' Estado de cada persona del marco, por público.
#'
#' Una fila por persona: `actor`, `fuente` (`.source_id`), `orden` (posición de
#' la fila dentro de su fuente) y `estado`. La fuente y el orden ubican la fila
#' en el snapshot sin depender de que el filtro de recopiladores desactivados
#' haya quitado respuestas: ese filtro nunca toca filas del universo.
#' @keywords internal
.monitoreo_marco_estado_df <- function(data, profile = list(), case_rollup = NULL) {
  vacio <- data.frame(actor = character(), fuente = character(), orden = integer(), estado = character(),
                      stringsAsFactors = FALSE)
  if (!is.data.frame(data) || !nrow(data)) return(vacio)
  units <- .monitoreo_report_units(profile, data)
  if (!length(units)) return(vacio)
  rollup <- .monitoreo_marco_rollup_df(case_rollup, data, profile)
  match_row <- .monitoreo_marco_indice_rollup(rollup)
  fuente <- as.character(data$.source_id %||% rep("", nrow(data)))
  orden <- stats::ave(seq_len(nrow(data)), fuente, FUN = seq_along)
  partes <- list()
  for (unit in units) {
    st <- .monitoreo_marco_estado_unidad(data, unit, profile, match_row, rollup)
    if (is.null(st)) next
    estado <- ifelse(st$efectiva, "completa", ifelse(st$parcial, "parcial", ifelse(st$rechazo, "rechazo", "sin_respuesta")))
    partes[[length(partes) + 1L]] <- data.frame(
      actor = rep(as.character(unit$label), length(st$base_idx)),
      fuente = fuente[st$base_idx],
      orden = as.integer(orden[st$base_idx]),
      estado = estado,
      stringsAsFactors = FALSE
    )
  }
  if (!length(partes)) return(vacio)
  out <- do.call(rbind, partes)
  rownames(out) <- NULL
  out
}

# El estado por persona es del servidor: ni el tablero ni el modo público lo
# mandan al navegador.
.monitoreo_sin_estado_marco <- function(reports) {
  if (is.list(reports) && is.list(reports$client_report)) reports$client_report$estado_marco <- NULL
  reports
}

# --- 2. El marco con su estado ----------------------------------------------

#' Une el estado por persona con las columnas del marco.
#'
#' Devuelve el data.frame de las filas del marco con `.mpseg_actor` y
#' `.mpseg_estado`, o NULL si el estado no corresponde a este snapshot (alguna
#' persona no se encuentra): un corte viejo no se mezcla con datos nuevos.
#' @keywords internal
monitoreo_segmentos_marco <- function(data, estado_marco) {
  estado <- .monitoreo_workbook_df(estado_marco %||% list())
  if (!is.data.frame(data) || !nrow(data) || !nrow(estado)) return(NULL)
  fuente <- as.character(data$.source_id %||% rep("", nrow(data)))
  orden <- stats::ave(seq_len(nrow(data)), fuente, FUN = seq_along)
  idx <- match(paste(estado$fuente, estado$orden, sep = "\r"), paste(fuente, orden, sep = "\r"))
  if (anyNA(idx)) return(NULL)
  filas <- data[idx, , drop = FALSE]
  filas$.mpseg_actor <- as.character(estado$actor)
  filas$.mpseg_estado <- as.character(estado$estado)
  rownames(filas) <- NULL
  filas
}

#' Columnas del marco de un público que sirven de corte.
#'
#' Entre 2 y `.MPSEG_MAX_CATEGORIAS` valores distintos, sin identificadores ni
#' columnas técnicas (la misma regla que las cuotas).
#' @keywords internal
monitoreo_segmentos_columnas <- function(filas) {
  .mcu_variables(filas[, !names(filas) %in% c(".mpseg_actor", ".mpseg_estado"), drop = FALSE],
                 max_categorias = .MPSEG_MAX_CATEGORIAS)
}

# "Otras unidades" si la columna habla de unidades; si no, "Otras categorías".
.mpseg_rotulo_otras <- function(variable) {
  if (grepl("unidad", .monitoreo_text_key(variable), fixed = TRUE)) "Otras unidades" else "Otras categorías"
}

# Valores que se leen como años o ciclos ("2021", "2021-1"): se ordenan por el
# valor y no por tamaño.
.mpseg_parece_tiempo <- function(x) {
  x <- x[x != .MCU_SIN_DATO]
  length(x) > 0L && all(grepl("^(19|20)\\d{2}([-/ ]?[0-9IVX]+)?$", x))
}

#' Tabla de un corte: marco, completas, parciales, sin respuesta y % de completas.
#'
#' `valores` es la columna del corte y `estados` el estado de cada persona, en
#' el mismo orden. Las categorías con menos de `min_celda` personas se agrupan
#' (ver la cabecera del archivo). `agrupa` dice cuántas categorías del marco
#' resume cada fila: 1 en las publicadas tal cual.
#' @keywords internal
monitoreo_segmentos_tabla <- function(valores, estados, min_celda = .MPSEG_MIN_CELDA, rotulo_otras = "Otras categorías") {
  categoria <- .mcu_texto(valores)
  estados <- as.character(estados)
  min_celda <- suppressWarnings(as.integer(min_celda)[1])
  # 0 apaga la agrupación: el estudio decide si publica cada categoría tal cual.
  if (!length(min_celda) || is.na(min_celda) || min_celda < 0L) min_celda <- .MPSEG_MIN_CELDA
  vacia <- data.frame(segmento = character(), marco = integer(), completas = integer(), parciales = integer(),
                      sin_respuesta = integer(), pct_completas = numeric(), agrupa = integer(), stringsAsFactors = FALSE)
  if (!length(categoria)) return(list(filas = vacia, total = list(marco = 0L, completas = 0L, parciales = 0L, sin_respuesta = 0L, pct_completas = NA_real_), agrupadas = 0L, chicas = 0L, min_celda = min_celda))
  marco <- table(categoria)
  niveles <- names(marco)
  cuenta <- function(estado) as.integer(tapply(estados == estado, factor(categoria, levels = niveles), sum))
  t <- data.frame(segmento = niveles, marco = as.integer(marco), completas = cuenta("completa"),
                  parciales = cuenta("parcial"), agrupa = 1L, stringsAsFactors = FALSE)

  # Las chicas se agrupan; si el grupo no llega al mínimo, se le suma la
  # publicable más chica hasta llegar.
  chica <- if (min_celda > 0L) t$marco < min_celda else rep(FALSE, nrow(t))
  n_chicas <- sum(chica)
  if (any(chica)) {
    while (sum(t$marco[chica]) < min_celda && !all(chica)) {
      libres <- which(!chica)
      chica[libres[order(t$marco[libres], t$segmento[libres])[[1L]]]] <- TRUE
    }
    # La fila agrupada dice en su nombre qué reúne: el informe no necesita nota.
    n_otras <- sum(chica)
    unidades <- if (identical(rotulo_otras, "Otras unidades")) "unidades" else "categorías"
    rotulo_fila <- if (n_chicas >= n_otras) {
      sprintf("%s (%d con menos de %d personas cada una)", rotulo_otras, n_otras, min_celda)
    } else {
      sprintf("%s (%d %s; %d con menos de %d personas)", rotulo_otras, n_otras, unidades, n_chicas, min_celda)
    }
    otras <- data.frame(segmento = rotulo_fila, marco = sum(t$marco[chica]), completas = sum(t$completas[chica]),
                        parciales = sum(t$parciales[chica]), agrupa = sum(chica), stringsAsFactors = FALSE)
    t <- t[!chica, , drop = FALSE]
  } else {
    otras <- NULL
  }
  if (nrow(t)) {
    orden <- if (.mpseg_parece_tiempo(t$segmento)) order(t$segmento == .MCU_SIN_DATO, t$segmento)
             else order(t$segmento == .MCU_SIN_DATO, -t$marco, t$segmento)
    t <- t[orden, , drop = FALSE]
  }
  t <- rbind(t, otras)
  t$sin_respuesta <- pmax(0L, t$marco - t$completas - t$parciales)
  t$pct_completas <- ifelse(t$marco > 0L, t$completas / t$marco, NA_real_)
  t <- t[, names(vacia), drop = FALSE]
  rownames(t) <- NULL
  total_marco <- length(categoria)
  total_comp <- sum(estados == "completa")
  total_parc <- sum(estados == "parcial")
  list(
    filas = t,
    total = list(marco = total_marco, completas = total_comp, parciales = total_parc,
                 sin_respuesta = max(0L, total_marco - total_comp - total_parc),
                 pct_completas = if (total_marco > 0L) total_comp / total_marco else NA_real_),
    agrupadas = as.integer(if (is.null(otras)) 0L else otras$agrupa),
    chicas = as.integer(n_chicas),
    min_celda = min_celda
  )
}

#' Las tablas de una lista de cortes sobre el marco con estado.
#'
#' Cada corte es `list(id, actor, variable)`. Un corte cuyo público o columna
#' ya no está en el marco vuelve con `aviso` y sin tabla: no se cae en silencio.
#' @keywords internal
monitoreo_segmentos_cortes <- function(marco, cortes = list(), min_celda = .MPSEG_MIN_CELDA) {
  lapply(cortes, function(q) {
    actor <- .mcm_chr(q$actor)
    variable <- .mcm_chr(q$variable)
    # El nombre con que el estudio llama al corte; sin él, el de la columna.
    rotulo <- .mcm_chr(q$rotulo)
    if (!nzchar(rotulo)) rotulo <- variable
    base <- list(id = .mcm_chr(q$id), actor = actor, variable = variable, rotulo = rotulo)
    fa <- if (is.data.frame(marco)) marco[marco$.mpseg_actor == actor, , drop = FALSE] else data.frame()
    if (!nrow(fa)) return(c(base, list(aviso = sprintf("%s no tiene marco en este corte.", actor))))
    if (!variable %in% names(fa)) return(c(base, list(aviso = sprintf("La columna %s no está en el marco de %s: falta en su hoja del universo o el Sheets no se ha vuelto a leer.", variable, actor))))
    c(base, monitoreo_segmentos_tabla(fa[[variable]], fa$.mpseg_estado, min_celda = min_celda,
                                      rotulo_otras = .mpseg_rotulo_otras(paste(variable, rotulo))))
  })
}

#' Resumen por público del marco con estado (la fila "Total" de cada corte).
#' @keywords internal
monitoreo_segmentos_publicos <- function(marco) {
  if (!is.data.frame(marco) || !nrow(marco)) return(list())
  actores <- unique(marco$.mpseg_actor)
  lapply(actores, function(a) {
    fa <- marco[marco$.mpseg_actor == a, , drop = FALSE]
    completas <- sum(fa$.mpseg_estado == "completa")
    parciales <- sum(fa$.mpseg_estado == "parcial")
    list(actor = a, marco = nrow(fa), completas = completas, parciales = parciales,
         sin_respuesta = max(0L, nrow(fa) - completas - parciales),
         pct_completas = if (nrow(fa)) completas / nrow(fa) else NA_real_,
         columnas = monitoreo_segmentos_columnas(fa))
  })
}
