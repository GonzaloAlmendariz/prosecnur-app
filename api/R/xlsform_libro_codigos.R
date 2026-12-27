# =============================================================================
# Libro de códigos desde el formulario (Formularios, antes del campo)
# =============================================================================
# Analítica ya arma un libro de códigos desde la base (reporte_codebook_pdf.R).
# Este sale del formulario: se puede entregar antes de recoger datos y trae lo
# que solo sabe el formulario (obligatoria, cuándo aparece, restricción,
# cálculo). Una fila por variable que recibe datos; las notas y los cierres de
# grupo no son variables.
#
# Dos salidas con el mismo modelo: XLSX (hoja "Variables" y hoja "Opciones") y
# Word (una tabla por sección). Ambas se registran como entregables de
# Formularios (entregables_catalogo.R).
# =============================================================================

.LIBRO_CODIGOS_TIPOS <- c(
  select_one = "Una opción", select_multiple = "Varias opciones",
  select_one_from_file = "Una opción (de archivo)", select_multiple_from_file = "Varias opciones (de archivo)",
  rank = "Orden", text = "Texto", integer = "Número entero", decimal = "Número decimal", range = "Rango",
  date = "Fecha", time = "Hora", datetime = "Fecha y hora", geopoint = "Punto GPS", geotrace = "Línea GPS",
  geoshape = "Área GPS", image = "Foto", audio = "Audio", video = "Video", file = "Archivo",
  barcode = "Código de barras", acknowledge = "Confirmación", calculate = "Cálculo", hidden = "Oculto",
  start = "Automático: inicio", end = "Automático: fin", today = "Automático: fecha", deviceid = "Automático: equipo",
  username = "Automático: usuario", phonenumber = "Automático: teléfono", audit = "Automático: registro de la entrevista",
  `start-geopoint` = "Automático: lugar de inicio", `background-audio` = "Automático: audio de fondo",
  `xml-external` = "Datos de otro formulario", `csv-external` = "Datos de un archivo"
)

.LIBRO_CODIGOS_SIN_VARIABLE <- c("note", "end_group", "end group", "end_repeat", "end repeat")

.lc_col <- function(df, nombre) {
  if (nombre %in% names(df)) as.character(df[[nombre]]) else rep("", nrow(df))
}

# Primera columna de etiqueta: `label` o la primera `label::idioma`.
.lc_col_etiqueta <- function(df, base = "label") {
  if (base %in% names(df)) return(.lc_col(df, base))
  alt <- grep(sprintf("^%s::", base), names(df), value = TRUE)
  if (length(alt)) .lc_col(df, alt[1]) else rep("", nrow(df))
}

.lc_limpio <- function(x) {
  x <- as.character(x)
  x[is.na(x)] <- ""
  trimws(x)
}

.lc_obligatoria <- function(x) {
  x <- tolower(.lc_limpio(x))
  ifelse(x %in% c("yes", "true", "true()", "1", "si", "sí"), "Sí", ifelse(nzchar(x), x, ""))
}

#' Modelo del libro de códigos a partir de las hojas del formulario.
#'
#' @param survey,choices,settings data.frame de cada hoja (texto).
#' @return list(titulo, version, variables = data.frame, opciones = data.frame).
#' @keywords internal
xlsform_libro_codigos_modelo <- function(survey, choices = data.frame(), settings = data.frame()) {
  survey <- as.data.frame(survey %||% data.frame(), stringsAsFactors = FALSE)
  choices <- as.data.frame(choices %||% data.frame(), stringsAsFactors = FALSE)
  settings <- as.data.frame(settings %||% data.frame(), stringsAsFactors = FALSE)

  titulo <- if (nrow(settings)) .lc_limpio(.lc_col(settings, "form_title"))[1] else ""
  version <- if (nrow(settings)) .lc_limpio(.lc_col(settings, "version"))[1] else ""

  lista_nombre <- .lc_limpio(.lc_col(choices, "list_name"))
  lista_codigo <- .lc_limpio(.lc_col(choices, "name"))
  lista_etiqueta <- .lc_limpio(.lc_col_etiqueta(choices))
  opciones <- data.frame(Lista = lista_nombre, `Código` = lista_codigo, Etiqueta = lista_etiqueta,
                         check.names = FALSE, stringsAsFactors = FALSE)
  opciones <- opciones[nzchar(opciones$Lista) & nzchar(opciones$`Código`), , drop = FALSE]

  tipos <- .lc_limpio(.lc_col(survey, "type"))
  nombres <- .lc_limpio(.lc_col(survey, "name"))
  etiquetas <- .lc_limpio(.lc_col_etiqueta(survey))
  relevantes <- .lc_limpio(.lc_col(survey, "relevant"))
  obligatorias <- .lc_obligatoria(.lc_col(survey, "required"))
  restricciones <- .lc_limpio(.lc_col(survey, "constraint"))
  mensajes <- .lc_limpio(.lc_col_etiqueta(survey, "constraint_message"))
  calculos <- .lc_limpio(.lc_col(survey, "calculation"))

  filas <- list()
  seccion <- character(0)
  # Condición de apertura de cada grupo abierto: una variable dentro de un grupo condicionado hereda su condición.
  condicion <- character(0)
  for (i in seq_along(tipos)) {
    tipo <- tipos[i]
    partes <- strsplit(tipo, "[[:space:]]+")[[1]]
    base <- tolower(partes[1] %||% "")
    if (base %in% c("begin_group", "begin_repeat") ||
        (identical(base, "begin") && length(partes) > 1)) {
      rotulo <- if (nzchar(etiquetas[i])) etiquetas[i] else nombres[i]
      es_repeat <- grepl("repeat", tolower(tipo))
      seccion <- c(seccion, if (es_repeat) sprintf("%s (se repite)", rotulo) else rotulo)
      condicion <- c(condicion, relevantes[i])
      next
    }
    if (tolower(tipo) %in% .LIBRO_CODIGOS_SIN_VARIABLE ||
        base %in% c("end_group", "end_repeat") || identical(base, "end") && length(partes) > 1) {
      if (base != "note" && length(seccion)) {
        seccion <- seccion[-length(seccion)]
        condicion <- condicion[-length(condicion)]
      }
      next
    }
    if (!nzchar(nombres[i]) || !nzchar(base)) next

    lista <- if (base %in% c("select_one", "select_multiple", "rank") && length(partes) > 1) partes[2] else ""
    tipo_rotulo <- unname(.LIBRO_CODIGOS_TIPOS[base])
    if (is.na(tipo_rotulo)) tipo_rotulo <- base
    if (grepl("_from_file$", base) && length(partes) > 1) tipo_rotulo <- sprintf("%s: %s", tipo_rotulo, partes[2])
    texto_opciones <- ""
    if (nzchar(lista)) {
      ops <- opciones[opciones$Lista == lista, , drop = FALSE]
      texto_opciones <- paste(sprintf("%s = %s", ops$`Código`, ops$Etiqueta), collapse = "; ")
    }
    filas[[length(filas) + 1L]] <- data.frame(
      `Sección` = if (length(seccion)) paste(seccion, collapse = " > ") else "",
      Variable = nombres[i],
      Pregunta = etiquetas[i],
      Tipo = tipo_rotulo,
      Lista = lista,
      Opciones = texto_opciones,
      Obligatoria = obligatorias[i],
      `Cuándo aparece` = {
        conds <- c(condicion, relevantes[i])
        conds <- conds[nzchar(conds)]
        if (length(conds) > 1) paste(sprintf("(%s)", conds), collapse = " and ") else paste(conds, collapse = "")
      },
      `Restricción` = restricciones[i],
      `Mensaje si no se cumple` = mensajes[i],
      `Cálculo` = calculos[i],
      check.names = FALSE, stringsAsFactors = FALSE
    )
  }
  variables <- if (length(filas)) do.call(rbind, filas) else data.frame(
    `Sección` = character(0), Variable = character(0), Pregunta = character(0), Tipo = character(0),
    Lista = character(0), Opciones = character(0), Obligatoria = character(0), `Cuándo aparece` = character(0),
    `Restricción` = character(0), `Mensaje si no se cumple` = character(0), `Cálculo` = character(0),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  # Solo las listas que usa alguna variable: una lista suelta no documenta datos.
  opciones <- opciones[opciones$Lista %in% variables$Lista, , drop = FALSE]
  list(titulo = titulo, version = version, variables = variables, opciones = opciones)
}

.lc_encabezado <- function(modelo) {
  partes <- c(
    if (nzchar(modelo$titulo)) modelo$titulo else "Formulario",
    if (nzchar(modelo$version)) sprintf("versión %s", modelo$version) else NULL
  )
  paste(partes, collapse = ", ")
}

#' Escribe el libro de códigos en XLSX.
#' @keywords internal
xlsform_libro_codigos_xlsx <- function(modelo, path) {
  wb <- openxlsx::createWorkbook()
  negrita <- openxlsx::createStyle(textDecoration = "bold")
  ajuste <- openxlsx::createStyle(wrapText = TRUE, valign = "top")
  escribir <- function(hoja, df, anchos) {
    openxlsx::addWorksheet(wb, hoja)
    openxlsx::writeData(wb, hoja, sprintf("Libro de códigos: %s", .lc_encabezado(modelo)), startRow = 1)
    openxlsx::addStyle(wb, hoja, negrita, rows = 1, cols = 1)
    openxlsx::writeData(wb, hoja, df, startRow = 3, headerStyle = negrita)
    openxlsx::freezePane(wb, hoja, firstActiveRow = 4)
    if (ncol(df)) {
      openxlsx::setColWidths(wb, hoja, cols = seq_len(ncol(df)), widths = anchos[seq_len(ncol(df))])
      if (nrow(df)) {
        openxlsx::addStyle(wb, hoja, ajuste, rows = 3 + seq_len(nrow(df)), cols = seq_len(ncol(df)),
                           gridExpand = TRUE)
      }
    }
  }
  escribir("Variables", modelo$variables, c(22, 20, 48, 18, 14, 48, 11, 30, 30, 30, 30))
  escribir("Opciones", modelo$opciones, c(20, 12, 48))
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  # openxlsx declara dibujos que no escribe: sin esto openpyxl no abre el archivo.
  xlsx_quitar_relaciones_huerfanas(path)
  invisible(path)
}

#' Escribe el libro de códigos en Word: una tabla por sección.
#' @keywords internal
xlsform_libro_codigos_word <- function(modelo, path) {
  doc <- officer::read_docx()
  # Los estilos de título de la plantilla de officer traen numeración ("1.", "1.1"): los títulos van como párrafos
  # en negrita, sin número.
  titulo <- function(doc, texto, tam) {
    officer::body_add_fpar(doc, officer::fpar(officer::ftext(texto, officer::fp_text(bold = TRUE, font.size = tam)),
      fp_p = officer::fp_par(padding.top = 8, padding.bottom = 4)), style = "Normal")
  }
  doc <- titulo(doc, sprintf("Libro de códigos: %s", .lc_encabezado(modelo)), 14)
  vars <- modelo$variables
  if (!nrow(vars)) {
    doc <- officer::body_add_par(doc, "El formulario no tiene preguntas que reciban datos.", style = "Normal")
    print(doc, target = path)
    return(invisible(path))
  }
  reglas <- function(i) {
    partes <- c(
      if (nzchar(vars$Obligatoria[i])) sprintf("Obligatoria: %s", vars$Obligatoria[i]) else NULL,
      if (nzchar(vars$`Cuándo aparece`[i])) sprintf("Aparece si: %s", vars$`Cuándo aparece`[i]) else NULL,
      if (nzchar(vars$`Restricción`[i])) sprintf("Restricción: %s", vars$`Restricción`[i]) else NULL,
      if (nzchar(vars$`Cálculo`[i])) sprintf("Cálculo: %s", vars$`Cálculo`[i]) else NULL
    )
    paste(partes, collapse = "\n")
  }
  secciones <- unique(vars$`Sección`)
  for (sec in secciones) {
    idx <- which(vars$`Sección` == sec)
    if (nzchar(sec)) doc <- titulo(doc, sec, 11)
    tabla <- data.frame(
      Variable = vars$Variable[idx],
      Pregunta = vars$Pregunta[idx],
      Tipo = vars$Tipo[idx],
      Opciones = gsub("; ", "\n", vars$Opciones[idx], fixed = TRUE),
      Reglas = vapply(idx, reglas, character(1)),
      check.names = FALSE, stringsAsFactors = FALSE
    )
    ft <- flextable::flextable(tabla)
    ft <- flextable::fontsize(ft, size = 8, part = "all")
    ft <- flextable::bold(ft, part = "header")
    ft <- flextable::valign(ft, valign = "top", part = "body")
    ft <- flextable::width(ft, j = seq_len(5), width = c(1.1, 2.1, 0.9, 1.6, 1.6))
    doc <- flextable::body_add_flextable(doc, ft)
    doc <- officer::body_add_par(doc, "", style = "Normal")
  }
  print(doc, target = path)
  invisible(path)
}

# Arma el archivo y lo registra como entregable de Formularios.
.xlsform_libro_codigos_generar <- function(sid, parsed) {
  workbook <- parsed$workbook %||% list()
  formato <- tolower(as.character(parsed$formato %||% "xlsx")[1])
  if (!formato %in% c("xlsx", "docx")) {
    stop_api(400, "E_LIBRO_CODIGOS_FORMATO", "El libro de códigos sale en Excel (xlsx) o Word (docx).")
  }
  survey <- .xlsform_editor_payload_to_df(workbook$survey, "survey")
  choices <- .xlsform_editor_payload_to_df(workbook$choices, "choices")
  settings <- .xlsform_editor_payload_to_df(workbook$settings, "settings")
  modelo <- xlsform_libro_codigos_modelo(survey, choices, settings)
  if (!nrow(modelo$variables)) {
    stop_api(400, "E_LIBRO_CODIGOS_VACIO", "El formulario no tiene preguntas que reciban datos.")
  }
  # En las descargas de la sesión: el registro apunta a este archivo, y borrarlo dejaba el aviso "falta 1 archivo".
  destino <- file.path(.session_downloads_dir(sid), paste0(uuid::UUIDgenerate(), ".", formato))
  if (identical(formato, "xlsx")) xlsform_libro_codigos_xlsx(modelo, destino) else xlsform_libro_codigos_word(modelo, destino)
  kind <- if (identical(formato, "xlsx")) "formulario_libro_codigos" else "formulario_libro_codigos_word"
  meta <- .register_output_file(sid, kind, destino, detalle = if (nzchar(modelo$titulo)) modelo$titulo else NULL)
  entregable_respuesta(list(
    ok = TRUE,
    file_id = meta$file_id,
    filename = meta$original_name,
    original_name = meta$original_name,
    size = meta$size,
    n_variables = nrow(modelo$variables)
  ), meta)
}

mount_xlsform_libro_codigos <- function(pr) {
  pr |>
    plumber::pr_post("/api/xlsform-editor/libro-codigos", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      if (is.null(sid) || is.null(session_get(sid, required = FALSE))) {
        sid <- session_create()
        res$setHeader("X-Pulso-Session", sid)
      }
      .xlsform_libro_codigos_generar(sid, .xlsform_editor_parse_body(req))
    }))
}
