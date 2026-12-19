source("setup-load-all.R")

# Resumen de diferencias por capítulo: cada fila se prueba frente al resto con la prueba de las tarjetas, quedan fuera la
# otra opción de una dicotómica, NS/NR y el cruce tautológico («n. a.»), y la selección automática ordena y topa. Desde la
# decisión G3 (2026-12-19) la lámina es la síntesis final: una fila por diferencia marcada, grupo frente al total, con dos
# barras y la regla al pie. Fixture sintético: 40 aulas de 10 casos.

# ---- Fixture ---------------------------------------------------------------------------------------------------------

# «q» depende fuerte del área (aulas 1-20 vs 21-40); «t» (Sí/No) sube con el nivel; «edu» fija «gen» caso a caso.
.rd_base <- function() {
  set.seed(1104)
  aula <- rep(sprintf("a%02d", 1:40), each = 10)
  na <- as.integer(sub("a", "", aula))
  area <- ifelse(na <= 20, "1", "2")
  niv <- c("6", "7", "8", "9")[((na - 1L) %% 4L) + 1L]
  sexo <- rep(c("1", "2"), 200)
  u <- stats::runif(400)
  q <- ifelse(u < ifelse(area == "1", 0.7, 0.2), "1", ifelse(u < 0.93, "2", "98"))
  t <- ifelse(stats::runif(400) < c(`6` = 0.2, `7` = 0.3, `8` = 0.35, `9` = 0.75)[niv], "1", "2")
  edu <- sample(c("1", "2", "3"), 400, replace = TRUE)
  gen <- ifelse(edu == "3", "2", "1")
  data.frame(aula = aula, area = area, niv = niv, sexo = sexo, q = q, t = t, edu = edu, gen = gen, stringsAsFactors = FALSE)
}
.rd_inst <- function() list(
  survey = data.frame(name = c("area", "niv", "sexo", "q", "t", "edu", "gen"),
                      type = c("select_one ar", "select_one nv", "select_one sx", "select_one qq", "select_one sn", "select_one ed", "select_one gn"),
                      list_name = c("ar", "nv", "sx", "qq", "sn", "ed", "gn"),
                      label = c("Área", "Nivel", "Sexo", "Pregunta q", "¿Trabajas?", "Educación", "Generación"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = c("ar", "ar", rep("nv", 4), "sx", "sx", "qq", "qq", "qq", "sn", "sn", "ed", "ed", "ed", "gn", "gn"),
                       name = c("1", "2", "6", "7", "8", "9", "1", "2", "1", "2", "98", "1", "2", "1", "2", "3", "1", "2"),
                       label = c("Economía y Finanzas", "Ciencias políticas y sociales", "Nivel 6", "Nivel 7", "Nivel 8", "Nivel 9",
                                 "Mujer", "Hombre", "Mucho", "Poco", "No sabe", "Sí", "No", "Básica", "Secundaria", "Universitaria",
                                 "Primera generación", "Familia universitaria"), stringsAsFactors = FALSE),
  orders_list = list(
    q = list(names = c("1", "2", "98"), labels = c("Mucho", "Poco", "No sabe"), label = "Pregunta q"),
    t = list(names = c("1", "2"), labels = c("Sí", "No"), label = "¿Trabajas?"),
    edu = list(names = c("1", "2", "3"), labels = c("Básica", "Secundaria", "Universitaria"), label = "Educación"),
    area = list(names = c("1", "2"), labels = c("Economía y Finanzas", "Ciencias políticas y sociales"), label = "Área"),
    niv = list(names = c("6", "7", "8", "9"), labels = c("Nivel 6", "Nivel 7", "Nivel 8", "Nivel 9"), label = "Nivel"),
    sexo = list(names = c("1", "2"), labels = c("Mujer", "Hombre"), label = "Sexo"),
    gen = list(names = c("1", "2"), labels = c("Primera generación", "Familia universitaria"), label = "Generación")))
.rd_regla <- function() {
  r <- .sig_regla_fabrica()
  r$prueba <- "rao_scott"; r$correccion <- "bh_informe"; r$conglomerado <- "aula"; r$base_minima <- 30; r$conglomerados_minimos <- 8L
  r
}
.rd_fuente <- function(d = .rd_base()) .sig_fuente(d, .rd_inst())
.rd_sig <- function() list(regla = .rd_regla(), familia = NULL, m = 1234L, cruces = c("area", "niv", "sexo", "gen"))
.rd_capitulos <- function() list(
  list(titulo = "Capítulo uno", filas = list(list(var = "q", fila = "Mucho", rotulo = "Dice mucho"),
                                             list(var = "q", fila = "No sabe", rotulo = "No sabe"))),
  list(titulo = "Capítulo dos", filas = list(list(var = "t", fila = "Sí", rotulo = "Trabaja"),
                                             list(var = "t", fila = "No", rotulo = "No trabaja"),
                                             list(var = "edu", fila = "Universitaria", rotulo = "Educación universitaria"))))
.rd_modelo <- function(el, plan = list()) suppressMessages(.resumen_dif_modelo(el, .rd_fuente(), .rd_sig(), plan))
.rd_el <- function(...) p_slide_resumen_diferencias(capitulos = .rd_capitulos(), titulo = "¿En qué se diferencian?", ...)$slots$plot
.rd_fila <- function(espec, rotulo) {
  for (c in espec$capitulos) for (f in c$filas) if (identical(f$rotulo, rotulo)) return(f)
  NULL
}

# ---- La celda ----------------------------------------------------------------------------------------------------------

test_that("la celda es p_grupo − p_resto con la prueba de las tarjetas, nunca la diferencia contra el total", {
  espec <- .rd_modelo(.rd_el())
  f <- .rd_fila(espec, "Dice mucho")
  ce <- f$celdas[f$celdas$cruce == "area", ]
  expect_identical(ce$estado, c("dif", "dif"))
  expect_identical(ce$dir, c("up", "down"))
  ev <- .tarjetas_evaluar_cruce(.rd_fuente(), "q", "area", .rd_regla(), NULL, filas = "Mucho")
  expect_equal(ce$valor[1], ev$pruebas$dif[1])                 # lo que se probó
  expect_equal(ce$valor[2], -ev$pruebas$dif[1])                # dos grupos: el resto es el otro, con el signo al revés
  expect_equal(ce$valor[1], ce$p[1] - ce$p_resto[1], tolerance = 1e-8)
  expect_false(isTRUE(all.equal(ce$valor[1], ce$p[1] - f$total)))   # contra el total daría otra cifra
})

test_that("con más de dos grupos solo los que difieren llevan cifra; los demás quedan como «igual»", {
  espec <- .rd_modelo(.rd_el())
  ce <- .rd_fila(espec, "Trabaja")$celdas
  niv <- ce[ce$cruce == "niv", ]
  expect_true("dif" %in% niv$estado)
  expect_identical(niv$dir[niv$codigo == "9"], "up")
  expect_true(all(niv$estado[niv$codigo %in% c("6", "7")] %in% c("igual", "dif")))
  expect_true(all(is.na(niv$valor[niv$estado != "dif"])))
})

# ---- Lo que queda fuera ----------------------------------------------------------------------------------------------

test_that("quedan fuera NS/NR y la otra opción de una dicotómica, con aviso", {
  expect_message(espec <- .resumen_dif_modelo(.rd_el(), .rd_fuente(), .rd_sig()), "no sabe o no responde")
  expect_message(.resumen_dif_modelo(.rd_el(), .rd_fuente(), .rd_sig()), "otra opción de una dicotómica")
  rot <- unlist(lapply(espec$capitulos, function(c) vapply(c$filas, `[[`, "", "rotulo")))
  expect_false(any(c("No sabe", "No trabaja") %in% rot))
  expect_true(all(c("Dice mucho", "Trabaja", "Educación universitaria") %in% rot))
})

test_that("el cruce que se deriva de la variable dice «n. a.» (por los datos, por la convención o declarado)", {
  espec <- .rd_modelo(.rd_el())
  ce <- .rd_fila(espec, "Educación universitaria")$celdas
  expect_true(all(ce$estado[ce$cruce == "gen"] == "na"))
  expect_true(.dif_tautologico("educ_padre", "primera_gen"))                     # convención del plan de análisis
  expect_true(.dif_tautologico("x", "y", extra = list(y = "x")))                  # declarado en la lámina
  expect_false(.dif_tautologico("q", "area", .rd_fuente()))
})

test_that("una fila con base distinta de la lámina lo dice en su rótulo", {
  d <- .rd_base(); d$t[d$niv == "6"] <- NA
  el <- p_slide_resumen_diferencias(capitulos = list(list(titulo = "C", filas = list(list(var = "t", fila = "Sí", rotulo = "Trabaja", base_rotulo = "de niveles 7 a 9")))))$slots$plot
  espec <- suppressMessages(.resumen_dif_modelo(el, .rd_fuente(d), .rd_sig()))
  expect_identical(espec$capitulos[[1]]$filas[[1]]$rotulo, "Trabaja (base: 300 de niveles 7 a 9)")
})

# ---- Selección automática ----------------------------------------------------------------------------------------------

test_that("«auto» toma del plan las filas con diferencias: primero las del 99%, con tope por capítulo y total", {
  plan <- list(
    p_slide_seccion("Uno"),
    p_slide_1_grafico(p_barras_agrupadas(var = "q"), titulo = "Pregunta q"),
    p_slide_seccion("Dos"),
    p_slide_1_grafico(p_barras_agrupadas(var = "t"), titulo = "¿Trabajas?"),
    p_slide_1_grafico(p_barras_agrupadas(var = "q", cruces = "area"), titulo = "Con cruce: no entra"))
  el <- p_slide_resumen_diferencias(seleccion = "auto", max_por_capitulo = 1)$slots$plot
  espec <- .rd_modelo(el, plan)
  expect_identical(espec$seleccion, "auto")
  expect_identical(vapply(espec$capitulos, `[[`, "", "titulo"), c("Uno", "Dos"))
  expect_true(all(vapply(espec$capitulos, function(c) length(c$filas), 1L) == 1L))
  # De la dicotómica entra la opción principal («Sí»), nunca las dos.
  expect_identical(espec$capitulos[[2]]$filas[[1]]$fila, "Sí")
  # En «Uno» gana la fila con diferencia firme más grande.
  expect_identical(espec$capitulos[[1]]$filas[[1]]$fila, "Mucho")
})

# ---- Constructor y metadata --------------------------------------------------------------------------------------------

test_that("el constructor arma un slide_1 con el elemento y el antetítulo; el registro lo declara con su render_key", {
  s <- p_slide_resumen_diferencias(capitulos = .rd_capitulos(), titulo = "T", etiqueta = "Resumen de diferencias")
  expect_s3_class(s, "ppt_slide")
  expect_identical(s$.slide_type, "slide_1")
  expect_identical(s$slots$plot$.element_type, "resumen_diferencias")
  expect_identical(s$meta$antetitulo, "Resumen de diferencias")
  expect_error(p_slide_resumen_diferencias(), "escribe al menos un capítulo con una fila completa", fixed = TRUE)
  expect_true("p_slide_resumen_diferencias" %in% .slide_names())
  expect_identical(.SLIDES_META$p_slide_resumen_diferencias$render_key, "resumen_diferencias")
  expect_true(isTRUE(.SLIDES_META$p_slide_resumen_diferencias$en_selector))   # se ofrece desde la revisión v7.23 (ítem 15)
})

test_that("sin motor nativo y en el Word va el respaldo en ggplot con la espec (no se rompe)", {
  espec <- .rd_modelo(.rd_el())
  p <- .resumen_dif_ggplot(espec)
  expect_s3_class(p, "ggplot")
  expect_identical(attr(p, "pulso_espec")$tipo, "resumen_diferencias")
  g <- .word_grafico(p)
  expect_identical(attr(g, "renderer"), "marco")
  expect_true(.lam_compositor_aplica(p, list(meta = list())))
  expect_false(.lam_compositor_aplica(p, list(meta = list(motor_nativo = FALSE))))
  f <- tempfile(fileext = ".png"); ggplot2::ggsave(f, g, width = 6, height = attr(g, "alto"), dpi = 60)
  expect_gt(file.size(f), 0)
})

test_that("sin `cruces`, la lámina usa los que rotula (no los de Analítica) y avisa del que no está en la base", {
  fuente <- list(data = data.frame(area = 1, sexo = 1, primera_gen = 1), survey = NULL)
  el <- list(rotulos = list(area = "Área", sexo = "Sexo", primera_gen = "Estudios de padres"))
  cx <- .dif_cruces(el, plan = list(), sig = list(cruces = c("area", "sexo")), fuente = fuente)
  expect_identical(cx$cruces, c("area", "sexo", "primera_gen"))
  expect_identical(unname(cx$rotulos), c("Área", "Sexo", "Estudios de padres"))
  avisos <- character(0)
  testthat::local_mocked_bindings(.pulso_aviso = function(x) avisos <<- c(avisos, x))
  el2 <- list(rotulos = list(area = "Área", ciclo = "Ciclo"))
  expect_identical(.dif_cruces(el2, list(), list(cruces = "area"), fuente)$cruces, "area")
  expect_true(any(grepl("ciclo", avisos)))
  # Con `cruces` declarados mandan ellos.
  expect_identical(.dif_cruces(list(cruces = list("sexo"), rotulos = el$rotulos), list(), list(), fuente)$cruces, "sexo")
})

# ---- G3 (2026-12-19): la síntesis final, una fila por diferencia marcada, grupo frente al total -------------------------
# Decisión aprobada: «Entran las diferencias que las tarjetas marcaron en el informe, grupo frente al total. Una fila por
# diferencia, agrupadas por capítulo, con la barra del grupo en azul marino y la del total en gris, ambas con su cifra. Sin
# triángulos ni naranja. El pie dice la regla con la que se formó.»

.rd_difs <- function(espec) unlist(lapply(espec$diferencias, `[[`, "filas"), recursive = FALSE)

test_that("G3: entran solo las diferencias que la tarjeta marca, con la cifra del grupo y el total de la tarjeta", {
  espec <- .rd_modelo(.rd_el())
  d <- .rd_difs(espec)
  expect_gt(length(d), 0L)
  # Cada fila es una diferencia marcada por `.tarjetas_evaluar_cruce` con la regla del informe, y ninguna otra.
  for (x in d) {
    ev <- .tarjetas_evaluar_cruce(.rd_fuente(), x$var, x$cruce, .rd_regla(), NULL, filas = x$fila)
    expect_true(x$codigo %in% ev$pruebas$grupo, info = paste(x$pregunta, x$cruce, x$grupo))
    expect_equal(x$p_grupo, ev$celdas$p[ev$celdas$fila == x$fila & ev$celdas$grupo == x$codigo])
    expect_equal(x$p_total, unname(ev$totales[x$fila]))
  }
  # Con dos grupos la tarjeta marca uno solo (el mayor): el espejo no entra como otra fila.
  area <- Filter(function(x) identical(x$pregunta, "Dice mucho") && identical(x$cruce, "area"), d)
  expect_length(area, 1L)
  expect_identical(area[[1]]$codigo, "1")
  expect_gt(area[[1]]$p_grupo, area[[1]]$p_total)
  # El cruce tautológico, NS/NR y la otra opción de la dicotómica no aportan filas.
  expect_false(any(vapply(d, function(x) identical(x$pregunta, "Educación universitaria") && identical(x$cruce, "gen"), TRUE)))
  expect_false(any(vapply(d, `[[`, "", "pregunta") %in% c("No sabe", "No trabaja")))
  # Cada (pregunta, cruce, grupo) una sola vez, agrupadas en los capítulos del modelo.
  claves <- vapply(d, function(x) paste(x$pregunta, x$cruce, x$codigo), "")
  expect_false(anyDuplicated(claves) > 0L)
  expect_identical(vapply(espec$diferencias, `[[`, "", "titulo"), c("Capítulo uno", "Capítulo dos"))
  # Nombra la pregunta, el cruce (con su rótulo) y el grupo.
  expect_identical(area[[1]]$cruce_rotulo, "Área"); expect_identical(area[[1]]$grupo, "Economía y Finanzas")
})

test_that("G3: con la regla que oculta las frágiles, las frágiles no entran", {
  todas <- .rd_difs(.rd_modelo(.rd_el()))
  expect_true(any(vapply(todas, function(x) isTRUE(x$fragil), TRUE)))   # el fixture tiene frágiles: el caso no es vacío
  sig <- .rd_sig(); sig$regla$fragiles <- "ocultar"
  sin <- .rd_difs(suppressMessages(.resumen_dif_modelo(.rd_el(), .rd_fuente(), sig)))
  expect_gt(length(sin), 0L)
  expect_false(any(vapply(sin, function(x) isTRUE(x$fragil), TRUE)))
  expect_identical(length(sin), sum(!vapply(todas, function(x) isTRUE(x$fragil), TRUE)))
})

test_that("G3: el pie dice qué entra y el método de la regla del informe", {
  r0 <- .rd_regla(); r0$umbral_puntos <- 0
  n0 <- .resumen_dif_nota(r0)
  expect_match(n0, "^Entran las diferencias marcadas en el informe, con la cifra del grupo y la del total de la pregunta\\.")
  expect_true(endsWith(n0, .sig_texto_metodo(r0)))
  expect_match(.resumen_dif_nota(r0, recortada = TRUE), "Se muestran las preguntas con más diferencia de cada capítulo.", fixed = TRUE)
  expect_match(n0, "Cada grupo se compara con el resto de los casos.", fixed = TRUE)
  r <- .rd_regla(); r$umbral_puntos <- 10
  n <- .resumen_dif_nota(r)
  # El umbral se mide frente al resto, no entre las dos barras (grupo y total): el pie lo dice.
  expect_match(n, "Cada grupo se compara con el resto de los casos y la diferencia es de al menos 10 puntos.", fixed = TRUE)
  expect_true(endsWith(n, "Rao-Scott por aula, p < 0.05 con corrección de Benjamini-Hochberg."))
  expect_false(grepl("[;—·«»]", n))
  expect_identical(.rd_modelo(.rd_el())$nota, .resumen_dif_nota(.rd_regla()))
})

.rd_ppt <- function(plan) {
  out <- tempfile(fileext = ".pptx")
  old <- options(prosecnur.sig_informe = .rd_sig()); on.exit(options(old), add = TRUE)
  avisos <- character(0)
  withCallingHandlers(suppressWarnings(reporte_ppt_plan(data = .rd_base(), instrumento = .rd_inst(), plan = plan, path_ppt = out,
                                                        mensajes_progreso = FALSE)),
                      message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  list(out = out, avisos = avisos)
}
.rd_slide_xml <- function(out, k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))

test_that("G3: la lámina nativa dibuja una fila por diferencia con dos barras y sus cifras, sin triángulos ni naranja", {
  skip_if_not_installed("officer")
  plan <- list(a = p_slide_resumen_diferencias(capitulos = .rd_capitulos(), titulo = "¿En qué se diferencian los grupos?",
                                               etiqueta = "Resumen de diferencias", base = "Base: 400 casos.",
                                               rotulos = list(area = "Área", niv = "Nivel", sexo = "Sexo", gen = "Generación")))
  r <- .rd_ppt(plan)
  espec <- .rd_modelo(plan$a$slots$plot)
  n_dif <- length(.rd_difs(espec))
  xml <- .rd_slide_xml(r$out, 1L)
  sp <- xml2::xml_find_all(xml, "//p:sp")
  nombres <- xml2::xml_attr(xml2::xml_find_first(sp, "./p:nvSpPr/p:cNvPr"), "name")
  textos <- xml2::xml_text(xml2::xml_find_all(xml, "//a:t"))
  expect_true(all(c("prosecnur:grafico:resumen_diferencias", "resumen:capitulo", "resumen:pregunta", "resumen:grupo",
                    "resumen:barra:grupo", "resumen:barra:total", "resumen:cifra:grupo", "resumen:cifra:total",
                    "resumen:leyenda:grupo", "resumen:leyenda:total", "Nota significancia", "Base lamina") %in%
                    unique(xml2::xml_attr(xml2::xml_find_all(xml, "//p:cNvPr"), "name"))))
  expect_identical(sum(nombres == "resumen:barra:grupo"), n_dif)
  expect_identical(sum(nombres == "resumen:cifra:total"), n_dif)
  # Sin triángulos, pastillas ni la leyenda de los triángulos.
  expect_length(xml2::xml_find_all(xml, "//a:prstGeom[@prst='triangle']"), 0L)
  expect_false(any(grepl("^diferencia:|^leyenda:(mayor|menor|99|95)$|^resumen:celda", nombres)))
  expect_false(any(grepl("[▲▼△▽]", textos)))
  expect_false(any(c("Mayor que el resto", "Menor que el resto") %in% textos))
  # Ningún naranja en la lámina; la barra del grupo en azul marino y la del total en gris.
  colores <- toupper(xml2::xml_attr(xml2::xml_find_all(xml, "//a:srgbClr"), "val"))
  naranjas <- toupper(sub("^#", "", c(.std_color("naranja_bottom_two_box"), .std_color("naranja_bottom_two_box_texto"))))
  expect_false(any(colores %in% naranjas))
  relleno <- function(nm) unique(toupper(xml2::xml_attr(xml2::xml_find_all(sp[nombres == nm], "./p:spPr/a:solidFill/a:srgbClr"), "val")))
  expect_identical(relleno("resumen:barra:grupo"), toupper(sub("^#", "", .std_color("azul"))))
  expect_identical(relleno("resumen:barra:total"), toupper(sub("^#", "", .std_color("tarjeta_total"))))
  # Cada fila con las cifras del informe; el pie dice la regla y la base.
  d1 <- .rd_difs(espec)[[1]]
  expect_true(all(c(.tarjetas_pct(d1$p_grupo), .tarjetas_pct(d1$p_total), "Dice mucho", "Área: Economía y Finanzas",
                    "CAPÍTULO UNO", "Base: 400 casos.") %in% textos))
  expect_true(any(startsWith(textos, "Entran las diferencias")))
  # Todo dentro de la lámina de 13.333 × 7.5 in.
  off <- xml2::xml_find_all(xml, "//p:grpSp/p:sp/p:spPr/a:xfrm")
  der <- vapply(off, function(x) (as.numeric(xml2::xml_attr(xml2::xml_child(x, "a:off"), "x")) + as.numeric(xml2::xml_attr(xml2::xml_child(x, "a:ext"), "cx"))) / 914400, 0)
  abajo <- vapply(off, function(x) (as.numeric(xml2::xml_attr(xml2::xml_child(x, "a:off"), "y")) + as.numeric(xml2::xml_attr(xml2::xml_child(x, "a:ext"), "cy"))) / 914400, 0)
  expect_true(all(der <= 13.333 + 1e-6) && all(abajo <= 7.5 + 1e-6))
})

.rd_espec_sintetica <- function(n_por_cap) {
  caps <- lapply(seq_along(n_por_cap), function(i) list(titulo = paste("Capítulo", i), filas = lapply(seq_len(n_por_cap[i]), function(j)
    list(pregunta = sprintf("Pregunta %d.%d", i, j), cruce = "a", cruce_rotulo = "Área", grupo = "Economía y Finanzas", codigo = "1",
         p_grupo = 60 + j, p_total = 40, dir = "up", fragil = FALSE, var = "q", fila = "Sí"))))
  list(tipo = "resumen_diferencias", diferencias = caps, nota = .resumen_dif_nota(.rd_regla()), n = 400, publico = "casos")
}
.rd_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))

test_that("G3: si no caben, las filas siguen en otra lámina con el mismo título y el capítulo repite su rótulo", {
  skip_if_not_installed("officer")
  espec <- .rd_espec_sintetica(c(3, 9, 4))
  doc <- .rd_doc(); n0 <- length(doc)
  o <- suppressMessages(.lam_laminas_resumen_diferencias(doc, espec, "¿En qué se diferencian?", ante = "Resumen de diferencias",
                                                          base = "Base: 400 casos.", folio = 3L))
  expect_gt(o$partes, 1L)
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  tx <- lapply(n0 + seq_len(o$partes), function(k) xml2::xml_text(xml2::xml_find_all(.rd_slide_xml(out, k), "//a:t")))
  expect_true(all(vapply(tx, function(t) "¿En qué se diferencian?" %in% t && !any(grepl("(cont.)", t, fixed = TRUE)), TRUE)))
  preg <- unlist(lapply(tx, function(t) grep("^Pregunta", t, value = TRUE)))
  expect_identical(sort(preg), sort(unlist(lapply(espec$diferencias, function(c) vapply(c$filas, `[[`, "", "pregunta")))))
  # Un capítulo partido repite su rótulo en la lámina siguiente.
  caps <- lapply(tx, function(t) grep("^CAPÍTULO", t, value = TRUE))
  for (q in seq_along(tx)[-1]) {
    primera <- grep("^Pregunta", tx[[q]], value = TRUE)[1]
    expect_true(sprintf("CAPÍTULO %s", sub("^Pregunta ([0-9]+)\\..*$", "\\1", primera)) %in% caps[[q]])
  }
  expect_true(all(vapply(tx, function(t) all(c("Base: 400 casos.", "Grupo", "Total de la pregunta") %in% t), TRUE)))
})

test_that("G3: sin ninguna diferencia marcada la lámina no se dibuja y avisa", {
  skip_if_not_installed("officer")
  espec <- .rd_espec_sintetica(integer(0))
  doc <- .rd_doc(); n0 <- length(doc)
  avisos <- character(0)
  local_mocked_bindings(.pulso_aviso = function(m, ...) { avisos <<- c(avisos, m); invisible(TRUE) })
  o <- .lam_laminas_resumen_diferencias(doc, espec, "¿En qué se diferencian?", base = "Base: 400 casos.", folio = 3L)
  expect_identical(o$partes, 0L)
  expect_identical(length(o$doc), n0)
  expect_true(any(grepl("la lámina no se dibuja", avisos, fixed = TRUE)))
})

test_that("G3: en el motor, un resumen sin diferencias marcadas no agrega lámina y las demás siguen", {
  skip_if_not_installed("officer")
  plan <- list(a = p_slide_resumen_diferencias(capitulos = list(list(titulo = "Uno", filas = list(list(var = "q", fila = "Mucho", rotulo = "Dice mucho")))),
                                               titulo = "¿En qué se diferencian?", cruces = list("sexo"), rotulos = list(sexo = "Sexo")),
               b = p_slide_texto(titulo = "Otra lámina", texto = "Texto"))
  expect_length(.rd_difs(.rd_modelo(plan$a$slots$plot)), 0L)
  r <- .rd_ppt(plan)
  expect_identical(length(officer::read_pptx(r$out)), 1L)
  expect_true(any(grepl("Resumen de diferencias: ninguna pregunta del informe muestra diferencias entre grupos con la regla del informe; la lámina no se dibuja.",
                        r$avisos, fixed = TRUE)))
})

test_that("G3: el Word dice lo mismo, en la tabla «Diferencias entre grupos» con la regla al pie", {
  espec <- .rd_modelo(.rd_el())
  g <- .resumen_dif_word_ggplot(espec)
  expect_true(is.finite(attr(g, "alto_word")) && attr(g, "alto_word") > 0.5)
  et <- unlist(lapply(ggplot2::ggplot_build(g)$data, function(d) if ("label" %in% names(d)) as.character(d$label)))
  d1 <- .rd_difs(espec)[[1]]
  expect_true(all(c("Diferencias entre grupos", "Grupo", "Total", "CAPÍTULO UNO", "Dice mucho", "Área: Economía y Finanzas",
                    .tarjetas_pct(d1$p_grupo), .tarjetas_pct(d1$p_total)) %in% et))
  expect_true(any(startsWith(et, "Entran las diferencias")))
  expect_false(any(grepl("[▲▼△▽]", et)))
  expect_equal(ggplot2::ggplot_build(g)$layout$panel_params[[1]]$x.range, c(0, .std_word("pagina", "ancho_util")))
  # Sin diferencias, el respaldo dice por qué está vacío.
  vacio <- .resumen_dif_ggplot(.rd_espec_sintetica(integer(0)))
  expect_true(.LAM_RESUMEN_VACIO %in% unlist(lapply(ggplot2::ggplot_build(vacio)$data, function(d) as.character(d$label))))
})

# ---- H3 del checklist de usabilidad del editor (2026-11-05) -----------------------------------------------------------

test_that("H3: un solo capítulo manual escrito por el editor llega como lista de uno y la tabla lo dibuja", {
  s <- jsonlite::fromJSON('{"id":"r1","tipo":"p_slide_resumen_diferencias","payload":{"seleccion":"manual","capitulos":[{"titulo":"Capítulo uno","filas":[{"var":"t","fila":"Sí","rotulo":"Trabaja"}]}]}}',
                          simplifyVector = FALSE)
  el <- .mini_rebuild_slide(s)$slots$plot
  expect_length(el$capitulos, 1L)
  e <- .rd_modelo(el)
  expect_length(e$capitulos, 1L)
  expect_identical(e$capitulos[[1]]$titulo, "Capítulo uno")
  expect_length(e$capitulos[[1]]$filas, 1L)
})

test_that("H3: sin filas completas el aviso habla en lenguaje de analista", {
  avisos <- character(0)
  local_mocked_bindings(.pulso_aviso = function(m, ...) { avisos <<- c(avisos, m); invisible(TRUE) })
  el <- p_slide_resumen_diferencias(capitulos = list(list(titulo = "Vacío", filas = list(list(var = "no_existe", fila = "Sí")))))$slots$plot
  .resumen_dif_modelo(el, .rd_fuente(), .rd_sig())
  expect_true("Resumen de diferencias: escribe al menos un capítulo con una fila completa, o elige que las proponga el motor." %in% avisos)
  expect_false(any(grepl("`|seleccion = |declara `capitulos`", avisos)))
})
