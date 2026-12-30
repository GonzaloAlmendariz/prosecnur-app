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

test_that("el resumen con muchas opciones arriba sigue en una lámina, salvo que el analista pida partirla", {
  e <- structure(list(.slide_type = "resumen_publico"), class = "list")
  expect_true(.lam_partir_una_lamina(e))
  expect_false(.lam_partir_una_lamina(c(e, list(meta = list(una_lamina = FALSE)))))
  expect_false(.lam_partir_una_lamina(list(.slide_type = "graficos_4")))
  # Trece opciones en el alto que le puede tocar arriba: no caben con la regla general y sí en una lámina que va en una sola.
  f <- 13L; barras <- list(tipo = "gn_barras", filas = data.frame(rotulo = paste("Medio", seq_len(f)), n = NA_real_, seccion = 1L, separada = FALSE),
                           tramos = list(matrix(0.5, f, 1L)), colores = list(matrix("#081F5C", f, 1L)), cifra = "dentro")
  cabe <- function(una) { op <- options(prosecnur.lam_una_lamina = una, prosecnur.lam_panel_ajustar = una); on.exit(options(op)); .gn_panel_geo(barras, 0.5, 1.6, 12.5, 4.4, "Medios", 0, FALSE)$cabe }
  expect_false(cabe(FALSE)); expect_true(cabe(TRUE))
})

test_that("una variable sin enunciado no deja su nombre interno en la lámina", {
  avisos <- character(0)
  r <- withCallingHandlers(.rotulo_sin_codigo("publico_eval", "Estudiantes$publico_eval"),
                           message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  expect_identical(r, ""); expect_true(any(grepl("publico_eval no tiene enunciado", avisos)))
  expect_identical(.rotulo_sin_codigo("Edad", "Edad"), "Edad")
  expect_identical(.rotulo_sin_codigo("Público evaluado", "publico_eval"), "Público evaluado")
  e <- list(tipo = "escala", filas = data.frame(rotulo = "dedicacion", stringsAsFactors = FALSE))
  expect_identical(.lam_escala_sin_codigo(e, list(var = "dedicacion"))$filas$rotulo, "")
})

test_that("un panel sin enunciado conserva sus casos", {
  lz <- .lam_lienzo(); .lam_panel_titulo(lz, 1, 1, 4, "", "172 respuestas")
  expect_true(any(grepl("172 respuestas", unlist(lz$formas))))
})

test_that("en el resumen las listas van en un tono y las escalas conservan sus colores", {
  e <- list(tipo = "categorica", lista = TRUE, rotulos = "Correo", colores = c(Correo = "#B9C5DC"))
  expect_null(.lam_resumen_publico_un_tono(e)$colores)
  e$lista <- NULL
  expect_identical(.lam_resumen_publico_un_tono(e), e)
})

test_that("los gráficos de abajo se reparten el ancho según sus rótulos, sin cambiar el total", {
  lista <- function(r) list(tipo = "categorica", rotulos = r)
  largo <- "Cambios en las normas y los procedimientos internos"
  especs <- list(lista("Radio"), lista(c("Sí", "No")), lista(largo), lista("Correo institucional"))
  a <- .lam_resumen_publico_anchos(especs); r <- .resumen_publico_ranuras()[-1]
  expect_equal(sum(a), sum(vapply(r, `[[`, 0, "w")), tolerance = 1e-9)
  expect_identical(which.max(a), 2L); expect_gte(min(a), 2.8 - 1e-9)
  expect_null(.lam_resumen_publico_anchos(especs[c(1, 2, 2, 2)]))
  op <- options(prosecnur.lam_resumen_anchos = a); on.exit(options(op))
  P <- .lam_resumen_publico_geo()$paneles
  expect_equal(P[[4]]$x + P[[4]]$w, r[[3]]$x + r[[3]]$w, tolerance = 1e-9)
  # Cuando todos los gráficos piden mucho, el mínimo se respeta.
  expect_gte(min(.lam_resumen_publico_anchos(list(NULL, lista(strrep("a", 90)), lista(strrep("a", 90)), lista("b")))), 2.8 - 1e-9)
})

test_that("el resumen que solo cabría achicado entero se divide, salvo que el analista pida una sola lámina", {
  lista <- function(n) list(tipo = "categorica", lista = TRUE, largos = rep(0.5, n), cifras = rep("50%", n),
                            rotulos = paste(seq_len(n), strrep("Actividades académicas y culturales ", 3)))
  especs <- list(lista(20L), lista(18L), lista(18L), lista(18L)); enc <- list(preguntas = rep(list("Pregunta"), 4), publicos = vector("list", 4))
  ajuste <- function(meta = list()) suppressMessages(.lam_resumen_publico_ajuste(especs, list(.slide_type = "resumen_publico", meta = meta), NULL, NULL, enc, "Resumen", NULL))
  expect_true(ajuste()$dividir); expect_false(ajuste(list(una_lamina = TRUE))$dividir)
})
