# El resolutor de "ind:<id>" en la cobertura de Gráficos (ADR 0153 §5; F3.3 de la reforma de indicadores): una lámina
# que cita un indicador cuenta como uso de la columna de su valor por caso, y un id retirado no cuenta.

source("setup-load-all.R")

test_that("sin sesión o sin indicadores en el plan, las refs pasan igual", {
  expect_identical(.graficos_resolver_refs_indicador(c("a$p1", "p2"), list()), c("a$p1", "p2"))
  expect_identical(.graficos_resolver_refs_indicador(character(0), list()), character(0))
})

test_that("en el recetario, ind:<id> con y sin base se traduce a la columna de su valor por caso", {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  skip_if_not(file.exists(path))
  sid <- suppressMessages(load_pulso(path))$session_id
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  suppressMessages(indicadores_consultar(sid, "estudiantes"))   # la primera lectura migra Dimensiones, como en la app
  s <- session_get(sid)
  tec <- Find(function(i) identical(i$id, "tec"), .indicadores_de_base(s, "estudiantes")$indicadores)
  expect_false(is.null(tec))
  calcs <- s$estudio$bases$estudiantes$variables_calculadas %||% list()
  k <- .indicadores_calculada_de(calcs, "tec")
  columna <- if (!is.na(k)) calcs[[k]]$nombre else tec$columna
  esperado <- paste0("estudiantes$", columna)

  r <- .graficos_resolver_refs_indicador(c("estudiantes$ind:tec", "ind:tec", "estudiantes$sexo", "ind:retirado"), s)
  expect_identical(r, c(esperado, "estudiantes$sexo"))

  plan <- list(slides = list(list(tipo = "cifras", payload = list(
    c1 = list(graficador = "p_cifra", args = list(var = "estudiantes$ind:tec"))))))
  expect_identical(.graficos_collect_plan_refs(plan), "estudiantes$ind:tec")
  expect_identical(.graficos_collect_plan_refs(plan, function(x) .graficos_resolver_refs_indicador(x, s)), esperado)

  # Las barras de indicadores citan varios en `vars`: cada uno cuenta como uso de su columna.
  plan_b <- list(slides = list(list(tipo = "p_slide_1_grafico", payload = list(
    grafico = list(graficador = "p_barras_indicadores", args = list(vars = list("estudiantes$ind:tec", "estudiantes$ind:retirado")))))))
  expect_identical(.graficos_collect_plan_refs(plan_b), c("estudiantes$ind:tec", "estudiantes$ind:retirado"))
  expect_identical(.graficos_collect_plan_refs(plan_b, function(x) .graficos_resolver_refs_indicador(x, s)), esperado)
})
