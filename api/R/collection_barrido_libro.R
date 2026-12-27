# collection_barrido_libro.R — lo que comparten los tres productores del libro de barrido (ADR 0155 §4):
# la plantilla vacía (collection_barrido_plantilla.R), la base llena con la selección de Cálculo
# (collection_barrido_base.R) y el Sheets del estudio (collection_barrido_sheets.R).
#
# Un solo lugar para:
#   - las columnas de la hoja Barrido, con su grupo, si van protegidas, si se pueden quitar y el orden que
#     guardó el analista (se guarda el orden, no la lista: lo nuevo entra junto a su grupo);
#   - las opciones de la hoja (orden de las filas, protección, desplegables, filtro);
#   - la hoja Información (fecha de campo, encuesta, más información, speech de WhatsApp y la tabla de
#     estados con su definición) y la hoja Incidencias;
#   - los vocabularios de "Listas", las validaciones de lista y el resaltado de "Contactar después".
# El libro xlsx completo se arma aquí (.mbl_libro_xlsx); el Sheets toma de aquí sus valores y sus reglas.

.MBL_HOJA_INFORMACION <- "Información"
.MBL_HOJA_INCIDENCIAS <- "Incidencias"
.MBL_HOJA_LISTAS <- "Listas"
.MBL_HOJA_CONTROL <- "Control"
.MBL_INCIDENCIAS <- c("Código", "Detalle", "Encargado", "Fecha")
.MBL_INCIDENCIAS_FILAS <- 500L
.MBL_TELEFONO_ENCUESTA <- "Teléfono de la encuesta"
.MBL_CONTACTAR_DESPUES <- "contactar_despues"
# Los campos de arriba de Información: clave de la config, rótulo en la hoja y largo máximo.
.MBL_INFO_CAMPOS <- list(
  list(clave = "fecha_campo", rotulo = "Fecha de campo", max = 60L),
  list(clave = "enlace_encuesta", rotulo = "Encuesta", max = 500L),
  list(clave = "mas_informacion", rotulo = "Más información", max = 300L),
  list(clave = "speech_whatsapp", rotulo = "Speech de WhatsApp", max = 1000L)
)
.MBL_OPCIONES_DEFECTO <- list(ordenar_por = "codigo", proteger = TRUE, desplegable_status = TRUE,
                              desplegable_responsable = TRUE, filtro = TRUE)
.MBL_OPCIONES_BOOL <- c("proteger", "desplegable_status", "desplegable_responsable", "filtro")
.MBL_OPCIONES_ROTULO <- c(proteger = "Proteger la hoja", desplegable_status = "Lista de estados",
                          desplegable_responsable = "Desplegable de Responsable", filtro = "Filtro")
# Amarillo suave, el mismo de la vista previa (--pulso-warn-border en tokens.css). Más claro se confunde con el
# crema de las celdas del operador (#FFF6D6) y la fila no se distingue justo donde se escribe.
.MBL_COLOR_CONTACTAR <- "#F0D799"
.MBL_COLOR_FALTA_STATUS <- "#F8D7DA"

# ---- Información ----------------------------------------------------------------------------------------

# Un texto de Información: recortado y con saltos de línea de un solo tipo.
.mbl_texto_info <- function(x) gsub("\r\n?", "\n", .mtf_txt(x))

# Los cuatro campos, normalizados al leer (nada se valida aquí: lo guardado ya pasó por el PUT).
.mbl_informacion_leer <- function(x) {
  x <- if (is.list(x)) x else list()
  stats::setNames(lapply(.MBL_INFO_CAMPOS, function(c) .mbl_texto_info(x[[c$clave]])),
                  vapply(.MBL_INFO_CAMPOS, `[[`, "", "clave"))
}

.mbl_informacion_problemas <- function(info) {
  out <- character(0)
  for (c in .MBL_INFO_CAMPOS) {
    if (nchar(info[[c$clave]] %||% "") > c$max) out <- c(out, sprintf("\"%s\" tiene hasta %d caracteres", c$rotulo, c$max))
  }
  out
}

# El bloque de campos (rótulo y valor) y la tabla de estados con su definición. Vacío es "", sin relleno. Esta tabla
# solo se escribe: Monitoreo lee la columna "Status" de la hoja Barrido, que conserva su nombre.
.mbl_informacion <- function(p) {
  info <- p$informacion %||% .mbl_informacion_leer(NULL)
  campos <- data.frame(rotulo = vapply(.MBL_INFO_CAMPOS, `[[`, "", "rotulo"),
                       valor = vapply(.MBL_INFO_CAMPOS, function(c) info[[c$clave]] %||% "", ""),
                       clave = vapply(.MBL_INFO_CAMPOS, `[[`, "", "clave"), stringsAsFactors = FALSE)
  status <- data.frame(Estado = vapply(p$status, `[[`, "", "status"),
                       `Definición` = vapply(p$status, function(s) .mtf_txt(s$definicion), ""),
                       check.names = FALSE, stringsAsFactors = FALSE)
  list(campos = campos, status = status, fila_tabla = nrow(campos) + 2L)
}

.mbl_es_enlace <- function(x) grepl("^https?://", x, ignore.case = TRUE)

# La hoja Información como matriz de valores (la escribe el Sheets; el xlsx usa el mismo orden).
.mbl_informacion_valores <- function(info) {
  arriba <- cbind(info$campos$rotulo, info$campos$valor)
  tabla <- rbind(names(info$status), as.matrix(info$status))
  out <- rbind(arriba, c("", ""), tabla)
  dimnames(out) <- NULL
  out
}

# ---- Opciones de la hoja --------------------------------------------------------------------------------

# Lo guardado, normalizado al leer: un estrato que ya no existe vuelve a "codigo".
.mbl_opciones_leer <- function(x, estratos) {
  x <- if (is.list(x)) x else list()
  out <- .MBL_OPCIONES_DEFECTO
  for (k in .MBL_OPCIONES_BOOL) if (is.logical(x[[k]]) && length(x[[k]]) == 1L && !is.na(x[[k]])) out[[k]] <- x[[k]]
  orden <- .mtf_txt(x$ordenar_por)
  out$ordenar_por <- if (orden %in% c("codigo", "responsable", unlist(estratos))) orden else "codigo"
  out
}

# Lo pedido en el PUT sobre lo actual: sólo cambian las claves presentes; lo que no tiene forma es problema.
.mbl_opciones_pedidas <- function(pedido, actuales, estratos) {
  if (is.null(pedido)) return(list(opciones = actuales, problemas = character(0)))
  if (!is.list(pedido)) return(list(opciones = actuales, problemas = "Las opciones de la hoja no tienen forma"))
  out <- actuales; problemas <- character(0)
  ajenas <- setdiff(names(pedido), names(.MBL_OPCIONES_DEFECTO))
  if (length(ajenas)) problemas <- c(problemas, sprintf("\"%s\" no es una opción de la hoja", ajenas[[1]]))
  for (k in intersect(.MBL_OPCIONES_BOOL, names(pedido))) {
    v <- pedido[[k]]
    if (!is.logical(v) || length(v) != 1L || is.na(v)) problemas <- c(problemas, sprintf("\"%s\" va encendido o apagado", .MBL_OPCIONES_ROTULO[[k]]))
    else out[[k]] <- v
  }
  if ("ordenar_por" %in% names(pedido)) {
    orden <- .mtf_txt(pedido$ordenar_por)
    if (!orden %in% c("codigo", "responsable", unlist(estratos))) {
      problemas <- c(problemas, sprintf("Las filas se ordenan por código, por responsable o por un estrato; \"%s\" no es ninguno", orden))
    } else out$ordenar_por <- orden
  }
  list(opciones = out, problemas = problemas)
}

# ---- Columnas de la hoja Barrido ------------------------------------------------------------------------

# Las columnas en el orden de siempre, con su grupo. `x` es la config o los parámetros de la plantilla: basta
# con llave, reemplazo, telefonos, estratos, observacion y telefono_encuesta.
# Editable (sin proteger): lo que llena el operador y las tres del reemplazo, que se llenan en campo cuando la
# muestra de un estrato se agota ("¿Se reemplaza con el respaldo?" la lee Monitoreo, monitoreo_telefonico_origen.R).
# Origen y Tanda, también del grupo reemplazo, siguen protegidas: las pone Material.
.mbl_columnas_defecto <- function(x) {
  fila <- function(nombre, grupo, excluible = FALSE) {
    list(nombre = nombre, grupo = grupo, excluible = excluible,
         protegida = !(identical(grupo, "operador") || nombre %in% .MBP_REEMPLAZO))
  }
  reemplazo <- isTRUE(x$reemplazo)
  telefonos <- paste("Teléfono", seq_len(x$telefonos))
  c(list(fila(.MBP_COD_PULSO, "base"), fila(x$llave, "base")),
    if (reemplazo) list(fila("Origen", "reemplazo"), fila("Tanda", "reemplazo")),
    list(fila("Nombre", "base")),
    lapply(telefonos, fila, grupo = "base", excluible = TRUE),
    lapply(unlist(x$estratos), fila, grupo = "base", excluible = TRUE),
    list(fila("Responsable", "asignacion"), fila("Status", "operador")),
    if (isTRUE(x$telefono_encuesta)) list(fila(.MBL_TELEFONO_ENCUESTA, "operador")),
    list(fila("Intentos", "operador"), fila("Fecha", "operador")),
    lapply(.MBP_RELLAMADA, fila, grupo = "operador", excluible = TRUE),
    list(fila(x$observacion %||% .MBP_OBSERVACION, "operador")),
    if (reemplazo) lapply(.MBP_REEMPLAZO, fila, grupo = "reemplazo"))
}

# El orden guardado sobre el de siempre: lo guardado que ya no existe se quita y lo nuevo entra justo
# después de la columna que lo precede en el orden de siempre (junto a su grupo). "Cod pulso" va primero.
.mbl_fusionar_orden <- function(defecto, guardado) {
  guardado <- unique(intersect(.mbp_textos(guardado), defecto))
  if (!length(guardado)) return(defecto)
  out <- guardado
  for (i in seq_along(defecto)) {
    nm <- defecto[[i]]
    if (nm %in% out) next
    previos <- defecto[seq_len(i - 1L)]
    ancla <- previos[previos %in% out]
    out <- append(out, nm, after = if (length(ancla)) match(ancla[[length(ancla)]], out) else 0L)
  }
  c(.MBP_COD_PULSO, setdiff(out, .MBP_COD_PULSO))
}

# La lista efectiva y completa, en orden, como la devuelve el GET: protegida salvo lo que se llena en campo;
# fija (no se puede quitar) todo lo que no es un teléfono ni un estrato, que es lo que leen Monitoreo y la
# supervisión y la mecánica del reemplazo.
.mbl_columnas_efectivas <- function(x) {
  defecto <- .mbl_columnas_defecto(x)
  nombres <- vapply(defecto, `[[`, "", "nombre")
  orden <- .mbl_fusionar_orden(nombres, x$columnas_orden)
  excluidas <- .mbp_textos(x$columnas_excluidas)
  lapply(defecto[match(orden, nombres)], function(c) list(
    nombre = c$nombre, grupo = c$grupo, protegida = c$protegida,
    incluida = !(c$excluible && c$nombre %in% excluidas), fija = !c$excluible))
}

# El `columnas` del PUT ({nombre, incluida} en el orden nuevo) contra la lista efectiva.
.mbl_columnas_pedidas <- function(pedido, efectivas) {
  esperadas <- vapply(efectivas, `[[`, "", "nombre")
  fijas <- esperadas[vapply(efectivas, `[[`, TRUE, "fija")]
  if (!is.list(pedido) || !length(pedido) || !all(vapply(pedido, is.list, TRUE))) {
    return(list(problemas = "Cada columna va con su nombre y si está incluida"))
  }
  nombres <- vapply(pedido, function(c) .mtf_txt(c$nombre), "")
  incluida <- lapply(pedido, function(c) if (is.null(c$incluida)) TRUE else c$incluida)
  problemas <- character(0)
  if (!all(vapply(incluida, function(v) is.logical(v) && length(v) == 1L && !is.na(v), TRUE))) {
    problemas <- c(problemas, "Cada columna va incluida o fuera de la hoja")
  }
  incluida <- vapply(incluida, isTRUE, TRUE)
  rep_ <- unique(nombres[duplicated(nombres)])
  if (length(rep_)) problemas <- c(problemas, sprintf("La columna \"%s\" está repetida", rep_[[1]]))
  faltan <- setdiff(esperadas, nombres); sobran <- setdiff(nombres, esperadas)
  if (length(faltan)) problemas <- c(problemas, sprintf("Falta la columna \"%s\"", faltan[[1]]))
  if (length(sobran)) problemas <- c(problemas, sprintf("\"%s\" no es una columna del barrido", sobran[[1]]))
  if (!identical(nombres[1], .MBP_COD_PULSO)) problemas <- c(problemas, sprintf("\"%s\" va primero", .MBP_COD_PULSO))
  fuera <- intersect(nombres[!incluida], fijas)
  if (length(fuera)) problemas <- c(problemas, sprintf("\"%s\" no se puede quitar del barrido", fuera[[1]]))
  list(problemas = problemas, orden = nombres, excluidas = nombres[!incluida])
}

# ---- Vocabularios, validaciones y resaltado -------------------------------------------------------------

# Los vocabularios de "Listas", en el orden de sus columnas. Lo que no aplica no aparece.
.mbl_listas <- function(p, col) {
  tel <- intersect(paste("Teléfono", seq_len(p$telefonos)), col$todas)
  Filter(length, list(
    `Código` = vapply(p$status, `[[`, "", "codigo"),
    Status = vapply(p$status, `[[`, "", "status"),
    Clase = vapply(p$status, `[[`, "", "clase"),
    Origen = if (p$reemplazo) .MBP_ORIGEN else character(0),
    Responsable = p$responsables,
    `Teléfono de la encuesta` = if (.MBL_TELEFONO_ENCUESTA %in% col$todas) tel else character(0)
  ))
}

# Qué columna de Barrido se valida contra qué lista. Las opciones apagan Status y Responsable.
.mbl_validaciones_lista <- function(p, col, listas) {
  pares <- c(Status = "Status", Responsable = "Responsable", Origen = "Origen")
  pares[[.MBL_TELEFONO_ENCUESTA]] <- .MBL_TELEFONO_ENCUESTA
  if (!isTRUE(p$opciones$desplegable_status)) pares <- pares[names(pares) != "Status"]
  if (!isTRUE(p$opciones$desplegable_responsable)) pares <- pares[names(pares) != "Responsable"]
  pares <- pares[names(pares) %in% col$todas & pares %in% names(listas)]
  lapply(names(pares), function(nm) list(columna = nm, lista = pares[[nm]], posicion = match(pares[[nm]], names(listas)),
                                          largo = length(listas[[pares[[nm]]]])))
}

# La etiqueta de "Contactar después" en el catálogo de la campaña (por código); NULL si el catálogo no lo trae.
.mbl_etiqueta_contactar <- function(p) {
  hit <- Find(function(s) identical(s$codigo, .MBL_CONTACTAR_DESPUES), p$status)
  if (is.null(hit)) NULL else hit$status
}

# La fórmula del resaltado de la fila, relativa a la fila 2 (sin "=" inicial). `columnas` son los
# encabezados de la hoja tal como se escriben (en el Sheets, sin las sensibles).
.mbl_formula_contactar <- function(p, columnas) {
  etiqueta <- .mbl_etiqueta_contactar(p)
  if (is.null(etiqueta)) return(NULL)
  sprintf('$%s2="%s"', openxlsx::int2col(match("Status", columnas)), gsub("\"", "\"\"", etiqueta))
}

# El orden de las filas de la base: por código (Cod pulso), por responsable o por un estrato, y después código.
# `clave` es el vector por el que se ordena (responsable o el estrato de cada fila). Vacío va al final.
.mbl_orden_filas <- function(cod, clave = NULL) {
  if (is.null(clave)) return(order(cod, method = "radix"))
  order(is.na(clave) | !nzchar(clave), clave, cod, method = "radix")
}

# ---- Libro xlsx -----------------------------------------------------------------------------------------

# Arma el libro completo y devuelve su path: Barrido, Información, Incidencias, Listas y Control, en ese
# orden; Listas y Control ocultas. `df` trae las columnas de `col$todas` (vacías donde no hay dato) y
# `control` es la tabla clave/valor del sello.
.mbl_libro_xlsx <- function(p, col, df, control) {
  wb <- openxlsx::createWorkbook()
  listas <- .mbl_listas(p, col)
  .mbl_xlsx_barrido(wb, p, col, df, listas)
  .mbl_xlsx_informacion(wb, .mbl_informacion(p))
  .mbl_xlsx_incidencias(wb)
  .mbl_xlsx_listas(wb, listas)
  openxlsx::addWorksheet(wb, .MBL_HOJA_CONTROL, visible = FALSE)
  openxlsx::writeData(wb, .MBL_HOJA_CONTROL, control, colNames = FALSE)
  openxlsx::activeSheet(wb) <- 1L
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

.mbl_estilo_cabecera <- function(fondo) {
  openxlsx::createStyle(textDecoration = "bold", fgFill = fondo, fontColour = "#FFFFFF", border = "Bottom",
                        wrapText = TRUE, valign = "center", locked = TRUE)
}

.mbl_xlsx_barrido <- function(wb, p, col, df, listas) {
  h <- .MBP_HOJA
  n <- length(col$todas); filas <- max(1L, nrow(df)); cuerpo <- 2:(filas + 1L)
  idx <- function(nombre) match(nombre, col$todas)
  openxlsx::addWorksheet(wb, h, gridLines = TRUE)
  openxlsx::writeData(wb, h, df, keepNA = FALSE, headerStyle = .mbl_estilo_cabecera("#1F3A5F"))
  # Lo que se llena en campo (operador y reemplazo), en ámbar; las sensibles con el encabezado en rojo.
  openxlsx::addStyle(wb, h, .mbl_estilo_cabecera("#B7791F"), rows = 1, cols = idx(col$campo))
  if (length(p$sensibles)) openxlsx::addStyle(wb, h, .mbl_estilo_cabecera("#8E2424"), rows = 1, cols = idx(intersect(p$sensibles, col$todas)))
  # Sólo lo que se llena en campo queda editable; con la hoja sin proteger, el bloqueo no actúa.
  openxlsx::addStyle(wb, h, openxlsx::createStyle(locked = FALSE, fgFill = "#FFF6D6"), rows = cuerpo, cols = idx(col$campo),
                     gridExpand = TRUE, stack = TRUE)
  texto <- intersect(c(p$llave, paste("Teléfono", seq_len(p$telefonos)), "Reemplaza a", "Reemplazado por"), col$todas)
  if (length(texto)) openxlsx::addStyle(wb, h, openxlsx::createStyle(numFmt = "@"), rows = cuerpo, cols = idx(texto), gridExpand = TRUE, stack = TRUE)
  formato <- function(nombre, fmt) {
    if (nombre %in% col$todas) {
      openxlsx::addStyle(wb, h, openxlsx::createStyle(numFmt = fmt, locked = FALSE), rows = cuerpo, cols = idx(nombre), stack = TRUE)
    }
  }
  formato("Fecha", "dd/mm/yyyy")
  formato(.MBP_RELLAMADA[[1]], "dd/mm/yyyy")
  formato(.MBP_RELLAMADA[[2]], "hh:mm")
  # El correlativo centrado: alineado a la derecha se pega a la llave, que va a la izquierda.
  openxlsx::addStyle(wb, h, openxlsx::createStyle(halign = "center"), rows = cuerpo, cols = idx(.MBP_COD_PULSO), stack = TRUE)
  anchos <- vapply(col$todas, function(c) {
    v <- df[[c]]; v <- v[!is.na(v)]
    max(nchar(c) + 4L, if (length(v)) min(40L, max(nchar(as.character(v))) + 2L) else 0L)
  }, numeric(1))
  openxlsx::setColWidths(wb, h, cols = seq_len(n), widths = pmax(12, anchos))
  openxlsx::setRowHeights(wb, h, rows = 1, heights = 30)
  openxlsx::freezePane(wb, h, firstRow = TRUE, firstCol = TRUE)
  openxlsx::pageSetup(wb, h, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = 1)

  # Validaciones: las de lista contra "Listas" y las de forma (entero, fecha, Sí/No).
  valida <- function(nombre, ...) if (nombre %in% col$todas) openxlsx::dataValidation(wb, h, cols = idx(nombre), rows = cuerpo, ...)
  for (v in .mbl_validaciones_lista(p, col, listas)) {
    l <- openxlsx::int2col(v$posicion)
    valida(v$columna, type = "list", value = sprintf("'%s'!$%s$2:$%s$%d", .MBL_HOJA_LISTAS, l, l, v$largo + 1L))
  }
  valida("Intentos", type = "whole", operator = "greaterThanOrEqual", value = 0)
  valida("Tanda", type = "whole", operator = "greaterThanOrEqual", value = 1)
  valida("Fecha", type = "date", operator = "greaterThanOrEqual", value = as.Date("2020-01-01"))
  valida(.MBP_RELLAMADA[[1]], type = "date", operator = "greaterThanOrEqual", value = as.Date("2020-01-01"))
  valida(.MBP_REEMPLAZO[[3]], type = "list", value = '"Sí,No"')

  # La fila de "Contactar después" resaltada entera; el Status que falta con Intentos o Fecha, en rojo suave.
  regla <- .mbl_formula_contactar(p, col$todas)
  if (!is.null(regla)) {
    openxlsx::conditionalFormatting(wb, h, cols = seq_len(n), rows = cuerpo, type = "expression", rule = regla,
                                    style = openxlsx::createStyle(bgFill = .MBL_COLOR_CONTACTAR))
  }
  letra <- function(nombre) openxlsx::int2col(idx(nombre))
  openxlsx::conditionalFormatting(wb, h, cols = idx("Status"), rows = cuerpo, type = "expression",
                                  rule = sprintf('AND($%s2="",OR($%s2<>"",$%s2<>""))', letra("Status"), letra("Intentos"), letra("Fecha")),
                                  style = openxlsx::createStyle(bgFill = .MBL_COLOR_FALTA_STATUS))
  if (isTRUE(p$opciones$filtro)) openxlsx::addFilter(wb, h, rows = 1, cols = seq_len(n))
  if (isTRUE(p$opciones$proteger)) {
    openxlsx::protectWorksheet(wb, h, protect = TRUE, lockFormattingCells = FALSE, lockFormattingRows = FALSE,
                               lockAutoFilter = FALSE, lockSorting = TRUE, lockInsertingRows = FALSE)
  }
  invisible(NULL)
}

.mbl_xlsx_informacion <- function(wb, info) {
  h <- .MBL_HOJA_INFORMACION
  openxlsx::addWorksheet(wb, h, gridLines = FALSE)
  negrita <- openxlsx::createStyle(textDecoration = "bold", valign = "top")
  ajuste <- openxlsx::createStyle(wrapText = TRUE, valign = "top")
  campos <- info$campos
  openxlsx::writeData(wb, h, campos$rotulo, startCol = 1, startRow = 1)
  for (i in seq_len(nrow(campos))) {
    v <- campos$valor[[i]]
    if (!nzchar(v)) next
    if (identical(campos$clave[[i]], "enlace_encuesta") && .mbl_es_enlace(v)) {
      x <- v; class(x) <- "hyperlink"
      openxlsx::writeData(wb, h, x, startCol = 2, startRow = i)
    } else {
      openxlsx::writeData(wb, h, v, startCol = 2, startRow = i)
    }
  }
  openxlsx::addStyle(wb, h, negrita, rows = seq_len(nrow(campos)), cols = 1)
  openxlsx::addStyle(wb, h, ajuste, rows = seq_len(nrow(campos)), cols = 2, stack = TRUE)
  speech <- match("speech_whatsapp", campos$clave)
  lineas <- length(strsplit(campos$valor[[speech]], "\n", fixed = TRUE)[[1]])
  if (lineas > 1L) openxlsx::setRowHeights(wb, h, rows = speech, heights = min(409, 15 * lineas))
  # Debajo, cada estado con su definición. Sin definición la celda queda vacía, no con un texto de relleno.
  tabla <- info$status
  tabla$`Definición`[!nzchar(tabla$`Definición`)] <- NA_character_
  openxlsx::writeData(wb, h, tabla, startRow = info$fila_tabla, keepNA = FALSE,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "Bottom"))
  if (nrow(tabla)) openxlsx::addStyle(wb, h, ajuste, rows = info$fila_tabla + seq_len(nrow(tabla)), cols = 1:2, gridExpand = TRUE)
  openxlsx::setColWidths(wb, h, cols = 1:2, widths = c(32, 80))
  openxlsx::protectWorksheet(wb, h, protect = TRUE)
  invisible(NULL)
}

.mbl_xlsx_incidencias <- function(wb) {
  h <- .MBL_HOJA_INCIDENCIAS
  filas <- 2:(.MBL_INCIDENCIAS_FILAS + 1L)
  openxlsx::addWorksheet(wb, h, gridLines = TRUE)
  vacia <- as.data.frame(stats::setNames(rep(list(character(0)), length(.MBL_INCIDENCIAS)), .MBL_INCIDENCIAS), check.names = FALSE)
  openxlsx::writeData(wb, h, vacia, headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "Bottom"))
  fecha <- match("Fecha", .MBL_INCIDENCIAS)
  openxlsx::addStyle(wb, h, openxlsx::createStyle(numFmt = "dd/mm/yyyy"), rows = filas, cols = fecha)
  openxlsx::dataValidation(wb, h, cols = fecha, rows = filas, type = "date", operator = "greaterThanOrEqual", value = as.Date("2020-01-01"))
  openxlsx::setColWidths(wb, h, cols = seq_along(.MBL_INCIDENCIAS), widths = c(18, 60, 24, 12))
  openxlsx::freezePane(wb, h, firstRow = TRUE)
  invisible(NULL)
}

.mbl_xlsx_listas <- function(wb, listas) {
  h <- .MBL_HOJA_LISTAS
  openxlsx::addWorksheet(wb, h, gridLines = FALSE, visible = FALSE)
  cab <- openxlsx::createStyle(textDecoration = "bold", border = "Bottom")
  for (j in seq_along(listas)) {
    openxlsx::writeData(wb, h, stats::setNames(data.frame(listas[[j]], stringsAsFactors = FALSE), names(listas)[[j]]),
                        startCol = j, headerStyle = cab)
  }
  openxlsx::setColWidths(wb, h, cols = seq_along(listas), widths = pmax(12, nchar(names(listas)) + 4))
  openxlsx::protectWorksheet(wb, h, protect = TRUE)
  invisible(NULL)
}
