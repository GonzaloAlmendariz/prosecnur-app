# Ficha del estudio que piden el cierre y la metodología de un recorrido (POST /resolver con `ficha: true`, sin base):
# en un estudio de varias bases trae una ficha por base, como la del paquete publicado. Sin eso, un multiactor cerraba
# su recorrido con los casos de la base predeterminada sola (836 de Docentes en un estudio de nueve públicos).
source("setup-load-all.R")

.fe_abrir <- function(slug, envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.fe_pagina <- function(id, base) {
  list(id = id, base_datos = base, bloques = list(list(
    id = paste0("b_", id), tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 3L),
    consulta = list(medida = "conteo", variables = list()))))
}

test_that("sin base pedida, la ficha del estudio trae una por base en el orden del estudio; con base, solo la suya (acrconta_mazo)", {
  sid <- .fe_abrir("acrconta_mazo")
  doc <- list(
    identidad = list(titulo = "Públicos"),
    bases = list(predeterminada = "estudiantes",
                 rotulos = list(estudiantes = "Estudiantes", docentes = "Docentes", egresados = "Egresados",
                                administrativos = "Administrativos")),
    # Las páginas usan las bases en otro orden que el del estudio.
    paginas = list(.fe_pagina("p_adm", "administrativos"), .fe_pagina("p_doc", "docentes"), .fe_pagina("p_egr", "egresados"))
  )
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)

  del_estudio <- .tablero_ficha_de_base(sid)
  expect_identical(del_estudio$base_datos %||% del_estudio$base, "estudiantes")
  bases <- vapply(del_estudio$bases, function(b) b$base_datos %||% b$base, "")
  expect_identical(bases, c("estudiantes", "docentes", "egresados", "administrativos"))
  expect_true(all(vapply(del_estudio$bases, function(b) is.numeric(b$casos) && b$casos > 0, logical(1))))

  de_una <- .tablero_ficha_de_base(sid, "docentes")
  expect_null(de_una$bases)
})
