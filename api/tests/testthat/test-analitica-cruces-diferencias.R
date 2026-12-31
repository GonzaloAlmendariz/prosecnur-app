# Lista de diferencias entre grupos (POST /api/analitica/cruces/diferencias).
#
# La lista no prueba nada por su cuenta: cada fila sale de una celda con letra de la vista previa de Cruces.

.cd_col <- function(codigo, letra, pct, letras, base = 100L) {
  list(codigo = codigo, etiqueta = paste("Grupo", codigo), letra = letra, n = base, base_n = as.integer(base),
       celdas = Map(function(p, l, i) list(fila = as.character(i), n = p * base, pct = p, letras = l),
                    pct, letras, seq_along(pct)))
}
.cd_tabla <- function(columnas, metodo = "regla_z", variable = "p1", cruce = "sexo", probada = TRUE) {
  k <- length(columnas[[1]]$celdas)
  list(variable = variable, variable_origen = NA_character_, etiqueta = "Pregunta", sin_datos = FALSE, sin_respuestas = FALSE,
       filas = lapply(seq_len(k), function(i) list(codigo = as.character(i), etiqueta = paste("Respuesta", i), probada = probada)),
       cruces = list(list(variable = cruce, etiqueta = "Sexo", columnas = columnas,
                          significancia = list(metodo = metodo, motivo = NA_character_, modo = "letras"))))
}

test_that("cada respuesta sale una vez, con el par de mayor distancia y los demás contados", {
  t <- .cd_tabla(list(.cd_col("1", "A", c(0.70, 0.30), c("BC", "")), .cd_col("2", "B", c(0.50, 0.50), c("", "a")),
                      .cd_col("3", "C", c(0.40, 0.60), c("", "A"))))
  r <- .cruces_diferencias_de_tablas(list(t))
  expect_length(r$diferencias, 2L)
  d <- r$diferencias[[1]]
  expect_identical(c(d$mayor$codigo, d$menor$codigo, d$columna), c("1", "3", "1"))
  expect_equal(d$puntos, 30)
  expect_identical(d$otros_pares, 1L)
  expect_false(d$fragil)
  expect_identical(r$diferencias[[2]]$columna, "3")
  expect_identical(c(r$cruces_revisados, r$cruces_con_diferencias, r$cruces_sin_comparar), c(1L, 1L, 0L))
  expect_identical(r$preguntas, list("p1"))
})

test_that("la letra en minúscula es frágil con la regla del estudio y las letras separadas nombran columnas dobles", {
  expect_identical(.cruces_dif_letras("ac", TRUE), c("A", "C"))
  expect_identical(.cruces_dif_letras("A AB", FALSE), c("A", "AB"))
  expect_identical(.cruces_dif_letras(".b", TRUE), character(0))
  t <- .cd_tabla(list(.cd_col("1", "A", 0.7, "b"), .cd_col("2", "B", 0.5, "")))
  expect_true(.cruces_diferencias_de_tablas(list(t))$diferencias[[1]]$fragil)
})

test_that("frente al resto, la flecha hacia abajo deja al resto como mayor", {
  t <- .cd_tabla(list(.cd_col("1", NA_character_, 0.2, "▼"), .cd_col("2", NA_character_, 0.5, ""),
                      .cd_col("3", NA_character_, 0.7, "")))
  d <- .cruces_diferencias_de_tablas(list(t))$diferencias[[1]]
  expect_identical(c(d$mayor$etiqueta, d$menor$codigo, d$columna), c("Resto de los casos", "1", "1"))
  expect_equal(c(d$mayor$pct, d$puntos), c(0.6, 40))
  expect_identical(d$mayor$base_n, 200L)
})

test_that("lo que no se comparó va aparte del denominador y una variable consigo misma no cuenta", {
  descriptivo <- .cd_tabla(list(.cd_col("1", "A", 0.7, ""), .cd_col("2", "B", 0.5, "")), metodo = "descriptivo")
  una_sola <- .cd_tabla(list(.cd_col("1", "A", 0.7, ""), .cd_col("2", "B", 0.5, ".b", 10L)))
  una_sola$variable <- "p2"
  propia <- .cd_tabla(list(.cd_col("1", "A", 1, "B"), .cd_col("2", "B", 0, "")), variable = "sexo")
  sin_dif <- .cd_tabla(list(.cd_col("1", "A", 0.5, ""), .cd_col("2", "B", 0.5, "")), variable = "p3")
  r <- .cruces_diferencias_de_tablas(list(descriptivo, una_sola, propia, sin_dif))
  expect_identical(c(r$cruces_revisados, r$cruces_con_diferencias, r$cruces_sin_comparar), c(1L, 0L, 2L))
  expect_length(r$diferencias, 0L)
})

test_that("una pregunta que sale en dos secciones del archivo cuenta una vez", {
  t <- .cd_tabla(list(.cd_col("1", "A", 0.7, "B"), .cd_col("2", "B", 0.5, "")))
  r <- .cruces_diferencias_de_tablas(list(t, t))
  expect_length(r$diferencias, 1L)
  expect_identical(r$cruces_revisados, 1L)
})

test_that("con un estudio, la lista corresponde a las letras de la vista previa", {
  pulso <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  skip_if_not(file.exists(pulso))
  copia <- withr::local_tempdir()
  file.copy(pulso, file.path(copia, "ref.pulso"))
  sid <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))$session_id
  withr::defer(session_delete(sid))
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "M5_district"), list(name = "E2_sex"))

  cfg$cruces$show_sig <- FALSE
  .analitica_config_set(sid, cfg)
  apagada <- suppressWarnings(analitica_cruces_diferencias(sid))
  expect_false(apagada$con_letras)
  expect_length(apagada$diferencias, 0L)

  cfg$cruces$show_sig <- TRUE
  .analitica_config_set(sid, cfg)
  r <- suppressWarnings(analitica_cruces_diferencias(sid))
  vista <- suppressWarnings(analitica_cruces_preview(sid, limite = 200L))
  expect_false(vista$recortado)
  marcada <- function(x) !is.na(x) && nzchar(x) && !startsWith(x, ".")
  esperadas <- unlist(lapply(vista$tablas, function(t) unlist(lapply(t$cruces, function(cr) {
    if (identical(cr$variable, t$variable)) return(NULL)
    filas <- unique(unlist(lapply(cr$columnas, function(k) vapply(Filter(function(x) marcada(x$letras), k$celdas),
                                                                  function(x) x$fila, character(1)))))
    if (length(filas)) paste(t$variable, cr$variable, filas)
  }))))
  obtenidas <- vapply(r$diferencias, function(d) paste(d$variable, d$cruce, d$fila), character(1))
  expect_gt(length(obtenidas), 0L)
  expect_identical(anyDuplicated(obtenidas), 0L)
  expect_setequal(obtenidas, esperadas)
  expect_true(all(vapply(r$diferencias, function(d) d$puntos > 0, logical(1))))
  expect_lte(r$cruces_con_diferencias, r$cruces_revisados)
})
