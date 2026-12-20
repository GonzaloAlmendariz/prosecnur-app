# Título de la lámina para la figura Word de una batería (W1, 2026-12-19: el subtítulo de la lámina, si lo hay, es el tema).
#
# Hallazgo de la práctica de Procesamiento (2026-12-06): en el Word del informe de gráficos las figuras de batería
# salían solo con "Gráfico N° 7", mientras la lámina del PPT se titula "Gestión de la Unidad"; las figuras de una pregunta
# sí llevan su enunciado. D-b (2026-10-22) había dejado sin título la figura única de una batería porque con el título de
# la lámina salían varias figuras con el mismo rótulo. Aquí la figura toma el título de la lámina solo cuando es la única
# figura que sale de ella: lámina con un solo gráfico. Si el Word parte la batería en varias figuras, cada parte repite el
# mismo título (ítem 30, Gonzalo 2026-12-08). El título declarado en `word_titulo_figura` sigue mandando.

#' Marca cada gráfico de una lámina de un solo gráfico con el título de esa lámina (`.word_titulo_lamina`)
#'
#' @param plan Plan `ppt_plan` (o lista de `ppt_slide`).
#' @return El plan, con el campo en los elementos que lo admiten.
#' @keywords internal
.word_plan_titulo_lamina <- function(plan) {
  if (!is.list(plan)) return(plan)
  for (k in seq_along(plan)) {
    s <- plan[[k]]
    if (!inherits(s, "ppt_slide") || !is.list(s$slots)) next
    es_el <- vapply(s$slots, function(x) inherits(x, "ppt_element"), TRUE)
    if (sum(es_el) != 1L) next   # con dos o más gráficos el título es de la lámina, no de cada figura
    # W1: el tema. Con subtítulo, el subtítulo (en el PPT el título suele ser el hallazgo y el subtítulo, la pregunta).
    titulo <- .word_rotulo_titulo(s$slots$subtitle %||% s$subtitle)
    if (!nzchar(titulo)) titulo <- .word_rotulo_titulo(s$slots$title %||% s$title)
    if (!nzchar(titulo)) next
    j <- which(es_el)
    el <- s$slots[[j]]
    if (identical(el$modo %||% "", "multilista")) next   # varios bloques: varias figuras
    el$.word_titulo_lamina <- titulo
    s$slots[[j]] <- el
    plan[[k]] <- s
  }
  plan
}

#' Las figuras sin título de un elemento toman el de su lámina
#'
#' Una batería que el Word parte en varias figuras repite en cada parte el mismo título, tal cual, sin "(1 de 2)"
#' (Gonzalo, 2026-12-08, ítem 30 del checklist de Procesamiento).
#' @param piezas Lista de `list(sub, titulo)` de `.word_multi_piezas_cortes()`.
#' @param block_data Bloque del elemento (con `.word_titulo_lamina` si su lámina tiene un solo gráfico).
#' @keywords internal
.word_piezas_titulo_lamina <- function(piezas, block_data) {
  lam <- .word_rotulo_titulo(block_data$.word_titulo_lamina)
  if (!length(piezas) || !nzchar(lam)) return(piezas)
  for (k in seq_along(piezas)) {
    if (nzchar(.word_rotulo_titulo(piezas[[k]]$titulo))) next   # ya tiene título: el declarado o su enunciado
    piezas[[k]]$titulo <- lam
  }
  piezas
}
