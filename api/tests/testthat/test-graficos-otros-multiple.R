# "Otros" en una pregunta de varias respuestas cuenta personas, no marcas (2026-12-30: salía "124 %").

om_op <- c("Radio", "Televisión", "Afiches", "Charlas", "Boletín")
om_ins <- function(tipo = "select_multiple", o = om_op) list(
  survey = data.frame(type = c(paste(tipo, "m"), "select_one g"), name = c("m", "grupo"), label = c("Medio", "Grupo"), list_name = c("m", "g"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = c(rep("m", length(o)), "g", "g"), name = c(as.character(seq_along(o)), "a", "b"), label = c(o, "Norte", "Sur"), stringsAsFactors = FALSE),
  orders_list = list(m = list(names = as.character(seq_along(o)), labels = o), grupo = list(names = c("a", "b"), labels = c("Norte", "Sur"))))
# 10 personas: todas marcan 1; 8 marcan 3, 4 y 5 a la vez; 2 solo 1 y 2.
om_datos <- function() data.frame(m = c(rep("1 3 4 5", 8), rep("1 2", 2)), grupo = rep(c("a", "b"), 5), stringsAsFactors = FALSE)

om_espec <- function(datos, f = p_barras_agrupadas, ins = om_ins(), ...) {
  oye <- new.env(); previo <- .lam_espec_de
  testthat::local_mocked_bindings(.lam_espec_de = function(p) { e <- previo(p); if (is.list(e)) oye$e <- e; e }, .package = "prosecnurapp")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = datos, instrumento = ins, path_ppt = withr::local_tempfile(fileext = ".pptx"), mensajes_progreso = FALSE,
                                                     plan = p_plan(p_slide_1_grafico(f("m", ...), titulo = "Medios")))))
  oye$e
}
om_otros <- function(e) unname(e$largos[match("Otros", e$rotulos)])
juntar <- function(...) list(max_categorias = 2, agrupar_resto_en_otros = TRUE, ...)

test_that("en barras, quien marcó tres de las opciones juntadas cuenta una vez", {
  expect_equal(om_otros(om_espec(om_datos(), overrides = juntar())), 1)   # las 10 marcaron alguna de las cuatro; antes 2.6
  expect_equal(om_otros(om_espec(om_datos(), overrides = juntar(opciones_visibles = "Radio", max_categorias = 3))), 1)
  expect_equal(om_otros(om_espec(om_datos(), p_barras_categoricas, overrides = juntar())), 1)
  d <- om_datos(); d$m[1:4] <- "1"
  expect_equal(om_otros(om_espec(d, overrides = juntar())), 0.6)
  expect_equal(om_otros(om_espec(d, p_barras_categoricas, overrides = juntar())), 0.6)
})

test_that("con una columna por opción y con ponderador se cuentan las mismas personas, con su peso", {
  d <- om_datos(); d$m[1:4] <- "1"
  por_columna <- data.frame(grupo = d$grupo, stringsAsFactors = FALSE)
  for (k in 1:5) por_columna[[paste0("m/", k)]] <- as.integer(grepl(k, d$m))
  m1 <- .multiple_marcas(d, "m", om_ins()$survey, om_ins()$orders_list); m2 <- .multiple_marcas(por_columna, "m", om_ins()$survey, om_ins()$orders_list)
  expect_identical(.multiple_personas(m1, om_op[2:5]), c(n = 6, n_casos = 6)); expect_identical(.multiple_personas(m2, om_op[2:5]), c(n = 6, n_casos = 6))
  d$peso <- c(rep(2, 5), rep(1, 5)); m <- .multiple_marcas(d, "m", om_ins()$survey, om_ins()$orders_list)
  expect_equal(.multiple_personas(m, om_op[2:5]), c(n = 7, n_casos = 6))
})

test_that("con una variable de grupo, cada columna cuenta a las personas de su grupo", {
  d <- om_datos(); d$m[d$grupo == "a"] <- c("1", "1", "1", "1 3 4", "1 5")
  f <- .multiple_resto(lapply(1:2, function(j) { x <- d[d$grupo == c("a", "b")[j], ]
    list(marcas = .multiple_marcas(x, "m", om_ins()$survey, om_ins()$orders_list), total = nrow(x), pct = paste0("pct_", j), n = paste0("n_", j)) }))
  expect_equal(f(om_op[2:5])[c("pct_1", "nc_1", "pct_2", "nc_2")], list(pct_1 = 0.4, nc_1 = 2, pct_2 = 1, nc_2 = 5))
  ruta <- withr::local_tempfile(fileext = ".pptx"); dir <- withr::local_tempdir()
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = om_ins(), path_ppt = ruta, mensajes_progreso = FALSE,
                                                     plan = p_plan(p_slide_1_grafico(p_barras_agrupadas("m", cruces = "grupo", overrides = juntar()), titulo = "Medios")))))
  utils::unzip(ruta, "ppt/slides/slide1.xml", exdir = dir)
  x <- paste(readLines(file.path(dir, "ppt/slides/slide1.xml"), warn = FALSE), collapse = "")
  cifras <- grep("^[0-9]+%", trimws(regmatches(x, gregexpr("(?<=<a:t>)[^<]*", x, perl = TRUE))[[1]]), value = TRUE)
  expect_identical(sort(cifras), c("100% (5)", "100% (5)", "100% (5)", "40% (2)"))   # Radio y Otros, por grupo
})

test_that("dos opciones con el mismo rótulo no cuentan dos veces a quien marcó ambas", {
  o <- c("Radio", "Televisión", "Otro", "Otros"); d <- data.frame(m = c(rep("1 3 4", 6), rep("2", 4)), stringsAsFactors = FALSE)
  expect_equal(om_otros(om_espec(d, ins = om_ins(o = o))), 0.6)
})

test_that("una pregunta de una sola respuesta suma igual que antes", {
  d <- data.frame(m = rep(as.character(1:5), c(4, 2, 2, 1, 1)), stringsAsFactors = FALSE)
  expect_null(.multiple_marcas(d, "m", om_ins("select_one")$survey, om_ins("select_one")$orders_list))
  expect_equal(om_otros(om_espec(d, ins = om_ins("select_one"), overrides = juntar())), 0.6)
})

test_that("la base de la barra \"Otros\" es la de la pregunta, no la suma de las filas juntadas", {
  d <- data.frame(categoria = om_op, N = 10, n = c(10, 2, 1, 1, 1), pct = c(1, .2, .1, .1, .1), stringsAsFactors = FALSE)
  p <- graficar_barras_agrupadas(d, "categoria", "N", "pct", c(pct = "Porcentaje"), cols_n = c(pct = "n"), max_categorias = 2,
                                 mostrar_barra_extra = TRUE, usar_canvas = FALSE)
  rotulos <- unlist(lapply(ggplot2::ggplot_build(p)$data, function(x) as.character(x$label)))
  expect_true("n = 10" %in% rotulos); expect_false("n = 40" %in% rotulos)
})

test_that("de fábrica salen todas las opciones hasta 20; desde la 21, el resto va en \"Otros\" y cuenta personas", {
  de_fabrica <- list(barras_agrupadas = list(args = .PRESETS_DEFAULT_PULSO$barras_agrupadas))
  salen <- function(k) {
    ops <- paste("Medio", seq_len(k)); oye <- new.env(); previo <- .lam_espec_de
    testthat::local_mocked_bindings(.lam_espec_de = function(p) { e <- previo(p); if (is.list(e)) oye$e <- e; e }, .package = "prosecnurapp")
    d <- data.frame(m = c(rep(paste(seq_len(k), collapse = " "), 4), rep("1", 6)), grupo = "a", stringsAsFactors = FALSE)
    out <- withr::local_tempfile(fileext = ".pptx")
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = om_ins(o = ops), path_ppt = out, presets = de_fabrica, mensajes_progreso = FALSE,
                                                       plan = p_plan(p_slide_1_grafico(p_barras_agrupadas("m"), titulo = "Medios")))))
    c(oye$e, nativa = grepl("prosecnur:grafico:categorica", .pptx_leer_parte(out, .pptx_slide_paths(out)[[1]]), fixed = TRUE))
  }
  e <- salen(20)
  expect_setequal(e$rotulos, paste("Medio", 1:20))
  expect_true(e$nativa)   # con 18 a 20 filas caía al dibujo de respaldo
  e <- salen(21)
  expect_length(e$rotulos, 20)
  expect_equal(om_otros(e), 0.4)
})
