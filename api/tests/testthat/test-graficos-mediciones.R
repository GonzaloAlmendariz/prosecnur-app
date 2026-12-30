source("setup-load-all.R")

# Mediciones anteriores y "Resultado por medición" (ADR 0171): graficos_mediciones*.R y lamina_mediciones.R. Cifras inventadas.

.me_escala <- c("Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho")
.me_inst <- function(escala = .me_escala, texto = "Satisfacción con la comunicación", nombre = "p1") {
  k <- length(escala)
  list(survey = data.frame(name = c(nombre, "medios", "publico"), type = c("select_one sat", "select_multiple med", "select_one pub"),
                           list_name = c("sat", "med", "pub"), label = c(texto, "Medios que usa", "Público"), stringsAsFactors = FALSE),
       choices = data.frame(list_name = c(rep("sat", k + 1L), "med", "med", "pub", "pub"), name = c(as.character(seq_len(k)), "99", "a", "b", "1", "2"),
                            label = c(escala, "No sabe", "Correo", "Redes", "Docentes", "Egresados"), stringsAsFactors = FALSE))
}
.me_data <- function(nombre = "p1", v = c("4", "3", "3", "1", "99", "4", "2", "1", "3", NA)) {
  d <- data.frame(x = v, medios.a = c(1, 1, 0, 1, 1, 0, 0, 1, 0, NA), medios.b = c(0, 1, 1, 0, 1, 1, 1, 0, 1, NA),
                  publico = rep(c("1", "2"), each = 5), stringsAsFactors = FALSE)
  names(d)[1] <- nombre; d
}
.me_src <- function() list(data_sources = list(default = .me_data()), inst_sources = list(default = .me_inst()))
.ME_PUB <- list(origen = "variable", variable = "publico", base = "")
.ME_DOC <- "default|publico=1"; .ME_EGR <- "default|publico=2"
.me_informe <- function(anteriores, corte = "3,4", ...) .graficos_informe_normalizar(list(publicos = .ME_PUB, mediciones = c(list(
  rotulo_actual = "2026", preguntas = list(list(id = "q1", variable = "p1", corte = corte)), anteriores = anteriores), list(...))))
.me_med <- function(rotulo, docentes, egresados = NULL, id = paste0("m", rotulo), detalles = NULL) list(
  id = id, rotulo = rotulo, origen = "escrita", detalles = detalles,
  cifras = Filter(Negate(is.null), list(list(pregunta = "q1", publico = .ME_DOC, valor = docentes, n = 100),
                                        if (!is.null(egresados)) list(pregunta = "q1", publico = .ME_EGR, valor = egresados))))
.me_codigo <- function(expr) tryCatch({ expr; "sin error" }, error = function(e) e$code %||% conditionMessage(e))
.me_render <- function(el, informe, src = .me_src()) {
  previa <- .informe_activar(informe); on.exit(options(previa), add = TRUE)
  data_sources <- src$data_sources; instrument_sources <- src$inst_sources
  .render_sintesis_anios(el)
}

test_that("normalizar ordena los años, conserva lo escrito y rechaza lo que no se entiende", {
  x <- .me_informe(list(.me_med("2025", 70), .me_med("2023", 60, 50)))$mediciones
  expect_identical(vapply(x$anteriores, `[[`, "", "rotulo"), c("2023", "2025"))
  expect_equal(x$anteriores[[1]]$cifras[[2]]$valor, 50)
  expect_null(.med_normalizar(list()))
  expect_identical(.me_codigo(.me_informe(list(.me_med("2025", 140)))), "E_MEDICIONES_INVALIDAS")
  expect_identical(.me_codigo(.me_informe(list(.me_med("2026", 40)))), "E_MEDICIONES_INVALIDAS")   # el nombre de la actual
  expect_identical(.me_codigo(.me_informe(list(.me_med("", 40)))), "E_MEDICIONES_INVALIDAS")
  # Las cifras de una pregunta que se quitó de la comparación se van con ella.
  m <- .me_med("2025", 70); m$cifras[[2]] <- list(pregunta = "otra", publico = .ME_DOC, valor = 10)
  expect_length(.me_informe(list(m))$mediciones$anteriores[[1]]$cifras, 1L)
})

test_that("cada público sale de la base o de la categoría, y el total queda apagado", {
  p <- .med_publicos(.me_src(), .ME_PUB)
  expect_identical(vapply(p, `[[`, "", "clave"), c(.ME_DOC, .ME_EGR, "default"))
  expect_identical(vapply(p, `[[`, "", "rotulo"), c("Docentes", "Egresados", "Total"))
  expect_false(.med_publico_visible(p[[3]], NULL)); expect_true(.med_publico_visible(p[[1]], NULL))
  expect_true(.med_publico_visible(p[[3]], list(publicos = list(default = TRUE))))
  # Una base con categorías y otra entera: los cuatro públicos de un estudio con dos bases.
  dos <- .me_src(); dos$data_sources$estudiantes <- .me_data()["p1"]; dos$inst_sources$estudiantes <- .me_inst()
  expect_identical(vapply(.med_publicos(dos, .ME_PUB), `[[`, "", "clave"), c(.ME_DOC, .ME_EGR, "default", "estudiantes"))
  # Una base usada como medición anterior no es un público de la actual.
  expect_identical(vapply(.med_publicos(dos, NULL, "estudiantes"), `[[`, "", "clave"), "default")
})

test_that("el resultado actual es el de la función de los demás gráficos: respuestas válidas como denominador", {
  src <- .me_src(); doc <- .med_datos_de(.med_publicos(src, .ME_PUB)[[1]], src)
  expect_equal(.med_resultado(doc, "p1", c("3", "4")), list(valor = 60, n = 5L))   # "No sabe" cuenta en el denominador
  expect_equal(.med_resultado(doc, "p1", c("3", "4"))$valor, .radar_mb_pct(doc$p1, c("3", "4"))$valor)
  # Opción múltiple: quien marcó alguna, entre quienes respondieron.
  egr <- src$data_sources$default[6:10, ]
  expect_equal(.med_resultado(egr, "medios", "a"), list(valor = 25, n = 4L))
  expect_equal(.med_resultado(egr, "medios", c("a", "b"))$valor, 100)
  w <- doc; w$peso <- c(3, 1, 1, 1, 1)
  expect_equal(.med_resultado(w, "p1", c("3", "4"))$valor, 100 * 5 / 7)
  expect_equal(.med_resultado(w, "p1", c("3", "4"))$n, 5L)   # los casos no se ponderan
})

test_that("otra escala no se compara, otro texto se avisa y el analista decide", {
  q <- list(id = "q1", variable = "p1", corte = "3,4"); act <- .med_preguntas(.me_src())$p1
  expect_identical(sum(act$opciones$sustantiva), 4L)
  expect_true(.med_comparabilidad(q, act)$se_dibuja)
  cinco <- .med_comparabilidad(q, act, list(opciones = 5L))
  expect_identical(cinco$estado, "no_comparable"); expect_false(cinco$se_dibuja); expect_match(cinco$avisos, "5 opciones .* 4 en la actual")
  expect_true(.med_comparabilidad(q, act, list(opciones = 5L, mostrar = TRUE))$se_dibuja)
  texto <- .med_comparabilidad(q, act, list(texto = "Satisfacción con la información"))
  expect_identical(texto$estado, "revisar"); expect_true(texto$se_dibuja)
  # Tildes, mayúsculas y signos no son un cambio de texto.
  expect_identical(.med_comparabilidad(q, act, list(texto = "¿SATISFACCION con la comunicación?"))$estado, "comparable")
  # Una respuesta que se suma y no tiene equivalente deja la suma incompleta.
  falta <- .med_comparabilidad(q, act, NULL, list(list(opciones = list(`3` = 40))))
  expect_identical(falta$estado, "no_comparable"); expect_match(falta$avisos, "Muy satisfecho")
})

test_that("la tabla del gráfico distingue cifra, sin dato y no se compara", {
  inf <- .me_informe(list(.me_med("2023", 74, 55, detalles = list(q1 = list(opciones = 5))), .me_med("2025", 70)))
  t <- .med_tabla("p1", "4,3", .me_src(), inf)
  e <- function(p, m) t$estado[t$publico == p & t$medicion == m]
  expect_identical(c(e("Docentes", "2023"), e("Docentes", "2025"), e("Docentes", "2026")), c("no_se_compara", "cifra", "cifra"))
  expect_identical(e("Egresados", "2025"), "sin_dato")
  expect_true(all(is.na(t$valor[t$estado != "cifra"])))
  expect_identical(levels(t$medicion), c("2023", "2025", "2026"))
  # Lo escrito vale para sus respuestas: con otro corte no hay cifras que comparar.
  expect_identical(.me_codigo(.med_tabla("p1", "4", .me_src(), inf)), "E_MEDICIONES_SIN_DATOS")
  expect_identical(.me_codigo(.med_tabla("medios", "a", .me_src(), inf)), "E_MEDICIONES_PREGUNTA")
  expect_identical(.me_codigo(.med_tabla("medios", "a,b", .me_src(), inf)), "E_MEDICIONES_PREGUNTA")
  expect_identical(.me_codigo(.med_tabla("p1", "3,4", .me_src(), .graficos_informe_normalizar(list(publicos = .ME_PUB)))), "E_MEDICIONES_SIN_DATOS")
})

test_that("una edición no compara sus casos con el público completo de años anteriores", {
  inf <- .me_informe(list(.me_med("2025", 70, 60)))
  inf$edicion <- list(id = "x", rotulo = "X", filtro = list(medios.a = "1"))
  expect_identical(.me_codigo(.med_tabla("p1", "3,4", .me_src(), inf)), "E_MEDICIONES_SIN_DATOS")
  inf$edicion$filtro <- list(publico = "1"); src <- .me_src(); src$data_sources$default <- .me_data()[1:5, ]
  # Con el filtro del propio público la comparación vale (la base conserva una sola categoría con respuestas).
  p <- .med_publicos(.me_src(), .ME_PUB)[[1]]
  expect_true(.med_vale_en_edicion(p, inf$edicion, src))
  expect_false(.med_vale_en_edicion(p, list(filtro = list(medios.a = "1")), src))
})

test_that("leer otra base empareja por texto, guarda solo porcentajes y vuelve a sumar con otras respuestas", {
  previa <- list(sources = list(data_sources = list(default = .me_data("p7", c("1", "2", "2", "4", "3", "1", "1", "2", "4", "4"))),
                                inst_sources = list(default = .me_inst(rev(.me_escala), nombre = "p7"))), origen = "pulso", fuente = "previo.pulso")
  inf <- .me_informe(list()); src <- .me_src()
  e <- .med_emparejar(previa, inf, src)
  expect_identical(e$variable, "publico")
  expect_identical(vapply(e$publicos, `[[`, "", "con"), c(.ME_DOC, .ME_EGR, "default"))
  # Con otro nombre de variable, se reconoce por sus categorías; sin dos que coincidan, no se propone ninguna.
  cand <- .med_variables_publico(previa)
  expect_identical(.med_proponer_variable(cand, c("DOCENTES", "Egresados", "Total")), "publico")
  expect_identical(.med_proponer_variable(cand, c("Docentes", "Familias")), "")
  q <- e$preguntas[[1]]
  expect_identical(q$con, "p7"); expect_match(unlist(q$avisos), "Solo la medición actual tiene casos")   # y nada más
  # La escala iba al revés: el código 1 de antes es el 4 de ahora, porque se empareja por el rótulo.
  expect_identical(vapply(q$opciones, `[[`, "", "con"), c("4", "3", "2", "1", "99"))
  m <- .med_desde_lectura(previa, inf, src, list(), "m1", "2024")
  doc <- Filter(function(c_) c_$publico == .ME_DOC, m$cifras)[[1]]
  expect_identical(doc$n, 5L); expect_equal(doc$opciones[["3"]], 40)
  expect_equal(.med_valor_guardado(doc, "3,4", 0L), 60); expect_equal(.med_valor_guardado(doc, "4", 0L), 20)
  expect_false(any(vapply(m, is.data.frame, TRUE)))
  expect_setequal(names(doc), c("pregunta", "publico", "n", "opciones"))
  # Leer otra vez la medición conserva lo escrito que la base no trae.
  u <- .med_unir(list(cifras = list(list(pregunta = "q1", publico = .ME_DOC, valor = 1), list(pregunta = "q2", publico = .ME_DOC, valor = 33))), m)
  expect_length(u$cifras, length(m$cifras) + 1L); expect_equal(u$cifras[[length(u$cifras)]]$valor, 33)
  # Una pregunta que el analista deja sin pareja no se guarda.
  expect_identical(.me_codigo(.med_desde_lectura(previa, inf, src, list(preguntas = list(q1 = list(variable = ""))), "m1", "2024")), "E_MEDICIONES_LECTURA")
})

test_that("una opción sin equivalente se avisa y una escala distinta queda como no comparable", {
  inst <- .me_inst(c("Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"))
  previa <- list(sources = list(data_sources = list(default = .me_data(v = as.character(c(1:5, 1:5)))), inst_sources = list(default = inst)), origen = "sav", fuente = "x.sav")
  q <- .med_emparejar(previa, .me_informe(list()), .me_src())$preguntas[[1]]
  expect_identical(q$estado, "no_comparable")
  expect_match(paste(q$avisos, collapse = " "), "Ni satisfecho ni insatisfecho")
  expect_identical(vapply(q$opciones, `[[`, "", "con")[3], "")
})

test_that("el gráfico lleva una columna por medición y dice en el pie lo que no se compara", {
  inf <- .me_informe(list(.me_med("2023", 74, 55, detalles = list(q1 = list(opciones = 5))), .me_med("2025", 70)))
  e <- attr(.me_render(p_sintesis_anios("p1", "3,4"), inf), "pulso_espec")
  expect_identical(e$publicos, c("Docentes", "Egresados")); expect_identical(e$casos, c("N = 5", "N = 4"))
  expect_identical(e$pie_mediciones, "N corresponde a 2026. 2023: la escala tenía 5 opciones.")
  expect_identical(attr(.me_render(p_sintesis_anios("p1", "3,4", nota_mediciones = FALSE), inf), "pulso_espec")$pie_mediciones, "")
  expect_identical(attr(.me_render(p_sintesis_anios("p1", "3,4", texto_nota_mediciones = "Otra escala en 2023."), inf), "pulso_espec")$pie_mediciones, "Otra escala en 2023.")
  sin <- attr(.me_render(p_sintesis_anios("p1", "3,4", espacios_vacios = FALSE), inf), "pulso_espec")
  expect_identical(sin$items, c("2025", "2026")); expect_identical(sin$pie_mediciones, "N corresponde a 2026. 2023 no se incluye: la escala tenía 5 opciones.")
  expect_error(p_sintesis_anios("p1", "3,4", filtros = list(publico = "1")), "no admite filtros", class = "pulso_plan_spec_error")
})

test_that("los pocos casos van como los demás de fábrica, y en gris o sin cifra solo si se pide", {
  inf <- .me_informe(list(.me_med("2025", 70, 55)))   # Docentes tiene 5 casos en 2026 y Egresados, 4
  pide <- function(...) attr(.me_render(p_sintesis_anios("p1", "3,4", ...), inf), "pulso_espec")
  fila <- function(e) e$celdas[e$celdas$publico == "Egresados" & e$celdas$actual, ]
  de_fabrica <- pide(casos_minimos = 5); expect_false(any(de_fabrica$celdas$poco)); expect_no_match(de_fabrica$pie_mediciones, "menos de")
  gris <- pide(pocos_casos = "gris", casos_minimos = 5)
  expect_identical(sum(gris$celdas$poco), 1L); expect_true(fila(gris)$poco); expect_identical(fila(gris)$texto, fila(de_fabrica)$texto)
  expect_match(gris$pie_mediciones, "En gris: menos de 5 casos.", fixed = TRUE)
  sin <- pide(pocos_casos = "ocultar", casos_minimos = 5)
  expect_true(is.na(fila(sin)$valor)); expect_identical(fila(sin)$texto, ""); expect_match(sin$pie_mediciones, "Sin cifra: menos de 5 casos.", fixed = TRUE)
  m <- .mq_anios(gris); expect_identical(unlist(m$paneles[[2]]$gris), c("", .std_color("no_sustantivo")))
  expect_error(p_sintesis_anios("p1", "3,4", pocos_casos = "quitar"), "pocos_casos", class = "pulso_plan_spec_error")
})

test_that("la lámina sale en piezas nativas, con las columnas y los textos en su lugar", {
  skip_if_not_installed("officer")
  inf <- .me_informe(list(.me_med("2023", 74, 55, detalles = list(q1 = list(opciones = 5))), .me_med("2025", 70)))
  previa <- .informe_activar(inf); on.exit(options(previa), add = TRUE)
  src <- .me_src(); out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = src$data_sources, instrumento = src$inst_sources, path_ppt = out, mensajes_progreso = FALSE,
    plan = p_plan(slides = list(p_slide_1_grafico(p_sintesis_anios("default$p1", "3,4"), titulo = "Satisfacción"))))))
  x <- xml2::read_xml(.pptx_leer_parte(out, "ppt/slides/slide1.xml"))
  nm <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  expect_identical(sum(nm == "sintesis:columna_actual"), 2L); expect_identical(sum(nm == "sintesis:columna"), 1L)
  expect_identical(sum(nm == "sintesis:sin_cifra"), 3L)
  expect_length(xml2::xml_find_all(x, "//p:pic"), 0L); expect_equal(nrow(.lam_contar_no_nativas(out)), 0L)
})

test_that("con muchos públicos y años los paneles se reparten en filas, y si no caben no van en nativo", {
  hacer <- function(k, m) {
    p <- paste("Público", seq_len(k)); y <- as.character(2026 - rev(seq_len(m)) + 1)
    list(tipo = "sintesis_anios", publicos = p, items = y, casos = rep("N = 10", k), casos_medicion = FALSE)
  }
  expect_identical(.lam_anios_geom(hacer(4, 5))$filas, 1L); expect_gt(.lam_anios_geom(hacer(9, 4))$filas, 1)
  expect_null(.lam_anios_geom(hacer(40, 10)))
})

test_that("la pendiente toma la última medición anterior de la base", {
  src <- .me_src(); inf <- .me_informe(list(.me_med("2023", 50), .me_med("2025", 70)))
  inf$mediciones$anteriores[[2]]$cifras[[2]] <- list(pregunta = "q1", publico = "default", valor = 64)
  expect_equal(.med_ultima_de("p1", "default", "3,4", src, inf), list(cifras = list(p1 = 64), rotulo = "2025"))
  expect_null(.med_ultima_de("p1", "default", "4", src, inf))
})

# --- Comparaciones que engañan ------------------------------------------------------------------------------------------
test_that("con el mismo nombre en dos bases decide el texto: la escala al revés se traduce y otra pregunta no entra", {
  src <- .me_src(); src$data_sources$estudiantes <- .me_data(v = c("1", "1", "2", "4", "3", "1", "2", "2", "1", "4"))["p1"]
  src$inst_sources$estudiantes <- .me_inst(rev(.me_escala))
  p <- .med_preguntas(src)$p1; est <- .med_publicos(src)[[2]]
  expect_identical(p$bases, c("default", "estudiantes"))
  expect_equal(.med_actual(p, est, src$data_sources$estudiantes, c("3", "4"), 0L)$valor, 70)   # los códigos 1 y 2 de esa base
  src$inst_sources$estudiantes <- .me_inst(texto = "Atención en el comedor universitario")
  p <- .med_preguntas(src)$p1
  expect_identical(p$bases, "default"); expect_identical(.med_actual(p, est, src$data_sources$estudiantes, "4")$n, 0L)
  inf <- .graficos_informe_normalizar(list(mediciones = list(preguntas = list(list(id = "q1", variable = "p1", corte = "3,4")),
    anteriores = list(list(id = "a", rotulo = "2024", cifras = list(list(pregunta = "q1", publico = "default", valor = 50), list(pregunta = "q1", publico = "estudiantes", valor = 50)))))))
  expect_identical(.me_codigo(.me_render(p_sintesis_anios("estudiantes$p1", "3,4"), inf, src)), "E_MEDICIONES_PREGUNTA")
})

test_that("los periodos que no son años quedan en el orden del analista, y un solo público lleva un panel", {
  uno <- list(data_sources = list(default = .me_data()["p1"]), inst_sources = list(default = .me_inst()))
  de <- function(rotulo, valor) list(id = substr(gsub("[^a-z]", "", tolower(rotulo)), 1, 8), rotulo = rotulo, cifras = list(list(pregunta = "q1", publico = "default", valor = valor)))
  inf <- .graficos_informe_normalizar(list(mediciones = list(rotulo_actual = "Cierre", preguntas = list(list(id = "q1", variable = "p1", corte = "3,4")),
                                                             anteriores = list(de("Línea de base", 40), de("2025 Marzo", 45), de("2025 Abril", 50)))))
  e <- attr(.me_render(p_sintesis_anios("p1", "3,4"), inf, uno), "pulso_espec")
  expect_identical(e$items, c("Línea de base", "2025 Marzo", "2025 Abril", "Cierre")); expect_length(e$publicos, 1L)
  expect_type(.lam_anios_geom(e), "list")
})

test_that("una edición de un solo público lo compara con sus años anteriores", {
  src <- .me_src(); d <- src$data_sources$default; src$data_sources$default <- d[d$publico == "1", ]
  inf <- .me_informe(list(.me_med("2024", 55, 40))); inf$edicion <- list(filtro = list(publico = "1"))
  t <- .med_tabla("p1", "3,4", src, inf)
  expect_identical(unique(t$publico), "Docentes"); expect_identical(t$estado, c("cifra", "cifra")); expect_equal(t$valor[1], 55)
})

test_that("se avisa si solo una medición tiene casos en \"No sabe\", y lo escrito sin su texto queda sin verificar", {
  act <- .med_preguntas(.me_src())$p1; q <- list(variable = "p1", corte = "3,4"); det <- list(texto = act$rotulo, opciones = 4L)
  expect_gt(act$no_sustantivas, 0)
  r <- .med_comparabilidad(q, act, c(det, no_sustantivas = 0)); expect_identical(r$estado, "revisar"); expect_match(r$avisos, "Solo la medición actual")
  expect_identical(.med_comparabilidad(q, act, c(det, no_sustantivas = 4))$estado, "comparable")
  expect_identical(.med_comparabilidad(q, act)$estado, "sin_verificar")
  expect_equal(.me_informe(list(.me_med("2024", 5, detalles = list(q1 = c(det, no_sustantivas = 4)))))$mediciones$anteriores[[1]]$detalles$q1$no_sustantivas, 4)
})

test_that("una base de SPSS se lee con la ponderación elegida, y un público sin peso no vale 0 %", {
  d <- .me_data(); d$pondera <- c(3, 1, 1, 1, 1, rep(0, 5))
  previa <- list(sources = list(data_sources = list(default = d), inst_sources = list(default = .me_inst())), origen = "sav", fuente = "x.sav")
  inf <- .me_informe(list()); e <- .med_emparejar(previa, inf, .me_src())
  expect_identical(e$peso, "pondera")
  de <- function(eleccion) { m <- .med_desde_lectura(previa, inf, .me_src(), eleccion, "m1", "2024"); stats::setNames(vapply(m$cifras, .med_valor_guardado, 0, corte = "3,4", decimales = 0L), vapply(m$cifras, `[[`, "", "publico")) }
  expect_equal(de(list())[[.ME_DOC]], 72)   # 43 y 29, redondeadas antes de sumar como en los demás gráficos
  expect_equal(.med_resultado(.med_con_peso(previa, "pondera")$sources$data_sources$default[1:5, ], "p1", c("3", "4"), 0L)$valor, 72)
  expect_false(.ME_EGR %in% names(de(list())))
  det <- .med_desde_lectura(previa, inf, .me_src(), list(), "m1", "2024")$detalles$q1
  expect_true(det$ponderada); expect_identical(det$respuestas[["4"]], "Muy satisfecho")
  expect_match(.med_comparabilidad(list(variable = "p1", corte = "3,4"), .med_preguntas(.me_src())$p1, det)$avisos, "Esa medición está ponderada y la actual no", all = FALSE)
  expect_equal(de(list(peso = ""))[[.ME_DOC]], 60); expect_true(.ME_EGR %in% names(de(list(peso = ""))))
})

# --- Por HTTP: lo que recibe y guarda cada dirección ------------------------------------------------------------------
.me_http <- function(sid, ruta, cuerpo = NULL, src = .me_src()) {
  testthat::local_mocked_bindings(session_header = function(req) sid, .graficos_processing_sources = function(sid) src, .package = "prosecnurapp")
  eps <- unlist(mount_graficos_mediciones(plumber::pr())$endpoints, recursive = FALSE); verbo <- if (is.null(cuerpo)) "GET" else "POST"
  ep <- Filter(function(e) identical(e$path, paste0("/api/graficos/mediciones", ruta)) && verbo %in% e$verbs, eps)[[1]]
  req <- new.env(); if (!is.null(cuerpo)) req$bodyRaw <- charToRaw(enc2utf8(as.character(jsonlite::toJSON(cuerpo, auto_unbox = TRUE, null = "null"))))
  res <- new.env(); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
  c(ep$getFunc()(req, res), list(status = res$status))
}

test_that("las direcciones guardan, leen otra base del estudio, la emparejan y la agregan sin sus casos", {
  sid <- session_create(); withr::defer(session_delete(sid))
  src <- .me_src(); src$data_sources$previa <- .me_data("p7"); src$inst_sources$previa <- .me_inst(nombre = "p7")
  .graficos_config_set(sid, list(informe = list(publicos = .ME_PUB)))
  expect_identical(.me_http(NULL, "")$error$code, "E_NO_SESSION")
  expect_identical(.me_http(sid, "", list(otra = 1))$error$code, "E_MEDICIONES_INVALIDAS")
  r <- .me_http(sid, "", list(mediciones = list(rotulo_actual = "2026", preguntas = list(list(id = "q1", variable = "p1", corte = "3,4")),
                                                anteriores = list(.me_med("2023", 55, 40)))), src)
  expect_true(r$ok); expect_identical(r$status, 200L)
  expect_identical(.graficos_config_get(sid)$informe$mediciones$anteriores[[1]]$rotulo, "2023")
  expect_identical(.graficos_config_get(sid)$informe$publicos$variable, "publico")   # lo demás del informe sigue
  l <- .me_http(sid, "/leer", list(origen = "estudio", base = "previa"), src); expect_true(l$ok)
  expect_identical(.me_http(sid, "/leer", list(origen = "estudio", base = "no_esta"), src)$status, 404)
  e <- .me_http(sid, "/emparejar", list(lectura = l$lectura), src); expect_identical(e$preguntas[[1]]$con, "p7")
  a <- .me_http(sid, "/agregar", list(lectura = l$lectura, rotulo = "2024"), src); expect_true(a$ok)
  med <- .graficos_config_get(sid)$informe$mediciones$anteriores
  expect_identical(vapply(med, `[[`, "", "rotulo"), c("2023", "2024"))
  # Lo guardado son conteos por público: ningún dato de un caso.
  expect_false(any(grepl("data.frame", unlist(rapply(med, class, how = "list")))))
  expect_identical(.me_http(sid, "/agregar", list(lectura = "../otra", rotulo = "2025"), src)$status >= 400L, TRUE)
})

test_that("el gráfico no ofrece un filtro de casos, porque las cifras anteriores no se pueden filtrar", {
  g <- .graficos_registry_payload()$graficadores; de <- function(n) Filter(function(x) identical(x$name, n), g)[[1]]
  expect_false(de("p_sintesis_anios")$admite_filtros); expect_true(de("p_sintesis_premisas")$admite_filtros)
  expect_identical(.me_codigo(p_sintesis_anios("default$p1", "3,4", filtros = list(publico = "1"))) == "sin error", FALSE)
})

test_that("una múltiple da lo mismo que su gráfico de barras, con y sin columna propia", {
  d <- data.frame(s.a = c(1, 1, 0, 0, NA), s.b = c(1, 0, 1, 0, NA)); conpropia <- cbind(s = c("a b", "a", "b", NA, NA), d)
  for (x in list(d, conpropia, stats::setNames(d, c("s/a", "s/b")))) {
    r <- .med_resultado(x, "s", "a"); expect_equal(r$n, 3L); expect_equal(r$valor, 200 / 3, tolerance = 0.01)
  }
})

test_that("un solo público va sin el encabezado Total, con los casos de cada medición en el pie y la palabra entera", {
  uno <- list(data_sources = list(default = .me_data()["p1"]), inst_sources = list(default = .me_inst()))
  inf <- .graficos_informe_normalizar(list(mediciones = list(rotulo_actual = "Cierre", preguntas = list(list(id = "q1", variable = "p1", corte = "3")),
    anteriores = list(list(id = "a", rotulo = "Línea de base", cifras = list(list(pregunta = "q1", publico = "default", valor = 40, n = 480)))))))
  e <- function(...) attr(.me_render(p_sintesis_anios("p1", "3", ...), inf, uno), "pulso_espec")
  expect_identical(e()$nombres, ""); expect_identical(e(rotulo_panel = "Usuarios")$nombres, "Usuarios")
  n <- .med_actual(.med_preguntas(uno)$p1, .med_publicos(uno)[[1]], uno$data_sources$default, "3")$n
  expect_match(e()$pie_mediciones, sprintf("Casos: 480 en Línea de base y %d en Cierre.", n), fixed = TRUE)
  expect_false(grepl("Casos:", e(casos_medicion = TRUE)$pie_mediciones))
  v <- .med_vista(inf, uno)$preguntas[[1]]$actuales[[1]]$valor
  expect_identical(v, round(v))
  largo <- list(publicos = letters[1:4], items = c("Línea de base", "Marzo 2024", "Octubre 2024", "Abril 2025", "Cierre"), casos = rep("N = 40", 4), casos_medicion = FALSE)
  ge <- .lam_anios_geom(largo)
  expect_lte(max(.lam_ancho_tinta(c("Octubre", "Línea"), ge$pt_med, TRUE)), ge$paso)
})

test_that("la lámina lleva solo los públicos de las bases que nombra, y una base elegida conserva su nombre", {
  src <- list(data_sources = list(docentes = .me_data()["p1"], estudiantes = .me_data()["p1"]), inst_sources = list(docentes = .me_inst(), estudiantes = .me_inst()))
  inf <- .graficos_informe_normalizar(list(mediciones = list(preguntas = list(list(id = "q1", variable = "p1", corte = "3,4")),
    anteriores = list(list(id = "a", rotulo = "2024", cifras = lapply(c("docentes", "estudiantes"), function(b) list(pregunta = "q1", publico = b, valor = 50)))))))
  e <- function(v) attr(.me_render(p_sintesis_anios(v, "3,4"), inf, src), "pulso_espec")$nombres
  expect_identical(e("docentes$p1"), "Docentes"); expect_identical(e(c("docentes$p1", "estudiantes$p1")), c("Docentes", "Estudiantes"))
})

# --- Varias respuestas de una múltiple y públicos elegidos ---------------------------------------------------------------
.me_multiple <- function(preguntas = list(list(id = "qm", variable = "medios", corte = "a"))) .graficos_informe_normalizar(list(publicos = .ME_PUB, mediciones = list(
  rotulo_actual = "2026", preguntas = preguntas,
  anteriores = list(list(id = "m1", rotulo = "2024", origen = "pulso", detalles = list(qm = list(texto = "Medios que usa", opciones = 2)),
    cifras = list(list(pregunta = "qm", publico = .ME_DOC, n = 80, opciones = list(a = 60, b = 45)), list(pregunta = "qm", publico = .ME_EGR, n = 50, opciones = list(a = 30)))),
    list(id = "m2", rotulo = "2025", origen = "escrita", cifras = list(list(pregunta = "qm", publico = .ME_DOC, valor = 70, n = 90), list(pregunta = "qb", publico = .ME_DOC, valor = 52, n = 90)))))))

test_that("varias respuestas de una múltiple llevan un panel cada una, sin sumarse", {
  inf <- .me_multiple()
  t <- .med_tabla("medios", "a,b", .me_src(), inf, publicos = .ME_DOC)
  expect_identical(unique(t$rotulo), c("Correo", "Redes"))
  v <- function(r, m) t$valor[t$rotulo == r & t$medicion == m]
  expect_equal(c(v("Correo", "2024"), v("Redes", "2024")), c(60, 45))
  d <- .me_data()[1:5, ]; expect_equal(c(v("Correo", "2026"), v("Redes", "2026")), 100 * c(mean(d$medios.a), mean(d$medios.b)))
  # Lo escrito vale para su respuesta: la otra queda sin dato, salvo que tenga la suya.
  expect_equal(v("Correo", "2025"), 70); expect_identical(t$estado[t$rotulo == "Redes" & t$medicion == "2025"], "sin_dato")
  dos <- .me_multiple(list(list(id = "qm", variable = "medios", corte = "a"), list(id = "qb", variable = "medios", corte = "b")))
  t2 <- .med_tabla("medios", "a,b", .me_src(), dos, publicos = "Docentes")
  expect_equal(t2$valor[t2$rotulo == "Redes" & t2$medicion == "2025"], 52)
  expect_equal(t2$valor[t2$rotulo == "Redes" & t2$medicion == "2024"], 45)   # leída con la otra entrada de la misma pregunta
  e <- attr(.me_render(p_sintesis_anios("medios", c("a", "b"), publicos = "Docentes"), inf), "pulso_espec")
  expect_identical(e$publicos, c("Correo", "Redes"))
  expect_match(.lam_sintesis_nota(e), "Las cifras son el porcentaje de cada respuesta.", fixed = TRUE)
  # Egresados no tiene "Redes" en 2024: la nota nombra la respuesta.
  egr <- .me_multiple(); egr$mediciones$anteriores[[1]]$cifras <- egr$mediciones$anteriores[[1]]$cifras[2]
  expect_match(.med_nota("medios", "a,b", .me_src(), egr), "2024, \"Redes\": las respuestas no son equivalentes.", fixed = TRUE)
})

test_that("cada público toma su cifra de la entrada que la tiene", {
  inf <- .me_multiple(list(list(id = "qm", variable = "medios", corte = "a"), list(id = "qb", variable = "medios", corte = "b")))
  m1 <- inf$mediciones$anteriores[[1]]$cifras
  m1[[2]]$opciones <- list(a = 30, b = 25); m1[[3]] <- list(pregunta = "qb", publico = .ME_DOC, valor = 48, n = 80)
  inf$mediciones$anteriores[[1]]$cifras <- m1
  t <- .med_tabla("medios", "b", .me_src(), inf); t <- t[t$medicion == "2024", ]
  expect_equal(t$valor[match(c("Docentes", "Egresados"), t$publico)], c(48, 25))
})

test_that("varias respuestas con varios públicos se rechazan con la salida, y una sola respuesta los admite", {
  inf <- .me_multiple()
  expect_error(.me_render(p_sintesis_anios("medios", c("a", "b")), inf), "2 respuestas y 2 públicos: con más de una, se elige un solo público")
  expect_identical(attr(.me_render(p_sintesis_anios("medios", "a"), inf), "pulso_espec")$publicos, c("Docentes", "Egresados"))
})

test_that("el gráfico elige sus públicos por clave o nombre, también el total, y la base cuenta solo a esos", {
  inf <- .me_informe(list(.me_med("2025", 70, 55))); inf$mediciones$anteriores[[1]]$cifras[[3]] <- list(pregunta = "q1", publico = "default", valor = 64)
  pide <- function(p) attr(.me_render(p_sintesis_anios("p1", "3,4", publicos = p), inf), "pulso_espec")$publicos
  expect_identical(pide(NULL), c("Docentes", "Egresados")); expect_identical(pide(.ME_EGR), "Egresados"); expect_identical(pide(list("Docentes", "default")), c("Docentes", "Total"))
  expect_error(pide("Familias"), "Los públicos elegidos no están")
  previa <- .informe_activar(inf); on.exit(options(previa), add = TRUE)
  src <- .me_src(); base <- function(p) suppressMessages(suppressWarnings(reporte_ppt_plan(data = src$data_sources, instrumento = src$inst_sources, solo_lista = TRUE, build_render_meta = TRUE,
    mensajes_progreso = FALSE, plan = p_plan(slides = list(p_slide_1_grafico(p_sintesis_anios("default$p1", "3,4", publicos = p), titulo = "S"))))))$render_meta[[1]]$base
  src$inst_sources$default$choices$label[src$inst_sources$default$choices$name == "1" & src$inst_sources$default$choices$list_name == "pub"] <- "Mujer"
  expect_identical(base("Mujer"), "Base: 5 (Mujer)")   # nunca "5 mujer"
  expect_identical(base(NULL), "Base: 9"); expect_identical(base(.ME_EGR), "Base: 4 egresados"); expect_identical(base("Total"), "Base: 9")
  expect_identical(base(c(.ME_EGR, "Total")), "Base: 9")   # el total ya cuenta a los egresados
})
