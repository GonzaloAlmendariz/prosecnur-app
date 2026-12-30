source("setup-load-all.R")

# Las cuatro formas de "Síntesis" (decisión D3 del revamp de Gráficos): premisas ordenadas, mapa de calor, puntos por
# grupo y pendiente entre mediciones. La cifra de cada (público, pregunta) sale de `.panorama_datos()`; el dibujo la
# escribe con el redondeo de la casa (`.pulso_fmt_pct_half_up`).

# Dos o tres públicos con las mismas tres preguntas de escala 1 a 5; el corte "4,5" es el Top Two Box.
.sx_inst <- function() {
  list(survey = data.frame(name = c("p1", "p2", "p3"), type = "select_one acu",
                           label = c("Los reglamentos se aplican", "Los docentes están actualizados", "La biblioteca atiende"),
                           stringsAsFactors = FALSE),
       choices = data.frame(list_name = "acu", name = as.character(1:5),
                            label = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo",
                                      "Totalmente de acuerdo"), stringsAsFactors = FALSE))
}
.sx_src <- function(bases = c("estudiantes", "docentes")) {
  datos <- list(
    estudiantes = data.frame(p1 = c("5", "4", "1", "2"), p2 = c("5", "5", "4", "1"), p3 = c("1", "1", "1", "4"), stringsAsFactors = FALSE),
    docentes = data.frame(p1 = c("1", "2", "2", "4", "5"), p2 = c("4", "4", "4", "4", "1"), p3 = c("5", "1", "2", "3", "3"), stringsAsFactors = FALSE),
    egresados = data.frame(p1 = c("4", "4", "4"), p2 = c("1", "2", "4"), p3 = c("5", "5", "1"), stringsAsFactors = FALSE)
  )[bases]
  list(data_sources = datos, inst_sources = stats::setNames(rep(list(.sx_inst()), length(bases)), bases))
}
.sx_render <- function(f, el, src) { data_sources <- src$data_sources; instrument_sources <- src$inst_sources; f(el) }
.sx_esperado <- function(src, refs) {
  d <- .panorama_datos(refs, "4,5", src)
  d$texto <- .pulso_fmt_pct_half_up(d$valor, 0L, escala = 1)
  d
}
.sx_celda <- function(espec, publico, item) {
  c <- espec$celdas
  c$texto[as.character(c$publico) == publico & c$item == item]
}

# ---- Constructores ---------------------------------------------------------------------------------------------------

test_that("los cuatro constructores arman un ppt_element con su tipo y validan vars, corte y orden", {
  for (nm in c("premisas", "calor", "puntos")) {
    f <- get(paste0("p_sintesis_", nm))
    el <- f(vars = c("estudiantes$*", "docentes$*"), corte = c("4", "5"), corte_etiqueta = "Top Two Box")
    expect_s3_class(el, "ppt_element")
    expect_identical(el$.element_type, paste0("sintesis_", nm))
    expect_identical(el$vars, c("estudiantes$*", "docentes$*"))
    expect_identical(el$corte, "4,5")
    expect_identical(el$orden, "mayor")
    expect_error(f(vars = character(0), corte = "4,5"), "al menos una pregunta", class = "pulso_plan_spec_error")
    expect_error(f(vars = "estudiantes$p1", corte = ""), "al menos un código", class = "pulso_plan_spec_error")
    expect_error(f(vars = "estudiantes$p1", corte = "4,5", orden = "alfabetico"), if (nm == "calor") "\"mayor\", \"menor\", \"diferencia\", \"declarado\"" else "\"mayor\", \"menor\", \"declarado\"",
                 class = "pulso_plan_spec_error")
  }
  expect_identical(p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5")$orden_por, "primero")
  expect_error(p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5", orden_por = "ultimo"), "orden_por",
               class = "pulso_plan_spec_error")
})

test_that("la pendiente pide exactamente dos mediciones: con tres bases falla con E_SINTESIS_MEDICIONES", {
  el <- p_sintesis_pendiente(vars = c("antes$*", "ahora$*"), corte = "4,5")
  expect_identical(el$.element_type, "sintesis_pendiente")
  err <- tryCatch(p_sintesis_pendiente(vars = c("a$*", "b$*", "c$*"), corte = "4,5"), error = identity)
  expect_s3_class(err, "api_error")
  expect_identical(err$code, "E_SINTESIS_MEDICIONES")
  expect_identical(err$status, 400)
  expect_match(conditionMessage(err), "exactamente dos mediciones.*llegaron 3")
  # Una sola base sin las cifras de la anterior se arma: la medición anterior puede venir del informe (G8) y se
  # resuelve al dibujar (test-graficos-informe-datos.R).
  expect_identical(p_sintesis_pendiente(vars = "a$*", corte = "4,5")$.element_type, "sintesis_pendiente")
  # Con `anterior`, una sola base; con dos, falla.
  expect_identical(tryCatch(p_sintesis_pendiente(vars = c("a$*", "b$*"), corte = "4,5", anterior = list(p1 = 50)),
                            error = function(e) e$code), "E_SINTESIS_MEDICIONES")
})

test_that("`anterior` acepta lista nombrada o texto y rechaza lo que no entiende, sin descartarlo", {
  el <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = "p1: 40; p2: 62.5\np3=10%")
  expect_identical(el$anterior, list(p1 = 40, p2 = 62.5, p3 = 10))
  el2 <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(p1 = 40, p2 = 60))
  expect_identical(el2$anterior, list(p1 = 40, p2 = 60))
  expect_error(p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = "p1: 40; p2 sesenta"), "p2 sesenta",
               class = "pulso_plan_spec_error")
  expect_error(p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(p1 = 140)), "de 0 a 100",
               class = "pulso_plan_spec_error")
  expect_error(p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(40)), "identificador",
               class = "pulso_plan_spec_error")
})

# ---- Renders con las cifras de .panorama_datos ------------------------------------------------------------------------

test_that("premisas: una barra por pregunta, de mayor a menor, con las cifras de .panorama_datos", {
  src <- .sx_src("estudiantes")
  esp <- .sx_esperado(src, "estudiantes$*")
  p <- .sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5"), src)
  expect_s3_class(p, "ggplot")
  e <- attr(p, "pulso_espec")
  expect_identical(e$version, "sintesis_premisas/1")
  expect_identical(e$publicos, "Estudiantes")
  # p2 75 %, p1 50 %, p3 25 %: de mayor a menor.
  expect_identical(e$items, c("p2", "p1", "p3"))
  expect_identical(e$rotulos, c("Los docentes están actualizados", "Los reglamentos se aplican", "La biblioteca atiende"))
  for (i in seq_len(nrow(esp))) expect_identical(.sx_celda(e, "Estudiantes", esp$item[i]), esp$texto[i])
  expect_identical(.sx_celda(e, "Estudiantes", "p2"), "75%")
  # Lo que se dibuja son esas cifras.
  b <- ggplot2::ggplot_build(p)
  textos <- unlist(lapply(b$data, function(l) if ("label" %in% names(l)) as.character(l$label)))
  expect_setequal(textos, esp$texto)
  # Menor a mayor y declarado.
  em <- attr(.sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5", orden = "menor"), src), "pulso_espec")
  expect_identical(em$items, c("p3", "p1", "p2"))
  ed <- attr(.sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = "estudiantes$*", corte = "4,5", orden = "declarado"), src), "pulso_espec")
  expect_identical(ed$items, c("p1", "p2", "p3"))
})

test_that("premisas con varios públicos: un panel por público y las mismas filas (orden del primero o del promedio)", {
  src <- .sx_src(c("estudiantes", "docentes"))
  esp <- .sx_esperado(src, c("estudiantes$*", "docentes$*"))
  p <- .sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"), src)
  e <- attr(p, "pulso_espec")
  expect_identical(e$publicos, c("Estudiantes", "Docentes"))
  expect_identical(e$items, c("p2", "p1", "p3"))   # el orden de Estudiantes
  for (i in seq_len(nrow(esp))) expect_identical(.sx_celda(e, as.character(esp$publico[i]), esp$item[i]), esp$texto[i])
  expect_s3_class(p$facet, "FacetWrap")
  # Promedio: p2 (75 + 80) / 2, p1 (50 + 40) / 2, p3 (25 + 20) / 2.
  ep <- attr(.sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = c("estudiantes$*", "docentes$*"), corte = "4,5",
                                                                        orden_por = "promedio"), src), "pulso_espec")
  expect_identical(ep$items, c("p2", "p1", "p3"))
  eo <- attr(.sx_render(.render_sintesis_premisas, p_sintesis_premisas(vars = c("docentes$*", "estudiantes$*"), corte = "4,5"), src), "pulso_espec")
  expect_identical(eo$publicos, c("Docentes", "Estudiantes"))
  expect_identical(eo$items, c("p2", "p1", "p3"))   # Docentes: 80, 40, 20
})

test_that("mapa de calor: públicos en columnas, filas por el promedio y texto blanco sólo sobre los tonos oscuros", {
  src <- .sx_src(c("estudiantes", "docentes", "egresados"))
  esp <- .sx_esperado(src, c("estudiantes$*", "docentes$*", "egresados$*"))
  p <- .sx_render(.render_sintesis_calor, p_sintesis_calor(vars = c("estudiantes$*", "docentes$*", "egresados$*"), corte = "4,5"), src)
  e <- attr(p, "pulso_espec")
  expect_identical(e$version, "sintesis_calor/1")
  expect_identical(e$publicos, c("Estudiantes", "Docentes", "Egresados"))
  for (i in seq_len(nrow(esp))) expect_identical(.sx_celda(e, as.character(esp$publico[i]), esp$item[i]), esp$texto[i])
  # p1: (50 + 40 + 100) / 3 = 63.3; p2: (75 + 80 + 33.3) / 3 = 62.8; p3: (25 + 20 + 66.7) / 3 = 37.2.
  expect_identical(e$items, c("p1", "p2", "p3"))
  b <- ggplot2::ggplot_build(p)
  capa_texto <- Filter(function(l) "label" %in% names(l), b$data)[[1]]
  expect_setequal(as.character(capa_texto$label), esp$texto)
  tonos <- .sintesis_tonos(c(0, 100))
  expect_identical(tonos$texto, c(.std_color("azul"), "#FFFFFF"))
  expect_identical(toupper(tonos$fill[2]), toupper(unlist(.std_paleta("calor")$tramos)[5]))
  expect_identical(p$guides$fill %||% NULL, NULL)   # sin leyenda: la cifra va en la celda
})

test_that("puntos por grupo: un punto por público, filas por el promedio, leyenda abajo y colores de la paleta de actores", {
  src <- .sx_src(c("estudiantes", "docentes", "egresados"))
  esp <- .sx_esperado(src, c("estudiantes$*", "docentes$*", "egresados$*"))
  p <- .sx_render(.render_sintesis_puntos, p_sintesis_puntos(vars = c("estudiantes$*", "docentes$*", "egresados$*"), corte = "4,5"), src)
  e <- attr(p, "pulso_espec")
  expect_identical(e$version, "sintesis_puntos/1")
  expect_identical(e$items, c("p1", "p2", "p3"))
  for (i in seq_len(nrow(esp))) expect_identical(.sx_celda(e, as.character(esp$publico[i]), esp$item[i]), esp$texto[i])
  expect_true(all(e$colores %in% unname(.std_paleta("actores"))))
  expect_false(anyDuplicated(e$colores) > 0)
  expect_identical(p$theme$legend.position, "bottom")
  b <- ggplot2::ggplot_build(p)
  puntos <- Filter(function(l) all(c("x", "y", "shape") %in% names(l)), b$data)[[1]]
  expect_equal(sort(puntos$x), sort(round(esp$valor)))   # el punto va en la cifra que se escribe (graficos_corte_rotulado.R)
  expect_true(all(puntos$shape == 16))   # todos círculos, sin triángulos
})

test_that("los colores de los públicos salen de la paleta de actores y no se repiten ni quedan casi iguales con cinco", {
  col <- .sintesis_colores(c("Estudiantes", "Docentes", "Egresados", "Administrativos", "Empleadores"))
  expect_length(col, 5L)
  expect_true(all(col %in% unname(.std_paleta("actores"))))
  expect_false(anyDuplicated(col) > 0)
  expect_false("#081F5C" %in% col & "#0B4F8C" %in% col)   # los dos azules oscuros no van juntos
  # Con nombres de la paleta y sin choques, cada público conserva su color del informe.
  act <- .std_valor("ppt", "paletas", "actores")
  expect_identical(.sintesis_colores(c("Docentes", "Estudiantes")), unlist(act$colores)[1:2])
})

test_that("pendiente con dos bases: la primera es la anterior, una línea por pregunta y la diferencia sobre lo que se lee", {
  src <- .sx_src(c("estudiantes", "docentes"))
  esp <- .sx_esperado(src, c("estudiantes$*", "docentes$*"))
  p <- .sx_render(.render_sintesis_pendiente,
                  p_sintesis_pendiente(vars = c("estudiantes$*", "docentes$*"), corte = "4,5", etiqueta_anterior = "2024",
                                       etiqueta_actual = "2025"), src)
  e <- attr(p, "pulso_espec")
  expect_identical(e$version, "sintesis_pendiente/1")
  expect_identical(e$mediciones, c("2024", "2025"))
  # Orden por la actual (docentes): p2 80, p1 40, p3 20.
  expect_identical(e$items, c("p2", "p1", "p3"))
  est <- esp[esp$publico == "Estudiantes", ]; doc <- esp[esp$publico == "Docentes", ]
  for (it in c("p1", "p2", "p3")) {
    expect_identical(.sx_celda(e, "2024", it), est$texto[est$item == it])
    expect_identical(.sx_celda(e, "2025", it), doc$texto[doc$item == it])
  }
  expect_equal(unname(e$diferencias[c("p1", "p2", "p3")]), c(40 - 50, 80 - 75, 20 - 25))
  b <- ggplot2::ggplot_build(p)
  textos <- unlist(lapply(b$data, function(l) if ("label" %in% names(l)) as.character(l$label)))
  expect_true(all(c(unique(est$texto), doc$texto, "2024", "2025") %in% textos))
  # Sin etiquetas, el nombre de cada base.
  e2 <- attr(.sx_render(.render_sintesis_pendiente, p_sintesis_pendiente(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"), src),
             "pulso_espec")
  expect_identical(e2$mediciones, c("Estudiantes", "Docentes"))
})

test_that("pendiente con `anterior`: una sola base actual y las cifras escritas de la medición anterior", {
  src <- .sx_src("estudiantes")
  esp <- .sx_esperado(src, "estudiantes$*")
  el <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(p1 = 40, p2 = 62.5, p3 = 30))
  p <- .sx_render(.render_sintesis_pendiente, el, src)
  e <- attr(p, "pulso_espec")
  expect_identical(e$mediciones, c("Medición anterior", "Medición actual"))
  expect_identical(.sx_celda(e, "Medición anterior", "p2"), "63%")   # 62.5 redondea hacia arriba (half up)
  expect_identical(.sx_celda(e, "Medición actual", "p2"), esp$texto[esp$item == "p2"])
  expect_equal(unname(e$diferencias["p1"]), 50 - 40)
  # Una clave que no es pregunta de la base actual falla con la lista: no se descarta.
  mal <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(p1 = 40, p9 = 10))
  err <- tryCatch(.sx_render(.render_sintesis_pendiente, mal, src), error = identity)
  expect_identical(err$code, "E_SINTESIS_MEDICIONES")
  expect_match(conditionMessage(err), "p9")
  otra <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5", anterior = list(`docentes$p1` = 40))
  expect_identical(tryCatch(.sx_render(.render_sintesis_pendiente, otra, src), error = function(e) e$code), "E_SINTESIS_MEDICIONES")
})

test_that("el graficador de la pendiente con tres mediciones falla con E_SINTESIS_MEDICIONES", {
  d <- data.frame(publico = rep(c("a", "b", "c"), each = 2), item = rep(c("p1", "p2"), 3), valor = c(10, 20, 30, 40, 50, 60))
  err <- tryCatch(graficar_sintesis_pendiente(d), error = identity)
  expect_identical(err$code, "E_SINTESIS_MEDICIONES")
})

test_that("una pregunta sin respuestas en un público se dice en la celda y en el pie, no se descarta", {
  src <- .sx_src(c("estudiantes", "docentes"))
  src$data_sources$docentes$p3 <- NA_character_
  p <- .sx_render(.render_sintesis_calor, p_sintesis_calor(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"), src)
  e <- attr(p, "pulso_espec")
  expect_identical(nrow(e$vacios), 1L)
  expect_identical(e$vacios$publico, "Docentes"); expect_identical(e$vacios$item, "p3")
  expect_match(gsub("\n", " ", p$labels$caption), "Sin cifra: la pregunta no tiene respuestas")
  textos <- unlist(lapply(ggplot2::ggplot_build(p)$data, function(l) if ("label" %in% names(l)) as.character(l$label)))
  expect_true("Sin cifra" %in% textos)
})

test_that("los rótulos que no se pisan: la separación respeta el alto de cada rótulo y no mueve los que caben", {
  y <- c(50, 51, 52, 80)
  s <- .sintesis_separar(y, rep(4, 4))
  expect_true(all(diff(sort(s[1:3])) >= 4 - 1e-9))
  expect_equal(s[4], 80)
  expect_equal(mean(s[1:3]), mean(y[1:3]))
  expect_identical(.sintesis_separar(c(10, 90), c(4, 4)), c(10, 90))
})

test_that("las cuatro formas están en el registro con nombres del dibujo y salida en piezas nativas", {
  m <- .GRAFICADORES_META
  titulos <- vapply(m[c("p_sintesis_premisas", "p_sintesis_calor", "p_sintesis_puntos", "p_sintesis_pendiente")], `[[`, "", "titulo_humano")
  expect_identical(unname(titulos), c("Premisas ordenadas", "Mapa de calor", "Puntos por grupo", "Pendiente entre mediciones"))
  for (nm in names(titulos)) {
    expect_identical(m[[nm]]$familia_editor, "sintesis", info = nm)
    expect_identical(m[[nm]]$salida, "nativa", info = nm)
    expect_true(m[[nm]]$en_selector, info = nm)
    expect_true(is.function(getExportedValue("prosecnurapp", nm)), info = nm)
    expect_true(is.function(getExportedValue("prosecnurapp", sub("^p_", "graficar_", nm))), info = nm)
    expect_identical(as.character(.graficos_tipos_usa(nm)$pregunta), "escala")
  }
  expect_false(any(grepl("compar|fortalez|alerta", tolower(titulos))))
})

test_that("una síntesis sale en el PPT del plan en piezas nativas", {
  skip_if_not_installed("officer")
  src <- .sx_src(c("estudiantes", "docentes"))
  out <- tempfile(fileext = ".pptx")
  plan <- p_plan(slides = list(
    p_slide_1_grafico(p_sintesis_calor(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"), titulo = "Mapa de calor"),
    p_slide_1_grafico(p_sintesis_pendiente(vars = c("estudiantes$*", "docentes$*"), corte = "4,5"), titulo = "Pendiente")
  ))
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = src$data_sources, instrumento = src$inst_sources, plan = plan,
                                                     path_ppt = out, mensajes_progreso = FALSE)))
  expect_true(file.exists(out))
  partes <- .preview_partes(out)$partes
  expect_length(partes, 2L)
  expect_identical(vapply(partes, `[[`, "", "estado"), c("nativa", "nativa"))
  expect_equal(nrow(.lam_contar_no_nativas(out)), 0L)
})

test_that("las síntesis ajustan los rótulos a la ranura y avisan cuando no caben", {
  hacer <- function(n, pubs = c("A", "B", "C")) {
    d <- expand.grid(item = paste0("i", seq_len(n)), publico = pubs, stringsAsFactors = FALSE)
    d$rotulo <- paste("Los procesos administrativos de la Unidad son ágiles y se resuelven en los plazos establecidos, pregunta", d$item)
    d$valor <- 40 + (seq_len(nrow(d)) * 7) %% 50
    d
  }
  avisos <- function(expr) { av <- character(0); withCallingHandlers(expr, message = function(m) { av <<- c(av, conditionMessage(m)); invokeRestart("muffleMessage") }); av }
  p <- NULL
  expect_length(avisos(p <- graficar_sintesis_calor(hacer(6), ancho = 9.5, alto = 4.9)), 0)
  expect_equal(p$theme$axis.text.y$size, 10)
  av <- avisos(p <- graficar_sintesis_premisas(hacer(28), ancho = 9.5, alto = 4.9, titulo = "Muchas"))
  expect_true(any(grepl("28 preguntas de \"Muchas\" no caben", av)))
  expect_equal(p$theme$axis.text.y$size, .SINTESIS_PT_MIN)
  # Doce filas caben bajando el cuerpo, sin aviso.
  expect_length(avisos(p <- graficar_sintesis_puntos(hacer(12), ancho = 9.5, alto = 4.9)), 0)
  expect_lt(p$theme$axis.text.y$size, 10)
  # La pendiente reparte sus rótulos en el alto de la ranura.
  dd <- hacer(28, c("2024", "2026"))
  expect_true(any(grepl("no caben", avisos(graficar_sintesis_pendiente(dd, ancho = 9.5, alto = 4.9)))))
  expect_length(avisos(graficar_sintesis_pendiente(hacer(5, c("2024", "2026")), ancho = 9.5, alto = 4.9)), 0)
  # La nota al pie se parte al ancho del gráfico.
  expect_match(.sintesis_nota_partida(strrep("palabra ", 60), 6), "\n")
})
