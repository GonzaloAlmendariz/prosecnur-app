# =============================================================================
# Promedio al pie de las barras categóricas (`mostrar_promedio`)
# =============================================================================
#
# Revisión de paridad del 2026-11-22: el promedio del pie promediaba también los
# códigos de no respuesta. `E7_foreigners` de `acnur_acg` (escala 1 a 4 más 98
# "No sabe / No opina") daba 17.62; `p16_5` de `acrconta` (1 a 4 más 5 "SIN INF")
# daba 3.53. Entran solo las opciones sustantivas, con el detector único de no
# respuesta (`.graficos_no_sustantivos_escala`), el mismo con el que el tablero
# decide si publica el promedio de una escala.

.prom_escala_fixture <- function(codigo_especial = "98", rotulo_especial = "No sabe / No opina", peso = NULL) {
  df <- data.frame(
    p1 = c(rep("1", 4), rep("2", 6), rep("3", 10), rep(codigo_especial, 5)),
    stringsAsFactors = FALSE
  )
  if (!is.null(peso)) df$peso <- peso
  list(
    data = df,
    instrumento = list(
      survey = data.frame(name = "p1", type = "select_one e", list_name = "e", label = "Pregunta 1",
                          stringsAsFactors = FALSE),
      choices = data.frame(
        list_name = "e", name = c("1", "2", "3", codigo_especial),
        label = c("En desacuerdo", "De acuerdo", "Totalmente de acuerdo", rotulo_especial),
        stringsAsFactors = FALSE
      ),
      orders_list = NULL
    )
  )
}

.prom_escala_lamina <- function(fx) {
  out <- suppressMessages(reporte_ppt_plan(
    data = fx$data, instrumento = fx$instrumento,
    plan = list(diapo_001 = p_slide_1_grafico(grafico = p_barras_categoricas("p1", mostrar_promedio = TRUE))),
    solo_lista = TRUE, mensajes_progreso = FALSE
  ))
  p <- out$rendered[[1]]
  list(promedio = attr(p, "pulso_barras_categoricas_promedio"), nota = attr(p, "pulso_espec")$nota,
       rotulos = attr(p, "pulso_espec")$rotulos)
}

test_that("el promedio del pie deja fuera el código 98 de no respuesta", {
  fx <- .prom_escala_fixture()
  lam <- .prom_escala_lamina(fx)
  # (4*1 + 6*2 + 10*3) / 20; con el 98 dentro daba 21.44.
  expect_equal(lam$promedio, 2.3, tolerance = 1e-9)
  expect_match(lam$nota, "Promedio: 2.3", fixed = TRUE)
  # La opción sigue en la lámina: solo sale del promedio.
  expect_length(lam$rotulos, 4L)
})

test_that("el promedio deja fuera un SIN INF con código contiguo a la escala", {
  fx <- .prom_escala_fixture(codigo_especial = "4", rotulo_especial = "SIN INF")
  lam <- .prom_escala_lamina(fx)
  expect_equal(lam$promedio, 2.3, tolerance = 1e-9)
})

test_that("una opción que la lista declara sustantiva entra aunque su código sea 9x", {
  fx <- .prom_escala_fixture(codigo_especial = "90", rotulo_especial = "Excelente")
  fx$instrumento$choices$especial <- c("", "", "", "no")
  lam <- .prom_escala_lamina(fx)
  expect_equal(lam$promedio, (4 * 1 + 6 * 2 + 10 * 3 + 5 * 90) / 25, tolerance = 1e-9)
})

test_that("con peso, el promedio es el ponderado de los casos con respuesta sustantiva", {
  peso <- c(rep(2, 4), rep(1, 6), rep(0.5, 10), rep(3, 5))
  fx <- .prom_escala_fixture(peso = peso)
  lam <- .prom_escala_lamina(fx)
  expect_equal(lam$promedio, (8 * 1 + 6 * 2 + 5 * 3) / 19, tolerance = 1e-9)
})

test_that("el cálculo resuelve rótulos contra la lista y exige dos códigos sustantivos", {
  prom <- prosecnurapp:::.graficos_promedio_escala
  ch <- data.frame(
    list_name = "e", name = c("1", "2", "3", "4", "5"),
    label = c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF"),
    stringsAsFactors = FALSE
  )
  # La forma de `p16_5`: la tabla llega por rótulo y sin la opción que nadie eligió.
  cat <- c("En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF")
  n <- c(4, 75, 90, 3)
  expect_equal(prom(cat, n, "e", ch), (4 * 2 + 75 * 3 + 90 * 4) / 169, tolerance = 1e-9)

  # Sin lista: decide el código 9x y el rótulo.
  expect_equal(prom(c("1", "2", "98"), c(1, 1, 5)), 1.5)
  # Menos de dos códigos sustantivos: no hay escala que promediar.
  expect_null(prom(c("1", "98"), c(3, 5)))
  # Una opción sustantiva sin código numérico: no se publica un promedio parcial.
  expect_null(prom(c("1", "2", "alto"), c(3, 5, 2)))
  # Sin casos.
  expect_null(prom(c("1", "2"), c(0, 0)))
})

test_that("el graficador suelto usa la misma regla cuando calcula el promedio por su cuenta", {
  df <- data.frame(categoria = c("1", "2", "3", "98"), n = c(4, 6, 10, 5), pct = c(4, 6, 10, 5) / 25,
                   stringsAsFactors = FALSE)
  p <- graficar_barras_categoricas(df, var_categoria = "categoria", var_valor = "pct", var_n = "n", var_pct = "pct",
                                   mostrar_promedio = TRUE, exportar = "rplot")
  expect_equal(attr(p, "pulso_barras_categoricas_promedio"), 2.3, tolerance = 1e-9)
})

test_that("la no respuesta se decide con la lista completa, no con las opciones que tuvieron casos", {
  prom <- prosecnurapp:::.graficos_promedio_escala
  # "Rechazo" es el extremo de la escala porque la lista tiene "Acepto"; que nadie haya elegido "Acepto"
  # no lo convierte en no respuesta. El tablero decide igual, sobre toda la lista.
  ch <- data.frame(list_name = "e", name = c("1", "2", "3", "4"), label = c("Rechazo", "Poco", "Algo", "Acepto"),
                   stringsAsFactors = FALSE)
  expect_equal(prom(c("Rechazo", "Poco", "Algo"), c(5, 5, 5), "e", ch), 2)
})

test_that("media y rango sin ningún caso con peso sale como lámina sin datos, no como error", {
  df <- data.frame(edad = c(20, 30, 40), peso = c(0, 0, 0))
  inst <- list(survey = data.frame(name = "edad", type = "integer", list_name = NA, label = "Edad",
                                   stringsAsFactors = FALSE),
               choices = data.frame(list_name = character(0), name = character(0), label = character(0)),
               orders_list = NULL)
  out <- suppressMessages(reporte_ppt_plan(
    data = df, instrumento = inst, plan = list(diapo_001 = p_slide_1_grafico(grafico = p_media_rango("edad"))),
    solo_lista = TRUE, mensajes_progreso = FALSE
  ))
  expect_false(is.null(out$rendered[[1]]))
  expect_null(attr(out$rendered[[1]], "pulso_espec"))
})

test_that("el pie declara la base del promedio cuando no es la de la lámina", {
  lam <- .prom_escala_lamina(.prom_escala_fixture())
  # 25 respondieron la pregunta; 20 dieron una respuesta sustantiva.
  expect_match(lam$nota, "Base: 25", fixed = TRUE)
  expect_match(lam$nota, "Promedio: 2.3 (sobre 20 casos)", fixed = TRUE)

  # Sin no respuestas, la base del promedio es la de la lámina y no se repite.
  fx <- .prom_escala_fixture()
  fx$data <- fx$data[fx$data$p1 != "98", , drop = FALSE]
  lam <- .prom_escala_lamina(fx)
  expect_match(lam$nota, "Promedio: 2.3$")

  # Con peso, la base del promedio son casos sin ponderar.
  lam <- .prom_escala_lamina(.prom_escala_fixture(peso = c(rep(2, 4), rep(1, 6), rep(0.5, 10), rep(3, 5))))
  expect_match(lam$nota, "(sobre 20 casos)", fixed = TRUE)
})

test_that("una pregunta de selección múltiple no publica promedio", {
  df <- data.frame(p1 = c("1 2", "2 3", "1", "3", "2"), stringsAsFactors = FALSE)
  inst <- list(
    survey = data.frame(name = "p1", type = "select_multiple e", list_name = "e", label = "Pregunta 1",
                        stringsAsFactors = FALSE),
    choices = data.frame(list_name = "e", name = c("1", "2", "3"), label = c("Radio", "Televisión", "Internet"),
                         stringsAsFactors = FALSE),
    orders_list = NULL
  )
  lam <- .prom_escala_lamina(list(data = df, instrumento = inst))
  expect_length(lam$rotulos, 3L)
  expect_null(lam$promedio)
  expect_false(grepl("Promedio", lam$nota %||% ""))
})
