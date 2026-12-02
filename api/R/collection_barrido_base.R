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
#   - Las filas van en el orden que pide la campaña (por código, por responsable o por un estrato, y
#     después por código); "Cod pulso" queda con su caso, no se renumera al ordenar.
#   - Las hojas, el orden de columnas y las opciones son los del libro (collection_barrido_libro.R).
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
  # Columnas que pide el libro, buscadas en el marco por nombre: las incluidas y el estrato por el que se
  # ordenan las filas aunque el analista lo haya sacado de la hoja.
  col <- .mbp_columnas(p)
  orden_por <- p$opciones$ordenar_por
  pedidas <- intersect(c(p$llave, paste("Teléfono", seq_len(p$telefonos)), p$estratos), c(col$todas, orden_por))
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

  df <- as.data.frame(stats::setNames(rep(list(rep(NA_character_, nrow(u))), length(col$todas)), col$todas),
                      check.names = FALSE, stringsAsFactors = FALSE)
  df[[.MBP_COD_PULSO]] <- seq_len(nrow(u))
  valores <- stats::setNames(lapply(origen, texto), pedidas)
  for (k in intersect(pedidas, col$todas)) df[[k]] <- valores[[k]]
  if (!is.na(nombre_col)) df[["Nombre"]] <- texto(nombre_col)
  if (p$reemplazo) df[["Origen"]] <- ifelse(titular, .MBP_ORIGEN[[1]], .MBP_ORIGEN[[2]])
  df[["Responsable"]] <- responsable
  clave <- if (identical(orden_por, "responsable")) responsable else if (orden_por %in% p$estratos) valores[[orden_por]] else NULL
  ord <- .mbl_orden_filas(df[[.MBP_COD_PULSO]], clave)
  list(df = df[ord, , drop = FALSE], unidades = u[ord, , drop = FALSE], columnas = col, nombre_en_marco = !is.na(nombre_col),
       estrato_col = columnas$estrato)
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
  p <- .mtel_parametros(cfg, hit$entry$name, max(1L, conteo$casos))
  casos <- .mbb_casos(sid, sel, p)
  path <- .mbb_libro(p, casos, sel, conteo)
  meta <- entregable_registrar(sid, path, "base_barrido")
  entregable_respuesta(c(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                              version = COLLECTION_BARRIDO_BASE_VERSION, columnas = as.list(casos$columnas$todas),
                              sensibles = as.list(p$sensibles), componente_id = sel$id,
                              semilla = sel$corrida$corrida$semilla, nombre_en_marco = casos$nombre_en_marco),
                         conteo), meta)
}

# El libro con los casos: los mismos constructores de la plantilla, con el sello de la selección en Control.
.mbb_libro <- function(p, casos, sel, conteo) {
  cr <- sel$corrida$corrida
  p$filas <- nrow(casos$df)
  control <- data.frame(
    clave = c("plantilla", "base", "estudio", "llave", "estratos", "sensibles", "filas", "generado",
              "seleccion", "componente", "semilla", "seleccionado", "marco_hash", "muestra", "respaldo", "respaldo_fuera",
              "ordenar_por"),
    valor = c(COLLECTION_BARRIDO_PLANTILLA_VERSION, COLLECTION_BARRIDO_BASE_VERSION, p$estudio, p$llave,
              paste(p$estratos, collapse = " | "), paste(p$sensibles, collapse = " | "), as.character(p$filas),
              format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), .mtf_txt(cr$run_id), sel$id,
              format(cr$semilla, scientific = FALSE), .mtf_txt(sel$corrida$sorteado_at), .mtf_txt(cr$marco_hash),
              as.character(conteo$muestra), as.character(conteo$respaldo), as.character(conteo$respaldo_fuera),
              p$opciones$ordenar_por))
  .mbl_libro_xlsx(p, casos$columnas, casos$df, control)
}
