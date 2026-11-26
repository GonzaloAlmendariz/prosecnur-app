# La carga de respuestas sin lecturas repetidas da lo mismo que la de antes.
#
# Cada recorrido se corre dos veces en el mismo proceso: con el código actual y
# con el camino anterior (lectura y normalización directas en cada llamada, y
# las versiones fila por fila de los helpers que se aceleraron). Se compara lo
# que devuelven `.carga_procesar_instrumento()`, `.carga_procesar_data()` y
# `.carga_review_payload()` y todo lo que queda en la sesión.

# ---- Camino anterior ---------------------------------------------------------

.ccl_viejo_list_name <- function(row) {
  ln <- as.character(row$list_name %||% NA_character_)[1]
  if (!is.na(ln) && nzchar(trimws(ln))) return(trimws(ln))
  tp <- trimws(as.character(row$type %||% "")[1])
  if (grepl("^select_(one|multiple)\\b", tp)) {
    m <- regmatches(tp, regexec("^select_(?:one|multiple)\\s+(\\S+)", tp, perl = TRUE))[[1]]
    if (length(m) >= 2L && nzchar(m[2])) return(m[2])
  }
  NA_character_
}

.ccl_viejo_list_names <- function(survey) {
  vapply(seq_len(nrow(survey)), function(i) .ccl_viejo_list_name(survey[i, , drop = FALSE]), character(1))
}

.ccl_viejo_multiple_other <- function(parent, other, choices, other_code) {
  raw <- as.character(parent)
  other_txt <- trimws(as.character(other))
  other_txt[is.na(other_txt)] <- ""
  codes <- as.character(choices$name)
  labels_norm <- .bases_norm_text(choices$label)
  vapply(seq_along(raw), function(i) {
    raw_i <- trimws(raw[[i]] %||% "")
    if (is.na(raw_i)) raw_i <- ""
    has_other <- nzchar(other_txt[[i]] %||% "")
    if (!nzchar(raw_i) && !has_other) return(NA_character_)
    direct <- .bases_code_from_value(raw_i, choices, codes = codes, labels_norm = labels_norm)
    selected <- if (!is.na(direct)) direct else character(0)
    if (!length(selected) && nzchar(raw_i)) {
      toks <- strsplit(raw_i, "[\\s;,]+", perl = TRUE)[[1]]
      toks <- toks[nzchar(toks)]
      selected <- toks[toks %in% codes]
    }
    unknown_text <- nzchar(raw_i) &&
      !identical(.bases_norm_text(raw_i), paste(.bases_norm_text(selected), collapse = " "))
    if (has_other && (unknown_text || !length(selected)) && !is.na(other_code) && nzchar(other_code)) {
      selected <- c(selected, other_code)
    }
    selected <- unique(selected[nzchar(selected)])
    if (length(selected)) paste(selected, collapse = " ") else if (nzchar(raw_i)) raw_i else NA_character_
  }, character(1), USE.NAMES = FALSE)
}

.ccl_viejo_leer <- function(path, ext, lector) {
  if (identical(lector, "alta")) return(.read_data_any_path(path, ext))
  switch(ext,
         xlsx = suppressWarnings(.read_excel_data(path)),
         xls = suppressWarnings(.read_excel_data(path)),
         csv = .read_csv_data(path),
         sav = haven::read_sav(path))
}

# ---- Recorrido y comparación -------------------------------------------------

.ccl_bytes <- function(p) readBin(p, "raw", n = file.info(p)$size)
.ccl_sample <- function(...) system.file("samples", ..., package = "prosecnurapp")

# Iguala lo que cambia entre corridas: rutas, sid, file_id y marcas de tiempo.
.ccl_canon <- function(x, reemplazos) {
  canon_chr <- function(v) {
    if (!is.character(v)) return(v)
    at <- attributes(v)
    for (k in names(reemplazos)) v <- gsub(k, reemplazos[[k]], v, fixed = TRUE)
    v <- gsub("[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}:[0-9]{2}(\\.[0-9]+)?Z", "<TS>", v)
    attributes(v) <- at
    v
  }
  walk <- function(o) {
    at <- attributes(o)
    if (is.character(o)) o <- canon_chr(o)
    if (is.list(o)) o <- lapply(o, walk)
    if (!is.null(at)) {
      at$names <- canon_chr(at$names)
      fijos <- c("names", "class", "row.names", "dim", "dimnames", "levels")
      for (nm in setdiff(names(at), fijos)) at[[nm]] <- walk(at[[nm]])
      attributes(o) <- at
    }
    o
  }
  walk(x)
}

.ccl_estado <- function(sid) {
  s <- session_get(sid)
  s[c("id", "created_at", "dir", "project_last_saved_at")] <- NULL
  s$files <- lapply(s$files, function(f) f[c("kind", "original_name", "ext")])
  s
}

.ccl_recorrido <- function(inst_path, data_path, kind, nombre) {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  fids <- character()
  subir <- function(kind, nombre, path) {
    m <- save_upload(sid, kind, nombre, .ccl_bytes(path))
    fids <<- c(fids, m$file_id)
    m
  }
  out <- list()
  out$instrumento <- .carga_procesar_instrumento(sid, subir("xlsform", "inst.xlsx", inst_path))
  out$data <- .carga_procesar_data(sid, subir(kind, nombre, data_path))
  out$estado <- .ccl_estado(sid)
  out$review <- .carga_review_payload(sid)
  out$review_default <- .carga_review_payload(sid, base_nombre = "default")
  out$exportada <- .carga_normalized_data_for_export(sid, "default")
  out$data_otra_vez <- .carga_procesar_data(sid, subir(kind, nombre, data_path))
  out$estado_otra_vez <- .ccl_estado(sid)
  out$reemplazo <- .carga_procesar_instrumento(sid, subir("xlsform", "inst.xlsx", inst_path))
  out$estado_reemplazo <- .ccl_estado(sid)
  out$review_reemplazo <- .carga_review_payload(sid)
  d <- session_get(sid)$dir
  reemplazos <- stats::setNames(c("<DIR>", "<DIR>", "<SID>"), c(normalizePath(d), d, sid))
  .ccl_canon(out, c(reemplazos, stats::setNames(sprintf("<FID%d>", seq_along(fids)), fids)))
}

.ccl_comparar <- function(...) {
  viejo <- local({
    local_mocked_bindings(
      .dn_survey_list_names = .ccl_viejo_list_names,
      .bases_normalize_select_multiple_other = .ccl_viejo_multiple_other,
      .carga_reporte_instrumento = function(path) reporte_instrumento(path = path),
      .carga_leer_respuestas = .ccl_viejo_leer,
      .carga_normalizar_respuestas = function(path, ext, instrumento, choice_code_maps, lector) {
        normalize_data_for_xlsform(.ccl_viejo_leer(path, ext, lector), instrumento,
                                   choice_code_maps = choice_code_maps)
      },
      .package = "prosecnurapp"
    )
    .ccl_recorrido(...)
  })
  .carga_memo_vaciar()
  nuevo <- .ccl_recorrido(...)
  expect_gt(NROW(viejo$estado$rp_data), 0L)
  expect_false(is.null(viejo$estado$estudio$bases$default))
  expect_identical(names(nuevo), names(viejo))
  for (k in names(viejo)) expect_identical(nuevo[[!!k]], viejo[[!!k]])
  invisible(nuevo)
}

test_that("base demo en xlsx: misma salida que el camino anterior", {
  nuevo <- .ccl_comparar(.ccl_sample("demo_instrumento.xlsx"), .ccl_sample("demo_data.xlsx"),
                         "data", "demo_data.xlsx")
  expect_identical(nuevo$data$preview$n_filas, 1631L)
  expect_identical(nuevo$estado$estudio$bases$default$n_filas, 1631L)
})

test_that("bases .sav con etiquetas de valor: misma salida que el camino anterior", {
  skip_if_not_installed("haven")
  for (actor in c("administrativos", "docentes")) {
    .ccl_comparar(.ccl_sample("acreditacion", paste0(actor, "_inst.xlsx")),
                  .ccl_sample("acreditacion", paste0(actor, "_data.sav")),
                  "sav", paste0(actor, ".sav"))
  }
})

test_that("csv UTF-8: misma salida que el camino anterior", {
  df <- as.data.frame(utils::head(suppressWarnings(.read_excel_data(.ccl_sample("demo_data.xlsx"))), 200L))
  csv <- tempfile(fileext = ".csv")
  on.exit(unlink(csv), add = TRUE)
  utils::write.csv(df, csv, row.names = FALSE, fileEncoding = "UTF-8", na = "")
  .ccl_comparar(.ccl_sample("demo_instrumento.xlsx"), csv, "data", "demo_data.csv")
})

test_that("el list_name de cada fila coincide con el cálculo fila por fila", {
  casos <- list(
    data.frame(type = c("select_one a", "select_multiple  b", "text", NA, "select_one", " select_one c "),
               list_name = c(NA, " x ", "", NA, NA, "  "), stringsAsFactors = FALSE),
    data.frame(type = c("select_one a or_other", "select_onex a"), stringsAsFactors = FALSE),
    data.frame(list_name = c("l1", NA), stringsAsFactors = FALSE),
    data.frame(type = factor(c("select_one a", "note")), list_name = c(1, NA)),
    data.frame(type = "select_one a", list_name = NA),
    tibble::tibble(type = c("select_multiple z", NA), list_name = c(NA_character_, "y"))
  )
  for (s in casos) {
    expect_identical(.dn_survey_list_names(s), .ccl_viejo_list_names(s))
    expect_identical(unname(vapply(seq_len(nrow(s)), function(i) .dn_survey_list_name(s[i, , drop = FALSE]),
                                   character(1))), .dn_survey_list_names(s))
  }
  expect_identical(.dn_survey_list_names(casos[[1]][0, ]), character(0))
})

test_that("la opción múltiple con \"Otro\" coincide con el cálculo fila por fila", {
  choices <- data.frame(name = c("1", "2", "96"), label = c("Sí señor", "No", "Otro"), stringsAsFactors = FALSE)
  # Todos los cruces de texto en la madre y en "Otro", con repetidos.
  g <- expand.grid(p = c(NA, "", " ", "1", " 1 2 ", "1 2", "2;1", "si senor", "Sí señor", "texto libre",
                         "1 texto", "96", "\r1", "1 1", "2 96"),
                   o = c(NA, "", "  ", "texto libre", "otra cosa"), stringsAsFactors = FALSE)
  g <- rbind(g, g[sample(nrow(g)), ])
  for (cod in list("96", NA_character_, "")) {
    expect_identical(.bases_normalize_select_multiple_other(g$p, g$o, choices, cod),
                     .ccl_viejo_multiple_other(g$p, g$o, choices, cod))
  }
  expect_identical(.bases_normalize_select_multiple_other(character(0), character(0), choices, "96"), character(0))
})
