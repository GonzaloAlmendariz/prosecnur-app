# collection_barrido_plantilla.R — la plantilla del barrido telefónico que llena campo
# (checklist-formatos-campo C8; ADR 0155 §4, el libro de barrido es el que usa el operador). Este archivo
# valida los parámetros del libro y genera la plantilla vacía; no crea campañas ni pantallas.
#
# El libro (constructores comunes en collection_barrido_libro.R, los mismos de la base y del Sheets):
#   - "Barrido", una fila por caso: identidad (Cod pulso, llave, Origen y Tanda con reemplazo, nombre,
#     teléfonos, estratos), Responsable, lo que llena el operador (Status, "Teléfono de la encuesta" si la
#     campaña la enciende, Intentos, Fecha, el momento de la rellamada, Observación) y el reemplazo al final. El orden lo puede
#     cambiar el analista; lo del operador y las tres del reemplazo van en ámbar y son lo único editable.
#   - "Información" (fecha de campo, encuesta, más información, speech de WhatsApp y cada Status con su
#     definición) e "Incidencias" (Código, Detalle, Encargado, Fecha).
#   - "Listas" y "Control" ocultas: los vocabularios de los desplegables y el sello de la plantilla.
# Sin metas ni indicadores de avance: son de Monitoreo. Lo que Monitoreo lee (llave declarada, estrato,
# Status, Responsable, Intentos, Fecha, Origen) conserva su nombre de columna.

COLLECTION_BARRIDO_PLANTILLA_VERSION <- "barrido_telefonico/v2"

.MBP_HOJA <- "Barrido"
# El correlativo interno de Pulso, primera columna en todas las bases reales (RMS, PDM, MDV, CBI).
.MBP_COD_PULSO <- "Cod pulso"
.MBP_COLA <- c("Responsable", "Status", "Teléfono de la encuesta", "Intentos", "Fecha", "Fecha de rellamada",
               "Hora de rellamada", "Observación")
# Cuándo pidió la persona que la vuelvan a llamar: Monitoreo arma con ellas la agenda de rellamadas. Se pueden quitar,
# y sin ellas (o en blanco) el momento se lee de la observación, como en las hojas anteriores.
.MBP_RELLAMADA <- c("Fecha de rellamada", "Hora de rellamada")
.MBP_ORIGEN <- c("Muestra", "Respaldo")
.MBP_CLASES <- c("efectiva", "pendiente", "no_contacto", "rechazo", "invalido")
.MBP_FILAS_MAX <- 20000L
.MBP_TELEFONOS_MAX <- 4L          # PDM llega a Teléfono 4 (T15)
.MBP_OBSERVACION <- "Observación"  # RMS la llama «Observaciones» (T13): el rótulo se configura
.MBP_ROTULO_MAX <- 30L
# Al final, después de la observación, con la instrucción en el rótulo como en RMS (T12).
.MBP_REEMPLAZO <- c("Reemplaza a", "Reemplazado por", "¿Se reemplaza con el respaldo?")
.MBP_DEFINICION_MAX <- 300L

# La cola de campo con el rótulo de la observación del estudio (todas sus columnas posibles: con ellas se
# revisa que un estrato no se llame como una columna fija, aunque "Teléfono de la encuesta" esté apagada).
.mbp_cola <- function(observacion = .MBP_OBSERVACION) c(.MBP_COLA[-length(.MBP_COLA)], observacion)

# Vocabulario por defecto: el del barrido del RMS 2026, leído de la validación de su
# Sheets el 31 oct (14 etiquetas literales, en su orden; ortografía exacta: «Número
# Incorrecto» con una r). El Sheets no trae códigos ni clases: el código es el slug de
# los outcome_values del perfil telefónico de Monitoreo y la clase es la propuesta de la
# sesión RMS (sin confirmar con ACNUR). «Efectivo» y «Rechazo» son los dos que Monitoreo
# reconoce sin reglas. El estudio puede mandar el suyo. La definición de cada Status es la de la
# hoja Información del barrido de ACNUR PDM, con las tildes corregidas; es opcional en un catálogo
# propio y el GET de la campaña la ofrece por código (`definiciones_estandar`).
.MBP_STATUS <- list(
  list(codigo = "no_barrido", status = "No barrido", clase = "pendiente",
       definicion = "Casos sin contactar, sin intentos de llamada."),
  list(codigo = "efectivo", status = "Efectivo", clase = "efectiva",
       definicion = "Encuestas realizadas."),
  list(codigo = "encuesta_parcial", status = "Encuesta parcial", clase = "pendiente",
       definicion = "Encuestas que fueron guardadas para retomar luego."),
  list(codigo = "contactar_despues", status = "Contactar después", clase = "pendiente",
       definicion = "Números que piden que se les contacte después."),
  list(codigo = "rechazo", status = "Rechazo", clase = "rechazo",
       definicion = "Personas que reportan no querer participar de la encuesta."),
  list(codigo = "colgo_corto", status = "Colgó / Cortó la llamada", clase = "pendiente",
       definicion = "El encuestado colgó o cortó la llamada mientras hablaba o realizaba la encuesta."),
  list(codigo = "apagado", status = "Apagado", clase = "no_contacto",
       definicion = "Números con el celular apagado."),
  list(codigo = "numero_incorrecto", status = "Número Incorrecto", clase = "invalido",
       definicion = "Personas que reportan que el número no les corresponde."),
  list(codigo = "no_contesta", status = "No contesta", clase = "no_contacto",
       definicion = "El número manda a buzón luego de timbrar."),
  list(codigo = "no_existe_numero", status = "No existe el número", clase = "invalido",
       definicion = "El número no es válido o no existe."),
  list(codigo = "numero_suspendido", status = "Número suspendido", clase = "invalido",
       definicion = "La operadora indica que el número está suspendido."),
  list(codigo = "no_efectivo", status = "No efectivo / No beneficiario", clase = "invalido",
       definicion = "La persona no pertenece a la población del estudio."),
  list(codigo = "contactado_whatsapp", status = "Contactado por WhatsApp", clase = "pendiente",
       definicion = "Contactado por WhatsApp."),
  list(codigo = "contactado_sms", status = "Contactado por mensaje de texto", clase = "pendiente",
       definicion = "Contactado por mensaje de texto.")
)


# Escalares de un body con `.mtf_txt` (collection_territorial_formatos.R); listas, aquí.
.mbp_textos <- function(x) {
  v <- trimws(as.character(unlist(x %||% list())))
  unique(v[!is.na(v) & nzchar(v)])
}

# Parámetros validados; lo que no tiene forma es 422 con su motivo (nada se adivina).
# Lo del libro de la etapa 4 llega con defecto: "Teléfono de la encuesta" apagada, el orden de siempre, las
# opciones por defecto y los campos de Información vacíos (así la supervisión, que no los pasa, sigue igual).
.mbp_parametros <- function(estudio, llave, estratos, telefonos, reemplazo, responsables, status, filas,
                            observacion = NULL, sensibles = NULL, telefono_encuesta = FALSE, columnas_orden = NULL,
                            columnas_excluidas = NULL, opciones = NULL, informacion = NULL) {
  problemas <- character(0)
  llave <- .mtf_txt(llave); if (!nzchar(llave)) llave <- "Código"
  estratos <- .mbp_textos(estratos)
  telefonos <- suppressWarnings(as.integer(.mtf_txt(telefonos))); if (is.na(telefonos)) telefonos <- 2L
  if (!telefonos %in% seq_len(.MBP_TELEFONOS_MAX)) problemas <- c(problemas, sprintf("Los teléfonos por caso van de 1 a %d", .MBP_TELEFONOS_MAX))
  observacion <- .mtf_txt(observacion); if (!nzchar(observacion)) observacion <- .MBP_OBSERVACION
  if (nchar(observacion) > .MBP_ROTULO_MAX) problemas <- c(problemas, sprintf("El rótulo de la observación tiene hasta %d caracteres", .MBP_ROTULO_MAX))
  filas <- suppressWarnings(as.integer(.mtf_txt(filas))); if (is.na(filas)) filas <- 2000L
  if (filas < 1L || filas > .MBP_FILAS_MAX) problemas <- c(problemas, sprintf("Las filas van de 1 a %d", .MBP_FILAS_MAX))
  responsables <- setdiff(.mbp_textos(responsables), "Responsable")  # el rótulo no es una opción (RMS)
  fijas <- c(.MBP_COD_PULSO, llave, "Origen", "Tanda", "Nombre", .mbp_cola(observacion), .MBP_REEMPLAZO)
  choque <- intersect(estratos, fijas)
  if (length(choque)) problemas <- c(problemas, sprintf("El estrato \"%s\" se llama como una columna fija", choque[[1]]))
  # T14: sólo una columna propia del estudio (un estrato) puede marcarse sensible.
  sensibles <- .mbp_textos(sensibles)
  ajenas <- setdiff(sensibles, estratos)
  if (length(ajenas)) problemas <- c(problemas, sprintf("\"%s\" no es una columna del estudio: sólo un estrato se marca sensible", ajenas[[1]]))
  catalogo <- if (is.null(status) || !length(status)) .MBP_STATUS else lapply(Filter(is.list, status), function(s) {
    list(codigo = .mtf_txt(s$codigo), status = .mtf_txt(s$status %||% s$etiqueta), clase = .mtf_txt(s$clase),
         definicion = .mbp_definicion(s$definicion))
  })
  if (!length(catalogo)) problemas <- c(problemas, "El catálogo de estados está vacío")
  for (s in catalogo) {
    if (!nzchar(s$codigo) || !nzchar(s$status)) { problemas <- c(problemas, "Cada estado necesita código y etiqueta"); break }
    if (!s$clase %in% .MBP_CLASES) { problemas <- c(problemas, sprintf("La clase de \"%s\" no es efectiva, pendiente, no_contacto, rechazo ni inválido", s$status)); break }
  }
  largas <- Filter(function(s) nchar(s$definicion) > .MBP_DEFINICION_MAX, catalogo)
  if (length(largas)) {
    problemas <- c(problemas, sprintf("La definición de \"%s\" tiene más de %d caracteres", largas[[1]]$status, .MBP_DEFINICION_MAX))
  }
  etiquetas <- vapply(catalogo, `[[`, "", "status"); codigos <- vapply(catalogo, `[[`, "", "codigo")
  if (anyDuplicated(etiquetas) || anyDuplicated(codigos)) problemas <- c(problemas, "Hay un estado o un código repetido")
  informacion <- .mbl_informacion_leer(informacion)
  problemas <- c(problemas, .mbl_informacion_problemas(informacion))
  if (length(problemas)) {
    stop_api(422, "E_COLLECTION_BARRIDO_PLANTILLA_INVALIDA", "La plantilla del barrido no se puede armar así.",
             details = list(problemas = as.list(problemas)))
  }
  list(estudio = .mtf_txt(estudio), llave = llave, estratos = estratos, telefonos = telefonos,
       reemplazo = isTRUE(as.logical(.mtf_txt(reemplazo))), responsables = responsables, status = catalogo, filas = filas,
       observacion = observacion, sensibles = intersect(sensibles, estratos), telefono_encuesta = isTRUE(telefono_encuesta),
       columnas_orden = .mbp_textos(columnas_orden), columnas_excluidas = .mbp_textos(columnas_excluidas),
       opciones = .mbl_opciones_leer(opciones, estratos), informacion = informacion)
}

# Las columnas del libro: `todas` son las incluidas, en el orden efectivo (collection_barrido_libro.R);
# `campo` lo que se llena en campo, del operador y del reemplazo (ámbar, editable) e `identidad` lo protegido. Origen y Tanda sólo con
# backup: RMS 2025, MDV y CBI no los tienen (revisión de Drive, T7).
.mbp_columnas <- function(p) {
  efectivas <- .mbl_columnas_efectivas(p)
  incluidas <- Filter(function(c) isTRUE(c$incluida), efectivas)
  nombres <- vapply(incluidas, `[[`, "", "nombre")
  protegida <- vapply(incluidas, `[[`, TRUE, "protegida")
  list(todas = nombres, campo = nombres[!protegida], identidad = nombres[protegida], efectivas = efectivas)
}

#' Genera el libro de la plantilla del barrido telefónico (C8). No toca el estado del
#' proyecto: registra el archivo en la sesión y devuelve su `file_id`.
#' @keywords internal
collection_barrido_plantilla <- function(sid, estudio = "", llave = NULL, estratos = list(), telefonos = 2L, reemplazo = FALSE,
                                         responsables = list(), status = NULL, filas = 2000L, observacion = NULL, sensibles = NULL,
                                         muestra = 0L, backup = 0L, telefono_encuesta = FALSE, columnas_orden = NULL,
                                         columnas_excluidas = NULL, opciones = NULL, informacion = NULL) {
  p <- .mbp_parametros(estudio, llave, estratos, telefonos, reemplazo, responsables, status, filas, observacion, sensibles,
                       telefono_encuesta, columnas_orden, columnas_excluidas, opciones, informacion)
  col <- .mbp_columnas(p)
  df <- as.data.frame(stats::setNames(rep(list(rep(NA_character_, p$filas)), length(col$todas)), col$todas),
                      check.names = FALSE, stringsAsFactors = FALSE)
  df[[.MBP_COD_PULSO]] <- seq_len(p$filas)
  # Con reemplazo y los casos declarados, Origen llega lleno: primero la muestra, luego el backup,
  # en el orden en que el equipo pega la base del cliente (decisión de coordinación, 1 nov 2026).
  n_muestra <- max(0L, suppressWarnings(as.integer(muestra %||% 0L))[1], na.rm = TRUE)
  n_backup <- max(0L, suppressWarnings(as.integer(backup %||% 0L))[1], na.rm = TRUE)
  if (p$reemplazo && (n_muestra + n_backup) > 0L) {
    origen <- utils::head(c(rep(.MBP_ORIGEN[[1]], n_muestra), rep(.MBP_ORIGEN[[2]], n_backup)), p$filas)
    df[["Origen"]][seq_along(origen)] <- origen
  }
  control <- data.frame(
    clave = c("plantilla", "estudio", "llave", "estratos", "sensibles", "filas", "generado"),
    valor = c(COLLECTION_BARRIDO_PLANTILLA_VERSION, p$estudio, p$llave, paste(p$estratos, collapse = " | "),
              paste(p$sensibles, collapse = " | "), as.character(p$filas), format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")))
  path <- .mbl_libro_xlsx(p, col, df, control)
  nombre <- .export_filename(sid, "plantilla_barrido", "xlsx")
  meta <- .register_output_file(sid, "plantilla_barrido", path, original_name = nombre)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                            version = COLLECTION_BARRIDO_PLANTILLA_VERSION, columnas = as.list(col$todas),
                            sensibles = as.list(p$sensibles), status = length(p$status), filas = p$filas), meta)
}

# "Sin definición" escrito como definición es un texto de relleno: el status no tiene una y así se cuenta en Revisión.
.mbp_definicion <- function(x) {
  x <- .mtf_txt(x)
  if (grepl("^sin definici(o|ó)n\\.?$", trimws(x), ignore.case = TRUE)) "" else x
}

# Las definiciones estándar, por código: el frontend las ofrece para completar un catálogo propio.
.mbp_definiciones_estandar <- function() {
  lapply(.MBP_STATUS, function(s) list(codigo = s$codigo, status = s$status, definicion = s$definicion))
}
