# El tipo de medida (nominal, ordinal o escala) dentro del .sav, sin componentes adicionales.
#
# haven escribe etiquetas, formatos y perdidos, pero no la medida: en un equipo sin pyreadstat toda variable llegaba a
# SPSS como Escala. El formato la guarda en el registro 7, subtipo 11 ("variable display parameter"): tres enteros por
# segmento de variable (medida, ancho y alineación). Aquí se escribe ahí mismo, sin tocar los datos, y se vuelve a leer.

.SAV_MEDIDAS <- c(nominal = 1L, ordinal = 2L, scale = 3L)
.SAV_AVISO_MEDIDAS_EN_RESPALDO <- "Las etiquetas van en el archivo. El tipo de medida va en el respaldo para SPSS."

# Recorre el diccionario del .sav, que nunca va comprimido. Devuelve dónde empieza el registro de presentación, cuántos
# enteros trae y la variable de cada segmento, o NULL si el archivo no tiene la forma esperada.
.sav_registro_medidas <- function(b) {
  entero <- function(p, n = 1L) readBin(b[p:(p + 4L * n - 1L)], "integer", n = n, size = 4L, endian = "little")
  texto <- function(p, n) if (n > 0L) rawToChar(b[p:(p + n - 1L)][b[p:(p + n - 1L)] != as.raw(0)]) else ""
  if (length(b) < 180L || !texto(1L, 4L) %in% c("$FL2", "$FL3") || !entero(65L) %in% c(2L, 3L)) return(NULL)
  p <- 177L
  cortos <- character(0)
  nombres <- anchos <- ""
  inicio <- total <- NA_integer_
  repeat {
    tipo <- entero(p)
    if (tipo == 2L) {
      if (entero(p + 4L) != -1L) cortos <- c(cortos, trimws(texto(p + 24L, 8L)))
      sig <- p + 32L
      if (entero(p + 8L) == 1L) sig <- sig + 4L + 4L * as.integer(ceiling(entero(sig) / 4))
      p <- sig + 8L * abs(entero(p + 12L))
    } else if (tipo == 3L) {
      n <- entero(p + 4L)
      p <- p + 8L
      for (k in seq_len(n)) p <- p + 8L + 8L * as.integer(ceiling((as.integer(b[p + 8L]) + 1L) / 8))
    } else if (tipo == 4L) {
      p <- p + 8L + 4L * entero(p + 4L)
    } else if (tipo == 6L) {
      p <- p + 8L + 80L * entero(p + 4L)
    } else if (tipo == 7L) {
      largo <- entero(p + 8L) * entero(p + 12L)
      sub <- entero(p + 4L)
      if (sub == 11L) { inicio <- p + 16L; total <- entero(p + 12L) }
      if (sub == 13L) nombres <- texto(p + 16L, largo)
      if (sub == 14L) anchos <- texto(p + 16L, largo)
      p <- p + 16L + largo
    } else if (tipo == 999L) {
      break
    } else {
      return(NULL)
    }
  }
  pares <- function(x) {
    x <- strsplit(strsplit(x, "\t", fixed = TRUE, useBytes = TRUE)[[1]], "=", fixed = TRUE, useBytes = TRUE)
    x <- x[lengths(x) == 2L]
    stats::setNames(vapply(x, `[[`, "", 2L), vapply(x, `[[`, "", 1L))
  }
  largos <- pares(nombres)
  muy_largos <- pares(anchos)
  # Un texto de más de 255 bytes ocupa varios segmentos seguidos, cada uno con su propia entrada.
  dueno <- character(length(cortos))
  k <- 1L
  while (k <= length(cortos)) {
    corto <- cortos[[k]]
    n <- if (corto %in% names(muy_largos)) max(1L, as.integer(ceiling(as.numeric(muy_largos[[corto]]) / 252))) else 1L
    dueno[k:min(length(cortos), k + n - 1L)] <- if (corto %in% names(largos)) largos[[corto]] else corto
    k <- k + n
  }
  Encoding(dueno) <- "UTF-8"
  if (is.na(inicio) || !length(dueno) || !total %in% (length(dueno) * 2:3)) return(NULL)
  list(inicio = inicio, por_segmento = total %/% length(dueno), variables = dueno)
}

.sav_leer_bytes <- function(path) readBin(path, "raw", n = file.size(path))

#' Medida de cada variable tal como quedó en el .sav: 1 nominal, 2 ordinal, 3 escala, 0 sin declarar
#' @noRd
.sav_medidas_del_archivo <- function(path) {
  b <- .sav_leer_bytes(path)
  reg <- .sav_registro_medidas(b)
  if (is.null(reg)) return(NULL)
  n <- length(reg$variables)
  v <- readBin(b[reg$inicio + seq_len(4L * reg$por_segmento * n) - 1L], "integer", n = reg$por_segmento * n, size = 4L, endian = "little")
  unico <- !duplicated(reg$variables)
  stats::setNames(v[seq(1L, length(v), by = reg$por_segmento)][unico], reg$variables[unico])
}

#' Escribe en el .sav la medida de cada columna y la vuelve a leer
#'
#' @param df El data frame que se escribió, con su atributo `measure`.
#' @return `TRUE` si el archivo quedó con la medida de todas las variables; si no, `FALSE` y el archivo sin cambios.
#' @noRd
.sav_fijar_medidas <- function(path, df) {
  medida <- vapply(df, function(x) as.character(attr(x, "measure", exact = TRUE) %||% NA_character_)[1], character(1))
  esperado <- .SAV_MEDIDAS[medida]
  names(esperado) <- names(df)
  esperado <- esperado[!is.na(esperado)]
  coincide <- function(archivo) {
    leido <- .sav_medidas_del_archivo(archivo)
    !is.null(leido) && all(names(esperado) %in% names(leido)) && all(leido[names(esperado)] == esperado)
  }
  tryCatch({
    if (coincide(path)) return(TRUE)
    b <- .sav_leer_bytes(path)
    reg <- .sav_registro_medidas(b)
    if (is.null(reg)) return(FALSE)
    for (k in which(reg$variables %in% names(esperado))) {
      desde <- reg$inicio + 4L * reg$por_segmento * (k - 1L)
      b[desde:(desde + 3L)] <- writeBin(esperado[[reg$variables[k]]], raw(), size = 4L, endian = "little")
    }
    nuevo <- tempfile(fileext = ".sav")
    on.exit(unlink(nuevo, force = TRUE), add = TRUE)
    writeBin(b, nuevo)
    # Se entrega solo si otro lector abre el archivo con las mismas variables.
    ok <- coincide(nuevo) && identical(names(haven::read_sav(nuevo, n_max = 1)), names(haven::read_sav(path, n_max = 1)))
    ok && file.copy(nuevo, path, overwrite = TRUE)
  }, error = function(e) FALSE)
}
