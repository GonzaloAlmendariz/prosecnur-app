source("setup-load-all.R")

# Comparación entre grupos (Gonzalo, 2026-12-29): mapa de calor, diferencias, barras de diferencia, público resaltado y
# columnas por público. Las opciones salen de una sola tabla (graficos_comparacion_opciones.R); lo opcional va apagado.

.gcg_inst <- list(
  survey = data.frame(name = c("p1", "p2", "p3"), type = "select_one lk", list_name = "lk",
                      label = c("Trato del personal", "Tiempo de espera", "Claridad de la información"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = "lk", name = as.character(1:5), label = c("Totalmente en desacuerdo", "2", "3", "4", "Totalmente de acuerdo"), stringsAsFactors = FALSE),
  orders_list = NULL)
.gcg_base <- function(n, t) as.data.frame(lapply(stats::setNames(t, c("p1", "p2", "p3")), function(p) { k <- round(n * p); rep(c("5", "1"), c(k, n - k)) }), stringsAsFactors = FALSE)
.gcg_src <- local({
  d <- list(docentes = .gcg_base(100, c(.80, .50, .60)), estudiantes = .gcg_base(200, c(.60, .55, .60)), egresados = .gcg_base(20, c(.95, .30, .65)),
            administrativos = .gcg_base(80, c(.70, .65, .75)), posgrado = .gcg_base(60, c(.50, .45, .55)))
  list(data_sources = d, inst_sources = stats::setNames(rep(list(.gcg_inst), length(d)), names(d)))
})
.gcg_xml <- function(...) {
  f <- tempfile(fileext = ".pptx"); on.exit(unlink(f))
  sl <- lapply(list(...), p_slide_1_grafico, titulo = "Ejemplo")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = .gcg_src$data_sources, instrumento = .gcg_src$inst_sources, plan = p_plan(slides = sl), path_ppt = f, mensajes_progreso = FALSE)))
  lapply(.pptx_slide_paths(f), function(p) xml2::read_xml(.pptx_leer_parte(f, p)))
}
.gcg_piezas <- function(x, nombre) {
  s <- xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre))
  n <- function(ruta, a) as.numeric(xml2::xml_attr(xml2::xml_find_first(s, ruta), a)) / 914400
  data.frame(texto = vapply(s, function(z) paste(xml2::xml_text(xml2::xml_find_all(z, ".//a:t")), collapse = " "), ""), x = n(".//a:off", "x"), y = n(".//a:off", "y"),
             w = n(".//a:ext", "cx"), h = n(".//a:ext", "cy"), color = xml2::xml_attr(xml2::xml_find_first(s, "./p:spPr/a:solidFill/a:srgbClr"), "val"), stringsAsFactors = FALSE)
}
.gcg_texto <- function(x) paste(xml2::xml_text(xml2::xml_find_all(x, "//a:t")), collapse = " ")
.gcg_v <- function(...) paste0(c(...), "$*")
.gcg_d <- function(b, ...) p_dumbbell(stats::setNames(lapply(1:3, function(i) paste0(b, "$p", i)), c("Trato", "Espera", "Claridad")), "4,5", ...)

test_that("lo opcional va apagado de fábrica y sin elección no se guarda nada", {
  fab <- function(nm) .CGR_OPCIONES[[nm]]$default
  expect_identical(fab("pocos_casos"), "igual")
  for (nm in c("marcar_diferencias", "leyenda_calor", "columna_diferencia", "banda_diferencia", "filas_alternas", "signo_diferencia")) expect_false(fab(nm), info = nm)
  expect_null(fab("publico_resaltado")); expect_null(fab("secciones"))
  expect_length(p_sintesis_calor(.gcg_v("docentes"), "4,5")$opciones, 0L)
  expect_length(.gcg_d(c("docentes", "estudiantes"))$opciones, 0L)
})

test_that("cada opción del constructor está en su ficha del registro, y al revés", {
  casos <- list(p_sintesis_calor = .CGR_OPCIONES_CALOR, p_sintesis_premisas = .CGR_OPCIONES_PREMISAS, p_dumbbell = .CGR_OPCIONES_DIFERENCIAS, p_sintesis_columnas = .CGR_OPCIONES_COLUMNAS)
  for (g in names(casos)) {
    expect_true(all(casos[[g]] %in% names(formals(get(g)))), info = g)
    expect_true(all(casos[[g]] %in% vapply(.GRAFICADORES_META[[g]]$args, `[[`, "", "name")), info = g)
  }
  expect_setequal(names(.CGR_OPCIONES), unique(unlist(casos)))
})

test_that("una opción mal escrita se rechaza con lo que acepta", {
  v <- .gcg_v("docentes", "estudiantes")
  expect_error(p_sintesis_calor(v, "4,5", paleta_calor = "arcoiris"), '"azul", "likert", "propia"')
  expect_error(p_sintesis_calor(v, "4,5", color_bajo = "azul"), "un color como")
  expect_error(p_sintesis_calor(v, "4,5", cortes_calor = "80, 60"), "de menor a mayor")
  expect_error(p_sintesis_premisas(v, "4,5", secciones = list(list(desde = 2, texto = "A"), list(desde = 2, texto = "B"))), "empiezan en la fila 2")
  expect_error(.gcg_d(c("docentes", "estudiantes"), limite_diferencia = 500), "un número de 5 a 100")
})

test_that("el mapa de calor pinta por tramos con los límites del analista y no oculta a nadie si no se pide", {
  e <- list(tipo = "sintesis_calor", items = "a", rotulos = "Trato", publicos = c("A", "B", "C"), claves = c("a", "b", "c"),
            celdas = data.frame(publico = c("A", "B", "C"), item = "a", valor = c(59, 60, 90), n = c(100, 100, 12), texto = c("59%", "60%", "90%")))
  con <- function(...) { e$opciones <- list(...); .cgr_calor_rejilla(e) }
  r <- con(color_calor = "tramos", cortes_calor = "60, 80")
  expect_length(unique(as.vector(r$fondo)), 3L)
  expect_identical(.cgr_calor_leyenda(r)$textos, c("Menos de 60%", "60% a 79%", "80% o más"))
  expect_false(any(r$poco)); expect_identical(as.vector(r$texto), c("59%", "60%", "90%"))
  g <- con(pocos_casos = "ocultar", columna_diferencia = TRUE)
  expect_identical(as.vector(g$texto), c("59%", "60%", "")); expect_identical(g$diferencia, "1")
  expect_identical(con(columna_diferencia = TRUE)$diferencia, "31")
  p <- con(paleta_calor = "propia", color_bajo = "#FFFFFF", color_alto = "#112233", escala_calor = "propia", escala_min = 59, escala_max = 90)
  expect_identical(p$fondo[1, c(1, 3)], c("#FFFFFF", "#112233"))
  # Con los públicos en filas la rejilla es la misma, girada.
  t <- con(ejes_calor = "publicos", nombres_publicos = list(b = "Segundo"))
  expect_identical(t$filas, c("A", "Segundo", "C")); expect_identical(t$columnas, "Trato"); expect_identical(dim(t$texto), c(3L, 1L))
})

test_that("un solo valor también toma su color en la escala continua", {
  expect_match(.lam_calor_color(47, 0, 100), "^#[0-9A-F]{6}$")
  expect_identical(.lam_calor_color(47, 0, 100), .lam_calor_color(c(47, 12), 0, 100)[1])
})

test_that("las diferencias van en una línea hasta cuatro públicos y con los extremos nombrados desde cinco", {
  skip_if_not_installed("officer")
  b <- names(.gcg_src$data_sources)
  x <- .gcg_xml(.gcg_d(b[1:4]), .gcg_d(b[1:5]))
  m <- .gcg_piezas(x[[1]], "puntos:marca"); expect_identical(nrow(m), 12L)
  expect_length(.gcg_piezas(x[[1]], "puntos:nombre")$texto, 0L)
  n <- .gcg_piezas(x[[2]], "puntos:nombre")$texto
  expect_identical(n[1:2], c("Posgrado", "Egresados"))      # 50 % y 95 % en "Trato"
  expect_match(.gcg_texto(x[[2]]), "Los demás públicos", fixed = TRUE)
  for (i in 1:2) expect_false(grepl("se separan|coinciden", .gcg_texto(x[[i]]), ignore.case = TRUE))   # las conclusiones las escribe el analista
})

test_that("las barras de diferencia van hacia el público con la cifra mayor y miden su diferencia", {
  skip_if_not_installed("officer")
  g <- function(...) .gcg_d(c("docentes", "estudiantes"), forma_diferencia = "barras", ...)
  x <- .gcg_xml(g(), g(marcar_diferencias = TRUE, signo_diferencia = TRUE, texto_lado_derecho = "Favorable en docentes", orden = "declarado"))
  b <- .gcg_piezas(x[[1]], "diferencia:barra")
  expect_identical(nrow(b), 2L)                               # "Claridad" es igual en los dos: sin barra
  expect_equal(max(b$w) / min(b$w), 20 / 5, tolerance = 0.02)
  expect_equal(b$x[which.max(b$w)], b$x[which.min(b$w)] + min(b$w), tolerance = 0.02)   # a uno y otro lado del cero
  t <- .gcg_texto(x[[2]]); expect_match(t, "+20", fixed = TRUE); expect_match(t, "Favorable en docentes", fixed = TRUE)
  b2 <- .gcg_piezas(x[[2]], "diferencia:barra"); expect_false(b2$color[1] == b2$color[2])
  y <- .gcg_xml(.gcg_d(names(.gcg_src$data_sources)[1:3], forma_diferencia = "barras"))   # con más de dos públicos van los puntos
  expect_identical(nrow(.gcg_piezas(y[[1]], "puntos:marca")), 9L); expect_length(.gcg_piezas(y[[1]], "diferencia:barra")$w, 0L)
})

test_that("el público resaltado conserva el color y los demás van en gris, solo si se pide", {
  e <- list(tipo = "sintesis_premisas", items = "a", rotulos = "Trato", publicos = c("A", "B"), claves = c("a", "b"),
            celdas = data.frame(publico = c("A", "B"), item = "a", valor = c(50, 60), n = c(100, 100), texto = c("50%", "60%")))
  expect_length(unique(.lam_sint_premisas_resolver(e)$colores), 1L)
  e$opciones <- list(publico_resaltado = "b")
  r <- .lam_sint_premisas_resolver(e)
  expect_identical(r$colores, c(.std_color("no_sustantivo"), .std_color("azul"))); expect_identical(r$tenue, c(TRUE, FALSE))
  e$opciones$publico_resaltado <- "zzz"
  expect_message(.lam_sint_premisas_resolver(e), "no está en el gráfico")
})

test_that("las columnas por público llevan las cifras de la barra apilada, nativas, y el Top Two Box solo con corte", {
  skip_if_not_installed("officer")
  v <- paste0(c("docentes", "estudiantes"), "$p1")
  x <- .gcg_xml(p_sintesis_columnas(v), p_sintesis_columnas(v, corte = "4,5", nota_grafico = "propia", texto_nota = "Nota propia."))
  expect_length(xml2::xml_find_all(x[[1]], "//p:pic[not(ancestor::p:sldLayout)]"), 0L)
  cif <- .gcg_piezas(x[[1]], "columnas:cifra")$texto
  expect_true(all(c("80%", "20%", "60%", "40%") %in% cif))
  expect_false(grepl("Top Two Box", .gcg_texto(x[[1]]), fixed = TRUE))
  expect_match(.gcg_texto(x[[2]]), "Top Two Box 80%", fixed = TRUE); expect_match(.gcg_texto(x[[2]]), "Nota propia.", fixed = TRUE)
  expect_error(p_sintesis_columnas(paste0(letters[1:6], "$p1")), "cinco")
})

test_that("las láminas de comparación empiezan en el inicio común", {
  skip_if_not_installed("officer")
  b <- c("docentes", "estudiantes")
  x <- .gcg_xml(p_sintesis_calor(.gcg_v(b), "4,5"), p_sintesis_premisas(.gcg_v(b), "4,5"), .gcg_d(b, estilo = "resumen"))
  expect_equal(min(.gcg_piezas(x[[1]], "sintesis:celda")$x), .lam_inicio_corto(), tolerance = 0.01)
  expect_equal(min(.gcg_piezas(x[[2]], "sintesis:barra")$x), .lam_inicio_corto(), tolerance = 0.01)
  expect_equal(min(.gcg_piezas(x[[3]], "puntos:guia")$x), .lam_inicio_corto(), tolerance = 0.01)
})

# --- Grupos de una pregunta (Gonzalo, 2026-12-29: que sirva para cualquier estudio) ---------------------------------------
# Una sola base ponderada, escala con la favorable primero y una respuesta que nadie eligió, y una zona con pocos casos.
.gcg_uno <- local({
  z <- rep(c("n", "s", "r"), c(120, 100, 20))
  p <- function(k) unlist(lapply(k, function(x) rep(c("1", "2", "4", "5"), x)))
  d <- data.frame(q1 = p(list(c(60, 30, 20, 10), c(20, 20, 30, 30), c(5, 5, 5, 5))), q2 = p(list(c(30, 30, 30, 30), c(30, 25, 20, 25), c(4, 6, 5, 5))), zona = z, stringsAsFactors = FALSE)
  d$peso <- ifelse(d$q1 == "1", 2, 1)
  i <- list(survey = data.frame(name = c("q1", "q2", "zona"), type = c("select_one s", "select_one s", "select_one z"), list_name = c("s", "s", "z"), label = c("Limpieza", "Transporte", "Zona"), stringsAsFactors = FALSE),
            choices = rbind(data.frame(list_name = "s", name = as.character(1:5), label = c("Muy satisfecho", "Satisfecho", "Regular", "Insatisfecho", "Muy insatisfecho")),
                            data.frame(list_name = "z", name = c("n", "s", "r"), label = c("Norte", "Sur", "Rural"))), orders_list = NULL)
  list(data_sources = list(vecinos = d), inst_sources = list(vecinos = i))
})
.gcg_uno_xml <- function(...) {
  f <- tempfile(fileext = ".pptx"); on.exit(unlink(f))
  sl <- lapply(list(...), p_slide_1_grafico, titulo = "Ejemplo")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = .gcg_uno$data_sources, instrumento = .gcg_uno$inst_sources, plan = p_plan(slides = sl), path_ppt = f, mensajes_progreso = FALSE)))
  lapply(.pptx_slide_paths(f), function(p) xml2::read_xml(.pptx_leer_parte(f, p)))
}

test_that("mapa de calor, barras y columnas comparan los grupos de una pregunta, en el orden elegido", {
  q <- c("vecinos$q1", "vecinos$q2")
  x <- .gcg_uno_xml(p_sintesis_calor(q, "1,2", cruce = "vecinos$zona", grupos = c("s", "n")),
                    p_sintesis_premisas(q, "1,2", cruce = "vecinos$zona"),
                    p_sintesis_columnas("vecinos$q1", "1,2", cruce = "vecinos$zona", grupos = c("n", "s")),
                    p_barras_apiladas("vecinos$q1", cruces = "vecinos$zona"))
  t <- vapply(x, .gcg_texto, "")
  expect_lt(regexpr("Sur", t[1]), regexpr("Norte", t[1])); expect_false(grepl("Rural", t[1]))
  # Ponderado: en el norte 120 + 30 de 180 (67 % + 17 %) y en el sur 40 + 20 de 120 (33 % + 17 %).
  expect_match(t[1], "50%"); expect_match(t[1], "84%")
  expect_match(t[1], "Base: 220"); expect_match(t[2], "Rural"); expect_match(t[2], "Base: 240")   # la base cuenta solo a los grupos elegidos
  expect_match(t[3], "Top Two Box 84%")
  for (v in c("67%", "17%", "33%", "25%")) { expect_match(t[3], v); expect_match(t[4], v) }   # las cifras de la barra apilada
  expect_match(t[3], "5: muy insatisfecho")   # nadie eligió la 3: las siguientes conservan su número
  expect_false(any(grepl("público", t[1:3])))
})

test_that("una pregunta escrita vale con tres puntos o con una sola respuesta; una que no las tiene dice la causa", {
  u <- .gcg_uno; d <- function(c_) .panorama_datos("vecinos$zona", c_, u, solo_escala = FALSE)
  expect_equal(nrow(d("n")), 1L)
  expect_error(d("9"), "no tiene las respuestas 9")
  expect_error(.panorama_datos("vecinos$zona", "n", u), "no es una pregunta de escala")   # el panorama sigue igual
})

test_that("comparar grupos con preguntas de otra base o más de cinco grupos se rechaza con la causa", {
  expect_error(p_sintesis_columnas(c("a$p1", "b$p1"), cruce = "a$zona"), "una sola pregunta")
  expect_error(p_sintesis_columnas("a$p1", cruce = "a$zona", grupos = letters[1:6]), "hasta cinco grupos")
  expect_error(.sintesis_grupos(list(vars = c("docentes$p1", "egresados$p1"), cruce = "docentes$p3"), .gcg_src), "egresados")
})

test_that("una sola respuesta no se llama Top Two Box", {
  t <- .gcg_texto(.gcg_uno_xml(p_sintesis_columnas("vecinos$q1", "1", cruce = "vecinos$zona", grupos = c("n", "s")))[[1]])
  expect_match(t, "Muy satisfecho 67%"); expect_false(grepl("Top Two Box", t))
})

test_that("los casos mínimos y la diferencia mínima salen de la regla del estudio; lo escrito en el gráfico manda", {
  regla <- .sig_regla_propuesta(NULL)
  expect_null(.CGR_OPCIONES$casos_minimos$default); expect_null(.CGR_OPCIONES$umbral_diferencia$default)
  expect_equal(.cgr_valor(list(), "casos_minimos"), regla$base_minima)
  expect_equal(.cgr_valor(list(casos_minimos = 80), "casos_minimos"), 80)
  marca <- function(...) nrow(.gcg_piezas(.gcg_uno_xml(p_dumbbell(c("vecinos$q1", "vecinos$q2"), "1,2", cruce = "vecinos$zona", grupos = c("n", "s"), estilo = "resumen", marcar_diferencias = TRUE, ...))[[1]], "puntos:recuadro"))
  expect_identical(marca(), 1L)                         # 34 puntos se marca y 3 no
  expect_identical(marca(umbral_diferencia = 40), 0L); expect_identical(marca(umbral_diferencia = 2), 2L)
})

test_that("la base por sexo se lee en español y la base que ya viene en la nota no se repite", {
  N <- cbind(447, 453)
  expect_identical(.base_frase(c("Mujer", "Hombre"), N, "vecinos"), "Base: 447 mujeres y 453 hombres")
  expect_identical(.base_frase(c("Femenino", "Masculino"), N, "vecinos"), "Base: 447 vecinos de sexo femenino y 453 de sexo masculino")
  expect_identical(.base_frase(c("TC", "TPA"), N, "docentes"), "Base: 447 docentes de TC y 453 de TPA")
  expect_identical(.lam_unir_base("Base: 640 docentes", "Base: 640 docentes. Las cifras son un porcentaje"), "Base: 640 docentes. Las cifras son un porcentaje.")
  expect_identical(.lam_unir_base("Base: 64", "Base: 640 docentes"), "Base: 64. Base: 640 docentes.")
})

test_that("una escala con texto solo en los extremos tiene una fila por respuesta aunque la columna traiga sus etiquetas", {
  cod <- as.character(1:7); lab <- c("Totalmente en desacuerdo", 2:6, "Totalmente de acuerdo")
  d <- data.frame(p1 = rep(cod, 1:7), stringsAsFactors = FALSE); attr(d$p1, "labels") <- stats::setNames(lab, cod)
  t <- freq_table_spss(d, "p1", orders_list = list(p1 = list(names = cod, labels = lab)), mostrar_todo = TRUE)
  t <- t[t$Opciones != "Total", ]
  expect_identical(as.character(t$Opciones), cod)   # antes: "7" con cero casos y "Totalmente de acuerdo" aparte
  expect_equal(t$n, 1:7)
})

.gcg_dibujo <- function(graficador, args) {
  ctx <- list(slide = list(id = "s1", tipo = "p_slide_1_grafico", payload = list(titulo = "Ejemplo", grafico = list(graficador = graficador, args = args))), icon_registry = NULL,
              data_sources = .gcg_uno$data_sources, inst_sources = .gcg_uno$inst_sources, presets_json = NULL, paletas = list(), template_pptx = NULL, template_id = NULL,
              opciones_motor = list(), auto_otros_slides = FALSE, folio = 1L)
  suppressMessages(suppressWarnings(.maqueta_cifras_lamina(ctx)))$graficos$grafico
}

test_that("sin nombre visible del público, la base lleva el nombre de cada grupo y su número", {
  N <- cbind(384, 236)
  expect_identical(.base_frase(c("Mujer", "Hombre"), N, ""), "Base: Mujer 384 y Hombre 236")
  expect_identical(.base_frase(c("18 a 29 años", "60 años a más"), N, ""), "Base: 384 de 18 a 29 años y 236 de 60 años a más")   # un número junto a otro no se entiende
})

test_that("si cada pregunta tiene su base, el pie lleva el rango; si es la misma, un solo número", {
  tab <- function(n) function(r, filtros = NULL, source = NULL) data.frame(Opciones = c("1", "Total"), n = c(1, n[[sub("^.*\\$", "", r)]]))
  el <- function(tipo = "dumbbell", cruce = "vecinos$zona") list(.element_type = tipo, vars = c("vecinos$q1", "vecinos$q2"), cruce = cruce, grupos = c("n", "s"))
  expect_identical(.base_con_rango_de_preguntas("Base: 1,433 vecinos", el(), tab(list(q1 = 1433, q2 = 113))), "Base: 113 a 1,433 vecinos")
  expect_identical(.base_con_rango_de_preguntas("Base: 220 vecinos", el(), tab(list(q1 = 220, q2 = 220))), "Base: 220 vecinos")
  expect_identical(.base_con_rango_de_preguntas("Base: 433", el("barras_apiladas"), tab(list(q1 = 433, q2 = 113))), "Base: 433")
  expect_identical(.base_con_rango_de_preguntas("Base: 433", el(cruce = NULL), tab(list(q1 = 433, q2 = 113))), "Base: 433")
})

test_that("una diferencia de cero va sin signo", {
  s <- .gcg_uno; s$data_sources$vecinos <- rbind(transform(.gcg_uno$data_sources$vecinos, zona = "n"), transform(.gcg_uno$data_sources$vecinos, zona = "s"))
  f <- tempfile(fileext = ".pptx"); on.exit(unlink(f))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = s$data_sources, instrumento = s$inst_sources, path_ppt = f, mensajes_progreso = FALSE,
    plan = p_plan(slides = list(p_slide_1_grafico(p_dumbbell(c("vecinos$q1", "vecinos$q2"), "1,2", cruce = "vecinos$zona", grupos = c("n", "s")), titulo = "Ejemplo"))))))
  t <- .gcg_texto(xml2::read_xml(.pptx_leer_parte(f, .pptx_slide_paths(f)[1])))
  expect_match(t, "\\b0( pp| pts)?\\b"); expect_false(grepl("[+-]0", t))
})

test_that("la vista del editor lleva la marca, los casos, el Top Two Box y el pie de la lámina", {
  q <- c("vecinos$q1", "vecinos$q2"); g <- c("n", "s")
  b <- .gcg_dibujo("p_dumbbell", list(vars = q, corte = "1,2", cruce = "vecinos$zona", grupos = g, estilo = "resumen", forma_diferencia = "barras", marcar_diferencias = TRUE, umbral_diferencia = 10, casos_publico = TRUE))
  expect_setequal(vapply(b$filas, function(f) f$marca, ""), c("grande", "menor"))
  expect_identical(unlist(b$casos), c("N = 120", "N = 100"))
  v <- .gcg_dibujo("p_sintesis_columnas", list(vars = "vecinos$q1", corte = "1,2", cruce = "vecinos$zona", grupos = g))
  expect_match(unlist(v$resumen)[1], "84%"); expect_match(v$color_resumen, "^#")
  p <- .gcg_dibujo("p_sintesis_premisas", list(vars = q, corte = "1,2", cruce = "vecinos$zona", grupos = g))
  expect_identical(p$filas_de, "preguntas")
})

test_that("con rótulos que entran en una línea corta, los tres gráficos empiezan más a la izquierda y en el mismo lugar", {
  x_de <- function(rot) {
    v <- stats::setNames(c("vecinos$q1", "vecinos$q2"), rot); n <- c("n", "s"); b <- .gcg_uno; b$inst_sources$vecinos$survey$label[1:2] <- rot
    f <- tempfile(fileext = ".pptx"); on.exit(unlink(f))
    p <- list(p_sintesis_calor(unname(v), "1,2", cruce = "vecinos$zona"), p_sintesis_premisas(unname(v), "1,2", cruce = "vecinos$zona"),
              p_dumbbell(unname(v), "1,2", cruce = "vecinos$zona", grupos = n, estilo = "resumen"))
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = b$data_sources, instrumento = b$inst_sources, path_ppt = f, mensajes_progreso = FALSE,
                                                       plan = p_plan(slides = lapply(p, p_slide_1_grafico, titulo = "Ejemplo")))))
    x <- lapply(.pptx_slide_paths(f), function(q) xml2::read_xml(.pptx_leer_parte(f, q)))
    c(min(.gcg_piezas(x[[1]], "sintesis:celda")$x), min(.gcg_piezas(x[[2]], "sintesis:pista")$x), min(.gcg_piezas(x[[3]], "puntos:guia")$x))
  }
  expect_equal(x_de(c("Limpieza", "Grupos de mensajería")), rep(.lam_inicio_corto(), 3), tolerance = 0.02)
  largo <- "Limpieza de las calles, los parques y las demás áreas públicas del distrito"   # uno solo que no entra devuelve a todos al común
  expect_equal(x_de(c(largo, "Transporte")), rep(.lam_inicio_x(), 3), tolerance = 0.02)
})

test_that("el dibujo para Word oculta los pocos casos y lleva la leyenda del mapa, como la lámina", {
  skip_if_not_installed("ggplot2")
  capas <- function(p) unlist(lapply(p$layers, function(l) as.character(c(if (is.data.frame(l$data)) l$data$cifra, l$aes_params$label))))
  gg <- function(...) {
    x <- expand.grid(eje = c("Trato", "Espera"), grupo = c("Norte", "Sur", "Rural"), stringsAsFactors = FALSE)
    x$grupo <- factor(x$grupo, levels = c("Norte", "Sur", "Rural")); x$valor <- c(61, 52, 73, 44, 95, 16); x$n <- x$n_casos <- c(200, 200, 150, 150, 12, 12)
    graficar_dumbbell(x, estilo = "resumen", opciones = list(...))
  }
  datos <- function(p) unlist(lapply(p$layers, function(l) if (is.data.frame(l$data) && "grupo" %in% names(l$data)) as.character(l$data$grupo)))
  expect_true("Rural" %in% datos(gg())); expect_false("Rural" %in% datos(gg(pocos_casos = "ocultar", casos_minimos = 50)))
  expect_false(any(c("95", "16") %in% capas(gg(pocos_casos = "ocultar", casos_minimos = 50))))
  mapa <- function(...) {
    e <- list(tipo = "sintesis_calor", publicos = c("Norte", "Sur"), items = c("a", "b"), rotulos = c("Trato", "Espera"), opciones = list(...),
              celdas = data.frame(publico = rep(c("Norte", "Sur"), each = 2), item = c("a", "b", "a", "b"), valor = c(80, 40, 65, 72), texto = c("80%", "40%", "65%", "72%"), n = 100, stringsAsFactors = FALSE))
    capas(.cgr_calor_gg(e))
  }
  expect_false("Top Two Box" %in% mapa())
  tramos <- mapa(leyenda_calor = TRUE, titulo_leyenda = "Top Two Box", color_calor = "tramos", cortes_calor = "50, 70")
  expect_true(all(c("Top Two Box", "Menos de 50%", "70% o más") %in% tramos))
  expect_true("Top Two Box" %in% mapa(leyenda_calor = TRUE, titulo_leyenda = "Top Two Box"))
})
