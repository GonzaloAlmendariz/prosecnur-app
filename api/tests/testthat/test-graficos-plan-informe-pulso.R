source("setup-load-all.R")

# Plantilla "Informe Pulso" sobre un formulario sin grupos (práctica de la capacitación de Procesamiento, 2026-12-06):
# lo que crea "Crear láminas" coincide con lo que promete la ficha (graficos_plan_informe_pulso.R).

.pip_sid <- function() {
  path <- file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso")
  stopifnot(file.exists(path))   # versionado: si falta, es un error y no un salto
  suppressMessages(load_pulso(path))$session_id
}

.pip_cfg <- list(perfil_auto = FALSE, template_id = "generic_16_9")

# El proyecto de la práctica tenía sólo la base de estudiantes: el recetario trae cinco y se deja la de estudiantes.
.pip_solo_estudiantes <- function(env = parent.frame()) {
  orig <- .graficos_variables_sources_payload
  local_mocked_bindings(.graficos_variables_sources_payload = function(sid, scoped = TRUE) {
    out <- orig(sid, scoped)
    out$sources <- Filter(function(s) identical(s$name, "estudiantes"), out$sources)
    out
  }, .env = env)
}

.pip_graficos <- function(s) {
  p <- s$payload %||% list()
  Filter(Negate(is.null), list(p$grafico, p$izquierda, p$derecha))
}
.pip_vars <- function(g) sub(".*\\$", "", c(g$args[["var"]], unlist(g$args[["vars"]])))
.pip_baterias <- function(slides) Filter(function(s) {
  any(vapply(.pip_graficos(s), function(g) identical(g$graficador, "p_barras_multiapiladas"), logical(1)))
}, slides)

test_that("punto 1: portada, ficha técnica y un capítulo con nombre; el conteo de la estructura es el del plan", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  r <- .graficos_suggested_plan(sid, .pip_cfg)
  slides <- r$plan$slides
  tipos <- vapply(slides, `[[`, "", "tipo")
  expect_identical(tipos[1:3], c("p_slide_portada", "p_slide_tabla_tecnica", "p_slide_seccion"))
  expect_false("p_slide_indice" %in% tipos)                   # con un solo capítulo el índice repetiría el separador
  expect_identical(slides[[3]]$payload$titulo, "Resultados")  # nunca "Sin capítulo"
  expect_identical(sum(tipos == "p_slide_seccion"), 1L)
  expect_true(nzchar(slides[[1]]$payload$titulo))
  filas <- slides[[2]]$payload$filas
  criterios <- vapply(filas, `[[`, "", "criterio")
  expect_true(all(c("Estudio", "Casos") %in% criterios))
  expect_identical(filas[[which(criterios == "Casos")]]$detalle, "172")   # pieza `casos` de la función única

  e <- .graficos_estructura_informe(sid, .pip_cfg)
  expect_identical(e$laminas_fijas, 2L)
  expect_identical(vapply(e$secciones, `[[`, "", "titulo"), "Resultados")
  # La pestaña cuenta las fijas más, por sección, sus láminas y su separador (modeloPlantillas.ts, `laminasDeSeccion`).
  prometidas <- e$laminas_fijas + sum(vapply(e$secciones, function(x) length(x$laminas_refs) + 1L, integer(1)))
  expect_identical(prometidas, length(slides))
})

test_that("punto 2: una batería es un tema seguido con la misma lista; no se corta ni se mezcla con otro", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  baterias <- lapply(.pip_baterias(.graficos_suggested_plan(sid, .pip_cfg)$plan$slides), function(s) .pip_vars(.pip_graficos(s)[[1]]))
  expect_identical(baterias, list(paste0("gestion_", 1:6), paste0("comp_", 1:6), paste0("satisf_", 1:4), paste0("serv_", 1:3)))
})

test_that("punto 3: cada lámina tiene título; la batería, el suyo", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  titulos <- vapply(slides, function(s) .graficos_scalar_chr(s$payload$titulo, ""), "")
  expect_true(all(nzchar(titulos)))
  bat <- vapply(.pip_baterias(slides), function(s) s$payload$titulo, "")
  expect_identical(bat, c("Grado de acuerdo", "La formación desarrolla la competencia", "Grado de satisfacción", "Grado de acuerdo"))
  # La lámina de una pregunta suelta lleva su enunciado.
  ciclo <- Filter(function(s) length(.pip_graficos(s)) && identical(.pip_vars(.pip_graficos(s)[[1]]), "ciclo"), slides)[[1]]
  expect_identical(ciclo$payload$titulo, "Nivel curricular del estudiante")
})

test_that("punto 4: el Top Two Box elige las dos opciones positivas de la escala de acuerdo o de satisfacción", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  for (s in .pip_baterias(.graficos_suggested_plan(sid, .pip_cfg)$plan$slides)) {
    a <- .pip_graficos(s)[[1]]$args
    expect_identical(unlist(a$overrides$barra_extra), "top2box")
    esperado <- if (startsWith(.pip_vars(.pip_graficos(s)[[1]])[1], "satisf")) c("Satisfecho", "Muy satisfecho") else c("De acuerdo", "Totalmente de acuerdo")
    expect_identical(unlist(a$top2box_labels), esperado)
  }
})

test_that("con varias bases cada base es un capítulo y hay índice detrás de la ficha técnica", {
  sid <- .pip_sid()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  tipos <- vapply(slides, `[[`, "", "tipo")
  expect_identical(tipos[1:3], c("p_slide_portada", "p_slide_tabla_tecnica", "p_slide_indice"))
  caps <- vapply(slides[tipos == "p_slide_seccion"], function(s) s$payload$titulo, "")
  expect_identical(caps, c("Docentes", "Estudiantes", "Egresados", "Estudiantes 2018", "Estudiantes 2021"))
  expect_identical(which(tipos == "p_slide_seccion")[1], 4L)   # ninguna lámina de resultados fuera de un capítulo
})

test_that("las baterías: prefijo por tema, tramo sin prefijos como un tema y más de seis barras en partes parejas", {
  acuerdo <- lapply(c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"), function(x) list(name = x, label = x))
  v <- function(nm, lista = "acuerdo", ch = acuerdo) list(name = nm, label = nm, tipo = "select_one", list_name = lista,
                                                          scale_signature = lista, graphable = TRUE, choices = ch)
  idx <- function(b) lapply(b, `[[`, "idx")
  # "a_1" a "a_7" (siete: 4 + 3), "solo" va sola, "b_1" a "b_3" es otro tema aunque comparta lista.
  vars <- c(lapply(paste0("a_", 1:7), v), list(v("solo")), lapply(paste0("b_", 1:3), v))
  b <- .graficos_plan_baterias(vars)
  expect_identical(idx(b), list(1:4, 5:7, 9:11))
  expect_identical(vapply(b, `[[`, 1L, "partes"), c(2L, 2L, 1L))
  # Sin ningún prefijo el tramo seguido con la misma lista es un tema; otra lista lo corta.
  sin <- c(lapply(c("trato", "tiempo", "claridad"), v), list(v("otra", lista = "x")), lapply(c("p", "q", "r"), v))
  expect_identical(idx(.graficos_plan_baterias(sin)), list(1:3, 5:7))
  expect_identical(.bateria_prefijo_nombre(c("p29_1", "p29.2", "tutoria", "satisf_general", "x_10")), c("p29", "p29", NA, NA, "x"))
  # La parte lleva su número en el título.
  pack <- .graficos_plan_pulso_baterias(vars, "default")
  expect_identical(pack$slides[[1]]$payload$titulo, "Grado de acuerdo (1 de 2)")
  expect_identical(pack$inicio, c(1L, 5L, 9L))
})

test_that("los positivos salen de la lectura de escalas: sentido, tema y opciones sin información", {
  ch <- function(...) lapply(c(...), function(x) list(name = x, label = x))
  pos <- function(...) .graficos_plan_positivos_escala(list(choices = ch(...)))
  expect_identical(pos("Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho", "SIN INF"), c("Satisfecho", "Muy satisfecho"))
  expect_identical(pos("Totalmente de acuerdo", "De acuerdo", "En desacuerdo", "Totalmente en desacuerdo"), c("Totalmente de acuerdo", "De acuerdo"))
  expect_identical(pos("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"),
                   c("De acuerdo", "Totalmente de acuerdo"))
  expect_length(pos("Nunca", "A veces", "Casi siempre", "Siempre"), 0L)   # frecuencia: no es una escala de opinión
  expect_length(pos("Sí", "No", "No sabe", "No responde"), 0L)
  expect_length(pos("Lima", "Arequipa", "Cusco", "Piura"), 0L)
  # Sin positivos la batería sale sin barra extra: un Top Two Box sin respuestas elegidas avisa y no se dibuja.
  frec <- lapply(paste0("f_", 1:3), function(nm) list(name = nm, label = nm, tipo = "select_one", list_name = "frec", scale_signature = "frec",
                                                     graphable = TRUE, choices = ch("Nunca", "A veces", "Casi siempre", "Siempre")))
  a <- .graficos_plan_pulso_baterias(frec, "default")$slides[[1]]$payload$grafico$args
  expect_null(a$overrides$barra_extra)
  expect_null(a$top2box_labels)
})

test_that("las sueltas no forman par a través de una batería y conservan el orden del cuestionario", {
  pack <- list(slides = list(list(tipo = "bat", payload = list(titulo = "B"))), inicio = 3L)
  g <- function(i) list(var_idx = i, title = paste0("q", i), graf = list(graficador = "p_barras_agrupadas", args = list(var = paste0("q", i))))
  out <- .graficos_plan_pulso_intercalar(pack, list(g(1L), g(2L), g(7L)), "Resultados")
  expect_identical(vapply(out, `[[`, "", "tipo"), c("p_slide_2_graficos_narrativo", "bat", "p_slide_1_grafico_narrativo"))
  expect_identical(out[[3]]$payload$titulo, "q7")
})
