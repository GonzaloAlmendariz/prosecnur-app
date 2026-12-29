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
