# collection_telefonica_base_cliente_columnas.R — qué columnas pide la base del cliente de una campaña telefónica y
# cómo se emparejan con las del Excel que manda el cliente (pedido de Gonzalo, 2026-12-10: "el programa podría
# decirte qué columnas necesita primero" y no obligar a renombrar el Excel a mano).
#
# Las columnas que pide la campaña salen de su configuración: la llave del caso, Origen solo si la campaña usa
# respaldo (reemplazo desde el respaldo), Nombre, los teléfonos y los estratos. Sin respaldo, Origen no se pide: un
# Excel sin esa columna se lee entero como muestra y el resumen lo dice (`origen_supuesto`).
#
# El emparejamiento se pide antes de leer: `POST .../base-cliente/columnas` lee solo los encabezados del Excel subido
# y devuelve, por cada columna pedida, la del Excel que tiene su nombre o una sugerencia. Si falta una obligatoria, la
# pantalla pide elegirla y vuelve a subir el Excel con `columnas` (columna pedida -> columna del Excel). Lo
# emparejado se aplica renombrando las columnas del Excel antes de leerlo: la base guardada queda con los nombres de
# la campaña y el libro de barrido la lee sin cambios. El Excel nunca se empareja por posición.

# La campaña llama desde el respaldo: sin reemplazo no hay respaldo que llamar y Origen no se pide.
.mtbc_usa_respaldo <- function(cfg) isTRUE(cfg$reemplazo)

.mtbc_pedida <- function(columna, rol, obligatoria, para) {
  list(columna = columna, rol = rol, obligatoria = isTRUE(obligatoria), para = para)
}

# Las columnas que pide la campaña, en el orden del formato.
.mtbc_columnas_pedidas <- function(cfg) {
  telefonos <- paste("Teléfono", seq_len(max(1L, as.integer(cfg$telefonos %||% 1L))))
  c(
    list(.mtbc_pedida(cfg$llave, "llave", TRUE, "Identifica cada caso; no se repite.")),
    if (.mtbc_usa_respaldo(cfg)) {
      list(.mtbc_pedida(.MTBC_ORIGEN, "origen", TRUE, "Dice si el caso es de muestra o de respaldo."))
    },
    list(.mtbc_pedida("Nombre", "nombre", FALSE, "El nombre que ve el operador al llamar.")),
    lapply(seq_along(telefonos), function(i) {
      .mtbc_pedida(telefonos[[i]], "telefono", i == 1L, if (i == 1L) "El número al que se llama primero." else "Otro número del caso.")
    }),
    lapply(.mbp_textos(cfg$estratos), function(e) .mtbc_pedida(e, "estrato", FALSE, "Estrato de la campaña."))
  )
}

# La columna del Excel que ya trae el nombre pedido, o NA.
.mtbc_encontrada <- function(nombres, pedida) .mbb_columna_marco(nombres, pedida$columna)

# Una columna del Excel con cara de lo pedido, entre las que no tienen ya dueño. NA si ninguna.
.mtbc_sugerida <- function(nombres, pedida, libres) {
  clave <- .mbb_clave_col(libres)
  patron <- switch(pedida$rol,
    llave = "^(codigo|cod|id|llave|clave)",
    origen = "^(origen|tipo|muestrarespaldo|titular)",
    nombre = "^(nombre|nombres|nombrecompleto|apellidosynombres|nombresyapellidos)$",
    telefono = "(telefono|celular|movil|fono|numero)",
    NA_character_)
  if (is.na(patron)) return(NA_character_)
  hay <- grepl(patron, clave)
  if (identical(pedida$rol, "llave")) hay <- hay & !grepl("telefono", clave)
  if (any(hay)) libres[which(hay)[[1L]]] else NA_character_
}

# Por cada columna pedida: la del Excel que la trae por nombre (`encontrada`) o una sugerencia (`sugerida`).
.mtbc_emparejar <- function(nombres, cfg) {
  pedidas <- .mtbc_columnas_pedidas(cfg)
  encontradas <- vapply(pedidas, function(p) .mtbc_encontrada(nombres, p), "")
  libres <- setdiff(nombres, encontradas[!is.na(encontradas)])
  # En orden y con un bucle: una columna sugerida para una pedida deja de estar libre para las siguientes.
  out <- vector("list", length(pedidas))
  for (i in seq_along(pedidas)) {
    p <- pedidas[[i]]
    sugerida <- NA_character_
    if (is.na(encontradas[[i]])) {
      sugerida <- .mtbc_sugerida(nombres, p, libres)
      if (!is.na(sugerida)) libres <- setdiff(libres, sugerida)
    }
    out[[i]] <- c(p, list(encontrada = if (is.na(encontradas[[i]])) NULL else encontradas[[i]],
                          sugerida = if (is.na(sugerida)) NULL else sugerida))
  }
  out
}

.mtbc_columnas_invalidas <- function(mensaje, details = NULL) {
  stop_api(422, "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS", mensaje, details = details)
}

# Normaliza el emparejamiento que manda la pantalla: lista nombrada columna pedida -> columna del Excel.
.mtbc_columnas_entrada <- function(columnas) {
  if (is.null(columnas) || !length(columnas)) return(character(0))
  if (!is.list(columnas) && !is.character(columnas)) .mtbc_columnas_invalidas("El emparejamiento de columnas no se pudo leer.")
  nombres <- names(columnas)
  if (is.null(nombres) || any(!nzchar(nombres))) .mtbc_columnas_invalidas("El emparejamiento de columnas no se pudo leer.")
  valores <- vapply(columnas, function(v) .mtf_txt(v), "")
  valores[nzchar(valores)]
}

# Aplica el emparejamiento: renombra las columnas del Excel a las que pide la campaña. Lo que no se puede aplicar es
# 422 con la causa, nunca un emparejamiento a medias.
.mtbc_aplicar_columnas <- function(df, columnas, cfg) {
  pares <- .mtbc_columnas_entrada(columnas)
  if (!length(pares)) return(list(df = df, emparejadas = list()))
  pedidas <- vapply(.mtbc_columnas_pedidas(cfg), `[[`, "", "columna")
  ajenas <- setdiff(names(pares), pedidas)
  if (length(ajenas)) {
    .mtbc_columnas_invalidas(sprintf("La campaña no pide la columna \"%s\".", ajenas[[1]]),
                             details = list(pedidas = as.list(pedidas)))
  }
  faltan <- setdiff(unname(pares), names(df))
  if (length(faltan)) {
    .mtbc_columnas_invalidas(sprintf("El Excel no tiene la columna \"%s\".", faltan[[1]]),
                             details = list(columnas = as.list(names(df))))
  }
  repetidas <- unique(pares[duplicated(pares)])
  if (length(repetidas)) {
    .mtbc_columnas_invalidas(sprintf("La columna \"%s\" del Excel quedó elegida para dos columnas de la campaña.", repetidas[[1]]))
  }
  # Una columna del Excel que ya se llama como la pedida y no es la elegida: renombrar dejaría dos con el mismo nombre.
  for (k in names(pares)) {
    ya <- .mbb_columna_marco(names(df), k)
    if (!is.na(ya) && !identical(ya, pares[[k]]) && !(ya %in% pares)) {
      .mtbc_columnas_invalidas(sprintf("El Excel ya tiene una columna \"%s\": elígela a ella o cámbiale el nombre en el Excel.", ya))
    }
  }
  nuevos <- names(df)
  for (k in names(pares)) nuevos[match(pares[[k]], names(df))] <- k
  names(df) <- nuevos
  emparejadas <- lapply(names(pares), function(k) list(columna = k, del_excel = pares[[k]]))
  list(df = df, emparejadas = Filter(function(e) !identical(e$columna, e$del_excel), emparejadas))
}

# Sin respaldo y sin columna Origen, todo el Excel es muestra: se agrega la columna para que la base guardada y el
# libro de barrido la lean igual que siempre.
.mtbc_origen_por_defecto <- function(df, cfg) {
  if (.mtbc_usa_respaldo(cfg) || !is.na(.mbb_columna_marco(names(df), .MTBC_ORIGEN))) {
    return(list(df = df, supuesto = FALSE))
  }
  df[[.MTBC_ORIGEN]] <- rep(.MTBC_ORIGEN_FORMATO[[1]], nrow(df))
  list(df = df, supuesto = TRUE)
}

#' Lee las columnas del Excel subido y propone para qué se usa cada una. No guarda nada: el Excel sale del file store
#' y la pantalla lo vuelve a subir con lo elegido. Sin `file_id`, las columnas de la base que la ronda ya tiene.
#'
#' `preguntar` dice si hay algo que confirmar antes de leer: la campaña todavía no dice cómo es su base, falta una
#' columna que pide, el Excel trae una parecida o hay contactos en más de una hoja. Si ninguna columna sirve de código,
#' se propone numerar las filas. Con el mismo formato de la ronda anterior se lee sin preguntar.
#' @return list(ok, archivo, hoja, hojas, avisos, filas, columnas, pedidas, completo, usa_respaldo, preguntar, propuesta).
#' @keywords internal
collection_telefonica_base_cliente_columnas <- function(sid, campaign_id = NULL, file_id = NULL, ronda = NULL, hoja = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  excel <- .mtbc_excel(sid, file_id, opcional = TRUE)
  if (!is.null(excel)) on.exit(.mtbc_soltar_upload(sid, excel$file_id), add = TRUE)
  cfg <- .mtel_config(s, hit$entry$id)
  n <- .mtbc_ronda(.mtbc_rondas(s, hit$entry$id), ronda)$ronda$numero
  tabla <- .mtbc_tabla(s, hit$entry$id, n, excel, hoja)
  pedidas <- .mtbc_emparejar(names(tabla$df), cfg)
  completo <- all(vapply(pedidas, function(p) !p$obligatoria || !is.null(p$encontrada), NA))
  usadas <- unlist(lapply(pedidas, function(p) p$encontrada %||% p$sugerida))
  hay_libres <- length(setdiff(names(tabla$df), usadas)) > 0L
  falta <- vapply(pedidas, function(p) {
    is.null(p$encontrada) && (p$obligatoria || !is.null(p$sugerida) || (identical(p$rol, "estrato") && hay_libres))
  }, NA)
  propuesta <- .mtbc_proponer_usos(tabla$df, cfg)
  if (!is.null(excel) && !any(vapply(propuesta, function(p) identical(p$uso, "llave"), NA))) {
    numerada <- .mtbc_proponer_usos(.mtbc_con_codigo_numerado(tabla$df, n)[.MTBC_CODIGO_NUMERADO], cfg)[[1]]
    numerada[c("uso", "motivo")] <- list("llave", "Numera las filas, porque no hay un código")
    propuesta <- c(list(numerada), propuesta)
  }
  varias <- length(tabla$hojas) > 1L && !identical(tabla$origen$hoja, .MTBC_HOJA)
  list(ok = TRUE, archivo = tabla$origen$archivo, hoja = tabla$origen$hoja, hojas = as.list(tabla$hojas),
       avisos = as.list(tabla$avisos), filas = nrow(tabla$df),
       columnas = as.list(names(tabla$df)), pedidas = pedidas, completo = completo,
       usa_respaldo = .mtbc_usa_respaldo(cfg), preguntar = is.null(excel) || varias || .mtbc_sin_configurar(cfg) || any(falta),
       telefonos_max = .MBP_TELEFONOS_MAX, propuesta = propuesta)
}
