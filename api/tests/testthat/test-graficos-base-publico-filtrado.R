# El pie de una lámina filtrada a un solo público lo nombra a él, no a la base entera (prueba DCI v4, 2026-12-22).

.bpf_inst <- function() list(
  survey = data.frame(type = c("integer", "select_one", "select_one"), list_name = c(NA, "pp", "q"), name = c("id", "pp", "q"),
                      label = c("id", "Público", "Medio"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = c("pp", "pp", "q", "q", "q"), name = c("1", "2", "1", "2", "3"),
                       label = c("Estudiantes de pregrado", "UNSA posgrado", "Web", "Radio", "TV"), stringsAsFactors = FALSE))

test_that("un filtro de una variable y un valor da el nombre del grupo; lo demás no nombra a nadie", {
  inst <- .bpf_inst()
  expect_identical(.base_publico_filtrado(list(pp = "1"), inst), "estudiantes de pregrado")
  expect_identical(.base_publico_filtrado(list("base$pp" = list("2")), inst), "UNSA posgrado")   # la sigla no se baja
  expect_null(.base_publico_filtrado(list(pp = c("1", "2")), inst))
  expect_null(.base_publico_filtrado(list(pp = "1", q = "2"), inst))
  expect_null(.base_publico_filtrado(list(otra = "3"), inst))                                      # un código sin etiqueta
  expect_identical(.base_publico_filtrado(list(otra = "Docentes"), inst), "docentes")             # el valor escrito
  expect_null(.base_publico_filtrado(list(), inst))
})

test_that("un filtro por una característica no reemplaza a las personas: va entre paréntesis tras la base", {
  inst <- .bpf_inst(); inst$choices <- rbind(inst$choices, data.frame(list_name = "sx", name = c("1", "2"), label = c("Mujer", "Hombre")))
  inst$survey <- rbind(inst$survey, data.frame(type = "select_one", list_name = "sx", name = "sexo", label = "Sexo"))
  expect_identical(.base_parte_filtrada("89", "estudiantes", list(sexo = "1"), inst), "89 estudiantes (mujer)")   # decía "89 mujer"
  expect_identical(.base_parte_filtrada("7", "docentes", list(grado = "Doctorado"), inst), "7 docentes (doctorado)")
  expect_identical(.base_parte_filtrada("820", "encuesta de medios", list(pp = "1"), inst), "820 estudiantes de pregrado")
  expect_identical(.base_parte_filtrada("46", "administrativos", list(cargo = "Personal de apoyo"), inst), "46 personal de apoyo")
  expect_null(.base_parte_filtrada("89", "estudiantes", list(), inst))
  # Con varias bases la característica común se dice una vez (antes el pie quedaba en "Base: 3 y 6").
  expect_identical(.base_partes_sin_comienzo_comun(c("3 docentes (mujer)", "6 estudiantes (mujer)")), c("3 docentes", "6 estudiantes (mujer)"))
  expect_identical(.base_partes_sin_comienzo_comun(c("3 docentes (mujer)", "6 estudiantes (hombre)")), c("3 docentes (mujer)", "6 estudiantes (hombre)"))
})

test_that("en el PPT con varias bases, la lámina filtrada dice su público y la otra la palabra de la base", {
  set.seed(2)
  mk <- function(n) data.frame(id = 1:n, pp = sample(c("1", "2"), n, TRUE), q = sample(c("1", "2", "3"), n, TRUE))
  ds <- list(encuesta_medios = mk(300), docentes = mk(80)); is <- list(encuesta_medios = .bpf_inst(), docentes = .bpf_inst())
  plan <- p_plan(slides = list(p_slide_1_grafico(p_barras_agrupadas(var = "encuesta_medios$q", filtros = list(pp = "1")), titulo = "Medio"),
                               p_slide_1_grafico(p_barras_agrupadas(var = "encuesta_medios$q"), titulo = "Medio total")))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(reporte_ppt_plan(data = ds, instrumento = is, plan = plan, path_ppt = out, mensajes_progreso = FALSE))
  x <- officer::read_pptx(out)
  pie <- function(k) { s <- officer::slide_summary(x, k); grep("^Base", s$text, value = TRUE)[1] }
  expect_match(pie(1), "^Base: [0-9,]+ estudiantes de pregrado")
  expect_match(pie(2), "^Base: 300 encuesta medios")
})

test_that("el pie de varias bases no repite el comienzo común de sus nombres", {
  p <- c("2,599 Encuesta de medios PUCP 2026 de estudiantes de pregrado", "1,796 Encuesta de medios PUCP 2026 de estudiantes de posgrado")
  expect_identical(.base_partes_sin_comienzo_comun(p), c("2,599 estudiantes de pregrado", "1,796 estudiantes de posgrado"))
  expect_identical(.base_partes_sin_comienzo_comun(c("52 docentes", "172 estudiantes")), c("52 docentes", "172 estudiantes"))
  expect_identical(.base_partes_sin_comienzo_comun("52 docentes"), "52 docentes")
  expect_identical(.base_partes_sin_comienzo_comun(c("2 a 140 Encuesta 2026 de pregrado", "30 Encuesta 2026 de posgrado")),
                   c("2 a 140 Encuesta 2026 de pregrado", "30 Encuesta 2026 de posgrado"))   # quedaría una palabra: no se corta
})

test_that("el pie de grupos dentro de una base de nombre largo nombra solo a los grupos", {
  N <- matrix(c(2, 140, 40, 1393), ncol = 2)
  f <- .base_frase(c("Estudiantes de posgrado", "Estudiantes de pregrado"), N, publico = "Encuesta de medios PUCP y comunicación institucional")
  expect_identical(f, "Base: 2 a 140 estudiantes de posgrado y 40 a 1,393 estudiantes de pregrado")
  expect_identical(.base_frase(c("TC", "TPA"), matrix(c(24, 91), ncol = 2), publico = "docentes"), "Base: 24 docentes de TC y 91 de TPA")
})

test_that("dos bases con el mismo nombre no se nombran con un pedazo de él", {
  p <- c("2,599 Encuesta de medios PUCP y comunicación institucional", "1,796 Encuesta de medios PUCP y comunicación institucional")
  expect_identical(.base_partes_sin_comienzo_comun(p, rotulos = c("Estudiantes", "Docentes, administrativos y egresados")),
                   c("2,599 estudiantes", "1,796 docentes, administrativos y egresados"))
  expect_identical(.base_partes_sin_comienzo_comun(p, rotulos = c("Estudiantes", NA)), c("2,599", "1,796"))
  expect_identical(.base_partes_sin_comienzo_comun(p), c("2,599", "1,796"))
})

test_that("la palabra elegida para una base va en minúscula como el resto del pie, salvo siglas", {
  withr::local_options(prosecnur.base_sufijos = list(doc = "Docentes", unsa = "UNSA", pre = "Estudiantes de pregrado"))
  expect_identical(.base_sufijo_de_fuente("doc"), "docentes")
  expect_identical(.base_sufijo_de_fuente("unsa"), "UNSA")
  expect_identical(.base_sufijo_de_fuente("pre"), "estudiantes de pregrado")
})
