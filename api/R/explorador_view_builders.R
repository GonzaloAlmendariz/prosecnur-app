# =============================================================================
# Explorador de datos — view builders (Sprint 3)
# =============================================================================
# Funciones que, dada una variable de una base, detectan su tipo
# (so/sm/num/fecha/texto) y arman uno o más ViewDescriptor plotly para
# mostrar su distribución univariada + un KPI card con resumen.
#
# El backend llama:
#   - `.explorar_inventario(data, instrumento)` → lista de variables por
#     sección con tipo detectado.
#   - `build_view_univariado(data, var, instrumento)` → list de
#     ViewDescriptor (kpi + 1-2 gráficos).
#   - `build_view_bivariado(data, var_x, var_y, instrumento)` → un solo
#     ViewDescriptor de bar_stack / chip_bars.
#
# Se apoya en:
#   - `.interactivo_tipo_pregunta()` para distinguir so/sm.
#   - `vd_bar_h`, `vd_kpi_card`, `vd_heatmap_semaforo` de
#     `validacion_view_descriptors.R` como building blocks.

# -----------------------------------------------------------------------------
# Aplicar filtros a un data.frame
# -----------------------------------------------------------------------------
# Filtros es una lista nombrada var → list de valores aceptados.
#   list(p1 = list("1","2"), distrito = list("Lima"))
# Para SM, el valor es el nombre de la opción (dummy) y se interpreta como
# "caso donde p10.opcion == 1". Para SO, se interpreta como "p1 %in% vals".
# Devuelve un df filtrado preservando atributos (labels, etc.).
.explorar_apply_filtros <- function(data, filtros, survey = NULL) {
  if (is.null(filtros) || length(filtros) == 0L || !nrow(data)) return(data)
  keep <- rep(TRUE, nrow(data))
  for (var in names(filtros)) {
    f <- filtros[[var]]
    if (is.null(f)) next
    tipo <- .explorar_tipo_var(var, survey = survey, df = data)

    # Filtro numérico/fecha: {min, max} (ambos opcionales).
    is_range_filter <- is.list(f) && (!is.null(f$min) || !is.null(f$max)) &&
                        !is.null(names(f))
    if (is_range_filter && var %in% names(data)) {
      if (tipo == "fecha") {
        col <- suppressWarnings(as.Date(data[[var]]))
        mn <- suppressWarnings(as.Date(f$min %||% NA))
        mx <- suppressWarnings(as.Date(f$max %||% NA))
        mask <- !is.na(col)
        if (!is.na(mn)) mask <- mask & (col >= mn)
        if (!is.na(mx)) mask <- mask & (col <= mx)
      } else {
        x <- suppressWarnings(as.numeric(data[[var]]))
        mn <- suppressWarnings(as.numeric(f$min))
        mx <- suppressWarnings(as.numeric(f$max))
        mask <- !is.na(x)
        if (!is.na(mn)) mask <- mask & (x >= mn)
        if (!is.na(mx)) mask <- mask & (x <= mx)
      }
      keep <- keep & mask
      next
    }

    vals <- unlist(f)
    vals <- as.character(vals[!is.na(vals) & nzchar(as.character(vals))])
    if (!length(vals)) next
    if (tipo == "sm") {
      # OR sobre columnas dummy: si alguna dummy de la opción está en 1.
      var_esc <- gsub("([\\W])", "\\\\\\1", var, perl = TRUE)
      mask_any <- rep(FALSE, nrow(data))
      for (v in vals) {
        matched_dummy <- FALSE
        for (sep in c(".", "/")) {
          cname <- paste0(var, sep, v)
          if (cname %in% names(data)) {
            mk <- as.character(data[[cname]]) %in% c("1", "TRUE", "true")
            mask_any <- mask_any | mk
            matched_dummy <- TRUE
          }
        }
        if (!matched_dummy && var %in% names(data)) {
          tokens <- strsplit(as.character(data[[var]]), "\\s+")
          mk <- vapply(tokens, function(z) v %in% z, logical(1))
          mask_any <- mask_any | mk
        }
      }
      keep <- keep & mask_any
    } else if (var %in% names(data)) {
      col <- as.character(data[[var]])
      keep <- keep & (col %in% vals)
    }
  }
  data[keep, , drop = FALSE]
}

# -----------------------------------------------------------------------------
# Detección de tipo de variable (extendida: so/sm/num/fecha/texto)
# -----------------------------------------------------------------------------
# Devuelve una de: "so", "sm", "num", "fecha", "texto", "mixto".
# Estrategia:
#   1) Si tipo XLSForm es select_multiple → "sm".
#   2) Si tipo XLSForm es select_one O la columna es factor/labelled → "so".
#   3) Si columna es Date/POSIXct → "fecha".
#   4) Si tipo XLSForm es integer/decimal O columna es numérica sin labels → "num".
#   5) Si tipo XLSForm es text o la columna es character con alta cardinalidad
#      (>30% únicos) → "texto".
#   6) Fallback "mixto".
.explorar_tipo_var <- function(var, survey = NULL, df = NULL) {
  var <- as.character(var)[1]
  if (is.na(var) || !nzchar(trimws(var))) return("mixto")

  # (1) y (2): usar .interactivo_tipo_pregunta para so/sm nativos.
  if (!is.null(survey) && "name" %in% names(survey) && "type" %in% names(survey)) {
    # Sin distinguir mayúsculas: el normalizador de la base baja los nombres
    # (`D1_information` en el XLSForm llega como `d1_information`).
    mask <- !is.na(survey$name) & tolower(as.character(survey$name)) == tolower(var)
    if (any(mask)) {
      tipos <- tolower(as.character(unique(na.omit(survey$type[mask]))))
      if (any(grepl("^select_multiple(\\s|$)", tipos))) return("sm")
      if (any(grepl("^select_one(\\s|$)", tipos))) return("so")
      # Tipos XLSForm primitivos.
      if (any(grepl("^(integer|decimal)(\\s|$)", tipos))) return("num")
      if (any(grepl("^(date|datetime|time)(\\s|$)", tipos))) return("fecha")
      if (any(grepl("^text(\\s|$)", tipos))) return("texto")
    }
  }

  # (3) + fallback heurístico: inspeccionar la columna del df.
  if (!is.null(df) && var %in% names(df)) {
    col <- df[[var]]
    if (inherits(col, c("Date", "POSIXct", "POSIXlt", "POSIXt"))) return("fecha")
    if (inherits(col, "haven_labelled")) {
      labs <- attr(col, "labels", exact = TRUE)
      # haven_labelled con muchos códigos = select_one con labels.
      if (!is.null(labs) && length(labs) > 0L) return("so")
    }
    if (is.factor(col)) return("so")
    if (is.numeric(col)) return("num")
    if (is.character(col) || is.logical(col)) {
      non_na <- col[!is.na(col) & nzchar(as.character(col))]
      if (!length(non_na)) return("texto")
      uniq <- length(unique(non_na))
      txt <- trimws(as.character(non_na))
      # Kobo escribe «NaN» cuando un calculate no tiene con qué operar: es vacío.
      txt <- txt[!tolower(txt) %in% c("nan", "na", "inf", "-inf")]
      # Una columna derivada (calculate, metadatos de la plataforma) llega como
      # texto: si todo es fecha ISO es fecha, y si todo es número con más de
      # diez valores distintos es numérica, no una «única» de cientos de códigos.
      if (length(txt) && all(grepl("^\\d{4}-\\d{2}-\\d{2}([ T].*)?$", txt))) return("fecha")
      if (length(txt) && uniq > 10L && all(grepl("^-?\\d+(\\.\\d+)?$", txt))) return("num")
      if (uniq / length(non_na) > 0.30) return("texto")
      return("so")  # baja cardinalidad → probablemente categorial
    }
  }

  # (4) fallback: asumimos SO (si el survey tiene el name pero no tipo claro).
  "so"
}

.explorar_norm_key <- function(x) {
  x <- trimws(as.character(x %||% ""))
  x <- tolower(x)
  x <- iconv(x, from = "", to = "ASCII//TRANSLIT", sub = "")
  x <- gsub("[^a-z0-9]+", "_", x)
  gsub("^_+|_+$", "", x)
}

.explorar_label_cols <- function(df) {
  if (is.null(df) || !ncol(df)) return(character(0))
  nms <- names(df)
  nms_l <- tolower(nms)
  preferred <- c(
    "label",
    "choice_label",
    "question_label"
  )
  pref_idx <- match(preferred, nms_l)
  pref_cols <- nms[pref_idx[!is.na(pref_idx)]]
  extra_cols <- c(
    grep("^label::", nms, ignore.case = TRUE, value = TRUE),
    grep("^label$", nms, ignore.case = TRUE, value = TRUE)
  )
  unique(c(pref_cols, extra_cols))
}

.explorar_match_row <- function(df, var) {
  if (is.null(df) || !nrow(df) || !("name" %in% names(df))) return(NA_integer_)
  var <- trimws(as.character(var %||% "")[1])
  if (is.na(var) || !nzchar(var)) return(NA_integer_)
  names_raw <- trimws(as.character(df$name %||% ""))
  key <- .explorar_norm_key(var)
  idx <- which(names_raw == var | .explorar_norm_key(names_raw) == key)[1]
  if (length(idx) && !is.na(idx)) idx else NA_integer_
}

.explorar_label_from_df <- function(df, var) {
  idx <- .explorar_match_row(df, var)
  if (is.na(idx)) return("")
  key <- .explorar_norm_key(var)
  fallback <- ""
  for (col in .explorar_label_cols(df)) {
    val <- trimws(as.character(df[[col]][idx] %||% ""))
    if (is.na(val) || !nzchar(val)) next
    # P29 (2026-12-08): solo se salta el rótulo que repite el código tal cual; "Sexo" para `sexo` es un rótulo
    # (antes la comparación sin mayúsculas lo descartaba y Explorar titulaba con el código).
    if (identical(val, var) || (.explorar_norm_key(val) == key && identical(tolower(val), val))) next
    if (!nzchar(fallback)) fallback <- val
    Encoding(val) <- "UTF-8"
    return(val)
  }
  if (nzchar(fallback) && .explorar_norm_key(fallback) == key) "" else fallback
}

.explorar_label_var_fallback_base <- function(var, instrumento) {
  base_var <- sub("([_./-][^_./-]+)$", "", var)
  if (!nzchar(base_var) || identical(base_var, var)) return("")
  suffix <- sub("^.*([_./-])", "", var)
  if (!nzchar(suffix)) return("")

  base_key <- .explorar_norm_key(base_var)
  base_names <- as.character(instrumento$survey$name %||% character(0))
  base_match <- if (length(base_names)) {
    !is.na(base_names) & (
      (base_names == base_var) | (.explorar_norm_key(base_names) == base_key)
    )
  } else logical(0)

  if (!"survey" %in% names(instrumento) || is.null(instrumento$survey) ||
      !"name" %in% names(instrumento$survey) || !any(base_match, na.rm = TRUE)) {
    return("")
  }

  for (surv in list(instrumento$survey_raw %||% NULL, instrumento$survey %||% NULL)) {
    lab <- .explorar_label_from_df(surv, base_var)
    if (!nzchar(lab)) next
    if (.explorar_norm_key(lab) != base_key) return(sprintf("%s (%s)", lab, suffix))
  }

  if (!is.null(instrumento$var_labels) && length(instrumento$var_labels)) {
    keys <- names(instrumento$var_labels)
    idx <- which(keys == base_var | .explorar_norm_key(keys) == base_key)[1]
    if (!is.na(idx)) {
      lab <- trimws(as.character(instrumento$var_labels[[idx]] %||% ""))
      if (nzchar(lab) && .explorar_norm_key(lab) != base_key) {
        return(sprintf("%s (%s)", lab, suffix))
      }
    }
  }
  ""
}

.explorar_list_name_for_var <- function(var, instrumento) {
  for (surv in list(instrumento$survey %||% NULL, instrumento$survey_raw %||% NULL)) {
    idx <- .explorar_match_row(surv, var)
    if (is.na(idx)) next
    if ("list_name" %in% names(surv)) {
      ln <- trimws(as.character(surv$list_name[idx] %||% ""))
      if (nzchar(ln)) return(ln)
    }
    if ("type" %in% names(surv)) {
      type <- trimws(as.character(surv$type[idx] %||% ""))
      if (grepl("^select_(one|multiple)\\s+", type)) {
        ln <- trimws(sub("^select_(one|multiple)\\s+", "", type))
        if (nzchar(ln)) return(ln)
      }
    }
  }
  ""
}

# -----------------------------------------------------------------------------
# Label humano de una variable (label del XLSForm, o el nombre si no hay)
# -----------------------------------------------------------------------------
# Una recodificada (`edad_recod`) que trae el mismo enunciado que su original
# salía dos veces igual en la lista de Explorar ("Edad (años)" y "Edad (años)").
# Se rotula como en Frecuencias y Cruces: con el sufijo "(Recodificada)".
.explorar_label_recod <- function(var, lab, instrumento) {
  if (!grepl("_recod$", var)) return(lab)
  original <- sub("_recod$", "", var)
  for (surv in list(instrumento$survey_raw %||% NULL, instrumento$survey %||% NULL)) {
    lab_o <- .explorar_label_from_df(surv, original)
    if (nzchar(lab_o) && identical(trimws(lab_o), trimws(lab))) return(paste0(lab, " (Recodificada)"))
  }
  lab
}

.explorar_label_var <- function(var, instrumento) {
  var <- trimws(as.character(var %||% "")[1])
  if (is.na(var) || !nzchar(var)) return("")
  for (surv in list(instrumento$survey_raw %||% NULL, instrumento$survey %||% NULL)) {
    lab <- .explorar_label_from_df(surv, var)
    if (nzchar(lab)) return(.explorar_label_recod(var, lab, instrumento))
  }

  lab <- .explorar_label_var_fallback_base(var, instrumento)
  if (nzchar(lab)) return(lab)

  if (!is.null(instrumento$var_labels) && length(instrumento$var_labels)) {
    keys <- names(instrumento$var_labels)
    idx <- which(keys == var | .explorar_norm_key(keys) == .explorar_norm_key(var))[1]
    if (!is.na(idx)) {
      lab <- trimws(as.character(instrumento$var_labels[[idx]] %||% ""))
      if (nzchar(lab) && .explorar_norm_key(lab) != .explorar_norm_key(var)) return(lab)
    }
  }
  var
}

# -----------------------------------------------------------------------------
# Mapa código → etiqueta para select_one (desde choices del instrumento)
# -----------------------------------------------------------------------------
.explorar_map_choices <- function(var, instrumento) {
  surv <- instrumento$survey %||% NULL
  ch   <- instrumento$choices %||% NULL
  ln <- .explorar_list_name_for_var(var, instrumento)
  if (is.na(ln) || !nzchar(ln)) return(NULL)
  if (!is.null(instrumento$orders_list)) {
    ord <- instrumento$orders_list[[var]] %||% instrumento$orders_list[[ln]]
    if (!is.null(ord) && !is.null(ord$names) && !is.null(ord$labels)) {
      out <- stats::setNames(as.character(ord$labels), as.character(ord$names))
      out <- out[nzchar(names(out))]
      if (length(out)) return(out)
    }
  }
  if (!is.null(instrumento$dicc_code_to_label) && !is.null(instrumento$dicc_code_to_label[[ln]])) {
    out <- instrumento$dicc_code_to_label[[ln]]
    out <- stats::setNames(as.character(unname(out)), as.character(names(out)))
    out <- out[nzchar(names(out))]
    if (length(out)) return(out)
  }
  if (is.null(surv) || is.null(ch)) return(NULL)
  if (!all(c("list_name", "name") %in% names(ch))) return(NULL)
  label_cols <- .explorar_label_cols(ch)
  if (!length(label_cols)) return(NULL)
  rows <- ch[as.character(ch$list_name) == ln |
               .explorar_norm_key(ch$list_name) == .explorar_norm_key(ln), , drop = FALSE]
  if (!nrow(rows)) return(NULL)
  labels <- rep("", nrow(rows))
  for (col in label_cols) {
    vals <- trimws(as.character(rows[[col]] %||% ""))
    take <- !nzchar(labels) & !is.na(vals) & nzchar(vals)
    labels[take] <- vals[take]
  }
  codes <- as.character(rows$name)
  labels[is.na(labels) | !nzchar(labels)] <- codes[is.na(labels) | !nzchar(labels)]
  Encoding(labels) <- "UTF-8"
  stats::setNames(labels, codes)
}

# -----------------------------------------------------------------------------
# Tabla de frecuencia SO con labels legibles
# -----------------------------------------------------------------------------
# Retorna data.frame con columnas code, label, n, pct. Excluye NAs y
# vacíos. Respeta orden del catálogo cuando está disponible.
.explorar_tab_frec_so <- function(df, var, instrumento) {
  if (!var %in% names(df)) return(NULL)
  raw <- df[[var]]
  x <- as.character(raw)
  x <- x[!is.na(x) & nzchar(x) & x != "NA"]
  if (!length(x)) return(NULL)
  # Labels desde choices.
  map_lab <- .explorar_map_choices(var, instrumento)
  # Si no hay choices, probar atributos haven_labelled.
  if (is.null(map_lab) && inherits(raw, "haven_labelled")) {
    labs <- attr(raw, "labels", exact = TRUE)
    if (!is.null(labs)) {
      map_lab <- stats::setNames(as.character(unname(labs)),
                                  as.character(names(labs)))
    }
  }
  tb <- as.data.frame(table(x), stringsAsFactors = FALSE)
  names(tb) <- c("code", "n")
  tb$n <- as.integer(tb$n)
  tb$label <- if (!is.null(map_lab)) {
    ifelse(tb$code %in% names(map_lab), unname(map_lab[tb$code]), tb$code)
  } else tb$code
  tb$label[is.na(tb$label) | !nzchar(tb$label)] <- tb$code[is.na(tb$label) | !nzchar(tb$label)]
  tb$pct <- tb$n / sum(tb$n)
  # Ordenar por orden del catálogo si existe; sino, por frecuencia desc.
  if (!is.null(map_lab)) {
    levels_cat <- names(map_lab)
    ord <- match(tb$code, levels_cat)
    ord[is.na(ord)] <- 1e9
    tb <- tb[order(ord), , drop = FALSE]
  } else {
    tb <- tb[order(-tb$n), , drop = FALSE]
  }
  rownames(tb) <- NULL
  tb
}

# -----------------------------------------------------------------------------
# Tabla de frecuencia SM (select_multiple) — basado en columnas dummy
# -----------------------------------------------------------------------------
# XLSForm genera columnas dummy por opción: `<var>.<opcion>` o `<var>/<opcion>`.
# Cuenta 1s en cada dummy y retorna % sobre el N de la tabla.
.explorar_tab_frec_sm <- function(df, var, instrumento) {
  var_esc <- gsub("([\\W])", "\\\\\\1", as.character(var)[1], perl = TRUE)
  dummy_cols <- grep(paste0("^", var_esc, "[/\\.]"), names(df), value = TRUE)
  n_total <- nrow(df)
  map_lab <- .explorar_map_choices(var, instrumento) %||% list()
  if (!length(dummy_cols) && var %in% names(df)) {
    tokens_by_row <- strsplit(as.character(df[[var]]), "\\s+")
    tokens <- unique(unlist(tokens_by_row, use.names = FALSE))
    tokens <- tokens[!is.na(tokens) & nzchar(tokens) & tokens != "NA"]
    if (!length(tokens)) return(NULL)
    if (length(map_lab)) {
      order_idx <- match(tokens, names(map_lab))
      order_idx[is.na(order_idx)] <- 1e9
      tokens <- tokens[order(order_idx, tokens)]
    }
    rows <- lapply(tokens, function(opt) {
      n1 <- sum(vapply(tokens_by_row, function(z) opt %in% z, logical(1)), na.rm = TRUE)
      lab <- if (opt %in% names(map_lab)) map_lab[[opt]] else opt
      data.frame(code = opt, label = lab, n = as.integer(n1),
                 pct = n1 / max(1L, n_total), stringsAsFactors = FALSE)
    })
    tb <- do.call(rbind, rows)
    tb <- tb[order(-tb$n), , drop = FALSE]
    rownames(tb) <- NULL
    return(tb)
  }
  if (!length(dummy_cols)) return(NULL)
  rows <- lapply(dummy_cols, function(col) {
    v <- df[[col]]
    # tratar 1/"1"/TRUE como marcado.
    n1 <- sum(as.character(v) %in% c("1", "TRUE", "true"), na.rm = TRUE)
    opt <- sub(paste0("^", var_esc, "[/\\.]"), "", col)
    lab <- if (opt %in% names(map_lab)) map_lab[[opt]] else opt
    data.frame(code = opt, label = lab, n = as.integer(n1),
               pct = n1 / max(1L, n_total), stringsAsFactors = FALSE)
  })
  tb <- do.call(rbind, rows)
  if (is.null(tb) || !nrow(tb)) return(NULL)
  tb <- tb[order(-tb$n), , drop = FALSE]
  rownames(tb) <- NULL
  tb
}

.explorar_wrap_label <- function(x, width = 36L) {
  x <- as.character(x %||% "")
  vapply(x, function(label) {
    paste(strwrap(label, width = width, simplify = FALSE)[[1]], collapse = "<br>")
  }, character(1))
}

.explorar_is_missing_value <- function(x) {
  xc <- as.character(x)
  is.na(x) | is.na(xc) | !nzchar(xc) | xc == "NA"
}

.explorar_responder_id_col <- function(df) {
  if (is.null(df) || !length(df)) return(NULL)
  names_df <- names(df)
  if (!length(names_df)) return(NULL)
  norm <- function(x) {
    x <- tolower(trimws(as.character(x)))
    x <- gsub("[^a-z0-9]+", "_", x)
    gsub("^_+|_+$", "", x)
  }
  names_norm <- norm(names_df)
  preferred <- c(
    "response_id", "respondent_id", "respondent", "submission_id",
    "uuid", "_uuid", "id", "_id", "case_id", "codigo_pucp", "codigo"
  )
  for (candidate in preferred) {
    hit <- which(names_norm == norm(candidate))[1]
    if (!is.na(hit)) return(names_df[hit])
  }
  NULL
}

.explorar_text_response_rows <- function(df, var, max_rows = 1000L) {
  if (is.null(df) || !(var %in% names(df))) return(list())
  raw <- as.character(df[[var]])
  keep <- which(!.explorar_is_missing_value(raw))
  if (!length(keep)) return(list())
  max_rows <- suppressWarnings(as.integer(max_rows %||% 1000L))
  if (is.na(max_rows) || max_rows < 1L) max_rows <- 1000L
  if (length(keep) > max_rows) keep <- keep[seq_len(max_rows)]

  id_col <- .explorar_responder_id_col(df)
  ids <- if (!is.null(id_col) && id_col %in% names(df)) {
    as.character(df[[id_col]])
  } else {
    sprintf("Fila %s", seq_len(nrow(df)))
  }
  ids[is.na(ids) | !nzchar(ids)] <- sprintf("Fila %s", which(is.na(ids) | !nzchar(ids)))

  lapply(keep, function(i) {
    list(
      row = as.integer(i),
      respondent_id = as.character(ids[i] %||% sprintf("Fila %s", i)),
      response = as.character(raw[i] %||% "")
    )
  })
}

# -----------------------------------------------------------------------------
# .num_viz_range: devuelve el rango ideal para mostrar una variable numérica.
#
# Criterio:
#   - Si NO hay outliers "duros" (Tukey con k=5: valores fuera de
#     [Q1 - 5·IQR, Q3 + 5·IQR]), se muestra el rango completo [min, max].
#     No hay razón para recortar datos que son solo colas razonables.
#   - Si SÍ hay outliers duros (típicamente errores de captura como
#     edad=7173), el chart se recorta al p1–p99 para que la mayoría
#     de los datos se vea bien y los absurdos quedan fuera del plot.
#
# Devuelve list(lo, hi, n_anom, full_range, raw_min, raw_max).
# NULL si x está vacío.
#
# La motivación: antes usábamos p1-p99 siempre, lo que generaba falsa
# alarma cuando la distribución era normal (una variable con 384 casos
# entre 20 y 84 años NO tiene nada anómalo, aunque 2% esté "fuera" de
# cualquier p1-p99 arbitrario).
# -----------------------------------------------------------------------------
.num_viz_range <- function(x, k_tukey = 5) {
  x <- x[is.finite(x)]
  if (!length(x)) return(NULL)
  raw_min <- min(x); raw_max <- max(x)
  if (raw_min == raw_max) return(NULL)

  # Criterio Tukey extendido — sólo valores muy fuera del IQR cuentan.
  qs <- suppressWarnings(stats::quantile(x, c(0.25, 0.75), na.rm = TRUE, names = FALSE))
  iqr <- if (length(qs) == 2L) qs[2] - qs[1] else 0
  n_anom <- 0L
  if (is.finite(iqr) && iqr > 0) {
    tukey_lo <- qs[1] - k_tukey * iqr
    tukey_hi <- qs[2] + k_tukey * iqr
    n_anom <- sum(x < tukey_lo) + sum(x > tukey_hi)
  }

  if (n_anom == 0L) {
    # Rango completo con pequeño padding para que no peguen al borde.
    span <- raw_max - raw_min
    pad <- max(span * 0.02, 0)
    return(list(
      lo = raw_min - pad, hi = raw_max + pad,
      n_anom = 0L, full_range = TRUE,
      raw_min = raw_min, raw_max = raw_max
    ))
  }

  # Hay anómalos — recortamos al p1-p99 para la visualización.
  qs99 <- suppressWarnings(stats::quantile(x, c(0.01, 0.99), na.rm = TRUE, names = FALSE))
  if (length(qs99) != 2L || any(!is.finite(qs99)) || qs99[1] >= qs99[2]) {
    return(list(
      lo = raw_min, hi = raw_max,
      n_anom = n_anom, full_range = FALSE,
      raw_min = raw_min, raw_max = raw_max
    ))
  }
  lo <- qs99[1]; hi <- qs99[2]
  span <- hi - lo
  pad <- max(span * 0.02, 0)
  list(
    lo = lo - pad, hi = hi + pad,
    n_anom = n_anom, full_range = FALSE,
    raw_min = raw_min, raw_max = raw_max
  )
}

# Formatea un número para subtitles: entero sin decimales si cabe, un
# decimal si no. Ayuda a que "mediana 41" se vea mejor que "mediana 41.00".
.fmt_num <- function(x) {
  if (!is.finite(x)) return("—")
  if (x == round(x) && abs(x) < 1e6) return(format(as.integer(x), big.mark = ","))
  format(round(x, 1), big.mark = ",", nsmall = 0, trim = TRUE)
}

# Frase del recorte para el subtitle, amigable y sin alarma:
#   - Sin anómalos:  ""                        (no mencionamos recorte)
#   - Con anómalos:  " · 3 valores fuera de escala (máx 7,173)"
.clip_phrase <- function(clip) {
  if (is.null(clip) || clip$full_range || clip$n_anom == 0L) return("")
  plural <- if (clip$n_anom == 1L) "" else "es"
  sprintf(" · %d valor%s fuera de escala (máx %s)",
           clip$n_anom, plural, .fmt_num(clip$raw_max))
}

# -----------------------------------------------------------------------------
# KPIs básicos por tipo
# -----------------------------------------------------------------------------
.explorar_kpi_cards <- function(df, var, tipo, instrumento = NULL) {
  if (tipo == "sm") {
    tab_sm <- .explorar_tab_frec_sm(df, var, instrumento %||% list())
    if (is.null(tab_sm) || !nrow(tab_sm)) {
      return(list(vd_kpi_card(title = "Variable", value = "—",
                               subtitle = "No existe en la base",
                               severidad = "warn")))
    }
    var_esc <- gsub("([\\W])", "\\\\\\1", as.character(var)[1], perl = TRUE)
    dummy_cols <- grep(paste0("^", var_esc, "[/\\.]"), names(df), value = TRUE)
    n_total <- nrow(df)
    if (length(dummy_cols)) {
      raw_rows <- lapply(dummy_cols, function(col) as.character(df[[col]]))
      available <- Reduce(`|`, lapply(raw_rows, function(x) !is.na(x) & nzchar(x) & x != "NA"))
    } else if (var %in% names(df)) {
      x <- as.character(df[[var]])
      available <- !is.na(x) & nzchar(x) & x != "NA"
    } else {
      available <- rep(FALSE, n_total)
    }
    n_validos <- sum(available, na.rm = TRUE)
    n_na <- n_total - n_validos
    pct_na <- if (n_total > 0L) n_na / n_total else 0
    sev_na <- if (pct_na < 0.05) "success" else if (pct_na < 0.20) "warn" else "danger"

    return(list(
      vd_kpi_card(
        title = "Total casos",
        value = as.integer(n_total),
        subtitle = "Filas en la base",
        severidad = "neutral",
        icon = "database"
      ),
      vd_kpi_card(
        title = "Respondentes con dato",
        value = as.integer(n_validos),
        subtitle = sprintf("%.1f%% de la base", 100 * (1 - pct_na)),
        severidad = if (n_validos > 0L) "success" else "warn",
        icon = "check-circle"
      ),
      vd_kpi_card(
        title = "Sin respuesta",
        value = sprintf("%.1f%%", 100 * pct_na),
        subtitle = sprintf("%d de %d casos sin marca en la selección múltiple", as.integer(n_na), as.integer(n_total)),
        severidad = sev_na,
        icon = "alert-circle"
      ),
      vd_kpi_card(
        title = "Opciones activas",
        value = as.integer(sum(tab_sm$n > 0, na.rm = TRUE)),
        subtitle = sprintf("%d opciones con al menos una marca", nrow(tab_sm)),
        severidad = "neutral",
        icon = "list"
      )
    ))
  }

  if (!var %in% names(df)) {
    return(list(vd_kpi_card(title = "Variable", value = "—",
                             subtitle = "No existe en la base",
                             severidad = "warn")))
  }
  col <- df[[var]]
  n_total <- length(col)
  n_na <- sum(.explorar_is_missing_value(col))
  n_validos <- n_total - n_na
  pct_na <- if (n_total > 0L) n_na / n_total else 0
  sev_na <- if (pct_na < 0.05) "success" else if (pct_na < 0.20) "warn" else "danger"

  base_kpis <- list(
    vd_kpi_card(
      title = "Total casos",
      value = as.integer(n_total),
      subtitle = "Filas en la base",
      severidad = "neutral",
      icon = "database"
    ),
    vd_kpi_card(
      title = "Válidos",
      value = as.integer(n_validos),
      subtitle = sprintf("%.1f%% de la base", 100 * (1 - pct_na)),
      severidad = if (n_validos > 0L) "success" else "warn",
      icon = "check-circle"
    ),
    vd_kpi_card(
      title = "Missing",
      value = sprintf("%.1f%%", 100 * pct_na),
      subtitle = sprintf("%d de %d casos sin valor", as.integer(n_na), as.integer(n_total)),
      severidad = sev_na,
      icon = "alert-circle"
    )
  )

  # Específicos numéricos.
  if (tipo == "num") {
    x <- suppressWarnings(as.numeric(col))
    x <- x[is.finite(x)]
    if (length(x) > 0L) {
      base_kpis <- c(base_kpis, list(
        vd_kpi_card(
          title = "Media / Mediana",
          value = sprintf("%.2f / %.2f", mean(x), stats::median(x)),
          subtitle = sprintf("Rango: %.2f – %.2f", min(x), max(x)),
          severidad = "neutral",
          icon = "trending-up"
        )
      ))
    }
  }

  base_kpis
}

# -----------------------------------------------------------------------------
# Chart principal por tipo
# -----------------------------------------------------------------------------
.explorar_chart_univariado <- function(df, var, tipo, instrumento) {
  label <- .explorar_label_var(var, instrumento)
  titulo <- sprintf("Distribución de %s", label)

  if (tipo == "so") {
    tab <- .explorar_tab_frec_so(df, var, instrumento)
    if (is.null(tab) || !nrow(tab)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(var = var, tipo = tipo,
                    empty_hint = "Sin casos para graficar.")
      ))
    }
    lim <- .interactivo_limit_levels(tab$label, max_levels = 20L)
    keep <- lim$visible
    tab <- tab[tab$label %in% keep, , drop = FALSE]
    pal_so <- grDevices::colorRampPalette(c("#dbe8ff", "#7aa2f8", "#2457d6", "#002457"))(nrow(tab))
    traces <- lapply(seq_len(nrow(tab)), function(i) {
      show_text <- as.numeric(tab$pct[i]) >= 0.05
      list(
        type = "bar",
        name = as.character(tab$label[i]),
        orientation = "h",
        x = list(as.numeric(tab$pct[i])),
        y = list("Distribución"),
        text = list(if (show_text) sprintf("%.1f%%", 100 * tab$pct[i]) else ""),
        textposition = "inside",
        insidetextanchor = "middle",
        marker = list(color = pal_so[i]),
        hovertemplate = sprintf(
          "%s<br>n=%d<br>%s<extra></extra>",
          as.character(tab$label[i]),
          as.integer(tab$n[i]),
          sprintf("%.1f%%", 100 * tab$pct[i])
        )
      )
    })
    layout <- utils::modifyList(
      pulso_plotly_layout_base(
        height = max(180L, 140L + 8L * nrow(tab)),
        margin = list(l = 36, r = 24, t = 12, b = 52),
        showlegend = TRUE,
        legend = list(
          orientation = "h",
          y = -0.24,
          x = 0.5,
          xanchor = "center",
          traceorder = "reversed"
        )
      ),
      list(
        barmode = "stack",
        xaxis = utils::modifyList(
          pulso_plotly_axis(title = NULL),
          list(tickformat = ",.0%", range = c(0, 1))
        ),
        yaxis = utils::modifyList(
          pulso_plotly_axis(title = NULL),
          list(showticklabels = FALSE)
        )
      )
    )
    return(list(
      version = 1L,
      kind = "bar_stack",
      title = titulo,
      subtitle = sprintf("Selección única — barra apilada con %d categorías válidas.", nrow(tab)),
      meta = list(
        var = var,
        tipo = tipo,
        n_categorias = nrow(tab),
        n_total = sum(tab$n),
        eyebrow = "Selección única",
        note = "Cada segmento muestra la participación de una categoría sobre el total válido."
      ),
      plotly = list(
        data = traces,
        layout = layout,
        config = pulso_plotly_config_base()
      ),
      actions = list()
    ))
  }

  if (tipo == "sm") {
    tab <- .explorar_tab_frec_sm(df, var, instrumento)
    if (is.null(tab) || !nrow(tab)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(var = var, tipo = tipo,
                    empty_hint = "Sin casos para graficar.")
      ))
    }
    lim <- .interactivo_limit_levels(tab$label, max_levels = 20L)
    keep <- lim$visible
    tab <- tab[tab$label %in% keep, , drop = FALSE]
    labels_wrapped <- .explorar_wrap_label(tab$label, width = 42L)
    trace <- list(
      type = "bar",
      orientation = "h",
      x = as.numeric(tab$pct),
      y = labels_wrapped,
      hovertext = as.character(tab$label),
      text = sprintf("%.1f%%", 100 * tab$pct),
      textposition = "outside",
      cliponaxis = FALSE,
      marker = list(color = pulso_plotly_palette()$success),
      customdata = as.integer(tab$n),
      hovertemplate = "%{hovertext}<br>%{text}<br>Menciones: %{customdata}<extra></extra>"
    )
    layout <- utils::modifyList(
      pulso_plotly_layout_base(
        height = max(280L, 36L * nrow(tab) + 110L),
        margin = list(l = 280, r = 64, t = 12, b = 56),
        showlegend = FALSE
      ),
      list(
        xaxis = utils::modifyList(
          pulso_plotly_axis(title = "Porcentaje de respondentes"),
          list(
            tickformat = ",.0%",
            range = c(0, max(0.05, min(1, max(tab$pct, na.rm = TRUE) * 1.15)))
          )
        ),
        yaxis = utils::modifyList(
          pulso_plotly_axis(title = NULL, autorange = "reversed"),
          list(automargin = TRUE)
        )
      )
    )
    return(list(
      version = 1L,
      kind = "bar_h",
      title = titulo,
      subtitle = sprintf("Selección múltiple — porcentaje sobre %d respondentes.", nrow(df)),
      meta = list(
        var = var,
        tipo = tipo,
        n_categorias = nrow(tab),
        n_total = nrow(df),
        eyebrow = "Selección múltiple",
        note = "Las etiquetas muestran el porcentaje con 1 decimal sobre el total de respondentes."
      ),
      plotly = list(
        data = list(trace),
        layout = layout,
        config = pulso_plotly_config_base()
      ),
      actions = list()
    ))
  }

  if (tipo == "num") {
    x <- suppressWarnings(as.numeric(df[[var]]))
    x <- x[is.finite(x)]
    if (!length(x)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(var = var, tipo = tipo,
                    empty_hint = "Sin valores numéricos para graficar.")
      ))
    }
    # Rango visible: completo si no hay outliers duros; recortado si sí.
    # Ver .num_viz_range para el criterio.
    clip <- .num_viz_range(x)
    trace <- list(
      type = "histogram",
      x = x,
      marker = list(
        color = "#7c3aed",
        line = list(color = "#ffffff", width = 1.5)
      ),
      hovertemplate = "Rango: %{x}<br>n=%{y}<extra></extra>"
    )
    if (!is.null(clip)) {
      # xbins alineados al rango visible → bins más representativos.
      trace$xbins <- list(
        start = clip$lo,
        end = clip$hi,
        size = (clip$hi - clip$lo) / 30
      )
    }
    xaxis_spec <- pulso_plotly_axis(title = label)
    if (!is.null(clip)) xaxis_spec$range <- c(clip$lo, clip$hi)
    layout <- utils::modifyList(
      pulso_plotly_layout_base(
        height = 320L,
        margin = list(l = 56, r = 24, t = 16, b = 48),
        showlegend = FALSE
      ),
      list(
        xaxis = xaxis_spec,
        yaxis = pulso_plotly_axis(title = "Frecuencia")
      )
    )
    med <- stats::median(x, na.rm = TRUE)
    # Subtitle corto y natural: casos, mediana, rango. "Rango típico"
    # sólo si recortamos. La frase de fuera-de-escala sólo si hay anómalos.
    range_lo <- if (!is.null(clip)) clip$lo else min(x)
    range_hi <- if (!is.null(clip)) clip$hi else max(x)
    range_word <- if (!is.null(clip) && !clip$full_range) "rango típico" else "rango"
    return(list(
      version = 1L, kind = "histogram",
      title = titulo,
      subtitle = sprintf("%d casos · mediana %s · %s %s a %s%s",
                          length(x),
                          .fmt_num(med),
                          range_word,
                          .fmt_num(range_lo), .fmt_num(range_hi),
                          .clip_phrase(clip)),
      meta = list(
        var = var,
        tipo = tipo,
        n_validos = length(x),
        eyebrow = "Numérica"
      ),
      plotly = list(data = list(trace), layout = layout,
                    config = pulso_plotly_config_base()),
      actions = list()
    ))
  }

  if (tipo == "texto") {
    rows <- .explorar_text_response_rows(df, var)
    n_validos <- length(rows)
    n_total <- nrow(df)
    return(list(
      version = 1L,
      kind = "table",
      title = sprintf("Respuestas abiertas de %s", label),
      subtitle = sprintf("%d respuesta%s abierta%s%s.",
                          n_validos,
                          if (n_validos == 1L) "" else "s",
                          if (n_validos == 1L) "" else "s",
                          if (n_validos >= 1000L) " mostradas (límite de vista)" else ""),
      meta = list(
        var = var,
        tipo = tipo,
        n_validos = as.integer(n_validos),
        n_total = as.integer(n_total),
        eyebrow = "Respuesta abierta",
        note = "Vista de lectura: muestra el identificador disponible y la respuesta textual."
      ),
      plotly = list(data = list(), layout = list(),
                    config = pulso_plotly_config_base()),
      actions = list(),
      text_rows = rows
    ))
  }

  vd_bar_h(
    title = titulo, labels = character(), values = numeric(),
    meta = list(var = var, tipo = tipo,
                empty_hint = "Explorar datos soporta selección única, selección múltiple, variables numéricas y respuestas abiertas.")
  )
}

# -----------------------------------------------------------------------------
# Inventario de variables por sección
# -----------------------------------------------------------------------------
# Devuelve lista con: { n_variables, secciones = [{nombre, variables = [...]}] }
# Cada variable: { name, label, tipo, n_validos, n_nulos }.
.explorar_inventario <- function(data, instrumento) {
  if (is.null(data) || !ncol(data)) {
    return(list(n_variables = 0L, secciones = list()))
  }
  surv <- instrumento$survey %||% NULL
  sm <- instrumento$meta$section_map %||% NULL

  # Mapa variable → sección (nombre legible). Si no hay section_map,
  # tratamos todo como "General".
  var_seccion <- character(0)
  if (!is.null(surv) && "name" %in% names(surv)) {
    # Recorrer el survey de arriba a abajo y propagar la sección actual.
    current <- "General"
    for (i in seq_len(nrow(surv))) {
      t <- tolower(as.character(surv$type[i] %||% ""))
      nm <- as.character(surv$name[i] %||% "")
      if (grepl("^begin[_ ]group$", t) || grepl("^begin[_ ]repeat$", t)) {
        current <- if (nzchar(nm)) nm else current
      } else if (grepl("^end[_ ]group$", t) || grepl("^end[_ ]repeat$", t)) {
        current <- "General"
      } else if (nzchar(nm)) {
        var_seccion[nm] <- current
      }
    }
  }

  # Filtrar variables del df que existan en el survey (o todas si no hay).
  nombres_df <- names(data)
  # SM madre: si existe var.opcion o var/opcion, reconocemos `var` aunque
  # no exista como columna directa.
  sm_madres <- if (!is.null(surv) && all(c("name", "type") %in% names(surv))) {
    m <- !is.na(surv$name) &
         grepl("^select_multiple(\\s|$)", tolower(as.character(surv$type)))
    as.character(surv$name[m])
  } else character(0)

  # La madre se nombra como la trae la base, que puede venir en minúsculas.
  sm_madres <- vapply(sm_madres, function(m) {
    m_esc <- gsub("([\\W])", "\\\\\\1", m, perl = TRUE)
    hit <- grep(paste0("^", m_esc, "[/\\.]"), nombres_df, value = TRUE, ignore.case = TRUE)
    if (length(hit)) sub("[/\\.][^/\\.]*$", "", hit[1]) else m
  }, character(1), USE.NAMES = FALSE)

  var_candidatas <- unique(c(nombres_df, sm_madres))
  var_candidatas <- var_candidatas[!is.na(var_candidatas) & nzchar(var_candidatas)]

  # Excluir columnas dummy de SM, meta-columnas técnicas y etiquetas.
  dummy_patterns <- if (length(sm_madres)) {
    paste0("^(", paste(gsub("([\\W])", "\\\\\\1", sm_madres, perl = TRUE), collapse = "|"), ")[/\\.]")
  } else NULL
  excluir <- c("meta", "start", "end", "today", "deviceid", "_uuid",
                "_submission_time", "_id", "_submitted_by", "_index",
                "_parent_table_name", "_parent_index")
  var_candidatas <- var_candidatas[!var_candidatas %in% excluir]
  # Columnas de sistema de la plataforma (`_status`, `formhub.uuid`,
  # `meta.instanceid`, `__version__`) no son preguntas: fuera, salvo que el
  # formulario las declare.
  en_survey <- if (!is.null(surv) && "name" %in% names(surv)) {
    tolower(var_candidatas) %in% tolower(as.character(surv$name))
  } else rep(TRUE, length(var_candidatas))
  de_sistema <- grepl("^_|^(formhub|meta)[/.]", var_candidatas, ignore.case = TRUE)
  var_candidatas <- var_candidatas[!(de_sistema & !en_survey)]
  if (!is.null(dummy_patterns)) {
    var_candidatas <- var_candidatas[!grepl(dummy_patterns, var_candidatas)]
  }

  # Armar meta por variable.
  meta_rows <- lapply(var_candidatas, function(v) {
    tipo <- .explorar_tipo_var(v, survey = surv, df = data)
    # Contar válidos/nulos. Para SM, usar la 1ra columna dummy como proxy.
    col_name <- v
    if (tipo == "sm" && !(v %in% nombres_df)) {
      v_esc <- gsub("([\\W])", "\\\\\\1", v, perl = TRUE)
      dcols <- grep(paste0("^", v_esc, "[/\\.]"), nombres_df, value = TRUE)
      col_name <- dcols[1] %||% v
    }
    col <- if (col_name %in% nombres_df) data[[col_name]] else NULL
    n_total <- nrow(data)
    if (is.null(col)) {
      n_validos <- 0L; n_nulos <- n_total
    } else {
      n_na <- sum(.explorar_is_missing_value(col))
      n_nulos <- as.integer(n_na)
      n_validos <- as.integer(n_total - n_na)
    }
    list(
      name = v,
      label = .explorar_label_var(v, instrumento),
      tipo = tipo,
      n_validos = n_validos,
      n_nulos = n_nulos,
      seccion = unname(var_seccion[v]) %||% "General"
    )
  })
  meta_rows <- Filter(function(r) r$tipo %in% c("so", "sm", "num", "fecha", "texto"), meta_rows)

  # Agrupar por sección. Cada sección lleva el rótulo de su grupo en el
  # formulario (`etiqueta`, ítem 38 del checklist del practicante) si lo tiene
  # y es distinto del nombre; si no, va sin `etiqueta` y la lista muestra el
  # nombre del grupo.
  secciones_chr <- vapply(meta_rows, function(r) r$seccion, character(1))
  sec_order <- unique(secciones_chr)
  rotulos_grupo <- if (!is.null(surv) && "name" %in% names(surv)) .survey_label_map(surv) else character(0)
  etiqueta_de <- function(sec) {
    if (identical(sec, "General") || !(sec %in% names(rotulos_grupo))) return(NULL)
    et <- trimws(as.character(rotulos_grupo[[sec]]))
    if (is.na(et) || !nzchar(et) || identical(et, sec)) NULL else et
  }
  secciones_out <- lapply(sec_order, function(sec) {
    idx <- which(secciones_chr == sec)
    vars <- lapply(meta_rows[idx], function(r) {
      list(
        name = r$name, label = r$label, tipo = r$tipo,
        n_validos = r$n_validos, n_nulos = r$n_nulos
      )
    })
    c(list(nombre = sec), if (!is.null(et <- etiqueta_de(sec))) list(etiqueta = et), list(variables = vars))
  })

  list(n_variables = length(meta_rows), secciones = secciones_out)
}

# -----------------------------------------------------------------------------
# Público: build_view_univariado (con filtros opcionales)
# -----------------------------------------------------------------------------
build_view_univariado <- function(data, var, instrumento, filtros = NULL) {
  surv <- instrumento$survey %||% NULL
  data_f <- .explorar_apply_filtros(data, filtros, survey = surv)
  tipo <- .explorar_tipo_var(var, survey = surv, df = data_f)
  kpis <- .explorar_kpi_cards(data_f, var, tipo, instrumento)
  chart <- .explorar_chart_univariado(data_f, var, tipo, instrumento)
  n_tras_filtro <- nrow(data_f)
  n_total <- nrow(data)
  list(
    ok = TRUE,
    var = var,
    tipo = tipo,
    label = .explorar_label_var(var, instrumento),
    kpis = kpis,
    chart = chart,
    dist = explorador_distribucion(data_f, var, instrumento),  # E6 (explorador_distribucion.R)
    n_tras_filtro = as.integer(n_tras_filtro),
    n_total = as.integer(n_total),
    filtros_aplicados = length(filtros %||% list())
  )
}

# -----------------------------------------------------------------------------
# Público: build_view_bivariado (SO×SO, SO×SM, SO×NUM con filtros opcionales)
# -----------------------------------------------------------------------------
build_view_bivariado <- function(data, var_x, var_y, instrumento, filtros = NULL) {
  surv <- instrumento$survey %||% NULL
  data <- .explorar_apply_filtros(data, filtros, survey = surv)
  tipo_x <- .explorar_tipo_var(var_x, survey = surv, df = data)
  tipo_y <- .explorar_tipo_var(var_y, survey = surv, df = data)
  label_x <- .explorar_label_var(var_x, instrumento)
  label_y <- .explorar_label_var(var_y, instrumento)

  titulo <- sprintf("%s × %s", label_x, label_y)

  # SO × SO: bar_stack con x=categorías de var_x, serie por var_y.
  if (tipo_x == "so" && tipo_y == "so") {
    if (!(var_x %in% names(data)) || !(var_y %in% names(data))) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Alguna variable no existe en la base.")
      ))
    }
    map_x <- .explorar_map_choices(var_x, instrumento)
    map_y <- .explorar_map_choices(var_y, instrumento)
    xv <- as.character(data[[var_x]])
    yv <- as.character(data[[var_y]])
    ok <- !is.na(xv) & nzchar(xv) & xv != "NA" &
          !is.na(yv) & nzchar(yv) & yv != "NA"
    xv <- xv[ok]; yv <- yv[ok]
    if (!length(xv)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Sin casos válidos en ambas variables.")
      ))
    }
    xv_lab <- if (!is.null(map_x)) unname(map_x[xv]) else xv
    xv_lab[is.na(xv_lab)] <- xv[is.na(xv_lab)]
    yv_lab <- if (!is.null(map_y)) unname(map_y[yv]) else yv
    yv_lab[is.na(yv_lab)] <- yv[is.na(yv_lab)]

    x_levels <- if (!is.null(map_x)) unique(unname(map_x)) else sort(unique(xv_lab))
    y_levels <- if (!is.null(map_y)) unique(unname(map_y)) else sort(unique(yv_lab))
    x_levels <- x_levels[x_levels %in% xv_lab]
    y_levels <- y_levels[y_levels %in% yv_lab]

    # Total por nivel de X — usado para (a) normalizar al 100% (via
    # `barnorm = "percent"` en layout) y (b) anotar el N total encima
    # de cada barra para que el eje 0-100% no borre la magnitud real.
    n_total_por_x <- vapply(x_levels, function(xl) sum(xv_lab == xl),
                             integer(1))

    traces <- lapply(y_levels, function(yl) {
      counts <- vapply(x_levels, function(xl) sum(xv_lab == xl & yv_lab == yl),
                        integer(1))
      # % = count / total del nivel X (0 si el nivel está vacío).
      pct <- ifelse(n_total_por_x > 0,
                     100 * counts / n_total_por_x,
                     0)
      # customdata: matriz con [count, pct] por punto — habilita mostrar
      # tanto el valor absoluto como el % en el hover, aun cuando la
      # barra está normalizada al 100% por barnorm.
      cd <- matrix(c(as.integer(counts), as.numeric(pct)), ncol = 2L)
      list(
        type = "bar",
        name = yl,
        x = x_levels,
        y = as.integer(counts),
        customdata = cd,
        hovertemplate = sprintf(
          paste0("%s = %%{x}<br>%s = %s<br>",
                 "n = %%{customdata[0]} (%%{customdata[1]:.1f}%%)<extra></extra>"),
          label_x, label_y, yl
        )
      )
    })

    # Anotaciones con el N total por cada nivel del eje X. Van arriba
    # del 100% en el eje Y (y = 100, yshift = 12) — así el porcentaje
    # se lee dentro del chart y la magnitud absoluta queda visible
    # sin ocupar el eje Y.
    annotations <- lapply(seq_along(x_levels), function(i) {
      list(
        x = x_levels[i],
        y = 100,
        text = sprintf("N=%s", format(n_total_por_x[i], big.mark = ",")),
        xref = "x",
        yref = "y",
        showarrow = FALSE,
        yshift = 14,
        font = list(size = 11, color = "#5f6b7a", family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif")
      )
    })

    layout <- list(
      barmode = "stack",
      barnorm = "percent",
      margin = list(l = 56, r = 24, t = 36, b = 80),
      xaxis = list(title = list(text = label_x), tickangle = -20,
                    automargin = TRUE),
      yaxis = list(title = list(text = "Proporción"),
                    ticksuffix = "%",
                    range = c(0, 100),
                    gridcolor = "#e5e7eb"),
      plot_bgcolor = "#ffffff", paper_bgcolor = "#ffffff",
      legend = list(orientation = "h", y = -0.3, traceorder = "reversed"),
      annotations = annotations,
      height = 380L
    )
    return(list(
      version = 1L, kind = "bar_stack",
      title = titulo,
      subtitle = sprintf("n=%d casos válidos.", length(xv)),
      meta = list(var_x = var_x, var_y = var_y,
                  tipo_x = tipo_x, tipo_y = tipo_y),
      plotly = list(data = traces, layout = layout,
                    config = list(displayModeBar = FALSE, responsive = TRUE)),
      actions = list()
    ))
  }

  # SO × SM: chip_bars. Por cada opción SM mostramos barra (fill-only)
  # segmentada por var_x (SO).
  if (tipo_x == "so" && tipo_y == "sm") {
    tab_sm <- .explorar_tab_frec_sm(data, var_y, instrumento)
    if (is.null(tab_sm) || !nrow(tab_sm) || !(var_x %in% names(data))) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(tipo_x = tipo_x, tipo_y = tipo_y,
                    empty_hint = "Sin dummies SM para graficar.")
      ))
    }
    map_x <- .explorar_map_choices(var_x, instrumento)
    xv_raw <- as.character(data[[var_x]])
    ok <- !is.na(xv_raw) & nzchar(xv_raw) & xv_raw != "NA"
    df_ok <- data[ok, , drop = FALSE]
    xv <- xv_raw[ok]
    xv_lab <- if (!is.null(map_x)) unname(map_x[xv]) else xv
    xv_lab[is.na(xv_lab)] <- xv[is.na(xv_lab)]
    x_levels <- if (!is.null(map_x)) unique(unname(map_x)) else sort(unique(xv_lab))
    x_levels <- x_levels[x_levels %in% xv_lab]
    # Para cada opción SM (fila de tab_sm) armamos una barra apilada
    # por x_levels.
    var_esc <- gsub("([\\W])", "\\\\\\1", var_y, perl = TRUE)
    traces <- list()
    # Trace por x_level (color por categoría de var_x) — cada trace tiene
    # y=opciones SM, x=proporción que marcó esa opción en ese x_level.
    n_total_por_x <- vapply(x_levels, function(xl) sum(xv_lab == xl),
                             integer(1))
    for (i in seq_along(x_levels)) {
      xl <- x_levels[i]
      n_cat <- n_total_por_x[i]
      if (n_cat == 0L) next
      vals <- vapply(tab_sm$code, function(opt_code) {
        # Detectar columna dummy.
        cname <- NULL
        for (sep in c(".", "/")) {
          cn <- paste0(var_y, sep, opt_code)
          if (cn %in% names(df_ok)) { cname <- cn; break }
        }
        if (is.null(cname) && var_y %in% names(df_ok)) {
          toks <- strsplit(as.character(df_ok[[var_y]]), "\\s+")
          return(sum(vapply(toks[xv_lab == xl], function(z) opt_code %in% z, logical(1)), na.rm = TRUE) / n_cat)
        }
        if (is.null(cname)) return(0)
        col <- df_ok[[cname]]
        vv <- as.character(col)[xv_lab == xl]
        sum(vv %in% c("1", "TRUE", "true"), na.rm = TRUE) / n_cat
      }, numeric(1))
      traces[[length(traces) + 1L]] <- list(
        type = "bar",
        orientation = "h",
        name = as.character(xl),
        x = as.numeric(vals),
        y = as.character(tab_sm$label),
        hovertemplate = sprintf("%%{y}<br>%s = %%{x:.1%%}<extra>%s</extra>",
                                 xl, xl)
      )
    }
    layout <- list(
      barmode = "group",
      margin = list(l = 200, r = 24, t = 16, b = 60),
      xaxis = list(title = list(text = "Proporción dentro de la categoría"),
                    tickformat = ",.0%", range = c(0, 1),
                    gridcolor = "#e5e7eb"),
      yaxis = list(automargin = TRUE, autorange = "reversed"),
      plot_bgcolor = "#ffffff", paper_bgcolor = "#ffffff",
      legend = list(orientation = "h", y = -0.15),
      height = max(300L, 32L * nrow(tab_sm) + 140L)
    )
    return(list(
      version = 1L, kind = "chip_bars",
      title = titulo,
      subtitle = sprintf(
        "Cada barra compara la proporción que marcó la opción según %s.",
        label_x
      ),
      meta = list(var_x = var_x, var_y = var_y,
                  tipo_x = tipo_x, tipo_y = tipo_y),
      plotly = list(data = traces, layout = layout,
                    config = list(displayModeBar = FALSE, responsive = TRUE)),
      actions = list()
    ))
  }

  # SO × NUM: boxplot por categoría de SO.
  if (tipo_x == "so" && tipo_y == "num") {
    if (!(var_x %in% names(data)) || !(var_y %in% names(data))) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Variables no presentes en la base.")
      ))
    }
    map_x <- .explorar_map_choices(var_x, instrumento)
    xv <- as.character(data[[var_x]])
    yv <- suppressWarnings(as.numeric(data[[var_y]]))
    ok <- !is.na(xv) & nzchar(xv) & xv != "NA" & is.finite(yv)
    xv <- xv[ok]; yv <- yv[ok]
    if (!length(xv)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Sin casos válidos en ambas variables.")
      ))
    }
    xv_lab <- if (!is.null(map_x)) unname(map_x[xv]) else xv
    xv_lab[is.na(xv_lab)] <- xv[is.na(xv_lab)]
    cats <- if (!is.null(map_x)) unique(unname(map_x)) else sort(unique(xv_lab))
    cats <- cats[cats %in% xv_lab]
    # Solo recorta si hay outliers duros (ver .num_viz_range).
    clip <- .num_viz_range(yv)
    trace <- list(
      type = "box",
      x = as.character(xv_lab),
      y = as.numeric(yv),
      boxpoints = "outliers",
      marker = list(color = "#2563eb"),
      line = list(color = "#1e40af"),
      hovertemplate = sprintf("%s=%%{x}<br>%s=%%{y}<extra></extra>",
                                label_x, label_y)
    )
    yaxis_spec <- list(title = list(text = label_y), gridcolor = "#e5e7eb")
    if (!is.null(clip) && !clip$full_range) yaxis_spec$range <- c(clip$lo, clip$hi)
    layout <- list(
      margin = list(l = 56, r = 24, t = 16, b = 60),
      xaxis = list(title = list(text = label_x), tickangle = -20,
                    categoryorder = "array",
                    categoryarray = cats, automargin = TRUE),
      yaxis = yaxis_spec,
      plot_bgcolor = "#ffffff", paper_bgcolor = "#ffffff",
      showlegend = FALSE,
      height = 360L
    )
    return(list(
      version = 1L, kind = "boxplot",
      title = titulo,
      subtitle = sprintf("Distribución de %s por categoría · %d casos%s",
                          label_y, length(xv), .clip_phrase(clip)),
      meta = list(var_x = var_x, var_y = var_y,
                  tipo_x = tipo_x, tipo_y = tipo_y),
      plotly = list(data = list(trace), layout = layout,
                    config = list(displayModeBar = FALSE, responsive = TRUE)),
      actions = list()
    ))
  }

  # NUM × SO: boxplot con SO en eje X (categoría) y NUM en eje Y
  # (distribución). Simétrico a so×num — el usuario puede pedir el
  # cruce en cualquier orden y siempre se ve la distribución numérica
  # descompuesta por categoría, que es la lectura natural.
  if (tipo_x == "num" && tipo_y == "so") {
    if (!(var_x %in% names(data)) || !(var_y %in% names(data))) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Variables no presentes en la base.")
      ))
    }
    map_y <- .explorar_map_choices(var_y, instrumento)
    xv <- suppressWarnings(as.numeric(data[[var_x]]))
    yv <- as.character(data[[var_y]])
    ok <- !is.na(yv) & nzchar(yv) & yv != "NA" & is.finite(xv)
    xv <- xv[ok]; yv <- yv[ok]
    if (!length(yv)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Sin casos válidos en ambas variables.")
      ))
    }
    yv_lab <- if (!is.null(map_y)) unname(map_y[yv]) else yv
    yv_lab[is.na(yv_lab)] <- yv[is.na(yv_lab)]
    cats <- if (!is.null(map_y)) unique(unname(map_y)) else sort(unique(yv_lab))
    cats <- cats[cats %in% yv_lab]
    # Solo recorta si hay outliers duros en el numérico (va en Y).
    clip <- .num_viz_range(xv)
    trace <- list(
      type = "box",
      x = as.character(yv_lab),  # categoría en X
      y = as.numeric(xv),         # número en Y
      boxpoints = "outliers",
      marker = list(color = "#2563eb"),
      line = list(color = "#1e40af"),
      hovertemplate = sprintf("%s=%%{x}<br>%s=%%{y}<extra></extra>",
                                label_y, label_x)
    )
    yaxis_spec <- list(title = list(text = label_x), gridcolor = "#e5e7eb")
    if (!is.null(clip) && !clip$full_range) yaxis_spec$range <- c(clip$lo, clip$hi)
    layout <- list(
      margin = list(l = 56, r = 24, t = 16, b = 60),
      xaxis = list(title = list(text = label_y), tickangle = -20,
                    categoryorder = "array",
                    categoryarray = cats, automargin = TRUE),
      yaxis = yaxis_spec,
      plot_bgcolor = "#ffffff", paper_bgcolor = "#ffffff",
      showlegend = FALSE,
      height = 360L
    )
    return(list(
      version = 1L, kind = "boxplot",
      title = titulo,
      subtitle = sprintf("Distribución de %s por categoría · %d casos%s",
                          label_x, length(xv), .clip_phrase(clip)),
      meta = list(var_x = var_x, var_y = var_y,
                  tipo_x = tipo_x, tipo_y = tipo_y),
      plotly = list(data = list(trace), layout = layout,
                    config = list(displayModeBar = FALSE, responsive = TRUE)),
      actions = list()
    ))
  }

  # NUM × NUM: scatter simple para explorar correlación.
  if (tipo_x == "num" && tipo_y == "num") {
    if (!(var_x %in% names(data)) || !(var_y %in% names(data))) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Variables no presentes en la base.")
      ))
    }
    xv <- suppressWarnings(as.numeric(data[[var_x]]))
    yv <- suppressWarnings(as.numeric(data[[var_y]]))
    ok <- is.finite(xv) & is.finite(yv)
    xv <- xv[ok]; yv <- yv[ok]
    if (!length(xv)) {
      return(vd_bar_h(
        title = titulo, labels = character(), values = numeric(),
        meta = list(empty_hint = "Sin casos válidos en ambas variables.")
      ))
    }
    # Recorte solo si hay outliers duros en cada eje.
    clip_x <- .num_viz_range(xv)
    clip_y <- .num_viz_range(yv)
    trace <- list(
      type = "scattergl",
      mode = "markers",
      x = as.numeric(xv),
      y = as.numeric(yv),
      marker = list(color = "#2457d6", size = 5, opacity = 0.55,
                     line = list(width = 0)),
      hovertemplate = sprintf("%s=%%{x}<br>%s=%%{y}<extra></extra>",
                                label_x, label_y)
    )
    xaxis_spec <- list(title = list(text = label_x), gridcolor = "#e5e7eb",
                        zeroline = FALSE)
    if (!is.null(clip_x) && !clip_x$full_range) xaxis_spec$range <- c(clip_x$lo, clip_x$hi)
    yaxis_spec <- list(title = list(text = label_y), gridcolor = "#e5e7eb",
                        zeroline = FALSE)
    if (!is.null(clip_y) && !clip_y$full_range) yaxis_spec$range <- c(clip_y$lo, clip_y$hi)
    layout <- list(
      margin = list(l = 56, r = 24, t = 16, b = 60),
      xaxis = xaxis_spec,
      yaxis = yaxis_spec,
      plot_bgcolor = "#ffffff", paper_bgcolor = "#ffffff",
      showlegend = FALSE,
      height = 420L
    )
    # Para scatter, sumar anómalos de ambos ejes como una sola nota.
    n_anom_total <- (if (!is.null(clip_x)) clip_x$n_anom else 0L) +
                    (if (!is.null(clip_y)) clip_y$n_anom else 0L)
    clip_txt <- if (n_anom_total > 0L) {
      sprintf(" · %d valor%s fuera de escala",
               n_anom_total, if (n_anom_total == 1L) "" else "es")
    } else {
      ""
    }
    return(list(
      version = 1L, kind = "scatter",
      title = titulo,
      subtitle = sprintf("Dispersión · %d casos%s", length(xv), clip_txt),
      meta = list(var_x = var_x, var_y = var_y,
                  tipo_x = tipo_x, tipo_y = tipo_y),
      plotly = list(data = list(trace), layout = layout,
                    config = list(displayModeBar = FALSE, responsive = TRUE)),
      actions = list()
    ))
  }

  # Otros cruces: fallback con mensaje.
  vd_bar_h(
    title = titulo, labels = character(), values = numeric(),
    meta = list(
      tipo_x = tipo_x, tipo_y = tipo_y,
      empty_hint = sprintf(
        "Cruce %s × %s no soportado (soportados: so×so, so×sm, so×num, num×so, num×num).",
        tipo_x, tipo_y
      )
    )
  )
}

# -----------------------------------------------------------------------------
# Resumen de rango para variables num/fecha (para el filtro UI)
# -----------------------------------------------------------------------------
# Retorna list(min, max, q1, q3, mediana, p1, p99, n_validos) o NULL si la
# variable no aplica. Usado por /api/validacion/v2/explorar/valores para
# que el frontend arme un slider de rango con atajos Q1-Q3 / p1-p99.
.explorar_resumen_rango <- function(df, var, tipo) {
  if (!var %in% names(df)) return(NULL)
  raw <- df[[var]]
  if (tipo == "fecha") {
    d <- suppressWarnings(as.Date(raw))
    d <- d[!is.na(d)]
    if (!length(d)) return(NULL)
    return(list(
      min = as.character(min(d)),
      max = as.character(max(d)),
      n_validos = as.integer(length(d))
    ))
  }
  if (tipo == "num") {
    x <- suppressWarnings(as.numeric(raw))
    x <- x[is.finite(x)]
    if (!length(x)) return(NULL)
    qs <- stats::quantile(x, c(0.01, 0.25, 0.5, 0.75, 0.99),
                          na.rm = TRUE, names = FALSE)
    return(list(
      min = as.numeric(min(x)),
      max = as.numeric(max(x)),
      p1 = as.numeric(qs[1]),
      q1 = as.numeric(qs[2]),
      mediana = as.numeric(qs[3]),
      q3 = as.numeric(qs[4]),
      p99 = as.numeric(qs[5]),
      n_validos = as.integer(length(x))
    ))
  }
  NULL
}
