# Animación al comparar del tablero (contrato E3, sección 22; diseño de Comparar gráficos,
# docs/qa/diseno-comparar-graficos-2026-11-24.md, decisión de Gonzalo del 2026-11-24).
#
# Cómo pasa un gráfico a sus grupos al pulsar "Comparar por", y cómo vuelve. Se elige una vez en el formato
# del tablero, junto al tema, se guarda con el documento y el tablero publicado anima igual. Vive en
# `tema.animacion_comparar`, al lado de `tema.modo`:
#
#   "vuelo"     cada marca vuela a la suya; es la de partida
#   "division"  la marca del total se parte en las de los grupos
#   "fundido"   el gráfico sin comparar sale y entra el comparado
#
# `tema` es un contenedor libre (solo valores escalares), pero esta clave tiene valores cerrados: otro valor
# falla con E_TABLERO_INVALIDO. Ausente o nula vale "vuelo". El modelo no la escribe cuando falta, así un
# documento guardado antes se lee y se guarda igual que antes; quien dibuja lee la ausencia como "vuelo",
# también el visor del paquete publicado. Movimiento reducido y muchas marcas (que se funden) son reglas de
# quien dibuja, no del documento.

TABLERO_ANIMACIONES_COMPARAR <- c("vuelo", "division", "fundido")

#' Valida `tema.animacion_comparar` (lo llama `.tablero_norm_tema`)
#' @param tema Tema ya leído como objeto de valores escalares.
#' @return El tema tal cual.
#' @keywords internal
.tablero_norm_animacion_comparar <- function(tema) {
  x <- tema$animacion_comparar
  if (is.null(x)) return(tema)
  if (!(is.character(x) && length(x) == 1L && !is.na(x) && x %in% TABLERO_ANIMACIONES_COMPARAR)) {
    v <- sprintf("'%s'", TABLERO_ANIMACIONES_COMPARAR)
    .tablero_invalido("E_TABLERO_INVALIDO",
      sprintf("La animación al comparar ('tema.animacion_comparar') debe ser %s o %s.",
              paste(v[-length(v)], collapse = ", "), v[length(v)]),
      campo = "tema.animacion_comparar", admitidas = as.list(TABLERO_ANIMACIONES_COMPARAR))
  }
  tema
}
