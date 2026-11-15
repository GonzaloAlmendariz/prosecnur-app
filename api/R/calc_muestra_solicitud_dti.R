# Exportador de la solicitud de la base (asesoría muestral 2026-07-15).
#
# Quien administra los datos de la universidad recibe un workbook con los
# criterios de entrega y la ESTRUCTURA esperada de la base: una hoja por bloque
# (estudiantes, cursos-horario, docentes) con la columna, qué debe traer y si es
# obligatoria. El nombre interno conserva "dti" (kind, ruta y códigos de error)
# para no mover el contrato; nada visible lo nombra. La FUENTE DE VERDAD de la
# lista de variables vive en el frontend (definicion/solicitudDti.ts): aquí NO
# se duplica la lista, solo se valida la forma del payload y se renderiza.
#
# Los datos del docente no tienen fuente propia en el motor (solo base_madre y
# catalogo_curso_horario): viajan en la hoja de cursos-horario. Por eso la hoja
# "Docentes" de la solicitud dice en su línea de grano dónde van esas columnas.
#
# Formato (checklist datos-aulas 2026-11-15, ítem 4b): tema monocromo de
# api/R/xlsx_theme.R, encabezado fijo, ajuste de texto y anchos de columna y
# altos de fila MEDIDOS con la fuente (`.ancho_texto_in()`), sin colores de
# marca ni bandas.
#
# Errores API: E_CALC_MUESTRA_DTI_INPUT (400, payload sin variables válidas) y
# E_CALC_MUESTRA_DTI_EXPORT (500, fallo de render del workbook).

# Hojas de estructura, en el orden en que se lee la base, con su grano.
.cm_dti_hojas <- c("Estudiantes", "Cursos-horario", "Docentes")
.cm_dti_hoja_criterios <- "Criterios de entrega"
.cm_dti_grano <- c(
  "Estudiantes" = "Una fila por estudiante en cada curso-horario en que está matriculado.",
  "Cursos-horario" = "Una fila por curso-horario.",
  "Docentes" = "Estas columnas van en la hoja de cursos-horario, en la fila de cada curso-horario."
)

# Cuerpo de letra de la tabla y del título (Arial, la fuente de la casa).
.CM_DTI_PT <- 10
.CM_DTI_PT_TITULO <- 13

# Criterios FIJOS de la entrega: lecciones del caso real (tipo de curso llegó
# agrupado, condición y nivel ausentes, estudiantes sin código deduplicable).
# Van SIEMPRE, antes de las notas del payload.
.cm_dti_bullets_fijos <- function() {
  c(
    "El tipo de curso se entrega desagregado por curso-horario (por ejemplo, teórico, teórico-práctico, teórico-laboratorio, laboratorio, taller y seminario), sin agrupar categorías.",
    "La condición del curso (obligatorio, electivo o de especialidad) se informa por cada curso-horario.",
    "El nivel curricular y el nivel por créditos van en columnas separadas.",
    "Cada fila de matrícula lleva el código del estudiante, que permite controlar duplicados."
  )
}

# Hoja de destino por el campo `hoja` del payload, clasificado por text_key
# (tolerante a "Docentes", "docente", "Hoja de matrícula"...). Lo no
# reconocido cae a cursos-horario.
.cm_dti_bucket_hoja <- function(hoja) {
  key <- .cm_aulas_text_key(hoja)
  if (grepl("docente", key, fixed = TRUE)) return("Docentes")
  if (grepl("estudiante", key, fixed = TRUE) || grepl("alumno", key, fixed = TRUE) ||
      grepl("matricula", key, fixed = TRUE)) {
    return("Estudiantes")
  }
  "Cursos-horario"
}

# Normaliza la lista de variables del payload a registros
# {campo, descripcion, requerida, hoja} descartando entradas ilegibles (sin
# label ni rol) y los campos repetidos dentro de una misma hoja. Devuelve
# list() si nada sobrevive: el caller decide el error.
.cm_dti_normalize_variables <- function(variables) {
  if (is.null(variables) || !is.list(variables) || !length(variables)) return(list())
  out <- list()
  vistos <- character(0)
  for (v in variables) {
    if (!is.list(v)) next
    campo <- .cm_aulas_scalar(v$label, "")
    if (!nzchar(campo)) campo <- .cm_aulas_scalar(v$rol, "")
    if (!nzchar(campo)) next
    hoja <- .cm_dti_bucket_hoja(.cm_aulas_scalar(v$hoja, ""))
    clave <- paste(hoja, .cm_aulas_text_key(campo))
    if (clave %in% vistos) next
    vistos <- c(vistos, clave)
    out[[length(out) + 1L]] <- list(
      campo = campo,
      descripcion = .cm_aulas_scalar(v$descripcion, ""),
      requerida = .cm_aulas_bool(v$requerida, FALSE),
      hoja = hoja
    )
  }
  out
}

# Tabla Columna | Contenido | Obligatoria de una hoja (df posiblemente vacío).
.cm_dti_tabla_hoja <- function(vars, hoja) {
  en_hoja <- Filter(function(v) identical(v$hoja, hoja), vars)
  data.frame(
    `Columna` = vapply(en_hoja, function(v) v$campo, character(1)),
    `Contenido` = vapply(en_hoja, function(v) v$descripcion, character(1)),
    `Obligatoria` = vapply(en_hoja, function(v) if (isTRUE(v$requerida)) "Sí" else "No", character(1)),
    stringsAsFactors = FALSE,
    check.names = FALSE
  )
}

# ---------------------------------------------------------------------------
# Medida con la fuente
# ---------------------------------------------------------------------------

# Ancho de texto en pulgadas con la fuente real; sin medidor, el estimado
# histórico de 0.55 em por carácter. `bold` engorda un 8 %, que es lo que pesa
# Arial Bold sobre la regular en estos rótulos.
.cm_dti_ancho_in <- function(texto, pt = .CM_DTI_PT, bold = FALSE) {
  t <- as.character(texto)
  if (!length(t)) return(numeric(0))
  w <- .ancho_texto_in(t, pt, family = pulso_xlsx_font())
  sin <- !is.finite(w)
  w[sin] <- nchar(t[sin]) * pt * 0.55 / 72
  if (isTRUE(bold)) w <- w * 1.08
  w
}

# Unidades de ancho de columna de Excel (dígito de Calibri 11, 7 px a 96 ppp,
# la fuente base del workbook de openxlsx) para un ancho de texto en pulgadas,
# con el margen interno de la celda.
.cm_dti_unidades_col <- function(ancho_in) {
  px <- ancho_in * 96 + 14
  ceiling((px - 5) / 7 * 10) / 10
}

.cm_dti_in_de_unidades <- function(unidades) ((unidades * 7 + 5) - 14) / 96

# Líneas que ocupa un texto en una columna de `unidades`, envolviendo por
# palabras como lo hace la hoja de cálculo.
.cm_dti_lineas <- function(texto, unidades, pt = .CM_DTI_PT, bold = FALSE) {
  t <- trimws(as.character(texto %||% ""))
  if (is.na(t) || !nzchar(t)) return(1L)
  disponible <- .cm_dti_in_de_unidades(unidades)
  palabras <- strsplit(t, "\\s+")[[1]]
  lineas <- 1L
  actual <- ""
  for (p in palabras) {
    candidata <- if (nzchar(actual)) paste(actual, p) else p
    if (!nzchar(actual) || .cm_dti_ancho_in(candidata, pt, bold) <= disponible) {
      actual <- candidata
    } else {
      lineas <- lineas + 1L
      actual <- p
    }
  }
  lineas
}

# Alto de fila en puntos para n líneas de Arial al cuerpo dado.
.cm_dti_alto_fila <- function(lineas, pt = .CM_DTI_PT) lineas * pt * 1.3 + 3

# Anchos de las columnas: las cortas se ajustan a su texto más largo (con tope,
# por encima envuelven); la descriptiva tiene un ancho de lectura fijo.
.cm_dti_anchos <- function(tabla, fijo = c(NA, 62, NA), tope = c(34, NA, 14)) {
  vapply(seq_along(tabla), function(j) {
    if (!is.na(fijo[j])) return(fijo[j])
    pide <- max(.cm_dti_ancho_in(names(tabla)[j], bold = TRUE),
                .cm_dti_ancho_in(as.character(tabla[[j]])), 0)
    u <- .cm_dti_unidades_col(pide)
    if (is.finite(tope[j])) u <- min(u, tope[j])
    max(u, 8)
  }, numeric(1))
}

# Altos de fila de una tabla escrita en `filas` con `anchos` por columna.
.cm_dti_aplicar_altos <- function(wb, hoja, tabla, filas, anchos) {
  if (!nrow(tabla)) return(invisible(NULL))
  altos <- vapply(seq_len(nrow(tabla)), function(i) {
    max(vapply(seq_along(tabla), function(j) {
      .cm_dti_lineas(tabla[[j]][i], anchos[j])
    }, integer(1)))
  }, integer(1))
  openxlsx::setRowHeights(wb, hoja, rows = filas, heights = .cm_dti_alto_fila(altos))
  invisible(NULL)
}

# ---------------------------------------------------------------------------
# Escritura
# ---------------------------------------------------------------------------

# Título (fila 1), línea opcional (fila 2) y tabla con encabezado fijo en la
# fila 4. Devuelve la fila del encabezado.
.cm_dti_escribir_tabla <- function(wb, hoja, titulo, linea, tabla, estilos, anchos,
                                   vacio = "Esta hoja no tiene columnas solicitadas.") {
  pulso_xlsx_new_sheet(wb, hoja)
  openxlsx::writeData(wb, hoja, titulo, startCol = 1, startRow = 1)
  openxlsx::addStyle(wb, hoja, estilos$titulo, rows = 1, cols = 1)
  openxlsx::setRowHeights(wb, hoja, rows = 1, heights = .cm_dti_alto_fila(1L, .CM_DTI_PT_TITULO))
  if (nzchar(linea)) {
    openxlsx::writeData(wb, hoja, linea, startCol = 1, startRow = 2)
    openxlsx::addStyle(wb, hoja, estilos$linea, rows = 2, cols = 1)
  }
  nc <- ncol(tabla)
  header_row <- 4L
  openxlsx::writeData(wb, hoja, tabla, startCol = 1, startRow = header_row)
  openxlsx::addStyle(wb, hoja, estilos$header, rows = header_row, cols = seq_len(nc),
                     gridExpand = TRUE, stack = TRUE)
  openxlsx::setRowHeights(wb, hoja, rows = header_row, heights = .cm_dti_alto_fila(1L))
  if (nrow(tabla)) {
    filas <- (header_row + 1L):(header_row + nrow(tabla))
    openxlsx::addStyle(wb, hoja, estilos$cuerpo, rows = filas, cols = seq_len(nc),
                       gridExpand = TRUE, stack = TRUE)
    # Las columnas cortas (Sí/No, número) van centradas con su encabezado.
    cc <- intersect(estilos$centro_cols %||% integer(0), seq_len(nc))
    if (length(cc)) openxlsx::addStyle(wb, hoja, estilos$centro, rows = c(header_row, filas),
                                       cols = cc, gridExpand = TRUE, stack = TRUE)
    .cm_dti_aplicar_altos(wb, hoja, tabla, filas, anchos)
  } else {
    # Hoja sin campos pedidos: el vacío se dice, no queda una tabla muda.
    openxlsx::writeData(wb, hoja, vacio, startCol = 1, startRow = header_row + 1L)
    openxlsx::addStyle(wb, hoja, estilos$nota, rows = header_row + 1L, cols = 1)
  }
  pulso_xlsx_box(wb, hoja, header_row, header_row + max(nrow(tabla), 1L), 1L, nc)
  openxlsx::setColWidths(wb, hoja, cols = seq_len(nc), widths = anchos)
  openxlsx::freezePane(wb, hoja, firstActiveRow = header_row + 1L)
  # Página: vertical, ajustada al ancho y con el encabezado repetido al imprimir.
  openxlsx::pageSetup(wb, hoja, orientation = "portrait", fitToWidth = TRUE, fitToHeight = FALSE,
                      printTitleRows = header_row)
  invisible(header_row)
}

.cm_dti_escribir_hoja <- function(wb, hoja, tabla, estilos) {
  estilos$centro_cols <- 3L
  .cm_dti_escribir_tabla(wb, hoja, hoja, unname(.cm_dti_grano[hoja]), tabla, estilos,
                         .cm_dti_anchos(tabla))
}

# Hoja de criterios: una fila numerada por criterio (fijos primero, luego las
# notas del payload).
.cm_dti_escribir_bullets <- function(wb, bullets, estilos) {
  tabla <- data.frame(`N.°` = as.character(seq_along(bullets)), `Criterio` = bullets,
                      stringsAsFactors = FALSE, check.names = FALSE)
  estilos$centro_cols <- 1L
  .cm_dti_escribir_tabla(wb, .cm_dti_hoja_criterios, .cm_dti_hoja_criterios, "", tabla,
                         estilos, anchos = c(6, 90))
}

# Estilos derivados de la paleta compartida (sin literales de color por módulo).
.cm_dti_estilos <- function() {
  pal <- pulso_xlsx_palette()
  ft <- pulso_xlsx_font()
  list(
    titulo = openxlsx::createStyle(fontName = ft, fontSize = .CM_DTI_PT_TITULO,
                                   textDecoration = "bold", fontColour = pal$ink,
                                   valign = "center"),
    linea = openxlsx::createStyle(fontName = ft, fontSize = .CM_DTI_PT, fontColour = pal$ink,
                                  valign = "center"),
    header = openxlsx::createStyle(fontName = ft, fontSize = .CM_DTI_PT, textDecoration = "bold",
                                   fontColour = pal$ink, halign = "left", valign = "center",
                                   wrapText = TRUE, border = "bottom", borderStyle = "thin",
                                   borderColour = pal$rule_strong),
    cuerpo = openxlsx::createStyle(fontName = ft, fontSize = .CM_DTI_PT, fontColour = pal$ink,
                                   halign = "left", valign = "top", wrapText = TRUE,
                                   border = "bottom", borderStyle = "thin",
                                   borderColour = pal$rule),
    centro = openxlsx::createStyle(halign = "center"),
    nota = openxlsx::createStyle(fontName = ft, fontSize = 9, textDecoration = "italic",
                                 fontColour = pal$ink_soft)
  )
}

# Genera el workbook de la solicitud en `path`. Valida el payload con stop_api
# (rutas alcanzables por la API): sin variables válidas no hay solicitud.
calc_muestra_solicitud_dti_workbook <- function(payload, path) {
  if (!is.list(payload)) payload <- list()
  vars <- .cm_dti_normalize_variables(payload$variables)
  if (!length(vars)) {
    stop_api(400, "E_CALC_MUESTRA_DTI_INPUT",
             "La solicitud de la base necesita al menos una variable con nombre o rol.")
  }
  if (!requireNamespace("openxlsx", quietly = TRUE)) {
    stop_api(500, "E_CALC_MUESTRA_DTI_EXPORT",
             "El paquete R 'openxlsx' no está instalado para generar la solicitud de la base.")
  }
  fijos <- .cm_dti_bullets_fijos()
  notas <- .cm_aulas_chr_vec(payload$notas)
  notas <- notas[nzchar(trimws(notas))]
  bullets <- c(fijos, notas[!.cm_aulas_text_key(notas) %in% .cm_aulas_text_key(fijos)])
  tryCatch({
    estilos <- .cm_dti_estilos()
    wb <- openxlsx::createWorkbook()
    .cm_dti_escribir_bullets(wb, bullets, estilos)
    for (hoja in .cm_dti_hojas) {
      .cm_dti_escribir_hoja(wb, hoja, .cm_dti_tabla_hoja(vars, hoja), estilos)
    }
    openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  }, error = function(e) {
    # Un fallo de render (disco, openxlsx) no debe filtrarse como E_INTERNAL
    # sin contexto: se re-etiqueta con el código propio del exportador. Si ya
    # es un api_error (validación anidada), se propaga tal cual.
    if (inherits(e, "api_error")) stop(e)
    stop_api(500, "E_CALC_MUESTRA_DTI_EXPORT",
             sprintf("No se pudo generar la solicitud de la base: %s", conditionMessage(e)))
  })
  invisible(path)
}
