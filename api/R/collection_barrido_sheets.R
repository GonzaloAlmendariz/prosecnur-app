# collection_barrido_sheets.R — la base de barrido construida en el Sheets del estudio
# (decisión de Gonzalo 2 nov 2026, «Sí, en el Sheets»; ADR 0125 «Material arma, Monitoreo sigue»).
#
# Material arma la base con las columnas de la plantilla (collection_barrido_plantilla.R) directamente
# en el Sheets del operativo, que se comparte sólo con el equipo; el analista pega ahí los casos, con
# nombres y teléfonos, y campo la llena. Monitoreo la conecta como fuente y la lee como hoy.
#
# Las pestañas son las del libro (collection_barrido_libro.R), en su orden: "Barrido", "Información"
# (protegida entera), "Incidencias" y "Listas" (oculta). El orden de columnas, los desplegables, el filtro,
# la protección de la identidad y el resaltado de "Contactar después" salen de la configuración.
#
# Lo que este archivo NO hace, a propósito:
#   - No escribe datos personales si no se pide: sólo encabezados, el correlativo "Cod pulso", el Origen cuando el
#     estudio declara muestra y backup, los vocabularios de "Listas" y lo de "Información" (textos de la
#     campaña y la definición de cada Status). Con `con_casos`, que marca el analista al crearlo, la pestaña nueva
#     lleva además cada caso con su código, nombre, teléfonos, estratos no sensibles y operador (ADR 0156 §3).
#   - No copia las columnas sensibles (en rojo en la plantilla): no van al Sheets compartido.
#   - No toca una pestaña que ya existe. Sembrar es sólo crear lo que falta: si «Barrido» ya está, es
#     del equipo (alguien puede estar llenándola en vivo) y queda `respetada`, sin un solo request.
#   - Si no puede leer qué pestañas tiene el documento, no escribe: no se siembra a ciegas.
#   - No escribe en un Sheets que use Monitoreo para el control. Gonzalo (2 nov 2026): «los enumeradores
#     solo tienen acceso a la base de barrido no la de control». El barrido es un documento propio, el que
#     se comparte con los enumeradores; si el enlace es uno de control, es 409 y no se toca.

.MBS_CLAVES_ID <- c("spreadsheet_id", "spreadsheetId", "url", "enlace")

# Los Sheets que Monitoreo usa para el control: todo id de Google Sheets en su estado (config, fuentes,
# libro de aulas, distribución, rondas publicadas), salvo una fuente con papel `barrido`, que es
# justamente el documento de los enumeradores. Recorre el árbol entero para no depender de dónde lo
# guarde cada perfil: un destino nuevo de Monitoreo queda protegido sin tocar este archivo.
.mbs_documentos_de_control <- function(s) {
  ids <- character(0)
  visitar <- function(x) {
    if (!is.list(x)) return(invisible())
    if (identical(.mtf_txt(x[["role"]] %||% x[["rol"]] %||% x[["papel"]]), "barrido")) return(invisible())
    for (k in intersect(.MBS_CLAVES_ID, names(x))) {
      id <- .monitoreo_extract_spreadsheet_id(.mtf_txt(x[[k]]))
      if (nzchar(id) && (k != "url" || grepl("docs.google.com/spreadsheets", .mtf_txt(x[[k]]), fixed = TRUE))) ids <<- c(ids, id)
    }
    for (v in x) visitar(v)
  }
  for (clave in grep("^monitoreo_", names(s), value = TRUE)) visitar(s[[clave]])
  unique(ids)
}

# Un solo documento de barrido por estudio, con una pestaña por campaña telefónica (decisión de coordinación,
# 2 nov 2026): así no se multiplican los documentos que hay que compartir con los enumeradores. La principal
# conserva los nombres de siempre ("Barrido", "Listas"), que es lo que Monitoreo ya lee; una de acreditación
# por ronda lleva su sufijo ("Barrido egresados-r2") en cada pestaña, porque Status, textos e incidencias
# son de cada campaña.
.mbs_nombres <- function(campaign_id) {
  base <- c(barrido = .MBP_HOJA, informacion = .MBL_HOJA_INFORMACION, incidencias = .MBL_HOJA_INCIDENCIAS,
            listas = .MBL_HOJA_LISTAS)
  if (identical(campaign_id, .MCAMP_TELEFONICA_ID)) return(base)
  stats::setNames(paste(base, sub("^telefonica\\.", "", campaign_id)), names(base))
}

# La pestaña del barrido de una campaña en el documento del estudio (la que lee la supervisión).
.mbs_pestana_de <- function(s, campaign_id) {
  guardada <- .mtf_txt(((s$material_telefonica_sheets %||% list())$pestanas %||% list())[[campaign_id]])
  if (nzchar(guardada)) guardada else .mbs_nombres(campaign_id)[["barrido"]]
}

# Lo que se siembra: encabezados y cuerpo no personal de cada pestaña, en el orden en que se crean.
# `casos` son las filas ya armadas de la base (.mbb_filas_libro); sin ellas van solo el correlativo y el Origen.
.mbs_pestanas <- function(p, nombres = .mbs_nombres(.MCAMP_TELEFONICA_ID), casos = NULL) {
  col <- .mbp_columnas(p)
  cabecera <- setdiff(col$todas, p$sensibles)
  filas <- p$filas
  cuerpo <- matrix("", nrow = filas, ncol = length(cabecera))
  cuerpo[, match(.MBP_COD_PULSO, cabecera)] <- as.character(seq_len(filas))
  if (!is.null(casos)) {
    cuerpo <- vapply(cabecera, function(k) { v <- as.character(casos[[k]]); v[is.na(v)] <- ""; v }, character(nrow(casos)))
    dim(cuerpo) <- c(nrow(casos), length(cabecera))
  } else if (p$reemplazo && "Origen" %in% cabecera && (p$muestra + p$backup) > 0L) {
    origen <- c(rep("Muestra", min(p$muestra, filas)), rep(.MBP_ORIGEN[[2]], max(0L, min(p$backup, filas - p$muestra))))
    cuerpo[seq_along(origen), match("Origen", cabecera)] <- origen
  }
  barrido <- rbind(cabecera, cuerpo)
  dimnames(barrido) <- NULL

  listas <- .mbl_listas(p, list(todas = cabecera))
  alto <- max(vapply(listas, length, 1L))
  tabla_listas <- rbind(names(listas), do.call(cbind, lapply(listas, function(v) c(v, rep("", alto - length(v))))))
  dimnames(tabla_listas) <- NULL
  info <- .mbl_informacion(p)
  protegidas <- vapply(Filter(function(c) isTRUE(c$incluida), col$efectivas), function(c) if (c$protegida) c$nombre else NA_character_, "")
  stats::setNames(list(
    list(valores = barrido, columnas = cabecera, campo = intersect(col$campo, cabecera),
         protegidas = intersect(stats::na.omit(protegidas), cabecera)),
    list(valores = .mbl_informacion_valores(info), info = info),
    list(valores = matrix(.MBL_INCIDENCIAS, nrow = 1L)),
    list(valores = tabla_listas, listas = listas, oculta = TRUE)
  ), unname(nombres[c("barrido", "informacion", "incidencias", "listas")]))
}

.mbs_pide_casos <- function(x) isTRUE(as.logical(unlist(x)[1L]))

# Una hoja nueva de Google nace con 1000 filas y 26 columnas, y escribir fuera de ella es un error.
.mbs_cuadricula <- function(valores) {
  list(rowCount = max(1000L, nrow(valores) + 50L), columnCount = max(26L, ncol(valores)))
}

.mbs_color <- function(hex) {
  v <- strtoi(substring(hex, c(2, 4, 6), c(3, 5, 7)), 16L) / 255
  list(red = v[1], green = v[2], blue = v[3])
}

# Rangos protegidos de las columnas protegidas (corridas contiguas, sin la fila 1) y de toda la fila 1.
.mbs_protecciones <- function(sheet_id, pestana) {
  k <- which(pestana$columnas %in% pestana$protegidas)
  corridas <- split(k, cumsum(c(1L, diff(k) != 1L)))
  rango <- function(...) list(addProtectedRange = list(protectedRange = list(range = c(list(sheetId = sheet_id), list(...)), warningOnly = FALSE)))
  c(list(rango(startRowIndex = 0L, endRowIndex = 1L, startColumnIndex = 0L, endColumnIndex = length(pestana$columnas))),
    lapply(Filter(length, corridas), function(r) rango(startRowIndex = 1L, startColumnIndex = min(r) - 1L, endColumnIndex = max(r))))
}

# Encabezado congelado y en navy, lo del operador en ámbar, los desplegables contra "Listas", el resaltado de
# "Contactar después", el filtro y la protección, según las opciones de la campaña.
.mbs_formato <- function(sheet_id, pestana, listas, hoja_listas = .MBL_HOJA_LISTAS, p) {
  n <- length(pestana$columnas); filas <- nrow(pestana$valores)
  celdas <- function(c0, c1, fondo) list(repeatCell = list(
    range = list(sheetId = sheet_id, startRowIndex = 0L, endRowIndex = 1L, startColumnIndex = c0, endColumnIndex = c1),
    cell = list(userEnteredFormat = list(backgroundColor = .mbs_color(fondo), wrapStrategy = "WRAP",
                                         textFormat = list(bold = TRUE, foregroundColor = .mbs_color("#FFFFFF")))),
    fields = "userEnteredFormat(backgroundColor,textFormat,wrapStrategy)"))
  reqs <- list(
    list(updateSheetProperties = list(properties = list(sheetId = sheet_id, gridProperties = list(frozenRowCount = 1L)),
                                      fields = "gridProperties.frozenRowCount")),
    celdas(0L, n, "#1F3A5F")
  )
  for (k in match(pestana$campo, pestana$columnas)) reqs[[length(reqs) + 1L]] <- celdas(k - 1L, k, "#B7791F")
  letra <- function(i) openxlsx::int2col(i)
  for (v in .mbl_validaciones_lista(p, list(todas = pestana$columnas), listas)) {
    k <- match(v$columna, pestana$columnas)
    rango <- sprintf("=%s!$%s$2:$%s$%d", .monitoreo_sheets_quote_sheet(hoja_listas), letra(v$posicion), letra(v$posicion), v$largo + 1L)
    reqs[[length(reqs) + 1L]] <- list(setDataValidation = list(
      range = list(sheetId = sheet_id, startRowIndex = 1L, endRowIndex = filas, startColumnIndex = k - 1L, endColumnIndex = k),
      rule = list(condition = list(type = "ONE_OF_RANGE", values = list(list(userEnteredValue = rango))),
                  showCustomUi = TRUE, strict = FALSE)))
  }
  regla <- .mbl_formula_contactar(p, pestana$columnas)
  if (!is.null(regla)) {
    reqs[[length(reqs) + 1L]] <- list(addConditionalFormatRule = list(index = 0L, rule = list(
      ranges = list(list(sheetId = sheet_id, startRowIndex = 1L, endRowIndex = filas, startColumnIndex = 0L, endColumnIndex = n)),
      booleanRule = list(condition = list(type = "CUSTOM_FORMULA", values = list(list(userEnteredValue = paste0("=", regla)))),
                         format = list(backgroundColor = .mbs_color(.MBL_COLOR_CONTACTAR))))))
  }
  if (isTRUE(p$opciones$filtro)) {
    reqs[[length(reqs) + 1L]] <- list(setBasicFilter = list(filter = list(
      range = list(sheetId = sheet_id, startRowIndex = 0L, endRowIndex = filas, startColumnIndex = 0L, endColumnIndex = n))))
  }
  if (isTRUE(p$opciones$proteger)) reqs <- c(reqs, .mbs_protecciones(sheet_id, pestana))
  reqs
}

# Información: rótulos en negrita, el enlace de la encuesta como hipervínculo y la hoja entera protegida.
.mbs_formato_informacion <- function(sheet_id, pestana) {
  info <- pestana$info
  n_campos <- nrow(info$campos)
  negrita <- function(r0, r1) list(repeatCell = list(
    range = list(sheetId = sheet_id, startRowIndex = r0, endRowIndex = r1, startColumnIndex = 0L, endColumnIndex = 1L),
    cell = list(userEnteredFormat = list(textFormat = list(bold = TRUE))), fields = "userEnteredFormat.textFormat.bold"))
  reqs <- list(
    negrita(0L, n_campos),
    list(repeatCell = list(
      range = list(sheetId = sheet_id, startRowIndex = info$fila_tabla - 1L, endRowIndex = info$fila_tabla, startColumnIndex = 0L, endColumnIndex = 2L),
      cell = list(userEnteredFormat = list(textFormat = list(bold = TRUE))), fields = "userEnteredFormat.textFormat.bold")),
    list(repeatCell = list(
      range = list(sheetId = sheet_id, startRowIndex = 0L, startColumnIndex = 1L, endColumnIndex = 2L),
      cell = list(userEnteredFormat = list(wrapStrategy = "WRAP", verticalAlignment = "TOP")),
      fields = "userEnteredFormat(wrapStrategy,verticalAlignment)")),
    list(updateDimensionProperties = list(range = list(sheetId = sheet_id, dimension = "COLUMNS", startIndex = 1L, endIndex = 2L),
                                          properties = list(pixelSize = 560L), fields = "pixelSize"))
  )
  k <- match("enlace_encuesta", info$campos$clave)
  enlace <- info$campos$valor[[k]]
  if (.mbl_es_enlace(enlace)) {
    reqs[[length(reqs) + 1L]] <- list(repeatCell = list(
      range = list(sheetId = sheet_id, startRowIndex = k - 1L, endRowIndex = k, startColumnIndex = 1L, endColumnIndex = 2L),
      cell = list(userEnteredFormat = list(textFormat = list(link = list(uri = enlace)))), fields = "userEnteredFormat.textFormat.link"))
  }
  c(reqs, list(list(addProtectedRange = list(protectedRange = list(range = list(sheetId = sheet_id), warningOnly = FALSE)))))
}

# Incidencias: encabezado congelado y la fecha validada.
.mbs_formato_incidencias <- function(sheet_id) {
  k <- match("Fecha", .MBL_INCIDENCIAS)
  list(
    list(updateSheetProperties = list(properties = list(sheetId = sheet_id, gridProperties = list(frozenRowCount = 1L)),
                                      fields = "gridProperties.frozenRowCount")),
    list(repeatCell = list(range = list(sheetId = sheet_id, startRowIndex = 0L, endRowIndex = 1L),
                           cell = list(userEnteredFormat = list(textFormat = list(bold = TRUE))), fields = "userEnteredFormat.textFormat.bold")),
    list(setDataValidation = list(
      range = list(sheetId = sheet_id, startRowIndex = 1L, endRowIndex = .MBL_INCIDENCIAS_FILAS + 1L, startColumnIndex = k - 1L, endColumnIndex = k),
      rule = list(condition = list(type = "DATE_IS_VALID"), strict = TRUE)))
  )
}

#' Siembra la base de barrido en el Sheets del estudio con la configuración de la campaña telefónica.
#'
#' Crea sólo las pestañas que faltan ("Barrido", "Información", "Incidencias" y "Listas", oculta); una que
#' existe queda `respetada`. Devuelve la URL y qué le pasó a cada pestaña. Con `con_casos`, "Barrido" nace con
#' los casos y su operador, y ese reparto queda como el que está en uso.
#' @keywords internal
collection_telefonica_sheets_sembrar <- function(sid, campaign_id = NULL, enlace = NULL, con_casos = FALSE) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtrv_config(sid, s, hit$entry)
  .mba_frenar_escritura(s, "Para construir uno propio, primero deja de usarlo en Entrega al equipo.")
  id <- .monitoreo_extract_spreadsheet_id(.mtf_txt(enlace))
  del_estudio <- .mtf_txt((s$material_telefonica_sheets %||% list())$spreadsheet_id)
  if (!nzchar(id)) id <- del_estudio  # vacío: el documento que el estudio ya tiene
  if (!nzchar(id)) {
    stop_api(422, "E_COLLECTION_BARRIDO_SHEETS_SIN_ENLACE",
             "Pega el enlace del Sheets del estudio: ahí se construye la base de barrido.")
  }
  if (nzchar(del_estudio) && !identical(id, del_estudio)) {
    stop_api(409, "E_COLLECTION_BARRIDO_SHEETS_OTRO_DOCUMENTO",
             "El estudio ya tiene su documento de barrido: cada campaña telefónica es una pestaña de ese mismo Sheets. Deja el enlace vacío para usarlo.",
             details = list(spreadsheet_id = id, del_estudio = del_estudio))
  }
  if (id %in% .mbs_documentos_de_control(s)) {
    stop_api(409, "E_COLLECTION_BARRIDO_SHEETS_ES_CONTROL",
             "Ese Sheets lo usa Monitoreo para el control. El barrido va en un documento propio, el que se comparte con los enumeradores: crea uno nuevo y pega su enlace.",
             details = list(spreadsheet_id = id))
  }
  casos <- cfg$muestra + cfg$backup
  p <- .mtel_parametros(cfg, hit$entry$name, if (casos > 0L) casos else 2000L)
  p$muestra <- cfg$muestra; p$backup <- cfg$backup
  nombres <- .mbs_nombres(hit$entry$id)
  # Los casos se arman antes de hablar con Google: si la base tiene un problema, no queda un Sheets a medias.
  armado <- if (.mbs_pide_casos(con_casos)) .mbb_casos_de_campana(sid, s, hit, cfg)
  if (!is.null(armado)) p <- armado$p
  pestanas <- .mbs_pestanas(p, nombres, armado$casos$df)

  google <- function(expr) tryCatch(expr, error = function(e) {
    if (inherits(e, "api_error")) stop(e)  # conserva su código (ver errors.R)
    stop_api(502, "E_COLLECTION_BARRIDO_SHEETS_GOOGLE",
             sprintf("Google Sheets no respondió como se esperaba: %s", conditionMessage(e)))
  })
  # Sin saber qué hay, no se escribe nada.
  existentes <- names(google(.monitoreo_sheets_tab_map(.monitoreo_sheets_metadata(id))))
  faltan <- setdiff(names(pestanas), existentes)
  if (length(faltan)) {
    google(.monitoreo_sheets_batch_update(id, lapply(faltan, function(h) {
      list(addSheet = list(properties = c(list(title = h, gridProperties = .mbs_cuadricula(pestanas[[h]]$valores)),
                                          if (isTRUE(pestanas[[h]]$oculta)) list(hidden = TRUE))))
    })))
    mapa <- google(.monitoreo_sheets_tab_map(.monitoreo_sheets_metadata(id)))
    google(.monitoreo_google_api(
      paste0(.monitoreo_sheets_api_base(id), "/values:batchUpdate"), method = "POST",
      body = list(valueInputOption = "RAW", data = lapply(faltan, function(h) list(
        range = .monitoreo_sheets_quote_sheet(h), majorDimension = "ROWS",
        values = lapply(seq_len(nrow(pestanas[[h]]$valores)), function(i) as.list(pestanas[[h]]$valores[i, ])))))
    ))
    formato <- c(
      if (nombres[["barrido"]] %in% faltan) {
        .mbs_formato(mapa[[nombres[["barrido"]]]]$sheet_id, pestanas[[nombres[["barrido"]]]], pestanas[[nombres[["listas"]]]]$listas,
                     nombres[["listas"]], p)
      },
      if (nombres[["informacion"]] %in% faltan) .mbs_formato_informacion(mapa[[nombres[["informacion"]]]]$sheet_id, pestanas[[nombres[["informacion"]]]]),
      if (nombres[["incidencias"]] %in% faltan) .mbs_formato_incidencias(mapa[[nombres[["incidencias"]]]]$sheet_id)
    )
    if (length(formato)) google(.monitoreo_sheets_batch_update(id, formato))
  }
  # Se recuerda qué documento es el barrido: la base de supervisión trae de él nombre y teléfono por fórmula
  # (collection_supervision_sheets.R) y nunca se arma en él. Sólo el id: ningún dato del listado.
  previo <- s$material_telefonica_sheets %||% list()
  pestanas_de <- previo$pestanas %||% list()
  pestanas_de[[hit$entry$id]] <- nombres[["barrido"]]
  # Con qué forma se creó la pestaña: si después cambia la base, la campaña dice en qué difiere (.mtel_barrido_diferencia).
  if (nombres[["barrido"]] %in% faltan) {
    hoja <- pestanas[[nombres[["barrido"]]]]
    previo$forma <- previo$forma %||% list()
    previo$forma[[hit$entry$id]] <- list(spreadsheet_id = id, columnas = as.list(hoja$columnas),
                                         filas = as.integer(nrow(hoja$valores) - 1L), ronda = .mtrv_ronda(s, hit$entry$id),
                                         base = if (!is.null(armado)) .mtel_huella_de_la_base(s, hit$entry$id))
  }
  # Lo demás que se recuerde del documento (la carpeta de Drive donde se creó) se conserva.
  previo[c("campaign_id", "spreadsheet_id", "pestanas", "actualizado_en")] <- list(
    previo$campaign_id %||% hit$entry$id, id, pestanas_de, .collection_now_iso())
  session_set(sid, "material_telefonica_sheets", previo)
  casos_escritos <- !is.null(armado) && nombres[["barrido"]] %in% faltan
  if (casos_escritos) {
    .mtrv_descargado(sid, hit$entry$id, armado$casos$reparto)
    .mten_registrar(sid, hit$entry$id, armado$casos, p$llave)
  }
  list(
    ok = TRUE, campaign_id = hit$entry$id, spreadsheet_id = id, casos_escritos = casos_escritos,
    url = sprintf("https://docs.google.com/spreadsheets/d/%s/edit", id),
    hojas = lapply(names(pestanas), function(h) list(
      hoja = h, accion = if (h %in% faltan) "sembrada" else "respetada",
      filas = if (h %in% faltan) as.integer(nrow(pestanas[[h]]$valores) - 1L) else 0L)),
    pestana = nombres[["barrido"]],
    columnas = as.list(pestanas[[nombres[["barrido"]]]]$columnas),
    sin_sensibles = as.list(p$sensibles)
  )
}

#' "Generar y subir a Drive" (ADR 0155 §3, etapa 7): crea el libro de barrido como Sheets nuevo en la carpeta del
#' estudio en Drive y lo siembra con lo de siempre.
#'
#' Si el estudio ya tiene su documento (creado aquí o pegado), "Volver a generar" sólo siembra lo que falte en él: no
#' crea otro y no borra nada. La carpeta lleva el nombre del estudio de la Ficha y se recuerda junto al documento.
#'
#' El documento se guarda apenas existe, antes del traslado a la carpeta (`traslado_pendiente`): si el traslado o la
#' siembra fallan, el siguiente intento retoma ese mismo documento, lo mueve y lo completa. La pestaña vacía con la que
#' nace (`hoja_inicial`) se quita después de la primera siembra completa.
#' @keywords internal
collection_telefonica_sheets_generar <- function(sid, campaign_id = NULL, con_casos = FALSE) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  .mba_frenar_escritura(s, "Para construir uno propio, primero deja de usarlo en Entrega al equipo.")
  # Un problema de la base se dice antes de crear el documento en Drive.
  if (.mbs_pide_casos(con_casos)) .mbb_casos_de_campana(sid, s, hit, .mtrv_config(sid, s, hit$entry))
  previo <- s$material_telefonica_sheets %||% list()
  id <- .mtf_txt(previo$spreadsheet_id)
  creado <- FALSE
  token <- NULL
  if (!nzchar(id)) {
    token <- .cdr_token_operativo("el libro de barrido")
    carpeta <- .cdr_carpeta_del_estudio(s, token, recordada = previo$carpeta)
    doc <- .cdr_sheets_crear(sprintf("Libro de barrido (%s)", carpeta$nombre), token)
    previo[c("spreadsheet_id", "carpeta", "creado_en_drive", "traslado_pendiente", "hoja_inicial")] <- list(
      doc$spreadsheet_id, carpeta, .collection_now_iso(), TRUE, doc$hoja_inicial)
    session_set(sid, "material_telefonica_sheets", previo)
    id <- doc$spreadsheet_id
    creado <- TRUE
  }
  if (isTRUE(previo$traslado_pendiente)) {
    .cdr_mover_a_carpeta(id, previo$carpeta$id, token %||% .cdr_token_operativo("el libro de barrido"))
    .mbs_drive_olvidar(sid, "traslado_pendiente")
  }
  r <- collection_telefonica_sheets_sembrar(sid, hit$entry$id, con_casos = con_casos)
  inicial <- session_get(sid)$material_telefonica_sheets$hoja_inicial
  avisos <- list()
  if (!is.null(inicial)) {
    avisos <- .cdr_sheets_quitar_hoja_inicial(id, inicial)
    .mbs_drive_olvidar(sid, "hoja_inicial")
  }
  c(r, list(creado = creado, carpeta = session_get(sid)$material_telefonica_sheets$carpeta %||% NULL, avisos = avisos))
}

.mbs_drive_olvidar <- function(sid, clave) {
  m <- session_get(sid)$material_telefonica_sheets %||% list()
  m[[clave]] <- NULL
  session_set(sid, "material_telefonica_sheets", m)
}
