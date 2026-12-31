# collection_lectura_tabla.R — la tabla de personas dentro del archivo que manda el cliente. La usan la lista de una
# campaña de correo (collection_mail_lectura.R) y la base de una telefónica
# (collection_telefonica_base_cliente_lectura.R): el mismo archivo se lee y se explica igual en las dos.
#
# El archivo trae un título encima, una fila de grupos, columnas sin encabezado o con el mismo nombre y un total al
# pie. Aquí se encuentra la tabla y lo que se decidió se devuelve en `avisos`, para mostrarlo tal cual. Las filas
# conservan su número en la hoja: un problema en la "fila 12" se busca en la fila 12.
#
# Lo que distingue a una lista de la otra (qué hoja se elige, el correo o los teléfonos de una celda, los topes y los
# códigos de error) queda en el archivo de cada una.

.CLT_FILAS_DE_MUESTRA <- 40L   # las que se miran para hallar el encabezado
.CLT_RX_TOTAL <- "^(sub ?)?total(es)?( general)?:?$"

# ---- El archivo como celdas ------------------------------------------------------------------------------------

# Un data.frame de texto: sin espacios alrededor y con NA donde no hay nada.
.clt_limpiar <- function(df) {
  df <- as.data.frame(df, stringsAsFactors = FALSE)
  df[] <- lapply(df, function(v) { v <- trimws(as.character(v)); v[!is.na(v) & !nzchar(v)] <- NA_character_; v })
  df
}

# Las celdas de una hoja desde A1, como texto y sin tomar ninguna fila por encabezado. Sin el rango, readxl quita las
# filas vacías de arriba y el número de fila ya no es el del archivo.
.clt_celdas_excel <- function(path, hoja, filas = NA_integer_) {
  .clt_limpiar(suppressMessages(suppressWarnings(readxl::read_excel(
    path, sheet = hoja, range = cellranger::cell_limits(c(1L, 1L), c(filas, NA)), col_names = FALSE,
    col_types = "text", .name_repair = "minimal"))))
}

# El separador que aparece en más líneas, fuera de las comillas: las comas de un título no lo deciden.
.clt_separador <- function(texto) {
  lineas <- strsplit(gsub("\"[^\"]*\"", "", substr(texto, 1L, 20000L)), "\r\n|\n|\r")[[1]]
  lineas <- utils::head(lineas, .CLT_FILAS_DE_MUESTRA)
  seps <- c(",", ";", "\t")
  veces <- matrix(vapply(seps, function(s) lengths(regmatches(lineas, gregexpr(s, lineas, fixed = TRUE))),
                         integer(length(lineas))), ncol = length(seps))
  if (!any(veces > 0L)) return(",")
  seps[[order(-colSums(veces > 0L), -colSums(veces))[[1L]]]]
}

# ---- El encabezado ---------------------------------------------------------------------------------------------

# Una celda que puede ser el nombre de una columna: tiene letras y es corta.
.clt_es_rotulo <- function(x) !is.na(x) & grepl("[[:alpha:]]", x) & nchar(x) <= 80L
# Una celda que solo puede ser un dato: un número, un teléfono o un correo.
.clt_es_dato <- function(x) !is.na(x) & (!grepl("[[:alpha:]]", x) | grepl("@", x, fixed = TRUE))

# La fila del encabezado: la primera que nombra casi todas las columnas de la tabla. Una fila de grupos ("Datos
# personales", "Contacto") deja columnas sin nombre y la siguiente las nombra: esa es el encabezado. Si ninguna las
# nombra casi todas, es la que está justo encima del primer dato.
.clt_fila_encabezado <- function(celdas) {
  if (!nrow(celdas) || !ncol(celdas)) return(NA_integer_)
  m <- as.matrix(utils::head(celdas, .CLT_FILAS_DE_MUESTRA))
  por_fila <- function(es) rowSums(matrix(es, nrow = nrow(m)))
  rotulos <- por_fila(.clt_es_rotulo(m))
  datos <- por_fila(.clt_es_dato(m))
  llenas <- rowSums(!is.na(m))
  if (!any(llenas > 0L)) return(NA_integer_)
  usual <- stats::median(llenas[llenas >= max(1, max(llenas) / 2)])
  # Una fila con un correo es una persona, aunque lo demás sea texto.
  persona <- por_fila(!is.na(m) & grepl("@", m, fixed = TRUE)) > 0L
  sirve <- !persona & rotulos > 0L & rotulos >= 0.6 * usual & datos <= rotulos / 3
  if (!any(sirve)) {
    primer_dato <- which(datos > 0L)
    arriba <- which(llenas > 0L & seq_along(llenas) < (if (length(primer_dato)) primer_dato[[1L]] else 1L))
    return(if (length(arriba)) max(arriba) else which(llenas > 0L)[[1L]])
  }
  i <- which(sirve)[[1L]]
  sigue <- i + 1L
  if (sigue <= nrow(m) && datos[[sigue]] == 0L && rotulos[[sigue]] > rotulos[[i]]) {
    huecos <- is.na(m[i, ]) & !is.na(m[sigue, ])
    # Sin datos debajo de la fila siguiente no hay cómo saber que es un encabezado.
    if (any(huecos) && sigue < nrow(m) && any(datos[-seq_len(sigue)] > 0L)) return(sigue)
  }
  i
}

# Letra de la columna en Excel (28 -> "AB").
.clt_letra <- function(i) {
  out <- ""
  while (i > 0L) { r <- (i - 1L) %% 26L; out <- paste0(LETTERS[r + 1L], out); i <- (i - 1L) %/% 26L }
  out
}

# Un nombre por columna: la que no tiene encabezado lleva el de su letra, y la repetida, un número.
.clt_nombres <- function(nombres, con_datos) {
  nombres <- trimws(gsub("[[:space:]]+", " ", nombres)); nombres[is.na(nombres)] <- ""
  avisos <- character(0)
  sin <- which(!nzchar(nombres) & con_datos)
  letras <- vapply(sin, .clt_letra, "")
  nombres[sin] <- sprintf("Columna %s", letras)
  if (length(sin)) {
    avisos <- sprintf(if (length(sin) == 1L) "La columna %s no tiene encabezado." else "Las columnas %s no tienen encabezado.",
                      .clt_enumerar(letras))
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

# ---- Las filas -------------------------------------------------------------------------------------------------

# Las filas del pie que no son personas: un total, o una nota suelta que ocupa una sola celda.
.clt_filas_del_pie <- function(df) {
  pie <- logical(nrow(df))
  for (i in rev(seq_len(nrow(df)))) {
    v <- unlist(df[i, ], use.names = FALSE); v <- v[!is.na(v)]
    total <- any(grepl(.CLT_RX_TOTAL, tolower(v))) && length(v) <= max(2, ncol(df) / 2)
    nota <- length(v) == 1L && ncol(df) >= 3L && nchar(v[[1L]]) > 25L && grepl(" ", v[[1L]], fixed = TRUE) &&
      !grepl("@", v[[1L]], fixed = TRUE)
    if (!total && !nota) break
    pie[[i]] <- TRUE
  }
  pie
}

.clt_enumerar <- function(x) if (length(x) < 2L) paste(x) else paste(paste(x[-length(x)], collapse = ", "), "y", x[[length(x)]])

#' De las celdas de una hoja a la tabla, con una fila por persona.
#' @param celdas data.frame de texto con NA en lo vacío (`.clt_limpiar`), sin encabezado.
#' @return NULL si no hay nada escrito; si no, list(df, filas_excel, encabezado, blancas, avisos). `blancas` son las
#'   filas vacías entre personas.
#' @keywords internal
.clt_tabla <- function(celdas) {
  cab <- .clt_fila_encabezado(celdas)
  if (is.na(cab)) return(NULL)
  cuerpo <- celdas[-seq_len(cab), , drop = FALSE]
  filas <- seq_len(nrow(cuerpo)) + cab
  con_datos <- vapply(cuerpo, function(v) any(!is.na(v)), NA)
  n <- .clt_nombres(unlist(celdas[cab, ], use.names = FALSE), con_datos)
  # Una columna sin encabezado y sin datos es formato de la hoja, no información.
  df <- cuerpo[, nzchar(n$nombres), drop = FALSE]
  names(df) <- n$nombres[nzchar(n$nombres)]
  vacia <- if (ncol(df)) rowSums(!is.na(df)) == 0L else rep(TRUE, nrow(df))
  df <- df[!vacia, , drop = FALSE]
  filas <- filas[!vacia]
  pie <- .clt_filas_del_pie(df)
  avisos <- c(if (cab > 1L) sprintf("El encabezado está en la fila %d.", cab), n$avisos,
              if (any(pie)) sprintf(if (sum(pie) == 1L) "No se lee la fila %s, que no es una persona." else "No se leen las filas %s, que no son personas.",
                                    .clt_enumerar(filas[pie])))
  df <- df[!pie, , drop = FALSE]
  filas <- filas[!pie]
  rownames(df) <- NULL
  list(df = df, filas_excel = filas, encabezado = cab, blancas = if (length(filas)) sum(vacia[seq_len(max(filas) - cab)]) else 0L,
       avisos = avisos)
}
