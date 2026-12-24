# 07-F3: con varios públicos, Indicadores abre por el público y no por la primera pregunta de Cruces.

.apu_var <- function(name, etiquetas, tipo = "select_one") list(name = name, tipo_xlsform = tipo, included = TRUE,
  opciones = lapply(seq_along(etiquetas), function(i) list(code = as.character(i), label = etiquetas[i])))
.apu_estudio <- function(x) list(monitoreo_config = list(monitoreo_profile = list(units = lapply(x, function(a) list(actor = a)))))

test_that("se reconoce la pregunta cuyas opciones son los públicos del estudio", {
  vs <- list(.apu_var("sexo", c("Mujer", "Hombre")), .apu_var("actor", c("Estudiantes", "Docentes", "Egresados")))
  s <- .apu_estudio(c("estudiantes", "Docentes", "Egresados", "Administrativos"))
  expect_identical(.analitica_variable_de_publico(s, vs), "actor")
  desde_calculo <- list(calc_muestra_estudio = list(componentes = list(list(actor = "Estudiantes"), list(actor = "Docentes"), list(actor = "Egresados"))))
  expect_identical(.analitica_variable_de_publico(desde_calculo, vs), "actor")
})

test_that("con un solo público, sin coincidencia completa o con dos candidatas no se elige ninguna", {
  actor <- .apu_var("actor", c("Estudiantes", "Docentes"))
  expect_identical(.analitica_variable_de_publico(.apu_estudio("Estudiantes"), list(actor)), "")
  expect_identical(.analitica_variable_de_publico(.apu_estudio(c("Estudiantes", "Egresados")), list(actor)), "")
  expect_identical(.analitica_variable_de_publico(.apu_estudio(c("Estudiantes", "Docentes")), list(actor, .apu_var("otra", c("Estudiantes", "Docentes")))), "")
  expect_identical(.analitica_variable_de_publico(list(), list()), "")
})
