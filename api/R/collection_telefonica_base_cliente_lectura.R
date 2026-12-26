# collection_telefonica_base_cliente_lectura.R — la tabla de contactos dentro del archivo que manda el cliente.
#
# El cliente no manda un formato: manda su archivo. Trae un título encima de la tabla, una portada en la primera hoja,
# una hoja por público, un total al pie, columnas sin encabezado o con el mismo nombre, dos números en una celda, o es
# un CSV. La tabla la encuentra collection_lectura_tabla.R, igual que en las listas de correo. Aquí queda lo que es de las
# llamadas: qué hoja trae contactos, los teléfonos de una celda, los topes y los errores. Lo que se decidió al leer se
# devuelve en `avisos`, para que el analista lo vea antes de aceptar.
#
# Las filas conservan su número en la hoja (`filas_excel`): un problema en la "fila 12" se busca en la fila 12.

.MTBC_HOJAS_MAX <- 40L
.MTBC_CODIGO_NUMERADO <- "Código numerado"

# ---- El archivo como celdas ----------------------------------------------------------------------------------

# Las celdas de un CSV. El ancho sale de la línea más larga: un título encima de la tabla trae una sola celda.
.mtbc_celdas_csv <- function(path, filas) {
  texto <- .csv_texto_utf8(path)
  sep <- .clt_separador(texto)
  lineas <- strsplit(gsub("\"[^\"]*\"", "", texto), "\r\n|\n|\r")[[1]]
  ancho <- max(0L, lengths(regmatches(lineas, gregexpr(sep, lineas, fixed = TRUE)))) + 1L
  .clt_limpiar(.csv_leer_crudo(path, sep = sep, header = FALSE, fill = TRUE, blank.lines.skip = FALSE,
                               nrows = filas, col.names = paste0("V", seq_len(ancho))))
}

.mtbc_celdas <- function(archivo, hoja, filas) {
  if (archivo$csv) .mtbc_celdas_csv(archivo$path, filas) else .clt_celdas_excel(archivo$path, hoja, filas)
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
    t <- tryCatch(.clt_tabla(.mtbc_celdas(archivo, h, .CLT_FILAS_DE_MUESTRA)), error = function(e) NULL)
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
         celdas = .mtbc_celdas(archivo, elegida, .MTBC_MAX_FILAS + .CLT_FILAS_DE_MUESTRA))
  }, error = function(e) e)
  # Una causa ya escrita para el analista (la hoja que no existe, unas comillas sin cerrar) se dice tal cual.
  if (inherits(leido, "api_error")) .mtbc_ilegible(conditionMessage(leido), details = leido$details)
  if (inherits(leido, "error")) {
    .mtbc_ilegible(if (archivo$csv) "El CSV no se pudo leer como tabla: guárdalo en .xlsx y súbelo de nuevo."
                   else "El archivo no se pudo abrir como Excel: vuelve a guardarlo en .xlsx y súbelo de nuevo.")
  }
  tabla <- .clt_tabla(leido$celdas)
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
