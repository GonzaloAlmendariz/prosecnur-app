# Pregunta filtro y subpregunta (recetario p192–p194; inventario de configuraciones, ítem 20). Por la ruta real: la lámina
# nativa sale con su llave, la subpregunta lleva la base de quienes la habilitan y no la de toda la muestra.

.fsub_fixture <- function() {
  set.seed(11)
  n <- 120
  inter <- sample(c("1", "2"), n, TRUE, prob = c(0.25, 0.75))                      # 1 = Sí participó
  lab <- sample(c("1", "2", "3", "4", "5"), n, TRUE)                               # situación laboral (1–3 trabajan)
  util <- ifelse(inter == "1", sample(c("1", "2", "3", "4"), n, TRUE), NA)        # sólo quienes participaron
  rel <- ifelse(lab %in% c("1", "2", "3"), sample(c("1", "2", "3"), n, TRUE), NA)  # sólo quienes trabajan
  df <- data.frame(inter = inter, util = util, lab = lab, rel = rel, stringsAsFactors = FALSE)
  survey <- data.frame(name = c("inter", "util", "lab", "rel"),
                       type = c("select_one sino", "select_one acuerdo", "select_one lab", "select_one rel"),
                       list_name = c("sino", "acuerdo", "lab", "rel"),
                       label = c("¿Ha participado en programas de intercambio?", "Los intercambios fortalecen mis competencias",
                                 "¿Cuál es su situación laboral actual?", "¿Qué tan relacionado está su trabajo con la carrera?"),
                       stringsAsFactors = FALSE)
  choices <- data.frame(
    list_name = c("sino", "sino", rep("acuerdo", 4), rep("lab", 5), rep("rel", 3)),
    name = c("1", "2", "1", "2", "3", "4", "1", "2", "3", "4", "5", "1", "2", "3"),
    label = c("Sí", "No", "Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo",
              "Dependiente", "Independiente", "Dependiente e independiente", "Busca empleo", "No trabaja ni busca",
              "Muy relacionado", "Relacionado", "Poco relacionado"),
    stringsAsFactors = FALSE)
  inst <- list(survey = survey, choices = choices, orders_list = NULL)
  inst$orders_list <- .amb_orders_list(inst)   # como lo arma la sesión: las etiquetas salen del orden del instrumento
  list(df = df, inst = inst)
}

.fsub_render <- function(grafico) {
  fx <- .fsub_fixture()
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(a = p_slide_1_grafico(grafico, titulo = "Filtro y subpregunta")))))
  lam <- lapply(seq_len(length(officer::read_pptx(out))), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
  nombres <- unlist(lapply(lam, function(x) xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")))
  textos <- unlist(lapply(lam, function(x) xml2::xml_text(xml2::xml_find_all(x, "//a:t"))))
  de <- function(nombre) unlist(lapply(lam, function(x) xml2::xml_text(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr/@name='%s']//p:txBody", nombre)))))
  list(fx = fx, nombres = nombres, textos = textos, de = de)
}

test_that("p192: filtro dicotómico arriba y la subpregunta abajo, con la base de quienes respondieron «Sí»", {
  skip_if_not_installed("officer")
  r <- .fsub_render(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala", disposicion = "abajo"))
  expect_true("prosecnur:grafico:filtro_sub" %in% r$nombres)
  expect_false("llave" %in% r$nombres)                         # G15 (Arte 2026-10-28): sin corchete con la subpregunta debajo
  n_si <- sum(r$fx$df$inter == "1")
  expect_true(any(grepl(sprintf("Sólo los %d que respondieron \"Sí\"", n_si), r$textos, fixed = TRUE)), info = paste(r$textos, collapse = " | "))
  expect_true(sprintf("N = %d", n_si) %in% r$textos)          # G16: la base encima de la barra, como Contabilidad
  expect_false("panel:base" %in% r$nombres)                    # y ya no en gris bajo la premisa
  expect_true(any(grepl("Los intercambios fortalecen mis competencias", r$textos, fixed = TRUE)))
})

test_that("la escala de la subpregunta no hereda una columna Top Two Box sin respuestas (aviso sin salida)", {
  skip_if_not_installed("officer")
  fx <- .fsub_fixture(); msgs <- character()
  withCallingHandlers(
    reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = tempfile(fileext = ".pptx"), mensajes_progreso = FALSE,
                     # Como la hereda la app del preset de apiladas: encendida y sin respuestas declaradas.
                     plan = list(p_slide_1_grafico(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala",
                                                                        overrides = list(mostrar_barra_extra = TRUE, barra_extra_preset = "top2box")), titulo = "x"))),
    message = function(m) { msgs <<- c(msgs, conditionMessage(m)); invokeRestart("muffleMessage") },
    warning = function(w) { msgs <<- c(msgs, conditionMessage(w)); invokeRestart("muffleWarning") }
  )
  expect_false(any(grepl("Top Two Box", msgs)), info = paste(msgs, collapse = "\n"))
})

test_that("p193: filtro dicotómico en columna y la subpregunta al costado", {
  skip_if_not_installed("officer")
  r <- .fsub_render(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util"))
  expect_true("prosecnur:grafico:filtro_sub" %in% r$nombres)
  expect_true("llave" %in% r$nombres)
})

test_that("p194: la llave abraza las tres respuestas que habilitan y la base suma a los tres", {
  skip_if_not_installed("officer")
  hab <- c("Dependiente", "Independiente", "Dependiente e independiente")
  r <- .fsub_render(p_filtro_subpregunta("lab", habilita = hab, subpregunta = "rel"))
  expect_true("prosecnur:grafico:filtro_sub" %in% r$nombres)
  n_trab <- sum(r$fx$df$lab %in% c("1", "2", "3"))
  expect_true(any(grepl(sprintf("Sólo los %d que respondieron", n_trab), r$textos, fixed = TRUE)), info = paste(r$textos, collapse = " | "))
})

test_that("habilitar una respuesta que el filtro no tiene no se dibuja en silencio", {
  expect_error(p_filtro_subpregunta("inter", habilita = character(0), subpregunta = "util"), "habilita")
  fx <- .fsub_fixture()
  msgs <- character()
  withCallingHandlers(
    reporte_ppt_plan(data = fx$df, instrumento = fx$inst, solo_lista = TRUE, mensajes_progreso = FALSE,
                     plan = list(p_slide_1_grafico(p_filtro_subpregunta("inter", habilita = "Tal vez", subpregunta = "util"), titulo = "x"))),
    message = function(m) { msgs <<- c(msgs, conditionMessage(m)); invokeRestart("muffleMessage") },
    warning = function(w) { msgs <<- c(msgs, conditionMessage(w)); invokeRestart("muffleWarning") }
  )
  expect_true(any(grepl("Tal vez", msgs)), info = paste(msgs, collapse = "\n"))
})


# F1: el filtro dicotómico como torta o dona (Gonzalo, 2026-10-14: «sólo para filtros dicotómicos»), con su conector; con más
# respuestas cae a barras con su llave y lo avisa.
test_that("F1: con un filtro de dos respuestas la torta y la dona salen nativas con su conector", {
  skip_if_not_installed("officer")
  for (gf in c("torta", "dona")) {
    r <- .fsub_render(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_filtro = gf))
    expect_true("prosecnur:grafico:filtro_sub" %in% r$nombres, info = gf)
    expect_equal(sum(r$nombres == "conector"), 3L, info = gf)
    expect_true(any(r$nombres == if (gf == "torta") "torta:porcion" else "dona:porcion"), info = gf)
    # El porcentaje va sobre la figura y la leyenda dice cada respuesta con sus casos (Gonzalo, 2026-12-23).
    rot <- r$de("circular:rotulo")
    expect_length(rot, 2L); expect_false(any(grepl("%", rot, fixed = TRUE)), info = gf); expect_match(rot[1], "^Sí \\(\\d+\\)$")
    expect_equal(sum(r$nombres %in% c("circular:cifra", "dona:cifra")), 2L, info = gf)
  }
})

test_that("F1: con más de dos respuestas la torta cae a barras con su llave y lo avisa", {
  skip_if_not_installed("officer")
  fx <- .fsub_fixture(); msgs <- character(); out <- tempfile(fileext = ".pptx")
  withCallingHandlers(
    reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = out, mensajes_progreso = FALSE,
                     plan = list(p_slide_1_grafico(p_filtro_subpregunta("lab", habilita = c("Dependiente", "Independiente"), subpregunta = "rel",
                                                                        grafico_filtro = "torta"), titulo = "x"))),
    message = function(m) { msgs <<- c(msgs, conditionMessage(m)); invokeRestart("muffleMessage") },
    warning = function(w) { msgs <<- c(msgs, conditionMessage(w)); invokeRestart("muffleWarning") })
  nombres <- xml2::xml_attr(xml2::xml_find_all(xml2::read_xml(unz(out, "ppt/slides/slide1.xml")), "//p:cNvPr"), "name")
  expect_false(any(nombres == "torta:porcion")); expect_true("llave" %in% nombres)
  expect_true(any(grepl("va sólo con dos", msgs)), info = paste(msgs, collapse = "\n"))
})

# La dependencia entre los dos gráficos de una lámina (Gonzalo, 2026-10-14: «la dependencia no es un tipo de gráfico sino que
# cuando hay dos gráficos en un solo slide se puede establecer dependencia entre gráficos»): la lámina de dos gráficos que la
# declara se compone con la llave y el dependiente lleva la base de quienes lo habilitan; los dos conservan su tipo.
test_that("una lámina de dos gráficos con dependencia se compone con su llave y la base de quienes habilitan", {
  skip_if_not_installed("officer")
  s <- list(id = "x", tipo = "p_slide_2_graficos", payload = list(titulo = "Situación y relación",
    izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "lab")),
    derecha = list(graficador = "p_barras_agrupadas", args = list(var = "rel")),
    meta = list(dependencia = list(de = "izquierda", habilita = list("Dependiente", "Independiente")))))
  conv <- .dependencia_como_lamina(s)
  expect_identical(conv$tipo, "p_slide_1_grafico")
  expect_identical(conv$payload$grafico$graficador, "p_filtro_subpregunta")
  expect_identical(conv$payload$grafico$args$disposicion, "costado")
  expect_null(conv$payload$meta$dependencia)
  sin <- s; sin$payload$meta <- NULL
  expect_identical(.dependencia_como_lamina(sin), sin)                                  # sin dependencia, la lámina no cambia
  fx <- .fsub_fixture(); out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(a = .graficos_rebuild_slide_json(s)))))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  nombres <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"); textos <- xml2::xml_text(xml2::xml_find_all(x, "//a:t"))
  expect_true("prosecnur:grafico:filtro_sub" %in% nombres); expect_true("llave" %in% nombres)
  n_hab <- sum(fx$df$lab %in% c("1", "2"))
  expect_true(any(grepl(sprintf("Sólo los %d que respondieron", n_hab), textos, fixed = TRUE)), info = paste(textos, collapse = " | "))
})


# F2: el dependiente puede ser una batería de preguntas (multiapiladas) con la base de quienes la habilitan; sin título propio,
# su encabezado es su base y no la primera pregunta.
test_that("F2: una batería dependiente sale nativa con su encabezado de base", {
  skip_if_not_installed("officer")
  fx <- .fsub_fixture()
  fx$df$util2 <- ifelse(fx$df$inter == "1", sample(c("1", "2", "3", "4"), nrow(fx$df), TRUE), NA)
  fx$inst$survey <- rbind(fx$inst$survey, data.frame(name = "util2", type = "select_one acuerdo", list_name = "acuerdo",
                                                     label = "Los intercambios mejoran mi idioma", stringsAsFactors = FALSE))
  fx$inst$orders_list <- .amb_orders_list(fx$inst)
  s <- list(id = "b", tipo = "p_slide_2_graficos", payload = list(titulo = "Intercambio y valoración",
    izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "inter")),
    derecha = list(graficador = "p_barras_multiapiladas", args = list(modo = "var", vars = list("util", "util2"))),
    meta = list(dependencia = list(de = "izquierda", habilita = list("Sí")))))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(a = .graficos_rebuild_slide_json(s)))))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  nombres <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"); textos <- xml2::xml_text(xml2::xml_find_all(x, "//a:t"))
  expect_true("prosecnur:grafico:filtro_sub" %in% nombres)
  expect_false("filtro_sub:respaldo" %in% nombres)                                      # nativa, no imagen
  expect_equal(sum(nombres == "panel:rotulo"), 2L)                                        # una fila por pregunta
  n_si <- sum(fx$df$inter == "1")
  expect_true(any(grepl(sprintf("Sólo los %d que respondieron \"Sí\"", n_si), textos, fixed = TRUE)), info = paste(textos, collapse = " | "))
  pregs <- xml2::xml_text(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='panel:pregunta']]"))
  expect_false("Los intercambios fortalecen mis competencias" %in% pregs)               # no se titula con la primera pregunta
})

# F4 (checklist-poblacion-y-filtro-2026-10-14): si el dependiente lo respondió gente que no lo habilitaba, el salto no cuadra
# con los datos; esas respuestas quedan fuera de la lámina y se dice cuántas.
.fsub_avisos <- function(df, inst, grafico) {
  msgs <- character()
  withCallingHandlers(
    reporte_ppt_plan(data = df, instrumento = inst, path_ppt = tempfile(fileext = ".pptx"), mensajes_progreso = FALSE,
                     plan = list(p_slide_1_grafico(grafico, titulo = "x"))),
    message = function(m) { msgs <<- c(msgs, conditionMessage(m)); invokeRestart("muffleMessage") },
    warning = function(w) { msgs <<- c(msgs, conditionMessage(w)); invokeRestart("muffleWarning") })
  msgs
}

test_that("F4: con el salto respetado no se avisa nada", {
  skip_if_not_installed("officer")
  fx <- .fsub_fixture()
  msgs <- .fsub_avisos(fx$df, fx$inst, p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala"))
  expect_false(any(grepl("no cuadra", msgs)), info = paste(msgs, collapse = "\n"))
})

test_that("F4: quien respondió el dependiente sin habilitarlo se cuenta y se avisa", {
  skip_if_not_installed("officer")
  fx <- .fsub_fixture(); df <- fx$df
  no <- which(df$inter == "2")[1:4]; df$util[no] <- "3"
  msgs <- .fsub_avisos(df, fx$inst, p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala"))
  expect_true(any(grepl("4 personas respondieron el gráfico dependiente sin haber elegido «Sí» en «¿Ha participado en programas de intercambio?»",
                        msgs, fixed = TRUE)), info = paste(msgs, collapse = "\n"))
  # Por la dependencia entre dos gráficos de una lámina, con el dependiente como lo puso el analista (su `var` se resuelve).
  msgs <- .fsub_avisos(df, fx$inst, p_filtro_subpregunta(independiente = p_barras_agrupadas(var = "inter"),
                                                         dependiente = p_barras_apiladas(var = "util"), habilita = "Sí"))
  expect_true(any(grepl("4 personas respondieron el gráfico dependiente", msgs, fixed = TRUE)), info = paste(msgs, collapse = "\n"))
})

test_that("F4: el conteo lee filtros de selección múltiple y dependientes de varias preguntas", {
  df <- data.frame(f = c("1 3", "2", NA, "3", "2"), a = c("x", "x", "x", NA, NA), b = c(NA, NA, NA, NA, 5), stringsAsFactors = FALSE)
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", c("a", "b")), 3L)   # fila 2, 3 (sin filtro) y 5 (b numérica)
  expect_equal(.fsub_fuera_del_salto(df, "f", c("1", "2"), "a"), 1L)
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", "no_existe"), 0L)
})

test_that("F4: el 90 y los códigos especiales del estudio no son una respuesta a la subpregunta", {
  df <- data.frame(f = c("2", "2", "2", "2", "1"), a = c("90", "98", "x", NA, "x"), n = c(90, 98, NA, NA, 3),
                   stringsAsFactors = FALSE)
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", "a"), 2L)                       # 98 y x: el 90 no cuenta
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", "a", especiales = c("98")), 1L)  # solo x
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", "n"), 1L)                       # 98 numérico; 90 numérico no
  expect_equal(.fsub_fuera_del_salto(df, "f", "1", "n", especiales = 98L), 0L)
})

# F5 (checklist-poblacion-y-filtro-2026-10-14): como p192–p194 del recetario.
.fsub_textos_de <- function(grafico, base = NULL) {
  fx <- .fsub_fixture(); out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$df, instrumento = fx$inst, path_ppt = out, mensajes_progreso = FALSE,
    plan = list(a = p_slide_1_grafico(grafico, titulo = "x", base = base)))))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  formas <- xml2::xml_find_all(x, "//p:sp")
  list(fx = fx, textos = xml2::xml_text(xml2::xml_find_all(x, "//a:t")),
       por_nombre = function(nm) xml2::xml_text(formas[xml2::xml_attr(xml2::xml_find_first(formas, ".//p:cNvPr"), "name") == nm]))
}

test_that("F5: el pie lleva las dos bases y el filtro dicotómico es una barra apilada con su leyenda Sí/No", {
  skip_if_not_installed("officer")
  r <- .fsub_textos_de(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala", disposicion = "abajo"),
                       base = "Base: 120 estudiantes")
  n_si <- sum(r$fx$df$inter == "1")
  expect_equal(r$por_nombre("Base lamina"), sprintf("Base: 120 estudiantes. Sólo los %d que respondieron \"Sí\". Base menor de 30 casos: cifras referenciales.", n_si))   # B15 y M3 (n_si < 30)
  # Como Contabilidad: sin «Sí (77)» sobre la barra; los casos van en el pie y en el «N = 77» del dependiente.
  expect_false(any(r$textos == sprintf("Sí (%d)", n_si)), info = paste(r$textos, collapse = " | "))
  expect_true(all(c("Sí", "No") %in% r$textos), info = paste(r$textos, collapse = " | "))
})

test_that("F5: quien arma la lámina dice quiénes son, y la frase llega del meta de la dependencia", {
  skip_if_not_installed("officer")
  r <- .fsub_textos_de(p_filtro_subpregunta("lab", habilita = c("Dependiente", "Independiente", "Dependiente e independiente"),
                                            subpregunta = "rel", frase = "que trabajan"))
  n <- sum(!is.na(r$fx$df$rel))
  expect_true(any(r$textos == sprintf("Sólo los %d que trabajan", n)), info = paste(r$textos, collapse = " | "))
  expect_true(any(grepl(sprintf("Sólo los %d que trabajan", n), r$por_nombre("Base lamina"), fixed = TRUE)))
  s <- .dependencia_como_lamina(list(tipo = "p_slide_2_graficos", payload = list(
    izquierda = list(graficador = "p_barras_agrupadas", args = list(var = "lab")),
    derecha = list(graficador = "p_barras_agrupadas", args = list(var = "rel")),
    meta = list(dependencia = list(de = "izquierda", habilita = list("Dependiente"), frase = "que trabajan")))))
  expect_identical(s$payload$grafico$args$frase, "que trabajan")
})

test_that("F5: la escala dependiente de una fila lleva su columna Top Two Box", {
  skip_if_not_installed("officer")
  r <- .fsub_textos_de(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala", disposicion = "abajo",
                                            overrides = list(barra_extra_preset = "top2box", top2box_labels = c("De acuerdo", "Totalmente de acuerdo"))))
  sub <- r$fx$df$util[!is.na(r$fx$df$util)]
  # La columna suma lo que se ve en la barra: los dos segmentos ya redondeados.
  esperado <- sprintf("%d%%", sum(round(100 * c(mean(sub == "3"), mean(sub == "4")))))
  expect_true("TOP TWO BOX" %in% r$textos, info = paste(r$textos, collapse = " | "))
  expect_true(esperado %in% r$por_nombre("box:cifra"), info = paste(r$por_nombre("box:cifra"), collapse = " | "))
})

test_that("F5: el rótulo que escribe el analista va a la izquierda de la barra del dependiente, y llega del meta", {
  skip_if_not_installed("officer")
  r <- .fsub_textos_de(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala", disposicion = "abajo",
                                            rotulo = "Participaron"))
  expect_equal(r$por_nombre("escala:rotulo_fila"), "Participaron")
  sin <- .fsub_textos_de(p_filtro_subpregunta("inter", habilita = "Sí", subpregunta = "util", grafico_sub = "escala", disposicion = "abajo"))
  expect_length(sin$por_nombre("escala:rotulo_fila"), 0L)
  s <- .dependencia_como_lamina(list(tipo = "p_slide_2_graficos_vertical", payload = list(
    superior = list(graficador = "p_barras_agrupadas", args = list(var = "inter")),
    inferior = list(graficador = "p_barras_apiladas", args = list(var = "util")),
    meta = list(dependencia = list(de = "superior", habilita = "Sí", rotulo = "Participaron")))))
  expect_identical(s$payload$grafico$args$rotulo, "Participaron")
  vacio <- .dependencia_como_lamina(list(tipo = "p_slide_2_graficos_vertical", payload = list(
    superior = list(graficador = "p_barras_agrupadas", args = list(var = "inter")),
    inferior = list(graficador = "p_barras_apiladas", args = list(var = "util")),
    meta = list(dependencia = list(de = "superior", habilita = "Sí", rotulo = "")))))
  expect_null(vacio$payload$grafico$args$rotulo)
})
