# Cifras de casos en los mensajes de los avisos del tablero.
#
# Un aviso escribe sus números como el resto del producto: miles con coma ("1,283") y el sustantivo en singular o
# en plural según el número ("1 caso", "2 casos"). Una sola implementación para los avisos del motor
# (dashboard_tablero_cruce_otra_base.R, dashboard_tablero_base_de_cruces.R, dashboard_tablero_diferencias_otra_base.R
# y `segmento_sin_columna`, dashboard_tablero_casos_fuera.R); antes cada mensaje traía la suya.

# "1,283"
.tablero_aviso_cifra <- function(x) format(as.integer(x), big.mark = ",", trim = TRUE)

# "1 caso", "1,283 casos"
.tablero_aviso_casos <- function(x) {
  sprintf("%s %s", .tablero_aviso_cifra(x), if (abs(as.integer(x)) == 1L) "caso" else "casos")
}
