source("setup-load-all.R")

# La maqueta conceptual de Láminas (graficos_maqueta_cifras.R) dibuja en el navegador lo que afirma cada gráfico. Sus
# cifras salen de la especificación del motor, así que aquí se comprueba que digan lo mismo que la base (contadas a mano),
# que el fallo de un gráfico no tumbe a los demás y que la respuesta viaje con arreglos aunque lleve un solo elemento.

.maq_fuentes <- function() {
  inst <- list(survey = data.frame(name = c("sexo", "s1", "s2"), type = c("select_one sx", "select_one ac", "select_one ac"),
                                   list_name = c("sx", "ac", "ac"), label = c("Sexo", "Biblioteca", "Tutoría"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = rep(c("sx", "ac"), c(2, 4)), name = c("1", "2", "1", "2", "3", "4"),
                                    label = c("Mujer", "Hombre", "Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo"), stringsAsFactors = FALSE),
               orders_list = NULL, listas_ordinales_declaradas = "ac")
  data <- data.frame(sexo = rep(c("1", "2"), c(60, 40)), s1 = rep(c("1", "2", "3", "4"), c(10, 20, 40, 30)),
                     s2 = rep(c("1", "2", "3", "4"), c(5, 15, 50, 30)), stringsAsFactors = FALSE)
  list(data_sources = list(base = data), inst_sources = list(base = inst))
}

.maq_ctx <- function(payload, tipo = "p_slide_2_graficos", presets = NULL) {
  f <- .maq_fuentes()
  list(slide = list(id = "s1", tipo = tipo, payload = payload), icon_registry = NULL, data_sources = f$data_sources, inst_sources = f$inst_sources,
       presets_json = presets, paletas = list(), template_pptx = NULL, template_id = NULL, opciones_motor = list(), auto_otros_slides = FALSE, folio = 1L)
}
.maq_sexo <- list(graficador = "p_pie", args = list(var = "sexo"))
.maq_json <- function(x) jsonlite::fromJSON(jsonlite::toJSON(x, auto_unbox = TRUE, na = "null", null = "null"), simplifyVector = FALSE)

test_that("cada gráfico de la lámina vuelve en su ranura con las cifras de la base", {
  skip_if_not_installed("ggplot2")
  r <- suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(
    titulo = "Sexo", izquierda = .maq_sexo, derecha = list(graficador = "p_barras_agrupadas", args = list(var = "s1"))))))
  expect_true(r$ok)
  expect_identical(names(r$graficos), c("izquierda", "derecha"))
  t <- r$graficos$izquierda
  expect_identical(t$forma, "torta"); expect_false(t$hueco)
  # Las bases crudas de la prueba no llevan etiquetas: el rótulo es el código.
  expect_identical(vapply(t$partes, `[[`, "", "cifra")[order(vapply(t$partes, `[[`, "", "rotulo"))], c("60%", "40%"))
  b <- r$graficos$derecha
  expect_identical(b$forma, "barras")
  v <- stats::setNames(vapply(b$filas, `[[`, 0, "v"), vapply(b$filas, `[[`, "", "rotulo"))
  expect_equal(v[["3"]], 0.4); expect_equal(v[["1"]], 0.1)
  expect_identical(vapply(b$filas, `[[`, "", "cifra")[names(v) == "4"], "30%")
})

test_that("una escala trae sus categorías con color, un ancho y una cifra por respuesta", {
  skip_if_not_installed("ggplot2")
  r <- suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(
    grafico = list(graficador = "p_barras_multiapiladas", args = list(modo = "var", vars = list("s1", "s2")))), "p_slide_1_grafico")))
  g <- r$graficos$grafico
  expect_identical(g$forma, "escala")
  expect_length(g$filas, 2L)
  expect_true(all(grepl("^#[0-9A-Fa-f]{6}", vapply(g$categorias, `[[`, "", "color"))))
  for (f in g$filas) {
    expect_length(f$u, length(g$categorias)); expect_length(f$cifras, length(g$categorias))
    expect_equal(sum(unlist(f$u)), 1, tolerance = 0.02)
  }
})

test_that("el fallo de un gráfico va en su entrada, sin su mensaje, y no tumba a los demás", {
  skip_if_not_installed("ggplot2")
  original <- .maqueta_grafico
  testthat::local_mocked_bindings(.maqueta_grafico = function(ctx, g, presets) {
    if (identical(g$graficador, "p_donut")) stop("/Users/alguien/ruta/secreta no existe")
    original(ctx, g, presets)
  })
  r <- suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(izquierda = list(graficador = "p_donut", args = list(var = "sexo")), derecha = .maq_sexo))))
  expect_identical(r$graficos$izquierda$forma, "error")
  expect_match(r$graficos$izquierda$ref, "^[0-9A-F]{8}$")
  expect_false(grepl("secreta", paste(unlist(r), collapse = " ")))
  expect_identical(r$graficos$derecha$forma, "torta")
})

test_that("sin gráficos la respuesta es un objeto vacío; un tipo sin dibujo conceptual lo dice", {
  r <- .maqueta_cifras_lamina(.maq_ctx(list(titulo = "Nada"), "p_slide_1_grafico"))
  expect_identical(as.character(jsonlite::toJSON(r, auto_unbox = TRUE)), '{"ok":true,"graficos":{}}')
  expect_identical(.maqueta_dibujo(list(tipo = "citas")), list(forma = "sin_dibujo", tipo = "citas"))
  expect_identical(.maqueta_dibujo(NULL)$forma, "sin_dibujo")
})

test_that("con una sola fila todo sigue siendo arreglo en el JSON", {
  uno <- .maq_json(.mq_barras("Sí", 0.5, "50%"))
  expect_identical(uno$filas[[1]]$cifra, "50%"); expect_null(uno$filas[[1]]$color)
  s <- .maq_json(.mq_serie(list(periodos = "2026", series = "Tutoría", colores = "#081F5C", valores = matrix(63, 1, 1), cifras = matrix("63%", 1, 1), eje = c(0, 100))))
  expect_identical(s$periodos, list("2026")); expect_identical(s$series[[1]]$v, list(63L))
  tb <- .maq_json(.mq_tabla(list(encabezado = "Indicador", grupos = "Estudiantes", ejes = "Finanzas", cifras = matrix("77%", 1, 1))))
  expect_identical(tb$filas[[1]]$cifras, list("77%")); expect_identical(tb$columnas, list("Estudiantes"))
})

test_that("el histograma por grupos da los casos de cada tramo, no la suma de sus porcentajes", {
  e <- list(tipo = "histograma_grupos", rotulos = c("0-1", "2-3"), grupos = c("Hombre", "Mujer"), colores = c("#9DC3E6", "#081F5C"),
            valores = matrix(c(.1, .2, .1, .2), 2), casos = matrix(c(14, 700, 14, 850), 2))
  expect_identical(vapply(.maqueta_dibujo(e)$filas, `[[`, "", "cifra"), c("28", "1,550"))
  e$casos <- NULL
  expect_identical(vapply(.maqueta_dibujo(e)$filas, `[[`, "", "cifra"), c("20%", "40%"))
})

test_that("los trazos del mapa caben en su caja y lo de afuera no viaja", {
  df <- data.frame(x = c(0, 10, 10, 0, 50, 60, 60), y = c(0, 0, 10, 10, 50, 50, 60), group = rep(c("a", "b"), c(4, 3)), fill = rep(c("#111111", "#222222"), c(4, 3)))
  m <- .mq_mapa_areas(df, c(xmin = 0, xmax = 20, ymin = 0, ymax = 10))
  expect_length(m$areas, 1L); expect_identical(m$areas[[1]]$color, "#111111")
  expect_identical(m$caja[[1]], 1000); expect_match(m$areas[[1]]$d, "^M0 .*Z$")
  expect_null(.mq_mapa_areas(df[0, ], c(xmin = 0, xmax = 1, ymin = 0, ymax = 1)))
})

test_that("las fuentes se leen una vez por pedido y no quedan guardadas", {
  n <- 0L
  testthat::local_mocked_bindings(.graficos_migrar_indicadores_pendientes = function(sid) { n <<- n + 1L; stop("leída") })
  expect_error(.graficos_processing_sources("s"), "leída")
  previo <- options(prosecnur.fuentes_del_pedido = list(sid = "s", fuentes = list(data_sources = "ya")))
  on.exit(options(previo), add = TRUE)
  expect_identical(.graficos_fuentes_del_pedido("s")$data_sources, "ya")
  expect_null(.graficos_fuentes_del_pedido("otra"))
  options(previo)
  expect_null(.graficos_fuentes_del_pedido("s"))
})

test_that("HTTP: POST /api/graficos/maqueta-cifras pide una lámina y está montado", {
  skip_if_not_installed("plumber")
  expect_match(paste(readLines(testthat::test_path("../../R/plumber_app.R"), warn = FALSE), collapse = "\n"), "mount_graficos_maqueta(pr)", fixed = TRUE)
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_graficos_maqueta(plumber::pr_set_serializer(plumber::pr(), .api_serializer()))
  crudo <- charToRaw("{}")
  req <- as.environment(list(REQUEST_METHOD = "POST", PATH_INFO = "/api/graficos/maqueta-cifras", QUERY_STRING = "", HTTP_X_PULSO_SESSION = sid,
                             HEADERS = c(`x-pulso-session` = sid), bodyRaw = crudo, postBody = "{}", CONTENT_TYPE = "application/json",
                             rook.input = list(read = function(...) crudo, rewind = function() invisible(0), read_lines = function(...) character())))
  r <- pr$call(req)
  expect_identical(as.integer(r$status), 400L)
  expect_match(as.character(r$body), "E_NO_SLIDE")
})

test_that("el dependiente se calcula sobre quienes dieron la respuesta que lo habilita, como al exportar", {
  skip_if_not_installed("ggplot2")
  sub <- list(graficador = "p_barras_agrupadas", args = list(var = "s1"))
  lam <- function(dep) list(izquierda = .maq_sexo, derecha = sub, meta = if (dep) list(dependencia = list(de = "izquierda", habilita = list("Hombre"))))
  cifras <- function(dep) {
    r <- suppressMessages(.maqueta_cifras_lamina(.maq_ctx(lam(dep))))$graficos
    expect_identical(names(r), c("izquierda", "derecha")); expect_identical(r$izquierda$forma, "torta"); expect_identical(r$derecha$forma, "barras")
    f <- r$derecha$filas; f <- f[vapply(f, `[[`, 0, "v") > 0]
    stats::setNames(vapply(f, `[[`, "", "cifra"), vapply(f, `[[`, "", "rotulo"))
  }
  # Los 40 hombres (código 2) son las filas 61 a 100: 10 respondieron 3 y 30 respondieron 4.
  expect_identical(sort(unname(cifras(TRUE))), c("25%", "75%"))
  expect_identical(sort(unname(cifras(FALSE))), c("10%", "20%", "30%", "40%"))
})

test_that("leer sólo la especificación da el mismo dibujo que armar el gráfico entero", {
  skip_if_not_installed("ggplot2")
  casos <- list(list(graficador = "p_barras_multiapiladas", args = list(modo = "var", vars = list("s1", "s2"))),
                list(graficador = "p_barras_apiladas", args = list(var = "s1", cruces = "sexo")),
                list(graficador = "p_donut", args = list(var = "s1")))
  # El pie de la lámina sólo viaja al leer la especificación: con el gráfico entero lo escribe el compositor.
  leer <- function() lapply(casos, function(g) within(suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(grafico = g), "p_slide_1_grafico")))$graficos$grafico, rm(base)))
  rapido <- leer()
  testthat::local_mocked_bindings(.solo_espec = function() FALSE)
  expect_identical(rapido, leer())
  expect_false(isTRUE(getOption("prosecnur.solo_espec")))
})

test_that("una dona de cuatro respuestas llega con los colores de la lámina y su centro es la primera porción", {
  skip_if_not_installed("ggplot2")
  g <- suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(grafico = list(graficador = "p_donut", args = list(var = "s1"))), "p_slide_1_grafico")))$graficos$grafico
  col <- vapply(g$partes, `[[`, "", "color")
  expect_true(all(grepl("^#[0-9A-Fa-f]{6}", col))); expect_length(unique(col), 4L)
  expect_identical(g$centro$cifra, g$partes[[1]]$cifra)
})

test_that("la tabla del radar viaja según la lámina", {
  e <- list(tipo = "radar", ejes = c("A", "B", "C"), lo = 0, hi = 100, grupos = "G", colores = c(G = "#081F5C"), valores = matrix(c(.1, .2, .3), 3), cifras = matrix(c("10%", "20%", "30%"), 3))
  expect_true(.maqueta_dibujo(e)$tabla)
  expect_false(.maqueta_dibujo(c(e, con_tabla = FALSE))$tabla)
})

test_that("la vista previa arma la dependencia como al exportar", {
  s <- list(id = "s1", tipo = "p_slide_2_graficos", payload = list(titulo = "T", izquierda = .maq_sexo, derecha = list(graficador = "p_barras_agrupadas", args = list(var = "s1")),
                                                                  meta = list(dependencia = list(de = "izquierda", habilita = list("Hombre")))))
  tipos <- function(x) vapply(Filter(function(e) inherits(e, "ppt_element"), x$slots), function(e) e$.element_type %||% "", "")
  expect_true("filtro_subpregunta" %in% tipos(.mini_rebuild_slide(s)))
  s$payload$meta <- NULL
  expect_false("filtro_subpregunta" %in% tipos(.mini_rebuild_slide(s)))
})

test_that("con un solo gráfico la maqueta lleva el pie de la lámina, y con filtro el de quienes pasan", {
  skip_if_not_installed("ggplot2")
  uno <- function(args) suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(titulo = "T", grafico = list(graficador = "p_barras_agrupadas", args = args)), "p_slide_1_grafico")))$graficos$grafico
  g <- uno(list(var = "s1"))
  expect_match(g$base, "100", fixed = TRUE); expect_identical(g$laminas, 1L)
  expect_match(uno(list(var = "s1", filtros = list(sexo = list("1"))))$base, "60", fixed = TRUE)
})

test_that("Sí y No que reparten el total van en una sola barra partida, con su pregunta", {
  e <- list(tipo = "categorica", rotulos = c("Sí", "No"), largos = c(0.76, 0.24), valores = c(0.76, 0.24), cifras = c("76%", "24%"), colores = c("Sí" = "#081F5C", "No" = "#9DC3E6"), n = c(76, 24), seleccion = "unica")
  expect_true(.lam_es_dicotomia(e))
  d <- .maqueta_dibujo(e)
  expect_identical(d$forma, "escala"); expect_length(d$filas, 1L); expect_true(d$con_pregunta)
  expect_identical(unlist(d$filas[[1]]$cifras), c("76%", "24%"))
})

test_that("dos gráficos: la composición dice en cuántas láminas sale, las mismas que arma el compositor", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  ctx <- .maq_ctx(list(titulo = "Sexo y biblioteca", izquierda = .maq_sexo, derecha = list(graficador = "p_barras_agrupadas", args = list(var = "s1"))))
  r <- suppressMessages(.maqueta_composicion(ctx))
  f <- tempfile(fileext = ".pptx"); on.exit(unlink(f), add = TRUE)
  suppressWarnings(suppressMessages(.mini_render_pptx(ctx, f)))
  expect_true(r$ok); expect_identical(r$laminas, length(.pptx_slide_paths(f)))
})

.maq_multi <- function(args, presets = NULL) suppressMessages(.maqueta_cifras_lamina(.maq_ctx(
  list(titulo = "A", grafico = list(graficador = "p_barras_multiapiladas", args = args)), "p_slide_1_grafico", presets)))$graficos$grafico$filas

test_that("cada barra dice de qué pregunta o tema es, por identificador y no por rótulo", {
  skip_if_not_installed("ggplot2")
  expect_identical(vapply(.maq_multi(list(modo = "var", vars = c("s2", "s1"))), `[[`, "", "id"), c("s2", "s1"))
  f <- .maq_multi(list(modo = "var_cruce", vars = c("s1", "s2"), cruces = "sexo"))
  expect_identical(vapply(f, `[[`, "", "grupo_id"), c("s1", "s1", "s2", "s2"))
})

test_that("el Top Two Box que enciende el estilo del informe suma las respuestas elegidas en el gráfico", {
  skip_if_not_installed("ggplot2")
  estilo <- list(multi_apiladas = list(mostrar_barra_extra = TRUE, barra_extra_preset = "top2box"))
  f <- .maq_multi(list(modo = "var", vars = c("s1", "s2"), top2box_labels = "Muy de acuerdo"), estilo)
  expect_identical(vapply(f, `[[`, "", "caja"), c("30%", "30%"))
})

test_that("las síntesis llegan con la forma de su lámina: calor, puntos, paneles y pendiente", {
  e <- list(tipo = "sintesis_calor", items = c("a", "b"), rotulos = c("Trato", "Tiempo"), publicos = c("Estudiantes", "Docentes"), indicador = "Top Two Box",
            celdas = data.frame(publico = c("Docentes", "Estudiantes", "Estudiantes"), item = c("a", "a", "b"), valor = c(90, 20, 55), texto = c("90%", "20%", "55%")))
  calor <- .maqueta_dibujo(e)
  expect_identical(calor$forma, "calor")
  expect_identical(unlist(calor$filas[[1]]$cifras), c("20%", "90%"))
  expect_identical(unlist(calor$filas[[1]]$colores), .lam_calor_color(c(20, 90), 20, 90))   # la escala de los datos
  expect_identical(calor$filas[[2]]$cifras[[2]], "")
  de <- function(t) { e$tipo <- paste0("sintesis_", t); .maqueta_dibujo(e) }
  puntos <- de("puntos"); expect_identical(puntos$forma, "brecha"); expect_equal(unlist(puntos$filas[[1]]$v), c(20, 90)); expect_equal(unlist(puntos$eje), c(0, 100))
  paneles <- de("premisas"); expect_identical(paneles$forma, "paneles"); expect_equal(unlist(paneles$filas[[1]]$v), c(0.2, 0.9))
  pend <- de("pendiente"); expect_identical(pend$forma, "pendiente"); expect_identical(unlist(pend$mediciones), c("Estudiantes", "Docentes"))
  e$publicos <- "Estudiantes"; expect_identical(de("premisas")$forma, "barras")
})

test_that("el panorama lleva un punto por pregunta y su mediana, y los puntos comparativos no salen como barras", {
  d <- data.frame(publico = rep(c("Estudiantes", "Docentes"), c(3, 2)), valor = c(50, 70, 80, 40, 90))
  p <- .maqueta_dibujo(.espec_panorama(d))
  expect_identical(p$forma, "puntos")
  expect_equal(unlist(p$filas[[1]]$v), c(50, 70, 80)); expect_identical(p$filas[[1]]$cifra, "70%"); expect_identical(p$filas[[1]]$detalle, "1 de 3")
  b <- .maqueta_dibujo(list(tipo = "categorica", forma = "lollipop", rotulos = c("A", "B"), valores = c(0.5, 0.7), cifras = c("50%", "70%")))
  expect_identical(b$forma, "barras"); expect_true(b$punto)
})

test_that("las líneas por nivel llevan la franja del total y las cifras de cada nivel", {
  e <- list(tipo = "total_y_cruce", protagonista = "lineas_nivel", seccion = "Según ciclo",
            total = list(rotulo = "Total", n = 40, segmentos = data.frame(rotulo = c("No", "Sí"), pct = c(21, 79), color = c("#081F5C", "#9DC3E6")), llave = NULL),
            niveles = data.frame(codigo = c("1", "2"), etiqueta = c("Quinto", "Sexto")),
            series = list(list(rotulo = "Sí", color = "#081F5C", puntos = data.frame(codigo = c("1", "2"), p = c(81.4, NA)))))
  r <- .maqueta_dibujo(e)
  expect_identical(vapply(r$partes, function(x) x$dibujo$forma, ""), c("escala", "serie"))
  expect_equal(unlist(r$partes[[1]]$dibujo$filas[[1]]$u), c(0.21, 0.79))
  expect_identical(unlist(r$partes[[2]]$dibujo$series[[1]]$cifras), c("81%", ""))
  e$total <- NULL; expect_identical(.maqueta_dibujo(e)$forma, "serie")
})

test_that("el resultado por año llega con todas las mediciones de cada público y su actual marcada", {
  cel <- expand.grid(item = c("2024", "2025", "2026"), publico = c("Estudiantes", "Docentes"), stringsAsFactors = FALSE)
  cel$valor <- c(70, NA, 61, 66, 58, 70); cel$texto <- c("70%", "Sin dato", "61%", "66%", "58%", "70%"); cel$actual <- cel$item == "2026"
  m <- .maqueta_dibujo(list(tipo = "sintesis_anios", items = c("2024", "2025", "2026"), rotulos = c("2024", "2025", "2026"), publicos = c("Estudiantes", "Docentes"),
                            celdas = cel[rev(seq_len(nrow(cel))), ], casos = c("N = 213", "N = 96"), colores = c(actual = "#081F5C", anterior = "#B5BCCE")))
  expect_identical(m$forma, "anios"); expect_identical(unlist(m$mediciones), c("2024", "2025", "2026")); expect_length(m$paneles, 2L)
  expect_identical(unlist(m$paneles[[1]]$cifras), c("70%", "Sin dato", "61%")); expect_equal(unlist(m$paneles[[2]]$v), c(0.66, 0.58, 0.7))
  expect_identical(unlist(m$paneles[[1]]$actual), c(FALSE, FALSE, TRUE)); expect_identical(m$paneles[[2]]$casos, "N = 96")
  cel$casos <- "N = 40"
  con <- .maqueta_dibujo(list(tipo = "sintesis_anios", items = c("2024", "2025", "2026"), publicos = c("Estudiantes", "Docentes"), celdas = cel, casos_medicion = TRUE,
                              casos = c("N = 213", "N = 96"), colores = c(actual = "#081F5C", anterior = "#B5BCCE")))
  expect_identical(unlist(con$paneles[[1]]$casos_medicion), rep("N = 40", 3)); expect_length(m$paneles[[1]]$casos_medicion, 0L)
})

test_that("las barras de varios grupos llegan como las reparte la lámina: juntas o en columnas con sus casos", {
  skip_if_not_installed("ggplot2")
  pide <- function(en) suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(titulo = "A", grafico = list(graficador = "p_barras_agrupadas",
    args = list(var = "s1", cruces = "sexo", overrides = list(series_en = en)))), "p_slide_1_grafico")))$graficos$grafico
  g <- pide("grupos"); expect_identical(g$forma, "grupos"); expect_true(g$dentro); expect_gt(g$inicio, 0.2); expect_lt(g$inicio, 0.6)
  p <- pide("columnas"); expect_identical(p$forma, "paneles")
  expect_length(p$colores, 2L); expect_identical(unlist(p$casos), c("N = 60", "N = 40"))
  # Las 30 personas de "4" son hombres: entre las mujeres dice 0 %.
  cuatro <- Filter(function(f) f$rotulo == "4", p$filas)[[1]]
  expect_identical(unlist(cuatro$cifras), c("0%", "75%")); expect_false(cuatro$tenue)
})

test_that("dos gráficos que van en una sola lista llegan así a la maqueta", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  g <- function(q, t) list(graficador = "p_barras_agrupadas", args = list(var = "s1", titulo = t, filtros = list(sexo = q)))
  pide <- function(meta = NULL) { x <- .maq_ctx(list(titulo = "A", izquierda = g("1", "Mujeres"), derecha = g("2", "Hombres")))
    x$data_sources$base$sexo <- rep(c("1", "1", "2"), length.out = 100L)   # los dos grupos eligieron las mismas respuestas
    x$slide$payload$meta <- meta; suppressMessages(.maqueta_composicion(x)) }
  l <- pide()$lista
  expect_identical(l$forma, "paneles"); expect_identical(unlist(l$columnas), c("Mujeres", "Hombres")); expect_identical(unlist(l$casos), c("N = 67", "N = 33"))
  expect_true(is.na(pide(list(lista_unica = FALSE))$lista))
})

test_that("la maqueta respeta el inicio y el lugar de la cifra que fija el informe, y no los deja puestos", {
  skip_if_not_installed("ggplot2")
  antes <- options()[c("prosecnur.cifra_barra", "prosecnur.inicio_grafico_in")]
  pide <- function(presets = NULL) suppressMessages(.maqueta_cifras_lamina(.maq_ctx(list(grafico = list(graficador = "p_barras_agrupadas", args = list(var = "s1"))), "p_slide_1_grafico", presets)))$graficos$grafico
  fabrica <- pide(); propio <- pide(list(base = list(cifra_barra = "fuera", inicio_grafico = 16)))
  expect_true(fabrica$dentro); expect_false(propio$dentro)
  expect_gt(propio$inicio, fabrica$inicio)
  expect_identical(options()[names(antes)], antes)
})

test_that("con las primeras respuestas de cada grupo, una que se recortó no se anota como 0 %", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  g <- function(q, t, ...) list(graficador = "p_lollipop", args = list(var = "s1", titulo = t, filtros = list(sexo = q), ...))
  pide <- function(...) { x <- .maq_ctx(list(titulo = "A", izquierda = g("1", "Mujeres", ...), derecha = g("2", "Hombres", ...)))
    x$data_sources$base <- data.frame(sexo = rep(c("1", "2"), each = 50L), s1 = c(rep(c("1", "2", "3", "4"), c(20, 15, 10, 5)), rep(c("1", "2", "3", "4"), c(20, 15, 5, 10))), stringsAsFactors = FALSE)
    suppressMessages(.maqueta_composicion(x))$lista }
  r <- pide(top_n = 3)   # 1, 2, 3 y 1, 2, 4: las cuatro tienen casos en los dos grupos
  expect_identical(r$forma, "paneles"); v <- unlist(lapply(r$filas, `[[`, "cifras")); expect_length(v, 8L); expect_false(any(grepl("^0", v)))
  expect_identical(pide()$forma, "paneles")
  expect_identical(pide(top_n = 2)$forma, "paneles")   # las mismas dos en ambos
})

test_that("lo que recorta u oculta un gráfico se lee del gráfico, de sus ajustes y del informe", {
  el <- function(...) utils::modifyList(list(.element_type = "lollipop", overrides = list()), list(...))
  expect_identical(.lam_lista_faltantes(el(), 3L), list(recortada = FALSE, excluidas = NULL))
  expect_true(.lam_lista_faltantes(el(overrides = list(top_n = 3L)), 3L)$recortada)
  expect_identical(.lam_lista_faltantes(el(overrides = list(excluir_opciones = "Otro")), 3L)$excluidas, "Otro")
  informe <- list(lollipop = list(args = list(max_categorias = 12, excluir_opciones = "Otro")))
  expect_identical(.lam_lista_faltantes(el(), 3L, informe), list(recortada = FALSE, excluidas = "Otro"))
  expect_true(.lam_lista_faltantes(el(), 12L, informe)$recortada)
})

test_that("en la lista de dos públicos, un cero real se dice aunque el informe excluya respuestas de otras preguntas", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  celda <- function(presets = NULL, ...) {
    g <- function(q, t, ...) list(graficador = "p_lollipop", args = list(var = "s1", titulo = t, filtros = list(sexo = q), ...))
    x <- .maq_ctx(list(titulo = "A", izquierda = g("1", "Mujeres"), derecha = g("2", "Hombres", ...)), presets = presets)
    x$data_sources$base <- data.frame(sexo = rep(c("1", "2"), each = 50L), s1 = c(rep(c("1", "2", "3"), c(25, 15, 10)), rep(c("1", "2"), c(30, 20))), stringsAsFactors = FALSE)
    f <- suppressMessages(.maqueta_composicion(x))$lista$filas
    unlist(f[[which(vapply(f, `[[`, "", "rotulo") == "De acuerdo")]]$cifras)[2]
  }
  expect_identical(celda(), "0%")
  expect_identical(celda(list(lollipop = list(excluir_opciones = "Egresados sin grado"))), "0%")
  expect_identical(celda(excluir_opciones = list("De acuerdo")), "")   # la 3, oculta en ese gráfico
})

test_that("una exclusión oculta su respuesta por código o por rótulo, y ninguna si no es de la pregunta", {
  ctx <- list(survey = .maq_fuentes()$inst_sources$base$survey, row_idx = 2L, inst = .maq_fuentes()$inst_sources$base)
  cats <- c("Muy en desacuerdo", "De acuerdo")
  expect_identical(.lam_lista_ocultas(cats, "Egresados sin grado", ctx), character(0))
  expect_identical(.lam_lista_ocultas(cats, "3", ctx), "De acuerdo")
  expect_identical(.lam_lista_ocultas(cats, "de acuerdo", ctx), "De acuerdo")
  expect_identical(.lam_lista_ocultas(c(cats, "Acuerdo total"), "3", ctx), c("De acuerdo", "Acuerdo total"))   # rótulo cambiado
})
