# Radar con tabla (lámina 90 del recetario, ADR 0093, N6): el radar sigue en ggplot, con la geometría del recetario,
# y la lámina, la leyenda y la tabla de PowerPoint son nativas. Desde el 2026-12-22 la tabla lleva una franja de color por
# público y la leyenda va centrada debajo (lamina_radar_tabla_franja.R).

.rd_comp <- c("Estados financieros", "Auditoría", "Costos y presupuestos", "Finanzas", "Tributación", "Visión empresarial")
.rd_datos <- function() {
  v <- list(Docentes = c(98, 96, 92, 96, 94, 92), Estudiantes = c(96, 91, 94, 95, 96, 94), Egresados = c(98, 98, 94, 93, 98, 95))
  do.call(rbind, lapply(names(v), function(g) data.frame(eje = .rd_comp, grupo = g, valor = v[[g]])))
}
.rd_espec <- function(d = .rd_datos(), ...) {
  attr(suppressWarnings(graficar_radar(d, escala_valor = "proporcion_100", usar_canvas = TRUE, mostrar_tabla_derecha = TRUE, ...)), "pulso_espec")
}
.rd_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.rd_xml <- function(doc) { out <- tempfile(fileext = ".pptx"); print(doc, target = out); xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc)))) }

test_that("la espec del radar trae ejes, series, piso, anillos y las cifras de la tabla con el redondeo de la casa", {
  d <- .rd_datos(); d$valor[d$eje == "Finanzas" & d$grupo == "Egresados"] <- 92.5
  e <- .rd_espec(d, titulo_tabla = "Competencia")
  expect_identical(e$tipo, "radar"); expect_identical(e$ejes, .rd_comp); expect_identical(e$grupos, c("Docentes", "Estudiantes", "Egresados"))
  # El eje sigue a los datos (graficos_radar_rango.R): de 91 a 98 % va de cinco en cinco, de 85 a 100.
  expect_equal(e$lo, 85); expect_equal(e$anillos, c(90, 95, 100))
  expect_identical(e$cifras["Finanzas", "Egresados"], "93%")                     # el 0.5 sube
  expect_identical(e$encabezado, "Competencia"); expect_true(e$con_tabla)
  expect_identical(.rd_espec()$encabezado, "Indicador")                          # el «Top 2 Box» de fábrica no nombra la columna
  expect_false(attr(suppressWarnings(graficar_radar(.rd_datos(), escala_valor = "proporcion_100")), "pulso_espec")$con_tabla)
})

test_that("la lámina 90 lleva el radar a la izquierda y la tabla nativa, con una franja por público y la leyenda debajo", {
  e <- .rd_espec(titulo_tabla = "Competencia")
  expect_true(.lam_radar_cabe(e))
  o <- .lam_laminas_radar(.rd_doc(), e, "Formulación del perfil de egreso", ante = "Radar con tabla", folio = 90, base = "Base: 51 docentes")
  xml <- .rd_xml(o$doc)
  tbl <- xml2::xml_find_all(xml, "//a:tbl")
  expect_length(tbl, 1L)
  # Sin fila de encabezado: el público se reconoce por el color de su franja y su nombre va una vez, en la leyenda.
  celdas <- xml2::xml_text(xml2::xml_find_all(tbl, ".//a:tc"))
  expect_identical(celdas[1:4], c("Estados financieros", "98%", "96%", "98%"))
  f <- .lam_geom_formas(xml); lugar <- .lam_radar_tabla_lugar(e); fin <- lugar$x + sum(lugar$ws)
  off <- xml2::xml_find_first(xml, "//p:graphicFrame[.//a:tbl]/p:xfrm/a:off")
  expect_equal(as.numeric(xml2::xml_attr(off, "x")) / 914400, lugar$x, tolerance = 0.01)                     # al margen derecho
  franjas <- f[f$nombre == "radar:franja", ]
  expect_equal(nrow(franjas), 3L)
  colores <- xml2::xml_attr(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='radar:franja']]/p:spPr/a:solidFill/a:srgbClr"), "val")
  expect_identical(toupper(colores), toupper(sub("^#", "", unname(unlist(e$colores)))))
  # Gonzalo, 2026-12-22: "la leyenda se debe ajustar al gráfico y estar centrada y puede estar en dos filas".
  ley <- f[f$nombre %in% c("leyenda:texto", "leyenda:muestra"), ]
  expect_identical(xml2::xml_text(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='leyenda:texto']]")), c("Docentes", "Estudiantes", "Egresados"))
  expect_gte(min(ley$x), lugar$x - 0.01); expect_lte(max(ley$x + ley$w), fin + 0.05)
  y_tabla <- as.numeric(xml2::xml_attr(off, "y")) / 914400 + nrow(e$cifras) * as.numeric(xml2::xml_attr(xml2::xml_find_first(tbl, "./a:tr"), "h")) / 914400
  expect_gt(min(ley$y), y_tabla)
  # El antetítulo queda solo con el capítulo.
  ante <- xml2::xml_text(xml2::xml_find_first(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='Antetitulo lamina']]"))
  expect_match(ante, "RADAR CON TABLA"); expect_no_match(ante, "DOCENTES")
  # Los ejes van en el sentido del reloj desde arriba: el segundo (Auditoría) queda a la derecha del primero.
  gg <- ggplot2::ggplot_build(.lam_radar_gg(e))
  txt <- gg$data[[4]]; txt$label <- gsub("\n", " ", txt$label)   # los ejes van enteros, partidos por palabras
  expect_gt(txt$x[txt$label == "Auditoría"], txt$x[txt$label == "Estados financieros"])
  expect_lt(txt$x[txt$label == "Visión empresarial"], 0)
})

test_that("la leyenda bajo la tabla pasa a dos filas centradas cuando los nombres no caben en una", {
  d <- do.call(rbind, lapply(seq_len(5), function(j) data.frame(eje = .rd_comp, grupo = c("Docentes", "Estudiantes de pregrado", "Estudiantes de posgrado",
    "Egresados de los últimos años", "Grupos de interés")[j], valor = c(98, 96, 92, 96, 94, 92) - j)))
  e <- .rd_espec(d); lugar <- .lam_radar_tabla_lugar(e); expect_identical(lugar$filas_leyenda, 2L)
  f <- .lam_geom_formas(.rd_xml(.lam_laminas_radar(.rd_doc(), e, "Formulación del perfil de egreso", folio = 90)$doc))
  ley <- f[f$nombre %in% c("leyenda:texto", "leyenda:muestra"), ]; tx <- ley[ley$nombre == "leyenda:texto", ]
  expect_length(unique(round(tx$y, 2)), 2L)
  expect_gte(min(ley$x), lugar$x - 0.01); expect_lte(max(ley$x + ley$w), lugar$x + sum(lugar$ws) + 0.05)
  expect_lte(max(ley$y + ley$h), .std_geom("contenido_y1") + 0.05)
})

test_that("la cifra mayor de cada criterio va en negrita, salvo que todas empaten; una sin dato no cuenta", {
  e <- .rd_espec()
  e$cifras[1, ] <- "90%"; e$cifras[2, ] <- c("90%", "90%", "80%"); e$cifras[3, ] <- c("\u2014", "70%", "80%"); e$cifras[4, ] <- c("\u2014", "\u2014", "80%")
  expect_identical(.lam_radar_mayores(e)[1:4], list(integer(0), 1:2, 3L, integer(0)))
  # Lo que cuenta es la cifra que se lee: 86.6 y 87.4 % salen los dos como 87% y empatan.
  d <- .rd_datos(); d$valor[d$eje == "Auditoría"] <- c(86.6, 87.4, 80)
  expect_identical(.lam_radar_mayores(.rd_espec(d))[[2]], 1:2)
})

test_that("lo que no cabe en la lámina del recetario sigue por la ruta anterior", {
  e <- .rd_espec()
  # El radar nativo se adapta (rótulos partidos, letra hasta 9 pt): un rótulo largo ya no saca de la lámina al radar
  # (sí a su tabla al costado); más de 24 ejes, sí.
  e25 <- e; e25$ejes <- paste("Eje", 1:25); expect_false(.lam_radar_cabe(e25))
  # Cuatro columnas no caben a la derecha con los anchos del recetario: la tabla va angosta (lamina_radar_costado.R).
  e4 <- e; e4$grupos <- c(e$grupos, "Autoridades"); expect_false(.lam_radar_recetario_cabe(e4)); expect_true(.lam_radar_cabe(e4))
  e4$con_tabla <- FALSE; expect_true(.lam_radar_cabe(e4))                                 # sin tabla, sí
  # Un eje largo ya no saca al radar: va entero, partido por palabras, y en la tabla en hasta tres líneas.
  el <- e; el$ejes[3] <- "Costos, presupuestos y control de gestión financiera"; expect_true(.lam_radar_cabe(el))
  el$con_tabla <- FALSE; expect_true(.lam_radar_cabe(el))
  expect_false(.lam_compositor_aplica(structure(list(), pulso_espec = e), list(meta = list(motor_nativo = FALSE))))
})

test_that("el radar es de piezas nativas: anillos y series como trazos, rótulos enteros y ninguno pisa a otro", {
  ejes <- c("Herramientas digitales e inteligencia artificial", "Actualización del plan de estudios",
            "Práctica en campo, talleres y laboratorios", "Rubros de alta demanda", "Vinculación docente con la industria",
            "Orientación sobre perfiles profesionales", "Comunicación, liderazgo y habilidades blandas",
            "Gestión de proyectos y finanzas", "Apoyo a la inserción laboral",
            "Becas, créditos educativos y apoyo económico para estudiantes",
            "Movilidad e intercambio con universidades del extranjero", "Idiomas extranjeros con certificación internacional",
            "Investigación formativa y semilleros de investigación", "Infraestructura de aulas, laboratorios y conectividad",
            "Horarios más flexibles para estudiantes que trabajan", "No sabe / Ninguna sugerencia")
  v <- matrix(seq(0.41, 0.02, length.out = 16), 16, 1, dimnames = list(ejes, "Total"))
  e <- list(version = "radar/1", tipo = "radar", ejes = ejes, grupos = "Total", valores = v,
            cifras = matrix(paste0(round(100 * v), "%"), 16, 1, dimnames = dimnames(v)), colores = c(Total = "#0B4F8C"),
            lo = 0, anillos = c(20, 40, 60, 80, 100), encabezado = "Indicador", con_tabla = FALSE)
  titulo <- "Las herramientas digitales dominan las propuestas de mejora de los egresados, según la medición de este año"
  expect_true(.lam_radar_cabe(e, titulo, "¿Qué podría mejorar la carrera?"))
  o <- .lam_laminas_radar(.rd_doc(), e, titulo, sub = "¿Qué podría mejorar la carrera?", folio = 1, base = "Base: 178 egresados")
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  expect_equal(nrow(.lam_contar_no_nativas(out)), 0L)                            # sin rvg ni imágenes
  expect_equal(nrow(.lam_verificar_geometria(out)), 0L)                          # ningún rótulo pisa a otro
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  nm <- xml2::xml_attr(xml2::xml_find_all(xml, "//p:cNvPr"), "name")
  expect_equal(sum(nm == "radar:eje"), 16L); expect_equal(sum(nm == "radar:anillo"), 5L); expect_equal(sum(nm == "radar:serie"), 1L)
  rot <- vapply(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='radar:eje']]"),
                function(n) paste(xml2::xml_text(xml2::xml_find_all(n, ".//a:t")), collapse = " "), "")
  expect_setequal(gsub("\\s+", " ", rot), ejes)                                  # enteros, sin puntos suspensivos
})

test_that("por la ruta real p_radar_tabla sale en la lámina 90 y p_radar, sin tabla, centrado", {
  set.seed(3)
  df <- data.frame(medio = sample(c("web", "radio", "tv", "redes"), 80, TRUE), tipo = sample(c("Docente", "Estudiante"), 80, TRUE),
                   stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("medio", "tipo"), type = c("select_one lst_m", "select_one lst_t"),
                                   list_name = c("lst_m", "lst_t"), label = c("Medio", "Tipo"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("lst_m", 4), rep("lst_t", 2)), name = c("web", "radio", "tv", "redes", "Docente", "Estudiante"),
                                    label = c("Página web", "Radio", "Televisión", "Redes sociales", "Docente", "Estudiante"), stringsAsFactors = FALSE),
               orders_list = NULL)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(a = p_slide_1_grafico(p_radar_tabla(modo = "sm", var = "medio", cruce = "tipo",   # la UI lo trae del preset (graficos_metadata.R)
                                                    overrides = list(mostrar_tabla_derecha = TRUE)), titulo = "Medios"),
                b = p_slide_1_grafico(p_radar(modo = "sm", var = "medio", cruce = "tipo"), titulo = "Medios sin tabla"),
                c = p_slide_1_grafico(p_tabla(modo = "sm", var = "medio", cruce = "tipo"), titulo = "Sólo la tabla")))))
  n <- length(officer::read_pptx(out))
  lam <- lapply(seq_len(n), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
  titulo <- vapply(lam, function(x) paste(xml2::xml_text(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='Titulo lamina']]")), collapse = ""), "")
  es_radar <- vapply(lam, function(x) "prosecnur:grafico:radar" %in% xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"), TRUE)
  a <- which(titulo == "Medios"); b <- which(titulo == "Medios sin tabla")
  expect_length(a, 1L); expect_length(b, 1L)
  expect_true(es_radar[a]); expect_length(xml2::xml_find_all(lam[[a]], "//a:tbl"), 1L)
  expect_true(es_radar[b]); expect_length(xml2::xml_find_all(lam[[b]], "//a:tbl"), 0L)
  expect_equal(sum(es_radar), 2L)                                                        # p_tabla no estrena un radar escondido
})

test_that("el radar de públicos con tabla avisa a la lámina que lleva tabla, con el encabezado del analista", {
  fuente <- function(v) list(data = data.frame(id = seq_along(v), p1 = v, stringsAsFactors = FALSE),
                             inst = list(survey = data.frame(type = c("integer", "select_one lst"), name = c("id", "p1"), label = c("id", "X")),
                                         choices = data.frame(list_name = "lst", name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien"))))
  partes <- list(docentes = fuente(c("3", "4", "4", "1")), estudiantes = fuente(c("3", "1", "2", "4")))
  data_sources <- lapply(partes, `[[`, "data"); instrument_sources <- lapply(partes, `[[`, "inst")
  # Cinco ejes: con menos de 5 criterios el modo publicos dibuja barras (regla de 5 a 8).
  el <- p_radar(modo = "publicos", vars = stats::setNames(rep(list(list("docentes$p1", "estudiantes$p1")), 5L), LETTERS[1:5]),
                corte = "3,4", mostrar_tabla = TRUE, tabla_titulo = "Tema")
  g <- suppressWarnings(suppressMessages(.render_radar_publicos(el)))
  e <- attr(g, "pulso_espec")
  expect_identical(e$tipo, "radar"); expect_true(e$con_tabla); expect_identical(e$encabezado, "Tema")
})

test_that("una serie entera en el piso se dibuja sin tumbar R y la serie única «Total» deja su marca sin leyenda", {
  d <- .rd_datos(); d$valor[d$grupo == "Egresados"] <- 0                        # un grupo sin respuestas
  e <- .rd_espec(d)
  gg <- .lam_radar_gg(e)
  expect_false(any(vapply(gg$layers, function(l) inherits(l$geom, "GeomPolygon"), TRUE)))    # sin polígonos degenerados
  o <- .lam_laminas_radar(.rd_doc(), e, "Con un grupo vacío", folio = 1)
  xml <- .rd_xml(o$doc)                                                         # antes: segfault en C_polygon
  expect_true("prosecnur:grafico:radar" %in% xml2::xml_attr(xml2::xml_find_all(xml, "//p:cNvPr"), "name"))
  t1 <- data.frame(eje = .rd_comp, grupo = "Total", valor = c(98, 96, 92, 96, 94, 92))
  o1 <- .lam_laminas_radar(.rd_doc(), .rd_espec(t1), "Total", folio = 1)
  x1 <- .rd_xml(o1$doc); nm <- xml2::xml_attr(xml2::xml_find_all(x1, "//p:cNvPr"), "name")
  expect_true("prosecnur:grafico:radar" %in% nm); expect_false("leyenda:texto" %in% nm)
})

test_that("el radar de públicos con tabla lleva a la lámina los decimales del analista", {
  fuente <- function(v) list(data = data.frame(id = seq_along(v), p1 = v, stringsAsFactors = FALSE),
                             inst = list(survey = data.frame(type = c("integer", "select_one lst"), name = c("id", "p1"), label = c("id", "X")),
                                         choices = data.frame(list_name = "lst", name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien"))))
  partes <- list(docentes = fuente(c("3", "4", "4", "1", "3", "3", "2")), estudiantes = fuente(c("3", "1", "2", "4", "4", "4")))
  data_sources <- lapply(partes, `[[`, "data"); instrument_sources <- lapply(partes, `[[`, "inst")
  ejes <- stats::setNames(rep(list(list("docentes$p1", "estudiantes$p1")), 5L), LETTERS[1:5])   # 5 criterios: el mínimo del radar
  el <- p_radar_publicos(vars = ejes, corte = "3,4", mostrar_tabla = TRUE, decimales = 1)
  e <- attr(suppressWarnings(suppressMessages(.render_radar_publicos(el))), "pulso_espec")
  expect_match(e$cifras[1, 1], "^[0-9]+\\.[0-9]%$")                            # 71.4 %, no 71 %
})
