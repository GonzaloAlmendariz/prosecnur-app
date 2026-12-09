# La vista previa de un separador lleva el número que tiene en el informe (barrida de Procesamiento, 9 dic 2026):
# el mini-plan de una lámina numeraba todo separador «1».

sec <- function(id, titulo, nivel = NULL, numero = NULL) {
  meta <- list(); if (!is.null(nivel)) meta$nivel <- nivel; if (!is.null(numero)) meta$numero <- numero
  list(id = id, tipo = "p_slide_seccion", payload = list(titulo = titulo, meta = meta))
}
otra <- function(id) list(id = id, tipo = "p_barras", payload = list())

plan <- list(otra("portada"), sec("c1", "Datos"), otra("g1"), sec("c2", "Gestión"), sec("s21", "Trámites", "subcapitulo"),
             sec("s22", "Biblioteca", "subcapitulo"), sec("c3", "Cierre"))

test_that("cuenta capítulos y subcapítulos como el export", {
  expect_identical(.preview_numero_seccion(plan, "c1"), "1")
  expect_identical(.preview_numero_seccion(plan, "c2"), "2")
  expect_identical(.preview_numero_seccion(plan, "s22"), "2.2")
  expect_identical(.preview_numero_seccion(plan, "c3"), "3")
  expect_null(.preview_numero_seccion(plan, "g1"))
  expect_null(.preview_numero_seccion(plan, "no-esta"))
})

test_that("el número coincide con .lam_secciones_numeradas sobre el plan armado", {
  armado <- lapply(plan, function(x) if (identical(x$tipo, "p_slide_seccion")) list(.slide_type = "section", meta = x$payload$meta, slots = list(title = x$payload$titulo)) else list(.slide_type = "grafico"))
  num <- .lam_secciones_numeradas(armado)
  for (i in seq_along(plan)) if (!is.null(num[[i]])) expect_identical(.preview_numero_seccion(plan, plan[[i]]$id), num[[i]]$numero)
})

test_that("la lámina de la vista previa recibe su número salvo que fije uno", {
  s <- .preview_con_numero_seccion(plan[[4]], plan)
  expect_identical(s$payload$meta$numero, "2")
  fija <- sec("c2", "Gestión", numero = "IV")
  expect_identical(.preview_con_numero_seccion(fija, plan)$payload$meta$numero, "IV")
  expect_identical(.preview_con_numero_seccion(otra("g1"), plan), otra("g1"))
})

test_that("la cobertura no muestra la base interna `default` por su identificador", {
  expect_identical(.cobertura_rotulo_publico("default"), "Casos")
  expect_identical(.cobertura_rotulo_publico(c("default", "docentes")), c("Base principal", "Docentes"))
})

test_that("la cobertura con la base default conserva universo y meta guardados con su clave", {
  u <- .cobertura_renombrar_claves(c(Default = 600, Otra = 10), c("default", "otra"))
  expect_equal(names(u), c("Base principal", "Otra"))
  u1 <- .cobertura_renombrar_claves(list(Default = 600), "default")
  expect_equal(names(u1), "Casos")
  expect_null(.cobertura_renombrar_claves(NULL, "default"))
  e <- .espec_cobertura(publicos = .cobertura_rotulo_publico("default"), casos = 480,
                        universos = .cobertura_renombrar_claves(c(Default = 600), "default"))
  expect_equal(e$publicos$padron, 600)
  expect_equal(e$publicos$tasa, 80)
})
