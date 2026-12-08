# =============================================================================
# graficos_regla_escala_fuera.R — la nota de la escala dice por qué una pregunta de escala no cuenta (P25)
# =============================================================================
#
# En el proyecto de práctica de una base, el Panorama decía "Se muestran las 22 preguntas de escala" y la Escala bajo
# 60% "Se muestra 1 bajo 60%, de 21 preguntas de escala". La pregunta de diferencia era `ciclo` ("Nivel curricular",
# de Quinto a Décimo ciclo, una lista declarada ordinal): es pregunta de escala para las dos
# (`.regla_preguntas_es_escala`), pero la Escala dibuja todas sus filas con UNA leyenda y deja fuera las preguntas cuya
# escala no se alinea con la de la mayoría (`.escala_arm_motivo`, graficos_escala_armonizada.R); el Panorama mide cada
# pregunta por separado y no tiene esa restricción. La diferencia es de la lámina, no un error del universo: lo que
# faltaba es que la nota lo dijera. El motivo ya viajaba como aviso; ahora también va en la nota, con el número.
# Desde el 08-12 `ciclo` ya no es pregunta de escala (declarar ordinal una lista que no valora nada no la vuelve
# escala, graficos_regla_escala.R); la nota sigue para cualquier pregunta de escala de verdad que la Escala deje fuera.

# Los motivos de `.escala_arm_motivo` están escritos en plural ("tienen otro número de opciones…"); para una sola
# pregunta, el verbo va en singular.
.REGLA_ESCALA_FUERA_SINGULAR <- c("^tienen " = "tiene ", "^van " = "va ", "^reparten " = "reparte ", "^traen " = "trae ")

#' Frase de la nota con las preguntas de escala que la lámina deja fuera por su escala
#'
#' @param motivos Un motivo de `.escala_arm_motivo` por pregunta que quedó fuera.
#' @return Una frase por motivo, unidas con espacio; `NULL` si no hay ninguna.
#' @keywords internal
.regla_escala_fuera_texto <- function(motivos) {
  motivos <- as.character(unlist(motivos))
  if (!length(motivos)) return(NULL)
  tab <- table(factor(motivos, levels = unique(motivos)))
  frases <- vapply(names(tab), function(mo) {
    n <- as.integer(tab[[mo]])
    if (n == 1L) {
      for (p in names(.REGLA_ESCALA_FUERA_SINGULAR)) mo <- sub(p, .REGLA_ESCALA_FUERA_SINGULAR[[p]], mo)
      sprintf("1 pregunta de escala no cuenta porque %s.", mo)
    } else {
      sprintf("%s preguntas de escala no cuentan porque %s.", .regla_preguntas_cifra(n), mo)
    }
  }, character(1), USE.NAMES = FALSE)
  paste(frases, collapse = " ")
}
