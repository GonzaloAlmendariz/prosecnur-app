# Qué ve el modo público del Planner (ADR 0122 §9).
#
# Lo que fija: el Planner no se expone en el modo público y, de lo que guarda,
# sólo la identidad del estudio puede viajar en un artefacto publicado. El
# equipo (nombres de personas), los códigos, los insumos, la etapa y los
# perfiles nunca.

source("setup-load-all.R")

.pp_rutas <- c("GET /api/planner", "GET /api/planner/modos", "GET /api/planner/calendario",
               "GET /api/planner/codigos", "PUT /api/planner/equipo", "PUT /api/planner/estudio")

test_that("ninguna ruta del Planner pasa el filtro del modo público", {
  withr::local_envvar(PULSO_PUBLIC_MODE = "1")
  for (r in .pp_rutas) {
    partes <- strsplit(r, " ", fixed = TRUE)[[1]]
    expect_false(public_request_allowed(partes[[1]], partes[[2]]), info = r)
  }
  expect_false(any(grepl("/api/planner", PUBLIC_MODE_WHITELIST, fixed = TRUE)))
})

test_that("el Planner sólo se monta fuera del modo público", {
  fuente <- readLines(testthat::test_path("..", "..", "R", "plumber_app.R"), warn = FALSE)
  # La rama pública va de `if (is_public_mode())` al primer `} else {`.
  inicio <- grep("if (is_public_mode())", fuente, fixed = TRUE)[[1]]
  fin <- inicio + grep("^\\s*\\} else \\{", fuente[inicio:length(fuente)])[[1]] - 1L
  expect_false(any(grepl("mount_planner", fuente[inicio:fin], fixed = TRUE)))
  expect_true(any(grepl("mount_planner(pr)", fuente[(fin + 1L):length(fuente)], fixed = TRUE)))
})

test_that("sin identidad declarada, al publicar no queda Planner", {
  s <- list(planner = list(schema = PLANNER_SCHEMA, revision = 1L, equipo = list(personas = list(list(codigo = "P1", nombre = "X")))))
  expect_null(.planner_para_publicar(s)$planner)
  expect_null(.planner_para_publicar(list(otra = 1))$planner)
})
