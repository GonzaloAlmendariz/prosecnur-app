# Las cuatro síntesis (premisas ordenadas, mapa de calor, puntos por grupo y pendiente entre mediciones) se dibujan con
# piezas nativas de la lámina (lamina_sintesis.R); sólo si sus filas no caben salen como imagen dentro de la lámina.

.ls_src <- function() {
  datos <- list(
    estudiantes = data.frame(p1 = c("5", "4", "1", "2"), p2 = c("5", "5", "4", "1"), p3 = c("1", "1", "1", "4"), stringsAsFactors = FALSE),
    docentes = data.frame(p1 = c("1", "2", "2", "4", "5"), p2 = c("4", "4", "4", "4", "1"), p3 = c("5", "1", "2", "3", "3"), stringsAsFactors = FALSE))
  ch <- data.frame(list_name = "acuerdo", name = as.character(1:5),
                   label = c("Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo"),
                   stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("p1", "p2", "p3"), type = "select_one acuerdo", list_name = "acuerdo",
                                   label = c("Trato del personal", "Claridad de la información", "Tiempo de atención"),
                                   stringsAsFactors = FALSE), choices = ch, orders_list = NULL)
  list(data = datos, inst = list(estudiantes = inst, docentes = inst))
}

.ls_lamina <- function(p) {
  src <- .ls_src(); out <- tempfile(fileext = ".pptx")
  plan <- p_plan(slides = list(p_slide_1_grafico(p, titulo = "Síntesis")))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = src$data, instrumento = src$inst, plan = plan,
                                                     path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(.pptx_leer_parte(out, "ppt/slides/slide1.xml"))
  list(out = out, nombres = xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"), xml = x)
}

test_that("cada síntesis sale en piezas nativas, sin imagen ni formas de respaldo", {
  skip_if_not_installed("officer")
  piezas <- list(premisas = c("sintesis:pista", "sintesis:barra"), calor = "sintesis:celda",
                 puntos = c("sintesis:punto", "sintesis:guia"), pendiente = c("sintesis:linea", "sintesis:medicion"))
  for (forma in names(piezas)) {
    f <- get(paste0("p_sintesis_", forma), envir = asNamespace("prosecnurapp"))
    l <- .ls_lamina(f(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"))
    expect_true(paste0("prosecnur:grafico:sintesis_", forma) %in% l$nombres, info = forma)
    for (pz in piezas[[forma]]) expect_true(pz %in% l$nombres, info = paste(forma, pz))
    expect_length(xml2::xml_find_all(l$xml, "//p:pic"), 0L)
    expect_equal(nrow(.lam_contar_no_nativas(l$out)), 0L, info = forma)
  }
})

test_that("el mapa de calor lleva una celda por pregunta y público, con su cifra", {
  skip_if_not_installed("officer")
  l <- .ls_lamina(p_sintesis_calor(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"))
  expect_identical(sum(l$nombres == "sintesis:celda"), 6L)   # 3 preguntas x 2 públicos
  rot <- xml2::xml_text(xml2::xml_find_all(l$xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='sintesis:rotulo']]"))
  expect_setequal(rot, c("Trato del personal", "Claridad de la información", "Tiempo de atención"))
})

test_that("si las filas no caben en una lámina, el mapa y las barras siguen en otra con las mismas medidas", {
  e <- list(tipo = "sintesis_calor", publicos = c("A", "B"), items = paste0("i", 1:40), rotulos = paste("Pregunta", 1:40),
            celdas = data.frame(publico = rep(c("A", "B"), 40), item = rep(paste0("i", 1:40), each = 2), valor = 50, texto = "50%"))
  e$celdas$valor <- rep(c(41, 87), 40) - rep(0:39, each = 2) / 2; e$celdas$texto <- paste0(round(e$celdas$valor), "%")
  e$opciones <- list(secciones = list(list(desde = 1L, texto = "Uno"), list(desde = 15L, texto = "Dos")))
  for (tipo in c("sintesis_calor", "sintesis_premisas")) {
    e$tipo <- tipo; pt <- .lam_sint_partes(e, "Título", "Pregunta")
    expect_null(.lam_sint_geom(e), info = tipo)
    expect_gt(length(pt), 1L)
    expect_identical(unlist(lapply(pt, function(p) p$espec$tramo$filas)), 1:40, info = tipo)
    expect_true(all(vapply(pt, function(p) identical(p$ge, pt[[1]]$ge), TRUE)), info = tipo)   # mismo inicio, ancho y alto de fila
    expect_gte(pt[[1]]$ge$h, 0.24)
  }
  # La escala del color es la del mapa entero, no la de las filas de cada lámina.
  e$tipo <- "sintesis_calor"; pt <- .lam_sint_partes(e)
  esc <- lapply(pt, function(p) .cgr_calor_rejilla(p$espec)$escala)
  expect_true(all(vapply(esc, identical, TRUE, .cgr_calor_rejilla(e)$escala)))
  # La lámina que empieza a mitad de un grupo repite su título.
  expect_identical(.cgr_calor_rejilla(pt[[length(pt)]]$espec)$secciones, list(list(desde = 1L, texto = "Dos")))
  # Con demasiadas columnas, partir las filas no ayuda.
  ancho <- list(tipo = "sintesis_calor", publicos = paste("Público número", 1:40), items = paste0("i", 1:4), rotulos = paste("Pregunta", 1:4),
                celdas = expand.grid(publico = paste("Público número", 1:40), item = paste0("i", 1:4), stringsAsFactors = FALSE))
  ancho$celdas$valor <- 50; ancho$celdas$texto <- "50%"
  expect_false(.lam_sintesis_cabe(ancho))
  corta <- e; corta$items <- e$items[1:3]; corta$rotulos <- e$rotulos[1:3]; corta$celdas <- e$celdas[e$celdas$item %in% corta$items, ]
  expect_true(.lam_sintesis_cabe(corta))
  expect_false(.lam_sintesis_cabe(list(tipo = "barras")))
})

test_that("premisas con muchos públicos no va en piezas nativas si la barra de cada panel no tiene ancho", {
  hacer <- function(k) {
    pubs <- paste("Público", seq_len(k)); its <- paste0("i", 1:3)
    list(tipo = "sintesis_premisas", publicos = pubs, items = its, rotulos = paste("Pregunta", 1:3),
         celdas = data.frame(publico = rep(pubs, each = 3), item = rep(its, k), valor = 60, texto = "60%"))
  }
  expect_true(.lam_sintesis_cabe(hacer(2)))
  expect_false(.lam_sintesis_cabe(hacer(9)))
})

test_that("la pendiente dibuja una cifra anterior por valor distinto y dentro de la columna", {
  skip_if_not_installed("officer")
  its <- paste0("i", 1:15); act <- round(seq(0, 90, length.out = 15))
  e <- list(tipo = "sintesis_pendiente", publicos = c("2024", "2026"), mediciones = c("2024", "2026"), items = its,
            rotulos = paste("P", 1:15), indicador = "t2b",
            celdas = data.frame(publico = rep(c("2024", "2026"), each = 15), item = rep(its, 2),
                                valor = c(rep(100, 15), act), texto = c(rep("100%", 15), paste0(act, "%"))))
  ge <- .lam_sint_geom(e)
  skip_if(is.null(ge))
  expect_identical(sum(ge$primera), 1L)
  expect_gte(min(ge$yl[ge$primera]) - 0.12, ge$yt - 0.15)
  lz <- .lam_lienzo(); .lam_sint_pendiente(lz, e, ge)
  cif <- vapply(lz$formas, function(f) grepl('name="sintesis:cifra"', f) && grepl(">100%<", f, fixed = TRUE), TRUE)
  expect_identical(sum(cif), 1L)
})

test_that("dos preguntas con el mismo rótulo se distinguen por su código, y las demás no cambian", {
  expect_identical(.rotulos_distinguir(c("Innovación", "Docencia", "Innovación"), c("base$p1", "base$p2", "base$p17")),
                   c("Innovación (p1)", "Docencia", "Innovación (p17)"))
  expect_identical(anyDuplicated(.rotulos_distinguir(c("A", "A"), c("p1", "p1"))), 0L)
})

test_that("el color del mapa usa la escala de los datos, con 20 puntos como mínimo", {
  esc <- function(op, v) .cgr_calor_escala(op, v)
  expect_equal(esc(list(), c(52, 88)), c(50, 90))
  expect_equal(diff(esc(list(), c(71, 74))), 20)
  expect_equal(esc(list(escala_calor = "cien"), c(52, 88)), c(0, 100))
})

test_that("en el Word, las filas del mapa toman el alto que piden sus rótulos", {
  d <- expand.grid(item = paste0("p", 1:23), publico = c("A", "B"), stringsAsFactors = FALSE)
  d$rotulo <- paste("Articulación de la malla curricular con el entorno profesional y social", d$item); d$valor <- 60
  for (f in list(graficar_sintesis_calor, graficar_sintesis_premisas)) {
    h <- attr(f(d), "alto_word_sugerido")
    expect_gt(h, 23 * 2 * 10 * 1.15 / 72)   # dos líneas por fila
    expect_null(attr(f(d[d$item %in% c("p1", "p2"), ]), "alto_word_sugerido"))
  }
})

test_that("premisas y puntos empiezan donde los demás gráficos y la cifra de una premisa va dentro de su barra", {
  skip_if_not_installed("officer")
  x_de <- function(l, nombre) {
    n <- xml2::xml_find_all(l$xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]//a:off | //p:cxnSp[p:nvCxnSpPr/p:cNvPr[@name='%s']]//a:off", nombre, nombre))
    as.numeric(xml2::xml_attr(n, "x")) / 914400
  }
  l <- .ls_lamina(p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5"))
  expect_equal(min(x_de(l, "sintesis:pista")), .lam_inicio_corto(), tolerance = 0.002)   # rótulos cortos (lamina_inicio.R)
  p <- .ls_lamina(p_sintesis_puntos(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"))
  expect_equal(min(x_de(p, "sintesis:fila")), .lam_inicio_corto(), tolerance = 0.002)
  e <- list(tipo = "sintesis_premisas", publicos = "A", items = letters[1:4], rotulos = c("Trato", "Horario", "Limpieza", strrep("La claridad con la que se explica ", 3)))
  g <- .lam_sint_geom(e); expect_equal(g$ini$x, .lam_inicio_x())
  expect_gt(g$h, 0.9); expect_equal(g$wb, g$wp)   # las filas usan el alto y la barra llega al borde
  withr::with_options(list(prosecnur.cifra_barra = "fuera"), { g <- .lam_sint_geom(e); expect_lt(g$wb, g$wp) })
})
