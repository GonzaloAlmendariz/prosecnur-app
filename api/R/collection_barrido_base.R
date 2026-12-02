# collection_barrido_base.R — la base de barrido LLENA con la selección de Cálculo de muestra.
#
# Material › telefónica entrega la plantilla vacía (collection_barrido_plantilla.R); aquí se arma
# el mismo libro con los casos que Cálculo seleccionó sobre la base de contactos (modo marco
# disponible, calc_muestra_general_marco.R): una fila por titular y por caso de respaldo, con las
# mismas columnas y el mismo encabezado que la plantilla para que Monitoreo la lea igual.
#
#   - La identidad de cada caso sale del archivo del marco declarado en Cálculo, cruzado por la
#     columna id de la selección (nunca por posición). La llave, los teléfonos y los estratos que
#     declara la campaña se buscan por nombre en el marco; si uno falta, 422 con la columna.
#   - Los titulares se reparten entre los responsables de la campaña, balanceados dentro de cada
#     estrato del sorteo (rueda continua sobre el orden del sorteo y con el orden de responsables
#     barajado por la semilla de la selección). El respaldo va sin responsable: se asigna cuando la
#     muestra de su estrato se agota.
#   - Sin reemplazo en la campaña, la plantilla no tiene Origen: sólo van los titulares y la
#     respuesta dice cuántos casos de respaldo quedaron fuera.
#   - El archivo es un entregable (ADR 0133); el .pulso no guarda nada nuevo.

COLLECTION_BARRIDO_BASE_VERSION <- "barrido_telefonico_base/v1"

# La corrida de Cálculo que alimenta la base: la única con listado, o la del componente telefónico.
.mbb_corrida <- function(s, componente_id = NULL) {
  g <- .cm_general_estado(s$calc_muestra_general)
  con_listado <- Filter(function(c) is.list(c) && is.data.frame(c$unidades) && nrow(c$unidades) > 0L, g$corridas)
  if (!length(con_listado)) {
    stop_api(409, "E_COLLECTION_BARRIDO_SIN_SELECCION",
             "Falta la selección de Cálculo de muestra: corre la selección antes de armar la base de barrido.")
  }
  pedido <- .mtf_txt(componente_id)
  comps <- s$calc_muestra_estudio$componentes %||% list()
  comp_de <- function(id) Find(function(c) identical(c$id %||% "", id), comps)
  ids <- names(con_listado)
  if (nzchar(pedido)) {
    ids <- intersect(ids, pedido)
  } else if (length(ids) > 1L) {
    telefonicos <- ids[vapply(ids, function(id) identical((comp_de(id) %||% list())$canal_recojo, "telefonico"), logical(1))]
    if (length(telefonicos)) ids <- telefonicos
  }
  if (length(ids) != 1L) {
    stop_api(409, if (length(ids)) "E_COLLECTION_BARRIDO_SELECCION_AMBIGUA" else "E_COLLECTION_BARRIDO_SIN_SELECCION",
             if (length(ids)) "Cálculo de muestra tiene más de una selección: indica de qué componente sale la base de barrido."
             else "Falta la selección de Cálculo de muestra: corre la selección antes de armar la base de barrido.",
             details = list(componentes = as.list(names(con_listado))))
  }
  list(id = ids[[1]], corrida = con_listado[[ids[[1]]]], marco = g$marcos[[ids[[1]]]], componente = comp_de(ids[[1]]))
}

# Normaliza un nombre de columna para encontrarla aunque cambien tildes, mayúsculas o espacios.
.mbb_clave_col <- function(x) gsub("[^a-z0-9]", "", tolower(stringi::stri_trans_general(x, "Latin-ASCII")))

# Columna del marco por nombre: exacta o, si no, la única que coincide normalizada. NA si no hay.
.mbb_columna_marco <- function(nombres, buscada) {
  if (buscada %in% nombres) return(buscada)
  hit <- nombres[.mbb_clave_col(nombres) == .mbb_clave_col(buscada)]
  if (length(hit) == 1L) hit[[1]] else NA_character_
}

# Responsables por fila: rueda continua por estrato sobre el orden del sorteo. Dentro de cada estrato
# la diferencia entre responsables es de a lo sumo un caso, y en el total también.
.mbb_repartir <- function(estrato, orden, responsables, semilla) {
  out <- rep(NA_character_, length(estrato))
  if (!length(responsables) || !length(estrato)) return(out)
  rueda <- .cm_general_con_semilla(semilla, responsables[sample.int(length(responsables))])
  k <- 0L
  for (e in sort(unique(estrato), method = "radix")) {
    filas <- which(estrato == e)
    filas <- filas[order(orden[filas], method = "radix")]
    out[filas] <- rueda[((k + seq_along(filas) - 1L) %% length(rueda)) + 1L]
    k <- k + length(filas)
  }
  out
}

# Lo que va a salir, sin leer el marco: la pantalla lo muestra antes de generar.
.mbb_conteo <- function(cfg, corrida) {
  u <- corrida$unidades
  muestra <- sum(u$estado == "titular")
  respaldo <- sum(u$estado == "reserva")
  incluido <- if (isTRUE(cfg$reemplazo)) respaldo else 0L
  list(casos = muestra + incluido, muestra = muestra, respaldo = incluido,
       respaldo_fuera = respaldo - incluido, responsables = length(cfg$responsables))
}

#' Resumen de la base de barrido que se puede armar (lectura pura).
#' @keywords internal
collection_telefonica_base_barrido_resumen <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  sel <- tryCatch(.mbb_corrida(s), api_error = function(e) e)
  if (inherits(sel, "api_error")) {
    return(list(ok = TRUE, disponible = FALSE, codigo = sel$code, motivo = conditionMessage(sel)))
  }
  c(list(ok = TRUE, disponible = TRUE, componente_id = sel$id, semilla = sel$corrida$corrida$semilla,
         sorteado_at = sel$corrida$sorteado_at %||% NA_character_), .mbb_conteo(cfg, sel$corrida))
}

# Los casos con su identidad leída del marco, en el orden del libro: muestra por estrato y orden del
# sorteo; después el respaldo por estrato y en el orden en que se libera.
.mbb_casos <- function(sid, sel, p) {
  marco <- sel$marco
  if (is.null(marco) || !nzchar(.mtf_txt(marco$file_id)) || is.null(session_get(sid)$files[[marco$file_id]])) {
    stop_api(409, "E_COLLECTION_BARRIDO_SIN_MARCO",
             "La base de contactos de Cálculo de muestra no está en el proyecto: vuelve a declararla y a correr la selección.")
  }
  datos <- .cm_general_leer_marco(sid, marco$file_id, .mtf_txt(marco$hoja))
  columnas <- .cm_general_columnas(marco$columnas)
  hash <- tryCatch(.cm_general_hash_marco(.cm_general_preparar_marco(datos, columnas, "mas")), api_error = function(e) "")
  if (!identical(hash, sel$corrida$corrida$marco_hash)) {
    stop_api(409, "E_COLLECTION_BARRIDO_MARCO_CAMBIO",
             "La base de contactos cambió desde la selección de Cálculo de muestra: vuelve a correr la selección.")
  }
  # Columnas que pide la plantilla, buscadas en el marco por nombre.
  pedidas <- c(p$llave, paste("Teléfono", seq_len(p$telefonos)), p$estratos)
  origen <- vapply(pedidas, function(x) .mbb_columna_marco(names(datos), x), "")
  faltan <- pedidas[is.na(origen)]
  if (length(faltan)) {
    stop_api(422, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE",
             sprintf("Falta la columna \"%s\" en la base de contactos de Cálculo de muestra.", faltan[[1]]),
             details = list(faltantes = as.list(faltan), columnas_marco = as.list(names(datos))))
  }
  nombre_col <- .mbb_columna_marco(names(datos), "Nombre")

  u <- sel$corrida$unidades
  u <- u[u$estado == "titular" | (p$reemplazo & u$estado == "reserva"), , drop = FALSE]
  u <- u[order(u$estado != "titular", u$estrato, ifelse(u$estado == "titular", u$orden, u$lote_reserva), method = "radix"), , drop = FALSE]
  fila <- match(u$id, .cm_general_texto(datos[[columnas$id]]))
  if (anyNA(fila)) {
    stop_api(409, "E_COLLECTION_BARRIDO_MARCO_CAMBIO",
             "La base de contactos cambió desde la selección de Cálculo de muestra: vuelve a correr la selección.",
             details = list(ids = as.list(utils::head(u$id[is.na(fila)], 20L))))
  }
  texto <- function(col) { v <- .cm_general_texto(datos[[col]][fila]); v[!is.na(v) & !nzchar(v)] <- NA_character_; v }
  titular <- u$estado == "titular"
  responsable <- rep(NA_character_, nrow(u))
  responsable[titular] <- .mbb_repartir(u$estrato[titular], u$orden[titular], p$responsables, sel$corrida$corrida$semilla)

  col <- .mbp_columnas(p)
  df <- as.data.frame(stats::setNames(rep(list(rep(NA_character_, nrow(u))), length(col$todas)), col$todas),
                      check.names = FALSE, stringsAsFactors = FALSE)
  df[[.MBP_COD_PULSO]] <- seq_len(nrow(u))
  for (k in seq_along(pedidas)) df[[pedidas[[k]]]] <- texto(origen[[k]])
  if (!is.na(nombre_col)) df[["Nombre"]] <- texto(nombre_col)
  if (p$reemplazo) df[["Origen"]] <- ifelse(titular, .MBP_ORIGEN[[1]], .MBP_ORIGEN[[2]])
  df[["Responsable"]] <- responsable
  list(df = df, unidades = u, columnas = col, nombre_en_marco = !is.na(nombre_col), estrato_col = columnas$estrato)
}

#' La base de barrido llena con la selección de Cálculo de muestra. No toca el estado del
#' proyecto: registra el archivo como entregable y devuelve su `file_id`.
#' @keywords internal
collection_telefonica_base_barrido <- function(sid, campaign_id = NULL, componente_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtel_config(s, hit$entry$id)
  sel <- .mbb_corrida(s, componente_id)
  conteo <- .mbb_conteo(cfg, sel$corrida)
  p <- .mbp_parametros(hit$entry$name, cfg$llave, cfg$estratos, cfg$telefonos, cfg$reemplazo, cfg$responsables,
                       cfg$status, max(1L, conteo$casos), cfg$observacion, cfg$sensibles)
  casos <- .mbb_casos(sid, sel, p)
  path <- .mbb_libro(p, casos, sel, conteo)
  meta <- entregable_registrar(sid, path, "base_barrido")
  entregable_respuesta(c(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                              version = COLLECTION_BARRIDO_BASE_VERSION, columnas = as.list(casos$columnas$todas),
                              sensibles = as.list(p$sensibles), componente_id = sel$id,
                              semilla = sel$corrida$corrida$semilla, nombre_en_marco = casos$nombre_en_marco),
                         conteo), meta)
}

# El libro: las hojas de la plantilla, ahora con los casos.
.mbb_libro <- function(p, casos, sel, conteo) {
  col <- casos$columnas
  df <- casos$df
  n <- length(col$todas); filas <- nrow(df); ultima <- filas + 1L
  p$filas <- filas
  idx <- function(nombre) match(nombre, col$todas)
  letra <- function(nombre) openxlsx::int2col(idx(nombre))
  cr <- sel$corrida$corrida
  fecha_sel <- .mbb_fecha(sel$corrida$sorteado_at)
  info <- .mbp_informacion(p)
  wb <- openxlsx::createWorkbook()

  # --- Léeme ---
  openxlsx::addWorksheet(wb, "Léeme", gridLines = FALSE)
  leeme <- c(
    sprintf("Barrido telefónico%s", if (nzchar(p$estudio)) paste(":", p$estudio) else ""),
    "Una fila por caso. No cambies los encabezados de la fila 1: con ellos lee Monitoreo.",
    sprintf("\"%s\" es el correlativo de Pulso y \"%s\" la llave del caso: no la repitas.", .MBP_COD_PULSO, p$llave),
    sprintf("Casos de la selección de Cálculo de muestra%s (semilla %s): %s de muestra%s.",
            if (nzchar(fecha_sel)) paste(" del", fecha_sel) else "", format(cr$semilla, scientific = FALSE),
            .mbb_num(conteo$muestra), if (conteo$respaldo > 0L) sprintf(" y %s de respaldo", .mbb_num(conteo$respaldo)) else ""),
    if (conteo$respaldo > 0L) "El respaldo va al final, por estrato y en el orden en que se libera. Va sin responsable a propósito: se asigna cuando la muestra de su estrato se agota.",
    "La identidad del caso (de \"Cod pulso\" al último estrato) va protegida.",
    sub("\\?\\.$", "?", sprintf("Las columnas en ámbar las llena campo: %s.", paste(col$campo, collapse = ", "))),
    if (length(p$sensibles)) sprintf("Columnas sensibles (en rojo): %s. No van al Sheets de los enumeradores, donde sólo van nombre y teléfono.",
                                     paste(p$sensibles, collapse = ", ")),
    if (length(p$responsables)) "Cuántos casos lleva cada responsable, en total y por estrato, está en \"Asignaciones\".",
    "Status es obligatorio en cuanto hay Intentos o Fecha: la fila se marca si falta.",
    "Los valores permitidos están en \"Listas\"; las metas por estrato, en \"Parámetros\"; el avance se calcula solo en \"Indicadores\".",
    .mbp_leeme_informacion(info),
    "Lo que pase en el barrido y no quepa en una fila va en \"Incidencias\".",
    "Para filtrar usa vistas de filtro, no un filtro con orden en el libro compartido."
  )
  openxlsx::writeData(wb, "Léeme", data.frame(x = leeme), colNames = FALSE)
  openxlsx::addStyle(wb, "Léeme", openxlsx::createStyle(fontSize = 14, textDecoration = "bold", fontColour = "#002457"), rows = 1, cols = 1)
  openxlsx::addStyle(wb, "Léeme", openxlsx::createStyle(wrapText = TRUE, valign = "top"), rows = 2:length(leeme), cols = 1)
  # Más angosta que la plantilla y con ajuste de texto: así cabe en una hoja vertical al imprimir.
  openxlsx::setColWidths(wb, "Léeme", cols = 1, widths = 90)

  # --- Barrido: el mismo encabezado y los mismos estilos que la plantilla ---
  openxlsx::addWorksheet(wb, .MBP_HOJA, gridLines = TRUE)
  openxlsx::writeData(wb, .MBP_HOJA, df, keepNA = FALSE,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center", locked = TRUE))
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(textDecoration = "bold", fgFill = "#B7791F", fontColour = "#FFFFFF",
                                                          border = "Bottom", wrapText = TRUE, valign = "center", locked = TRUE),
                     rows = 1, cols = idx(col$campo))
  if (length(p$sensibles)) {
    openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(textDecoration = "bold", fgFill = "#8E2424", fontColour = "#FFFFFF",
                                                            border = "Bottom", wrapText = TRUE, valign = "center", locked = TRUE),
                       rows = 1, cols = idx(p$sensibles))
  }
  cuerpo <- 2:ultima
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(locked = FALSE), rows = cuerpo, cols = idx(setdiff(col$todas, col$identidad)), gridExpand = TRUE)
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(locked = FALSE, fgFill = "#FFF6D6"), rows = cuerpo,
                     cols = idx(col$campo), gridExpand = TRUE, stack = TRUE)
  texto <- c(p$llave, paste("Teléfono", seq_len(p$telefonos)), if (p$reemplazo) c("Reemplaza a", "Reemplazado por"))
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(numFmt = "@"), rows = cuerpo, cols = idx(texto), gridExpand = TRUE, stack = TRUE)
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(numFmt = "dd/mm/yyyy", locked = FALSE), rows = cuerpo, cols = idx("Fecha"), stack = TRUE)
  # El correlativo centrado: alineado a la derecha se pega a la llave, que va a la izquierda.
  openxlsx::addStyle(wb, .MBP_HOJA, openxlsx::createStyle(halign = "center"), rows = cuerpo, cols = idx(.MBP_COD_PULSO), stack = TRUE)
  anchos <- vapply(col$todas, function(c) {
    v <- df[[c]]; v <- v[!is.na(v)]
    max(nchar(c) + 4L, if (length(v)) min(40L, max(nchar(as.character(v))) + 2L) else 0L)
  }, numeric(1))
  openxlsx::setColWidths(wb, .MBP_HOJA, cols = seq_len(n), widths = pmax(12, anchos))
  openxlsx::setRowHeights(wb, .MBP_HOJA, rows = 1, heights = 30)
  openxlsx::freezePane(wb, .MBP_HOJA, firstRow = TRUE, firstCol = TRUE)
  openxlsx::pageSetup(wb, .MBP_HOJA, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = 1)

  # --- Listas y validaciones, como la plantilla ---
  openxlsx::addWorksheet(wb, "Listas", gridLines = FALSE)
  st <- data.frame(Código = vapply(p$status, `[[`, "", "codigo"), Status = vapply(p$status, `[[`, "", "status"),
                   Clase = vapply(p$status, `[[`, "", "clase"), check.names = FALSE)
  cab <- openxlsx::createStyle(textDecoration = "bold", border = "Bottom")
  openxlsx::writeData(wb, "Listas", st, startCol = 1, headerStyle = cab)
  openxlsx::writeData(wb, "Listas", data.frame(Origen = .MBP_ORIGEN), startCol = 5, headerStyle = cab)
  openxlsx::writeData(wb, "Listas", data.frame(Responsable = if (length(p$responsables)) p$responsables else ""), startCol = 7, headerStyle = cab)
  tel <- paste("Teléfono", seq_len(p$telefonos))
  openxlsx::writeData(wb, "Listas", data.frame(`Teléfono de la encuesta` = tel, check.names = FALSE), startCol = 9, headerStyle = cab)
  openxlsx::setColWidths(wb, "Listas", cols = 1:9, widths = c(8, 30, 14, 3, 12, 3, 30, 3, 24))
  lista <- function(col_listas, cuantos) sprintf("'Listas'!$%s$2:$%s$%d", col_listas, col_listas, cuantos + 1L)
  valida <- function(nombre, ...) openxlsx::dataValidation(wb, .MBP_HOJA, cols = idx(nombre), rows = cuerpo, ...)
  valida("Status", type = "list", value = lista("B", nrow(st)))
  if (p$reemplazo) valida("Origen", type = "list", value = lista("E", length(.MBP_ORIGEN)))
  valida("Teléfono de la encuesta", type = "list", value = lista("I", length(tel)))
  if (length(p$responsables)) valida("Responsable", type = "list", value = lista("G", length(p$responsables)))
  valida("Intentos", type = "whole", operator = "greaterThanOrEqual", value = 0)
  if (p$reemplazo) valida("Tanda", type = "whole", operator = "greaterThanOrEqual", value = 1)
  valida("Fecha", type = "date", operator = "greaterThanOrEqual", value = as.Date("2020-01-01"))
  if (p$reemplazo) valida("¿Se reemplaza con el Backup?", type = "list", value = '"Sí,No"')
  openxlsx::conditionalFormatting(wb, .MBP_HOJA, cols = idx("Status"), rows = cuerpo, type = "expression",
                                  rule = sprintf('AND($%s2="",OR($%s2<>"",$%s2<>""))', letra("Status"), letra("Intentos"), letra("Fecha")),
                                  style = openxlsx::createStyle(bgFill = "#F8D7DA"))

  # --- Parámetros: la meta de efectivas por estrato del cálculo, si el estrato es columna del barrido ---
  openxlsx::addWorksheet(wb, "Parámetros", gridLines = FALSE)
  metas <- .mbb_metas(sel, casos$estrato_col, p)
  filas_par <- max(.MBP_FILAS_PARAMETROS, nrow(metas))
  relleno <- filas_par - nrow(metas)
  openxlsx::writeData(wb, "Parámetros", data.frame(Estrato = c(metas$Estrato, rep(NA_character_, relleno)),
                                                   Valor = c(metas$Valor, rep(NA_character_, relleno)),
                                                   Meta = c(metas$Meta, rep(NA_integer_, relleno))),
                      headerStyle = cab, keepNA = FALSE)
  openxlsx::setColWidths(wb, "Parámetros", cols = 1:3, widths = c(28, 28, 10))
  if (length(p$estratos)) {
    openxlsx::writeData(wb, "Listas", data.frame(Estrato = p$estratos), startCol = 11, headerStyle = cab)
    openxlsx::dataValidation(wb, "Parámetros", cols = 1, rows = 2:(filas_par + 1L), type = "list", value = lista("K", length(p$estratos)))
  }
  openxlsx::dataValidation(wb, "Parámetros", cols = 3, rows = 2:(filas_par + 1L), type = "whole", operator = "greaterThanOrEqual", value = 0)

  # --- Indicadores y Asignaciones: los mismos constructores de la plantilla ---
  .mbp_indicadores(wb, p, col, ultima, filas_par)
  .mbp_asignaciones(wb, p, col, ultima)
  .mbb_asignaciones_por_estrato(wb, p, col, ultima, casos)
  openxlsx::addStyle(wb, "Asignaciones", openxlsx::createStyle(halign = "right"), rows = 1, cols = 2, stack = TRUE)
  openxlsx::pageSetup(wb, "Asignaciones", fitToWidth = TRUE, fitToHeight = FALSE)

  # --- Incidencias ---
  openxlsx::addWorksheet(wb, "Incidencias", gridLines = TRUE)
  openxlsx::writeData(wb, "Incidencias", data.frame(Fecha = character(0), Caso = character(0), Responsable = character(0),
                                                    Incidencia = character(0), Resolución = character(0), check.names = FALSE), headerStyle = cab)
  openxlsx::setColWidths(wb, "Incidencias", cols = 1:5, widths = c(12, 18, 24, 60, 40))
  openxlsx::addStyle(wb, "Incidencias", openxlsx::createStyle(numFmt = "dd/mm/yyyy"), rows = 2:500, cols = 1)
  openxlsx::dataValidation(wb, "Incidencias", cols = 1, rows = 2:500, type = "date", operator = "greaterThanOrEqual", value = as.Date("2020-01-01"))
  openxlsx::freezePane(wb, "Incidencias", firstRow = TRUE)

  # --- Información: la misma hoja de la plantilla ---
  .mbp_hoja_informacion(wb, info)

  # --- Control (oculta): el sello de la plantilla y de qué selección viene ---
  openxlsx::addWorksheet(wb, "Control", visible = FALSE)
  openxlsx::writeData(wb, "Control", data.frame(
    clave = c("plantilla", "base", "estudio", "llave", "estratos", "sensibles", "filas", "generado",
              "seleccion", "componente", "semilla", "seleccionado", "marco_hash", "muestra", "respaldo", "respaldo_fuera"),
    valor = c(COLLECTION_BARRIDO_PLANTILLA_VERSION, COLLECTION_BARRIDO_BASE_VERSION, p$estudio, p$llave,
              paste(p$estratos, collapse = " | "), paste(p$sensibles, collapse = " | "), as.character(filas),
              format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), .mtf_txt(cr$run_id), sel$id,
              format(cr$semilla, scientific = FALSE), .mtf_txt(sel$corrida$sorteado_at), .mtf_txt(cr$marco_hash),
              as.character(conteo$muestra), as.character(conteo$respaldo), as.character(conteo$respaldo_fuera))
  ), colNames = FALSE)

  openxlsx::protectWorksheet(wb, .MBP_HOJA, protect = TRUE, lockFormattingCells = FALSE, lockFormattingRows = FALSE,
                             lockAutoFilter = FALSE, lockSorting = TRUE, lockInsertingRows = FALSE)
  for (h in c("Listas", "Léeme", "Indicadores", "Asignaciones")) openxlsx::protectWorksheet(wb, h, protect = TRUE)
  openxlsx::worksheetOrder(wb) <- match(.mbp_orden_hojas(info), names(wb))
  openxlsx::activeSheet(wb) <- 2L

  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

# Meta de efectivas por estrato (el n antes de inflar por respuesta) cuando la columna de estrato del
# sorteo es una columna del barrido; si no, Parámetros queda en blanco como en la plantilla.
.mbb_metas <- function(sel, estrato_col, p) {
  vacio <- data.frame(Estrato = character(0), Valor = character(0), Meta = integer(0), stringsAsFactors = FALSE)
  if (!nzchar(estrato_col) || !estrato_col %in% p$estratos) return(vacio)
  dist <- (sel$componente$resultado %||% list())$distribucion_estratos %||% list()
  claves <- as.character(sel$corrida$estratos$clave)
  meta <- vapply(claves, function(k) {
    d <- Find(function(x) identical(as.character(x$estrato %||% ""), k), dist)
    as.integer((d %||% list())$n %||% NA_integer_)
  }, integer(1))
  data.frame(Estrato = rep(estrato_col, length(claves)), Valor = claves, Meta = unname(meta), stringsAsFactors = FALSE)
}

# Debajo del total por responsable: la misma cuenta por estrato del sorteo, por fórmula.
.mbb_asignaciones_por_estrato <- function(wb, p, col, ultima, casos) {
  if (!length(p$responsables) || !casos$estrato_col %in% col$todas) return(invisible(NULL))
  h <- "Asignaciones"
  rango <- function(nombre) {
    l <- openxlsx::int2col(match(nombre, col$todas))
    sprintf("'%s'!$%s$2:$%s$%d", .MBP_HOJA, l, l, ultima)
  }
  claves <- sort(unique(casos$unidades$estrato[casos$unidades$estado == "titular"]), method = "radix")
  fila0 <- length(p$responsables) + 6L
  openxlsx::writeData(wb, h, sprintf("Casos asignados por %s", casos$estrato_col), startRow = fila0)
  openxlsx::addStyle(wb, h, openxlsx::createStyle(fontSize = 12, textDecoration = "bold", fontColour = "#002457"), rows = fila0, cols = 1)
  openxlsx::writeData(wb, h, as.data.frame(as.list(stats::setNames(rep("", length(claves) + 1L), c("Responsable", claves))),
                                           check.names = FALSE)[0, ], startRow = fila0 + 1L,
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "Bottom"))
  openxlsx::addStyle(wb, h, openxlsx::createStyle(halign = "right"), rows = fila0 + 1L, cols = seq_along(claves) + 1L, stack = TRUE)
  for (i in seq_along(p$responsables)) {
    r <- fila0 + 1L + i
    openxlsx::writeData(wb, h, p$responsables[[i]], startRow = r)
    for (j in seq_along(claves)) {
      openxlsx::writeFormula(wb, h, sprintf("=COUNTIFS(%s,$A%d,%s,\"%s\")", rango("Responsable"), r,
                                            rango(casos$estrato_col), gsub("\"", "\"\"", claves[[j]])),
                             startCol = j + 1L, startRow = r)
    }
  }
  openxlsx::setColWidths(wb, h, cols = seq_len(length(claves) + 1L), widths = c(34, rep(16, length(claves))))
  invisible(NULL)
}

.mbb_num <- function(n) formatC(as.integer(n), format = "d", big.mark = ",")

.mbb_fecha <- function(iso) {
  t <- suppressWarnings(as.POSIXct(.mtf_txt(iso), format = "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
  if (is.na(t)) "" else format(as.Date(t, tz = "America/Lima"), "%d/%m/%Y")
}
