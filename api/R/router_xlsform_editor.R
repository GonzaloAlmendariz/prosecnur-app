# Router del editor de XLSForms.
#
# Expone un MVP útil para:
#   - importar un XLSForm existente al editor
#   - traducir un formulario SurveyMonkey vía API a un XLSForm editable
#   - exportar nuevamente el workbook editado a .xlsx dentro de la sesión

# Columnas minimas por hoja. La de `survey` espeja `SURVEY_COLUMNS` del editor
# (frontend/src/features/xlsformEditor/types.ts), capa `paper_*` incluida: un
# payload sin `columns` o una hoja ausente no debe perder `paper_subgroup` ni
# `paper_subletter` camino al motor del papel (item 6, checklist 2026-10-15).
# El export "limpio" a Kobo/ODK las quita igual (.xlsform_editor_strip_app_columns).
.xlsform_editor_default_columns <- function(sheet_name) {
  switch(
    tolower(as.character(sheet_name)[1] %||% ""),
    survey = c("type", "name", "label", "hint", "required", "relevant", "constraint",
               "calculation", "choice_filter", "appearance",
               "paper_number", "paper_label", "paper_layout", "paper_group",
               "paper_subgroup", "paper_subletter", "paper_only", "paper_skip"),
    choices = c("list_name", "name", "label"),
    settings = c("form_title", "form_id", "version", "default_language"),
    paper = c("id", "kind", "position", "title", "body", "layout"),
    diagnostico = character(0),
    character(0)
  )
}

# Columnas propias de la plataforma (capa de mapeo a PDF/Word/matriz): el
# namespace `paper_*`. Son válidas y útiles DENTRO de la app, pero no forman
# parte del estándar XLSForm/ODK; al exportar un instrumento "limpio" para
# desplegar en Kobo/ODK se omiten salvo que el usuario pida incluirlas.
.xlsform_editor_app_only_cols <- function(cols) {
  cols <- as.character(cols %||% character(0))
  # `pulso_*`: método de la pregunta de orden (xlsform_orden_tabla.R).
  grepl("^(paper|pulso)_", cols, ignore.case = TRUE)
}

.xlsform_editor_strip_app_columns <- function(df) {
  if (is.null(df) || !ncol(df)) return(df)
  drop <- .xlsform_editor_app_only_cols(names(df))
  if (!any(drop)) return(df)
  df[, !drop, drop = FALSE]
}

# Data frame de 0 filas CON sus columnas. `vector("list", n)` daba una lista de
# NULL y `as.data.frame()` descarta las entradas NULL: salia un df de 0
# columnas y las columnas por defecto no llegaban a ningun lado.
.xlsform_editor_empty_df <- function(columns = character(0)) {
  cols <- as.character(columns %||% character(0))
  out <- as.data.frame(
    stats::setNames(lapply(cols, function(col) character(0)), cols),
    stringsAsFactors = FALSE,
    check.names = FALSE
  )
  for (nm in names(out)) out[[nm]] <- as.character(out[[nm]])
  out
}

.xlsform_editor_df_to_char <- function(df) {
  if (is.null(df)) return(.xlsform_editor_empty_df())
  out <- as.data.frame(df, stringsAsFactors = FALSE, check.names = FALSE)
  if (!ncol(out)) return(out)
  nombres <- as.character(names(out))
  nombres[is.na(nombres)] <- ""
  # Una columna sin encabezado no es una columna de XLSForm: se ignora. Con
  # contenido debajo, `out[[""]]` tumbaba la importación entera («replacement
  # has 0 rows») en tres instrumentos reales del corpus.
  con_nombre <- nzchar(trimws(nombres))
  out <- out[, con_nombre, drop = FALSE]
  names(out) <- nombres[con_nombre]
  if (!ncol(out)) return(out)
  # Por posición, no por nombre: con encabezados repetidos `out[[nm]]` leía y
  # escribía siempre la primera columna de ese nombre.
  for (j in seq_len(ncol(out))) {
    x <- out[[j]]
    if (inherits(x, c("Date", "POSIXct", "POSIXt"))) x <- as.character(x)
    x <- as.character(x)
    x[is.na(x)] <- ""
    Encoding(x) <- "UTF-8"
    out[[j]] <- x
  }
  out
}

.xlsform_editor_read_sheet <- function(path, sheet_name, default_columns = NULL) {
  sheets <- tryCatch(readxl::excel_sheets(path), error = function(e) character(0))
  hit <- which(tolower(sheets) == tolower(as.character(sheet_name)[1] %||% ""))
  if (!length(hit)) {
    return(.xlsform_editor_empty_df(default_columns %||% .xlsform_editor_default_columns(sheet_name)))
  }
  df <- tryCatch(
    readxl::read_excel(
      path,
      sheet = sheets[hit[1]],
      col_types = "text",
      .name_repair = "minimal"
    ),
    error = function(e) NULL
  )
  df <- .xlsform_editor_df_to_char(df)
  if (!ncol(df) && length(default_columns %||% character(0))) {
    df <- .xlsform_editor_empty_df(default_columns %||% .xlsform_editor_default_columns(sheet_name))
  }
  df
}

.xlsform_editor_sheet_payload <- function(df, name = NULL) {
  df <- .xlsform_editor_df_to_char(df)
  columns <- as.character(names(df))
  rows <- if (nrow(df)) {
    lapply(seq_len(nrow(df)), function(i) unname(as.character(df[i, , drop = TRUE])))
  } else {
    list()
  }
  list(
    name = if (is.null(name)) NA_character_ else as.character(name)[1],
    columns = columns,
    rows = rows
  )
}

.xlsform_editor_as_chr_vec <- function(x) {
  if (is.null(x)) return(character(0))
  if (is.atomic(x) && !is.list(x)) return(as.character(x))
  as.character(unlist(x, recursive = FALSE, use.names = FALSE))
}

.xlsform_editor_payload_to_df <- function(sheet, fallback_name = NA_character_) {
  sheet <- sheet %||% list()
  columns <- .xlsform_editor_as_chr_vec(sheet$columns)
  rows_raw <- sheet$rows %||% list()

  if (!length(columns)) {
    columns <- .xlsform_editor_default_columns(fallback_name)
  }
  if (!length(columns)) {
    return(.xlsform_editor_empty_df())
  }

  if (!length(rows_raw)) {
    return(.xlsform_editor_empty_df(columns))
  }

  rows <- lapply(rows_raw, function(row) {
    vals <- .xlsform_editor_as_chr_vec(row)
    if (length(vals) < length(columns)) {
      vals <- c(vals, rep("", length(columns) - length(vals)))
    }
    vals <- vals[seq_len(length(columns))]
    vals[is.na(vals)] <- ""
    as.character(vals)
  })

  mat <- do.call(rbind, rows)
  if (is.null(dim(mat))) {
    mat <- matrix(mat, nrow = 1L)
  }
  df <- as.data.frame(mat, stringsAsFactors = FALSE, check.names = FALSE)
  names(df) <- columns
  for (nm in names(df)) df[[nm]] <- as.character(df[[nm]])
  df
}

.XLSFORM_EDITOR_HOJAS_CONSERVADAS <- c("external_choices", "entities")

#' Hojas `external_choices` y `entities` del .xlsx, tal cual (las que existan).
#' @keywords internal
.xlsform_editor_leer_hojas_conservadas <- function(path) {
  hojas_xls <- tolower(tryCatch(readxl::excel_sheets(path), error = function(e) character(0)))
  out <- list()
  for (hoja in intersect(.XLSFORM_EDITOR_HOJAS_CONSERVADAS, hojas_xls)) {
    out[[hoja]] <- .xlsform_editor_read_sheet(path, hoja, character(0))
  }
  otras <- .xlsform_editor_leer_otras_hojas(path)
  if (length(otras)) out$otras_hojas <- otras
  out
}

#' Escribe en el libro de salida las hojas conservadas que trae el workbook del editor.
#' @keywords internal
.xlsform_editor_escribir_hojas_conservadas <- function(wb, workbook) {
  for (hoja in .XLSFORM_EDITOR_HOJAS_CONSERVADAS) {
    if (is.null(workbook[[hoja]])) next
    df <- .xlsform_editor_payload_to_df(workbook[[hoja]], hoja)
    if (!ncol(df) && !nrow(df)) next
    openxlsx::addWorksheet(wb, hoja)
    openxlsx::writeData(wb, hoja, df)
    openxlsx::freezePane(wb, hoja, firstActiveRow = 2)
  }
  .xlsform_editor_escribir_otras_hojas(wb, workbook)
  invisible(wb)
}

.xlsform_editor_workbook_payload <- function(sheets, source_kind = NA_character_, source_name = NA_character_,
                                             warnings = list(), source_meta = list()) {
  survey <- sheets$survey %||% .xlsform_editor_empty_df(.xlsform_editor_default_columns("survey"))
  choices <- sheets$choices %||% .xlsform_editor_empty_df(.xlsform_editor_default_columns("choices"))
  settings <- sheets$settings %||% .xlsform_editor_empty_df(.xlsform_editor_default_columns("settings"))
  paper <- sheets$paper
  diagnostico <- sheets$diagnostico

  workbook <- list(
    survey = .xlsform_editor_sheet_payload(survey, "survey"),
    choices = .xlsform_editor_sheet_payload(choices, "choices"),
    settings = .xlsform_editor_sheet_payload(settings, "settings")
  )
  if (!is.null(paper)) {
    workbook$paper <- .xlsform_editor_sheet_payload(paper, "paper")
  }
  if (!is.null(diagnostico)) {
    workbook$diagnostico <- .xlsform_editor_sheet_payload(diagnostico, "diagnostico")
  }
  # Hojas de ODK que el editor no edita pero conserva tal cual (2026-12-02): sin ellas, guardar o exportar perdía
  # las opciones externas y las entidades del formulario.
  for (hoja in .XLSFORM_EDITOR_HOJAS_CONSERVADAS) {
    if (!is.null(sheets[[hoja]])) workbook[[hoja]] <- .xlsform_editor_sheet_payload(sheets[[hoja]], hoja)
  }
  if (length(sheets$otras_hojas)) workbook$otras_hojas <- .xlsform_editor_otras_hojas_payload(sheets$otras_hojas)

  list(
    ok = TRUE,
    workbook = workbook,
    summary = list(
      survey_rows = as.integer(nrow(survey)),
      choices_rows = as.integer(nrow(choices)),
      settings_rows = as.integer(nrow(settings)),
      paper_rows = as.integer(if (is.null(paper)) 0L else nrow(paper)),
      diagnostico_rows = as.integer(if (is.null(diagnostico)) 0L else nrow(diagnostico))
    ),
    source = .xlsform_forms_merge_source(list(
      kind = if (is.null(source_kind) || !nzchar(source_kind)) NA_character_ else as.character(source_kind)[1],
      original_name = if (is.null(source_name) || !nzchar(source_name)) NA_character_ else as.character(source_name)[1]
    ), source_meta %||% list()),
    warnings = warnings %||% list()
  )
}

.xlsform_editor_parse_body <- function(req) {
  body_raw <- if (!is.null(req$bodyRaw) && length(req$bodyRaw) > 0L) {
    rawToChar(req$bodyRaw)
  } else {
    req$postBody %||% ""
  }
  if (!nzchar(body_raw)) stop_api(400, "E_EMPTY_BODY", "Body vacío.")
  Encoding(body_raw) <- "UTF-8"
  tryCatch(
    jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
    error = function(e) stop_api(400, "E_BAD_JSON", conditionMessage(e))
  )
}

.xlsform_editor_mask_secret <- function(token) {
  .connections_mask_secret(token)
}

.xlsform_editor_sm_session_token_exists <- function(sid) {
  .connections_session_token_exists(sid, "surveymonkey")
}

.xlsform_editor_sm_token_state <- function(sid = NULL) {
  .connections_token_state("surveymonkey", sid)
}

.xlsform_editor_sm_token_status <- function(sid = NULL) {
  .connections_token_status("surveymonkey", sid)
}

.xlsform_editor_sm_token_require <- function(sid = NULL) {
  .connections_token_require("surveymonkey", sid)
}

.xlsform_editor_choice_code_maps <- function(parsed, req = NULL) {
  incoming <- parsed$choice_code_maps %||% NULL
  if (!is.null(incoming) && length(incoming)) return(incoming)

  sid <- if (is.null(req)) NULL else session_header(req)
  if (is.null(sid) || !nzchar(sid)) return(NULL)
  s <- session_get(sid, required = FALSE)
  if (is.null(s)) return(NULL)
  confirmed <- s$choice_code_maps_confirmed %||% NULL
  if (isTRUE(confirmed$confirmed) && length(confirmed$maps %||% list())) {
    return(confirmed$maps)
  }
  NULL
}

.xlsform_editor_validate_meta <- function(meta, expected_kind, code, message) {
  if (is.null(meta) || !identical(as.character(meta$kind), expected_kind)) {
    stop_api(400, code, message)
  }
  meta
}

# -----------------------------------------------------------------------------
# Safe gates — el archivo a importar tiene que verse como un XLSForm real.
# -----------------------------------------------------------------------------
# Antes del rediseño, si el .xlsx no tenía la hoja `survey` ni `choices`
# (ej. instrumentos Pulso/GIZ propios con `Plan`/`Diccionario`/etc.) el
# backend devolvía un workbook con 0 columnas y el frontend se colgaba al
# intentar renderizarlo. Ahora cortamos en el endpoint con un error claro.
#
# Mínimo aceptable:
#   - Hoja `survey` con al menos las columnas `type` y `name`.
#   - Hoja `choices` (puede no existir si el instrumento no usa selects, pero
#     si existe debe tener al menos `list_name` y `name`).
# Settings es opcional; si no está la creamos vacía con defaults.
# -----------------------------------------------------------------------------

.xlsform_editor_assert_xlsform_shape <- function(path) {
  sheets <- tryCatch(readxl::excel_sheets(path), error = function(e) character(0))
  sheets_lower <- tolower(sheets)

  # ¿Tiene `survey`?
  if (!("survey" %in% sheets_lower)) {
    detected <- if (length(sheets)) {
      sprintf(" Hojas detectadas: %s.", paste(sheets, collapse = ", "))
    } else {
      ""
    }
    # Heurística: si tiene "Plan"/"Diccionario"/"Resumen" etc. es muy
    # probable que sea un Plan Pulso, no un XLSForm — mensaje específico.
    pulso_hints <- c("plan", "diccionario", "resumen", "secciones", "leyenda")
    looks_like_pulso <- any(pulso_hints %in% sheets_lower)
    if (looks_like_pulso) {
      stop_api(
        400, "E_NOT_AN_XLSFORM",
        paste0(
          "Este archivo parece un Plan/Diccionario de Pulso, no un XLSForm. ",
          "El editor abre archivos en formato ODK / KoBoToolbox con hojas ",
          "`survey` y `choices` (en minúsculas).",
          detected
        )
      )
    }
    stop_api(
      400, "E_NOT_AN_XLSFORM",
      paste0(
        "El archivo no tiene la hoja `survey` que el formato XLSForm requiere. ",
        "Asegúrate de que el .xlsx siga el estándar ODK / KoBoToolbox.",
        detected
      )
    )
  }

  # Verifico que survey tenga al menos `type` y `name`. Leo con .name_repair
  # para aceptar nombres con espacios pero verifico la presencia case-insensitive.
  survey_idx <- which(sheets_lower == "survey")[1]
  survey_df <- tryCatch(
    readxl::read_excel(
      path,
      sheet = sheets[survey_idx],
      col_types = "text",
      .name_repair = "minimal",
      n_max = 1L  # solo necesitamos los nombres de columna
    ),
    error = function(e) NULL
  )
  if (is.null(survey_df)) {
    stop_api(
      400, "E_NOT_AN_XLSFORM",
      "No pude leer la hoja `survey`. ¿El archivo está corrupto o protegido?"
    )
  }
  survey_cols <- tolower(as.character(names(survey_df)))
  needed <- c("type", "name")
  missing <- setdiff(needed, survey_cols)
  if (length(missing) > 0) {
    stop_api(
      400, "E_NOT_AN_XLSFORM",
      sprintf(
        "La hoja `survey` no tiene las columnas mínimas (%s). XLSForm requiere al menos `type` y `name`.",
        paste(missing, collapse = ", ")
      )
    )
  }

  # Si tiene hoja `choices`, verifico también su shape mínimo.
  if ("choices" %in% sheets_lower) {
    choices_idx <- which(sheets_lower == "choices")[1]
    choices_df <- tryCatch(
      readxl::read_excel(
        path,
        sheet = sheets[choices_idx],
        col_types = "text",
        .name_repair = "minimal",
        n_max = 1L
      ),
      error = function(e) NULL
    )
    if (!is.null(choices_df)) {
      choices_cols <- tolower(as.character(names(choices_df)))
      needed_ch <- c("list_name", "name")
      missing_ch <- setdiff(needed_ch, choices_cols)
      if (length(missing_ch) > 0) {
        stop_api(
          400, "E_NOT_AN_XLSFORM",
          sprintf(
            "La hoja `choices` no tiene las columnas mínimas (%s). XLSForm requiere `list_name` y `name`.",
            paste(missing_ch, collapse = ", ")
          )
        )
      }
    }
  }

  invisible(TRUE)
}

# -----------------------------------------------------------------------------
# Validador estructural del workbook editor (Sub-PR 9 del revamp)
# -----------------------------------------------------------------------------
# Recibe los tres data.frames (survey/choices/settings) y devuelve un vector
# de diagnostics tipados para que el frontend los muestre en el
# `DiagnosticsBadge`. No incluye validación AST de expresiones (relevant /
# constraint / calculation) — eso es Fase 2 cuando reusemos
# `odk_parse_to_ast()`. En Fase 1 solo verificamos:
#   1. `name` por fila cumple ^[a-zA-Z_][a-zA-Z0-9_]*$
#   2. No hay duplicados de `name` en survey (excepto end_*).
#   3. Cada select_one X / select_multiple X tiene X en choices.list_name.
#   4. Balance estricto de begin_group/end_group y begin_repeat/end_repeat.
#   5. settings.form_id no vacío y con formato slug.
#
# ## Severidad: `error` bloquea la publicación, `warn` no
#
# El campo `level` no es decorativo: `.xlsform_revision_diagnostics()` publica
# solo lo que no tiene ningún `error`. El criterio para asignarlo es si el
# defecto rompe la *identidad del instrumento* o solo su *contenido lógico*:
#
#   - `error` — el instrumento no se puede interpretar como instrumento. Un
#     `name` vacío, inválido o duplicado hace ambiguo el mapeo data↔variable
#     del que dependen Validación, Codificación y Analítica; un select sin
#     catálogo válido no tiene dominio de respuesta; un grupo descuadrado no
#     exporta; sin `form_id` la revisión no tiene identidad estable.
#   - `warn` — el instrumento se interpreta bien pero tiene un defecto de
#     diseño adentro (una expresión que el editor visual no sabe leer, una
#     referencia colgante). Sellar una revisión con eso documenta la realidad
#     del instrumento; impedirlo solo dejaría al proyecto sin sello.
#
# Antes todo salía como `warn` y `.xlsform_revision_diagnostics()` bloqueaba
# con cualquier diagnóstico que no fuera `ast-unparseable-*`, así que cualquier
# instrumento real quedaba permanentemente en "Publicación bloqueada".
# -----------------------------------------------------------------------------

.xlsform_editor_diag <- function(id, level, title, detail, row_index = NULL, catalog_name = NULL) {
  out <- list(
    id = as.character(id)[1],
    level = as.character(level)[1],
    title = as.character(title)[1],
    detail = as.character(detail)[1]
  )
  if (!is.null(row_index)) out$rowIndex <- as.integer(row_index)[1]
  if (!is.null(catalog_name)) out$catalogName <- as.character(catalog_name)[1]
  out
}

# Nombre de un bloque como lo dice el editor: "una sección" y "una repetición", no begin_group ni end_repeat.
.xlsform_editor_bloque_nombre <- function(tipo) {
  if (grepl("repeat", tipo, fixed = TRUE)) "una repetición" else "una sección"
}

.xlsform_editor_name_is_valid <- function(value) {
  v <- as.character(value)[1]
  if (is.na(v) || !nzchar(v)) return(FALSE)
  grepl("^[a-zA-Z_][a-zA-Z0-9_]*$", v)
}

.xlsform_editor_form_id_is_valid <- function(value) {
  v <- as.character(value)[1]
  if (is.na(v) || !nzchar(v)) return(FALSE)
  grepl("^[a-zA-Z_][a-zA-Z0-9_-]*$", v)
}

# Columna aparte con el nombre de la lista (formularios que no lo escriben en
# `type`). Acceso exacto con [[ ]] para no casar columnas por prefijo.
.xlsform_editor_side_list_col <- function(survey, n) {
  out <- character(n)
  for (col in c("select_from_list_name", "list_name")) {
    vals <- tryCatch(survey[[col]], error = function(e) NULL)
    if (is.null(vals) || length(vals) != n) next
    vals <- trimws(as.character(vals))
    vals[is.na(vals)] <- ""
    fill <- !nzchar(out) & nzchar(vals)
    out[fill] <- vals[fill]
  }
  out
}

# Nombre de la lista de un select/rank: lo que sigue al tipo en `type` o, si
# viene vacío, la columna aparte; sin el sufijo `or_other`.
.xlsform_editor_select_list_ref <- function(parts, side_value = "") {
  ref <- if (length(parts) >= 2) paste(parts[-1], collapse = " ") else ""
  ref <- trimws(sub("\\s+or_other$", "", trimws(ref)))
  if (identical(ref, "or_other")) ref <- ""
  if (!nzchar(ref)) {
    side <- as.character(side_value %||% "")[1]
    if (is.na(side)) side <- ""
    ref <- trimws(sub("\\s+or_other$", "", trimws(side)))
  }
  ref
}

xlsform_editor_validate <- function(survey, choices, settings) {
  diagnostics <- list()

  # ---- Survey ---------------------------------------------------------------
  if (is.null(survey$type)) survey$type <- character(nrow(survey))
  if (is.null(survey$name)) survey$name <- character(nrow(survey))

  type_col <- as.character(survey$type %||% character(nrow(survey)))
  name_col <- as.character(survey$name %||% character(nrow(survey)))

  # 1. names inválidos
  for (i in seq_along(name_col)) {
    nm <- trimws(name_col[i])
    base <- trimws(strsplit(type_col[i] %||% "", "\\s+")[[1]][1] %||% "")
    if (!nzchar(nm)) {
      # Filas de marcador end_group/end_repeat tienen name vacío en muchos
      # archivos; las saltamos. Igualmente saltamos start/end/today/etc.
      if (base %in% c("end_group", "end_repeat", "start", "end", "today", "deviceid", "username", "")) next
      diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
        id = paste0("name-empty-", i - 1L),
        level = "error",
        title = "Pregunta sin nombre interno",
        detail = "Cada pregunta necesita un nombre interno. Se asigna en su ficha.",
        row_index = i - 1L
      )
      next
    }
    if (!.xlsform_editor_name_is_valid(nm)) {
      diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
        id = paste0("name-invalid-", i - 1L),
        level = "error",
        title = sprintf("Nombre inválido: \"%s\"", nm),
        detail = "Usa solo letras, números y guion bajo. Empieza con letra.",
        row_index = i - 1L
      )
    }
  }

  # 2. duplicados en survey (excepto si están vacíos)
  trimmed_names <- trimws(name_col)
  bases <- vapply(type_col, function(x) trimws(strsplit(x %||% "", "\\s+")[[1]][1] %||% ""), character(1))
  for (nm in unique(trimmed_names)) {
    if (!nzchar(nm)) next
    idxs <- which(trimmed_names == nm & !(bases %in% c("end_group", "end_repeat")))
    if (length(idxs) > 1) {
      diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
        id = paste0("name-duplicate-", nm),
        level = "error",
        title = sprintf("Nombre interno repetido: \"%s\"", nm),
        detail = sprintf("\"%s\" se usa en %d filas. Cada pregunta necesita un nombre interno propio.", nm, length(idxs)),
        row_index = idxs[1] - 1L
      )
    }
  }

  # 3. select_one/multiple sin lista en choices
  if (!is.null(choices) && !is.null(choices$list_name)) {
    list_names <- unique(trimws(as.character(choices$list_name)))
    list_names <- list_names[nzchar(list_names)]
  } else {
    list_names <- character(0)
  }
  # La lista puede venir en la columna aparte select_from_list_name/list_name;
  # `${x}` es una lista dinámica (respuestas de una repetición) y los
  # `*_from_file` leen un archivo: ninguno de los dos se busca en choices.
  side_list_col <- .xlsform_editor_side_list_col(survey, length(type_col))
  for (i in seq_along(type_col)) {
    raw <- as.character(type_col[i] %||% "")
    if (is.na(raw)) raw <- ""
    parts <- trimws(strsplit(raw, "\\s+")[[1]])
    base <- parts[1] %||% ""
    if (base %in% c("select_one", "select_multiple", "rank")) {
      list_ref <- .xlsform_editor_select_list_ref(parts, side_list_col[i])
      if (startsWith(list_ref, "${")) next
      if (!nzchar(list_ref)) {
        diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
          id = paste0("select-no-list-", i - 1L),
          level = "error",
          title = "La pregunta no tiene lista asignada",
          detail = "Asigna una lista de opciones en su ficha para que la pregunta tenga opciones.",
          row_index = i - 1L
        )
      } else if (!(list_ref %in% list_names)) {
        diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
          id = paste0("select-missing-list-", i - 1L, "-", list_ref),
          level = "error",
          title = sprintf("La lista \"%s\" no existe", list_ref),
          detail = "La pregunta usa una lista que no está en Listas de opciones.",
          row_index = i - 1L,
          catalog_name = list_ref
        )
      }
    }
  }

  # 4. balance group/repeat
  stack_kind <- character(0)
  stack_row <- integer(0)
  for (i in seq_along(type_col)) {
    base <- bases[i]
    if (base %in% c("begin_group", "begin_repeat")) {
      stack_kind <- c(stack_kind, base)
      stack_row <- c(stack_row, i - 1L)
    } else if (base %in% c("end_group", "end_repeat")) {
      expected <- if (base == "end_group") "begin_group" else "begin_repeat"
      if (!length(stack_kind)) {
        diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
          id = paste0("orphan-end-", i - 1L),
          level = "error",
          title = sprintf("Cierre de %s sin apertura", if (base == "end_repeat") "repetición" else "sección"),
          detail = "Esta fila cierra una sección o una repetición, pero arriba no se abrió ninguna.",
          row_index = i - 1L
        )
      } else {
        top_kind <- stack_kind[length(stack_kind)]
        top_row <- stack_row[length(stack_row)]
        stack_kind <- stack_kind[-length(stack_kind)]
        stack_row <- stack_row[-length(stack_row)]
        if (top_kind != expected) {
          diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
            id = paste0("mismatch-end-", i - 1L),
            level = "error",
            title = "Cierre que no corresponde",
            # La fila que se corrige es la que cierra mal; la apertura va en el texto (auditoría F16, 2026-12-09).
            detail = sprintf("Esta fila cierra %s, pero lo último que se abrió es %s (fila %d).",
              .xlsform_editor_bloque_nombre(base), .xlsform_editor_bloque_nombre(top_kind), top_row + 1L),
            row_index = i - 1L
          )
        }
      }
    }
  }
  for (k in seq_along(stack_kind)) {
    diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
      id = paste0("unclosed-", stack_row[k]),
      level = "error",
      title = sprintf("%s sin cierre", if (stack_kind[k] == "begin_repeat") "Repetición" else "Sección"),
      detail = "Falta la fila que la cierra; sin ella el formulario no se exporta bien.",
      row_index = stack_row[k]
    )
  }

  # 5. settings.form_id
  form_id_val <- ""
  if (!is.null(settings$form_id) && nrow(settings) >= 1L) {
    form_id_val <- as.character(settings$form_id[1])
  }
  if (!nzchar(trimws(form_id_val))) {
    diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
      id = "settings-form-id-empty",
      level = "error",
      title = "Falta el ID interno del formulario",
      detail = "Se define en Ajustes del formulario. Es obligatorio para publicar."
    )
  } else if (!.xlsform_editor_form_id_is_valid(form_id_val)) {
    diagnostics[[length(diagnostics) + 1]] <- .xlsform_editor_diag(
      id = "settings-form-id-invalid",
      level = "error",
      title = sprintf("ID interno inválido: \"%s\"", form_id_val),
      detail = "Usa solo letras, números, guion y guion bajo. Debe empezar con letra o _."
    )
  }

  # 5b. Lo que el conversor rechaza: tipo desconocido, cálculo vacío, opción
  #     sin código o repetida (xlsform_editor_validar_conversion.R).
  diagnostics <- c(diagnostics, xlsform_editor_validar_conversion(survey, choices, settings))

  # 6. AST de cada expresión lógica — usamos `odk_parse_to_ast` (Fase 2).
  #    Si el parseo cae al escape hatch raw (degraded_to_raw=TRUE) y el
  #    origen NO es "pulldata" (que se descarta a propósito), emitimos
  #    diagnostic warn con la fila afectada.
  diagnostics <- c(
    diagnostics,
    .xlsform_editor_validate_expressions(survey, name_col, type_col)
  )

  diagnostics
}

# -----------------------------------------------------------------------------
# Validador de expresiones via odk_parse_to_ast (F2-7)
# -----------------------------------------------------------------------------
.xlsform_editor_validate_expressions <- function(survey, name_col, type_col) {
  out <- list()
  if (!exists("odk_parse_to_ast", mode = "function")) return(out)

  # Set de names válidos en el survey — para detectar referencias a
  # variables que no existen.
  valid_names <- unique(trimws(name_col))
  valid_names <- valid_names[nzchar(valid_names)]

  fields <- list(
    list(col = "relevant", context = "relevant", title = "Condición"),
    list(col = "constraint", context = "constraint", title = "Validación"),
    list(col = "calculation", context = "calculate", title = "Cálculo"),
    list(col = "choice_filter", context = "choice_filter", title = "Filtro de opciones")
  )

  for (field in fields) {
    col_data <- survey[[field$col]]
    if (is.null(col_data)) next
    col_data <- as.character(col_data)
    for (i in seq_along(col_data)) {
      raw <- trimws(col_data[i] %||% "")
      if (!nzchar(raw)) next
      # Las fórmulas de cálculo no pasan por el parser de reglas: no modela aritmética (xlsform_editor_diag_calculos.R).
      if (identical(field$col, "calculation")) {
        out <- c(out, .xlsform_editor_diag_calculo(raw, i - 1L, valid_names, .xlsform_editor_diag))
        next
      }
      self_var <- if (field$context == "constraint") trimws(name_col[i] %||% "") else NULL
      parsed <- tryCatch(
        odk_parse_to_ast(raw, context = field$context, self_var = self_var),
        error = function(e) NULL
      )
      if (is.null(parsed)) next
      degraded <- isTRUE(parsed$degraded_to_raw)
      origin <- tryCatch(
        as.character(parsed$ast$origin %||% ""),
        error = function(e) ""
      )
      # Pulldata se descarta a propósito — no lo reportamos.
      if (degraded && !grepl("^pulldata", origin)) {
        out[[length(out) + 1]] <- .xlsform_editor_diag(
          id = sprintf("ast-unparseable-%s-%d", field$col, i - 1L),
          level = "warn",
          title = sprintf("%s no se pudo interpretar", field$title),
          detail = sprintf(
            "La expresión \"%s\" no se pudo leer. Se conserva al exportar, pero no se puede editar con el armador.",
            substr(raw, 1L, 80L)
          ),
          row_index = i - 1L
        )
        next
      }

      # Si parseó OK, miramos si referencia variables que no existen.
      missing <- .xlsform_editor_collect_missing_refs(parsed$ast, valid_names)
      for (ref in missing) {
        out[[length(out) + 1]] <- .xlsform_editor_diag(
          id = sprintf("ast-missing-ref-%s-%d-%s", field$col, i - 1L, ref),
          level = "warn",
          title = sprintf("La lógica usa \"%s\", pero esa variable no existe", ref),
          detail = sprintf(
            "%s usa ${%s}, pero esa pregunta no está en el formulario.",
            field$title, ref
          ),
          row_index = i - 1L
        )
      }
    }
  }
  out
}

# Recorre un AST devuelto por odk_parse_to_ast (estilo `vd_ast` del paquete)
# y devuelve los nombres de variables `${var}` referenciadas que no están
# en valid_names. Los AST primitives usan campos `var`, `var_a`, `var_b`,
# `vars` (vector), `host_var`, `repeat_name`, `cols` (vector). Recorrido
# defensivo — para nodos desconocidos seguimos bajando por args/condition/
# consequence.
.xlsform_editor_collect_missing_refs <- function(ast, valid_names) {
  if (is.null(ast)) return(character(0))
  vars <- character(0)
  walk <- function(node) {
    if (is.null(node) || !is.list(node)) return()
    # Campos escalares con nombre de variable.
    for (key in c("var", "var_a", "var_b", "host_var", "repeat_name")) {
      v <- node[[key]]
      if (is.character(v) && length(v) == 1 && nzchar(v)) {
        vars[length(vars) + 1L] <<- v
      }
    }
    # Campos vector con varios nombres.
    for (key in c("vars", "cols")) {
      v <- node[[key]]
      if (is.character(v) && length(v) >= 1) {
        for (vi in v) if (nzchar(vi)) vars[length(vars) + 1L] <<- vi
      }
    }
    # Recursión a ramas conocidas.
    for (key in c("args", "condition", "consequence")) {
      child <- node[[key]]
      if (is.list(child)) {
        if (inherits(child, "vd_ast")) {
          walk(child)
        } else {
          for (k in child) if (is.list(k)) walk(k)
        }
      }
    }
  }
  walk(ast)
  vars <- unique(vars[!is.na(vars) & nzchar(vars)])
  vars[!(vars %in% valid_names)]
}

# Atajo legible cuando ya tenemos el workbook serializado del frontend.
.xlsform_editor_validate_workbook <- function(workbook) {
  survey <- .xlsform_editor_payload_to_df(workbook$survey, "survey")
  choices <- .xlsform_editor_payload_to_df(workbook$choices, "choices")
  settings <- .xlsform_editor_payload_to_df(workbook$settings, "settings")
  # Sobre el survey expandido, con rowIndex de la fila del editor (xlsform_orden_tabla.R).
  xlsform_orden_tabla_validar(survey, choices, settings)
}

.xlsform_editor_sm_pages_from_survey <- function(survey) {
  survey <- as.data.frame(survey, stringsAsFactors = FALSE)
  if (!nrow(survey)) return(list())
  for (col in c("type", "name", "section")) if (!col %in% names(survey)) survey[[col]] <- NA_character_
  out <- list()
  current <- NULL
  page_from_name <- function(nm) {
    m <- regmatches(nm, regexec("^(?:section_pag_|Pag)([0-9]+)$", nm, perl = TRUE))[[1]]
    if (length(m) == 2L) m[2] else NULL
  }
  qref <- function(nm) {
    m <- regmatches(nm, regexec("^[pPqQ]0*([0-9]+)", nm, perl = TRUE))[[1]]
    if (length(m) == 2L) paste0("Q", as.integer(m[2])) else NA_character_
  }
  for (i in seq_len(nrow(survey))) {
    tp <- as.character(survey$type[i] %||% "")
    nm <- as.character(survey$name[i] %||% "")
    if (identical(tp, "begin_group")) {
      pg <- page_from_name(nm)
      if (!is.null(pg)) {
        current <- pg
        if (is.null(out[[pg]])) out[[pg]] <- character(0)
      }
      next
    }
    if (identical(tp, "end_group")) {
      current <- NULL
      next
    }
    if (is.null(current) || !nzchar(nm) || identical(tp, "note")) next
    q <- qref(nm)
    if (!is.na(q)) out[[current]] <- unique(c(out[[current]], q))
  }
  out
}

mount_xlsform_editor <- function(pr) {
  pr |>
    plumber::pr_post("/api/xlsform-editor/import", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      parsed <- .xlsform_editor_parse_body(req)
      file_id <- as.character(parsed$file_id %||% "")
      if (!nzchar(file_id)) stop_api(400, "E_MISSING_FILE_ID", "Falta 'file_id'.")

      meta <- get_file(sid, file_id)
      .xlsform_editor_validate_meta(
        meta,
        expected_kind = "xlsform",
        code = "E_BAD_EDITOR_SOURCE",
        message = "El editor espera un archivo subido con kind='xlsform'."
      )

      # Antes del safe gate: ¿es una Matriz PULSO IAC-CINDA? Ese formato no es
      # un XLSForm (no tiene hoja `survey`) pero sí sabemos convertirlo. En vez
      # de abortar, devolvemos el catálogo de audiencias para que el frontend
      # ofrezca elegir una y luego llame a /import-matriz-pulso.
      matriz <- matriz_pulso_detect(meta$path)
      if (isTRUE(matriz$is_matriz)) {
        return(list(
          ok = TRUE,
          kind = "matriz_pulso",
          audiences = as.list(matriz$audiences),
          original_name = meta$original_name
        ))
      }

      # Safe gate: aborta con mensaje claro si el archivo no parece XLSForm.
      # Sin esto, archivos como los Plan de Pulso/GIZ (con hojas Plan,
      # Diccionario, Resumen, etc.) producían un workbook con 0 columnas
      # que colgaba al frontend.
      .xlsform_editor_assert_xlsform_shape(meta$path)

      survey <- .xlsform_editor_read_sheet(meta$path, "survey", .xlsform_editor_default_columns("survey"))
      choices <- .xlsform_editor_read_sheet(meta$path, "choices", .xlsform_editor_default_columns("choices"))
      settings <- .xlsform_editor_read_sheet(meta$path, "settings", .xlsform_editor_default_columns("settings"))
      paper <- .xlsform_editor_read_sheet(meta$path, "paper", .xlsform_editor_default_columns("paper"))
      conservadas <- .xlsform_editor_leer_hojas_conservadas(meta$path)
      # Una tabla de lugares ya expandida vuelve a ser una pregunta (xlsform_orden_tabla.R).
      contraido <- xlsform_orden_tabla_contraer(survey, choices)
      survey <- contraido$survey; choices <- contraido$choices

      source <- .xlsform_editor_reimport_source(meta)
      .xlsform_editor_workbook_payload(
        sheets = c(list(survey = survey, choices = choices, settings = settings, paper = paper), conservadas),
        source_kind = source$kind %||% "xlsform",
        source_name = source$original_name %||% meta$original_name,
        source_meta = source
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/import-matriz-pulso", wrap_endpoint(function(req, res, ...) {
      # Segunda etapa del import de Matriz PULSO: el frontend ya eligió la
      # audiencia; convertimos la matriz a un workbook XLSForm editable. La
      # lógica de dominio vive en matriz_pulso_xlsform.R; aquí solo validamos y
      # serializamos con los helpers de payload del editor.
      sid <- session_header(req)
      parsed <- .xlsform_editor_parse_body(req)
      file_id <- as.character(parsed$file_id %||% "")
      audience <- as.character(parsed$audience %||% "")
      if (!nzchar(file_id)) stop_api(400, "E_MISSING_FILE_ID", "Falta 'file_id'.")
      if (!nzchar(audience)) stop_api(400, "E_MATRIZ_AUDIENCE", "Falta 'audience' (audiencia a convertir).")

      meta <- get_file(sid, file_id)
      .xlsform_editor_validate_meta(
        meta,
        expected_kind = "xlsform",
        code = "E_BAD_EDITOR_SOURCE",
        message = "El editor espera un archivo subido con kind='xlsform'."
      )

      out <- matriz_pulso_to_workbook(meta$path, audience)

      payload <- .xlsform_editor_workbook_payload(
        sheets = list(survey = out$survey, choices = out$choices, settings = out$settings),
        source_kind = "matriz_pulso",
        source_name = meta$original_name,
        warnings = as.list(out$warnings),
        source_meta = list(audience = out$summary$audience)
      )
      # Anexamos el resumen de dominio (secciones, matrices estimadas, escalas)
      # sin pisar el summary estructural de filas del payload base.
      payload$summary <- utils::modifyList(payload$summary, out$summary)
      payload
    })) |>
    plumber::pr_post("/api/xlsform-editor/import-surveymonkey", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      parsed <- .xlsform_editor_parse_body(req)
      file_id <- as.character(parsed$file_id %||% "")
      lang <- as.character(parsed$lang %||% "es")
      if (!nzchar(file_id)) stop_api(400, "E_MISSING_FILE_ID", "Falta 'file_id'.")

      meta <- get_file(sid, file_id)
      .xlsform_editor_validate_meta(
        meta,
        expected_kind = "sav",
        code = "E_BAD_SURVEYMONKEY_SOURCE",
        message = "La importación SurveyMonkey espera un archivo .sav subido con kind='sav'."
      )

      sm <- tryCatch(
        surveymonkey_leer(meta$path),
        error = function(e) {
          if (inherits(e, "api_error")) stop(e)  # conserva su código (ver errors.R)
          stop_api(
            400, "E_SAV_READ_FAILED",
            sprintf(
              "No pude leer el archivo .sav de SurveyMonkey: %s. Verifica que sea un export SPSS válido (no .csv ni .xlsx) y que no esté corrupto.",
              conditionMessage(e)
            )
          )
        }
      )
      out <- tryCatch(
        surveymonkey_xlsform(sm, lang = lang),
        error = function(e) {
          if (inherits(e, "api_error")) stop(e)  # conserva su código (ver errors.R)
          stop_api(
            500, "E_SM_TRANSLATE_FAILED",
            sprintf("La traducción a XLSForm falló: %s", conditionMessage(e))
          )
        }
      )

      .xlsform_editor_workbook_payload(
        sheets = list(
          survey = out$survey,
          choices = out$choices,
          settings = out$settings,
          paper = .xlsform_editor_empty_df(.xlsform_editor_default_columns("paper")),
          diagnostico = out$diagnostico
        ),
        source_kind = "surveymonkey",
        source_name = meta$original_name
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/sav-meta", wrap_endpoint(function(req, res, ...) {
      # Devuelve la lista de preguntas + choices del .sav para poblar los
      # dropdowns del modal de aplicación de lógica condicional.
      sid <- session_header(req)
      parsed <- .xlsform_editor_parse_body(req)
      file_id <- as.character(parsed$file_id %||% "")
      if (!nzchar(file_id)) stop_api(400, "E_MISSING_FILE_ID", "Falta 'file_id'.")

      meta <- get_file(sid, file_id)
      .xlsform_editor_validate_meta(
        meta,
        expected_kind = "sav",
        code = "E_BAD_SURVEYMONKEY_SOURCE",
        message = "El endpoint sav-meta espera un archivo .sav."
      )

      sm <- tryCatch(
        surveymonkey_leer(meta$path),
        error = function(e) {
          stop_api(400, "E_SAV_READ_FAILED",
            sprintf("No pude leer el .sav: %s", conditionMessage(e)))
        }
      )

      vars <- sm$vars_tbl
      preguntas <- list()
      for (i in seq_len(nrow(vars))) {
        if (vars$is_metadata[i] || vars$is_other[i]) next
        # Solo expongo el padre (no los _1, _2 internos de batteries/multi)
        # Heurística: si el name_raw tiene sufijo numérico o alfabético,
        # tomo solo el primer item del grupo (suffix mínimo).
        name_raw <- vars$name_raw[i]
        suffix <- vars$suffix[i]
        group <- vars$group_guess[i]
        if (!is.na(suffix) && nzchar(suffix)) {
          # Solo exponer el primer item del grupo
          group_rows <- vars[vars$group_guess == group & !is.na(vars$suffix) & nzchar(vars$suffix), ]
          first_in_group <- group_rows$name_raw[1]
          if (name_raw != first_in_group) next
        }
        labs <- sm$label_sets[[name_raw]]
        choices <- if (length(labs)) {
          lapply(seq_along(labs), function(j) list(
            code = as.character(unname(labs)[j]),
            label = as.character(names(labs)[j])
          ))
        } else list()

        # Para batteries/multi, exporto el grupo entero como una "pregunta"
        display_name <- if (!is.na(suffix) && nzchar(suffix)) toupper(group) else toupper(name_raw)
        preguntas[[length(preguntas) + 1L]] <- list(
          name = display_name,
          name_raw = name_raw,
          group = group,
          label = .sm_or(vars$label[i], NA_character_),
          kind = vars$kind_guess[i],
          choices = choices
        )
      }

      list(
        ok = TRUE,
        n_filas = as.integer(nrow(sm$data_raw)),
        preguntas = preguntas
      )
    })) |>
    plumber::pr_get("/api/xlsform-editor/sm-token", wrap_endpoint(function(req, res, ...) {
      .xlsform_editor_sm_token_status(session_header(req))
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-token", wrap_endpoint(function(req, res, ...) {
      # Body: {token: "...", persist: true|false}. Persistido queda cifrado
      # fuera del proyecto; efímero vive solo en memoria por sid.
      parsed <- .xlsform_editor_parse_body(req)
      .connections_token_save(
        "surveymonkey",
        token = parsed$token %||% "",
        persist = parsed$persist %||% TRUE,
        sid = session_header(req),
        res = res
      )
    })) |>
    plumber::pr_delete("/api/xlsform-editor/sm-token", wrap_endpoint(function(req, res, ...) {
      .connections_token_clear("surveymonkey", session_header(req))
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-check-token", wrap_endpoint(function(req, res, ...) {
      # Verifica el token guardado en backend contra GET /users/me.
      .connections_check("surveymonkey", session_header(req))
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-list-surveys", wrap_endpoint(function(req, res, ...) {
      # Lista los surveys del usuario autenticado por el token, para que
      # pueda elegir el ID en lugar de extraerlo manualmente de URLs
      # (las de SurveyMonkey suelen tener tokens encriptados que no
      # exponen el ID numérico real).
      parsed <- .xlsform_editor_parse_body(req)
      token <- .xlsform_editor_sm_token_require(session_header(req))
      limit <- suppressWarnings(as.integer(parsed$limit %||% 500L))
      if (is.na(limit) || limit < 1L) limit <- 500L
      limit <- min(limit, 1000L)
      months <- suppressWarnings(as.integer(parsed$months %||% 6L))
      if (is.na(months) || months < 1L) months <- 6L

      tryCatch(
        sm_multibase_list_surveys(
          token,
          q = "",
          limit = limit,
          months = months,
          sid = session_header(req),
          force_refresh = isTRUE(parsed$force_refresh)
        ),
        error = function(e) stop_api(400, "E_SM_API_FAILED", conditionMessage(e))
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-fetch-survey-info", wrap_endpoint(function(req, res, ...) {
      # Vía 3: trae estructura del cuestionario desde la API v3 de SurveyMonkey
      # (mapeo de páginas + family/subtype + validation/required) que el .sav
      # no preserva. Requiere token del usuario (Personal Access Token).
      sid <- session_header(req)
      parsed <- .xlsform_editor_parse_body(req)
      file_id <- as.character(parsed$file_id %||% "")
      survey_id <- as.character(parsed$survey_id %||% "")

      if (!nzchar(survey_id)) stop_api(400, "E_MISSING_SURVEY_ID", "Falta 'survey_id' del survey en SurveyMonkey.")
      token <- .xlsform_editor_sm_token_require(sid)

      # Si viene un .sav legacy, detectamos su convención. En el flujo nuevo
      # API-only usamos nombres internos q0001, q0002... como convención estable.
      style <- .sm_api_default_style()
      if (nzchar(file_id)) {
        meta <- get_file(sid, file_id)
        .xlsform_editor_validate_meta(
          meta, expected_kind = "sav",
          code = "E_BAD_SURVEYMONKEY_SOURCE",
          message = "Espera un archivo .sav."
        )
        sm <- tryCatch(
          surveymonkey_leer(meta$path),
          error = function(e) stop_api(400, "E_SAV_READ_FAILED",
            sprintf("No pude leer el .sav: %s", conditionMessage(e)))
        )
        style <- .sm_detect_naming_style(sm$vars_tbl$name_raw)
      }

      details <- tryCatch(
        sm_api_fetch_survey_details(survey_id, token),
        error = function(e) stop_api(400, "E_SM_API_FAILED", conditionMessage(e))
      )
      definition <- .xlsform_editor_sm_definition(
        details,
        survey_id = survey_id,
        translation_profile = .XLSFORM_EDITOR_SM_TRANSLATION_PROFILE
      )

      paginas <- sm_api_extract_paginas(details, style = style)
      pages <- sm_api_extract_pages(details, style = style)
      summary <- sm_api_summary(details)

      list(
        ok = TRUE,
        paginas = paginas,
        pages = pages,
        summary = summary,
        style = list(prefix = style$prefix, pad = as.integer(style$pad)),
        definition = definition,
        fuera_del_formulario = .xlsform_editor_sm_fuera_del_formulario(details)
      )
    })) |>
    plumber::pr_get("/api/xlsform-editor/state", wrap_endpoint(function(req, res, ...) {
      # Lee el state persistido del editor xlsform de la sesión activa.
      # Si hay proyecto .pulso abierto y este state está guardado, viaja
      # con el zip vía build_pulso → load_pulso.
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) return(list(ok = TRUE, has_state = FALSE))
      st <- s$xlsform_state
      if (is.null(st)) return(list(ok = TRUE, has_state = FALSE))
      list(ok = TRUE, has_state = TRUE, state = st)
    })) |>
    plumber::pr_post("/api/xlsform-editor/state", wrap_endpoint(function(req, res, ...) {
      # DEPRECADO en favor de POST /api/xlsform-editor/forms. Se conserva como
      # alias retrocompatible del cliente mono-formulario: además de setear el
      # espejo del activo, hace UPSERT del formulario activo en la colección
      # xlsform_forms para que /forms lo vea.
      # Body: { workbook: {...}, source: {...}, hallazgos: [...], saved_at: <ts> }
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        sid <- session_create()
        res$setHeader("X-Pulso-Session", sid)
      }
      parsed <- .xlsform_editor_parse_body(req)
      s <- session_get(sid)
      # Reusa el id del activo si existe, para no fragmentar la colección.
      active_id <- as.character(s$xlsform_active_form_id %||% "")[1]
      # saved_at generado en servidor (paridad con el comportamiento legacy).
      now <- .xlsform_forms_now()
      parsed$saved_at <- now
      entry <- .xlsform_forms_as_entry(parsed, id = if (nzchar(active_id)) active_id else NULL)
      s <- .xlsform_forms_upsert(s, entry, cliente = TRUE)
      # El upsert re-deriva el espejo del activo; garantizamos que ESTE form es
      # el activo (POST /state siempre trabaja sobre el activo).
      s <- .xlsform_forms_set_active(s, entry$id)
      # Marcar dirty solo si hay proyecto activo.
      if (!is.null(s$project_path) && nzchar(s$project_path)) {
        s <- .mark_project_dirty(s, "xlsform_forms")
      }
      .session_env[[sid]] <- s
      list(ok = TRUE, saved_at = now)
    })) |>
    plumber::pr_delete("/api/xlsform-editor/state", wrap_endpoint(function(req, res, ...) {
      # DEPRECADO: "cerrar el formulario activo". Lo quita de la colección y
      # activa el siguiente más reciente (o limpia el espejo si queda vacía).
      sid <- session_header(req)
      if (is.null(sid)) return(list(ok = TRUE))
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) return(list(ok = TRUE))
      active_id <- as.character(s$xlsform_active_form_id %||% "")[1]
      if (nzchar(active_id)) {
        s <- .xlsform_forms_delete(s, active_id)
      } else {
        # Proyecto legacy sin colección: limpia el espejo directamente.
        s$xlsform_state <- NULL
      }
      if (!is.null(s$project_path) && nzchar(s$project_path)) {
        s <- .mark_project_dirty(s, "xlsform_forms")
      }
      .session_env[[sid]] <- s
      list(ok = TRUE, active_form_id = s$xlsform_active_form_id %||% NULL)
    })) |>
    plumber::pr_get("/api/xlsform-editor/forms", wrap_endpoint(function(req, res, ...) {
      # Metadatos de todos los formularios del proyecto (SIN workbooks → payload
      # liviano para el homepage). Fuente de verdad: s$xlsform_forms + activo.
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) return(list(ok = TRUE, forms = list(), active_form_id = NULL))
      # Migración perezosa para proyectos viejos con solo xlsform_state.
      had_collection <- !is.null(s$xlsform_forms)
      s <- .xlsform_forms_seed_from_legacy(s)
      if (!had_collection && !is.null(s$xlsform_forms) && nzchar(sid %||% "")) {
        .session_env[[sid]] <- s
      }
      list(
        ok = TRUE,
        forms = .xlsform_forms_list(s),
        active_form_id = s$xlsform_active_form_id %||% NULL,
        instrumento_del_estudio = .xlsform_instrumento_del_estudio(s),
        # La llave del caso que declaró Material de campo: el editor avisa si el cuestionario no la pregunta.
        llave_del_caso = estudio_llave_del_caso(s)
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/import-instrumento-estudio", wrap_endpoint(function(req, res, ...) {
      .xlsform_instrumento_estudio_workbook(session_get(session_header(req)))
    })) |>
    plumber::pr_get("/api/xlsform-editor/forms/<id>", wrap_endpoint(function(req, res, id = "", ...) {
      # Entrada completa (con workbook) de un formulario por id.
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      form_id <- as.character(id %||% "")[1]
      if (is.null(s)) stop_api(404, "E_FORM_NOT_FOUND", "No hay sesión con formularios.")
      s <- .xlsform_forms_seed_from_legacy(s)
      entry <- .xlsform_forms_get(s, form_id)
      if (is.null(entry)) {
        stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
      }
      list(ok = TRUE, form = list(
        id = entry$id,
        name = entry$name,
        source = entry$source,
        saved_at = entry$saved_at,
        hallazgos = entry$hallazgos,
        workbook = entry$workbook,
        publication = .xlsform_revision_publication(s, entry)
      ))
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms", wrap_endpoint(function(req, res, ...) {
      # Upsert de un formulario por id. Body:
      #   { id?, name?, workbook, source, hallazgos, saved_at }
      # Si es el primero → se vuelve activo. NO cambia el activo en caso
      # contrario (el frontend usa /forms/activate para saltar).
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        sid <- session_create()
        res$setHeader("X-Pulso-Session", sid)
      }
      parsed <- .xlsform_editor_parse_body(req)
      if (is.null(parsed$workbook)) {
        stop_api(400, "E_FORM_MISSING_WORKBOOK", "Falta 'workbook' en el formulario.")
      }
      s <- session_get(sid)
      # Tope de 6 formularios: solo bloquea la creación de un id nuevo. El
      # autosave de un formulario existente (mismo id), incluido el 6º, sigue.
      .xlsform_forms_guard_limit(s, parsed$id)
      now <- .xlsform_forms_now()
      parsed$saved_at <- as.character(parsed$saved_at %||% now)[1]
      entry <- .xlsform_forms_as_entry(
        parsed,
        id = parsed$id %||% NULL,
        name = parsed$name %||% NULL
      )
      previa <- .xlsform_forms_get(s, entry$id)
      s <- .xlsform_forms_upsert(s, entry, cliente = TRUE)
      # Volver a enviar lo mismo (lo hace "Uso y Kobo" al abrirse) no es un cambio del proyecto.
      if (!.xlsform_forms_mismo_contenido(previa, .xlsform_forms_get(s, entry$id))) {
        s <- .mark_project_dirty(s, "xlsform_forms")
      }
      .session_env[[sid]] <- s
      list(ok = TRUE, id = entry$id, saved_at = entry$saved_at,
           active_form_id = s$xlsform_active_form_id %||% NULL)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/revisions", wrap_endpoint(function(req, res, id = "", ...) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        stop_api(404, "E_FORM_NOT_FOUND", "No hay sesión con formularios.")
      }
      parsed <- .xlsform_editor_parse_body(req)
      result <- xlsform_revision_publish(
        sid,
        form_id = as.character(id %||% "")[1],
        expected_content_sha256 = parsed$expected_content_sha256
      )
      fresh <- session_get(sid)
      fresh_entry <- .xlsform_forms_get(fresh, as.character(id %||% "")[1])
      res$status <- if (isTRUE(result$created)) 201L else 200L
      list(
        ok = TRUE,
        created = isTRUE(result$created),
        revision = result$revision,
        publication = .xlsform_revision_publication(fresh, fresh_entry)
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/logic-confirmation", wrap_endpoint(function(req, res, id = "", ...) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        stop_api(404, "E_FORM_NOT_FOUND", "No hay sesión con formularios.")
      }
      parsed <- .xlsform_editor_parse_body(req)
      result <- xlsform_forms_confirm_logic(
        sid,
        form_id = as.character(id %||% "")[1],
        expected_content_sha256 = parsed$expected_content_sha256
      )
      list(
        ok = TRUE,
        source = result$source,
        publication = result$publication
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/activate", wrap_endpoint(function(req, res, ...) {
      # Cambia el formulario activo → re-deriva el espejo s$xlsform_state.
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) stop_api(404, "E_FORM_NOT_FOUND", "No hay sesión con formularios.")
      parsed <- .xlsform_editor_parse_body(req)
      form_id <- as.character(parsed$id %||% "")[1]
      if (!nzchar(form_id) || is.null(.xlsform_forms_get(s, form_id))) {
        stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
      }
      # Sólo cambiar de formulario es una mutación: reabrir el que ya estaba activo (entrar desde la biblioteca)
      # no deja el proyecto «sin guardar».
      previo <- s$xlsform_active_form_id %||% ""
      s <- .xlsform_forms_set_active(s, form_id)
      if (!identical(as.character(previo), form_id) && !is.null(s$project_path) && nzchar(s$project_path)) {
        s <- .mark_project_dirty(s, "xlsform_forms")
      }
      .session_env[[sid]] <- s
      list(ok = TRUE, active_form_id = s$xlsform_active_form_id %||% NULL)
    })) |>
    plumber::pr_delete("/api/xlsform-editor/forms/<id>", wrap_endpoint(function(req, res, id = "", ...) {
      # Borra un formulario. Si era el activo, reasigna al más reciente.
      sid <- session_header(req)
      s <- session_get(sid, required = FALSE)
      if (is.null(s)) return(list(ok = TRUE, active_form_id = NULL))
      form_id <- as.character(id %||% "")[1]
      if (!nzchar(form_id) || is.null(.xlsform_forms_get(s, form_id))) {
        stop_api(404, "E_FORM_NOT_FOUND", sprintf("No existe el formulario '%s'.", form_id))
      }
      s <- .xlsform_forms_delete(s, form_id)
      if (!is.null(s$project_path) && nzchar(s$project_path)) {
        s <- .mark_project_dirty(s, "xlsform_forms")
      }
      .session_env[[sid]] <- s
      list(ok = TRUE, active_form_id = s$xlsform_active_form_id %||% NULL)
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-interpret-rule", wrap_endpoint(function(req, res, ...) {
      # Wizard paso-a-paso: el usuario pega UNA regla, le devolvemos su
      # interpretación humana + diagrama para que confirme antes de aplicarla.
      # Reusa los details de la API si vinieron (resuelve labels reales);
      # si no, devuelve interpretación literal.
      parsed <- .xlsform_editor_parse_body(req)
      regla <- as.character(parsed$regla %||% "")
      workbook <- parsed$workbook
      survey_id <- as.character(parsed$survey_id %||% "")
      token <- if (nzchar(survey_id)) .xlsform_editor_sm_token_require(session_header(req)) else ""
      paginas_in <- parsed$paginas
	      paginas_labels_in <- parsed$paginas_labels
	      overrides_in <- parsed$choice_order_overrides
	      choice_code_maps <- .xlsform_editor_choice_code_maps(parsed, req)

      paginas <- NULL
      if (!is.null(paginas_in) && length(paginas_in)) {
        paginas <- lapply(paginas_in, function(qs) as.character(unlist(qs)))
        names(paginas) <- as.character(names(paginas_in))
      }
      paginas_labels <- NULL
      if (!is.null(paginas_labels_in) && length(paginas_labels_in)) {
        paginas_labels <- as.list(vapply(paginas_labels_in, as.character, character(1)))
        names(paginas_labels) <- as.character(names(paginas_labels_in))
      }
      # `choice_order_overrides`: { "27": ["Emprendimiento", "Investigación", ...] }
      # — keys son posición global de la pregunta (string), values son listas
      # de labels en el orden que el usuario quiere asignar a C1, C2, ...
      choice_order_overrides <- NULL
      if (!is.null(overrides_in) && length(overrides_in)) {
        choice_order_overrides <- lapply(overrides_in, function(lbls) as.character(unlist(lbls)))
        names(choice_order_overrides) <- as.character(names(overrides_in))
      }

      details <- NULL
      if (nzchar(survey_id) && nzchar(token)) {
        details <- tryCatch(
          sm_api_fetch_survey_details(survey_id, token),
          error = function(e) NULL
        )
      }

      xlsform <- NULL
      sm <- NULL
      if (!is.null(workbook) && length(workbook)) {
        xlsform <- list(
          survey = .xlsform_editor_payload_to_df(workbook$survey, "survey"),
          choices = .xlsform_editor_payload_to_df(workbook$choices, "choices"),
          settings = .xlsform_editor_payload_to_df(workbook$settings, "settings")
        )
        sm <- .sm_logic_context_from_xlsform(xlsform)
        if (is.null(paginas) || !length(paginas)) {
          paginas <- .xlsform_editor_sm_pages_from_survey(xlsform$survey)
        }
      }

	      tryCatch(
	        surveymonkey_interpretar_regla(regla, details = details,
	          xlsform = xlsform, sm = sm,
	          paginas = paginas, paginas_labels = paginas_labels,
	          choice_order_overrides = choice_order_overrides,
	          choice_code_maps = choice_code_maps),
	        error = function(e) list(ok = FALSE, error = conditionMessage(e))
	      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/sm-apply-logic", wrap_endpoint(function(req, res, ...) {
      parsed <- .xlsform_editor_parse_body(req)
      workbook <- parsed$workbook %||% list()
      reglas_text <- as.character(parsed$reglas %||% "")
	      paginas_in <- parsed$paginas
		      overrides_in <- parsed$choice_order_overrides
		      choice_code_maps <- .xlsform_editor_choice_code_maps(parsed, req)
		      replace_existing <- isTRUE(parsed$replace_existing %||% FALSE)
		      source_name <- as.character(parsed$source_name %||% "XLSForm actual")

      survey <- .xlsform_editor_payload_to_df(workbook$survey, "survey")
      choices <- .xlsform_editor_payload_to_df(workbook$choices, "choices")
      settings <- .xlsform_editor_payload_to_df(workbook$settings, "settings")
      xlsform <- list(survey = survey, choices = choices, settings = settings)
      sm <- .sm_logic_context_from_xlsform(xlsform)

      paginas <- NULL
      if (!is.null(paginas_in) && length(paginas_in)) {
        paginas <- lapply(paginas_in, function(qs) as.character(unlist(qs)))
        names(paginas) <- as.character(names(paginas_in))
      }
      if (is.null(paginas) || !length(paginas)) {
        paginas <- .xlsform_editor_sm_pages_from_survey(survey)
      }

      choice_order_overrides <- NULL
      if (!is.null(overrides_in) && length(overrides_in)) {
        choice_order_overrides <- lapply(overrides_in, function(lbls) as.character(unlist(lbls)))
        names(choice_order_overrides) <- as.character(names(overrides_in))
      }

	      if (nzchar(trimws(reglas_text))) {
		        xlsform <- tryCatch(
		          surveymonkey_aplicar_logica(xlsform, reglas_text, sm, paginas = paginas,
		            choice_order_overrides = choice_order_overrides,
		            choice_code_maps = choice_code_maps,
		            replace_existing = replace_existing),
	          error = function(e) stop_api(400, "E_LOGIC_APPLY_FAILED",
	            sprintf("Aplicación de lógica falló: %s", conditionMessage(e)))
	        )
      }

      .xlsform_editor_workbook_payload(
        sheets = list(
          survey = xlsform$survey,
          choices = xlsform$choices,
          settings = xlsform$settings,
          paper = .xlsform_editor_empty_df(.xlsform_editor_default_columns("paper"))
        ),
        source_kind = "surveymonkey",
        source_name = source_name
      )
    })) |>
    plumber::pr_post("/api/xlsform-editor/import-surveymonkey-with-logic", wrap_endpoint(function(req, res, ...) {
      # Import SurveyMonkey API-only: el .sav puede venir como contexto legacy
      # del frontend, pero no define estructura del XLSForm. La API es fuente
      # de verdad para tipos, etiquetas, secciones, opciones y lógica.
      parsed <- .xlsform_editor_parse_body(req)
      lang <- as.character(parsed$lang %||% "es")
      reglas_text <- as.character(parsed$reglas %||% "")
      paginas_in <- parsed$paginas
      paginas_labels_in <- parsed$paginas_labels
      overrides_in <- parsed$choice_order_overrides
      choice_code_maps <- .xlsform_editor_choice_code_maps(parsed, req)
      survey_id <- as.character(parsed$survey_id %||% "")
      expected_definition_sha256 <- as.character(
        parsed$expected_definition_sha256 %||% ""
      )
      expected_translation_profile <- as.character(
        parsed$expected_translation_profile %||% ""
      )

      if (!nzchar(survey_id)) {
        stop_api(400, "E_MISSING_SURVEY_ID", "Falta 'survey_id' del survey en SurveyMonkey.")
      }
      token <- .xlsform_editor_sm_token_require(session_header(req))

      # paginas_in viene como JSON: { "16": ["Q24"], "17": ["Q25", ...] }
      paginas <- NULL
      if (!is.null(paginas_in) && length(paginas_in)) {
        paginas <- lapply(paginas_in, function(qs) as.character(unlist(qs)))
        names(paginas) <- as.character(names(paginas_in))
      }
      paginas_labels <- NULL
      if (!is.null(paginas_labels_in) && length(paginas_labels_in)) {
        paginas_labels <- vapply(paginas_labels_in, as.character, character(1))
      }
      # Mapeo opcional `{ "27": ["LabelA", "LabelB", ...] }` para reordenar
      # las choices de una pregunta cuando el usuario detectó que la API
      # no las trajo en el orden visual del constructor.
      choice_order_overrides <- NULL
      if (!is.null(overrides_in) && length(overrides_in)) {
        choice_order_overrides <- lapply(overrides_in, function(lbls) as.character(unlist(lbls)))
        names(choice_order_overrides) <- as.character(names(overrides_in))
      }

      details <- tryCatch(
        sm_api_fetch_survey_details(survey_id, token),
        error = function(e) stop_api(400, "E_SM_API_FAILED", conditionMessage(e))
      )
      definition <- .xlsform_editor_sm_definition(
        details,
        survey_id = survey_id,
        translation_profile = .XLSFORM_EDITOR_SM_TRANSLATION_PROFILE
      )
      .xlsform_editor_sm_assert_definition(
        definition,
        expected_sha256 = expected_definition_sha256,
        expected_profile = expected_translation_profile
      )
      out <- tryCatch(
        sm_api_xlsform(details, style = .sm_api_default_style(), lang = lang),
        error = function(e) stop_api(500, "E_SM_API_TRANSLATE_FAILED",
          sprintf("Traducción desde API SurveyMonkey falló: %s", conditionMessage(e)))
      )
      source_name <- .sm_first_nonempty(.sm_or(details$title, NA_character_), fallback = "SurveyMonkey API")
      sm <- out$sm_logic

      # Aplicar reglas si vinieron
      hallazgos <- list()
	      if (nzchar(trimws(reglas_text))) {
	        out <- tryCatch(
	          surveymonkey_aplicar_logica(out, reglas_text, sm, paginas = paginas,
	            choice_order_overrides = choice_order_overrides,
	            choice_code_maps = choice_code_maps),
	          error = function(e) stop_api(400, "E_LOGIC_APPLY_FAILED",
	            sprintf("Aplicación de lógica falló: %s", conditionMessage(e)))
	        )
      }

      payload <- .xlsform_editor_workbook_payload(
        sheets = list(
          survey = out$survey,
          choices = out$choices,
          settings = out$settings,
          paper = .xlsform_editor_empty_df(.xlsform_editor_default_columns("paper")),
          diagnostico = out$diagnostico
        ),
        source_kind = "surveymonkey",
        source_name = source_name,
        source_meta = .xlsform_editor_sm_source(
          definition,
          details = details,
          survey_title = source_name,
          logic_provenance = .xlsform_editor_sm_logic_provenance(
            rules_text = reglas_text,
            paginas = paginas,
            paginas_labels = paginas_labels,
            choice_order_overrides = choice_order_overrides,
            choice_code_maps = choice_code_maps
          )
        )
      )
      payload$hallazgos <- hallazgos
      payload
    })) |>
    plumber::pr_post("/api/xlsform-editor/export", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        sid <- session_create()
        res$setHeader("X-Pulso-Session", sid)
      }

      parsed <- .xlsform_editor_parse_body(req)
      workbook <- parsed$workbook %||% list()
      filename <- as.character(parsed$filename %||% "instrumento_editado.xlsx")
      source_meta <- parsed$source %||% parsed$source_metadata %||% list()
      if (!grepl("\\.xlsx$", filename, ignore.case = TRUE)) {
        filename <- paste0(filename, ".xlsx")
      }

      # Por defecto exportamos un XLSForm ODK/Kobo limpio: sin la hoja `paper`
      # ni las columnas `paper_*` propias de la plataforma. El usuario puede
      # activar el switch para conservar la capa de mapeo a PDF/Word.
      include_app_columns <- isTRUE(
        parsed$options$include_app_columns %||% parsed$include_app_columns %||% FALSE
      )

      survey <- .xlsform_editor_payload_to_df(workbook$survey, "survey")
      choices <- .xlsform_editor_payload_to_df(workbook$choices, "choices")
      settings <- .xlsform_editor_payload_to_df(workbook$settings, "settings")
      paper <- if (include_app_columns && !is.null(workbook$paper)) {
        .xlsform_editor_payload_to_df(workbook$paper, "paper")
      } else NULL
      diagnostico <- if (include_app_columns && !is.null(workbook$diagnostico)) {
        .xlsform_editor_payload_to_df(workbook$diagnostico, "diagnostico")
      } else NULL

      # Las preguntas de orden con tabla de lugares salen expandidas (xlsform_orden_tabla.R).
      expandido <- xlsform_orden_tabla_expandir(survey, choices)
      survey <- expandido$survey; choices <- expandido$choices
      if (!include_app_columns) {
        survey <- .xlsform_editor_strip_app_columns(survey)
        choices <- .xlsform_editor_strip_app_columns(choices)
      }
      nombrado <- xlsform_nombrar_idioma_principal(survey, choices, settings)
      survey <- nombrado$survey; choices <- nombrado$choices

      wb <- openxlsx::createWorkbook()
      openxlsx::addWorksheet(wb, "survey")
      openxlsx::writeData(wb, "survey", survey)
      openxlsx::freezePane(wb, "survey", firstActiveRow = 2)
      if (ncol(survey)) openxlsx::setColWidths(wb, "survey", cols = seq_len(ncol(survey)), widths = "auto")

      openxlsx::addWorksheet(wb, "choices")
      openxlsx::writeData(wb, "choices", choices)
      openxlsx::freezePane(wb, "choices", firstActiveRow = 2)
      if (ncol(choices)) openxlsx::setColWidths(wb, "choices", cols = seq_len(ncol(choices)), widths = "auto")

      openxlsx::addWorksheet(wb, "settings")
      openxlsx::writeData(wb, "settings", settings)
      openxlsx::freezePane(wb, "settings", firstActiveRow = 2)
      if (ncol(settings)) openxlsx::setColWidths(wb, "settings", cols = seq_len(ncol(settings)), widths = "auto")

      if (!is.null(paper) && (ncol(paper) > 0L || nrow(paper) > 0L)) {
        openxlsx::addWorksheet(wb, "paper")
        openxlsx::writeData(wb, "paper", paper)
        openxlsx::freezePane(wb, "paper", firstActiveRow = 2)
        if (ncol(paper)) openxlsx::setColWidths(wb, "paper", cols = seq_len(ncol(paper)), widths = "auto")
      }

      if (!is.null(diagnostico) && (ncol(diagnostico) > 0L || nrow(diagnostico) > 0L)) {
        openxlsx::addWorksheet(wb, "diagnostico")
        openxlsx::writeData(wb, "diagnostico", diagnostico)
        openxlsx::freezePane(wb, "diagnostico", firstActiveRow = 2)
        if (ncol(diagnostico)) openxlsx::setColWidths(wb, "diagnostico", cols = seq_len(ncol(diagnostico)), widths = "auto")
      }

      .xlsform_editor_escribir_hojas_conservadas(wb, workbook)

      tmp <- tempfile("xlsform_editor_", fileext = ".xlsx")
      on.exit(unlink(tmp), add = TRUE)
      openxlsx::saveWorkbook(wb, tmp, overwrite = TRUE)
      # Kobo (pyxform/openpyxl) rechaza el .xlsx si quedan relaciones a dibujos
      # que openxlsx no escribe. Ver xlsx_relaciones_huerfanas.R.
      xlsx_quitar_relaciones_huerfanas(tmp)
      # pyxform lee solo el rango que declara cada hoja (xlsx_dimension.R).
      xlsx_corregir_dimension(tmp)
      # ADR 0133 (fase 5): es un entregable, no un insumo de la sesión (lógica en xlsform_editor_export.R).
      meta <- .xlsform_editor_registrar_xlsx(sid, tmp, settings)
      if (length(source_meta %||% list())) {
        s <- session_get(sid)
        s$files[[meta$file_id]]$source <- .xlsform_forms_sanitize_source(source_meta)
        s <- .mark_project_dirty(s)
        .session_env[[sid]] <- s
        meta <- s$files[[meta$file_id]]
      }

      entregable_respuesta(list(
        ok = TRUE,
        file_id = meta$file_id,
        filename = meta$original_name,
        original_name = meta$original_name,
        size = meta$size
      ), meta)
    })) |>
    plumber::pr_post("/api/xlsform-editor/export-pdf", wrap_endpoint(function(req, res, ...) {
      .xlsform_editor_export_formulario(req, res, list(
        ext = "pdf",
        output_kind = "formulario_pdf",
        fail_code = "E_PDF_EXPORT_FAILED",
        fail_message = "No pude generar el PDF del formulario"
      ))
    })) |>
    plumber::pr_post("/api/xlsform-editor/export-word", wrap_endpoint(function(req, res, ...) {
      # Segundo motor de exportacion: MISMO modelo que el PDF (build_model
      # compartido), renderizado a .docx (officer/flextable). Las dos rutas
      # encolan un job; contrato en xlsform_editor_export.R.
      .xlsform_editor_export_formulario(req, res, list(
        ext = "docx",
        output_kind = "formulario_word",
        fail_code = "E_WORD_EXPORT_FAILED",
        fail_message = "No pude generar el Word del formulario"
      ))
    })) |>
    plumber::pr_post("/api/xlsform-editor/word-visor", wrap_endpoint(function(req, res, ...) {
      # L36 · DOC.2: el Word del cuestionario como páginas reales y el mapa
      # pregunta -> página. Mismo cuerpo que export-word; el .docx queda
      # registrado igual (xlsform_editor_word_visor.R).
      .xlsform_editor_export_formulario(req, res, list(
        ext = "docx",
        output_kind = "formulario_word",
        fail_code = "E_WORD_VISOR_FAILED",
        fail_message = "No pude armar las páginas del Word del formulario",
        registro_kind = "formulario_word_visor",  # ADR 0133: una vista previa no se copia
        runner = xlsform_editor_word_visor_job_runner,
        on_complete = .xlsform_editor_word_visor_on_complete
      ))
    })) |>
    plumber::pr_post("/api/xlsform-editor/validate", wrap_endpoint(function(req, res, ...) {
      # Validador estructural ligero. El frontend lo invoca debounced (cada
      # ~1s tras una edición) para refrescar el DiagnosticsBadge. Devuelve
      # SIEMPRE 200 con la lista de diagnostics — los problemas son del
      # contenido del workbook, no del request.
      parsed <- .xlsform_editor_parse_body(req)
      workbook <- parsed$workbook %||% list()
      diagnostics <- .xlsform_editor_validate_workbook(workbook)
      # Con el id del formulario, avisa también si el borrador perdió nombres ya publicados (xlsform_nombres_estables.R).
      form_id <- as.character(parsed$form_id %||% "")[1]
      s <- session_get(session_header(req) %||% "", required = FALSE)
      if (!is.null(s) && !is.na(form_id) && nzchar(form_id)) {
        diagnostics <- c(diagnostics, xlsform_nombres_estables_avisos(s, workbook, .xlsform_revision_latest(s, form_id)))
      }
      list(
        ok = TRUE,
        diagnostics = diagnostics,
        count = length(diagnostics)
      )
    })) |>
    mount_xlsform_impreso() |>
    mount_xlsform_logica_impresa()
}
