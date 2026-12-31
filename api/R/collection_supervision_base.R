# collection_supervision_base.R — las columnas y el Excel de la base de supervisión (ADR 0125 anexo A3).
#
# Material propone y el analista elige qué columnas lleva la base: del barrido (por defecto Responsable y
# Status) y de los resultados (las variables que se van a repreguntar). Siempre van, al final y con nombre
# fijo porque las lee Monitoreo, las tres de la supervisión (MATERIAL_SUPERVISION_COLUMNAS_FIJAS).
#
# Una fila por caso del lote de Monitoreo: la llave del barrido, quién lo llamó y cuándo salen del lote.
# En la base de un corte, lo elegido del barrido sale con sus valores (collection_telefonica_supervision_valores.R).
# En la de un lote de antes, y siempre en los resultados, sale con su encabezado y vacío, para completarlo.
# La elección se guarda por campaña en `material_supervision_config`.

MATERIAL_SUPERVISION_CONFIG_SCHEMA <- "material_supervision_config/v1"
.MSUP_POR_DEFECTO_BARRIDO <- c("Responsable", "Status")
# La telefónica ya trae al operador en "Enumerador": por defecto lleva a quién se vuelve a llamar y en qué quedó.
.msup_por_defecto <- function(entry, columnas) {
  if (!identical(entry$tipo, "telefonica")) return(intersect(.MSUP_POR_DEFECTO_BARRIDO, columnas))
  columnas[columnas %in% c("Nombre", "Status") | grepl("^Teléfono [0-9]+$", columnas)]
}
.MSUP_TIPOS_FUERA <- c("note", "begin group", "end group", "begin_group", "end_group", "begin repeat", "end repeat",
                      "begin_repeat", "end_repeat", "calculate", "start", "end", "today", "deviceid", "username",
                      "audit", "phonenumber", "simserial", "subscriberid")

# Una campaña de supervisión (una por lote, ADR 0125 A3) o una telefónica: desde la etapa 6 (ADR 0155 §2) la base
# del supervisor de cada corte se arma desde la telefónica, con sus columnas elegidas por campaña.
.msup_campana <- function(s, campaign_id) {
  id <- .mcamp_id_arg(campaign_id)
  reg <- .mcamp_registry(s)
  hit <- Find(function(h) identical(h$entry$id, id), c(.mcamp_supervision_entries(reg), .mcamp_telefonica_entries(reg)))
  if (is.null(hit)) {
    stop_api(404, "E_COLLECTION_CAMPAIGN_NOT_FOUND", "La campaña no existe en este proyecto.", details = list(id = id))
  }
  hit
}

# Columnas del barrido que puede llevar la base: las de la plantilla de la telefónica, sin la llave (va
# siempre primera) ni las sensibles.
.msup_viene_de <- function(entry) {
  if (identical(entry$tipo, "telefonica")) return(entry$id)
  .mtf_txt((entry$relacion %||% list())$viene_de) |> (\(v) if (nzchar(v)) v else .MCAMP_SUPERVISION_VIENE_DE)()
}

# Las columnas que llena el supervisor: las siete del corte en una telefónica, las tres de antes en una campaña de
# supervisión.
.msup_fijas <- function(entry) {
  if (identical(entry$tipo, "telefonica")) MATERIAL_SUPERVISION_COLUMNAS_SUPERVISOR else MATERIAL_SUPERVISION_COLUMNAS_FIJAS
}

# La lista de Estados del barrido de la telefónica de la que viene la supervisión (la propia o la de siempre).
.msup_status_del_barrido <- function(s, viene_de) {
  hits <- .mcamp_telefonica_entries(.mcamp_registry(s))
  if (is.null(Find(function(h) identical(h$entry$id, viene_de), hits))) return(character(0))
  catalogo <- .mtel_config(s, viene_de)$status %||% .MBP_STATUS
  unique(Filter(nzchar, vapply(catalogo, function(st) .mtf_txt(st$status), "")))
}

.msup_barrido_disponibles <- function(s, viene_de = .MCAMP_SUPERVISION_VIENE_DE) {
  hits <- .mcamp_telefonica_entries(.mcamp_registry(s))
  tel <- Find(function(h) identical(h$entry$id, viene_de), hits) %||% (if (length(hits)) hits[[1]] else NULL)
  if (is.null(tel)) return(list(llave = "Código", columnas = character(0)))
  cfg <- .mtel_config(s, tel$entry$id)
  # Con la misma config que arma el libro: columnas excluidas y "Teléfono de la encuesta" incluidos.
  p <- tryCatch(.mtel_parametros(cfg), error = function(e) NULL)
  if (is.null(p)) return(list(llave = cfg$llave, columnas = character(0)))
  list(llave = p$llave, columnas = setdiff(.mbp_columnas(p)$todas, c(.MBP_COD_PULSO, p$llave, p$sensibles)))
}

# Variables del instrumento que se pueden repreguntar: preguntas con nombre, sin notas, grupos ni metadatos.
.msup_resultados_disponibles <- function(sid) {
  path <- tryCatch(codif_xlsform_path(sid), error = function(e) NULL)
  if (is.null(path) || !file.exists(path)) return(list())
  survey <- tryCatch(openxlsx::read.xlsx(path, sheet = "survey"), error = function(e) NULL)
  if (!is.data.frame(survey) || !"name" %in% names(survey)) return(list())
  tipo <- tolower(trimws(as.character(survey$type %||% "")))
  nombre <- trimws(as.character(survey$name))
  col_label <- grep("^label", names(survey), value = TRUE)[1]
  etiqueta <- if (is.na(col_label)) rep("", nrow(survey)) else trimws(as.character(survey[[col_label]]))
  ok <- !is.na(nombre) & nzchar(nombre) & !(sub("\\s.*$", "", tipo) %in% .MSUP_TIPOS_FUERA) & !(tipo %in% .MSUP_TIPOS_FUERA)
  etiqueta[is.na(etiqueta)] <- ""
  unname(Map(function(n, e) list(nombre = n, etiqueta = e), nombre[ok], etiqueta[ok]))
}

.msup_config_guardada <- function(s, campaign_id) {
  x <- s$material_supervision_config
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_SUPERVISION_CONFIG_SCHEMA)) return(NULL)
  c <- (x$por_campana %||% list())[[campaign_id]]
  # Una entrada con solo el documento o la marca del Excel no es una elección de columnas: rigen las por defecto.
  if (!is.list(c) || !any(c("barrido", "resultados") %in% names(c))) return(NULL)
  list(barrido = .mbp_textos(c$barrido), resultados = .mbp_textos(c$resultados),
       revision = max(0L, suppressWarnings(as.integer(.mtf_txt(c$revision))), na.rm = TRUE))
}

#' Columnas de la base de supervisión: lo disponible, lo elegido y lo fijo.
#' @keywords internal
collection_supervision_columnas_get <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .msup_campana(s, campaign_id)
  barrido <- .msup_barrido_disponibles(s, .msup_viene_de(hit$entry))
  resultados <- .msup_resultados_disponibles(sid)
  g <- .msup_config_guardada(s, hit$entry$id)
  nombres_res <- vapply(resultados, `[[`, "", "nombre")
  list(
    ok = TRUE, campaign_id = hit$entry$id, llave = barrido$llave,
    disponibles = list(barrido = as.list(barrido$columnas), resultados = resultados),
    elegidas = list(
      barrido = as.list(if (is.null(g)) .msup_por_defecto(hit$entry, barrido$columnas) else intersect(g$barrido, barrido$columnas)),
      resultados = as.list(if (is.null(g)) character(0) else intersect(g$resultados, nombres_res))
    ),
    fijas = as.list(.msup_fijas(hit$entry)),
    veredictos = as.list(MATERIAL_SUPERVISION_VEREDICTOS),
    status = as.list(.msup_status_del_barrido(s, .msup_viene_de(hit$entry))),
    revision = if (is.null(g)) 0L else g$revision
  )
}

#' Guarda qué columnas del barrido y de los resultados lleva la base de supervisión.
#' @keywords internal
collection_supervision_columnas_put <- function(sid, campaign_id = NULL, barrido = list(), resultados = list(),
                                                expected_revision = NULL) {
  actual <- collection_supervision_columnas_get(sid, campaign_id)
  if (!is.null(expected_revision) && length(expected_revision)) {
    esperada <- suppressWarnings(as.integer(unlist(expected_revision)[1]))
    if (is.na(esperada) || !identical(esperada, actual$revision)) {
      stop_api(409, "E_COLLECTION_SUPERVISION_COLUMNAS_STALE", "Las columnas cambiaron desde que se abrió la pantalla.",
               details = list(expected = if (is.na(esperada)) NULL else esperada, current = actual$revision))
    }
  }
  b <- .mbp_textos(barrido); r <- .mbp_textos(resultados)
  ajenas <- c(setdiff(b, unlist(actual$disponibles$barrido)),
              setdiff(r, vapply(actual$disponibles$resultados, `[[`, "", "nombre")))
  if (length(ajenas)) {
    stop_api(422, "E_COLLECTION_SUPERVISION_COLUMNAS_INVALIDAS",
             sprintf("«%s» no es una columna del barrido ni una variable del instrumento.", ajenas[[1]]),
             details = list(columnas = as.list(ajenas)))
  }
  s <- session_get(sid)
  x <- s$material_supervision_config
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_SUPERVISION_CONFIG_SCHEMA)) {
    x <- list(schema = MATERIAL_SUPERVISION_CONFIG_SCHEMA, por_campana = list())
  }
  previo <- x$por_campana[[actual$campaign_id]] %||% list()
  # El documento de supervisión (collection_supervision_sheets.R) se conserva al cambiar columnas.
  x$por_campana[[actual$campaign_id]] <- c(list(barrido = as.list(b), resultados = as.list(r), revision = actual$revision + 1L,
                                                updated_at = .collection_now_iso()),
                                           previo[intersect(c("spreadsheet_id", "construida_en", "excel_en"), names(previo))])
  session_set(sid, "material_supervision_config", x)
  collection_supervision_columnas_get(sid, actual$campaign_id)
}

#' El Excel de la base de supervisión: una fila por caso del lote.
#' @keywords internal
collection_supervision_excel <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .msup_campana(s, campaign_id)
  lote_id <- .mcamp_supervision_lote_id(hit$entry)
  lote <- .msup_lote(s, lote_id)
  if (is.null(lote)) {
    stop_api(409, "E_COLLECTION_SUPERVISION_SIN_LOTE", "Monitoreo ya no tiene ese lote: la base se arma con un lote vigente.",
             details = list(lote = lote_id))
  }
  col <- collection_supervision_columnas_get(sid, hit$entry$id)
  cb <- .msup_columnas_de_la_base(col)
  barrido <- cb$barrido; resultados <- cb$resultados; columnas <- cb$todas
  n <- length(lote$casos)
  k_completar <- match(c(barrido, resultados), columnas)
  leeme <- c(
    sprintf("Supervisión de %s", hit$entry$name),
    sprintf("Lote %s de Monitoreo: %s. %d %s.", lote_id, lote$criterio, n, if (n == 1L) "caso" else "casos"),
    sprintf("%s, Enumerador y Fecha de la llamada salen del lote: no se cambian.", col$llave),
    if (length(k_completar)) sprintf("Las columnas en gris (%s) se completan desde el barrido y los resultados, buscando por %s.",
                                     paste(c(barrido, resultados), collapse = ", "), col$llave),
    sprintf("Las tres en ámbar las llena el supervisor y las lee Monitoreo: %s. El Veredicto es %s.",
            paste(MATERIAL_SUPERVISION_COLUMNAS_FIJAS, collapse = ", "), paste(MATERIAL_SUPERVISION_VEREDICTOS, collapse = ", "))
  )
  wb <- .msup_libro_excel("Supervisión", cb, lote$casos, listas = list(Veredicto = MATERIAL_SUPERVISION_VEREDICTOS), leeme = leeme,
                          control = c(campaign_id = hit$entry$id, lote_id = lote_id, viene_de = .MCAMP_SUPERVISION_VIENE_DE))
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  .msup_marcar_excel(sid, hit$entry$id)
  lote_txt <- gsub("[-_]+", " ", as.character(lote_id))
  meta <- .register_output_file(sid, "supervision_base", path,
                                detalle = paste0(toupper(substr(lote_txt, 1L, 1L)), substr(lote_txt, 2L, nchar(lote_txt))))
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                            casos = n, columnas = as.list(columnas)), meta)
}

# Las columnas de la base, en orden: la identidad del caso (sale del lote), lo elegido del barrido y de los
# resultados, y las del supervisor al final. Una sola cuenta para el Excel y el Sheets, de lote o de corte.
# `llave`: la columna del barrido con que se nombraron los casos, si no es la del caso.
.msup_columnas_de_la_base <- function(col, llave = col$llave) {
  ident <- c(llave, "Enumerador", "Fecha de la llamada")
  # Un rótulo del barrido que se llama como uno de la identidad no se repite.
  barrido <- setdiff(unlist(col$elegidas$barrido) %||% character(0), ident)
  resultados <- unlist(col$elegidas$resultados) %||% character(0)
  fijas <- unlist(col$fijas) %||% character(0)
  list(llave = llave, ident = ident, barrido = barrido, resultados = resultados, fijas = fijas,
       todas = c(ident, barrido, resultados, fijas))
}

# Las listas cerradas de una base: en la de un corte, "Status de la supervisión" con el Estados del barrido y
# "Status final" con el catálogo del Veredicto; en la de un lote, el Veredicto.
.msup_listas <- function(col) {
  fijas <- unlist(col$fijas) %||% character(0)
  if ("Veredicto" %in% fijas) return(list(Veredicto = MATERIAL_SUPERVISION_VEREDICTOS))
  status <- unlist(col$status) %||% character(0)
  c(if (length(status)) list(`Status de la supervisión` = status), list(`Status final` = MATERIAL_SUPERVISION_VEREDICTOS))
}

# El libro de la base: la hoja de casos, Léeme, Links (si se pasa) y Control oculto. `fijos`: valor con que salen
# columnas del supervisor que ya se saben (en un corte, "¿Entra en supervisión?" en Sí: Monitoreo eligió el caso).
# `valores`: columna → un valor por caso.
.msup_libro_excel <- function(hoja, cb, casos, listas, leeme, control, links = NULL, fijos = list(), valores = list()) {
  columnas <- cb$todas
  n <- length(casos)
  tabla <- as.data.frame(matrix(NA_character_, nrow = n, ncol = length(columnas)), stringsAsFactors = FALSE)  # celdas vacías, no texto vacío: ahí se pega
  names(tabla) <- columnas
  if (n) {
    tabla[[cb$llave]] <- vapply(casos, `[[`, "", "llave")
    tabla[["Enumerador"]] <- vapply(casos, `[[`, "", "responsable")
    tabla[["Fecha de la llamada"]] <- vapply(casos, `[[`, "", "fecha_llamada")
    for (k in names(fijos)) tabla[[k]] <- rep(fijos[[k]], n)
    for (k in names(valores)) tabla[[k]] <- ifelse(nzchar(valores[[k]]), valores[[k]], NA_character_)
  }
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, hoja, gridLines = TRUE)
  openxlsx::writeData(wb, hoja, tabla, headerStyle = openxlsx::createStyle(textDecoration = "bold", fgFill = "#1F3A5F",
                                                                           fontColour = "#FFFFFF", wrapText = TRUE, valign = "center"))
  k_fijas <- match(cb$fijas, columnas)
  k_completar <- match(setdiff(c(cb$barrido, cb$resultados), names(valores)), columnas)
  openxlsx::addStyle(wb, hoja, openxlsx::createStyle(textDecoration = "bold", fgFill = "#B7791F", fontColour = "#FFFFFF", wrapText = TRUE),
                     rows = 1, cols = k_fijas, gridExpand = TRUE)
  if (length(k_completar)) {
    openxlsx::addStyle(wb, hoja, openxlsx::createStyle(textDecoration = "bold", fgFill = "#5B6573", fontColour = "#FFFFFF", wrapText = TRUE),
                       rows = 1, cols = k_completar, gridExpand = TRUE)
  }
  openxlsx::addStyle(wb, hoja, openxlsx::createStyle(numFmt = "@"), rows = seq_len(max(1L, n)) + 1L, cols = 1, stack = TRUE)
  openxlsx::freezePane(wb, hoja, firstRow = TRUE, firstCol = TRUE)
  openxlsx::pageSetup(wb, hoja, orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE, printTitleRows = 1)
  openxlsx::setColWidths(wb, hoja, cols = seq_along(columnas), widths = vapply(columnas, function(k) {
    # El ancho del dato, no solo del rótulo: un nombre cortado contra el teléfono no se puede leer.
    min(40, max(14, nchar(k) + 4, nchar(tabla[[k]][!is.na(tabla[[k]])]) + 2))
  }, 0))
  openxlsx::addWorksheet(wb, "Léeme", gridLines = FALSE)
  openxlsx::writeData(wb, "Léeme", data.frame(x = leeme), colNames = FALSE)
  openxlsx::addStyle(wb, "Léeme", openxlsx::createStyle(fontSize = 14, textDecoration = "bold", fontColour = "#002457"), rows = 1, cols = 1)
  openxlsx::addStyle(wb, "Léeme", openxlsx::createStyle(wrapText = TRUE, valign = "top"), rows = seq_along(leeme)[-1L], cols = 1)
  openxlsx::setColWidths(wb, "Léeme", cols = 1, widths = 110)
  openxlsx::pageSetup(wb, "Léeme", orientation = "landscape", fitToWidth = TRUE, fitToHeight = FALSE)
  if (!is.null(links)) {
    openxlsx::addWorksheet(wb, "Links", gridLines = TRUE)
    links <- links[nzchar(links)] # un enlace sin declarar no deja una fila vacía
    openxlsx::writeData(wb, "Links", data.frame(Enlace = names(links), `Dirección` = unname(links), check.names = FALSE))
    openxlsx::setColWidths(wb, "Links", cols = 1:2, widths = c(28, 90))
  }
  # Cada lista cerrada en una columna de la hoja oculta Listas (fuera de la hoja de casos, que se lee como tabla) y su
  # validación sobre las filas de casos.
  openxlsx::addWorksheet(wb, "Listas", visible = FALSE)
  for (i in seq_along(listas)) {
    destino <- match(names(listas)[[i]], columnas)
    if (is.na(destino)) stop(sprintf("La lista de %s no tiene columna en la base.", names(listas)[[i]]), call. = FALSE)
    valores <- listas[[i]]
    openxlsx::writeData(wb, "Listas", data.frame(v = valores), startCol = i, startRow = 1, colNames = FALSE)
    if (n) {
      openxlsx::dataValidation(wb, hoja, cols = destino, rows = seq_len(n) + 1L, type = "list",
                               value = sprintf("'Listas'!$%s$1:$%s$%d", openxlsx::int2col(i), openxlsx::int2col(i), length(valores)))
    }
  }
  openxlsx::addWorksheet(wb, "Control", visible = FALSE)
  openxlsx::writeData(wb, "Control", data.frame(clave = c(names(control), "generado"),
                                                valor = c(unname(control), format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))),
                      colNames = FALSE)
  wb
}

# La base del lote salió en Excel: Monitoreo no lee ese archivo y lo avisa en Supervisión mientras la campaña no tenga
# su Sheets (monitoreo_supervision_base_excel.R).
.msup_marcar_excel <- function(sid, campaign_id) {
  x <- session_get(sid)$material_supervision_config
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_SUPERVISION_CONFIG_SCHEMA)) {
    x <- list(schema = MATERIAL_SUPERVISION_CONFIG_SCHEMA, por_campana = list())
  }
  actual <- x$por_campana[[campaign_id]] %||% list()
  actual$excel_en <- .collection_now_iso()
  x$por_campana[[campaign_id]] <- actual
  session_set(sid, "material_supervision_config", x)
  invisible(TRUE)
}
