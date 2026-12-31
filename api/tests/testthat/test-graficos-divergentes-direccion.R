# Dirección de una divergente sin declarar (mazo de propuestas de DCI, 2026-12-28): con la escala de mejor a peor (1 = Muy
# satisfecho … 5 = Muy insatisfecho), la satisfacción quedaba del lado del desacuerdo y rotulada "En desacuerdo".

.dd_sat <- c("Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho")
.dd_acu <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo")
.dd_espec <- function(ets, n, ...) {
  cods <- as.character(seq_along(ets))
  inst <- list(survey = data.frame(name = c("p1", "p2"), type = "select_one lk", list_name = "lk", label = c("Comunicación", "Atención"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "lk", name = cods, label = ets, stringsAsFactors = FALSE), orders_list = NULL)
  datos <- data.frame(p1 = rep(cods, n), p2 = rep(cods, n), stringsAsFactors = FALSE)
  plan <- p_plan(slides = list(p_slide_1_grafico(p_barras_divergentes(vars = c("b$p1", "b$p2"), ...), titulo = "Escala")))
  out <- suppressMessages(suppressWarnings(reporte_ppt_plan(data = list(b = datos), instrumento = list(b = inst), plan = plan, solo_lista = TRUE, mensajes_progreso = FALSE)))
  attr(out$rendered[[1]], "pulso_espec")
}

test_that("sin declarar la dirección, cada respuesta va al lado que dice la escala", {
  mejor <- .dd_espec(.dd_sat, c(12, 63, 10, 7, 8)); C <- mejor$categorias
  expect_identical(stats::setNames(C$lado, C$rotulo)[.dd_sat], stats::setNames(c("pos", "pos", "neu", "neg", "neg"), .dd_sat))
  expect_equal(c(mejor$total_neg[1], mejor$total_pos[1]), c(15, 75))
  dos <- .dd_espec(.dd_sat, c(12, 63, 10, 7, 8), n_negativas = 2)
  expect_equal(c(dos$total_neg[1], dos$total_pos[1]), c(15, 75))
  peor <- .dd_espec(rev(.dd_sat), c(8, 7, 10, 63, 12))
  expect_equal(c(peor$total_neg[1], peor$total_pos[1]), c(15, 75))
  expect_equal(.dd_espec(.dd_acu, c(5, 20, 50, 25))$total_pos[1], 75)
})

test_that("la dirección declarada se respeta aunque contradiga la escala, con su aviso", {
  e <- .dd_espec(.dd_sat, c(12, 63, 10, 7, 8), direccion_escala = "negativo_positivo")
  expect_equal(c(e$total_neg[1], e$total_pos[1]), c(75, 15))
  expect_identical(.divergentes_direccion("negativo_positivo", .dd_sat), "negativo_positivo")
  for (x in list(NULL, "", "auto", NA)) expect_identical(.divergentes_direccion(x, .dd_sat), "positivo_negativo")
})

test_that("una escala que no dice cuál es su lado favorable conserva el orden de siempre", {
  for (e in list(c("Muy grave", "Grave", "Poco grave", "Nada grave"), c("Diariamente", "Semanalmente", "Mensualmente", "Ocasionalmente"), c("Sí", "No")))
    expect_identical(.divergentes_direccion(NULL, e), "negativo_positivo", label = e[1])
  expect_identical(.divergentes_direccion(NULL, c("Siempre", "A veces", "Rara vez", "Nunca")), "positivo_negativo")
  expect_identical(.divergentes_direccion(NULL, c("Muy bueno", "Bueno", "Malo", "Muy malo")), "positivo_negativo")
  expect_identical(.divergentes_direccion(NULL, c(.dd_sat, "No sabe"), c(1:5, 99)), "positivo_negativo")   # lo especial no es un extremo
})

test_that("los lados se rotulan con las palabras de su escala", {
  enc <- function(ets, n, ...) .divergentes_encabezados(.dd_espec(ets, n, ...))
  expect_identical(enc(.dd_sat, c(12, 63, 10, 7, 8)), c("Insatisfecho", "Satisfecho (Top Two Box)"))
  expect_identical(enc(.dd_acu, c(5, 20, 50, 25)), c("En desacuerdo", "De acuerdo (Top Two Box)"))
  expect_identical(enc(c("Nunca", "Rara vez", "A menudo", "Siempre"), c(5, 20, 50, 25)), c("Nunca o rara vez", "A menudo o siempre (Top Two Box)"))
})
