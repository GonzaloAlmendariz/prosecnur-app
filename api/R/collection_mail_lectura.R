# collection_mail_lectura.R — la lista de contactos tal como llega: de un CSV o un Excel a una tabla con encabezados.
#
# Las listas de los clientes traen un título encima, una hoja de instrucciones primero, columnas sin encabezado o
# dos correos en una celda. Antes se leía la primera hoja con su primera fila como encabezado, y todo lo demás se
# perdía sin aviso. Ahora se lee la hoja entera como texto, se ubica el encabezado con ayuda de los correos y se
# devuelve en `lectura` lo que hubo que decidir, para que la pantalla lo diga.

.CMAIL_LECTURA_ENCABEZADO_MAX <- 25L
.CMAIL_HOJAS_TODAS <- "*"
.CMAIL_CORREO_HEADER_RE <- "(^|_)(correos?|emails?|e_mails?|mails?)($|_)"

# ---- del archivo a una matriz de texto por hoja ----------------------------------------------------------------

# El separador que aparece en más filas, fuera de las comillas: una coma en el título no lo decide.
.cmail_csv_separador <- function(text) {
  lineas <- utils::head(strsplit(substr(text, 1L, 20000L), "\n", fixed = TRUE)[[1]], .CMAIL_LECTURA_ENCABEZADO_MAX)
  lineas <- gsub("\"[^\"]*\"", "", lineas)
  seps <- c(",", ";", "\t")
  veces <- vapply(seps, function(ch) lengths(regmatches(lineas, gregexpr(ch, lineas, fixed = TRUE))),
                  integer(length(lineas)))
  veces <- matrix(veces, ncol = length(seps))
  if (!any(veces > 0L)) return(",")
  seps[[order(-colSums(veces > 0L), -colSums(veces))[[1]]]]
}

.cmail_parse_csv <- function(raw) {
  decoded <- .cmail_decode_csv(raw)
  text <- gsub("\r\n?", "\n", decoded$text)
  if (!endsWith(text, "\n")) text <- paste0(text, "\n")
  sep <- .cmail_csv_separador(text)
  tmp <- tempfile(fileext = ".csv")
  on.exit(unlink(tmp, force = TRUE), add = TRUE)
  writeBin(charToRaw(enc2utf8(text)), tmp)
  warned <- NULL
  df <- withCallingHandlers(
    tryCatch({
      # Sin el ancho máximo, el lector lo toma de las cinco primeras filas y parte en dos las más largas.
      ancho <- max(1L, utils::count.fields(tmp, sep = sep, quote = "\"", blank.lines.skip = FALSE, comment.char = ""),
                   na.rm = TRUE)
      utils::read.csv(tmp, sep = sep, header = FALSE, colClasses = "character", encoding = "UTF-8",
                      col.names = paste0("V", seq_len(ancho)), na.strings = character(0), strip.white = TRUE,
                      blank.lines.skip = FALSE, quote = "\"", fill = TRUE)
    }, error = function(e) .cmail_unreadable("parse_error", e)),
    warning = function(w) {
      if (is.null(warned)) warned <<- w
      invokeRestart("muffleWarning")
    }
  )
  # Un aviso del lector (comilla sin cerrar, fin de archivo a media fila) es una lectura parcial: nunca se acepta en
  # silencio.
  if (!is.null(warned)) .cmail_unreadable("parse_warning", warned)
  list(df = df, encoding = decoded$encoding)
}

# Las hojas del libro como texto, desde A1: sin el rango, readxl quita las filas vacías de arriba y la fila que se
# muestra ya no es la del archivo.
.cmail_leer_hojas <- function(raw, ext) {
  tmp <- tempfile(fileext = paste0(".", ext))
  on.exit(unlink(tmp, force = TRUE), add = TRUE)
  writeBin(raw, tmp)
  tryCatch({
    hojas <- readxl::excel_sheets(tmp)
    stats::setNames(lapply(hojas, function(h) {
      suppressMessages(suppressWarnings(as.data.frame(
        readxl::read_excel(tmp, sheet = h, range = readxl::cell_limits(c(1L, 1L), c(NA, NA)), col_names = FALSE,
                           col_types = "text"), stringsAsFactors = FALSE)))
    }), hojas)
  }, error = function(e) .cmail_unreadable("parse_error", e))
}

# ---- encabezado ------------------------------------------------------------------------------------------------

# La fila del encabezado, o NA si la lista empieza directamente con una persona. Con correos, es la fila de arriba
# del primer correo que nombra su columna ("Correo", "E-mail") o, si ninguna lo hace, la primera tan llena como las
# de las personas. Sin correos, la primera fila densa (la regla de las bases de marco).
.cmail_fila_encabezado <- function(celdas) {
  lleno <- celdas != ""
  llenas <- rowSums(lleno)
  if (!any(llenas > 0L)) return(1L)
  con_correo <- matrix(grepl(.CMAIL_EMAIL_LIKE_RE, celdas), nrow = nrow(celdas))
  primera <- which(rowSums(con_correo) > 0L)[1]
  tope <- min(nrow(celdas), .CMAIL_LECTURA_ENCABEZADO_MAX)
  if (is.na(primera)) {
    ancho <- max(llenas[seq_len(tope)])
    if (ancho < 3L) return(which(llenas > 0L)[1])
    return(which(llenas[seq_len(tope)] >= max(3, ceiling(ancho * 0.6)))[1])
  }
  arriba <- which(llenas[seq_len(primera - 1L)] > 0L)
  if (!length(arriba)) return(NA_integer_)
  columnas <- which(colSums(con_correo) > 0L)
  nombra <- vapply(arriba, function(i) {
    any(grepl(.CMAIL_CORREO_HEADER_RE, .cmail_norm_header(celdas[i, columnas])))
  }, NA)
  # Un título que habla de correos ("Lista de correos") llena una sola celda.
  nombra <- nombra & (llenas[arriba] > 1L | ncol(celdas) == 1L | max(llenas) == 1L)
  if (any(nombra)) return(arriba[nombra][1])
  tipica <- stats::median(llenas[rowSums(con_correo) > 0L])
  densa <- llenas[arriba] >= max(1, ceiling(tipica * 0.6))
  if (any(densa)) arriba[densa][1] else NA_integer_
}

# Letra de la columna en Excel (28 -> "AB").
.cmail_letra_columna <- function(i) {
  out <- ""
  while (i > 0L) {
    r <- (i - 1L) %% 26L
    out <- paste0(LETTERS[r + 1L], out)
    i <- (i - 1L) %/% 26L
  }
  out
}

# Una columna con datos y sin encabezado se llama por su letra, y una repetida lleva su número: ninguna se descarta.
.cmail_nombres_columnas <- function(encabezado, con_datos) {
  nombres <- encabezado
  sin <- !nzchar(nombres) & con_datos
  nombres[sin] <- paste("Columna", vapply(which(sin), .cmail_letra_columna, ""))
  for (i in seq_along(nombres)) {
    if (!nzchar(nombres[[i]]) || !(nombres[[i]] %in% nombres[seq_len(i - 1L)])) next
    k <- 2L
    while (sprintf("%s (%d)", nombres[[i]], k) %in% nombres) k <- k + 1L
    nombres[[i]] <- sprintf("%s (%d)", nombres[[i]], k)
  }
  nombres
}

# Una hoja -> list(df, source_row, blancas, encabezado), o NULL si no tiene filas con datos.
.cmail_tabla_de_hoja <- function(df) {
  if (!ncol(df) || !nrow(df)) return(NULL)
  celdas <- matrix(.cmail_clean_text(unlist(df, use.names = FALSE)), nrow = nrow(df))
  fila <- .cmail_fila_encabezado(celdas)
  if (is.na(fila)) return(list(sin_encabezado = TRUE))
  datos <- celdas[-seq_len(fila), , drop = FALSE]
  if (!nrow(datos)) return(NULL)
  nombres <- .cmail_nombres_columnas(celdas[fila, ], colSums(datos != "") > 0L)
  # Sin fila de encabezados, el primer destinatario se volvería columnas: se perdería una persona y su correo saldría
  # en la respuesta. No se cita el valor (D6).
  if (any(grepl(.CMAIL_EMAIL_LIKE_RE, nombres))) return(list(sin_encabezado = TRUE))
  keep <- nzchar(nombres)
  if (!any(keep)) return(NULL)
  datos <- datos[, keep, drop = FALSE]
  blanca <- rowSums(datos != "") == 0L
  if (all(blanca)) return(NULL)
  out <- as.data.frame(datos[!blanca, , drop = FALSE], stringsAsFactors = FALSE)
  names(out) <- nombres[keep]
  # Las filas vacías del final de una hoja son formato, y las del medio se cuentan.
  list(df = out, source_row = which(!blanca) + fila, blancas = sum(blanca), encabezado = fila,
       correos = sum(rowSums(matrix(grepl(.CMAIL_EMAIL_LIKE_RE, as.matrix(out)), nrow = nrow(out))) > 0L))
}

# ---- archivo completo ------------------------------------------------------------------------------------------

.cmail_unir_hojas <- function(tablas) {
  columnas <- unique(unlist(lapply(tablas, function(t) names(t$df))))
  partes <- lapply(names(tablas), function(h) {
    t <- tablas[[h]]
    out <- as.data.frame(stats::setNames(lapply(columnas, function(c) t$df[[c]] %||% rep("", nrow(t$df))), columnas),
                         stringsAsFactors = FALSE, check.names = FALSE)
    out[["Hoja"]] <- h
    out[["Fila de la hoja"]] <- as.character(t$source_row)
    out
  })
  df <- do.call(rbind, partes)
  list(df = df, source_row = seq_len(nrow(df)) + 1L, blancas = sum(vapply(tablas, `[[`, 1, "blancas")), encabezado = 1L)
}

#' La lista como tabla: `df`, la fila de cada persona en el archivo y lo que se decidió al leerla.
#' @param hoja nombre de la hoja, `"*"` para unir las que traen correos, o NULL para la primera que los trae.
#' @keywords internal
.cmail_read_table <- function(raw, file_name, hoja = NULL) {
  ext <- tolower(tools::file_ext(file_name %||% ""))
  if (!(ext %in% c("xlsx", "xlsm", "xls", "csv", "txt", "tsv"))) {
    stop_api(415, "E_COLLECTION_MAIL_RECIPIENTS_FORMAT", "Los destinatarios se importan desde un CSV o un XLSX.")
  }
  encoding <- NULL
  excel <- ext %in% c("xlsx", "xlsm", "xls")
  if (excel) {
    hojas <- .cmail_leer_hojas(raw, ext)
  } else {
    parsed <- .cmail_parse_csv(raw)
    hojas <- list(parsed$df)
    encoding <- parsed$encoding
  }
  tablas <- lapply(hojas, .cmail_tabla_de_hoja)
  legibles <- Filter(function(t) is.data.frame(t$df), tablas)
  con_correo <- Filter(function(t) t$correos > 0L, legibles)
  pedida <- .cmail_one(hoja)
  if (identical(pedida, .CMAIL_HOJAS_TODAS) && length(con_correo) > 1L) {
    t <- .cmail_unir_hojas(con_correo)
    elegida <- .CMAIL_HOJAS_TODAS
  } else {
    if (!is.null(pedida) && !identical(pedida, .CMAIL_HOJAS_TODAS)) {
      if (!excel || !(pedida %in% names(legibles))) {
        stop_api(422, "E_COLLECTION_MAIL_RECIPIENTS_EMPTY", sprintf("La hoja \"%s\" no trae filas con datos.", pedida))
      }
      t <- legibles[[pedida]]
      elegida <- pedida
    } else {
      # Una hoja que empieza con una persona no se cambia en silencio por otra sin correos.
      sin <- any(vapply(tablas, function(t) isTRUE(t$sin_encabezado), NA))
      if (!length(con_correo) && sin) {
        stop_api(422, "E_COLLECTION_MAIL_RECIPIENTS_NO_HEADER",
                 "La primera fila parece un destinatario; agrega una fila de encabezados.")
      }
      candidatas <- if (length(con_correo)) con_correo else legibles
      if (!length(candidatas)) {
        stop_api(422, "E_COLLECTION_MAIL_RECIPIENTS_EMPTY",
                 "El archivo no trae filas con datos: la primera fila son los encabezados y debajo va una persona por fila.")
      }
      t <- candidatas[[1]]
      elegida <- if (excel) names(candidatas)[[1]]
    }
  }
  if (nrow(t$df) > .CMAIL_RECIPIENTS_MAX_ROWS) {
    stop_api(413, "E_COLLECTION_MAIL_RECIPIENTS_TOO_MANY",
             sprintf("Máximo %d destinatarios por importación.", .CMAIL_RECIPIENTS_MAX_ROWS))
  }
  rownames(t$df) <- NULL
  list(df = t$df, source_row = as.integer(t$source_row), rows_blank_dropped = as.integer(t$blancas), encoding = encoding,
       lectura = list(
         hoja = elegida, fila_encabezado = as.integer(t$encabezado),
         hojas = unname(lapply(if (excel) names(con_correo), function(h) {
           list(nombre = h, filas = as.integer(nrow(con_correo[[h]]$df)))
         }))
       ))
}

# ---- columna del correo y limpieza de cada celda ----------------------------------------------------------------

# La primera columna que se llama correo, salvo que esté casi vacía y otra tenga más del doble de correos válidos
# ("Correo institucional" en blanco y "Correo personal" completo, o "Tiene correo" con Sí y No).
.cmail_guess_email_column <- function(df, norm) {
  if (!ncol(df)) return(NULL)
  validos <- vapply(df, function(col) sum(.cmail_email_valid(.cmail_correo_de_celda(col))), numeric(1))
  llenos <- vapply(df, function(col) sum(nzchar(.cmail_value(col))), numeric(1))
  nombrada <- grepl(.CMAIL_CORREO_HEADER_RE, norm)
  candidatas <- which(nombrada | (validos > 0 & validos >= 0.5 * llenos))
  if (!length(candidatas)) return(NULL)
  orden <- candidatas[order(!nombrada[candidatas], candidatas)]
  names(df)[[orden[validos[orden] * 2 >= max(validos[orden])][1]]]
}

# El correo de una celda escrita a mano: "Ana <ana@x.org>", "ana@x.org; ana@y.org" (el primero), "ana@x.org." o
# "ana @x.org". Solo se cambia lo que no es ya un correo válido y solo si el resultado lo es.
.cmail_correo_de_celda <- function(x) {
  v <- .cmail_email_normalize(x)
  mirar <- which(nzchar(v) & !.cmail_email_valid(v) & grepl("@", v, fixed = TRUE))
  if (!length(mirar)) return(v)
  v[mirar] <- vapply(v[mirar], function(celda) {
    junta <- gsub("[[:space:]]*@[[:space:]]*", "@", celda)
    partes <- strsplit(junta, "[][[:space:],;/|<>()\"]+")[[1]]
    partes <- sub("^mailto:", "", sub("[.:]+$", "", partes), ignore.case = TRUE)
    ok <- partes[.cmail_email_valid(partes)]
    if (length(ok)) ok[[1]] else celda
  }, "", USE.NAMES = FALSE)
  v
}

.cmail_correos_limpios <- function(df, columna) {
  if (!is.null(columna)) df[[columna]] <- .cmail_correo_de_celda(df[[columna]])
  df
}

# Cuántas celdas se corrigieron al leer, y cuántas traían más de un correo (queda el primero).
.cmail_correos_ajustados <- function(df, columna) {
  if (is.null(columna)) return(list(corregidos = 0L, varios = 0L))
  antes <- .cmail_email_normalize(df[[columna]])
  cambio <- antes != .cmail_correo_de_celda(df[[columna]])
  varios <- cambio & lengths(regmatches(antes, gregexpr("@", antes, fixed = TRUE))) > 1L
  list(corregidos = as.integer(sum(cambio & !varios)), varios = as.integer(sum(varios)))
}

# Quiénes entran y quiénes salen frente a la lista anterior, por correo.
.cmail_cambios_de_lista <- function(antes, ahora) {
  a <- .cmail_contact_frame(antes)
  b <- .cmail_contact_frame(ahora)
  ka <- a$key[a$efectivo]
  kb <- b$key[b$efectivo]
  list(entran = length(setdiff(kb, ka)), salen = length(setdiff(ka, kb)))
}

# ---- dominios mal escritos ---------------------------------------------------------------------------------------

.CMAIL_DOMINIOS_ERRADOS <- c(
  "gmial.com" = "gmail.com", "gmai.com" = "gmail.com", "gamil.com" = "gmail.com", "gmal.com" = "gmail.com",
  "gnail.com" = "gmail.com", "gmail.co" = "gmail.com", "gmail.cm" = "gmail.com", "gmaill.com" = "gmail.com",
  "hotmial.com" = "hotmail.com", "hotmal.com" = "hotmail.com", "hotmai.com" = "hotmail.com",
  "hotmail.co" = "hotmail.com", "hormail.com" = "hotmail.com", "homail.com" = "hotmail.com",
  "outlok.com" = "outlook.com", "outlook.co" = "outlook.com", "outllook.com" = "outlook.com",
  "yaho.com" = "yahoo.com", "yahoo.co" = "yahoo.com", "yhaoo.com" = "yahoo.com"
)

# Correos con forma válida y un dominio que casi seguro rebota. Se señalan con su fila; no se cambian, porque el
# correo identifica a la persona. Con las hojas unidas, la fila es la de su hoja.
# Sin la dirección: esta respuesta nunca lleva correos.
.cmail_dominios_dudosos <- function(resolved, store = NULL) {
  dominio <- tolower(sub("^.*@", "", resolved$email[resolved$rows]))
  sugerido <- unname(.CMAIL_DOMINIOS_ERRADOS[dominio])
  final <- is.na(sugerido) & grepl("\\.(con|cmo|ocm|vom|comm)$", dominio)
  sugerido[final] <- sub("\\.[a-z]+$", ".com", dominio[final])
  hay <- which(!is.na(sugerido))
  lapply(hay, function(i) {
    fila <- resolved$rows[[i]]
    donde <- if (identical(store$archivo_leido$hoja, .CMAIL_HOJAS_TODAS)) {
      list(hoja = store$rows[["Hoja"]][[fila]], fila = as.integer(store$rows[["Fila de la hoja"]][[fila]]))
    } else {
      list(fila = resolved$source_row[[fila]])
    }
    c(donde, list(dominio = dominio[[i]], sugerido = sugerido[[i]]))
  })
}
