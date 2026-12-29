# "Resumen de un público" (lamina_resumen_publico.R) y conclusiones con el tema a la izquierda (lamina_texto_temas.R).
source("setup-load-all.R")

test_that("los rectángulos del contrato son los del estándar", {
  r <- .resumen_publico_ranuras(); s <- .resumen_publico_contrato()$slots
  s <- Filter(function(x) identical(x$type, "pic"), s)
  expect_length(r, 4L); expect_length(s, 4L)
  for (k in 1:4) expect_equal(unlist(s[[k]]$loc[c("left", "top", "width", "height")], use.names = FALSE), as.numeric(unlist(r[[k]][c("x", "y", "w", "h")])), info = k)
})

test_that("el resumen sale en una lámina con sus cuatro preguntas y su base", {
  E <- "Estudiantes$"; op <- function(v) p_barras_categoricas(paste0(E, v))
  s <- .pub_ppt(list(p_slide_resumen_publico(op("medios"), op("sede"), op("beca"), op("trabaja"), titulo = "Estudiantes")))
  expect_length(unique(s$slide_id), 1L)
  expect_true(all(c("¿Qué medios usa?", "Sede", "Tiene beca", "Trabaja") %in% s$text))
  expect_true(any(grepl("200 estudiantes", s$text)))
})

test_that("con preguntas de bases distintas se indica la base de cada una", {
  E <- "Estudiantes$"; op <- function(v) p_barras_categoricas(paste0(E, v))
  s <- .pub_ppt(list(p_slide_resumen_publico(op("medios"), op("sede"), op("frec_web"), op("trabaja"), titulo = "Estudiantes")))
  expect_identical(sum(s$text == "200 respuestas"), 3L)
  expect_true("60 respuestas" %in% s$text)   # la frecuencia de la web solo se pregunta a quien la usa
})

test_that("el tema es lo que va antes de los dos puntos y solo se separa si se pide", {
  f <- .texto_temas(bullets = "Correo: es el medio principal\nSin tema en esta línea")
  expect_identical(unname(vapply(f, `[[`, "", "tema")), c("Correo", ""))
  expect_identical(f[[1]]$texto, "es el medio principal")
  expect_null(.texto_temas(bullets = "Una línea\nOtra línea"))
  expect_false(formals(p_slide_texto)$tema_izquierda)
  b <- "Correo: es el medio principal"
  expect_true(b %in% .pub_ppt(list(p_slide_texto(titulo = "Conclusiones", bullets = b)))$text)
  expect_true("Correo" %in% .pub_ppt(list(p_slide_texto(titulo = "Conclusiones", bullets = b, tema_izquierda = TRUE)))$text)
})
