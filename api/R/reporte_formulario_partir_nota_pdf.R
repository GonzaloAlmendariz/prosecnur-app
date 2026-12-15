# Nota larga que no cabe en lo que queda de la pagina.
#
# El paginado de `formulario_pdf_render()` no parte las notas: una nota de ancho
# completo que no cabe en el espacio libre salta entera a la pagina siguiente. El
# consentimiento informado del estudio de hostigamiento de la UNSA (949 palabras,
# casi una pagina) dejaba la pagina 1 con solo el titulo y todo el texto en la 2.
#
# Aqui la nota se parte ANTES de un titulillo en negrita (el comienzo de un
# apartado del texto: "Confidencialidad...", "Riesgos..."), nunca a mitad de un
# apartado. El primer tramo lleva lo que cabe; el resto sigue en la pagina
# siguiente y conserva el `keep_with_next` de la nota entera, de modo que la
# pregunta que introduce (la declaracion de consentimiento) no queda sola.
# `medir(bloque)` es la altura al ancho donde se dibuja (la del render).

# Solo se parte una nota de al menos este alto (npc, un cuarto de pagina): una
# nota corta que introduce una pregunta sigue saltando con ella, como siempre.
.FORM_PDF_NOTA_LARGA_MIN <- 0.25

# Un tramo no se deja de menos de este alto (npc, unas cinco lineas): evita un
# apartado suelto al pie de la pagina.
.FORM_PDF_NOTA_TRAMO_MIN <- 0.06

.form_pdf_nota_partible <- function(block, medir) {
  identical(block$kind %||% "", "question") && identical(block$type %||% "", "note") &&
    isTRUE(block$full_width) && is.null(block$tabla_md) &&
    length(block$label_rt %||% list()) > 2L &&
    medir(block) >= .FORM_PDF_NOTA_LARGA_MIN
}

# Tramo de `block` con las piezas de texto `idx` (el primero no arrastra a la
# pregunta siguiente; el ultimo conserva su `keep_with_next` y su pase).
.form_pdf_tramo_nota <- function(block, idx, ultimo) {
  b <- block
  b$label_rt <- block$label_rt[idx]
  b$label <- paste0(vapply(b$label_rt, function(r) as.character(r$t %||% ""), character(1)), collapse = "")
  if (!ultimo) {
    b$keep_with_next <- FALSE
    b$skip <- ""
  }
  b
}

# Parte `block` en lo que cabe en `limite` y el resto; NULL si no se puede
# partir sin dejar un tramo de menos de `.FORM_PDF_NOTA_TRAMO_MIN`.
.form_pdf_partir_nota <- function(block, limite, medir) {
  if (!.form_pdf_nota_partible(block, medir)) return(NULL)
  rt <- block$label_rt
  negrita <- vapply(rt, function(r) isTRUE(r$b), logical(1))
  # Comienzo de apartado: una pieza en negrita que sigue a una oracion terminada
  # y no a mitad de frase (un correo o un nombre en negrita dentro del parrafo no
  # abre apartado).
  texto <- vapply(rt, function(r) as.character(r$t %||% ""), character(1))
  anterior_cierra <- c(FALSE, grepl("[.!?:;)]\\s*$", texto[-length(texto)]))
  cortes <- which(negrita & c(FALSE, !negrita[-length(negrita)]) & anterior_cierra &
                    !grepl("@", texto, fixed = TRUE))
  cortes <- cortes[cortes > 1L]
  if (!length(cortes)) return(NULL)
  alto <- vapply(cortes, function(k) medir(.form_pdf_tramo_nota(block, seq_len(k - 1L), ultimo = FALSE)), numeric(1))
  ok <- which(alto <= limite & alto >= .FORM_PDF_NOTA_TRAMO_MIN)
  if (!length(ok)) return(NULL)
  k <- cortes[max(ok)]
  list(primero = .form_pdf_tramo_nota(block, seq_len(k - 1L), ultimo = FALSE),
       resto = .form_pdf_tramo_nota(block, k:length(rt), ultimo = TRUE))
}
