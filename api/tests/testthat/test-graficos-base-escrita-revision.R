# Bases escritas cuya cifra no es la de los casos del gráfico (graficos_base_escrita_revision.R).

.ber_sesion <- function() {
  sid <- session_create()
  session_set(sid, "rp_inst", list(
    survey = data.frame(type = c("select_one sn", "select_one sn", "select_one sexo"), type_base = "select_one", name = c("p1", "p2", "sexo"),
                        label = c("Usa el servicio", "Lo recomienda", "Sexo"), list_name = c("sn", "sn", "sexo"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("sn", "sn", "sexo", "sexo"), name = c("1", "2", "1", "2"),
                         label = c("Sí", "No", "Hombre", "Mujer"), stringsAsFactors = FALSE)))
  # 10 casos: p1 la responden todos, p2 sólo 7, y uno de esos 7 no dio su sexo.
  session_set(sid, "rp_data", data.frame(p1 = rep(c("1", "2"), 5), p2 = c("1", "2", "1", "1", "2", "1", "1", NA, NA, NA),
                                         sexo = c(NA, "2", "1", "2", "1", "2", "1", "2", "1", "2"), stringsAsFactors = FALSE))
  sid
}
.ber_lamina <- function(base, args = list(var = "p2"), ...) {
  list(id = "s1", tipo = "p_slide_1_grafico_narrativo",
       payload = list(titulo = "T", base = base, grafico = list(graficador = "p_barras_agrupadas", args = args), ...))
}

test_that("una base escrita con el total de la fuente se lista con los casos de la pregunta y se puede ligar a los datos", {
  sid <- .ber_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- .graficos_base_escrita_revisar(sid, list(.ber_lamina("Base: 10 encuestas"), .ber_lamina("Base: 10", list(var = "p1"))))
  expect_length(r, 1L)
  expect_identical(as.integer(r[[1]]$casos), 7L)
  expect_identical(r[[1]]$propuesta, "")
})

test_that("un texto con su explicación conserva sus palabras y cambia sólo la cifra", {
  sid <- .ber_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- .graficos_base_escrita_revisar(sid, list(.ber_lamina("Base: 10 hogares del distrito (100%)")))
  expect_identical(r[[1]]$propuesta, "Base: 7 hogares del distrito (100%)")
})

test_that("no se listan la base correcta, la confirmada, la que no trae una sola cifra ni la que no se puede contar", {
  sid <- .ber_sesion(); on.exit(session_delete(sid), add = TRUE)
  sin_aviso <- list(
    .ber_lamina("Base: 7 encuestas"), .ber_lamina(NULL), .ber_lamina(""), .ber_lamina("Base: total de hogares"),
    .ber_lamina("Base: 4 docentes y 6 estudiantes"),
    .ber_lamina("Base: 10 encuestas", meta = list(base_confirmada = "Base: 10 encuestas")),
    .ber_lamina("Base: 10 encuestas", list(var = "no_existe")),
    .ber_lamina("Base: 6", list(var = "p2", cruces = list("sexo"))),
    .ber_lamina("Base: 10", list(modo = "var", vars = list("p1", "p2"))))
  expect_length(.graficos_base_escrita_revisar(sid, sin_aviso), 0L)
  # Si el texto confirmado cambia, se vuelve a revisar.
  otra <- .ber_lamina("Base: 9 encuestas", meta = list(base_confirmada = "Base: 10 encuestas"))
  expect_length(.graficos_base_escrita_revisar(sid, list(otra)), 1L)
})

test_that("con dos gráficos de distinta base se avisa si comparten escala, porque el panel no escribe la suya", {
  sid <- .ber_sesion(); on.exit(session_delete(sid), add = TRUE)
  dos <- function(graf, otra = "p2", base = "Base: 10 encuestas") list(id = "s2", tipo = "p_slide_2_graficos_narrativo", payload = list(base = base,
    izquierda = list(graficador = graf, args = list(var = "p1")), derecha = list(graficador = graf, args = list(var = otra))))
  r <- .graficos_base_escrita_revisar(sid, list(dos("p_barras_apiladas")))
  expect_identical(as.integer(r[[1]]$casos), c(7L, 10L))
  expect_true(r[[1]]$por_grafico)
  # Con tortas o con opciones distintas, el panel que difiere ya escribe "7 respuestas" bajo su pregunta.
  expect_length(.graficos_base_escrita_revisar(sid, list(dos("p_pie"), dos("p_barras_apiladas", "sexo"))), 0L)
  # Pero una cifra que no es la mayor de las dos sigue siendo un error.
  expect_length(.graficos_base_escrita_revisar(sid, list(dos("p_pie", base = "Base: 12 encuestas"))), 1L)
})

test_that("en un proyecto de una sola base, la base activa viene vacía y la pregunta se cuenta igual", {
  sid <- .ber_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.graficos_active_base_name(sid), "")
  r <- .graficos_base_escrita_revisar(sid, list(.ber_lamina("Base: 10 encuestas")), .graficos_active_base_name(sid))
  expect_identical(as.integer(r[[1]]$casos), 7L)
})
