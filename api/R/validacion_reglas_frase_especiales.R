# Los códigos especiales de la casa (90, 94 a 99) en la frase de una regla.
#
# La regla sembrada "Fuera de la lista de opciones" admite, además de las
# opciones de la pregunta, los códigos especiales (`.semilla_valores_especiales`)
# para no marcar un "No sabe" que el formulario no declaró. Listados como
# valores sueltos, la frase decía "no está entre Mujer, Hombre, 90, 94, 95..."
# y el catálogo avisaba que la regla compara con valores que no están entre
# las opciones, que es justo lo que la regla quiere. Aquí se separan: las
# opciones van con su rótulo y los especiales sin rótulo van al final, en una
# sola frase, sin anotarse como valores fuera de las opciones.

.vrf_separar_especiales <- function(valores, var, ctx) {
  valores <- as.character(unlist(valores %||% character(0)))
  v <- as.character(var %||% "")[1]
  ops <- if (!is.null(ctx) && !is.na(v) && nzchar(v)) ctx$opciones[[v]] else NULL
  conocidos <- if (length(ops)) c(names(ops), as.character(unlist(ops))) else character(0)
  especial <- valores %in% .semilla_valores_especiales & !(valores %in% conocidos)
  # Solo cuando la pregunta tiene opciones y algún valor sí es una de ellas: en
  # otra pregunta un 99 puede ser un valor de verdad.
  if (!length(ops) || !any(!especial)) especial[] <- FALSE
  list(lista = valores[!especial], especiales = valores[especial])
}

.vrf_cola_especiales <- function(especiales, en_lista) {
  if (!length(especiales)) return(list())
  cods <- .vrc_enumerar_o(especiales)
  .vrf_t(if (en_lista) sprintf(", ni es un código especial (%s)", cods)
         else sprintf(", o un código especial (%s)", cods))
}

.vrc_enumerar_o <- function(x) {
  if (length(x) <= 1L) return(paste(x, collapse = ""))
  paste(paste(x[-length(x)], collapse = ", "), "o", x[length(x)])
}

# "no está entre A, B y C, ni es un código especial (...)" o "es A, B o C, o un
# código especial (...)", según `excluye`.
.vrf_conjunto <- function(x, ctx, excluye) {
  partes <- .vrf_separar_especiales(.vrf_sin_rotulos_repetidos(x$values, x$var, ctx), x$var, ctx)
  c(.vrf_q(x$var, ctx), .vrf_t(if (excluye) " no está entre " else " es "),
    .vrf_lista_valores(partes$lista, x$var, ctx, conector = if (excluye) " y " else " o "),
    .vrf_cola_especiales(partes$especiales, en_lista = excluye))
}

# La regla automática "Código fuera de la lista" (validacion_ast_infer_catalogo.R)
# admite cada opción por su código y por su rótulo, para no marcar una base que
# guarda el texto. Como la frase traduce el código a su rótulo, cada opción salía
# dos veces: "no está entre Mujer, Hombre, Prefiero no responder, Mujer, Hombre y
# Prefiero no responder" (demo del 16-12). Un rótulo cuyo código ya está en la
# lista se quita; un rótulo suelto, sin su código, se conserva.
.vrf_sin_rotulos_repetidos <- function(valores, var, ctx) {
  valores <- as.character(unlist(valores %||% character(0)))
  v <- as.character(var %||% "")[1]
  ops <- if (!is.null(ctx) && !is.na(v) && nzchar(v)) ctx$opciones[[v]] else NULL
  if (!length(ops) || !length(valores)) return(valores)
  cods <- names(ops)
  rots <- as.character(unlist(ops))
  repetido <- valores %in% rots[cods %in% valores] & !(valores %in% cods)
  unique(valores[!repetido])
}
