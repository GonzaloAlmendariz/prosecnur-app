# Pregunta de ordenamiento en el tablero, medida `orden` (dashboard_tablero_orden.R).
#
# Lo que fija este archivo:
#   1. PARIDAD: las cifras del bloque son las de la lámina de Gráficos (`.ranking_resumen`), en el mismo orden.
#   2. Celdas por opción y lugar, con "No la ubicó" sólo en ordenamientos parciales.
#   3. Mínimo de casos: una celda chica se suprime con su complementaria en la fila, y la opción pierde su promedio.
#   4. El documento admite la medida y no la parte por un segmento.

source("setup-load-all.R")

.to_fuente <- function(valores, peso = NULL) {
  data <- data.frame(prio = valores, stringsAsFactors = FALSE)
  if (!is.null(peso)) data$w <- peso
  list(data = data, peso = if (is.null(peso)) NULL else "w",
       survey = data.frame(name = "prio", type = "rank tema", stringsAsFactors = FALSE),
       instrumento = list(choices = data.frame(list_name = "tema", name = c("a", "b", "c"),
                                               label = c("Salud", "Empleo", "Seguridad"), stringsAsFactors = FALSE)))
}
.to_min <- function(s = 5L, i = 30L) .tablero_minimo_normalizar(list(suprimir = s, insuficiente = i))
.to_val <- function(celdas, opcion, lugar) {
  Filter(function(c) identical(c$codigo, opcion) && identical(c$segmento_codigo, lugar), celdas)[[1]]
}

test_that("las cifras del bloque son las de la lámina, en el orden del ranking", {
  set.seed(4)
  v <- vapply(1:120, function(i) paste(sample(c("a", "b", "c"), 3, prob = c(0.5, 0.3, 0.2)), collapse = " "), "")
  f <- .to_fuente(v)
  r <- .tablero_medida_orden(f, f$data, "prio", .to_min())
  lam <- .ranking_resumen(.ranking_posiciones(f$data, "prio", c("a", "b", "c"), c("Salud", "Empleo", "Seguridad")),
                          c("Salud", "Empleo", "Seguridad"))
  expect_identical(r$base, 120L)
  expect_identical(vapply(r$orden$opciones, `[[`, "", "codigo"), lam$opciones$codigo)
  expect_equal(vapply(r$orden$opciones, `[[`, 0, "promedio"), round(lam$opciones$promedio, 4))
  expect_true(r$orden$completo); expect_identical(r$orden$lugares, 3L)
  expect_length(r$celdas, 9L)   # 3 opciones x 3 lugares, sin "No la ubicó"
  c1 <- .to_val(r$celdas, lam$opciones$codigo[1], "1")
  expect_equal(c1$valor, unname(lam$dist[1, 1])); expect_identical(c1$denominador, 120L)
  expect_identical(c1$segmento_etiqueta, "1.er lugar")
})

test_that("un ordenamiento parcial suma \"No la ubicó\" y una celda chica se suprime con su fila", {
  v <- c(rep("a b", 40), rep("b a", 30), rep("c a", 3))
  f <- .to_fuente(v)
  r <- .tablero_medida_orden(f, f$data, "prio", .to_min())
  expect_false(r$orden$completo)
  segs <- unique(vapply(r$celdas, `[[`, "", "segmento_codigo"))
  expect_identical(segs, c("1", "2", "sin"))
  sin_c <- .to_val(r$celdas, "c", "sin")
  expect_identical(sin_c$segmento_etiqueta, "No la ubicó")
  # c: 3 casos en 1.er lugar (menos de 5): se suprime y arrastra otra celda de su fila; su promedio no se publica.
  expect_identical(.to_val(r$celdas, "c", "1")$estado, "suprimida")
  fila_c <- Filter(function(x) identical(x$codigo, "c"), r$celdas)
  expect_gte(sum(vapply(fila_c, function(x) identical(x$estado, "suprimida"), TRUE)), 2L)
  opc <- Filter(function(o) identical(o$codigo, "c"), r$orden$opciones)[[1]]
  expect_true(is.na(opc$promedio)); expect_true(is.na(opc$mediana))
})

test_that("con tabla de lugares y la base del informe, quien marcó una sola opción cuenta en la base del bloque", {
  # Base de Carga: 40 personas ordenan b, a; 20 marcan solo c y no ven la tabla de lugares; 5 no responden.
  d <- data.frame(p = c(rep("a b", 40), rep("c", 20), rep(NA, 5)), p_la = c(rep("2", 40), rep(NA, 25)),
                  p_lb = c(rep("1", 40), rep(NA, 25)), p_lc = NA_character_, stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "p", type = "select_multiple tema", list_name = "tema", label = "Temas", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "tema", name = c("a", "b", "c"), label = c("Salud", "Empleo", "Seguridad"),
                                    stringsAsFactors = FALSE))
  base <- suppressMessages(reporte_data(d, inst))
  if (!is.data.frame(base)) base <- base$data
  expect_false("p" %in% names(base))                         # la separación de opciones quita la columna madre
  f <- list(data = base, peso = NULL, survey = inst$survey, instrumento = inst)
  r <- .tablero_medida_orden(f, base, "p", .to_min())
  expect_identical(r$base, 60L)
  expect_equal(.to_val(r$celdas, "c", "1")$valor, 1 / 3)
  expect_equal(.to_val(r$celdas, "b", "1")$valor, 2 / 3)
})

test_that("el documento admite la medida orden y no la parte por un segmento", {
  expect_true("orden" %in% TABLERO_MEDIDAS)
  q <- .tablero_norm_consulta(list(medida = "orden", variables = list("prio")))
  expect_identical(q$medida, "orden")
  expect_true("orden" %in% .TABLERO_MEDIDAS_SIN_SEGMENTO)
  expect_true(all(c("lugares", "completo", "puesto", "promedio") %in% TABLERO_PAQUETE_CLAVES))
  expect_true(any(grepl(".tablero_medida_orden", deparse(body(.tablero_calcular_consulta)), fixed = TRUE)))
})

test_that("una pregunta rank del formulario es de ordenamiento para el editor", {
  expect_identical(.tablero_tipo_variable(NULL, "prio", "rank tema"), "orden")
  expect_identical(.tablero_tipo_variable(NULL, "p1", "select_one sx"), "unica")
  expect_identical(.tablero_tipo_variable(NULL, "rango", "range"), "numerica")
})

test_that("la preferencia por pares y los cuartiles son los de la lámina, y un par chico arrastra su par", {
  set.seed(9)
  v <- vapply(1:150, function(i) paste(sample(c("a", "b", "c"), 3, prob = c(0.5, 0.3, 0.2)), collapse = " "), "")
  f <- .to_fuente(v)
  r <- .tablero_medida_orden(f, f$data, "prio", .to_min())
  lam <- .ranking_resumen(.ranking_posiciones(f$data, "prio", c("a", "b", "c"), c("Salud", "Empleo", "Seguridad")),
                          c("Salud", "Empleo", "Seguridad"))
  expect_length(r$orden$pares, 6L)
  p1 <- r$orden$pares[[1]]
  expect_equal(p1$valor, round(unname(lam$pares[p1$fila, p1$columna]), 6))
  o1 <- r$orden$opciones[[1]]
  expect_identical(o1$q1, lam$opciones$q1[1]); expect_identical(o1$q3, lam$opciones$q3[1])
  expect_identical(o1$gana, 2L)
  # c casi siempre va antes que b en 3 casos: el par c-b es chico y arrastra a b-c; ni b ni c publican a cuántas ganan.
  v2 <- c(rep("a b c", 60), rep("a c b", 3), rep("b a c", 40))
  f2 <- .to_fuente(v2)
  r2 <- .tablero_medida_orden(f2, f2$data, "prio", .to_min())
  par <- function(x, y) Filter(function(p) identical(p$fila, x) && identical(p$columna, y), r2$orden$pares)[[1]]
  expect_identical(par("c", "b")$estado, "suprimida"); expect_identical(par("b", "c")$estado, "suprimida")
  expect_true(is.na(par("b", "c")$valor))
  gana <- setNames(vapply(r2$orden$opciones, function(o) as.numeric(o$gana), 0), vapply(r2$orden$opciones, `[[`, "", "codigo"))
  expect_true(is.na(gana[["b"]])); expect_identical(gana[["a"]], 2)
})

test_that("una opción múltiple con tabla de lugares se grafica por sus lugares, y sin ellos no se inventa un orden", {
  set.seed(9)
  n <- 60L
  orden <- lapply(seq_len(n), function(i) sample(c("a", "b", "c"), 2, prob = c(0.2, 0.3, 0.5)))
  f <- .to_fuente(vapply(orden, function(o) paste(sort(o), collapse = " "), ""))   # lo marcado, de menor a mayor
  f$survey$type <- "select_multiple tema"
  for (cod in c("a", "b", "c")) f$data[[paste0("prio_l", cod)]] <- vapply(orden, function(o) {
    k <- match(cod, o); if (is.na(k)) NA_character_ else as.character(k)
  }, "")
  r <- .tablero_medida_orden(f, f$data, "prio", .to_min(s = 1L, i = 1L))
  primero <- vapply(orden, `[[`, "", 1)
  expect_equal(.to_val(r$celdas, "c", "1")$valor, mean(primero == "c"))
  expect_false(isTRUE(all.equal(.to_val(r$celdas, "a", "1")$valor, mean(vapply(orden, function(o) sort(o)[1], "") == "a"))))
  sin_lugares <- f$data["prio"]
  expect_error(.tablero_medida_orden(f, sin_lugares, "prio", .to_min()), class = "api_error")
})
