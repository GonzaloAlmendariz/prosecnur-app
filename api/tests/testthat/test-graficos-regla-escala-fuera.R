source("setup-load-all.R")

# P25: en el proyecto de práctica el Panorama decía "Se muestran las 22 preguntas de escala" y la Escala bajo 60%
# "de 21 preguntas de escala". La de diferencia era `ciclo` (Quinto a Décimo ciclo), una lista declarada ordinal: es
# pregunta de escala para las dos, pero la Escala dibuja sus filas con una sola leyenda y la deja fuera porque tiene otro
# número de opciones que la escala de la mayoría. La diferencia es de la lámina; la nota tiene que decir por qué.
# Desde el 08-12 `ciclo` no es de escala (decisión de Gonzalo: una lista ordinal que no valora nada no cuenta), así que el
# caso se arma con una lista declarada ordinal que sí valora y tiene seis opciones: "Utilidad de la tutoría".

.ef_inst <- function() list(
  survey = data.frame(name = c(paste0("p", 1:4), "util"), type = c(rep("select_one lk", 4), "select_one lu"),
                      list_name = c(rep("lk", 4), "lu"),
                      label = c("Reglamentos", "Biblioteca", "Salud", "Tutoría", "Utilidad de la tutoría"), stringsAsFactors = FALSE),
  choices = rbind(
    data.frame(list_name = "lk", name = c("1", "2", "3", "4", "9"),
               label = c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "Sin información"),
               stringsAsFactors = FALSE),
    data.frame(list_name = "lu", name = as.character(1:6),
               label = c("Nada útil", "Muy poco útil", "Poco útil", "Algo útil", "Útil", "Muy útil"),
               stringsAsFactors = FALSE)),
  orders_list = NULL,
  listas_ordinales_declaradas = "lu")

.ef_fuentes <- function() {
  acuerdo <- c(18, 10, 16, 8)
  d <- as.data.frame(lapply(acuerdo, function(k) c(rep(c("3", "4"), length.out = k), rep(c("1", "2", "9"), length.out = 20 - k))),
                     stringsAsFactors = FALSE)
  names(d) <- paste0("p", 1:4)
  d$util <- rep(as.character(1:6), length.out = 20)
  list(data_sources = list(estudiantes = d), inst_sources = list(estudiantes = .ef_inst()))
}

.EF_FRASE <- "1 pregunta de escala no cuenta porque tiene otro número de opciones que la escala de la mayoría."

test_that("el panorama cuenta la lista ordinal y la escala no; la nota de la escala dice por qué", {
  src <- .ef_fuentes()
  pan <- .regla_preguntas_de_elemento(p_panorama(vars = "estudiantes$*", corte = c("3", "4"), regla = list(tipo = "todas")), src)
  esc <- .regla_preguntas_de_elemento(p_barras_divergentes(vars = "estudiantes$*", regla = list(tipo = "bajo_umbral", umbral = 60)), src)
  expect_identical(pan$evaluacion$total, 5L)
  expect_true("estudiantes$util" %in% pan$vars)
  expect_identical(esc$evaluacion$total, 4L)
  expect_false("estudiantes$util" %in% esc$evaluacion$candidatas$tema)
  expect_identical(esc$evaluacion$texto,
                   paste("Se muestran las 2 bajo 60%, de 4 preguntas de escala.", .EF_FRASE, "Ordenado por Top Two Box, de menor a mayor."))
  # El aviso de siempre sigue; la nota no reemplaza la frase de la regla, que la lámina reescribe si muestra menos.
  expect_true("1 pregunta queda fuera: tienen otro número de opciones que la escala de la mayoría." %in% esc$avisos)
  expect_identical(esc$texto_base, "Se muestran las 2 bajo 60%, de 4 preguntas de escala.")
  # Sin preguntas fuera, la nota no cambia.
  sin <- .regla_preguntas_de_elemento(p_barras_divergentes(vars = paste0("estudiantes$p", 1:4), regla = list(tipo = "bajo_umbral", umbral = 60)), src)
  expect_false(grepl("no cuenta", sin$evaluacion$texto))
})

test_that("el conteo de la tarjeta y la lámina dicen la misma nota", {
  skip_if_not_installed("ggplot2")
  src <- .ef_fuentes()
  cnt <- .regla_preguntas_conteo("p_barras_divergentes", list(vars = list("estudiantes$*"), estilo = "resumen",
                                                              regla = list(tipo = "bajo_umbral", umbral = 60)), src)
  expect_match(cnt$texto_regla, .EF_FRASE, fixed = TRUE)
  plan <- p_plan(slides = list(p_slide_1_grafico(
    p_barras_divergentes(vars = "estudiantes$*", estilo = "resumen", regla = list(tipo = "bajo_umbral", umbral = 60)), titulo = "Bajo 60")))
  out <- suppressWarnings(reporte_ppt_plan(data = src$data_sources, instrumento = src$inst_sources, plan = plan,
                                           solo_lista = TRUE, mensajes_progreso = FALSE))
  espec <- attr(out$rendered[[1]], "pulso_espec")
  expect_identical(espec$texto_regla, cnt$texto_regla)
})

test_that("la frase va en singular con una pregunta y en plural con varias, una por motivo", {
  expect_null(.regla_escala_fuera_texto(character(0)))
  expect_identical(.regla_escala_fuera_texto("van en sentido contrario a la escala de la mayoría"),
                   "1 pregunta de escala no cuenta porque va en sentido contrario a la escala de la mayoría.")
  expect_identical(
    .regla_escala_fuera_texto(c("tienen otro número de opciones que la escala de la mayoría",
                                "tienen otro número de opciones que la escala de la mayoría",
                                "su punto medio no es neutral como el de la escala de la mayoría")),
    paste("2 preguntas de escala no cuentan porque tienen otro número de opciones que la escala de la mayoría.",
          "1 pregunta de escala no cuenta porque su punto medio no es neutral como el de la escala de la mayoría."))
})
