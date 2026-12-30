# ============================
# Helpers internos
# ============================

#' @noRd
.freq_is_consecutive_numeric_scale <- function(names) {
  codes <- trimws(as.character(names %||% character(0)))
  if (length(codes) < 5L || any(!nzchar(codes))) return(FALSE)
  if (any(!grepl("^-?[0-9]+$", codes))) return(FALSE)
  vals <- suppressWarnings(as.integer(codes))
  if (any(is.na(vals))) return(FALSE)
  all(diff(vals) == 1L)
}

#' @noRd
.freq_scale_labels_should_be_codes <- function(names, labels) {
  names <- as.character(names %||% character(0))
  labels <- as.character(labels %||% character(0))
  if (!.freq_is_consecutive_numeric_scale(names)) return(FALSE)
  if (!length(labels)) labels <- rep(NA_character_, length(names))
  if (length(labels) != length(names)) labels <- rep_len(labels, length(names))

  empty <- is.na(labels) | !nzchar(trimws(labels))
  if (any(empty)) return(TRUE)

  # Escalas ancladas: los intermedios ya son codigos, pero extremos traen texto.
  matches_code <- trimws(labels) == trimws(names)
  sum(matches_code, na.rm = TRUE) >= length(names) - 2L
}

#' @noRd
.freq_fill_empty_choice_labels <- function(names, labels) {
  names <- as.character(names %||% character(0))
  labels <- as.character(labels %||% character(0))
  if (!length(names)) return(character(0))
  if (!length(labels)) labels <- rep(NA_character_, length(names))
  if (length(labels) != length(names)) labels <- rep_len(labels, length(names))
  if (.freq_scale_labels_should_be_codes(names, labels)) return(names)
  empty <- is.na(labels) | !nzchar(trimws(labels))
  labels[empty] <- names[empty]
  labels
}

#' @noRd
.freq_orders_entry <- function(orders_list, var) {
  if (is.null(orders_list) || !(var %in% names(orders_list))) return(NULL)
  entry <- orders_list[[var]]
  ord_nam <- tryCatch(entry$names, error = function(e) NULL)
  ord_lbl <- tryCatch(entry$labels, error = function(e) NULL)
  if (is.null(ord_nam)) return(NULL)
  ord_nam <- as.character(ord_nam)
  ord_lbl <- .freq_fill_empty_choice_labels(ord_nam, ord_lbl)
  list(names = ord_nam, labels = ord_lbl, label = entry$label %||% var)
}

#' @noRd
.freq_survey_list_name <- function(row) {
  ln <- as.character(row$list_name %||% NA_character_)[1]
  if (!is.na(ln) && nzchar(trimws(ln))) return(trimws(ln))

  tp <- trimws(as.character(row$type %||% "")[1])
  if (grepl("^select_(one|multiple)\\b", tp)) {
    m <- regmatches(
      tp,
      regexec("^select_(?:one|multiple)\\s+(\\S+)", tp, perl = TRUE)
    )[[1]]
    if (length(m) >= 2L && nzchar(m[2])) return(m[2])
  }

  NA_character_
}

#' @noRd
.freq_augment_orders_list_from_choices <- function(orders_list = NULL,
                                                  survey = NULL,
                                                  choices = NULL) {
  out <- orders_list %||% list()
  for (nm in names(out)) {
    if (is.null(out[[nm]]$names)) next
    out[[nm]]$labels <- .freq_fill_empty_choice_labels(out[[nm]]$names, out[[nm]]$labels)
  }
  if (is.null(survey) || is.null(choices)) return(out)
  if (!("name" %in% names(survey))) return(out)
  if (!all(c("list_name", "name", "label") %in% names(choices))) return(out)

  survey_lns <- survey
  if (!("list_name" %in% names(survey_lns))) {
    survey_lns$list_name <- NA_character_
  }
  if (!("label" %in% names(survey_lns))) {
    survey_lns$label <- survey_lns$name
  }
  survey_lns$.list_name <- vapply(
    seq_len(nrow(survey_lns)),
    function(i) .freq_survey_list_name(survey_lns[i, , drop = FALSE]),
    character(1)
  )

  survey_lns <- survey_lns |>
    dplyr::filter(
      !is.na(.data$name), nzchar(as.character(.data$name)),
      !is.na(.data$.list_name), nzchar(as.character(.data$.list_name))
    ) |>
    dplyr::transmute(
      name = as.character(.data$name),
      list_name = as.character(.data$.list_name),
      label = as.character(.data$label)
    ) |>
    dplyr::distinct()

  if (!nrow(survey_lns)) return(out)

  for (i in seq_len(nrow(survey_lns))) {
    var <- as.character(survey_lns$name[i])
    if (var %in% names(out)) next
    ln <- as.character(survey_lns$list_name[i])
    ch <- choices |>
      dplyr::filter(
        as.character(.data$list_name) == ln,
        !is.na(.data$name), nzchar(as.character(.data$name))
      )
    if (!nrow(ch)) next
    labels <- .freq_fill_empty_choice_labels(ch$name, ch$label)
    out[[var]] <- list(
      names = as.character(ch$name),
      labels = labels,
      label = as.character(survey_lns$label[i] %||% var)
    )
  }

  out
}

#' @noRd
.peso_vec <- function(data){
  if (!("peso" %in% names(data))) return(rep(1, nrow(data)))
  w <- suppressWarnings(as.numeric(data$peso))
  w[!is.finite(w) | is.na(w)] <- 0
  w
}

#' @noRd
.auto_row_height <- function(text, chars_per_line = 70, base = 24, per_line = 16){
  if (length(text) == 0 || is.na(text)) return(base)
  txt <- gsub("\\r?\\n", " ", as.character(text))
  lines <- max(1, ceiling(nchar(txt) / chars_per_line))
  base + (lines - 1) * per_line
}

#' @noRd
.move_ns_pref_last <- function(tab){
  if (!nrow(tab) || !"Opciones" %in% names(tab)) return(tab)
  idx <- which(trimws(tab$Opciones) == "No sé / Prefiero no decir")
  if (length(idx) == 0) return(tab)
  dplyr::bind_rows(tab[-idx, , drop = FALSE],
                   tab[ idx, , drop = FALSE])
}

#' @noRd
.map_from_attr_labels <- function(tab, var, df, orders_list = NULL, mostrar_todo = FALSE){
  if (is.null(df) || !(var %in% names(df))) return(tab)
  # Una escala con texto solo en los extremos se lee por código (`.freq_scale_labels_should_be_codes`). Con el texto de la
  # columna, los extremos salían dos veces al completar la lista: "7" en cero y "Totalmente de acuerdo" con sus casos.
  ord <- if (isTRUE(mostrar_todo) && !is.null(orders_list)) orders_list[[var]]
  if (length(ord$names) && .freq_scale_labels_should_be_codes(ord$names, ord$labels)) return(tab)

  lab_attr <- attr(df[[var]], "labels", exact = TRUE)
  if (is.null(lab_attr) || length(lab_attr) == 0) return(tab)

  codes_vec  <- as.character(names(lab_attr))
  labels_vec <- as.character(unname(lab_attr))

  if (!"Opciones" %in% names(tab)) return(tab)

  is_total <- tab$Opciones %in% c("Total", "")
  body  <- if (any(is_total)) tab[!is_total, , drop = FALSE] else tab
  total <- if (any(is_total)) tab[ is_total, , drop = FALSE] else NULL

  idx <- match(as.character(body$Opciones), codes_vec)
  body$Opciones <- ifelse(!is.na(idx), labels_vec[idx], body$Opciones)

  if (!is.null(total) && nrow(total)) dplyr::bind_rows(body, total) else body
}

#' @noRd
.map_to_labels <- function(tab, var, orders_list){
  if (is.null(orders_list)) return(tab)
  if (!"Opciones" %in% names(tab)) return(tab)

  is_total <- tab$Opciones == "Total"
  body <- if (any(is_total)) tab[!is_total, , drop = FALSE] else tab
  total <- if (any(is_total)) tab[ is_total, , drop = FALSE] else NULL
  if (!nrow(body)) return(tab)

  ord_entry <- .freq_orders_entry(orders_list, var)
  ord_lbl <- ord_entry$labels %||% NULL
  ord_nam <- ord_entry$names %||% NULL

  if (!is.null(ord_nam) && !is.null(ord_lbl)) {
    idx_code <- match(body$Opciones, ord_nam)
    body$Opciones <- ifelse(!is.na(idx_code), ord_lbl[idx_code], body$Opciones)
  }

  if (!is.null(total) && nrow(total)) dplyr::bind_rows(body, total) else body
}

#' Completar categorías faltantes con n = 0 según orders_list
#'
#' Si `mostrar_todo = TRUE`, rellena con categorías definidas en el
#' instrumento (orders_list[[var]]$labels) que no aparecen en la tabla.
#'
#' El argumento `codigos_solo_si_presentes` permite declarar códigos
#' especiales (normalmente en `orders_list[[var]]$names`) que **no** se
#' completan con n = 0 cuando no hay casos. Es decir, si no aparecen en la
#' data, se omiten del completado, aunque estén definidos en el instrumento.
#'
#' @noRd
.completar_categorias <- function(tab, var, orders_list, denom = NULL,
                                  mostrar_todo = FALSE,
                                  codigos_solo_si_presentes = NULL) {

  if (!isTRUE(mostrar_todo)) return(tab)
  if (is.null(orders_list))  return(tab)
  if (!("Opciones" %in% names(tab))) return(tab)
  if (!(var %in% names(orders_list))) return(tab)

  # normalizar códigos condicionales a character
  codigos_cond_chr <- if (is.null(codigos_solo_si_presentes)) {
    character(0)
  } else {
    as.character(codigos_solo_si_presentes)
  }

  is_total <- tab$Opciones == "Total"
  body  <- if (any(is_total)) tab[!is_total, , drop = FALSE] else tab
  total <- if (any(is_total)) tab[ is_total, , drop = FALSE] else NULL

  if (!nrow(body)) return(tab)

  ord_entry <- .freq_orders_entry(orders_list, var)
  ord_lbl   <- ord_entry$labels %||% NULL
  ord_nam   <- ord_entry$names %||% NULL

  if (is.null(ord_lbl)) return(tab)

  full_lbl <- as.character(ord_lbl)
  full_lbl <- full_lbl[!is.na(full_lbl) & nzchar(full_lbl)]

  # labels que no aparecen en la tabla actual
  faltan <- setdiff(full_lbl, body$Opciones)

  if (length(faltan)) {

    # Si hay códigos condicionales y tenemos 'names', filtrar los faltantes
    if (length(codigos_cond_chr) && !is.null(ord_nam)) {
      ord_lbl_chr <- as.character(ord_lbl)
      ord_nam_chr <- as.character(ord_nam)

      idx_faltan    <- match(faltan, ord_lbl_chr)
      codes_faltan  <- ord_nam_chr[idx_faltan]

      # descartar de 'faltan' aquellos cuya *code* esté en codigos_cond_chr
      keep <- !(codes_faltan %in% codigos_cond_chr)
      faltan <- faltan[keep]
    }

    if (length(faltan)) {
      add <- tibble::tibble(
        Opciones = faltan,
        n        = 0,
        pct      = if (!is.null(denom) && denom > 0) 0 else NA_real_
      )
      # Con la base sin ponderar pedida (`casos = TRUE`), la categoría
      # completada también tiene cero casos (no NA).
      if ("n_casos" %in% names(body)) add$n_casos <- 0L
      body <- dplyr::bind_rows(body, add)
    }
  }

  # reordenar según el orden del instrumento
  body <- body |>
    dplyr::mutate(.orden_aux = match(Opciones, full_lbl)) |>
    dplyr::arrange(.orden_aux) |>
    dplyr::select(-.orden_aux)

  if (!is.null(total) && nrow(total)) {
    dplyr::bind_rows(body, total)
  } else {
    body
  }
}

#' @noRd
.reordenar_por_instrumento <- function(tab, var, orders_list){
  if (is.null(orders_list) || !(var %in% names(orders_list))) return(tab)
  if (!all(c("Opciones","n","pct") %in% names(tab))) return(tab)

  is_total <- tab$Opciones == "Total"
  body <- if (any(is_total)) tab[!is_total, , drop = FALSE] else tab
  total <- if (any(is_total)) tab[ is_total, , drop = FALSE] else NULL
  if (!nrow(body)) return(tab)

  ord_entry <- .freq_orders_entry(orders_list, var)
  ord_lbl <- ord_entry$labels %||% NULL
  ord_nam <- ord_entry$names %||% NULL

  if (!is.null(ord_lbl)) {
    body <- dplyr::mutate(body, .orden_aux = match(Opciones, ord_lbl))
  } else {
    body$.orden_aux <- NA_integer_
  }

  if (all(is.na(body$.orden_aux)) && !is.null(ord_nam)) {
    body <- dplyr::mutate(body, .orden_aux = match(Opciones, ord_nam))
  }

  body <- body |>
    dplyr::mutate(
      .orden_aux = ifelse(
        is.na(.orden_aux),
        max(.orden_aux, na.rm = TRUE) + dplyr::row_number(),
        .orden_aux
      )
    ) |>
    dplyr::arrange(.orden_aux) |>
    dplyr::select(-.orden_aux)

  if (!is.null(total) && nrow(total)) dplyr::bind_rows(body, total) else body
}

#' @noRd
.clean_recode_title <- function(label) {
  label <- trimws(as.character(label %||% ""))
  label <- gsub("[[:space:]]+", " ", label)
  label <- gsub(
    "\\s*(\\(|\\[)?\\s*recodificad[ao]s?\\s*(\\)|\\])?\\s*$",
    "",
    label,
    ignore.case = TRUE,
    perl = TRUE
  )
  label <- trimws(label)
  if (!nzchar(label)) label <- "Variable"
  paste0(label, " (Recodificada)")
}

#' @noRd
#' Recupera el enunciado entero cuando el dato lo trae truncado
#'
#' P49. SPSS corta la etiqueta de variable en **256 bytes**, y el motor consulta
#' el DATO antes que el instrumento (ver el orden de `.lookup_variable_label()`),
#' asi que el enunciado llega cortado aunque el XLSForm tenga el entero. En el
#' mazo de Contabilidad pasa con uno de los 99 enunciados: sale
#' «...Consejo de D» teniendo 291 bytes en `survey$label`.
#'
#' La condicion es **PREFIJO ESTRICTO**, no «la mas larga»: si el analista
#' acorto un enunciado a mano en el `.sav`, la del instrumento NO lo contiene y
#' hay que respetar la corta —esa es una decision suya, no un truncamiento—.
#'
#' Es seguro en multibase porque `dic_vars` es el `survey` DE LA MISMA FUENTE:
#' `.title_of_var(var, source)` resuelve con `.resolve_ref()` y pasa
#' `ctx$survey`. Los cuatro XLSForm de un estudio multipublico reusan los mismos
#' `name` con significados distintos, asi que buscar en «el instrumento» a secas
#' habria pegado la pregunta de otro publico.
#'
#' @param lab_dato Etiqueta que trae el dato (la del `.sav`).
#' @param dic_vars `survey` de la fuente, con `name` y `label`.
#' @param var Nombre de la variable.
#' @return La del instrumento si la del dato es su prefijo estricto; si no, la
#'   del dato sin tocar.
#' @keywords internal
.etiqueta_sin_truncar <- function(lab_dato, dic_vars = NULL, var = NULL) {
  dato <- as.character(lab_dato)[1]
  if (is.na(dato) || !nzchar(dato)) return(lab_dato)
  if (is.null(dic_vars) || !is.data.frame(dic_vars)) return(dato)
  if (!all(c("name", "label") %in% names(dic_vars))) return(dato)

  v <- as.character(var)[1]
  if (is.na(v) || !nzchar(v)) return(dato)
  cand <- as.character(dic_vars$label[as.character(dic_vars$name) %in% v])
  cand <- cand[!is.na(cand) & nzchar(cand)]
  if (!length(cand)) return(dato)

  # Se compara con los espacios normalizados —un `\n` del XLSForm no es una
  # diferencia de contenido— pero se DEVUELVE la etiqueta tal cual esta en el
  # instrumento.
  norm <- function(x) trimws(gsub("[[:space:]]+", " ", x))
  d <- norm(dato)
  n <- norm(cand)
  mas_larga <- nchar(n) > nchar(d) & startsWith(n, d)
  if (!any(mas_larga)) return(dato)

  # Varias filas con el mismo `name` es raro pero posible; se toma la mas
  # completa, que sigue teniendo a la del dato por prefijo.
  cand <- cand[mas_larga]
  cand[[which.max(nchar(norm(cand)))]]
}


.lookup_variable_label <- function(var, dic_vars = NULL, labels_override = NULL,
                                   orders_list = NULL, df = NULL) {
  if (!is.null(labels_override) && var %in% names(labels_override)) {
    return(as.character(labels_override[[var]]))
  }

  if (!is.null(df) && var %in% names(df)) {
    vl <- attr(df[[var]], "label", exact = TRUE)
    if (!is.null(vl) && nzchar(as.character(vl))) {
      return(.etiqueta_sin_truncar(as.character(vl)[1], dic_vars, var))
    }
  }

  if (!is.null(orders_list) && var %in% names(orders_list)) {
    ordv <- orders_list[[var]]
    if (!is.null(ordv$label) && nzchar(as.character(ordv$label))) {
      return(as.character(ordv$label))
    }
    lab_attr <- tryCatch(attr(ordv$labels, "label"), error = function(e) NULL)
    if (!is.null(lab_attr) && nzchar(as.character(lab_attr))) {
      return(as.character(lab_attr))
    }
  }

  if (!is.null(dic_vars) && all(c("name","label") %in% names(dic_vars))) {
    lab <- dic_vars$label[dic_vars$name == var]
    if (length(lab) && !all(is.na(lab))) return(as.character(lab[1]))
  }

  NULL
}

#' ¿La variable es el comodín `*` de `base$*` (o la ref entera)?
#' @noRd
.titulo_var_es_comodin <- function(var) {
  v <- trimws(as.character(var %||% "")[1])
  !is.na(v) && (identical(v, "*") || grepl("\\$\\*$", v))
}

#' @noRd
titulo_var <- function(var, dic_vars = NULL, labels_override = NULL,
                       orders_list = NULL, df = NULL) {
  # `base$*` declara todas las preguntas de una base (láminas de resumen, ADR 0135): no tiene enunciado y la lámina sin
  # título sale sin título, nunca con «*».
  if (.titulo_var_es_comodin(var)) return(NULL)
  if (grepl("_recod$", var)) {
    propio <- .titulo_recod_propio(var, labels_override, df, orders_list)
    if (!is.null(propio)) return(propio)
    original <- sub("_recod$", "", var)
    original_label <- .lookup_variable_label(
      original,
      dic_vars = dic_vars,
      labels_override = labels_override,
      orders_list = orders_list,
      df = df
    )
    if (!is.null(original_label) && nzchar(as.character(original_label))) {
      return(.clean_recode_title(original_label))
    }
  }

  lab <- .lookup_variable_label(
    var,
    dic_vars = dic_vars,
    labels_override = labels_override,
    orders_list = orders_list,
    df = df
  )
  if (!is.null(lab) && nzchar(as.character(lab))) {
    if (grepl("_recod$", var)) return(.clean_recode_title(lab))
    return(as.character(lab))
  }

  return(as.character(var))
}

#' @noRd
tipo_pregunta_spss <- function(var, survey, sm_vars_force = NULL) {
  if (!is.null(sm_vars_force) && var %in% sm_vars_force) return("sm")

  if (!is.null(survey) && all(c("type","name") %in% names(survey))) {
    tps <- unique(stats::na.omit(survey$type[survey$name == var]))
    if (length(tps)) {
      if (any(grepl("^select_multiple(\\s|$)", tps))) return("sm")
      if (any(grepl("^select_one(\\s|$)", tps)))      return("so")
    }
  }
  if (!is.null(survey) &&
      any(grepl(paste0("^", stringr::fixed(var), "/"), names(survey)))) {
    return("sm")
  }
  "so_or_open"
}

#' @noRd
.freq_norm_key <- function(x) {
  y <- as.character(x)
  y[is.na(y)] <- ""
  y <- trimws(y)
  out <- iconv(y, from = "", to = "ASCII//TRANSLIT")
  out[is.na(out)] <- y[is.na(out)]
  out <- tolower(out)
  out <- gsub("[^a-z0-9]+", " ", out, perl = TRUE)
  trimws(gsub("\\s+", " ", out, perl = TRUE))
}

#' @noRd
.freq_blank_value <- function(x) {
  y <- as.character(x)
  is.na(y) | !nzchar(trimws(y)) | trimws(y) %in% c("NA", "NaN")
}

#' @noRd
.freq_is_other_option_label <- function(x) {
  y <- .freq_norm_key(x)
  nzchar(y) & (
    grepl("\\b(other|otro|otra|otros|otras)\\b", y, perl = TRUE) |
      grepl("\\b(especificar|especifique|especifica|specify|please specify)\\b", y, perl = TRUE)
  )
}

#' @noRd
.freq_other_text_col_for_var <- function(var, survey = NULL, data = NULL) {
  var <- as.character(var %||% "")[1]
  if (!nzchar(var)) return(NA_character_)

  base_var <- sub("_recod$", "", var)
  candidates <- unique(c(paste0(var, "_other"), paste0(base_var, "_other")))
  if (!is.null(data) && is.data.frame(data)) {
    hit <- candidates[candidates %in% names(data)][1]
    if (!is.na(hit) && nzchar(hit)) return(hit)
  }

  if (!is.null(survey) && is.data.frame(survey) && all(c("name", "type") %in% names(survey))) {
    s_names <- as.character(survey$name)
    s_types <- as.character(survey$type)
    rel <- if ("relevant" %in% names(survey)) as.character(survey$relevant) else rep("", nrow(survey))
    text_rows <- grepl("^text\\b", s_types, ignore.case = TRUE)
    hit <- which(text_rows & s_names %in% candidates)
    if (length(hit)) return(s_names[hit[1]])

    ref_pat <- paste0("\\$\\{", gsub("([][{}()+*^$|\\\\?.])", "\\\\\\1", base_var), "\\}")
    hit <- which(text_rows & grepl(ref_pat, rel, perl = TRUE))
    if (length(hit)) return(s_names[hit[1]])
  }

  NA_character_
}

#' @noRd
.freq_select_one_other_spec <- function(var, data = NULL, survey = NULL, orders_list = NULL) {
  codes <- labels <- character(0)

  ord <- tryCatch(orders_list[[var]], error = function(e) NULL)
  if (!is.null(ord)) {
    codes <- as.character(ord$names %||% character(0))
    labels <- as.character(ord$labels %||% character(0))
  }

  if ((!length(codes) || !length(labels)) &&
      !is.null(data) && is.data.frame(data) && var %in% names(data)) {
    lab_attr <- attr(data[[var]], "labels", exact = TRUE)
    if (!is.null(lab_attr) && length(lab_attr)) {
      codes <- as.character(names(lab_attr))
      labels <- as.character(unname(lab_attr))
    }
  }

  n <- max(length(codes), length(labels))
  if (!n) return(NULL)
  length(codes) <- n
  length(labels) <- n
  codes[is.na(codes)] <- ""
  labels[is.na(labels)] <- ""

  other_idx <- which(.freq_is_other_option_label(labels) | .freq_is_other_option_label(codes))
  if (!length(other_idx)) return(NULL)

  other_code <- codes[other_idx[1]]
  if (!nzchar(other_code)) other_code <- labels[other_idx[1]]
  if (!nzchar(other_code)) return(NULL)

  text_col <- .freq_other_text_col_for_var(var, survey = survey, data = data)
  if (is.na(text_col) || !nzchar(text_col) || is.null(data) || !(text_col %in% names(data))) {
    return(NULL)
  }

  valid <- unique(c(codes, labels))
  valid <- valid[!is.na(valid) & nzchar(trimws(valid))]
  list(
    valid = valid,
    other_code = other_code,
    text_col = text_col
  )
}

#' @noRd
.freq_collapse_select_one_other_text <- function(values, data, var, survey = NULL, orders_list = NULL) {
  spec <- .freq_select_one_other_spec(var, data = data, survey = survey, orders_list = orders_list)
  if (is.null(spec)) return(as.character(values))

  x <- as.character(values)
  valid_norm <- .freq_norm_key(spec$valid)
  valid_norm <- valid_norm[nzchar(valid_norm)]
  text_has_value <- !.freq_blank_value(data[[spec$text_col]])
  x_norm <- .freq_norm_key(x)

  collapse <- !.freq_blank_value(x) &
    text_has_value &
    nzchar(x_norm) &
    !(x_norm %in% valid_norm)
  x[collapse] <- spec$other_code
  x
}

#' @noRd
split_sm_tokens <- function(x) {
  x <- as.character(x)

  lapply(x, function(xx) {
    # descartar vacíos / NA
    if (is.na(xx) || !nzchar(xx) || xx == "NA") {
      return(character(0))
    }

    # SIEMPRE explotar en espacios y/o ';'. Usamos POSIX [:space:]
    # porque strsplit() no interpreta \s con el motor regex base de R.
    toks <- unlist(strsplit(xx, "[;[:space:]]+"))
    toks <- toks[nzchar(toks)]
    toks
  })
}

#' Detectar una madre select_multiple cuando el tipo no llegó explícito
#'
#' Algunas bases entran con la variable madre intacta (`"1 2"`, `"3;5"`) pero
#' sin que el `survey` permita reconocerla como `select_multiple` (por ejemplo,
#' variables recodificadas o metadatos incompletos). Para evitar partir textos
#' abiertos, solo inferimos múltiple si existe `orders_list[[var]]$names` y los
#' tokens observados calzan con códigos del instrumento.
#'
#' @noRd
.looks_like_select_multiple_main <- function(data, var, orders_list = NULL) {
  if (is.null(orders_list) || !(var %in% names(orders_list))) return(FALSE)
  if (!is.data.frame(data) || !(var %in% names(data))) return(FALSE)
  if (!(is.character(data[[var]]) || is.factor(data[[var]]))) return(FALSE)

  valid_codes <- tryCatch(as.character(orders_list[[var]][["names"]]), error = function(e) NULL)
  valid_codes <- valid_codes[!is.na(valid_codes) & nzchar(valid_codes)]
  if (is.null(valid_codes) || !length(valid_codes)) return(FALSE)

  vals <- as.character(data[[var]])
  vals <- vals[!is.na(vals) & nzchar(vals) & vals != "NA"]
  # Un valor que ya es una opción completa no es una lista de códigos: "Los Olivos" es un distrito, no "Los" y "Olivos".
  opciones <- c(valid_codes, tryCatch(as.character(orders_list[[var]][["labels"]]), error = function(e) character(0)))
  vals <- vals[!trimws(vals) %in% trimws(opciones) | !grepl("[;[:space:]]", trimws(vals))]
  if (!length(vals)) return(FALSE)

  token_list <- split_sm_tokens(vals)
  token_lengths <- lengths(token_list)
  if (!any(token_lengths > 1L)) return(FALSE)

  observed_tokens <- unique(unlist(token_list, use.names = FALSE))
  observed_tokens <- observed_tokens[!is.na(observed_tokens) & nzchar(observed_tokens)]
  if (!length(observed_tokens)) return(FALSE)

  mean(observed_tokens %in% valid_codes) >= 0.8
}

#' Verificar si existe la variable o alguna dummy asociada
#'
#' Considera formatos de dummies `var/cod` (KoBo) y `var.cod` (SPSS normalizado).
#'
#' @noRd
.has_var_or_dummies <- function(data, var) {
  if (!is.data.frame(data)) return(FALSE)
  if (var %in% names(data)) return(TRUE)
  var_esc <- gsub("([\\W])", "\\\\\\1", var, perl = TRUE)
  any(grepl(paste0("^", var_esc, "[/\\.]"), names(data)))
}

# ============================
# Helper para resumen numérico
# ============================

#' @noRd
.resumen_numerico_w <- function(x, w, probs = c(.25, .5, .75), digits = 1, ponderado = NULL) {
  x <- suppressWarnings(as.numeric(x))
  w <- suppressWarnings(as.numeric(w))
  labs <- c(
    "Casos válidos",
    "Promedio",
    "Desviación estándar",
    "Mínimo",
    "Percentil 25",
    "Mediana (Percentil 50)",
    "Percentil 75",
    "Máximo"
  )

  # Se decide sobre la base entera, antes de quedarse con los casos válidos (`.resumen_mediana`).
  ponderado <- ponderado %||% .resumen_base_ponderada(w)
  idx <- is.finite(x) & !is.na(x) & is.finite(w) & !is.na(w) & w > 0
  if (!any(idx)) {
    return(tibble::tibble(
      estadistico = labs,
      valor = c(0, rep(NA_real_, 7))
    ))
  }

  x <- x[idx]; w <- w[idx]
  n_val <- length(x)

  mu <- stats::weighted.mean(x, w, na.rm = TRUE)

  wsum <- sum(w)
  var_w <- if (wsum > 0) sum(w * (x - mu)^2) / wsum else NA_real_
  sd_w  <- sqrt(var_w)

  ord <- order(x)
  x2 <- x[ord]; w2 <- w[ord]
  cw <- cumsum(w2) / sum(w2)

  wq <- function(p) {
    j <- which(cw >= p)[1]
    if (is.na(j)) NA_real_ else x2[j]
  }

  q25 <- wq(probs[1]); q50 <- .resumen_mediana(x2, ponderado, wq); q75 <- wq(probs[3])

  tibble::tibble(
    estadistico = labs,
    valor = c(
      n_val,
      round(mu, digits),
      round(sd_w, digits),
      round(min(x2), digits),
      round(q25, digits),
      round(q50, digits),
      round(q75, digits),
      round(max(x2), digits)
    )
  )
}

#' @noRd
write_one_numeric <- function(wb, sheet, data, var, dic_vars,
                              labels_override = NULL,
                              start_row = 1, start_col = 1,
                              fuente = "",
                              orders_list = NULL) {

  st <- mk_styles_spss()
  fila <- start_row

  label_q <- titulo_var(
    var,
    dic_vars,
    labels_override,
    orders_list = orders_list,
    df = data
  )
  label_q <- .freq_clean_other_title_es(label_q)

  # Título (merge 2 cols: Estadístico / Valor)
  openxlsx::writeData(wb, sheet, label_q, startRow = fila, startCol = start_col, colNames = FALSE)
  openxlsx::mergeCells(wb, sheet, cols = start_col:(start_col + 1), rows = fila:fila)
  openxlsx::addStyle(wb, sheet, st$q_title, rows = fila, cols = start_col, gridExpand = TRUE, stack = TRUE)
  openxlsx::setRowHeights(
    wb, sheet, rows = fila,
    heights = .auto_row_height(label_q, chars_per_line = 70, base = 24, per_line = 16)
  )
  fila <- fila + 1

  # Header
  header_vec <- c("Estadístico", "Valor")
  openxlsx::writeData(wb, sheet, t(header_vec), startRow = fila, startCol = start_col, colNames = FALSE)
  openxlsx::addStyle(wb, sheet, st$header, rows = fila, cols = start_col:(start_col + 1), gridExpand = TRUE, stack = TRUE)
  fila <- fila + 1

  # Tabla numérica ponderada (usa tu .peso_vec)
  w <- .peso_vec(data)
  tabn <- .resumen_numerico_w(data[[var]], w, ponderado = "peso" %in% names(data) && .resumen_base_ponderada(data$peso))

  openxlsx::writeData(wb, sheet, tabn, startRow = fila, startCol = start_col, colNames = FALSE)

  r_ini <- fila
  r_fin <- fila + nrow(tabn) - 1

  openxlsx::addStyle(wb, sheet, st$body_txt, rows = r_ini:r_fin, cols = start_col, gridExpand = TRUE)
  # Casos válidos -> entero
  openxlsx::addStyle(wb, sheet, st$body_int,
                     rows = r_ini, cols = start_col + 1, gridExpand = TRUE)

  # Resto -> decimal
  openxlsx::addStyle(wb, sheet, st$body_num,
                     rows = (r_ini + 1):r_fin, cols = start_col + 1, gridExpand = TRUE)

  fila <- r_fin + 1

  # Línea final
  openxlsx::addStyle(wb, sheet, st$table_end, rows = r_fin, cols = start_col:(start_col + 1), gridExpand = TRUE, stack = TRUE)

  # Fuente (solo si el estudio la declaró)
  for (linea in .notas_pie_linea_fuente(fuente)) {
    openxlsx::writeData(wb, sheet, linea, startRow = fila, startCol = start_col, colNames = FALSE)
    openxlsx::addStyle(wb, sheet, st$note, rows = fila, cols = start_col, gridExpand = TRUE)
    openxlsx::mergeCells(wb, sheet, rows = fila, cols = start_col:(start_col + 1))
  }

  # Anchos (compatibles con tu layout general)
  openxlsx::setColWidths(wb, sheet, cols = start_col,     widths = 55)
  openxlsx::setColWidths(wb, sheet, cols = start_col + 1, widths = 18)

  fila + 2
}


# ============================
# Estilos y escritura en Excel
# ============================

#' @noRd
mk_styles_spss <- function() {
  list(
    sec_title = openxlsx::createStyle(
      fontSize = 18,
      halign = "center",
      valign = "center",
      wrapText = TRUE,
      fgFill = "#FFFFFF",
      fontColour = "#000000",
      fontName = "Arial"
    ),
    q_title = openxlsx::createStyle(
      fontSize = 11,
      textDecoration = "italic",
      halign = "left",
      valign = "center",
      wrapText = TRUE,
      fgFill = "#FFFFFF",
      fontColour = "#000000",
      fontName = "Arial"
    ),
    header = openxlsx::createStyle(
      fontSize = 10,
      border = c("top", "bottom"),
      borderStyle = "thin",
      borderColour = "#000000",
      halign = "center",
      valign = "center",
      fgFill = "#FFFFFF",
      fontName = "Arial"
    ),
    body_txt = openxlsx::createStyle(
      fontSize = 10,
      halign = "left",
      valign = "center",
      fgFill = "#FFFFFF",
      fontName = "Arial",
      wrapText = TRUE
    ),

    # Conteos (n) -> entero
    body_int = openxlsx::createStyle(
      fontSize = 10,
      numFmt   = "#,##0",
      halign   = "right",
      valign   = "center",
      fgFill   = "#FFFFFF",
      fontName = "Arial",
      wrapText = FALSE
    ),

    # >>> CLAVE: numérico mostrado como TEXTO con punto fijo (12.0, 3.4)
    body_num_txt = openxlsx::createStyle(
      fontSize = 10,
      numFmt   = "@",     # texto
      halign   = "right",
      valign   = "center",
      fgFill   = "#FFFFFF",
      fontName = "Arial"
    ),

    body_pct = openxlsx::createStyle(
      fontSize = 10,
      numFmt   = "0.0%",
      halign   = "right",
      valign   = "center",
      fgFill   = "#FFFFFF",
      fontName = "Arial"
    ),

    # Total en frecuencias (n) -> entero
    total_row = openxlsx::createStyle(
      fontSize = 10,
      textDecoration = NULL,
      numFmt = "#,##0",
      halign = "right",
      valign = "center",
      fgFill = "#FFFFFF",
      fontName = "Arial"
    ),
    total_label = openxlsx::createStyle(
      fontSize = 10,
      halign = "left",
      valign = "center",
      fgFill = "#FFFFFF",
      fontName = "Arial"
    ),
    table_end = openxlsx::createStyle(
      border = "bottom",
      borderStyle = "thin",
      borderColour = "#000000"
    )
  )
}

#' @noRd
.freq_clean_other_label_es <- function(x) {
  y <- as.character(x)
  y[is.na(y)] <- ""
  y <- trimws(y)
  if (!length(y)) return(y)

  .etiqueta_opcion_imprimible(y)   # etiqueta_otros.R: sólo la opción que es «otro», no «Otra persona…»
}

#' @noRd
.freq_clean_other_title_es <- function(x) {
  y <- as.character(x)
  y[is.na(y)] <- ""
  y <- trimws(y)
  if (!length(y)) return(y)

  y <- gsub(
    "\\bOther\\s*\\([^)]*(especific|specif|please)[^)]*\\)\\s*:?",
    "Otros",
    y,
    ignore.case = TRUE,
    perl = TRUE
  )
  y <- gsub(
    "\\bOther\\s*,?\\s*(please\\s+)?(specify|specificar|especificar|especifique|especifica)\\s*:?",
    "Otros",
    y,
    ignore.case = TRUE,
    perl = TRUE
  )
  y <- gsub(
    "\\bOtro(s|a|as)?\\s*\\([^)]*(especific|specif|please)[^)]*\\)\\s*:?",
    "Otros",
    y,
    ignore.case = TRUE,
    perl = TRUE
  )
  y <- gsub(
    "\\bOtro(s|a|as)?\\s*,?\\s*(por favor\\s+)?(especificar|especifique|especifica)\\s*:?",
    "Otros",
    y,
    ignore.case = TRUE,
    perl = TRUE
  )

  trimws(gsub("\\s+", " ", y, perl = TRUE))
}

#' @noRd
.freq_clean_section_label_for_export <- function(x) {
  # El rótulo del grupo de Kobo puede traer marcado («<span style=…>»): se
  # imprime limpio, como en los comparativos (HSyVbG 2026, formato aprobado).
  y <- .freq_clean_other_title_es(.inst_sin_marcado(gsub("<[^>]+>", " ", as.character(x), perl = TRUE)))
  y <- gsub("_OTHER\\b", "_OTROS", y, ignore.case = TRUE, perl = TRUE)
  y <- gsub("\\bOTHER\\b", "OTROS", y, ignore.case = TRUE, perl = TRUE)
  trimws(gsub("\\s+", " ", y, perl = TRUE))
}

#' @noRd
.freq_clean_option_labels_for_export <- function(tab) {
  if (is.null(tab) || !is.data.frame(tab) || !nrow(tab) || !"Opciones" %in% names(tab)) {
    return(tab)
  }

  is_total <- as.character(tab$Opciones) == "Total"
  total <- tab[is_total, , drop = FALSE]
  body <- tab[!is_total, , drop = FALSE]
  if (!nrow(body)) return(tab)

  body$Opciones <- .freq_clean_other_label_es(body$Opciones)
  if (anyDuplicated(body$Opciones) && "n" %in% names(body)) {
    has_pct <- "pct" %in% names(body)
    body <- body |>
      dplyr::group_by(.data$Opciones) |>
      dplyr::summarise(
        n = sum(.data$n, na.rm = TRUE),
        pct = if (has_pct) sum(.data$pct, na.rm = TRUE) else NA_real_,
        .groups = "drop"
      )
    if (!has_pct) body$pct <- NULL
  }

  dplyr::bind_rows(body, total)
}



# =============================================================================
# Nuevo: FRECUENCIAS (CATEGÓRICAS) + RESUMEN NUMÉRICO (DECLARADO)
# - NO rompe lo existente: freq_table_spss() queda igual.
# - Se agrega write_one_numeric() y soporte `numericas=` en export/reporte.
# =============================================================================


# =============================================================================
# freq_table_spss
# =============================================================================

#' Madre, dummies y tipo con que `freq_table_spss()` tabula una variable
#'
#' `tipo` es `"sm"` cuando la variable se cuenta como respuesta múltiple (por el
#' `survey`, por `sm_vars_force`, por tener dummies `var/cod` o `var.cod`, o por
#' una madre pegada cuyos tokens calzan con el instrumento); cualquier otro valor
#' es respuesta única. Queda `NA` si la variable no está en `data`.
#' @noRd
.freq_deteccion_variable <- function(data, var, survey = NULL, sm_vars_force = NULL,
                                     orders_list = NULL) {
  has_main <- var %in% names(data)

  var_escaped   <- gsub("([\\W])", "\\\\\\1", var, perl = TRUE)
  subvars_slash <- names(data)[grepl(paste0("^", var_escaped, "/"), names(data))]
  subvars_dot   <- names(data)[grepl(paste0("^", var_escaped, "\\.[^.]+$"), names(data))]

  subvars_all <- c(subvars_slash, subvars_dot)
  has_dummies <- length(subvars_all) > 0L

  tipo <- NA_character_
  if (has_main || has_dummies) {
    tipo <- tipo_pregunta_spss(var, survey, sm_vars_force)
    if (tipo != "sm" && has_dummies) tipo <- "sm"
    # El tipo lo dice el formulario: una pregunta declarada de una sola respuesta no se infiere múltiple.
    if (tipo == "so_or_open" && .looks_like_select_multiple_main(data, var, orders_list)) {
      tipo <- "sm"
    }
  }

  list(has_main = has_main, has_dummies = has_dummies, var_escaped = var_escaped,
       subvars_all = subvars_all, tipo = tipo)
}

#' Tabla de frecuencias ponderadas para una variable
#'
#' Calcula una tabla de frecuencias (n y porcentaje) para una variable de la
#' base de reporte. Soporta variables de tipo elección múltiple (`select_multiple`)
#' codificadas como:
#' \itemize{
#'   \item Variable madre con códigos separados por `";"` (p. ej. `"1;3;4"`).
#'   \item Dummies derivadas:
#'     \itemize{
#'       \item Formato original tipo KoBo: `var/cod`.
#'       \item Formato normalizado tipo SPSS: `var.cod` (solo dummies, sin madre).
#'     }
#' }
#'
#' La identificación de que una variable es `select_multiple` se basa en:
#' \itemize{
#'   \item El `survey` (tipo `select_multiple` para `name == var`), o
#'   \item El argumento `sm_vars_force`, o
#'   \item La existencia de dummies asociadas (`var/cod` o `var.cod`) aunque
#'         la madre no exista como columna.
#' }
#'
#' La función utiliza, cuando están disponibles:
#' \itemize{
#'   \item Atributos `labels` de la variable en `data` (para mapear códigos a
#'         etiquetas), en el caso de madres “pegadas”.
#'   \item `orders_list` (si se proporciona) para ordenar las categorías según
#'         el instrumento.
#'   \item Una variable de peso llamada `peso` en `data`. Si no existe, se
#'         asume peso 1 para todos los casos.
#' }
#'
#' El argumento `codigos_solo_si_presentes` permite declarar códigos especiales
#' (normalmente definidos en `orders_list[[var]]$names`) que **no** se completan
#' con filas de `n = 0` cuando `mostrar_todo = TRUE` si no hay casos en la
#' variable.
#'
#' `casos = TRUE` (opt-in; lo piden las láminas y el Word, no los tabulados
#' XLSX) añade la columna entera `n_casos`: filas con peso > 0 por categoría y
#' en el Total. En select_one el Total es la suma; en select_multiple son las
#' personas con al menos una marca y peso > 0, no la suma de las opciones. Sin
#' `peso` (o con pesos 1) `n_casos == n` en cada fila.
#'
#' @export
freq_table_spss <- function(data, var, survey = NULL, sm_vars_force = NULL,
                            orders_list = NULL, mostrar_todo = FALSE,
                            codigos_solo_si_presentes = NULL,
                            casos = FALSE) {

  if (!is.data.frame(data)) {
    stop("`data` debe ser un data.frame o tibble.", call. = FALSE)
  }

  # Detectar presencia de madre y dummies, y el tipo con que se tabula
  det <- .freq_deteccion_variable(data, var, survey, sm_vars_force, orders_list)
  has_main    <- det$has_main
  var_escaped <- det$var_escaped
  subvars_all <- det$subvars_all
  has_dummies <- det$has_dummies

  if (!has_main && !has_dummies) {
    stop("`", var, "` no se encuentra en `data` ni se detectaron dummies asociadas.",
         call. = FALSE)
  }

  tipo <- det$tipo

  w <- .peso_vec(data)
  # Base sin ponderar (S1, contrato base-sin-ponderar F6): `n_casos` cuenta
  # filas con peso > 0 sobre las MISMAS filas que suman `n`. Se calcula siempre
  # y `.freq_casos_final()` lo quita cuando no se pidió, para que el default
  # (tabulados XLSX) quede byte-idéntico.
  fin <- function(tab) .freq_casos_final(tab, casos)

  # ----------------------------
  # select_multiple
  # ----------------------------
  if (tipo == "sm") {

    # Caso 1: madre pegada
    if (has_main && (is.character(data[[var]]) || is.factor(data[[var]]))) {

      vec <- as.character(data[[var]])
      df_long <- tibble::tibble(id = seq_len(nrow(data)), valor = vec) |>
        dplyr::filter(!is.na(valor) & nzchar(valor) & valor != "NA") |>
        dplyr::mutate(tokens = split_sm_tokens(valor)) |>
        dplyr::select(-valor) |>
        tidyr::unnest_longer(tokens, values_to = "op") |>
        dplyr::mutate(op = trimws(op)) |>
        dplyr::filter(nzchar(op)) |>
        dplyr::distinct(id, op)

      if (!nrow(df_long)) {
        return(fin(.freq_tab_vacia()))
      }

      ids_con_marca <- sort(unique(df_long$id))
      denom <- sum(w[ids_con_marca], na.rm = TRUE)
      denom_casos <- sum(w[ids_con_marca] > 0)

      tab <- df_long |>
        dplyr::left_join(
          tibble::tibble(id = seq_len(nrow(data)), peso = w),
          by = "id"
        ) |>
        dplyr::group_by(op) |>
        dplyr::summarise(n = sum(peso, na.rm = TRUE), n_casos = sum(peso > 0),
                         .groups = "drop") |>
        dplyr::arrange(dplyr::desc(n)) |>
        dplyr::transmute(
          Opciones = op,
          n        = as.numeric(n),
          pct      = if (denom > 0) n / denom else NA_real_,
          n_casos  = n_casos
        )

      tab <- .map_from_attr_labels(tab, var, data, orders_list, mostrar_todo)
      tab <- .map_to_labels(tab, var, orders_list)
      tab <- .completar_categorias(
        tab, var, orders_list, denom,
        mostrar_todo = mostrar_todo,
        codigos_solo_si_presentes = codigos_solo_si_presentes
      )
      tab <- .reordenar_por_instrumento(tab, var, orders_list)
      tab <- .move_ns_pref_last(tab)

      total_row <- tibble::tibble(Opciones = "Total", n = as.numeric(denom), pct = 1,
                                  n_casos = denom_casos)
      return(fin(dplyr::bind_rows(tab, total_row)))
    }

    # Caso 2: solo dummies
    if (!length(subvars_all)) {
      return(fin(.freq_tab_vacia()))
    }

    mat <- as.data.frame(data[, subvars_all, drop = FALSE])
    mat[] <- lapply(mat, function(v) suppressWarnings(as.numeric(as.character(v))))

    has_any <- rowSums(mat == 1, na.rm = TRUE) > 0
    denom   <- sum(w[has_any], na.rm = TRUE)
    denom_casos <- sum(has_any & w > 0)

    n_w <- vapply(subvars_all, function(sv) {
      v <- suppressWarnings(as.numeric(as.character(mat[[sv]])))
      sum(w[v == 1 & !is.na(v)], na.rm = TRUE)
    }, numeric(1))
    nc_w <- vapply(subvars_all, function(sv) {
      v <- mat[[sv]]
      sum(v == 1 & !is.na(v) & w > 0)
    }, integer(1))

    tab <- tibble::tibble(subvar = subvars_all, n = as.numeric(n_w),
                          n_casos = unname(nc_w)) |>
      dplyr::mutate(
        Opciones = sub(paste0("^", var_escaped, "[/\\.]"), "", subvar)
      ) |>
      dplyr::arrange(dplyr::desc(n)) |>
      dplyr::transmute(
        Opciones,
        n,
        pct = if (denom > 0) n / denom else NA_real_,
        n_casos
      )

    tab <- .map_to_labels(tab, var, orders_list)
    tab <- .completar_categorias(
      tab, var, orders_list, denom,
      mostrar_todo = mostrar_todo,
      codigos_solo_si_presentes = codigos_solo_si_presentes
    )
    tab <- .reordenar_por_instrumento(tab, var, orders_list)
    tab <- .move_ns_pref_last(tab)

    total_row <- tibble::tibble(Opciones = "Total", n = as.numeric(denom), pct = 1,
                                n_casos = denom_casos)
    return(fin(dplyr::bind_rows(tab, total_row)))
  }

  # ----------------------------
  # select_one / abierta
  # ----------------------------
  if (!has_main) {
    stop("`", var, "` no existe como columna en `data` y no se detectó como ",
         "pregunta de respuesta múltiple con dummies.", call. = FALSE)
  }

  tib <- data |>
    dplyr::transmute(
      .op = .freq_collapse_select_one_other_text(
        .data[[var]],
        data = data,
        var = var,
        survey = survey,
        orders_list = orders_list
      ),
      peso = w
    ) |>
    dplyr::filter(!is.na(.op) & nzchar(.op) & .op != "NA")

  if (!nrow(tib)) {
    return(fin(.freq_tab_vacia()))
  }

  denom <- sum(tib$peso, na.rm = TRUE)

  tab <- tib |>
    dplyr::group_by(.op) |>
    dplyr::summarise(n = sum(peso, na.rm = TRUE), n_casos = sum(peso > 0),
                     .groups = "drop") |>
    dplyr::arrange(dplyr::desc(n)) |>
    dplyr::mutate(pct = if (denom > 0) n / denom else NA_real_) |>
    dplyr::rename(Opciones = .op)

  tab <- .map_from_attr_labels(tab, var, data, orders_list, mostrar_todo)
  tab <- .map_to_labels(tab, var, orders_list)
  tab <- .completar_categorias(
    tab, var, orders_list, denom,
    mostrar_todo = mostrar_todo,
    codigos_solo_si_presentes = codigos_solo_si_presentes
  )
  tab <- .reordenar_por_instrumento(tab, var, orders_list)
  tab <- .move_ns_pref_last(tab)

  total_row <- tibble::tibble(Opciones = "Total", n = sum(tab$n, na.rm = TRUE), pct = 1,
                              n_casos = sum(tab$n_casos, na.rm = TRUE))
  fin(dplyr::bind_rows(tab, total_row))
}

#' Tabla de frecuencias vacía con la columna de casos (la quita `.freq_casos_final`).
#' @noRd
.freq_tab_vacia <- function() {
  tibble::tibble(Opciones = character(), n = numeric(), pct = numeric(), n_casos = integer())
}

#' Cierra la tabla de `freq_table_spss()` según `casos`.
#'
#' Con `casos = FALSE` (default de los tabulados XLSX, S1) quita `n_casos` y la
#' tabla queda idéntica a la histórica. Con `casos = TRUE` lo deja al final y
#' entero: es un conteo de filas con peso > 0, nunca una cifra ponderada.
#' @noRd
.freq_casos_final <- function(tab, casos = FALSE) {
  if (!"n_casos" %in% names(tab)) return(tab)
  if (!isTRUE(casos)) {
    tab$n_casos <- NULL
    return(tab)
  }
  nc <- tab$n_casos
  nc[is.na(nc)] <- 0L
  tab$n_casos <- NULL
  tab$n_casos <- as.integer(nc)
  tab
}



# =============================================================================
# Estilos y escritura en Excel
# =============================================================================

#' @noRd
mk_styles_spss <- function() {
  # Tema monocromo editorial unico (ver api/R/xlsx_theme.R).
  pulso_xlsx_styles("freq")
}

#' @noRd
.prepare_frecuencias_sheet <- function(wb, sheet, rows = 5000L, cols = 30L) {
  # El fondo blanco en TODO el documento se logra apagando las gridlines de la
  # hoja (no pintando un canvas acotado, que dejaba celdas sin cubrir a la
  # derecha de la col 30 / debajo de la fila 5000). rows/cols se conservan en la
  # firma por compatibilidad con los llamadores, pero ya no se usan.
  pulso_xlsx_hide_gridlines(wb, sheet)
  invisible(wb)
}

# -----------------------------------------------------------------------------
# Piezas del bloque de una variable tal como salen en el archivo. Las consumen
# los writers de abajo y la vista previa (`analitica_frecuencias_preview.R`):
# una cifra o un rótulo del archivo se arma aquí y en ningún otro sitio.
# -----------------------------------------------------------------------------

#' Título de la pregunta sobre su tabla.
#' @noRd
.freq_titulo_archivo <- function(var, dic_vars = NULL, labels_override = NULL,
                                 orders_list = NULL, data = NULL) {
  label_q <- titulo_var(
    var,
    dic_vars,
    labels_override,
    orders_list = orders_list,
    df = data
  )
  .freq_clean_other_title_es(label_q)
}

#' Filas de una tabla de Frecuencias (sin el Total) en el orden por frecuencia.
#' @noRd
.freq_ordenar_cuerpo <- function(body0, orden = "desc", multiple = FALSE,
                                 etiquetas_instrumento = NULL) {
  if (!nrow(body0) || !"n" %in% names(body0)) return(body0)
  body0[.orden_por_frecuencia_idx(body0$Opciones, body0$n, orden, multiple = multiple,
    etiquetas_instrumento = etiquetas_instrumento), , drop = FALSE]
}

#' Tabla categórica que se escribe: opciones, `n`, `pct` (proporción 0 a 1) y la fila Total.
#'
#' Es `freq_table_spss()` con los rótulos de exportación y el orden pedido
#' (`"asc"`/`"desc"` por `n`; `"original"` deja el del instrumento). Devuelve
#' cero filas cuando nadie respondió: el archivo escribe "Sin datos".
#' @noRd
.freq_tabla_archivo <- function(data, var, survey = NULL, sm_vars_force = NULL,
                                orders_list = NULL, mostrar_todo = FALSE,
                                codigos_solo_si_presentes = NULL,
                                orden = "original", incluir_porcentajes = TRUE) {
  tab <- freq_table_spss(
    data,
    var,
    survey        = survey,
    sm_vars_force = sm_vars_force,
    orders_list   = orders_list,
    mostrar_todo  = mostrar_todo,
    codigos_solo_si_presentes = codigos_solo_si_presentes
  )
  tab <- .freq_clean_option_labels_for_export(tab)

  if (nrow(tab)) {
    is_total0 <- tab$Opciones == "Total"
    body0 <- tab[!is_total0, , drop = FALSE]
    total0 <- tab[is_total0, , drop = FALSE]
    orden <- as.character(orden %||% "original")
    if (orden %in% c("asc", "desc") && nrow(body0) && "n" %in% names(body0)) {
      multiple <- identical(
        tryCatch(.freq_deteccion_variable(data, var, survey, sm_vars_force, orders_list)$tipo, error = function(e) ""),
        "sm"
      )
      body0 <- .freq_ordenar_cuerpo(
        body0, orden, multiple = multiple,
        etiquetas_instrumento = tryCatch(
          as.character(orders_list[[var]][["labels"]]),
          error = function(e) NULL
        )
      )
    }
    tab <- dplyr::bind_rows(body0, total0)
  }
  if (!isTRUE(incluir_porcentajes) && "pct" %in% names(tab)) {
    tab$pct <- NULL
  }
  tab
}

#' Resumen de una variable numérica declarada (con `peso` si la base lo trae).
#' @noRd
.freq_resumen_archivo <- function(data, var) {
  w <- .peso_vec(data)
  .resumen_numerico_w(data[[var]], w, ponderado = "peso" %in% names(data) && .resumen_base_ponderada(data$peso))
}

#' Líneas al pie de una tabla: "Fuente: ..." si el estudio la declaró y, si la
#' pregunta tiene base, "Base: ...". Sin ninguna de las dos, character(0).
#' @noRd
.freq_notas_archivo <- function(fuente, base_texto = "") {
  base_texto <- .notas_pie_texto(base_texto)
  c(
    .notas_pie_linea_fuente(fuente),
    if (nzchar(base_texto)) paste0("Base: ", .notas_pie_cerrar(base_texto)) else character(0)
  )
}

#' ¿La lista de respuestas de la variable es ordinal (escala, acuerdo, sí/no)?
#' @noRd
.freq_lista_es_ordinal <- function(var, ordinal_lists = character(), survey = NULL) {
  if (!length(ordinal_lists)) return(FALSE)
  ln_v <- tryCatch(get_list_name(var, survey), error = function(e) NA_character_)
  !is.na(ln_v) && nzchar(ln_v) && ln_v %in% ordinal_lists
}

#' Qué entra al archivo y en qué orden: secciones, variables y opciones por variable.
#'
#' Una sección sin variables presentes en `data` (ni como columna ni como
#' dummies) no sale. Por variable: si se resume como numérica, si su lista es
#' ordinal, su orden EFECTIVO (una lista ordinal fuerza `"original"` para
#' respetar el orden fijo del instrumento; las nominales obedecen el global) y
#' su texto de base.
#' @return `list(fuente, numericas, secciones)`; cada sección es
#'   `list(nombre, rotulo, variables)` y cada variable
#'   `list(var, numerica, orden, ordinal, base_texto)`.
#' @noRd
.freq_plan_archivo <- function(data, SECCIONES, numericas = NULL, orden = "original",
                               ordinal_lists = character(), survey = NULL,
                               notas = NULL, fuente = "") {
  ordinal_lists <- as.character(ordinal_lists %||% character())
  numericas <- if (is.null(numericas)) character(0) else as.character(numericas)
  # Notas al pie (reporte_notas_pie.R): fuente y base por pregunta.
  notas <- .notas_pie_normalizar(notas, fuente_defecto = fuente)

  secciones <- list()
  for (sec in names(SECCIONES)) {
    vars_sec <- SECCIONES[[sec]]

    vars_sec <- vars_sec[vapply(vars_sec, function(v) .has_var_or_dummies(data, v), logical(1))]
    if (!length(vars_sec)) next

    secciones[[length(secciones) + 1L]] <- list(
      nombre = sec,
      rotulo = toupper(.freq_clean_section_label_for_export(sec)),
      variables = lapply(vars_sec, function(v) {
        numerica <- v %in% numericas
        ordinal <- !numerica && .freq_lista_es_ordinal(v, ordinal_lists, survey)
        list(
          var = v,
          numerica = numerica,
          orden = if (numerica) NA_character_ else if (ordinal) "original" else orden,
          ordinal = ordinal,
          base_texto = .notas_pie_base(notas, v)
        )
      })
    )
  }

  list(fuente = notas$fuente, numericas = numericas, secciones = secciones)
}

#' @noRd
write_one_freq <- function(wb, sheet, data, var, dic_vars,
                           survey = NULL, sm_vars_force = NULL,
                           labels_override = NULL,
                           start_row = 1, start_col = 1,
                           fuente = "",
                           orders_list = NULL,
                           mostrar_todo = FALSE,
                           codigos_solo_si_presentes = NULL,
                           incluir_titulo = TRUE,
                           incluir_porcentajes = TRUE,
                           orden = "original",
                           base_texto = "") {

  st <- mk_styles_spss()
  fila <- start_row

  label_q <- .freq_titulo_archivo(var, dic_vars, labels_override, orders_list, data)

  if (isTRUE(incluir_titulo)) {
    openxlsx::writeData(wb, sheet, label_q, startRow = fila, startCol = start_col, colNames = FALSE)
    ncols_title <- if (isTRUE(incluir_porcentajes)) 3L else 2L
    openxlsx::mergeCells(wb, sheet, cols = start_col:(start_col + ncols_title - 1L), rows = fila:fila)
    openxlsx::addStyle(wb, sheet, st$q_title, rows = fila, cols = start_col, gridExpand = TRUE, stack = TRUE)
    openxlsx::setRowHeights(
      wb, sheet, rows = fila,
      heights = .auto_row_height(label_q, chars_per_line = 70, base = 24, per_line = 16)
    )
    fila <- fila + 1
  }

  hdr_row <- fila  # primera fila del cuadro de la tabla (encabezado N/%)
  header_vec <- if (isTRUE(incluir_porcentajes)) c("N", "%") else "N"
  openxlsx::writeData(wb, sheet, t(header_vec), startRow = fila, startCol = start_col + 1L, colNames = FALSE)
  if (isTRUE(incluir_titulo)) {
    openxlsx::addStyle(
      wb, sheet, st$header,
      rows = fila,
      cols = (start_col + 1L):(start_col + length(header_vec)),
      gridExpand = TRUE,
      stack = TRUE
    )
    openxlsx::addStyle(wb, sheet, st$table_end, rows = fila, cols = start_col, gridExpand = TRUE, stack = TRUE)
  } else {
    openxlsx::addStyle(
      wb, sheet, st$header,
      rows = fila,
      cols = start_col:(start_col + length(header_vec)),
      gridExpand = TRUE,
      stack = TRUE
    )
  }
  fila <- fila + 1

  tab <- .freq_tabla_archivo(
    data,
    var,
    survey        = survey,
    sm_vars_force = sm_vars_force,
    orders_list   = orders_list,
    mostrar_todo  = mostrar_todo,
    codigos_solo_si_presentes = codigos_solo_si_presentes,
    orden         = orden,
    incluir_porcentajes = incluir_porcentajes
  )

  if (!nrow(tab)) {
    openxlsx::writeData(wb, sheet, "Sin datos", startRow = fila, startCol = start_col)
    return(fila + 2)
  }

  is_total   <- tab$Opciones == "Total"
  body_rows  <- if (any(is_total)) tab[!is_total, , drop = FALSE] else tab
  total_row  <- if (any(is_total)) tab[ is_total, , drop = FALSE] else NULL

  if (nrow(body_rows)) {
    lectura <- .freq_lectura_archivo(data, var, body_rows, survey = survey, sm_vars_force = sm_vars_force, orders_list = orders_list,
                                     mostrar_todo = mostrar_todo, codigos_solo_si_presentes = codigos_solo_si_presentes, dic_vars = dic_vars,
                                     con_base = !nzchar(.notas_pie_texto(base_texto)))
    body_rows$Opciones <- .freq_marcar_fuera_de_lista(body_rows$Opciones, data, var, orders_list, codigos_solo_si_presentes)
    openxlsx::writeData(wb, sheet, body_rows, startRow = fila, startCol = start_col, colNames = FALSE)
    r_ini <- fila
    r_fin <- fila + nrow(body_rows) - 1

    # Zebra sutil: sombrea filas alternas (2, 4, ...) para seguir la fila a lo ancho.
    # Una llamada por estilo y columna, no por fila: addStyle se encarece con
    # cada estilo que ya tiene el libro, y fila a fila un estudio de 3 bases
    # tardaba ~4 min (HSyVbG 2026-10-16). Cada celda recibe el mismo estilo.
    k <- seq_len(nrow(body_rows))
    filas_z <- r_ini + k[k %% 2L == 0L] - 1L
    filas_n <- r_ini + k[k %% 2L == 1L] - 1L
    estilo_filas <- function(estilo, filas, col) {
      if (length(filas)) openxlsx::addStyle(wb, sheet, estilo, rows = filas, cols = col, gridExpand = TRUE)
    }
    estilo_filas(st$body_txt, filas_n, start_col)
    estilo_filas(st$zebra_txt, filas_z, start_col)
    estilo_filas(st$freq_body_int, filas_n, start_col + 1)
    estilo_filas(st$zebra_int, filas_z, start_col + 1)
    if (isTRUE(incluir_porcentajes)) {
      estilo_filas(st$freq_body_pct, filas_n, start_col + 2)
      estilo_filas(st$zebra_pct, filas_z, start_col + 2)
    }

    fila <- r_fin + 1
  }

  end_col <- start_col + if (isTRUE(incluir_porcentajes)) 2L else 1L
  if (!is.null(total_row) && nrow(total_row)) {
    openxlsx::writeData(wb, sheet, total_row, startRow = fila, startCol = start_col, colNames = FALSE)

    openxlsx::addStyle(wb, sheet, st$total_label, rows = fila, cols = start_col, gridExpand = TRUE)
    openxlsx::addStyle(wb, sheet, st$freq_total_num, rows = fila, cols = start_col + 1, gridExpand = TRUE)
    if (isTRUE(incluir_porcentajes)) {
      openxlsx::addStyle(wb, sheet, st$freq_total_pct, rows = fila, cols = start_col + 2, gridExpand = TRUE)
    }
    last_row <- fila
    fila <- fila + 1
  } else {
    last_row <- max(start_row + 1, fila - 1)
  }

  # cuadro completo de la tabla (marco exterior)
  pulso_xlsx_box(wb, sheet, r1 = hdr_row, r2 = last_row, c1 = start_col, c2 = end_col)

  # Líneas del pie: la base de la tabla (reporte_frecuencias_lectura.R) o la que escribió el analista, y "Fuente: ...".
  notas_lineas <- c(if (nrow(body_rows)) lectura, .freq_notas_archivo(fuente, base_texto))
  if (!length(notas_lineas)) fila <- fila - 1
  for (i in seq_along(notas_lineas)) {
    if (i > 1L) fila <- fila + 1
    openxlsx::writeData(wb, sheet, notas_lineas[[i]], startRow = fila, startCol = start_col, colNames = FALSE)
    openxlsx::addStyle(wb, sheet, st$note, rows = fila, cols = start_col, gridExpand = TRUE)
  }

  openxlsx::setColWidths(wb, sheet, cols = start_col,     widths = 55)
  openxlsx::setColWidths(wb, sheet, cols = start_col + 1, widths = 14)
  if (isTRUE(incluir_porcentajes)) openxlsx::setColWidths(wb, sheet, cols = start_col + 2, widths = 14)

  fila + 2
}

#' @noRd
write_one_numeric <- function(wb, sheet, data, var, dic_vars,
                              labels_override = NULL,
                              start_row = 1, start_col = 1,
                              fuente = "",
                              orders_list = NULL,
                              incluir_titulo = TRUE,
                              base_texto = "",
                              survey = NULL) {

  st <- mk_styles_spss()
  fila <- start_row

  label_q <- .freq_titulo_archivo(var, dic_vars, labels_override, orders_list, data)

  if (isTRUE(incluir_titulo)) {
    openxlsx::writeData(wb, sheet, label_q, startRow = fila, startCol = start_col, colNames = FALSE)
    openxlsx::mergeCells(wb, sheet, cols = start_col:(start_col + 1), rows = fila:fila)
    openxlsx::addStyle(wb, sheet, st$q_title, rows = fila, cols = start_col, gridExpand = TRUE, stack = TRUE)
    openxlsx::setRowHeights(
      wb, sheet, rows = fila,
      heights = .auto_row_height(label_q, chars_per_line = 70, base = 24, per_line = 16)
    )
    fila <- fila + 1
  }

  header_vec <- c("Estadístico", "Valor")
  openxlsx::writeData(wb, sheet, t(header_vec), startRow = fila, startCol = start_col, colNames = FALSE)
  openxlsx::addStyle(wb, sheet, st$header, rows = fila, cols = start_col:(start_col + 1), gridExpand = TRUE, stack = TRUE)
  fila <- fila + 1

  tabn <- .freq_resumen_archivo(data, var)

  if (!nrow(tabn)) {
    openxlsx::writeData(wb, sheet, "Sin datos", startRow = fila, startCol = start_col)
    return(fila + 2)
  }

  openxlsx::writeData(wb, sheet, tabn, startRow = fila, startCol = start_col, colNames = FALSE)

  r_ini <- fila
  r_fin <- fila + nrow(tabn) - 1

  # Columna texto (Estadístico) -> siempre texto
  openxlsx::addStyle(
    wb, sheet, st$body_txt,
    rows = r_ini:r_fin,
    cols = start_col,
    gridExpand = TRUE
  )

  # Columna valor:
  # - "Casos válidos" (primera fila del bloque) -> entero
  openxlsx::addStyle(
    wb, sheet, st$body_int,
    rows = r_ini,
    cols = start_col + 1,
    gridExpand = TRUE
  )

  # - resto de estadísticos -> numérico con decimales
  if (r_fin >= (r_ini + 1)) {
    openxlsx::addStyle(
      wb, sheet, st$body_num,
      rows = (r_ini + 1):r_fin,
      cols = start_col + 1,
      gridExpand = TRUE
    )
  }

  openxlsx::addStyle(wb, sheet, st$table_end, rows = r_fin, cols = start_col:(start_col + 1), gridExpand = TRUE, stack = TRUE)

  fila <- r_fin + 1

  lectura <- if (!nzchar(.notas_pie_texto(base_texto))) {
    .freq_linea_lectura(.frecuencias_base_numerica(tabn), .frecuencias_base_con_peso(data),
                        condicion = .freq_condicion_texto(var, survey, data, dic_vars, orders_list))
  }
  notas_lineas <- c(lectura, .freq_notas_archivo(fuente, base_texto))
  if (!length(notas_lineas)) fila <- fila - 1
  for (i in seq_along(notas_lineas)) {
    if (i > 1L) fila <- fila + 1
    openxlsx::writeData(wb, sheet, notas_lineas[[i]], startRow = fila, startCol = start_col, colNames = FALSE)
    openxlsx::addStyle(wb, sheet, st$note, rows = fila, cols = start_col, gridExpand = TRUE)
    openxlsx::mergeCells(wb, sheet, rows = fila, cols = start_col:(start_col + 1))
  }

  openxlsx::setColWidths(wb, sheet, cols = start_col,     widths = 55)
  openxlsx::setColWidths(wb, sheet, cols = start_col + 1, widths = 18)

  fila + 2
}


# =============================================================================
# exportar_frecuencias_spss
# =============================================================================

#' Exportar tablas de frecuencias a Excel por secciones
#'
#' @param numericas Vector de variables numéricas (declaradas) para generar tabla
#'   de resumen (media, sd, cuantiles, etc.) en lugar de n/%.
#' @param identificacion Primera línea de la hoja (estudio, fecha y ponderación).
#'
#' @family reporte
#' @export
exportar_frecuencias_spss <- function(
    data,
    dic_vars,
    SECCIONES,
    labels_override = NULL,
    path_xlsx = "frecuencias_spss.xlsx",
    orden = c("desc","asc","original"),
    sm_vars_force = NULL,
    fuente = "",
    orders_list = NULL,
    survey = NULL,
    mostrar_todo = FALSE,
    codigos_solo_si_presentes = NULL,
    numericas = NULL,
    incluir_titulos = TRUE,
    incluir_secciones = TRUE,
    incluir_porcentajes = TRUE,
    ordinal_lists = character(),
    ficha_tecnica = NULL,
    notas = NULL,
    identificacion = NULL
){
  if (!requireNamespace("openxlsx", quietly = TRUE)) {
    stop("El paquete 'openxlsx' es necesario para `exportar_frecuencias_spss()`. ",
         "Instálalo con install.packages('openxlsx').", call. = FALSE)
  }

  orden <- match.arg(orden)
  # Qué entra y en qué orden lo decide el plan (el mismo que lee la vista previa).
  plan <- .freq_plan_archivo(
    data, SECCIONES,
    numericas = numericas, orden = orden, ordinal_lists = ordinal_lists,
    survey = survey, notas = notas, fuente = fuente
  )
  numericas <- plan$numericas
  fuente <- plan$fuente

  wb <- openxlsx::createWorkbook()
  sheet <- "Frecuencias"
  openxlsx::addWorksheet(wb, sheet)
  .prepare_frecuencias_sheet(wb, sheet)
  st <- mk_styles_spss()

  fila <- 1L
  if (length(identificacion) && nzchar(identificacion)) {
    openxlsx::writeData(wb, sheet, identificacion, startRow = fila, startCol = 1)
    openxlsx::addStyle(wb, sheet, st$note, rows = fila, cols = 1)
    fila <- fila + 2L
  }

  for (sec in plan$secciones) {
    if (isTRUE(incluir_secciones)) {
      sec_label <- sec$rotulo
      openxlsx::writeData(wb, sheet, sec_label, startRow = fila, startCol = 1)

      # Merge depende de si habrá tablas numéricas en la sección
      ncols_sec <- if (any(vapply(sec$variables, function(p) isTRUE(p$numerica), logical(1)))) 2 else 3
      openxlsx::mergeCells(wb, sheet, cols = 1:ncols_sec, rows = fila:fila)

      openxlsx::addStyle(wb, sheet, st$sec_title, rows = fila, cols = 1, gridExpand = TRUE, stack = TRUE)
      openxlsx::setRowHeights(
        wb, sheet, rows = fila,
        heights = .auto_row_height(sec_label, chars_per_line = 70, base = 28, per_line = 18)
      )
      fila <- fila + 2
    }

    for (p in sec$variables) {
      v <- p$var

      # --- Tabla numérica (solo si se declara) ---
      if (isTRUE(p$numerica)) {
        fila <- write_one_numeric(
          wb, sheet,
          data  = data,
          var   = v,
          dic_vars = dic_vars,
          labels_override = labels_override,
          start_row = fila,
          start_col = 1,
          fuente = fuente,
          orders_list = orders_list,
          incluir_titulo = incluir_titulos,
          base_texto = p$base_texto,
          survey = survey
        )
        next
      }

      # --- Tabla categórica ---
      # `p$orden` es el orden EFECTIVO de la variable (ver `.freq_plan_archivo`).
      fila <- write_one_freq(
        wb, sheet,
        data  = data,
        var   = v,
        dic_vars = dic_vars,
        survey   = survey,
        sm_vars_force   = sm_vars_force,
        labels_override = labels_override,
        start_row = fila,
        start_col = 1,
        fuente = fuente,
        orders_list  = orders_list,
        mostrar_todo = mostrar_todo,
        codigos_solo_si_presentes = codigos_solo_si_presentes,
        incluir_titulo = incluir_titulos,
        incluir_porcentajes = incluir_porcentajes,
        orden = p$orden,
        base_texto = p$base_texto
      )
    }

    fila <- fila + 1
  }

  if (!identical(ficha_tecnica, FALSE) && exists(".analitica_add_ficha_tecnica_from_spec", mode = "function")) {
    instrumento_ficha <- list(survey = survey, orders_list = orders_list)
    .analitica_add_ficha_tecnica_from_spec(
      list(
        wb = wb,
        data = data,
        instrumento = instrumento_ficha,
        reporte = "Frecuencias",
        fuente = fuente,
        hojas = names(wb),
        detalles = list(
          "Orden de categorias" = orden,
          "Variables numericas declaradas" = if (length(numericas)) paste(numericas, collapse = ", ") else "Ninguna",
          "Muestra todas las categorías del instrumento" = if (isTRUE(mostrar_todo)) "Si" else "No"
        )
      ),
      ficha_tecnica
    )
  }

  openxlsx::saveWorkbook(wb, path_xlsx, overwrite = TRUE)
  if (exists("pulso_xlsx_ignore_number_warnings", mode = "function")) pulso_xlsx_ignore_number_warnings(path_xlsx)
  message("Frecuencias exportadas a: ", normalizePath(path_xlsx, winslash = "/"))
  invisible(normalizePath(path_xlsx, winslash = "/"))
}


# =============================================================================
# reporte_frecuencias
# =============================================================================

#' Error "el archivo no tendría tablas" (sin secciones o sin variables presentes).
#'
#' Mismo mensaje que el `stop()` de siempre; la clase `freq_sin_tablas` deja que
#' la vista previa lo distinga de una falla real sin leer el texto.
#' @noRd
.freq_stop_sin_tablas <- function(...) {
  stop(structure(
    class = c("freq_sin_tablas", "error", "condition"),
    list(message = paste0(...), call = NULL)
  ))
}

#' Contexto de `reporte_frecuencias()`: diccionario de variables, listas de
#' respuestas y secciones ya filtradas a lo que existe en `data`.
#'
#' @return `list(survey, dic_vars, orders_list, SECCIONES)`.
#' @noRd
.freq_reporte_contexto <- function(data, instrumento = NULL, secciones = NULL) {
  if (!is.data.frame(data)) {
    stop("`data` debe ser un data.frame o tibble.", call. = FALSE)
  }

  if (is.null(instrumento)) {
    instrumento <- attr(data, "instrumento_reporte", exact = TRUE)
    if (is.null(instrumento)) {
      stop("No se proporcionó `instrumento` y `data` no tiene atributo ",
           "`instrumento_reporte`.", call. = FALSE)
    }
  }

  survey <- instrumento$survey
  if (is.null(survey) || !all(c("name", "label") %in% names(survey))) {
    stop("El `instrumento` no contiene un `survey` con columnas `name` y `label`.",
         call. = FALSE)
  }

  dic_vars <- survey |>
    dplyr::filter(!is.na(.data$name), .data$name != "") |>
    dplyr::select(name, label) |>
    dplyr::mutate(label = trimws(as.character(.data$label))) |>
    dplyr::distinct(name, .keep_all = TRUE)

  orders_list <- if (!is.null(instrumento$orders_list)) instrumento$orders_list else NULL
  choices <- if (!is.null(instrumento$choices)) instrumento$choices else NULL
  orders_list <- .freq_augment_orders_list_from_choices(
    orders_list = orders_list,
    survey = survey,
    choices = choices
  )
  if (is.null(secciones)) {
    seccion_col <- NULL
    if ("section" %in% names(survey)) {
      seccion_col <- "section"
    } else if ("seccion" %in% names(survey)) {
      seccion_col <- "seccion"
    }

    if (!is.null(seccion_col)) {
      secciones_df <- survey |>
        dplyr::filter(
          !is.na(.data[[seccion_col]]),
          !is.na(.data$name),
          .data$name %in% names(data)
        ) |>
        dplyr::select(seccion = !!rlang::sym(seccion_col), name)

      if (nrow(secciones_df) == 0) {
        .freq_stop_sin_tablas("No se pudieron inferir secciones desde `survey$",
                              seccion_col, "`.")
      }

      secciones <- split(secciones_df$name, secciones_df$seccion)
    } else {
      .freq_stop_sin_tablas("No se especificaron `secciones` y el `survey` no tiene columna ",
                            "`section` ni `seccion`.")
    }
  }

  SECCIONES <- lapply(secciones, function(vars) {
    vars[vapply(vars, function(v) .has_var_or_dummies(data, v), logical(1))]
  })
  SECCIONES <- SECCIONES[vapply(SECCIONES, length, integer(1)) > 0L]

  if (length(SECCIONES) == 0L) {
    .freq_stop_sin_tablas("Después de filtrar por presencia en `data` (variable o dummies), ",
                          "ninguna sección tiene variables válidas. Revisar `secciones` y la base.")
  }

  list(survey = survey, dic_vars = dic_vars, orders_list = orders_list, SECCIONES = SECCIONES)
}

#' Generar reporte de frecuencias en Excel a partir de una base de reporte
#'
#' @param numericas Vector de variables numéricas (declaradas) para generar tabla
#'   de resumen en lugar de n/%.
#'
#' @family reporte
#' @export
reporte_frecuencias <- function(data,
                                instrumento = NULL,
                                secciones   = NULL,
                                path_xlsx   = "frecuencias_spss.xlsx",
                                orden       = c("desc", "asc", "original"),
                                sm_vars_force = NULL,
                                fuente      = "",
                                mostrar_todo = FALSE,
                                codigos_solo_si_presentes = NULL,
                                numericas = NULL,
                                incluir_titulos = TRUE,
                                incluir_secciones = TRUE,
                                incluir_porcentajes = TRUE,
                                ordinal_lists = character(),
                                ficha_tecnica = NULL,
                                notas = NULL,
                                identificacion = NULL) {

  if (!requireNamespace("openxlsx", quietly = TRUE)) {
    stop("El paquete 'openxlsx' es necesario para `reporte_frecuencias()`. ",
         "Instálalo con install.packages('openxlsx').", call. = FALSE)
  }

  ctx <- .freq_reporte_contexto(data, instrumento, secciones)
  survey <- ctx$survey
  dic_vars <- ctx$dic_vars
  orders_list <- ctx$orders_list
  SECCIONES <- ctx$SECCIONES
  orden <- match.arg(orden)

  exportar_frecuencias_spss(
    data            = data,
    dic_vars        = dic_vars,
    SECCIONES       = SECCIONES,
    labels_override = NULL,
    path_xlsx       = path_xlsx,
    orden           = orden,
    sm_vars_force   = sm_vars_force,
    fuente          = fuente,
    orders_list     = orders_list,
    survey          = survey,
    mostrar_todo    = mostrar_todo,
    codigos_solo_si_presentes = codigos_solo_si_presentes,
    numericas       = numericas,
    incluir_titulos = incluir_titulos,
    incluir_secciones = incluir_secciones,
    incluir_porcentajes = incluir_porcentajes,
    ordinal_lists   = ordinal_lists,
    ficha_tecnica = ficha_tecnica,
    notas         = notas,
    identificacion = identificacion
  )

  invisible(normalizePath(path_xlsx, winslash = "/"))
}
