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
#   - Los titulares se reparten entre los operadores por cuota (collection_barrido_reparto.R, etapa 5):
#     la cuota de cada caso es el valor de la variable de cuota en el marco, cruzado por id; cuántos casos
#     recibe cada operador sale de su carga y cuáles de una selección aleatoria con la semilla del reparto.
#     El respaldo va sin responsable: se asigna cuando la muestra de su estrato se agota.
#   - Sin reemplazo en la campaña, la plantilla no tiene Origen: sólo van los titulares y la
#     respuesta dice cuántos casos de respaldo quedaron fuera.
#   - Las filas van en el orden que pide la campaña (por código, por responsable o por un estrato, y
#     después por código); "Cod pulso" queda con su caso, no se renumera al ordenar.
#   - Las hojas, el orden de columnas y las opciones son los del libro (collection_barrido_libro.R).
#   - El archivo es un entregable (ADR 0133); el .pulso no guarda nada nuevo.
#   - Si la ronda en curso tiene base del cliente (collection_telefonica_base_cliente.R, ADR 0156), los casos salen
#     de ella y no de la selección: muestra y respaldo por su columna Origen, la cuota por la llave del caso. Si la
#     ronda declara una base que no está en el proyecto o con filas que no pueden ir al libro, se dice con la causa;
#     no se vuelve a la selección en silencio.

COLLECTION_BARRIDO_BASE_VERSION <- "barrido_telefonico_base/v1"

# La corrida de Cálculo que alimenta la base: la única con listado, o la del componente telefónico.
.mbb_corrida <- function(s, componente_id = NULL) {
  g <- .cm_general_estado(s$calc_muestra_general)
  con_listado <- Filter(function(c) is.list(c) && is.data.frame(c$unidades) && nrow(c$unidades) > 0L, g$corridas)
  if (!length(con_listado)) {
    stop_api(409, "E_COLLECTION_BARRIDO_SIN_SELECCION",
             "Faltan los casos del barrido: sube la base del cliente en Preparación › Casos o corre la selección de Cálculo de muestra.")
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
             else "Faltan los casos del barrido: sube la base del cliente en Preparación › Casos o corre la selección de Cálculo de muestra.",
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
  cfg <- .mtrv_config(sid, s, hit$entry)
  fuente <- tryCatch(.mtbc_fuente(s, hit$entry$id), api_error = function(e) e)
  if (!is.null(fuente) && !inherits(fuente, "api_error")) {
    return(c(list(ok = TRUE, disponible = TRUE, origen_casos = "base_cliente", ronda = fuente$ronda,
                  componente_id = NA_character_, semilla = NA_integer_, sorteado_at = NA_character_),
             .mtbc_conteo(fuente, cfg)))
  }
  sel <- if (inherits(fuente, "api_error")) fuente else tryCatch(.mbb_corrida(s), api_error = function(e) e)
  if (inherits(sel, "api_error")) {
    return(list(ok = TRUE, disponible = FALSE, codigo = sel$code, motivo = conditionMessage(sel)))
  }
  c(list(ok = TRUE, disponible = TRUE, origen_casos = "seleccion", componente_id = sel$id,
         semilla = sel$corrida$corrida$semilla, sorteado_at = sel$corrida$sorteado_at %||% NA_character_),
    .mbb_conteo(cfg, sel$corrida))
}

# El marco de la selección, leído y comprobado: el mismo archivo y el mismo hash con que se seleccionó.
.mbb_marco <- function(sid, sel) {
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
  list(datos = datos, columnas = columnas)
}

# Los casos de muestra con su cuota: el valor de la variable de cuota en el marco, cruzado por id (nunca por
# posición). Sin variable, todos en la única cuota y sin leer el marco. Un valor vacío es la cuota "Sin dato".
.mbb_muestra_con_cuota <- function(sel, variable, marco = NULL) {
  u <- sel$corrida$unidades
  ids <- u$id[u$estado == "titular"]
  if (!nzchar(variable)) return(data.frame(id = ids, cuota = rep(.MBR_UNA_CUOTA, length(ids)), stringsAsFactors = FALSE))
  col <- .mbb_columna_marco(names(marco$datos), variable)
  if (is.na(col)) {
    stop_api(422, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE",
             sprintf("Falta la columna \"%s\", la variable de cuota, en la base de contactos de Cálculo de muestra.", variable),
             details = list(faltantes = list(variable), columnas_marco = as.list(names(marco$datos))))
  }
  fila <- match(ids, .cm_general_texto(marco$datos[[marco$columnas$id]]))
  if (anyNA(fila)) {
    stop_api(409, "E_COLLECTION_BARRIDO_MARCO_CAMBIO",
             "La base de contactos cambió desde la selección de Cálculo de muestra: vuelve a correr la selección.",
             details = list(ids = as.list(utils::head(ids[is.na(fila)], 20L))))
  }
  cuota <- .cm_general_texto(marco$datos[[col]][fila])
  cuota[is.na(cuota) | !nzchar(cuota)] <- .MBR_SIN_DATO
  data.frame(id = ids, cuota = cuota, stringsAsFactors = FALSE)
}

# El reparto de la campaña sobre unos casos de muestra con su cuota (data.frame id, cuota), vengan de la selección
# o de la base del cliente. Con un reparto en uso (collection_telefonica_reparto_vigente.R), cada caso conserva al suyo.
.mbb_repartir <- function(casos, cfg) {
  a <- cfg$asignacion
  if (!is.null(cfg$reparto_vigente)) {
    return(.mtrv_repartir(casos, .mbr_operadores_efectivos(a, cfg$responsables), a$carga, a$semilla, cfg$reparto_vigente,
                          .mbp_textos(cfg$responsables)))
  }
  .mbr_repartir(casos, .mbr_operadores_efectivos(a, cfg$responsables), a$carga, a$semilla)
}

# El reparto de la campaña sobre la selección: lo usan la base (Responsable) y el GET de la config (resumen).
.mbb_reparto <- function(sel, cfg, marco = NULL) {
  .mbb_repartir(.mbb_muestra_con_cuota(sel, cfg$asignacion$variable_cuota, marco), cfg)
}

# El resumen del reparto para el GET de la configuración, sobre los mismos casos que tomaría la base: la base del
# cliente de la ronda en curso o la selección con el mismo `componente_id`. Sin casos (sin selección, con más de
# una sin componente, con el marco cambiado o con la base del cliente con problemas) se dice con la causa que daría
# la base.
.mbb_reparto_publico <- function(sid, s, cfg, componente_id = NULL, campaign_id = NULL) {
  r <- tryCatch({
    fuente <- if (is.null(campaign_id)) NULL else .mtbc_fuente(s, campaign_id)
    if (!is.null(fuente)) {
      .mbb_repartir(.mtbc_muestra_con_cuota(fuente, cfg), cfg)
    } else {
      sel <- .mbb_corrida(s, componente_id)
      .mbb_reparto(sel, cfg, if (nzchar(cfg$asignacion$variable_cuota)) .mbb_marco(sid, sel))
    }
  }, api_error = function(e) e)
  if (inherits(r, "api_error")) return(.mbr_no_disponible(conditionMessage(r)))
  .mbr_publico(r, cfg$asignacion, cfg$responsables)
}

# Los casos con su identidad leída del marco, en el orden del libro: muestra por estrato y orden del
# sorteo; después el respaldo por estrato y en el orden en que se libera.
.mbb_casos <- function(sid, sel, p, cfg) {
  marco <- .mbb_marco(sid, sel)
  datos <- marco$datos
  columnas <- marco$columnas
  # Columnas que pide el libro, buscadas en el marco por nombre: las incluidas y el estrato por el que se
  # ordenan las filas aunque el analista lo haya sacado de la hoja.
  col <- .mbp_columnas(p)
  origen <- .mbb_columnas_pedidas(p, col, names(datos), "la base de contactos de Cálculo de muestra")
  pedidas <- names(origen)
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
  reparto <- .mbb_reparto(sel, cfg, marco)
  responsable <- rep(NA_character_, nrow(u))
  responsable[titular] <- reparto$responsable[match(u$id[titular], reparto$ids)]

  valores <- stats::setNames(lapply(origen, texto), pedidas)
  armado <- .mbb_filas_libro(p, col, valores, if (is.na(nombre_col)) NULL else texto(nombre_col), titular, responsable,
                             .mten_codigos(u$id, cfg$numeracion))
  list(df = armado$df, unidades = u[armado$orden, , drop = FALSE], columnas = col, nombre_en_marco = !is.na(nombre_col),
       estrato_col = columnas$estrato, reparto = reparto)
}

# Las columnas que pide el libro, buscadas por nombre en la fuente de los casos (`donde`): las incluidas y el
# estrato por el que se ordenan las filas aunque el analista lo haya sacado de la hoja. Devuelve nombre del libro ->
# columna de la fuente; si falta una, 422 con la columna.
.mbb_columnas_pedidas <- function(p, col, nombres, donde) {
  pedidas <- intersect(c(p$llave, paste("Teléfono", seq_len(p$telefonos)), p$estratos), c(col$todas, p$opciones$ordenar_por))
  origen <- stats::setNames(vapply(pedidas, function(x) .mbb_columna_marco(nombres, x), ""), pedidas)
  faltan <- pedidas[is.na(origen)]
  if (length(faltan)) {
    stop_api(422, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE",
             sprintf("Falta la columna \"%s\" en %s.", faltan[[1]], donde),
             details = list(faltantes = as.list(faltan), columnas_marco = as.list(nombres)))
  }
  origen
}

# Las filas del libro: las columnas de la hoja, "Cod pulso" con su caso, la identidad pedida, Origen y Responsable,
# en el orden que pide la campaña. `cod` es el "Cod pulso" de cada caso (collection_telefonica_entrega.R). Lo comparten la selección de Cálculo y la base del cliente.
.mbb_filas_libro <- function(p, col, valores, nombre, titular, responsable, cod = seq_along(titular)) {
  n <- length(titular)
  df <- as.data.frame(stats::setNames(rep(list(rep(NA_character_, n)), length(col$todas)), col$todas),
                      check.names = FALSE, stringsAsFactors = FALSE)
  df[[.MBP_COD_PULSO]] <- cod
  for (k in intersect(names(valores), col$todas)) df[[k]] <- valores[[k]]
  if (!is.null(nombre)) df[["Nombre"]] <- nombre
  if (p$reemplazo) df[["Origen"]] <- ifelse(titular, .MBP_ORIGEN[[1]], .MBP_ORIGEN[[2]])
  df[["Responsable"]] <- responsable
  orden_por <- p$opciones$ordenar_por
  clave <- if (identical(orden_por, "responsable")) responsable else if (orden_por %in% p$estratos) valores[[orden_por]] else NULL
  ord <- .mbl_orden_filas(df[[.MBP_COD_PULSO]], clave)
  list(df = df[ord, , drop = FALSE], orden = ord)
}

# Los casos de la campaña con su operador, listos para el libro: de la base del cliente de la ronda en curso o, sin
# ella, de la selección de Cálculo de muestra. Lo comparten el Excel de la base y el Sheets creado con los casos.
.mbb_casos_de_campana <- function(sid, s, hit, cfg, componente_id = NULL) {
  fuente <- .mtbc_fuente(s, hit$entry$id)
  if (!is.null(fuente)) {
    conteo <- .mtbc_conteo(fuente, cfg)
    p <- .mtel_parametros(cfg, hit$entry$name, max(1L, conteo$casos))
    casos <- .mtbc_casos(fuente, p, cfg)
    sello <- list(origen_casos = "base_cliente", ronda = as.character(fuente$ronda), seleccion = "", componente = "",
                  semilla = "", seleccionado = .mtf_txt(fuente$resumen$leida_en), marco_hash = .mtf_txt(fuente$resumen$huella))
    extra <- list(origen_casos = "base_cliente", ronda = fuente$ronda, componente_id = NA_character_, semilla = NA_integer_)
  } else {
    sel <- .mbb_corrida(s, componente_id)
    conteo <- .mbb_conteo(cfg, sel$corrida)
    p <- .mtel_parametros(cfg, hit$entry$name, max(1L, conteo$casos))
    casos <- .mbb_casos(sid, sel, p, cfg)
    cr <- sel$corrida$corrida
    sello <- list(origen_casos = "seleccion", ronda = "", seleccion = .mtf_txt(cr$run_id), componente = sel$id,
                  semilla = format(cr$semilla, scientific = FALSE), seleccionado = .mtf_txt(sel$corrida$sorteado_at),
                  marco_hash = .mtf_txt(cr$marco_hash))
    extra <- list(origen_casos = "seleccion", componente_id = sel$id, semilla = cr$semilla)
  }
  list(p = p, casos = casos, conteo = conteo, sello = sello, extra = extra)
}

#' La base de barrido llena con la selección de Cálculo de muestra o la base del cliente. Registra el archivo como
#' entregable, devuelve su `file_id` y deja su reparto como el que está en uso.
#' @keywords internal
collection_telefonica_base_barrido <- function(sid, campaign_id = NULL, componente_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtrv_config(sid, s, hit$entry)
  a <- .mbb_casos_de_campana(sid, s, hit, cfg, componente_id)
  casos <- a$casos
  path <- .mbb_libro(a$p, casos, a$sello, a$conteo, cfg$asignacion)
  meta <- entregable_registrar(sid, path, "base_barrido")
  .mtrv_descargado(sid, hit$entry$id, casos$reparto)
  .mten_registrar(sid, hit$entry$id, casos, a$p$llave)
  entregable_respuesta(c(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                              version = COLLECTION_BARRIDO_BASE_VERSION, columnas = as.list(casos$columnas$todas),
                              sensibles = as.list(a$p$sensibles), nombre_en_marco = casos$nombre_en_marco,
                              reparto = .mbr_publico(casos$reparto, cfg$asignacion, cfg$responsables)),
                         a$extra, a$conteo), meta)
}

# El libro con los casos: los mismos constructores de la plantilla, con el sello de su origen en Control (la
# selección de Cálculo o la base del cliente de la ronda).
.mbb_libro <- function(p, casos, sello, conteo, asignacion) {
  p$filas <- nrow(casos$df)
  control <- data.frame(
    clave = c("plantilla", "base", "estudio", "llave", "estratos", "sensibles", "filas", "generado",
              "seleccion", "componente", "semilla", "seleccionado", "marco_hash", "muestra", "respaldo", "respaldo_fuera",
              "ordenar_por", "reparto_variable_cuota", "reparto_semilla", "origen_casos", "ronda"),
    valor = c(COLLECTION_BARRIDO_PLANTILLA_VERSION, COLLECTION_BARRIDO_BASE_VERSION, p$estudio, p$llave,
              paste(p$estratos, collapse = " | "), paste(p$sensibles, collapse = " | "), as.character(p$filas),
              format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), sello$seleccion, sello$componente,
              sello$semilla, sello$seleccionado, sello$marco_hash,
              as.character(conteo$muestra), as.character(conteo$respaldo), as.character(conteo$respaldo_fuera),
              p$opciones$ordenar_por, asignacion$variable_cuota, format(asignacion$semilla, scientific = FALSE),
              sello$origen_casos, sello$ronda))
  .mbl_libro_xlsx(p, casos$columnas, casos$df, control)
}
