# collection_telefonica_base_cliente_lectura.R — la tabla de contactos dentro del archivo que manda el cliente.
#
# El cliente no manda un formato: manda su archivo. Trae un título encima de la tabla, una portada en la primera hoja,
# una hoja por público, un total al pie, columnas sin encabezado o con el mismo nombre, dos números en una celda, o es
# un CSV. Aquí se encuentra la tabla y se lee tal como está; lo que se decidió al leerla se devuelve en `avisos`, para
# que el analista lo vea antes de aceptar. Nada de eso exige corregir el Excel a mano.
#
# Las filas conservan su número en la hoja (`filas_excel`): un problema en la "fila 12" se busca en la fila 12.

.MTBC_FILAS_DE_MUESTRA <- 40L      # las que se miran de cada hoja para elegirla y hallar su encabezado
.MTBC_HOJAS_MAX <- 40L
.MTBC_CODIGO_NUMERADO <- "Código numerado"
.MTBC_RX_TOTAL <- "^(sub ?)?total(es)?( general)?:?$"

# ---- El archivo como celdas ----------------------------------------------------------------------------------

.mtbc_limpiar_celdas <- function(df) {
  df <- as.data.frame(df, stringsAsFactors = FALSE)
  df[] <- lapply(df, function(v) { v <- trimws(as.character(v)); v[!is.na(v) & !nzchar(v)] <- NA_character_; v })
  df
}

# Las celdas de una hoja desde A1, como texto y sin tomar ninguna fila por encabezado.
.mtbc_celdas_excel <- function(path, hoja, filas) {
  .mtbc_limpiar_celdas(suppressMessages(readxl::read_excel(
    path, sheet = hoja, range = cellranger::cell_limits(c(1L, 1L), c(filas, NA)), col_names = FALSE,
    col_types = "text", .name_repair = "minimal")))
}

# Las celdas de un CSV. El ancho sale de la línea más larga: un título encima de la tabla trae una sola celda.
.mtbc_celdas_csv <- function(path, filas) {
  texto <- .csv_texto_utf8(path)
  lineas <- strsplit(gsub("\"[^\"]*\"", "", texto), "\r\n|\n|\r")[[1]]
  cuenta <- vapply(c(",", ";", "\t"), function(s) max(0L, lengths(regmatches(lineas, gregexpr(s, lineas, fixed = TRUE)))), 0L)
  sep <- names(cuenta)[which.max(cuenta)]
  .mtbc_limpiar_celdas(.csv_leer_crudo(path, sep = sep, header = FALSE, fill = TRUE, blank.lines.skip = FALSE,
                                       nrows = filas, col.names = paste0("V", seq_len(max(cuenta) + 1L))))
}

.mtbc_celdas <- function(archivo, hoja, filas) {
  if (archivo$csv) .mtbc_celdas_csv(archivo$path, filas) else .mtbc_celdas_excel(archivo$path, hoja, filas)
}

# ---- El encabezado -------------------------------------------------------------------------------------------

# Una celda que puede ser el nombre de una columna: tiene letras y es corta.
.mtbc_es_rotulo <- function(x) !is.na(x) & grepl("[[:alpha:]]", x) & nchar(x) <= 80L
# Una celda que solo puede ser un dato: un número, un teléfono o un correo.
.mtbc_es_dato <- function(x) !is.na(x) & (!grepl("[[:alpha:]]", x) | grepl("@", x, fixed = TRUE))

# La fila del encabezado: la primera que nombra casi todas las columnas de la tabla. Una fila de grupos ("Datos
# personales", "Contacto") deja columnas sin nombre y la siguiente las nombra: esa es el encabezado.
.mtbc_fila_encabezado <- function(celdas) {
  if (!nrow(celdas) || !ncol(celdas)) return(NA_integer_)
  m <- as.matrix(utils::head(celdas, .MTBC_FILAS_DE_MUESTRA))
  rotulos <- rowSums(matrix(.mtbc_es_rotulo(m), nrow = nrow(m)))
  datos <- rowSums(matrix(.mtbc_es_dato(m), nrow = nrow(m)))
  llenas <- rowSums(!is.na(m))
  if (!any(llenas > 0L)) return(NA_integer_)
  usual <- stats::median(llenas[llenas >= max(1, max(llenas) / 2)])
  sirve <- rotulos > 0L & rotulos >= 0.6 * usual & datos <= rotulos / 3
  if (!any(sirve)) return(which(llenas > 0L)[[1]])
  i <- which(sirve)[[1]]
  sigue <- i + 1L
  if (sigue <= nrow(m) && datos[[sigue]] == 0L && rotulos[[sigue]] > rotulos[[i]]) {
    huecos <- is.na(m[i, ]) & !is.na(m[sigue, ])
    # Sin datos debajo de la fila siguiente no hay cómo saber que es un encabezado.
    if (any(huecos) && sigue < nrow(m) && any(datos[-seq_len(sigue)] > 0L)) return(sigue)
  }
  i
}

.mtbc_letra_de_columna <- function(i) {
  out <- ""
  while (i > 0L) { r <- (i - 1L) %% 26L; out <- paste0(LETTERS[r + 1L], out); i <- (i - 1L) %/% 26L }
  out
}

# Un nombre por columna: la que no tiene encabezado lleva el de su letra, y la repetida, un número.
.mtbc_nombres_de_columna <- function(nombres, con_datos) {
  nombres <- trimws(gsub("[[:space:]]+", " ", nombres)); nombres[is.na(nombres)] <- ""
  avisos <- character(0)
  sin <- which(!nzchar(nombres) & con_datos)
  letras <- vapply(sin, .mtbc_letra_de_columna, "")
  nombres[sin] <- sprintf("Columna %s", letras)
  if (length(sin)) {
    avisos <- sprintf(if (length(sin) == 1L) "La columna %s no tiene encabezado." else "Las columnas %s no tienen encabezado.",
                      paste(letras, collapse = ", "))
  }
  for (k in unique(nombres[nzchar(nombres) & duplicated(nombres)])) {
    donde <- which(nombres == k)
    n <- 1L
    for (j in donde[-1L]) {
      repeat { n <- n + 1L; nuevo <- sprintf("%s (%d)", k, n); if (!nuevo %in% nombres) break }
      nombres[[j]] <- nuevo
    }
    avisos <- c(avisos, sprintf("\"%s\" es el nombre de %d columnas: se distinguen con un número.", k, length(donde)))
  }
  list(nombres = nombres, avisos = avisos)
}

# ---- Las filas -----------------------------------------------------------------------------------------------

# Las filas del pie que no son personas: un total, o una nota suelta que ocupa una sola celda.
.mtbc_filas_del_pie <- function(df) {
  n <- nrow(df)
  pie <- logical(n)
  for (i in rev(seq_len(n))) {
    v <- unlist(df[i, ], use.names = FALSE); v <- v[!is.na(v)]
    total <- any(grepl(.MTBC_RX_TOTAL, tolower(v))) && length(v) <= max(2, ncol(df) / 2)
    nota <- length(v) == 1L && ncol(df) >= 3L && nchar(v[[1]]) > 25L && grepl(" ", v[[1]], fixed = TRUE)
    if (!total && !nota) break
    pie[[i]] <- TRUE
  }
  pie
}

.mtbc_enumerar <- function(x) if (length(x) < 2L) paste(x) else paste(paste(x[-length(x)], collapse = ", "), "y", x[[length(x)]])

# De las celdas de una hoja a la tabla: encabezado, nombres de columna y una fila por persona.
.mtbc_tabla_de_celdas <- function(celdas) {
  cab <- .mtbc_fila_encabezado(celdas)
  if (is.na(cab)) return(NULL)
  cuerpo <- celdas[-seq_len(cab), , drop = FALSE]
  filas <- seq_len(nrow(cuerpo)) + cab
  con_datos <- vapply(cuerpo, function(v) any(!is.na(v)), NA)
  n <- .mtbc_nombres_de_columna(unlist(celdas[cab, ], use.names = FALSE), con_datos)
  # Una columna sin encabezado y sin datos es formato de la hoja, no información.
  df <- cuerpo[, nzchar(n$nombres), drop = FALSE]
  names(df) <- n$nombres[nzchar(n$nombres)]
  vacia <- if (ncol(df)) rowSums(!is.na(df)) == 0L else rep(TRUE, nrow(df))
  df <- df[!vacia, , drop = FALSE]; filas <- filas[!vacia]
  pie <- .mtbc_filas_del_pie(df)
  avisos <- c(if (cab > 1L) sprintf("El encabezado está en la fila %d.", cab), n$avisos,
              if (any(pie)) sprintf(if (sum(pie) == 1L) "No se lee la fila %s, que no es una persona." else "No se leen las filas %s, que no son personas.",
                                    .mtbc_enumerar(filas[pie])))
  df <- df[!pie, , drop = FALSE]
  rownames(df) <- NULL
  list(df = df, filas_excel = filas[!pie], avisos = avisos)
}

# ---- La hoja -------------------------------------------------------------------------------------------------

# Una hoja con contactos tiene al menos una columna que parece un teléfono.
.mtbc_tiene_telefonos <- function(df) {
  clave <- .mbb_clave_col(names(df))
  any(vapply(seq_along(df), function(j) {
    p <- .mtbc_perfil(df[[j]])
    p$celular || (p$digitos && grepl(.MTBC_RX_TELEFONO, clave[[j]]))
  }, NA))
}

# Las hojas donde puede estar la base: las que traen teléfonos o, si ninguna los trae, las que traen una tabla.
.mtbc_hojas_con_base <- function(archivo, hojas) {
  tipo <- vapply(utils::head(hojas, .MTBC_HOJAS_MAX), function(h) {
    t <- tryCatch(.mtbc_tabla_de_celdas(.mtbc_celdas(archivo, h, .MTBC_FILAS_DE_MUESTRA)), error = function(e) NULL)
    if (is.null(t) || !nrow(t$df)) 0L else if (.mtbc_tiene_telefonos(t$df)) 2L else 1L
  }, 0L)
  if (any(tipo == 2L)) hojas[which(tipo == 2L)] else hojas[which(tipo == 1L)]
}

# El archivo como tabla de texto. La hoja es la pedida; si no, "Base del cliente" (la del formato) o la primera que
# trae contactos. `hojas` son las que se pueden elegir en su lugar.
.mtbc_leer_tabla <- function(path, ext, size, hoja = NULL) {
  ext <- tolower(ext)
  if (!ext %in% c("xlsx", "xlsm", "xls", "csv")) .mtbc_ilegible("La base del cliente se sube en Excel (.xlsx, .xls) o CSV.")
  if (is.finite(size) && size > .MTBC_MAX_BYTES) {
    .mtbc_ilegible(sprintf("El archivo pesa %.1f MB y el tope es 10 MB: deja solo la hoja con la base del cliente.",
                           size / 1024^2), details = list(bytes = size, tope = .MTBC_MAX_BYTES))
  }
  archivo <- list(path = path, csv = identical(ext, "csv"))
  leido <- tryCatch({
    todas <- if (archivo$csv) "" else readxl::excel_sheets(path)
    pedida <- .mtf_txt(hoja)
    if (nzchar(pedida) && !pedida %in% todas) {
      .mtbc_ilegible(sprintf("El Excel no tiene la hoja \"%s\".", pedida), details = list(hojas = as.list(todas)))
    }
    hojas <- if (length(todas) < 2L) todas else .mtbc_hojas_con_base(archivo, todas)
    elegida <- if (nzchar(pedida)) pedida else if (.MTBC_HOJA %in% todas) .MTBC_HOJA else if (length(hojas)) hojas[[1]] else todas[[1]]
    # Una fila de más para saber si pasa del tope, y las que pueda tener encima el encabezado.
    list(hoja = elegida, hojas = union(elegida, hojas), primera = todas[[1]],
         celdas = .mtbc_celdas(archivo, elegida, .MTBC_MAX_FILAS + .MTBC_FILAS_DE_MUESTRA))
  }, error = function(e) e)
  # Una causa ya escrita para el analista (la hoja que no existe, unas comillas sin cerrar) se dice tal cual.
  if (inherits(leido, "api_error")) .mtbc_ilegible(conditionMessage(leido), details = leido$details)
  if (inherits(leido, "error")) {
    .mtbc_ilegible(if (archivo$csv) "El CSV no se pudo leer como tabla: guárdalo en .xlsx y súbelo de nuevo."
                   else "El archivo no se pudo abrir como Excel: vuelve a guardarlo en .xlsx y súbelo de nuevo.")
  }
  tabla <- .mtbc_tabla_de_celdas(leido$celdas)
  if (is.null(tabla) || !nrow(tabla$df)) .mtbc_ilegible("El archivo no trae filas para leer.")
  if (nrow(tabla$df) > .MTBC_MAX_FILAS) {
    .mtbc_ilegible(sprintf("El archivo trae más de %s filas, el tope de una ronda.", formatC(.MTBC_MAX_FILAS, format = "d", big.mark = ",")),
                   details = list(tope = .MTBC_MAX_FILAS))
  }
  c(list(hoja = leido$hoja, hojas = leido$hojas), tabla)
}

# ---- Teléfonos -----------------------------------------------------------------------------------------------

# Un teléfono para revisarlo: sin espacios, guiones, puntos ni paréntesis, y sin el prefijo del Perú (+51, 0051 o 51
# delante de un celular).
.mtbc_telefono_limpio <- function(x) {
  x <- gsub("[[:space:]().-]", "", sub("\\.0$", "", x))
  x <- sub("^(\\+|00)51", "", x)
  sub("^51(9[0-9]{8})$", "\\1", x)
}

# Los números de una celda: "987654321 / 955111222" son dos. Una celda con un número (o con algo que no se entiende)
# queda entera, tal como vino.
.MTBC_RX_ENTRE_TELEFONOS <- "[/;,|\n\r]+|[[:space:]]+(-|y|o)[[:space:]]+"
.mtbc_telefonos_de_celda <- function(x) {
  x <- as.character(x)
  out <- as.list(x)
  # Solo se parten las celdas que tienen con qué: en una base de miles de filas casi ninguna lo tiene.
  con <- which(!is.na(x) & grepl(.MTBC_RX_ENTRE_TELEFONOS, x) & nchar(gsub("[^0-9]", "", x)) >= 12L)
  for (i in con) {
    numeros <- trimws(strsplit(x[[i]], .MTBC_RX_ENTRE_TELEFONOS)[[1]])
    numeros <- numeros[nchar(gsub("[^0-9]", "", numeros)) >= 6L]
    if (length(numeros) > 1L) out[[i]] <- numeros
  }
  out
}

# Separa los números que comparten celda. El primero queda en su columna; los demás ocupan los teléfonos que siguen,
# hasta los que admite el libro. `fuera` cuenta los que no entraron.
.mtbc_separar_telefonos <- function(df, tel) {
  numeros <- lapply(df[tel], .mtbc_telefonos_de_celda)
  extra <- list(); del_excel <- character(0); fuera <- 0L
  for (k in tel) {
    cuantos <- lengths(numeros[[k]])
    if (max(cuantos) < 2L) next
    df[[k]] <- vapply(numeros[[k]], `[[`, "", 1L)
    for (i in seq_len(max(cuantos))[-1L]) {
      v <- vapply(numeros[[k]], function(p) if (length(p) >= i) p[[i]] else NA_character_, "")
      if (length(tel) + length(extra) >= .MBP_TELEFONOS_MAX) { fuera <- fuera + sum(!is.na(v)); next }
      extra[[length(extra) + 1L]] <- v
      del_excel <- c(del_excel, k)
    }
  }
  list(df = df, extra = extra, del_excel = del_excel, fuera = fuera)
}

# ---- Código numerado -----------------------------------------------------------------------------------------

# Una base sin código: cada fila lleva su número de orden, que no cambia al corregir las columnas. Desde la segunda
# ronda lleva también la ronda, para no repetir los códigos de la anterior.
.mtbc_con_codigo_numerado <- function(df, ronda) {
  df[[.MTBC_CODIGO_NUMERADO]] <- sprintf("%s%04d", if (as.integer(ronda) > 1L) sprintf("R%d-", as.integer(ronda)) else "C", seq_len(nrow(df)))
  df
}
