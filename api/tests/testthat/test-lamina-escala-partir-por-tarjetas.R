source("setup-load-all.R")

# CCSS PPT v7.35, lámina 31 (IA generativa): cuatro diferencias y solo tres tarjetas en la lámina, porque no caben
# cuatro junto a sus premisas; el Word mostraba las cuatro. Con `partir_lamina` la batería se reparte en más láminas
# para que quepan todas (Gonzalo, 2026-11-25: "deja PPT y Word iguales"). Sin la opción el motor sigue dejando las
# principales, como antes.

.pt_premisas <- function(textos) lapply(textos, function(x) list(texto = x))
.pt_textos <- function(partes) lapply(partes, function(pp) vapply(pp, `[[`, "", "texto"))
.pt_con <- function(op, expr) { old <- options(prosecnur.lam_escala_tarjetas = op); on.exit(options(old), add = TRUE); force(expr) }

test_that("la opción se lee del plan y por defecto está apagada", {
  expect_false(.tarjetas_opcion(list(tarjetas_diferencias = list(activo = TRUE)))$partir_lamina)
  expect_true(.tarjetas_opcion(list(tarjetas_diferencias = list(activo = TRUE, partir_lamina = TRUE)))$partir_lamina)
})

test_that("con la opción, la parte se corta en el menor número de trozos en que caben todas sus tarjetas", {
  herramientas <- c("ChatGPT", "Claude", "Gemini", "NotebookLM", "Otras herramientas")
  partes <- list(.pt_premisas(herramientas))
  # Cuatro tarjetas de 1.7 in y un panel de 5.4 in: caben tres (5.34 con sus separaciones), no cuatro (7.16).
  op <- list(filas = c("ChatGPT", "Claude", "Gemini", "Otras herramientas"), altos = rep(1.7, 4), alto_panel = 5.4, partir = TRUE)
  r <- .pt_con(op, .lam_escala_partir_por_tarjetas(partes))
  expect_length(r, 2L)
  expect_identical(unlist(.pt_textos(r)), herramientas)                       # mismo orden, ninguna premisa perdida
  for (pp in r) expect_true(.lam_escala_tarjetas_caben(pp, op))
  expect_lte(abs(length(r[[1]]) - length(r[[2]])), 1L)                         # el corte más parejo: 2 y 3
})

test_that("sin la opción, o si ya caben, las partes no cambian", {
  partes <- list(.pt_premisas(c("A", "B", "C", "D")))
  op <- list(filas = c("A", "B", "C", "D"), altos = rep(1.7, 4), alto_panel = 5.4, partir = FALSE)
  expect_identical(.pt_con(op, .lam_escala_partir_por_tarjetas(partes)), partes)
  op$partir <- TRUE; op$alto_panel <- 8
  expect_identical(.pt_con(op, .lam_escala_partir_por_tarjetas(partes)), partes)
  expect_identical(.pt_con(NULL, .lam_escala_partir_por_tarjetas(partes)), partes)
})

test_that("una premisa sola con más tarjetas de las que caben no se parte: sigue el camino de siempre", {
  partes <- list(.pt_premisas(c("A", "B")))
  op <- list(filas = c("A", "A", "A", "A", "B"), altos = rep(1.7, 5), alto_panel = 5.4, partir = TRUE)
  r <- .pt_con(op, .lam_escala_partir_por_tarjetas(partes))
  expect_identical(unlist(.pt_textos(r)), c("A", "B"))
  expect_false(.lam_escala_tarjetas_caben(r[[1]], op))
})

# ---- Tarjetas con todos los grupos, ordenadas por brecha -------------------------------------------------------------

# CCSS, Gráfico 42 (coordinador, 2026-11-25): mostrar las brechas llamativas entre grupos aunque la regla no las marque.
# En una batería, `todas` arma una tarjeta por afirmación y por cruce y el tope dejaba las primeras, todas de la primera
# afirmación. Con `orden = "brecha"` entran las de mayor distancia entre el grupo más alto y el más bajo.
test_that("el orden por brecha se lee del plan y por defecto es el de los cruces", {
  expect_identical(.tarjetas_opcion(list(tarjetas_diferencias = list(activo = TRUE)))$orden, "cruces")
  expect_identical(.tarjetas_opcion(list(tarjetas_diferencias = list(activo = TRUE, todas = TRUE, orden = "brecha")))$orden, "brecha")
  expect_identical(.tarjetas_opcion(list(tarjetas_diferencias = list(activo = TRUE, orden = "otra cosa")))$orden, "cruces")
})

test_that("por brecha, primero la tarjeta con más distancia entre sus grupos; los empates conservan el orden", {
  tj <- function(fila, p) list(fila = fila, grupos = data.frame(p = p))
  t <- list(tj("A", c(0.58, 0.56)), tj("B", c(0.69, 0.56, 0.49, 0.47)), tj("C", c(0.64, 0.48)), tj("D", c(0.50, 0.34)), tj("E", 0.4))
  o <- .tarjetas_ordenar_por_brecha(t)
  expect_identical(vapply(o, `[[`, "", "fila"), c("B", "C", "D", "A", "E"))   # 22, 16, 16, 2 y sin par
  expect_identical(.tarjetas_ordenar_por_brecha(t[1]), t[1])
  expect_identical(.tarjetas_ordenar_por_brecha(list()), list())
})
