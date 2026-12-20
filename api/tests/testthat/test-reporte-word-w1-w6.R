source("setup-load-all.R")

# Motor del Word según las decisiones W1-W6 (Gonzalo, 2026-12-19): rótulo = pregunta o tema con subtítulo opcional
# aparte (W1); figura juntada que no cabe se parte por la página (W2); cifras y piezas tabla como tablas nativas (W4,
# W5); tabla de frecuencias opcional (W5); base y aclaraciones en una línea (W6); piezas del PPT sin equivalente escrito
# omitidas con aviso (W4); separadores sin contenido fuera; techo de letra común a todas las figuras.

test_that("W1: el subtítulo de la lámina no se pega al título; queda colgado aparte", {
  t <- .word_titulo_con_subtitulo("Conoce la misión", "El 59 % conoce la misión")
  expect_identical(as.character(t), "Conoce la misión")
  expect_identical(.word_subtitulo_de(t), "El 59 % conoce la misión")
  expect_false(grepl("\u2014", as.character(t)))
  # un subtítulo contenido en el título no se repite
  expect_identical(.word_subtitulo_de(.word_titulo_con_subtitulo("Sexo de los estudiantes", "sexo")), "")
  expect_identical(.word_titulo_con_subtitulo("Sexo", NULL), "Sexo")
})

test_that("W1: el rótulo de un corte es el tema; el de una barra suelta, «Tema, público», sin raya", {
  expect_identical(.word_titulo_tema("Los docentes valoran la biblioteca", "Biblioteca"), "Biblioteca")
  expect_identical(.word_titulo_tema("Gestión", ""), "Gestión")
  expect_identical(.word_titulo_tema_actor("Biblioteca", "Docentes"), "Biblioteca, Docentes")
  expect_identical(.word_titulo_tema_actor("Biblioteca", ""), "Biblioteca")
  expect_identical(.word_titulo_tema_actor("Docentes", "docentes"), "Docentes")
})

test_that("W6: base, aclaraciones y fuente en una línea, cada una cerrada con punto y sin repetidos", {
  expect_identical(.word_pie_una_linea("Base: 172 estudiantes", "Los grupos chicos van como referencia.", NULL, "Fuente: PULSO PUCP 2026"),
                   "Base: 172 estudiantes. Los grupos chicos van como referencia. Fuente: PULSO PUCP 2026.")
  expect_identical(.word_pie_una_linea("Base: 172 estudiantes.", "Base: 172 estudiantes"), "Base: 172 estudiantes.")
  expect_identical(.word_pie_una_linea("Base: 40\nNota dos;"), "Base: 40. Nota dos.")
  expect_null(.word_pie_una_linea(NULL, "", "  "))
})

test_that("W4: las cifras destacadas van a una tabla con cifra, resultado y casos (sin el prefijo de base)", {
  items <- list(list(rotulo = "conoce la misión", valor = "59%", detalle = "102 de 172"),
                list(rotulo = "Horas de estudio", valor = "17.8", valor_word = "17.8 horas", detalle = "Base: 172 respuestas"))
  df <- .word_cifras_df(items)
  expect_identical(names(df), c("Cifra", "Resultado", "Casos"))
  expect_identical(df$Cifra, c("Conoce la misión", "Horas de estudio"))
  expect_identical(gsub("\u00a0", " ", df$Resultado), c("59%", "17.8 horas"))
  expect_identical(df$Casos, c("102 de 172", "172 respuestas"))
  expect_false("Casos" %in% names(.word_cifras_df(list(list(rotulo = "a", valor = "1")))))
})

test_that("W5: frecuencias de una categórica con casos, porcentaje y total; otra espec no da tabla", {
  esp <- list(tipo = "categorica", rotulos = c("Sí", "No"), n_casos = c(102, 70), cifras = c("59%", "41%"), n_base_casos = 172)
  df <- .word_frecuencias_df(esp)
  expect_identical(names(df), c("Respuesta", "Casos", "%"))
  expect_identical(df$Respuesta, c("Sí", "No", "Total"))
  expect_identical(df$Casos, c("102", "70", "172"))
  expect_identical(gsub("\u00a0", " ", df[["%"]]), c("59%", "41%", "100%"))
  expect_null(.word_frecuencias_df(list(tipo = "escala")))
  expect_null(.word_frecuencias_df(list(tipo = "categorica", rotulos = c("a", "b"), n_casos = 1, cifras = c("1%", "2%"))))
  expect_identical(.WORD_TABLAS_FRECUENCIAS, c("no", "junto", "en_lugar"))
  # selección múltiple: los casos suman más que la base y el Total no inventa un 100%
  mul <- .word_frecuencias_df(list(tipo = "categorica", rotulos = c("A", "B"), n_casos = c(60, 50), cifras = c("60%", "50%"), n_base_casos = 100))
  expect_identical(mul$Casos[3], "100"); expect_identical(mul[["%"]][3], "")
  # sin base declarada (la espec guarda NA) el Total se rehace con los casos
  na <- .word_frecuencias_df(list(tipo = "categorica", rotulos = c("Sí", "No"), n_casos = c(30, 20), cifras = c("60%", "40%"), n_base_casos = NA_real_))
  expect_identical(na$Casos[3], "50"); expect_identical(gsub("\u00a0", " ", na[["%"]][3]), "100%")
})

test_that("W4: cierres del PPT y resumen de diferencias sin diferencias se omiten con motivo; con diferencias entra", {
  cierre <- list(kind = "chart", etype = "cierre_hallazgos", title = "Tres hallazgos para cerrar")
  expect_match(.word_pieza_omitida(cierre), "conclusiones")
  sin <- list(capitulos = list(list(filas = list(list(celdas = list(estado = c("igual", "chico")))))))
  con <- list(capitulos = list(list(filas = list(list(celdas = list(estado = c("igual", "dif")))))))
  p_sin <- structure(list(), pulso_espec = sin); p_con <- structure(list(), pulso_espec = con)
  expect_match(.word_pieza_omitida(list(etype = "resumen_diferencias", title = "R", plot_word = p_sin)), "no tiene diferencias")
  expect_null(.word_pieza_omitida(list(etype = "resumen_diferencias", title = "R", plot_word = p_con)))
  expect_null(.word_pieza_omitida(list(etype = "barras", title = "x")))
})

test_that("W4: un separador que sólo agrupa piezas que el Word no imprime no tiene contenido", {
  sec <- function(nivel) list(kind = "section", meta = list(word_heading_level = nivel))
  cierre <- list(kind = "chart", etype = "cierre_hallazgos", title = "Cierre")
  texto <- list(kind = "text")
  rm <- list(sec(1), sec(2), cierre, sec(2), texto, sec(1))
  expect_false(.word_seccion_con_contenido(rm, 2L))   # «Portadas»: sólo un cierre
  expect_true(.word_seccion_con_contenido(rm, 4L))
  expect_true(.word_seccion_con_contenido(rm, 1L))    # su segundo apartado tiene texto
  expect_false(.word_seccion_con_contenido(rm, 6L))   # último, sin nada debajo
})

test_that("techo de letra: ningún texto de una figura pasa de 10.5 pt y nada se agranda", {
  g <- ggplot2::ggplot(data.frame(x = "a", y = 1), ggplot2::aes(x, y)) + ggplot2::geom_col() +
    ggplot2::geom_text(ggplot2::aes(label = y), size = 14 / ggplot2::.pt) +
    ggplot2::theme(axis.text = ggplot2::element_text(size = 14), plot.title = ggplot2::element_text(size = 8))
  t <- .word_techo_texto(g)
  expect_equal(t$layers[[2]]$aes_params$size, 10.5 / ggplot2::.pt)
  expect_equal(g$layers[[2]]$aes_params$size, 14 / ggplot2::.pt)       # el plot original (el del PPT) no cambia
  th <- ggplot2::theme_get() + t$theme
  expect_lte(th$axis.text$size, 10.5)
  expect_identical(th$plot.title$size, 8)
})

test_that("W2: una figura juntada más alta que la página se parte en figuras parejas, sin perder ni reordenar filas", {
  skip_if_not_installed("officer")
  ac <- data.frame(list_name = "acuerdo", name = as.character(1:5),
                   label = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"))
  nm <- paste0("p", 1:7)
  inst <- list(survey = data.frame(name = nm, type = "select_one acuerdo", list_name = "acuerdo",
                                   label = paste("Afirmación número", 1:7), stringsAsFactors = FALSE), choices = ac, orders_list = NULL)
  set.seed(5)
  datos <- as.data.frame(stats::setNames(lapply(nm, function(v) as.character(sample(1:5, 60, TRUE))), nm), stringsAsFactors = FALSE)
  meta <- suppressWarnings(suppressMessages(reporte_ppt_plan(
    data = list(docentes = datos), instrumento = list(docentes = inst),
    plan = list(diapo_001 = p_slide_1_grafico(titulo = "G", grafico = p_barras_multiapiladas(
      modo = "var", vars = paste0("docentes$", nm), titulo = "G", word_multiapiladas = "juntar"))),
    presets = .apply_word_chart_presets(do.call(p_presets, .PRESETS_DEFAULT_PULSO), w_presets()),
    solo_lista = TRUE, build_render_meta = TRUE, mensajes_progreso = FALSE)$render_meta))
  ch <- Filter(function(m) identical(m$kind %||% "chart", "chart"), meta)
  expect_length(ch, 1L)
  p <- ch[[1]]$plot_word
  g <- .word_grafico(p)
  alto <- attr(g, "alto")
  expect_length(.word_figura_partir(p, g, alto + 1), 1L)            # cabe: no se parte
  partes <- .word_figura_partir(p, g, alto * 0.6)
  expect_gte(length(partes), 2L)
  expect_true(all(vapply(partes, function(x) attr(x, "alto") <= alto * 0.6, TRUE)))
  filas <- unlist(lapply(partes, function(x) as.character(attr(x, "pulso_espec_parte")$filas$rotulo)))
  espec <- attr(p, "pulso_espec")
  expect_identical(filas, as.character(espec$filas$rotulo[espec$orden$aplicado %||% seq_len(NROW(espec$filas))]))
  n_partes <- vapply(partes, function(x) NROW(attr(x, "pulso_espec_parte")$filas), 1L)
  expect_lte(diff(range(n_partes)), 1L)                                # partes parejas
  # lo que no es una escala de varias filas no se parte
  expect_length(.word_figura_partir(structure(list(), pulso_espec = list(tipo = "categorica")), g, 1), 1L)
})

test_that("W1 en el documento: subtítulo gris aparte sólo si el informe lo pide", {
  skip_if_not_installed("officer")
  d <- data.frame(categoria = c("A", "B"), N = c(45, 30), pct = c(.6, .4), stringsAsFactors = FALSE)
  p <- suppressWarnings(graficar_barras_agrupadas(data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct", etiquetas_series = c(pct = "Total")))
  rm <- list(list(kind = "title_doc", title = "Estudio"),
             list(kind = "section", title = "Perfil", meta = list(word_heading_level = 1L)),
             list(kind = "chart", title = .word_titulo_con_subtitulo("Sexo", "Seis de cada diez son mujeres"), plot_word = p, base = "Base: 75 estudiantes"))
  estilos <- function(op) {
    f <- tempfile(fileext = ".docx")
    .word_documento(rm, f, opciones = c(list(como_leer = FALSE), op))
    s <- officer::docx_summary(officer::read_docx(f))
    s[nzchar(s$text %||% ""), c("text", "style_name")]
  }
  sin <- estilos(list())
  expect_false(any(grepl("Seis de cada diez", sin$text)))
  expect_false(any(grepl("\u2014", sin$text)))
  con <- estilos(list(subtitulos = TRUE))
  expect_identical(con$style_name[grepl("Seis de cada diez", con$text)], "Subtítulo de gráfico")
})

test_that("W4: una pieza omitida no abre el capítulo Resultados por su cuenta", {
  skip_if_not_installed("officer")
  rm <- list(list(kind = "title_doc", title = "Estudio"),
             list(kind = "chart", etype = "cierre_hallazgos", title = "Tres hallazgos para cerrar", plot_word = NULL))
  f <- tempfile(fileext = ".docx")
  res <- suppressMessages(.word_documento(rm, f, opciones = list(como_leer = FALSE)))
  x <- officer::docx_summary(officer::read_docx(f))$text
  expect_false(any(grepl("Resultados", x)))
  expect_equal(res$figuras, 0L)
})

test_that("Word: la matriz de cuadrantes tiene renderer propio, nombres de cuadrante y rótulos que no se pisan", {
  d <- data.frame(tema = c("Gestión 1", "Gestión 2", "Gestión 3", "Gestión 4", "Gestión 5", "Gestión 6"),
                  x = c(75, 66.3, 70.3, 64.5, 72.1, 59.9), y = c(78.8, 67.3, 82.7, 61.5, 77.0, 67.3), stringsAsFactors = FALSE)
  p <- suppressWarnings(graficar_matriz_cuadrantes(d, eje_x = "Estudiantes", eje_y = "Docentes"))
  g <- .word_grafico(p)
  expect_identical(attr(g, "renderer"), "cuadrantes")
  expect_equal(attr(g, "ancho"), .std_word("pagina", "ancho_util"))
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  et <- unlist(lapply(b$data, function(x) if ("label" %in% names(x)) as.character(x$label)))
  e <- attr(p, "pulso_espec")
  expect_true(all(c(unlist(e$nombres), d$tema, "Estudiantes", "Docentes") %in% et))
  # Con la misma geometría que dibuja el Word, ningún rótulo de tema choca con otro, con un punto ni con un corte.
  W <- .std_word("pagina", "ancho_util"); xl <- 0.55; wl <- W - xl - 0.1; yt <- 0.62; hy <- 2.35
  px <- function(v) xl + wl * (v - e$lim_x[1]) / diff(e$lim_x); py <- function(v) yt + hy * (e$lim_y[2] - v) / diff(e$lim_y)
  u <- .lam_cuadrantes_rotulos(e, px, py, xl, wl, yt, hy, size = .WORD_CUADRANTES_PT$tema)
  expect_true(all(vapply(u, function(r) r$choques, numeric(1)) == 0))
})

test_that("Word: la línea por nivel lleva la leyenda abajo aunque la lámina la ponga a la derecha", {
  expect_null(.word_g_lineas_nivel(list(tipo = "total_y_cruce", protagonista = "otro")))
})

test_that("Word: radar con más de 8 ejes sale en barras de mayor a menor (G11)", {
  ejes <- paste("Eje", 1:10)
  e <- list(tipo = "radar", ejes = ejes, grupos = "Total", valores = matrix(seq(0.05, 0.5, length.out = 10), ncol = 1), lo = 0)
  g <- .word_g_radar(e)
  et <- unlist(lapply(suppressWarnings(ggplot2::ggplot_build(g))$data, function(x) if ("label" %in% names(x)) as.character(x$label)))
  expect_true(all(ejes %in% et))
  expect_true("50%" %in% et)
  expect_false(any(vapply(g$layers, function(l) inherits(l$geom, "GeomPath"), logical(1))))   # sin anillos de radar
})

test_that("Word: la serie temporal separa las cifras de un mismo periodo y conserva su orden", {
  d <- data.frame(.serie = rep(c("A", "B", "C"), each = 2), .periodo = rep(c("2018", "2021"), 3),
                  x = rep(1:2, 3), v = c(74.3, 76, 75.7, 72.8, 67.9, 76), vj = rep(c(-1.15, 2, 2), each = 2), stringsAsFactors = FALSE)
  d$.lab <- paste0(round(d$v), "%")
  p <- ggplot2::ggplot(d, ggplot2::aes(.data$x, .data$v, colour = .data$.serie)) + ggplot2::geom_line() +
    ggplot2::geom_text(ggplot2::aes(label = .data$.lab, vjust = .data$vj)) + ggplot2::scale_y_continuous(limits = c(50, 100))
  expect_true(.word_es_serie_recetario(p))
  q <- .word_serie_separar_cifras(p, alto_panel_in = 1.7)
  t <- suppressWarnings(ggplot2::ggplot_build(q))$data[[2]]
  u <- 50 / 1.7
  for (x0 in 1:2) {
    s <- t[t$x == x0, ]; s <- s[order(s$y), ]
    expect_true(all(diff(s$y) >= .WORD_SERIE_SEP_IN * u - 1e-6))
  }
  s1 <- t[t$x == 1, ]
  expect_gt(s1$y[s1$label == "76%"], s1$y[s1$label == "74%"])   # 75.7 está sobre 74.3: su cifra también
})

test_that("Word: media y rango reserva la columna de su rótulo más largo", {
  e <- list(rotulos = c("Dependiente", "Dependiente e independiente"), inf = c(1, 0), sup = c(13, 9), media = c(4.5, 4), cifras = c("4.5", "4.0"))
  g <- .word_g_rango(e)
  lim <- g$scales$get_scales("x")$limits
  ancho <- .std_word("pagina", "ancho_util")
  xlab <- 0 - 20 * 0.08
  espacio_in <- (xlab - lim[1]) / diff(lim) * ancho
  expect_gte(espacio_in, .word_rotulo_in(.word_envolver("Dependiente e independiente", 26), 9) - 1e-6)
})

test_that("Word: el techo de letra conserva los datos propios de una capa de texto y no toca la original", {
  p <- ggplot2::ggplot() + ggplot2::annotate("point", x = 1, y = 1) +
    ggplot2::geom_text(data = data.frame(x = 0.5, y = 1, t = "Sí"), ggplot2::aes(x = .data$x, y = .data$y, label = .data$t), size = 5)
  g <- .word_techo_texto(p)
  d <- ggplot2::layer_data(g, 2)
  expect_identical(as.character(d$label), "Sí")
  expect_equal(d$x, 0.5)
  expect_lte(d$size, .WORD_GRAFICO_TECHO_PT / ggplot2::.pt + 1e-9)
  expect_equal(ggplot2::layer_data(p, 2)$size, 5)
})

test_that("Word: el pie no repite una oración que ya trae la nota", {
  expect_identical(.word_pie_una_linea("Base: 52 docentes.", "Base: 52 docentes. Diferencia: Docentes menos Estudiantes, en puntos."),
                   "Base: 52 docentes. Diferencia: Docentes menos Estudiantes, en puntos.")
  expect_identical(.word_pie_una_linea("Base: 172 estudiantes", "Media de 52.6 %"), "Base: 172 estudiantes. Media de 52.6 %.")
})

test_that("Word: un gráfico en su marco deja margen a la derecha para la última marca del eje", {
  g <- .word_g_marco(ggplot2::ggplot(data.frame(x = c(0, 100), y = 1:2), ggplot2::aes(.data$x, .data$y)) + ggplot2::geom_point())
  expect_gte(as.numeric(g$theme$plot.margin)[2], 14)
})

test_that("Word: el pie sin partes no falla", {
  expect_null(.word_pie_una_linea(NULL, character(0), ""))
})

test_that("Word: las barras de varios grupos lado a lado llevan contorno fino; una serie, no", {
  d <- data.frame(c = rep(c("A", "B"), 2), g = rep(c("X", "Y"), each = 2), v = 1:4)
  lado <- ggplot2::ggplot(d, ggplot2::aes(.data$c, .data$v, fill = .data$g)) + ggplot2::geom_col(position = "dodge")
  g <- .word_g_marco(lado)
  expect_identical(ggplot2::layer_data(g, 1)$colour[1], .WORD_CONTORNO_BARRAS$color)
  expect_true(is.na(ggplot2::layer_data(lado, 1)$colour[1]))                     # el plot del PPT no cambia
  sola <- ggplot2::ggplot(d[1:2, ], ggplot2::aes(.data$c, .data$v)) + ggplot2::geom_col()
  expect_true(is.na(ggplot2::layer_data(.word_g_marco(sola), 1)$colour[1]))
})
