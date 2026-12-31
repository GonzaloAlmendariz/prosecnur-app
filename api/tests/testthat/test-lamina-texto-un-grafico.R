# Láminas de un gráfico con su texto al lado, con la pregunta de título y el hallazgo en el texto (Gonzalo, 2026-12-23).

.tu_hallazgo <- "Los docentes expresan un acuerdo mayor que los estudiantes y los egresados en los tres aspectos consultados."

test_that("la escala que no cabe junto a su texto sale en dos láminas nativas, con el mismo texto y todas sus afirmaciones", {
  skip_if_not_installed("officer")
  m <- .tp_mazo(list(p_slide_grafico_texto_derecha(titulo = "Gestión de la Unidad", texto = .tu_hallazgo, grafico = .tp_escala(1:3))))   # primera lámina del mazo
  expect_length(m, 2L)
  expect_true("Gestión de la Unidad" %in% m[[1]]$textos)
  expect_true(any(grepl("(cont.)", m[[2]]$textos, fixed = TRUE)))
  for (k in 1:2) {
    expect_true(any(grepl("Los docentes expresan", m[[k]]$textos, fixed = TRUE)), info = k)
    expect_gt(sum(m[[k]]$formas$nombre == "segmento"), 0L)                            # barras nativas, no la imagen de respaldo
    expect_length(xml2::xml_find_all(m[[k]]$xml, "//p:pic[contains(p:nvPicPr/p:cNvPr/@name, 'grafico')]"), 0L)
  }
  todo <- gsub("[[:space:]]+", " ", paste(unlist(lapply(m, function(l) l$formas$texto)), collapse = " "))
  for (a in .tp_txt[1:3]) expect_true(grepl(a, todo, fixed = TRUE), info = a)
  expect_identical(sum(vapply(m, function(l) sum(l$formas$nombre == "box:cifra" & l$formas$tipo == "texto"), 0L)), 9L)   # tres por tres
})

test_that("si cabe junto a su texto, no se parte", {
  skip_if_not_installed("officer")
  expect_length(.tp_mazo(list(p_slide_grafico_texto_derecha(titulo = "Gestión", texto = .tu_hallazgo, grafico = .tp_escala(1)))), 1L)
})

test_that("la pregunta que ya es el título no se repite sobre el único gráfico; con otro título sí se escribe", {
  especs <- list(list(tipo = "pie")); els <- list(list(title_slide = "¿Conoce la misión de la Facultad?"))
  enc <- function(titulo) .lam_mixta_encabezados(especs, els, NULL, titulo)$preguntas[[1]]
  expect_identical(enc("¿Conoce la misión de la Facultad?"), "")
  expect_identical(enc("La mayoría conoce la misión"), "¿Conoce la misión de la Facultad?")
  expect_identical(enc(NULL), "¿Conoce la misión de la Facultad?")
  # Con dos gráficos cada panel conserva la suya: es lo que los distingue.
  dos <- .lam_mixta_encabezados(rep(especs, 2), rep(els, 2), NULL, "¿Conoce la misión de la Facultad?")$preguntas
  expect_true(all(vapply(dos, identical, TRUE, "¿Conoce la misión de la Facultad?")))
})

test_that("la única afirmación que ya es el título no se repite junto a su barra, y la barra toma su lugar", {
  e <- list(tipo = "escala", filas = data.frame(rotulo = .tp_txt[1], stringsAsFactors = FALSE))
  rotulo <- function(especs, titulos) .lam_mixta_sin_titulo_repetido(especs, titulos)[[1]]$filas$rotulo
  expect_identical(rotulo(list(e), .tp_txt[1]), "")
  expect_identical(rotulo(list(e), c("Un hallazgo", .tp_txt[1])), "")                 # la pregunta de subtítulo
  expect_identical(rotulo(list(e), c("Un hallazgo", NA)), .tp_txt[1])
  expect_identical(rotulo(list(e, e), .tp_txt[1]), .tp_txt[1])                       # con dos gráficos es lo que los distingue
  dos <- e; dos$filas <- data.frame(rotulo = .tp_txt[1:2], stringsAsFactors = FALSE)
  expect_identical(rotulo(list(dos), .tp_txt[1]), .tp_txt[1:2])
  skip_if_not_installed("officer")
  lam <- function(titulo) .tp_mazo(list(p_slide_grafico_texto_derecha(titulo = titulo, texto = "La mayoría está de acuerdo.", grafico = .tp_afirmaciones(1))))[[1]]
  con <- lam(.tp_txt[1]); sin <- lam("La mayoría recibe a tiempo las decisiones")
  veces <- function(l) sum(grepl(.tp_txt[1], gsub("[[:space:]]+", " ", l$formas$texto), fixed = TRUE))
  expect_identical(c(veces(con), veces(sin)), c(1L, 1L))
  ancho <- function(l) sum(l$formas$w[l$formas$nombre == "segmento"])
  expect_gt(ancho(con), ancho(sin) + 1)
})

test_that("el pie dice de quiénes son los casos de una dona junto a su texto", {
  skip_if_not_installed("officer")
  m <- .tp_mazo(list(p_slide_grafico_texto_derecha(titulo = "Seis de cada diez conocen la misión", texto = "La cifra es similar por ciclo.", grafico = p_donut("estudiantes$sn"))))
  expect_true(any(grepl("170 estudiantes", m[[1]]$textos, fixed = TRUE)), info = paste(m[[1]]$textos, collapse = " | "))
})

test_that("un gráfico con su texto usa la franja que deja libre el título; una lámina de un gráfico sin texto no cambia", {
  geo <- .lam_mixta_geo("text_r")
  skip_if(is.null(geo$texto))
  alto <- function(g) g$paneles[[1]]$h
  expect_gt(alto(.lam_perfil_estirar(geo, "Título de una línea")), alto(geo))
  sin <- geo; sin$texto <- NULL
  expect_identical(.lam_perfil_estirar(sin, "Título de una línea"), sin)
})

test_that("el filete de una narrativa mide las líneas que parte el cuadro", {
  largo <- "Los estudiantes valoran sobre todo que las autoridades informen a tiempo las decisiones, y la agilidad de los trámites recibe el menor acuerdo."
  for (w in c(2.6, 3.4, 5)) expect_equal(.lam_narrativa_lineas(largo, w, 15), sum(.lam_lineas_tinta(largo, w - 0.22, 15, FALSE)), info = w)
  expect_equal(.lam_narrativa_lineas("Una línea.", 4, 15), 1)
  expect_equal(.lam_narrativa_lineas("Uno.\n\nDos.", 4, 15), 3)
})

test_that("recortar una escala a unas filas conserva sus cifras, su box y su orden", {
  e <- .nor_espec(3, 2); r <- .espec_escala_filas(e, c(3, 4))
  expect_identical(nrow(r$filas), 2L)
  expect_equal(unname(as.matrix(r$cifras)), unname(as.matrix(e$cifras[3:4, ])))
  expect_identical(unname(r$box$cifras), unname(e$box$cifras[3:4]))
  expect_equal(r$orden$aplicado, 1:2)
  expect_identical(r$categorias, e$categorias)
})
