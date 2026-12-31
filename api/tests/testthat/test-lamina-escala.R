# ADR 0093 (N1) — el bloque de escala ocupa las posiciones del recetario
# (láminas 216, 221 y 222) y se parte como él.

.niv_esc <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo",
              t4 = "Totalmente de acuerdo", t5 = "SIN INF")
.espec_bateria <- function(n_filas = 11, base = 51) {
  set.seed(n_filas)
  d <- do.call(rbind, lapply(seq_len(n_filas), function(k) {
    c3 <- sample(10:25, 1); c4 <- base - c3 - sample(0:2, 1); resto <- base - c3 - c4
    data.frame(item = sprintf("p%02d", k), rotulo = sprintf("Competencia %d", k), N = base,
               t1 = 0, t2 = resto, t3 = c3, t4 = c4, t5 = 0)
  }))
  d[paste0("t", 1:5)] <- d[paste0("t", 1:5)] / d$N
  preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_esc, var_etiqueta_categoria = "rotulo",
                  colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_esc)),
                  barra_extra_preset = "top2box", top2box_labels = .niv_esc[3:4])
}
.formas <- function(doc, nombre) {
  x <- doc$slide$get_slide(doc$cursor)$get()
  sp <- xml2::xml_find_all(x, sprintf("//p:grpSp[p:nvGrpSpPr/p:cNvPr[@name='prosecnur:grafico:escala']]/p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre))
  off <- xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:off"); ext <- xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:ext")
  data.frame(x = as.numeric(xml2::xml_attr(off, "x")) / 914400, y = as.numeric(xml2::xml_attr(off, "y")) / 914400,
             w = as.numeric(xml2::xml_attr(ext, "cx")) / 914400, texto = xml2::xml_text(sp))
}
.doc_vacio <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))

test_that("once afirmaciones se parten en dos láminas de 5 y 6, como 221 y 222", {
  e <- .espec_bateria(11)
  partes <- .lam_escala_partes(e, .lam_escala_premisas(e))
  expect_length(partes, 2L)
  expect_equal(vapply(partes, length, 0L), c(5L, 6L))
  # partir conserva las filas y su orden
  expect_identical(unlist(lapply(partes, function(p) vapply(p, function(q) q$filas[[1]]$i, 0L))), e$orden$aplicado)
})

test_that("la batería ocupa las columnas del estándar: barra desde su inicio hasta 11.4 in y Top Two Box en 11.5 in (G13, medido sobre Contabilidad)", {
  e <- .espec_bateria(5)
  o <- .lam_laminas_escala(.doc_vacio(), e, "Competencias", ante = "Perfil de egreso", base = "Base: 51 docentes", folio = 221)
  expect_identical(o$partes, 1L)
  seg <- .formas(o$doc, "segmento")
  inicio <- tapply(seg$x, round(seg$y, 3), min); fin <- tapply(seg$x + seg$w, round(seg$y, 3), max)
  expect_true(all(abs(inicio - .lam_inicio_corto()) < 0.01))   # afirmaciones cortas: el inicio corto (lamina_inicio.R)
  expect_true(all(abs(fin - 11.4) < 0.01))   # G13 (Gabriela, 2026-10-28): «más largas las barras»
  box <- .formas(o$doc, "box:cifra")
  expect_true(all(abs(box$x - 11.5) < 0.01))   # G13: como Contabilidad (barra hasta 11,4; cifra centrada en 12,25 in)
  # El rótulo no se mete sobre la barra (Gonzalo, 2026-10-28): su tinta arranca >= 0,25 in después del fin de la barra.
  rot <- .formas(o$doc, "box:rotulo")
  tinta <- .lam_ancho_tinta(rot$texto[1], .std_pt("rotulo_top_two_box"), TRUE)
  expect_gte(rot$x[1] + rot$w[1] / 2 - tinta / 2 - max(fin), 0.25)
  expect_identical(box$texto, unname(e$box$cifras[e$orden$aplicado]))
  # Una batería de un solo público va sin filetes entre premisas (Gonzalo, 2026-10-14: «en el caso que todas las
  # barras sean de un público es mejor no agregar líneas grises dividiéndolas»); con actores sí los lleva.
  expect_equal(nrow(.formas(o$doc, "filete")), 0L)
})

test_that("con base menor que 30 y «Respuestas por público» encendido, cada Top Two Box dice sus casos; apagado no", {
  e <- .espec_bateria(4, base = 15)
  apagado <- .lam_laminas_escala(.doc_vacio(), e, "Gestores", base = "Base: 15 administrativos")
  expect_equal(nrow(.formas(apagado$doc, "box:casos")), 0L)
  e$mostrar_respuestas <- TRUE
  o <- .lam_laminas_escala(.doc_vacio(), e, "Gestores", base = "Base: 15 administrativos")
  casos <- .formas(o$doc, "box:casos")
  expect_equal(nrow(casos), 4L)
  expect_match(casos$texto, "^[0-9]+ de 15$")
})

test_that("una afirmación con un público encabeza la lámina y la barra ocupa el ancho (216)", {
  .escala_sola_apilada()
  e <- .espec_bateria(1, base = 172)
  e$filas$grupo_id <- "Estudiantes"; e$filas$grupo_titulo <- "Existen mecanismos periódicos"; e$filas$rotulo <- "Estudiantes"
  e$mostrar_respuestas <- TRUE   # N3b: «N respuestas» es opcional (apagado por defecto)
  o <- .lam_laminas_escala(.doc_vacio(), e, "Gestión", ante = "Cuerpo académico", base = "Base: 172 estudiantes", folio = 216)
  seg <- .formas(o$doc, "segmento")
  L <- .std_geom("likert")
  expect_lt(abs(min(seg$x) - (L$x_premisa + 1.75)), 0.01)
  expect_lt(abs(max(seg$x + seg$w) - (L$x_top_two_box - 0.1)), 0.01)   # G13: la columna se acercó; la barra no se acorta
  expect_identical(.formas(o$doc, "pregunta")$texto, "Existen mecanismos periódicos")
  expect_identical(.formas(o$doc, "respuestas")$texto, "172 respuestas")
})

test_that("título, antetítulo, base y folio salen del estándar", {
  e <- .espec_bateria(3)
  o <- .lam_laminas_escala(.doc_vacio(), e, "Título", ante = "Antetítulo", base = "Base: 51", folio = 7)
  x <- o$doc$slide$get_slide(o$doc$cursor)$get()
  txt <- function(n) xml2::xml_text(xml2::xml_find_first(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  expect_identical(txt("Antetitulo lamina"), "ANTETÍTULO")
  expect_identical(txt("Titulo lamina"), "Título")
  expect_identical(txt("Base lamina"), "Base: 51")
  expect_identical(txt("Folio lamina"), "7")
  sz <- xml2::xml_attr(xml2::xml_find_first(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='Titulo lamina']]//a:rPr"), "sz")
  expect_identical(sz, as.character(.std_pt("titulo") * 100))
})

# ---- verificador de N1 ------------------------------------------------------

.plan_ruta_real <- function(meta = list(), con_texto = TRUE) {
  dat <- data.frame(p1 = c(rep("Totalmente en desacuerdo", 4), rep("En desacuerdo", 10), rep("De acuerdo", 40),
                           rep("Totalmente de acuerdo", 46)), stringsAsFactors = FALSE)
  niveles <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo")
  inst <- list(survey = data.frame(name = "p1", type = "select_one esc", list_name = "esc", label = "Pregunta", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "esc", name = niveles, label = niveles, stringsAsFactors = FALSE), orders_list = NULL)
  plan <- list(diapo_002 = p_slide_1_grafico(grafico = p_barras_apiladas("p1"), titulo = "Lámina", meta = meta))
  if (con_texto) plan <- c(list(diapo_001 = p_slide_texto(titulo = "Antes", texto = "Una lámina previa")), plan)
  list(dat = dat, inst = inst, plan = plan)
}

test_that("en la ruta real el folio es la posición de la lámina en el mazo", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  x <- .plan_ruta_real()
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = x$dat, instrumento = x$inst, plan = x$plan,
    presets = p_presets(barras_apiladas = .PRESETS_DEFAULT_PULSO$barras_apiladas), path_ppt = out, mensajes_progreso = FALSE)))
  doc <- officer::read_pptx(out)
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc))))
  folio <- xml2::xml_text(xml2::xml_find_first(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='Folio lamina']]"))
  expect_identical(folio, as.character(length(doc)))
})

test_that("actores, fila Total y Bottom Two Box ya son nativos; la ruta anterior se pide con motor_nativo = FALSE", {
  e <- .espec_bateria(3)
  p <- ggplot2::ggplot()
  for (mod in list(function(x) x, function(x) { x$box2 <- list(unidades = c(1, 2, 3)); x },
                   function(x) { x$filas$es_total[1] <- TRUE; x }, function(x) { x$filas$grupo_id <- c("P1", "P1", "P2"); x })) {
    attr(p, "pulso_espec") <- mod(e)
    expect_true(.lam_compositor_aplica(p))
  }
  attr(p, "pulso_espec") <- e
  expect_false(.lam_compositor_aplica(p, list(meta = list(motor_nativo = FALSE))))
})

test_that("con fila Total y Bottom Two Box las filas van bajo la pregunta, la Total primera y con su filete (lámina 77)", {
  d <- data.frame(item = c("doc", "est"), actor = c("Docentes", "Estudiantes"), N = c(52, 172),
                  t1 = c(0, 6), t2 = c(2, 18), t3 = c(29, 34), t4 = c(54, 19), t5 = c(15, 23))
  d[paste0("t", 1:5)] <- d[paste0("t", 1:5)] / 100
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_esc, var_etiqueta_categoria = "actor",
                       colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_esc)),
                       barra_extra_preset = "top2box", top2box_labels = .niv_esc[3:4],
                       columna_bottom2box = TRUE, bottom2box_labels = .niv_esc[1:2], fila_total = TRUE)
  e$pregunta <- "La Unidad cuenta con servicios de tutoría académica"
  o <- .lam_laminas_escala(.doc_vacio(), e, "Servicios de tutoría", ante = "Escalas", base = "Base: 52 docentes y 172 estudiantes", folio = 77)
  expect_identical(o$partes, 1L)
  actores <- .formas(o$doc, "actor")
  expect_identical(actores$texto[order(actores$y)], c("Total", "Docentes", "Estudiantes"))
  expect_equal(nrow(.formas(o$doc, "filete:total")), 1L)
  expect_identical(.formas(o$doc, "box2:rotulo")$texto, "BOTTOM TWO BOX")   # G20: el rótulo de la lámina va en mayúsculas
  b2 <- .formas(o$doc, "box2:cifra"); b2 <- b2$texto[order(b2$y)]
  expect_identical(b2, unname(e$box2$cifras[e$orden$aplicado]))
  expect_identical(.formas(o$doc, "pregunta")$texto, "La Unidad cuenta con servicios de tutoría académica")
})

test_that("el graficador deja el orden declarado (un cruce no se reordena) y la batería se ordena aparte", {
  skip_if_not_installed("cowplot")
  d <- data.frame(categoria = c("Quinto", "Sexto", "Séptimo"), N = 100L,
                  t1 = c(.3, .1, .2), t2 = c(.2, .1, .2), t3 = c(.3, .4, .3), t4 = c(.2, .4, .3))
  g <- suppressMessages(suppressWarnings(graficar_barras_apiladas(
    data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = paste0("t", 1:4),
    etiquetas_grupos = c(t1 = "TD", t2 = "D", t3 = "A", t4 = "TA"), exportar = "rplot", usar_canvas = TRUE,
    ancho = 12.5, alto = 4.6, mostrar_barra_extra = TRUE, barra_extra_preset = "top2box", top2box_labels = c("A", "TA"))))
  e <- attr(g, "pulso_espec")
  expect_identical(e$orden$criterio, "declarado")
  expect_identical(e$filas$id[e$orden$aplicado], c("Quinto", "Sexto", "Séptimo"))
  o <- .espec_ordenar_por_box(e)
  expect_identical(o$filas$id[o$orden$aplicado], c("Sexto", "Séptimo", "Quinto"))   # 80, 60, 50
})

# ---- verificador de N2 ------------------------------------------------------

.fondo_max <- function(doc, k) {
  x <- doc$slide$get_slide(k)$get()
  sp <- xml2::xml_find_all(x, "//p:grpSp[starts-with(p:nvGrpSpPr/p:cNvPr/@name, 'prosecnur:grafico')]/p:sp")
  off <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:off"), "y"))
  ext <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:ext"), "cy"))
  max((off + ext) / 914400)
}
.textos <- function(doc, k, nombre) {
  x <- doc$slide$get_slide(k)$get()
  xml2::xml_text(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre)))
}

test_that("una fila Total con diez grupos y Bottom Two Box se parte, repite la Total y nada sale de la zona de datos", {
  set.seed(10)
  d <- do.call(rbind, lapply(1:10, function(k) {
    p <- stats::runif(5, 0.05, 1); p <- p / sum(p)
    data.frame(item = sprintf("g%02d", k), actor = sprintf("Grupo %02d", k), N = 50, t1 = p[1], t2 = p[2], t3 = p[3], t4 = p[4], t5 = p[5])
  }))
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_esc, var_etiqueta_categoria = "actor",
                       colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_esc)), barra_extra_preset = "top2box",
                       top2box_labels = .niv_esc[3:4], columna_bottom2box = TRUE, bottom2box_labels = .niv_esc[1:2], fila_total = TRUE)
  # K12b: la partición se avisa (lamina_avisos_lineas.R); se espera aquí para que no escape a la salida del test.
  # Con el medidor de tinta real (3279a5fb4) sale en 4 partes (Total más 3, 3, 2 y 2 grupos); con la cuenta por caracteres, 3.
  expect_message(o <- .lam_laminas_escala(.doc_vacio(), e, "Grupos", base = "Base", folio = 1), "salió en 4 partes", fixed = TRUE)
  expect_gt(o$partes, 1L)
  n0 <- length(o$doc) - o$partes
  vistos <- character(0)
  for (k in seq_len(o$partes)) {
    expect_lte(.fondo_max(o$doc, n0 + k), .std_geom("base_y") - 0.05)
    act <- .textos(o$doc, n0 + k, "actor")
    expect_identical(act[1], "Total")
    vistos <- c(vistos, act[-1])
  }
  expect_setequal(vistos, sprintf("Grupo %02d", 1:10))   # ningún grupo se pierde ni se repite
  expect_false(any(duplicated(vistos)))
  # partes parejas, como el corte del recetario
  por_parte <- vapply(seq_len(o$partes), function(k) length(.textos(o$doc, n0 + k, "actor")) - 1L, 0L)
  expect_lte(max(por_parte) - min(por_parte), 1L)
})

test_that("con actores y Bottom Two Box cada premisa conserva su título", {
  d <- data.frame(item = c("a1", "a2", "b1", "b2"), actor = c("Alumnos", "Docentes", "Alumnos", "Docentes"),
                  grupo = c("P1", "P1", "P2", "P2"), titulo = c("Premisa uno larga", "Premisa uno larga", "Premisa dos larga", "Premisa dos larga"),
                  N = 100, t1 = .1, t2 = .1, t3 = .4, t4 = .3, t5 = .1)
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_esc, var_etiqueta_categoria = "actor", var_grupo_id = "grupo",
                       var_grupo_titulo = "titulo", colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_esc)),
                       barra_extra_preset = "top2box", top2box_labels = .niv_esc[3:4], columna_bottom2box = TRUE, bottom2box_labels = .niv_esc[1:2])
  o <- .lam_laminas_escala(.doc_vacio(), e, "Premisas", base = "Base", folio = 1)
  # Sin fila Total la Bottom Two Box no cambia la composición (F-d): la premisa encabeza su bloque de actores como sin
  # ella, y los actores conservan su nombre.
  textos <- unlist(lapply(seq_len(o$partes), function(k) .textos(o$doc, length(o$doc) - o$partes + k, "premisa")))
  expect_setequal(textos, c("Premisa uno larga", "Premisa dos larga"))
  actores <- unlist(lapply(seq_len(o$partes), function(k) .textos(o$doc, length(o$doc) - o$partes + k, "actor")))
  expect_identical(sort(actores), sort(c("Alumnos", "Docentes", "Alumnos", "Docentes")))
})

test_that("un solo tema de varios públicos lleva el tema arriba y la barra desde la columna del tema (2026-10-14)", {
  d <- data.frame(item = c("a1", "a2", "a3"), actor = c("Docentes", "Estudiantes", "Estudiantes 2018"),
                  grupo = "P1", titulo = "Servicios de tutoría", N = 100, t1 = .1, t2 = .1, t3 = .4, t4 = .3, t5 = .1)
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), .niv_esc, var_etiqueta_categoria = "actor", var_grupo_id = "grupo",
                       var_grupo_titulo = "titulo", colores_grupos = as.list(setNames(.std_paleta("likert"), .niv_esc)),
                       barra_extra_preset = "top2box", top2box_labels = .niv_esc[3:4])
  o <- .lam_laminas_escala(.doc_vacio(), e, "Un tema", base = "Base", folio = 1)
  L <- .std_geom("likert")
  tema <- .formas(o$doc, "premisa"); barra_y <- min(.formas(o$doc, "actor")$y)
  expect_identical(tema$texto, "Servicios de tutoría")
  expect_lt(tema$y, barra_y)                                                   # encabezado, sobre la primera fila
  act <- .formas(o$doc, "actor")
  expect_equal(min(act$x), L$x_premisa, tolerance = 0.01)                      # los públicos toman la columna del tema
  expect_lt(max(act$x + act$w), L$x_barra)                                     # y la barra arranca antes que con varios temas
})
