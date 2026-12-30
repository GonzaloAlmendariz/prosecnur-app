# Un filtro sobre una pregunta de opción múltiple (mazo de propuestas de DCI, 2026-12-28): la base guarda una columna 0/1 por
# opción (`pA.3`) y no la columna `pA`, así que la lámina salía «Sin datos».

.fsm_datos <- function(opciones = c("Correo", "Página web", "Redes sociales", "Boletín", "Pantallas", "WhatsApp", "Afiches", "Radio",
                                    "Reuniones", "Delegados", "Campus virtual", "Televisión")) {
  n <- 60; d <- data.frame(id = seq_len(n), stringsAsFactors = FALSE)
  for (k in seq_along(opciones)) {
    d[[paste0("pA.", k)]] <- structure(as.numeric(seq_len(n) %% (k + 1L) == 0L), labels = c(`0` = "No", `1` = "Sí"), label = opciones[k])
  }
  d$pD <- ifelse(d$pA.3 == 1, rep_len(c("1", "2", "3"), n), NA)
  survey <- data.frame(name = c("pA", "pD"), type = c("select_multiple med", "select_one fre"), list_name = c("med", "fre"),
                       label = c("¿Por qué medios se informa?", "¿Con qué frecuencia usa las redes sociales?"), stringsAsFactors = FALSE)
  choices <- rbind(data.frame(list_name = "med", name = as.character(seq_along(opciones)), label = opciones, stringsAsFactors = FALSE),
                   data.frame(list_name = "fre", name = as.character(1:3), label = c("A diario", "Una vez a la semana", "Una vez al mes"), stringsAsFactors = FALSE))
  inst <- list(survey = survey, choices = choices, orders_list = NULL); inst$orders_list <- .amb_orders_list(inst)
  list(d = d, inst = inst)
}

.fsm_lamina <- function(..., x = .fsm_datos()) {
  out <- tempfile(fileext = ".pptx"); avisos <- character()
  withCallingHandlers(
    reporte_ppt_plan(data = x$d, instrumento = x$inst, path_ppt = out, mensajes_progreso = FALSE,
                     plan = list(p_slide_1_grafico(p_filtro_subpregunta(...), titulo = "Medios"))),
    message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") },
    warning = function(w) { avisos <<- c(avisos, conditionMessage(w)); invokeRestart("muffleWarning") })
  xml <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  list(nombres = xml2::xml_attr(xml2::xml_find_all(xml, "//p:cNvPr"), "name"), avisos = avisos,
       textos = vapply(xml2::xml_find_all(xml, "//a:p"), function(p) paste(xml2::xml_text(xml2::xml_find_all(p, ".//a:t")), collapse = ""), ""))
}

test_that("un filtro sobre una pregunta de opción múltiple toma a quienes marcaron la opción, sola o con otras", {
  d <- data.frame(pA.1 = c(1, 1, 0, 0, NA), pA.2 = c(0, 1, 1, 0, NA), x = 1:5, check.names = FALSE)
  de <- function(f, ...) .apply_named_filters(d, f, ...)$x
  expect_identical(de(list(pA = "1")), 1:2)
  expect_identical(de(list(pA = c("1", "2"))), 1:3)
  regla <- function(op, v) list(list(variable = "pA", op = op, value = v))
  expect_identical(de(regla("in", "2")), 2:3)
  expect_identical(de(regla("neq", "1")), 3:4)                    # quien no respondió la pregunta no entra
  expect_identical(de(list(list(var = "pA", valores = list("2")))), 2:3)   # la forma del Dashboard
  expect_identical(de(list(pA = "99")), integer(0))               # una opción que nadie tiene
  expect_error(de(list(pZ = "1")), class = "pulso_filter_missing_column")
  expect_identical(de(list(pA.2 = "1")), 2:3)
  names(d) <- c("pA/1", "pA/2", "x"); expect_identical(de(list(pA = "1")), 1:2)
})

test_that("el filtro de opción múltiple abre la subpregunta con la base de quienes marcaron la opción", {
  skip_if_not_installed("officer")
  r <- .fsm_lamina("pA", habilita = "Redes sociales", subpregunta = "pD")
  expect_true(any(grepl("Sólo los 15", r$textos, fixed = TRUE)), info = paste(r$textos, collapse = " | "))
  expect_true(all(c("llave", "barra") %in% r$nombres)); expect_false("filtro_sub:respaldo" %in% r$nombres)
  expect_false(any(grepl("columna ausente|Sin datos", c(r$avisos, r$textos))))
  expect_true(all(c("Correo", "Televisión", "A diario") %in% r$textos))
})

test_that("el pie dice la base de la pregunta filtro con sus filtros, y la subpregunta sale de ese público", {
  skip_if_not_installed("officer")
  # 20 casos con pA.2; de ellos, 5 marcaron además Redes sociales. El pie decía 60.
  con <- function(...) .fsm_lamina(independiente = p_barras_agrupadas("pA", filtros = list(pA.2 = "1")), dependiente = p_barras_agrupadas("pD", ...),
                                   habilita = "Redes sociales")$textos
  base <- function(t) grep("^Base:", t, value = TRUE)
  t <- con(); expect_match(base(t), "^Base: 20\\b"); expect_match(base(t), "Sólo los 5\\b")
  expect_match(base(con(filtros = list(pA.2 = "0"))), "Sólo los 10\\b")   # un filtro propio de la subpregunta manda
})

test_that("la columna de una opción sirve de filtro con su código, su etiqueta y el enunciado de su pregunta", {
  skip_if_not_installed("officer")
  for (h in c("1", "Sí")) {
    r <- .fsm_lamina("pA.3", habilita = h, subpregunta = "pD")
    expect_true(any(grepl("Sólo los 15 .*\"Sí\"", r$textos)), info = paste(c(h, r$textos, r$avisos), collapse = " | "))
    expect_true("¿Por qué medios se informa? Redes sociales" %in% r$textos)
  }
})

test_that("de ocho a dieciséis respuestas el filtro va en barras si sus rótulos entran en sus filas", {
  espec <- function(rot) list(filtro = list(tipo = "categorica", rotulos = rot), habilita = rot[1], pregunta_filtro = "¿Por qué medios se informa?")
  expect_true(.lam_filtro_sub_cabe_filtro(espec(paste("Medio", 1:16))))
  expect_false(.lam_filtro_sub_cabe_filtro(espec(paste("Medio", 1:17))))
  largo <- strrep("Reuniones con las autoridades de la facultad ", 3)
  expect_false(.lam_filtro_sub_cabe_filtro(espec(paste(largo, 1:12))))
  expect_true(.lam_filtro_sub_cabe_filtro(espec(paste(largo, 1:7))))   # hasta siete, como siempre
})

test_that("una opción de texto muy largo toma el alto que las demás no usan y no manda el filtro al gráfico de respaldo", {
  # DCI, 2026-12-28: con el respaldo, las barras medían 82 % de su fila y el texto se salía de la lámina.
  op <- c("Correo", "Página web", "Redes sociales", "Boletín", "Pantallas", "WhatsApp", "Afiches", "Radio",
          "Reuniones informativas con las autoridades de la facultad, del departamento o de la escuela de posgrado", "Delegados", "Campus virtual", "Televisión")
  col <- .lam_filtro_sub_col(); r <- .lam_filtro_sub_filas(list(rotulos = op), col, 3.7)
  expect_equal(sum(r$fila), 3.7, tolerance = 1e-6); expect_identical(which.max(r$fila), 9L); expect_length(unique(round(r$fila[-9], 6)), 1L)
  expect_true(all(r$fila >= .lam_barras_alto_rotulo(op, r$wlab, r$size) - 1e-6)); expect_lte(r$g, max(min(r$fila) * 0.6, 0.165) + 1e-6)   # 0.165 in: el grosor que pide su cifra
  expect_lte(r$g, min(r$fila) - 0.06 + 1e-6); expect_gte(r$size, 10.5)
  iguales <- .lam_filtro_sub_filas(list(rotulos = replace(op, 9, "Reuniones")), col, 3.7)   # sin texto largo, como siempre
  expect_equal(iguales[c("g", "wlab", "size")], list(g = 3.7 / 12 * 0.6, wlab = min(2.5, col * 0.4), size = 12)); expect_equal(iguales$fila, rep(3.7 / 12, 12))
  expect_null(.lam_filtro_sub_reparto(rep(0.5, 12), 3.7))
  skip_if_not_installed("officer")
  n <- .fsm_lamina("pA", habilita = "Redes sociales", subpregunta = "pD", x = .fsm_datos(op))$nombres
  expect_true(all(c("llave", "barra") %in% n)); expect_false("filtro_sub:respaldo" %in% n)
})

test_that("el salto del formulario se revisa también con un filtro de opción múltiple", {
  d <- .fsm_datos()$d
  expect_identical(.fsub_fuera_del_salto(d, "pA", "3", "pD"), 0L)
  d$pD[1:2] <- "1"
  expect_identical(.fsub_fuera_del_salto(d, "pA", "3", "pD"), 2L)
})

test_that("el filtro sale de mayor a menor con su llave hasta 16 respuestas; con más, el resto va en \"Otros\"", {
  # DCI, lámina 18 (2026-12-30): al mostrar todas las respuestas, el filtro quedó en el orden del formulario.
  medios <- function(k) {
    x <- .fsm_datos(paste("Medio", LETTERS[seq_len(k)]))
    for (j in seq_len(k)) x$d[[paste0("pA.", j)]][] <- as.numeric(seq_len(60) <= 2 * j + 10)   # la última es la más frecuente
    x$d$pD <- ifelse(x$d$pA.3 == 1, rep_len(c("1", "2", "3"), 60), NA)
    .fsm_lamina(var = "pA", habilita = "Medio C", subpregunta = "pD", x = x)
  }
  for (k in c(5L, 13L, 16L)) {
    r <- medios(k)
    expect_true("prosecnur:grafico:filtro_sub" %in% r$nombres)
    expect_true(any(grepl("llave", r$nombres)))
    expect_identical(grep("^Medio .$", r$textos, value = TRUE), paste("Medio", rev(LETTERS[seq_len(k)])))
  }
  r <- medios(18L)
  expect_true(any(grepl("llave", r$nombres)))
  expect_length(grep("^(Medio .|Otros)$", r$textos), 16)
  expect_true("Medio C" %in% r$textos)
  # Con rótulos de varias líneas caben menos, y nunca menos de 12.
  tope <- function(rot) .fsub_tope(p_barras_agrupadas("pA"), rotulos = rot, enunciado = "¿Por qué medios se informa?")$overrides$max_categorias
  expect_equal(tope(paste("Medio", 1:18)), 16)
  expect_equal(tope(paste(strrep("Reuniones con las autoridades de la facultad ", 2), 1:18)), 12)
  expect_identical(.fsub_tope(p_barras_agrupadas("pA", max_categorias = 5))$overrides$max_categorias, 5)
})
