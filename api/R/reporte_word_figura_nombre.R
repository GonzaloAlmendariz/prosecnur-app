# Nombre de las figuras del Word. En una presentación, quien expone dice qué es una lámina sin título; en el documento
# queda "Gráfico N° 2" y así pasa al índice. La revisión previa de la app ofrece escribir el título; aquí se avisa de los
# que igual salieron sin él, y la cobertura de un solo público sin padrón, que es una cifra, va como texto y no como figura.

#' Texto de una cobertura que es una sola cifra (`NULL` si dibuja algo que comparar)
#' @keywords internal
.word_cobertura_en_texto <- function(p) {
  espec <- attr(p, "pulso_espec", exact = TRUE)
  if (!identical(espec$tipo, "cobertura") || isTRUE(espec$con_barras) || NROW(espec$extras)) return(NULL)
  pb <- espec$publicos
  if (NROW(pb) != 1L || !is.finite(pb$casos)) return(NULL)
  cuenta <- sprintf("%s %s", pb$texto_casos, if (pb$casos == 1) "caso" else "casos")
  # La base única del estudio se rotula "casos" en la lámina: aquí la palabra ya está en la cuenta.
  if (identical(tolower(as.character(pb$rotulo)), "casos")) sprintf("El estudio tiene %s.", cuenta) else sprintf("%s: %s.", .word_mayuscula_inicial(pb$rotulo), cuenta)
}

#' Aviso de las figuras que salieron sin título (`NULL` sin ninguna)
#' @param numeros Números de las figuras, tal como los lleva el documento.
#' @keywords internal
.word_aviso_sin_titulo <- function(numeros) {
  if (!length(numeros)) return(NULL)
  n <- as.character(numeros)
  if (length(n) == 1L) return(sprintf("El gráfico %s sale sin título en el Word. Se escribe en la revisión previa.", n))
  sprintf("Los gráficos %s y %s salen sin título en el Word. Se escriben en la revisión previa.", paste(utils::head(n, -1L), collapse = ", "), utils::tail(n, 1L))
}
