# Barras aprobadas por Gonzalo el 2026-12-29: lista ordenada en barras, rótulo en dos niveles, una lista para dos públicos,
# diferencias resaltadas (opcional) y primer lugar con otros lugares en dos tonos.

ba_textos <- function(xml) gsub("<[^>]+>", "", regmatches(xml, gregexpr("<a:t[^>]*>[^<]*</a:t>", xml))[[1]])
ba_plan <- function(...) {
  op <- c("Correo institucional", "Redes sociales", "Página web", "Boletín semanal")
  d <- data.frame(m = rep(op, c(50L, 25L, 15L, 10L)), pub = rep(c("Docentes", "Egresados"), 50L), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(type = c("select_one m", "select_one pub"), name = c("m", "pub"), label = c("Medio que más usa", "Público"), list_name = c("m", "pub"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("m", 4), "pub", "pub"), name = c(op, "Docentes", "Egresados"), label = c(op, "Docentes", "Egresados"), stringsAsFactors = FALSE), orders_list = NULL)
  ruta <- withr::local_tempfile(fileext = ".pptx")
  suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, path_ppt = ruta, mensajes_progreso = FALSE, plan = p_plan(...)))
  dir <- withr::local_tempdir(); utils::unzip(ruta, exdir = dir)
  vapply(sort(list.files(file.path(dir, "ppt/slides"), "\\.xml$", full.names = TRUE)), function(f) paste(readLines(f, warn = FALSE), collapse = ""), "", USE.NAMES = FALSE)
}

test_that("la lista ordenada sale en barras y las líneas con círculos se piden", {
  x <- ba_plan(p_slide_1_grafico(p_lollipop("m"), titulo = "Medios"), p_slide_1_grafico(p_lollipop("m", dibujo = "puntos"), titulo = "Medios"))
  expect_false(grepl('prst="ellipse"', x[1])); expect_true(grepl('prst="ellipse"', x[2]))
  expect_true(all(c("50%", "25%", "15%", "10%") %in% ba_textos(x[1])))
})

test_that("un rótulo con explicación larga separa el nombre; uno corto queda en su línea", {
  p <- .rotulo_partes(c("Cercanía (trato humano, respetuoso y accesible)", "Página web"))
  expect_identical(p$nombre, c("Cercanía", "Página web")); expect_identical(p$nota[1], "Trato humano, respetuoso y accesible"); expect_identical(p$nota[2], "")
  expect_identical(.rotulo_partes("Cercanía: trato humano y respetuoso")$nombre, "Cercanía")
  expect_identical(.rotulo_partes("Lunes a viernes de 9:00 a 18:00")$nota, "")
  largos <- c("Cercanía (trato humano, respetuoso y accesible)", "Claridad (mensajes directos y fáciles de entender)", "Agilidad (respuestas en el plazo que se ofreció)")
  expect_false(is.null(.lam_niveles_de(list(), largos)))
  expect_null(.lam_niveles_de(list(), c("Correo", "Redes sociales", "Página web")))
  expect_null(.lam_niveles_de(list(rotulo_niveles = "no"), largos))
})

test_that("dos gráficos con las mismas respuestas van en una lista, salvo que la lámina lo apague", {
  g <- function(q) p_barras_agrupadas("m", filtros = list(pub = q), titulo = q)
  x <- ba_plan(p_slide_2_graficos(g("Docentes"), g("Egresados"), titulo = "Medios"),
               p_slide_2_graficos(g("Docentes"), g("Egresados"), titulo = "Medios", meta = list(lista_unica = FALSE)))
  veces <- function(s) sum(grepl("Correo", ba_textos(s)))
  expect_identical(vapply(x, veces, 1L, USE.NAMES = FALSE), c(1L, 2L))
  expect_true(all(c("Docentes", "Egresados") %in% unlist(lapply(ba_textos(x[1]), trimws))) || all(vapply(c("Docentes", "Egresados"), grepl, TRUE, x = x[1])))
})

test_that("dos gráficos de la misma pregunta sin título se unen con el nombre de sus grupos, tomado del filtro", {
  g <- function(q) p_barras_agrupadas("m", filtros = list(pub = q))
  x <- ba_plan(p_slide_2_graficos(g("Docentes"), g("Egresados"), titulo = "Medios"))
  t <- trimws(ba_textos(x[1])); expect_identical(sum(grepl("Correo", t)), 1L)
  expect_true(all(c("Docentes", "Egresados") %in% t)); expect_true(any(grepl("Base: 50 y 50|Base: 50", t)))
})

test_that("las diferencias de 10 puntos o más se resaltan solo si se pide", {
  s <- preparar_barras_series(c("A", "B"), c("Docentes", "Egresados"), cbind(c(.60, .40), c(.45, .38)), cbind(c("60%", "40%"), c("45%", "38%")),
                              c(Docentes = "#123456", Egresados = "#654321"))
  expect_null(.lam_diferencia_filas(s)); expect_null(.lam_diferencia_nota(s))
  s$resaltar_diferencias <- TRUE
  expect_identical(as.logical(.lam_diferencia_filas(s)), c(TRUE, FALSE))
  expect_identical(.lam_diferencia_nota(s), "En color intenso, diferencia de 10 puntos o más")
  # El mínimo de puntos es el de la regla del estudio.
  withr::with_options(list(prosecnur.sig_informe = list(regla = list(umbral_puntos = 5))), expect_match(.lam_diferencia_nota(s), "de 5 puntos"))
  withr::with_options(list(prosecnur.sig_informe = list(regla = list(umbral_puntos = 15))), expect_match(.lam_diferencia_nota(s), "de 15 puntos"))
  s$cifras <- cbind(c("60%", "40%"), c("55%", "38%")); s$valores[, 2] <- c(.55, .38)
  expect_null(.lam_diferencia_nota(s))
})

test_that("primer lugar y otros lugares: los textos se editan y la segunda columna sale solo si informa", {
  d <- data.frame(r = rep(c("1 2", "2 1", "1 3", "3 1"), c(4L, 3L, 2L, 1L)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "r", type = "rank m", list_name = "m", label = "Medios", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "m", name = c("1", "2", "3"), label = c("Correo", "Redes", "Web"), stringsAsFactors = FALSE), orders_list = NULL)
  textos <- function(datos, ...) {
    f <- withr::local_tempfile(fileext = ".pptx")
    suppressWarnings(reporte_ppt_plan(data = datos, instrumento = inst, path_ppt = f, mensajes_progreso = FALSE,
                                      plan = p_plan(p_slide_1_grafico(p_ranking("r", estilo = "dos_tonos", ...), titulo = "Medios"))))
    paste(officer::pptx_summary(officer::read_pptx(f))$text, collapse = " ")
  }
  x <- textos(d); for (t in c("En primer lugar", "En cualquier lugar", "En otro lugar", "No la ubicó")) expect_match(x, t, fixed = TRUE)
  y <- textos(d, encabezado_primero = "Primera opción", encabezado_total = "Mencionada", rotulo_otro_lugar = "Otra opción", rotulo_sin_ubicar = "Sin mención")
  for (t in c("Primera opción", "Mencionada", "Otra opción", "Sin mención")) expect_match(y, t, fixed = TRUE)
  expect_no_match(y, "En primer lugar|No la ubicó")
  todas <- textos(data.frame(r = rep(c("1 2 3", "2 1 3", "3 2 1"), 5L), stringsAsFactors = FALSE))
  expect_no_match(todas, "En cualquier lugar")
})

test_that("con pocas opciones el ranking se centra y su leyenda va junto a las barras", {
  pocas <- .lam_ranking_geo(LETTERS[1:3]); muchas <- .lam_ranking_geo(LETTERS[1:12])
  expect_gt(pocas$y0, muchas$y0)
  expect_equal(pocas$ley_y - (pocas$y0 + 3 * pocas$fl), muchas$ley_y - (muchas$y0 + 12 * muchas$fl))
  expect_equal(pocas$y0 - pocas$y_cab, muchas$y0 - muchas$y_cab)
})

test_that("el capítulo del pie se acorta por palabras y, si queda menos de la mitad, no sale", {
  t <- "Atención en los establecimientos de salud del distrito"
  ancho <- function(x) .lam_ancho_tinta(x, 11, FALSE) + 0.2
  expect_identical(.lam_capitulo_recortar(t, 20, 11), t)
  expect_match(.lam_capitulo_recortar(t, ancho(t) - 0.1, 11), "salud del\u2026$")
  expect_null(.lam_capitulo_recortar(t, ancho("Atención en los\u2026") + 0.05, 11))
})

test_that("en la lista de dos públicos, una respuesta sin casos dice 0 % y una que se ocultó queda vacía", {
  e <- function(r, c) list(rotulos = r, largos = as.numeric(sub("%", "", c)) / 100, cifras = c, ceros = character(0))
  especs <- list(e(c("Correo", "Redes", "Boletín"), c("50%", "40%", "10%")), e(c("Correo", "Redes"), c("60%", "40%")))
  s <- .espec_lista_publicos(especs, c("Docentes", "Egresados"))
  expect_identical(unname(s$cifras[3, ]), c("10%", "0%"))
  expect_identical(unname(.espec_lista_publicos(especs, c("Docentes", "Egresados"), ocultas = list(NULL, "Boletín"))$cifras[3, ]), c("10%", ""))
})

test_that("con tres grupos la diferencia va del más alto al más bajo y la nota lo dice", {
  V <- cbind(c(.60, .40), c(.52, .38), c(.45, .35)); C <- matrix(sprintf("%.0f%%", 100 * V), 2)
  s <- preparar_barras_series(c("A", "B"), c("Mañana", "Tarde", "Noche"), V, C, c(`Mañana` = "#123456", Tarde = "#654321", Noche = "#2A9D8F"))
  expect_null(.lam_diferencia_filas(s))
  s$resaltar_diferencias <- TRUE
  expect_identical(.lam_diferencia_filas(s), c(TRUE, FALSE))
  expect_match(.lam_diferencia_nota(s), "entre el grupo más alto y el más bajo", fixed = TRUE)
})

test_that("la cifra dentro de una barra es blanca o azul, la que más contrasta", {
  azul <- .std_color("azul")
  expect_identical(vapply(c("#081F5C", "#8E9BBE", "#D3E3F5", "#2A9D8F"), .lam_cifra_dentro_color, "", USE.NAMES = FALSE), c("#FFFFFF", azul, azul, azul))
})

test_that("si los grupos no entran juntos la lámina va en columnas y dice la causa", {
  s <- list(series = letters[1:4], categorias = 1:9, series_en = "grupos")
  expect_match(.lam_barras_series_aviso(s, "paneles"), "4 grupos y 9 respuestas")
  expect_null(.lam_barras_series_aviso(s, "grupos"))
  s$series_en <- "auto"; expect_null(.lam_barras_series_aviso(s, "paneles"))
})

test_that("el Word lleva la explicación bajo el nombre y la cifra dentro de la barra, como la lámina", {
  e <- list(tipo = "categorica", rotulos = c("Cercanía (trato humano, respetuoso y accesible)", "Claridad (mensajes directos y fáciles de entender)", "Web"),
            largos = c(.6, .3, .1), cifras = c("60%", "30%", "10%"))
  expect_identical(.word_barras_nombres(e), c("Cercanía", "Claridad", "Web"))
  expect_identical(.word_barras_debajo(e)[c(1, 3)], c("Trato humano, respetuoso y accesible", ""))
  expect_identical(.word_barras_rotulos(e)[3], "Web")
  e$rotulo_niveles <- "no"; expect_null(.word_barras_debajo(e)); expect_identical(.word_barras_nombres(e), e$rotulos)
  expect_identical(.word_barras_cifra_dentro(c(60, 2), c("60%", "2%"), 2), c(TRUE, FALSE))
  withr::local_options(prosecnur.cifra_barra = "fuera")
  expect_identical(.word_barras_cifra_dentro(c(60, 97), c("60%", "97%"), 2), c(FALSE, TRUE))
})

test_that("en dos tonos el ordenamiento del Word no repite la cifra dentro de la barra ni corta su encabezado", {
  pos <- rbind(matrix(rep(1:3, 5), 5, byrow = TRUE), matrix(rep(c(2, 1, 3), 3), 3, byrow = TRUE), matrix(rep(c(2, 3, 1), 2), 2, byrow = TRUE))
  colnames(pos) <- c("a", "b", "c")
  p <- graficar_ranking(.ranking_resumen(pos, c(a = "Cercanía", b = "Costo", c = "Calidad")), estilo = "dos_tonos")
  expect_identical(p$coordinates$clip, "off")
  textos <- unlist(lapply(ggplot2::ggplot_build(p)$data, function(x) if ("label" %in% names(x)) as.character(x$label)))
  expect_true("En primer\nlugar" %in% textos); expect_identical(sum(textos == "50%"), 1L)
})

test_that("un grupo con menos casos que los de la regla no enciende una diferencia, y el lienzo dice por qué no hay color", {
  V <- cbind(c(.60, .40), c(.59, .41), c(.21, .79)); C <- matrix(sprintf("%.0f%%", 100 * V), 2)
  s <- c(preparar_barras_series(c("A", "B"), c("Mujer", "Hombre", "Otro"), V, C, c(Mujer = "#123456", Hombre = "#654321", Otro = "#2A9D8F")), list(casos = c(300, 280, 19), resaltar_diferencias = TRUE))
  expect_null(.lam_diferencia_filas(s)); expect_match(.lam_diferencia_aviso(s), "ninguna respuesta llega a 10 puntos", fixed = TRUE)
  s$casos[3] <- 90; expect_identical(.lam_diferencia_filas(s), c(TRUE, TRUE)); expect_null(.lam_diferencia_aviso(s))
  s$casos <- c(300, 12, 19); expect_match(.lam_diferencia_aviso(s), "menos de dos grupos llegan a 30 casos", fixed = TRUE)
})

test_that("un gráfico con eje empieza en el inicio común o en su escalón, y se queda donde está si no le alcanza el ancho", {
  comun <- .lam_inicio_x()
  expect_equal(.lam_inicio_eje(2, 11), comun)
  expect_equal(.lam_inicio_eje(comun + 0.3, 12), .lam_inicio_pasos()[2])
  expect_equal(.lam_inicio_eje(2, comun + 3), 2)          # la tabla al costado le deja menos de lo que necesita
  expect_equal(.lam_inicio_eje(comun + 3, 13), comun + 3)  # un rótulo más largo que el último escalón
})

test_that("dos gráficos de barras uno sobre otro empiezan en el inicio común aunque sus rótulos midan distinto", {
  g <- .std_geom; x <- g("margen_izq"); w <- g("ancho") - g("margen_der") - x
  wlab <- function(rot) .lam_perfil_barras_geo(list(rotulos = rot, largos = rep(0.3, length(rot)), cifras = rep("30%", length(rot))), x, 2, w, 2.4, 0, FALSE, NULL,
                                               list(rotulo_pt = 13))$wlab
  e <- function(rot) list(tipo = "categorica", rotulos = rot)
  cortos <- list(e(c("Sí", "No")), e(c("Totalmente de acuerdo", "En desacuerdo"))); largo <- e("Que las citas se puedan reservar desde el celular")
  previo <- .lam_inicio_corto_comun(cortos); on.exit(options(previo))
  expect_equal(x + wlab(cortos[[1]]$rotulos) + 0.12, .lam_inicio_corto()); expect_equal(wlab(cortos[[1]]$rotulos), wlab(cortos[[2]]$rotulos))
  .lam_inicio_corto_comun(list(cortos[[1]], largo))   # uno de rótulo largo: los dos en el inicio común
  expect_equal(x + wlab(cortos[[1]]$rotulos) + 0.12, .lam_inicio_x()); expect_equal(wlab(cortos[[1]]$rotulos), wlab(largo$rotulos))
})

test_that("con enunciados de tres líneas la fila de la lista crece y una línea fina separa las filas", {
  lar <- paste("Que el personal del establecimiento explique el tratamiento con palabras sencillas y confirme que se entendió", 1:3)
  e <- preparar_barras_series(lar, c("A", "B"), matrix(c(.5, .3, .2, .4, .4, .2), 3), matrix("30%", 3, 2), c(A = "#081F5C", B = "#2A9D8F"))
  caja <- c(.std_geom("margen_izq"), 1.7, .std_geom("ancho") - .std_geom("margen_der") - .std_geom("margen_izq"), 5)
  geo <- .lam_bs_paneles_geom(e, caja)
  expect_true(geo$cabe)
  expect_gte(geo$fila, max(geo$n) * geo$pt * 1.2 / 72 + 0.2)
})

test_that("la base de dos líneas deja aire hasta el borde de la lámina y no pisa el gráfico", {
  dos <- .lam_pie_caja(strrep("Base: 412 hogares de zonas urbanas y rurales de los seis distritos. ", 3))
  expect_lte(dos$y + dos$h, .std_valor("ppt", "geometria", "alto") - 0.1)
  expect_gte(dos$y, .std_geom("contenido_y1"))
  expect_equal(.lam_pie_caja("Base: 412 hogares")$y, .std_comp("pie", "base_y"))
})

test_that("con rótulos cortos el gráfico empieza más a la izquierda, en un solo lugar para todos los tipos", {
  corto <- .lam_inicio_corto(); comun <- .lam_inicio_x()
  expect_lt(corto, comun)
  # Gonzalo, 2026-12-29: "Agua" y también rótulos medianos como "Grupos de mensajería".
  expect_identical(.lam_inicio_pasos(c("Agua", "Grupos de mensajería"))[1], corto)
  expect_identical(.lam_inicio_pasos(c("Agua", "Que las citas se puedan reservar desde el celular"))[1], comun)   # uno largo: el común para todos
  expect_identical(.lam_inicio_pasos()[1], comun)
  expect_identical(.lam_inicio_eje(4, 12, rotulos = c("Urbana", "Rural")), corto)
  e <- list(rotulos = c("Agua", "Luz"), largos = c(0.6, 0.4), cifras = c("60%", "40%"))
  expect_equal(.std_geom("margen_izq") + .lam_barras_geo(e)$wlab + .LAM_BARRAS_ANCHO$sep_barra, corto)
  expect_equal(.lam_ranking_geo(c("Costo", "Cercanía"))$x_barra, corto)
  withr::with_options(list(prosecnur.inicio_grafico_in = 5), {   # el inicio que elige el informe manda en todos
    expect_null(.lam_inicio_corto()); expect_equal(.lam_inicio_pasos("Agua")[1], 5)
  })
})

test_that("en una escala repartida en varias láminas, todas empiezan en el mismo inicio", {
  p <- function(t, a = "") list(texto = t, negrita = TRUE, filas = list(list(actor = a, i = 1L)))
  b <- function(...) list(espec = list(), titulo = NULL, premisas = list(...))
  marca <- function(...) vapply(.lam_escala_marcar_corto(list(...)), function(x) x$inicio_corto, NA)
  expect_identical(marca(b(p("Trato"), p("Limpieza"))), TRUE)
  expect_identical(marca(b(p("Trato")), b(p("La claridad con la que el personal explica los pasos que siguen"))), c(FALSE, FALSE))
  expect_identical(marca(b(p("Trato", "Docentes"))), FALSE)   # afirmación y público: dos columnas
})

test_that("la lista de dos públicos lleva la base de sus dos columnas, sobre los casos que calcularon sus porcentajes", {
  base <- function(x) grep("^Base:", trimws(ba_textos(x)), value = TRUE)
  casos <- function(x) as.integer(sub("N = ", "", grep("^N = ", trimws(ba_textos(x)), value = TRUE)))
  g <- function(f, q, ...) f("m", filtros = list(pub = q), titulo = q, ...)
  x <- ba_plan(p_slide_2_graficos(g(p_barras_categoricas, "Docentes"), g(p_barras_categoricas, "Egresados"), titulo = "Medios"),
               p_slide_2_graficos(g(p_barras_categoricas, "Docentes", nota_pie = "Solo titulares"), g(p_barras_categoricas, "Egresados"), titulo = "Medios"),
               p_slide_2_graficos(g(p_barras_agrupadas, "Docentes", overrides = list(excluir_opciones = "Página web")),
                                  g(p_barras_agrupadas, "Egresados", overrides = list(excluir_opciones = "Página web")), titulo = "Medios"))
  expect_match(base(x[1]), "50 docentes y 50 egresados")   # las categóricas salían sin base
  expect_match(base(x[2]), "50 docentes y 50 egresados. Solo titulares", fixed = TRUE)
  n <- casos(x[3]); expect_true(all(n < 50L)); expect_match(base(x[3]), sprintf("%d docentes y %d egresados", n[1], n[2]))
})

test_that("la misma pregunta con una opción distinta en cada formulario va en una lista y la celda sin opción lo dice", {
  op <- list(hogares = c("Radio", "Redes sociales", "Página web", "Televisión", "Afiches"), promotoras = c("Radio", "Redes sociales", "Página web", "Televisión", "Reuniones"))
  ins <- function(o) list(survey = data.frame(type = "select_one m", name = c("m", "otro"), label = c("Medio", "Otro medio"), list_name = "m", stringsAsFactors = FALSE),
                          choices = data.frame(list_name = "m", name = o, label = o, stringsAsFactors = FALSE), orders_list = NULL)
  datos <- lapply(op, function(o) data.frame(m = rep(o, c(20L, 15L, 10L, 8L, 7L)), otro = rep(o, 12L), stringsAsFactors = FALSE))
  hacer <- function(...) {
    ruta <- withr::local_tempfile(fileext = ".pptx")
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = datos, instrumento = lapply(op, ins), path_ppt = ruta, mensajes_progreso = FALSE, plan = p_plan(p_slide_2_graficos(..., titulo = "Medios")))))
    dir <- withr::local_tempdir(); utils::unzip(ruta, "ppt/slides/slide1.xml", exdir = dir)
    trimws(ba_textos(paste(readLines(file.path(dir, "ppt/slides/slide1.xml"), warn = FALSE), collapse = "")))
  }
  t <- hacer(p_barras_agrupadas("hogares$m", titulo = "Hogares"), p_barras_agrupadas("promotoras$m", titulo = "Promotoras"))
  expect_identical(sum(t == "Radio"), 1L); expect_identical(sum(t == "Opción no incluida"), 2L); expect_false(any(grepl("^0", t)))
  t <- hacer(p_barras_agrupadas("hogares$m", titulo = "Hogares"), p_barras_agrupadas("promotoras$otro", titulo = "Promotoras"))
  expect_identical(sum(t == "Radio"), 2L)   # otra pregunta con otra lista: dos gráficos
  expect_false(.lam_lista_misma_pregunta(list(list(var = "a$m"), list(var = "b$m")), list(letters[1:5], letters[3:8])))
})

test_that("con más respuestas que el límite, los dos públicos van en una lista con el valor de todas las que muestra alguno", {
  o <- c(paste("Medio", LETTERS[1:12]), "Otro"); veces <- 26:14
  datos <- list(hogares = data.frame(m = rep(o, veces), stringsAsFactors = FALSE), promotoras = data.frame(m = rep(o, veces[c(12:1, 13)]), stringsAsFactors = FALSE))
  ins <- list(survey = data.frame(type = "select_one m", name = "m", label = "Medio", list_name = "m", stringsAsFactors = FALSE),
              choices = data.frame(list_name = "m", name = o, label = o, stringsAsFactors = FALSE), orders_list = NULL)
  hacer <- function(datos, f = p_barras_agrupadas, ...) {
    ruta <- withr::local_tempfile(fileext = ".pptx")
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = datos, instrumento = list(hogares = ins, promotoras = ins), path_ppt = ruta, mensajes_progreso = FALSE,
      plan = p_plan(p_slide_2_graficos(f("hogares$m", titulo = "Hogares", ...), f("promotoras$m", titulo = "Promotoras", ...), titulo = "Medios")))))
    dir <- withr::local_tempdir(); utils::unzip(ruta, "ppt/slides/slide1.xml", exdir = dir)
    trimws(ba_textos(paste(readLines(file.path(dir, "ppt/slides/slide1.xml"), warn = FALSE), collapse = "")))
  }
  t <- hacer(datos, overrides = list(max_categorias = 12))
  expect_identical(vapply(c(o[1:12], "Otros"), function(x) sum(t == x), 1L, USE.NAMES = FALSE), rep(1L, 13L)); expect_identical(sum(grepl("%$", t)), 26L)
  # Con un límite menor se ven las primeras de cada uno y "Otros" junta solo lo que ninguno mostraba.
  t <- hacer(datos, overrides = list(max_categorias = 4))
  expect_identical(sum(grepl("^Medio [A-L]$", t)), 6L); expect_identical(sum(t == "Otros"), 1L); expect_identical(sum(grepl("%$", t)), 14L)
  t <- hacer(datos, p_barras_categoricas, overrides = list(agrupar_resto_en_otros = TRUE))
  expect_identical(sum(t == "Medio A"), 1L); expect_false(any(grepl("^0", t)))
})

test_that("con tres públicos, las premisas empiezan en uno de los inicios comunes", {
  e <- function(r) list(tipo = "sintesis_premisas", items = r, rotulos = r, publicos = c("Docentes", "Egresados", "Estudiantes"))
  x <- function(r) { g <- .lam_sint_geom(e(r)); g$z$x0 + g$wr + 0.2 }
  expect_equal(x(c("Trato", "Limpieza")), .lam_inicio_corto(), tolerance = 0.01)
  expect_equal(x(c("La atención recibida en el establecimiento", "La limpieza de los ambientes de espera")), .lam_inicio_x(), tolerance = 0.01)
})
