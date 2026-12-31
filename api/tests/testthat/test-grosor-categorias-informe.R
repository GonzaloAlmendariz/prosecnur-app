# Un solo grosor de barra en todo el informe (Gonzalo, 2026-12-22, DCI p22 con 12 opciones y p24 con 4): las láminas de
# barras de una serie salen con la barra de la más apretada; con pocas opciones el gráfico ocupa menos alto.

.gci_plan_ppt <- function(ks, largos = integer(0), titulos = NULL, sub = NULL) {
  set.seed(7); n <- 400
  d <- data.frame(id = seq_len(n))
  survey <- data.frame(type = "integer", list_name = NA, name = "id", label = "id", stringsAsFactors = FALSE)
  choices <- data.frame(list_name = character(0), name = character(0), label = character(0), stringsAsFactors = FALSE)
  for (j in seq_along(ks)) {
    k <- ks[j]; v <- paste0("p", j)
    survey <- rbind(survey, data.frame(type = paste("select_one", v), list_name = v, name = v, label = sprintf("Pregunta con %d opciones", k)))
    etq <- if (j %in% largos) sprintf("Opción número %d, con un rótulo largo que el analista escribió completo para que se lea entero en la lámina sin abreviar nada de lo que dice", seq_len(k)) else sprintf("Opción número %d", seq_len(k))
    d[[v]] <- sample(etq, n, TRUE, prob = rev(seq_len(k)))   # la base trae el rótulo, como las de la casa
    choices <- rbind(choices, data.frame(list_name = v, name = etq, label = etq))
  }
  slides <- lapply(seq_along(ks), function(j) p_slide_1_grafico(p_barras_agrupadas(var = paste0("p", j)), titulo = titulos[j] %||% sprintf("Lámina %d", j), subtitulo = sub))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(reporte_ppt_plan(data = d, instrumento = list(survey = survey, choices = choices), plan = p_plan(slides = slides),
                                    path_ppt = out, mensajes_progreso = FALSE))
  out
}
.gci_grosores <- function(out, k) {
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  sp <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='barra']]")
  round(as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:xfrm/a:ext"), "cy")) / 914400, 3)
}

test_that("4 y 6 opciones salen con la misma barra, gruesa; 12 no adelgaza a las demás", {
  out <- .gci_plan_ppt(c(4L, 12L, 6L))
  g <- lapply(1:3, function(k) unique(.gci_grosores(out, k)))
  expect_true(all(lengths(g) == 1L))
  expect_equal(g[[1]], g[[3]], tolerance = 0.005)
  expect_gte(g[[1]], .std_piso_escala_in() - 0.005)      # el común no baja del piso del estándar (1.12 cm)
  expect_lt(g[[2]], g[[1]])                              # la de 12 no adelgaza a las demás
  expect_gt(g[[2]], 0.26)                                # y recorta su aire hacia el común (antes 0.239 in)
})

test_that("una lámina sola conserva su barra (no hay con quién igualarla)", {
  out <- .gci_plan_ppt(4L)
  expect_gt(max(.gci_grosores(out, 1)), 0.5)
})

test_that("al igualar la barra, la fila no baja del alto de un rótulo de varias líneas", {
  out <- .gci_plan_ppt(c(3L, 6L), largos = 1L)
  xml <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  sp <- xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='rotulo']]")
  y <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:xfrm/a:off"), "y")) / 914400
  h <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:xfrm/a:ext"), "cy")) / 914400
  o <- order(y); y <- y[o]; h <- h[o]
  expect_gt(max(h), 0.6)                                   # el caso es real: rótulos de varias líneas
  expect_true(all(y[-1] >= y[-length(y)] + h[-length(h)] - 0.01))
  expect_equal(unique(.gci_grosores(out, 1)), unique(.gci_grosores(out, 2)), tolerance = 0.005)
})

test_that("el mismo gráfico de 10 opciones sale con la misma barra aunque un título ocupe dos líneas", {
  largo <- "Temas de las publicaciones institucionales que el público dice leer con más frecuencia durante el semestre académico"
  out <- .gci_plan_ppt(c(10L, 10L), titulos = list(largo, "Temas de las publicaciones"), sub = "Estudiantes de pregrado")
  g1 <- unique(.gci_grosores(out, 1)); g2 <- unique(.gci_grosores(out, 2))
  expect_lt(g1[1], .std_piso_escala_in())                # bajo el piso: no entra a la familia común
  expect_equal(g1, g2, tolerance = 0.005)                # pero iguala a su gemela de 10 opciones
  # y se iguala hacia arriba (medición v7): la del título corto no adelgaza, es la de dos líneas la que recorta aire.
  sola <- unique(.gci_grosores(.gci_plan_ppt(10L, titulos = list("Temas de las publicaciones"), sub = "Estudiantes de pregrado"), 1))
  expect_equal(g2[1], sola[1], tolerance = 0.005)
})

test_that("sobre el piso, las de 7 opciones salen iguales aunque una tenga título de dos líneas (medición v8, DCI p21 y p45)", {
  largo <- "Temas de las publicaciones institucionales que el público dice leer con más frecuencia durante el semestre académico"
  out <- .gci_plan_ppt(c(7L, 7L, 4L, 5L), largos = 1L, titulos = list(largo, "Temas", "Otro", "Más"),
                       sub = "Estudiantes de pregrado de los últimos ciclos que respondieron la pregunta")
  g <- vapply(1:4, function(k) unique(.gci_grosores(out, k))[1], 0)   # antes 0.489 frente a 0.54 in
  expect_equal(g[1], g[2], tolerance = 0.005)
})
