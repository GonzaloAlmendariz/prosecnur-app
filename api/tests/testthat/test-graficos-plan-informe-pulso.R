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
  expect_identical(tipos[[length(tipos)]], "p_slide_cierre")   # contraportada, como cierran los informes finales
  expect_identical(sum(tipos == "p_slide_cierre"), 1L)
  expect_false("p_slide_indice" %in% tipos)                   # con un solo capítulo el índice repetiría el separador
  expect_identical(slides[[3]]$payload$titulo, "Resultados")  # nunca "Sin capítulo"
  expect_identical(sum(tipos == "p_slide_seccion"), 1L)
  expect_true(nzchar(slides[[1]]$payload$titulo))
  filas <- slides[[2]]$payload$filas
  criterios <- vapply(filas, `[[`, "", "criterio")
  expect_true(all(c("Estudio", "Casos") %in% criterios))
  expect_identical(filas[[which(criterios == "Casos")]]$detalle, "172")   # pieza `casos` de la función única

  e <- .graficos_estructura_informe(sid, .pip_cfg)
  expect_identical(e$laminas_fijas, 3L)   # portada, ficha técnica y contraportada
  expect_identical(vapply(e$secciones, `[[`, "", "titulo"), "Resultados")
  # La pestaña cuenta las fijas más, por sección, sus láminas y su separador (modeloPlantillas.ts, `laminasDeSeccion`).
  prometidas <- e$laminas_fijas + sum(vapply(e$secciones, function(x) length(x$laminas_refs) + 1L, integer(1)))
  expect_identical(prometidas, length(slides))
})

test_that("punto 2: una batería es un tema seguido con la misma lista; no se corta ni se mezcla con otro", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  baterias <- lapply(.pip_baterias(.graficos_suggested_plan(sid, .pip_cfg)$plan$slides), function(s) .pip_vars(.pip_graficos(s)[[1]]))
  # Por identificador: "tutoria" y "satisf_general" no tienen prefijo y van solas; "serv_1" a "serv_3" es otro tema.
  expect_identical(baterias, list(paste0("gestion_", 1:6), paste0("comp_", 1:6), paste0("satisf_", 1:4), paste0("serv_", 1:3)))
})

test_that("punto 3: cada lámina tiene título; la batería, el suyo", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  con_titulo <- Filter(function(s) !identical(s$tipo, "p_slide_cierre"), slides)   # la contraportada no lleva título
  titulos <- vapply(con_titulo, function(s) .graficos_scalar_chr(s$payload$titulo, ""), "")
  expect_true(all(nzchar(titulos)))
  bat <- vapply(.pip_baterias(slides), function(s) s$payload$titulo, "")
  expect_identical(bat, c("Grado de acuerdo", "La formación desarrolla la competencia", "Grado de satisfacción",
                          "El servicio responde a mis necesidades"))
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

test_that("con varias bases cada base es un capítulo y hay índice detrás de la portada", {
  sid <- .pip_sid()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  tipos <- vapply(slides, `[[`, "", "tipo")
  expect_identical(tipos[1:3], c("p_slide_portada", "p_slide_indice", "p_slide_tabla_tecnica"))   # índice tras la portada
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
  expect_false(a$overrides$barra_extra)   # declarada apagada: el estilo Pulso no la enciende sin respuestas elegidas
  expect_null(a$top2box_labels)
})

test_that("las sueltas no forman par a través de una batería y conservan el orden del cuestionario", {
  pack <- list(slides = list(list(tipo = "bat", payload = list(titulo = "B"))), inicio = 3L)
  g <- function(i) list(var_idx = i, title = paste0("q", i), graf = list(graficador = "p_barras_agrupadas", args = list(var = paste0("q", i))))
  out <- .graficos_plan_pulso_intercalar(pack, list(g(1L), g(2L), g(7L)))
  expect_identical(vapply(out, `[[`, "", "tipo"), c("p_slide_2_graficos_narrativo", "bat", "p_slide_1_grafico_narrativo"))
  expect_identical(out[[1]]$payload$titulo, "q1 y q2")
  expect_identical(out[[3]]$payload$titulo, "q7")
})

# Hallazgos de la práctica con "Informe Pulso" (2026-12-06), sobre la base de estudiantes del recetario, que tiene el
# mismo cuestionario.

.pip_graficos_de <- function(slides, var) {
  unlist(lapply(slides, function(s) Filter(function(g) var %in% .pip_vars(g), .pip_graficos(s))), recursive = FALSE)
}

test_that("hallazgo 1: una lista sin polo (Sexo, Nivel curricular) va en barras por categoría, sin Top Two Box", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  # Como en los informes finales de Pulso PUCP (18-12): el perfil en barras por categoría; la barra al 100 % queda para
  # la escala de opinión. Sin apilada no hay barra extra que encender.
  for (var in c("sexo", "ciclo")) {
    g <- .pip_graficos_de(slides, var)
    expect_length(g, 1L)
    expect_identical(g[[1]]$graficador, "p_barras_agrupadas", label = var)
    expect_null(g[[1]]$args$overrides$barra_extra, label = var)
  }
  tutoria <- .pip_graficos_de(slides, "tutoria")
  expect_identical(tutoria[[1]]$graficador, "p_barras_apiladas")   # escala de acuerdo: sigue al 100 %
  # Ninguna apilada ni multiapilada queda sin declarar: sin declaración, el estilo Pulso enciende un Top Two Box vacío.
  graficos <- unlist(lapply(slides, .pip_graficos), recursive = FALSE)
  apiladas <- Filter(function(g) g$graficador %in% c("p_barras_apiladas", "p_barras_multiapiladas"), graficos)
  expect_gt(length(apiladas), 0L)
  expect_true(all(vapply(apiladas, function(g) !is.null(g$args$overrides$barra_extra), logical(1))))
})

test_that("hallazgo 2: una pregunta suelta de una escala con polo recibe el mismo Top Two Box que su batería", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  g <- .pip_graficos_de(.graficos_suggested_plan(sid, .pip_cfg)$plan$slides, "satisf_general")
  expect_length(g, 1L)
  expect_identical(unlist(g[[1]]$args$overrides$barra_extra), "top2box")
  expect_identical(unlist(g[[1]]$args$overrides$top2box_labels), c("Satisfecho", "Muy satisfecho"))
  # La regla es la de la escala, no la del caso: una pregunta de acuerdo suelta recibe De acuerdo y Totalmente de acuerdo.
  ch <- lapply(c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"), function(x) list(name = x, label = x))
  graf <- .graficos_plan_pulso_barra_extra(list(graficador = "p_barras_apiladas", args = list(var = "x")), list(choices = ch))
  expect_identical(unlist(graf$args$overrides$top2box_labels), c("De acuerdo", "Totalmente de acuerdo"))
  torta <- .graficos_plan_pulso_barra_extra(list(graficador = "p_pie", args = list(var = "x")), list(choices = ch))
  expect_null(torta$args$overrides)
})

test_that("hallazgo 3: la batería es la del identificador; una pregunta sin prefijo va en su lámina, no con su vecina", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  # "tutoria" comparte lista con "gestion_1" a "gestion_6" pero no su prefijo: su lámina, con su enunciado y su polo.
  lam <- Filter(function(s) "tutoria" %in% unlist(lapply(.pip_graficos(s), .pip_vars)), slides)
  expect_length(lam, 1L)
  expect_identical(lam[[1]]$tipo, "p_slide_1_grafico_narrativo")
  expect_identical(lam[[1]]$payload$titulo, "La Unidad cuenta con servicios de tutoría académica.")
  expect_identical(unlist(lam[[1]]$payload$grafico$args$overrides$top2box_labels), c("De acuerdo", "Totalmente de acuerdo"))
  # La batería de gestión entra entera en una lámina (seis barras).
  gestion <- Filter(function(s) "gestion_1" %in% unlist(lapply(.pip_graficos(s), .pip_vars)), slides)
  expect_length(gestion, 1L)
  expect_identical(.pip_vars(.pip_graficos(gestion[[1]])[[1]]), paste0("gestion_", 1:6))

  acuerdo <- lapply(c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"), function(x) list(name = x, label = x))
  v <- function(nm, label = nm) list(name = nm, label = label, tipo = "select_one", list_name = "acuerdo", scale_signature = "acuerdo",
                                     graphable = TRUE, choices = acuerdo)
  idx <- function(b) lapply(b, `[[`, "idx")
  # Ni delante ni detrás: una pregunta sin prefijo no se suma a la batería vecina.
  expect_identical(idx(.graficos_plan_baterias(c(list(v("tutoria", "La Unidad cuenta con tutoría.")), lapply(paste0("g_", 1:3), v)))), list(2:4))
  expect_identical(idx(.graficos_plan_baterias(c(lapply(paste0("g_", 1:3), v), list(v("cierre", "La Unidad me orienta."))))), list(1:3))
  # Un tema de siete se parte parejo (4 y 3), no seis y una.
  expect_identical(lengths(idx(.graficos_plan_baterias(lapply(paste0("g_", 1:7), v)))), c(4L, 3L))
})

test_that("hallazgo 3: dos baterías de la misma escala no comparten título cuando sus enunciados dicen otra cosa", {
  expect_identical(.graficos_plan_enunciado_comun(c("El servicio de biblioteca responde a mis necesidades.",
                                                    "El servicio de bienestar estudiantil responde a mis necesidades.",
                                                    "El servicio de salud responde a mis necesidades.")),
                   "El servicio responde a mis necesidades")
  # El comienzo común manda cuando alcanza.
  expect_identical(.graficos_plan_enunciado_comun(c("La formación desarrolla la competencia: Auditoría.", "La formación desarrolla la competencia: Finanzas.")),
                   "La formación desarrolla la competencia")
  # El final solo no titula, y sin nada común tampoco.
  expect_true(is.na(.graficos_plan_enunciado_comun(c("Biblioteca responde a mis necesidades.", "Salud responde a mis necesidades."))))
  expect_true(is.na(.graficos_plan_enunciado_comun(c("Las autoridades informan a tiempo.", "Los procesos son ágiles."))))
})

test_that("hallazgo 4: una lámina de dos preguntas sueltas se titula con la pregunta o el grupo, nunca con el capítulo", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  slides <- .graficos_suggested_plan(sid, .pip_cfg)$plan$slides
  resultados <- Filter(function(s) !identical(s$tipo, "p_slide_seccion") && identical(s$payload$titulo, "Resultados"), slides)
  expect_length(resultados, 0L)
  # Cada lámina de una sola pregunta suelta lleva el enunciado de su pregunta.
  for (s in Filter(function(s) identical(s$tipo, "p_slide_1_grafico_narrativo") &&
                     !identical(s$payload$grafico$graficador, "p_barras_multiapiladas"), slides)) {
    expect_identical(s$payload$titulo, s$payload$grafico$args$titulo)
  }
  # El par: el enunciado común, la sección, o los dos enunciados cortos; dos preguntas largas no comparten lámina.
  expect_identical(.graficos_plan_titulo_par("Sexo", "Grupo de edad"), "Sexo y Grupo de edad")
  expect_identical(.graficos_plan_titulo_par("Sexo", "Grupo de edad", seccion = "Perfil"), "Perfil")
  expect_identical(.graficos_plan_titulo_par("¿Conoce la misión y los propósitos de la Facultad?", "¿Sabe dónde consultar la misión?"), "")
  expect_identical(.graficos_plan_titulo_par("Nivel curricular del estudiante", "Horas de estudio (rangos)"),
                   "Nivel curricular del estudiante y Horas de estudio (rangos)")
  expect_identical(.graficos_plan_titulo_par(strrep("palabra ", 6), strrep("otra ", 6)), "")
  g <- function(t) list(title = t, graf = list(graficador = "p_pie", args = list(var = t)))
  out <- .graficos_plan_pulso_sueltas(list(g("¿Conoce la misión?"), g("¿Sabe dónde consultarla?")))
  expect_identical(vapply(out, function(s) s$payload$titulo, ""), c("¿Conoce la misión?", "¿Sabe dónde consultarla?"))
})

test_that("la portada lleva el tipo de informe, el encargo del cliente y el mes; el objetivo de la Ficha va en su lámina", {
  expect_identical(.graficos_plan_fecha_portada(as.Date("2026-12-18")), "Diciembre, 2026")
  expect_identical(.graficos_plan_fecha_portada(as.Date("2026-03-01")), "Marzo, 2026")
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  local_mocked_bindings(.planner_leer = function(s) list(secciones = list(estudio = list(valor = list(
    nombre = "Percepción", cliente = "Facultad de Arte y Diseño", objetivo = "Conocer la percepción del servicio educativo.")))))
  ap <- .graficos_plan_pulso_apertura(sid, "estudiantes", hoy = as.Date("2026-10-05"))
  expect_identical(vapply(ap, `[[`, "", "tipo"), c("p_slide_portada", "p_slide_objetivo_icono", "p_slide_tabla_tecnica"))
  expect_identical(ap[[1]]$payload$subtitulo, "Informe de resultados")
  expect_identical(ap[[1]]$payload$subtexto, "Por encargo de Facultad de Arte y Diseño")
  expect_identical(ap[[1]]$payload$fecha, "Octubre, 2026")
  expect_identical(ap[[2]]$payload$texto, "Conocer la percepción del servicio educativo.")
  criterios <- vapply(ap[[3]]$payload$filas, `[[`, "", "criterio")
  expect_true("Cliente" %in% criterios)
})

test_that("sin cliente ni objetivo en la Ficha la portada no inventa el encargo y no hay lámina de objetivo", {
  sid <- .pip_sid()
  .pip_solo_estudiantes()
  local_mocked_bindings(.planner_leer = function(s) list(secciones = list(estudio = list(valor = list(nombre = "X", cliente = "", objetivo = "  ")))))
  ap <- .graficos_plan_pulso_apertura(sid, "estudiantes")
  expect_identical(vapply(ap, `[[`, "", "tipo"), c("p_slide_portada", "p_slide_tabla_tecnica"))
  expect_identical(ap[[1]]$payload$subtexto, "")
})
