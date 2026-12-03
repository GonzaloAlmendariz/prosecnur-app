# Consistencia interna (alfa de Cronbach) de un puntaje de escala: F5 de la
# reforma de indicadores, decisión 28 del checklist ("Weighted, complete cases").

.cons_caso <- function(vars, invertir = character(0)) {
  list(regla = "puntaje", rango = list(0, 100),
       preguntas = lapply(vars, function(v) {
         list(variable = v, opciones = as.list(as.character(1:5)), invertir = v %in% invertir)
       }))
}

# 40 casos con tres preguntas de 1 a 5 relacionadas entre sí.
.cons_data <- function() {
  set.seed(53)
  base <- sample(1:5, 40, replace = TRUE)
  ruido <- function() pmin(5L, pmax(1L, base + sample(-1:1, 40, replace = TRUE)))
  data.frame(a = as.character(base), b = as.character(ruido()), c = as.character(ruido()),
             stringsAsFactors = FALSE)
}

# Alfa clásico con las varianzas de stats::var sobre los valores llevados a 0 a 100.
.cons_alfa_clasico <- function(m) {
  k <- ncol(m)
  k / (k - 1) * (1 - sum(apply(m, 2, stats::var)) / stats::var(rowSums(m)))
}

.cons_a_100 <- function(x) (as.numeric(x) - 1) / 4 * 100

test_that("sin peso, el alfa es el clásico sobre las preguntas llevadas a 0 a 100", {
  d <- .cons_data()
  r <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, rep(TRUE, nrow(d)))
  esperado <- .cons_alfa_clasico(cbind(.cons_a_100(d$a), .cons_a_100(d$b), .cons_a_100(d$c)))
  expect_equal(r$alfa, round(esperado, 4))
  expect_identical(r$preguntas, 3L)
  expect_identical(r$casos, 40L)
  expect_null(r$motivo)
})

test_that("el peso cuenta como repetir el caso: peso 2 da el mismo alfa que duplicar la fila", {
  d <- .cons_data()
  d$peso <- rep(c(1, 2), length.out = nrow(d))
  con_peso <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, rep(TRUE, nrow(d)))
  repetida <- d[rep(seq_len(nrow(d)), d$peso), c("a", "b", "c")]
  sin_peso <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), repetida, rep(TRUE, nrow(repetida)))
  expect_equal(con_peso$alfa, sin_peso$alfa)
  # Y difiere del alfa que ignora el peso.
  ignorado <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d[c("a", "b", "c")], rep(TRUE, nrow(d)))
  expect_false(isTRUE(all.equal(con_peso$alfa, ignorado$alfa)))
})

test_that("una pregunta invertida entra invertida, como en el valor por caso", {
  d <- .cons_data()
  d$c <- as.character(6L - as.integer(d$c))
  sin_invertir <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, rep(TRUE, nrow(d)))
  invertida <- .indicadores_consistencia(.cons_caso(c("a", "b", "c"), invertir = "c"), d, rep(TRUE, nrow(d)))
  esperado <- .cons_alfa_clasico(cbind(.cons_a_100(d$a), .cons_a_100(d$b), 100 - .cons_a_100(d$c)))
  expect_equal(invertida$alfa, round(esperado, 4))
  expect_lt(sin_invertir$alfa, invertida$alfa)
})

test_that("solo cuentan los casos completos del grupo; con menos de 30 no se publica y dice por qué", {
  d <- .cons_data()
  d$b[1:5] <- "99"
  r <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, rep(TRUE, nrow(d)))
  expect_identical(r$casos, 35L)
  expect_false(is.null(r$alfa))
  pocos <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, seq_len(nrow(d)) <= 30)
  expect_identical(pocos$casos, 25L)
  expect_null(pocos$alfa)
  expect_match(pocos$motivo, "Menos de 30 casos")
})

test_that("respuestas que no varían no dan un alfa", {
  d <- data.frame(a = rep("3", 40), b = rep("3", 40), stringsAsFactors = FALSE)
  r <- .indicadores_consistencia(.cons_caso(c("a", "b")), d, rep(TRUE, 40))
  expect_null(r$alfa)
  expect_match(r$motivo, "no varían")
})

test_that("un puntaje de una pregunta o un indicador que no es puntaje no lleva consistencia", {
  d <- .cons_data()
  expect_null(.indicadores_consistencia(.cons_caso("a"), d, rep(TRUE, nrow(d))))
  expect_null(.indicadores_consistencia(list(regla = "suma", preguntas = list()), d, rep(TRUE, nrow(d))))
  expect_null(.indicadores_consistencia(NULL, d, rep(TRUE, nrow(d))))
})

test_that("el resumen publica la consistencia del puntaje y la deja en NULL en otros tipos", {
  d <- .cons_data()
  caso <- .cons_caso(c("a", "b", "c"))
  d$ind_p <- indicadores_caso_valor(d, caso)
  r <- indicadores_resumen(list(id = "p", nombre = "P", tipo = "puntaje", columna = "ind_p"), d, caso = caso)
  expect_true("consistencia" %in% names(r))
  expect_identical(r$consistencia$preguntas, 3L)
  expect_equal(r$consistencia$alfa, .indicadores_consistencia(caso, d, rep(TRUE, nrow(d)))$alfa)
  d$sat <- d$a
  r2 <- indicadores_resumen(list(id = "s", nombre = "S", tipo = "porcentaje", columna = "sat", codigos = list("4", "5")), d)
  expect_true("consistencia" %in% names(r2))
  expect_null(r2$consistencia)
})

test_that("la frontera del mínimo: 29 casos completos no publican, 30 sí", {
  d <- .cons_data()
  caso <- .cons_caso(c("a", "b", "c"))
  expect_null(.indicadores_consistencia(caso, d, seq_len(nrow(d)) <= 29)$alfa)
  r30 <- .indicadores_consistencia(caso, d, seq_len(nrow(d)) <= 30)
  expect_identical(r30$casos, 30L)
  expect_false(is.null(r30$alfa))
})

test_that("un caso con peso cero o sin peso no cuenta ni entra al alfa", {
  d <- .cons_data()
  d$peso <- 1
  d$peso[1:3] <- 0
  d$peso[4] <- NA
  r <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d, rep(TRUE, nrow(d)))
  expect_identical(r$casos, 36L)
  sin <- .indicadores_consistencia(.cons_caso(c("a", "b", "c")), d[-(1:4), c("a", "b", "c")], rep(TRUE, 36))
  expect_equal(r$alfa, sin$alfa)
})

test_that("preguntas que se contradicen dan un alfa negativo, sin truncarlo a cero", {
  d <- .cons_data()
  d$b <- as.character(6L - as.integer(d$b))
  r <- .indicadores_consistencia(.cons_caso(c("a", "b")), d, rep(TRUE, nrow(d)))
  expect_lt(r$alfa, 0)
})

test_that("una pregunta que la base no trae se dice en el motivo, sin alfa", {
  d <- .cons_data()
  r <- .indicadores_consistencia(.cons_caso(c("a", "b", "z")), d, rep(TRUE, nrow(d)))
  expect_null(r$alfa)
  expect_match(r$motivo, "no trae z")
})
