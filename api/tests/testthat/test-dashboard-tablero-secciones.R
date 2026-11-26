# Nombres de las secciones del instrumento en el tablero (prueba con un estudio
# real, 2026-11-26, D6 y D5): sin la marca de Markdown, un grupo sin etiqueta
# con su nombre en llano y el título de partida de una batería.

source("setup-load-all.R")

test_that("la marca de Markdown y HTML del formulario no llega al tablero", {
  expect_identical(.tablero_sin_markdown("### MÓDULO A. INFORMACIÓN GENERAL"), "MÓDULO A. INFORMACIÓN GENERAL")
  expect_identical(.tablero_sin_markdown("## Bloque laboral ##"), "Bloque laboral")
  expect_identical(.tablero_sin_markdown("**Experiencia** _laboral_"), "Experiencia laboral")
  expect_identical(.tablero_sin_markdown("__NO LEER __ Nota"), "NO LEER Nota")
  expect_identical(.tablero_sin_markdown("<span style='color:red'>Datos</span> generales"), "Datos generales")
  # Lo que no es marca queda igual: un guion bajo dentro de una palabra, un asterisco suelto, los saltos de línea.
  expect_identical(.tablero_sin_markdown("Uso de la red_social 5 * 2"), "Uso de la red_social 5 * 2")
  expect_identical(.tablero_sin_markdown("Primero.\n\nSegundo."), "Primero.\n\nSegundo.")
  expect_identical(.tablero_sin_markdown(NA_character_), NA_character_)
})

test_that("un grupo sin etiqueta se llama por su nombre en el instrumento; sin nombre legible, queda sin nombre", {
  expect_identical(.tablero_nombre_de_grupo("### MÓDULO B", "modulo_b"), "MÓDULO B")
  expect_identical(.tablero_nombre_de_grupo(NA_character_, "consentimiento_informado"), "Consentimiento informado")
  expect_identical(.tablero_nombre_de_grupo("", "datos.del_hogar"), "Datos del hogar")
  expect_identical(.tablero_nombre_de_grupo("   ", "g1"), NA_character_)
  expect_identical(.tablero_nombre_de_grupo(NULL, NULL), NA_character_)
})

test_that("el título de una batería es su sección, la nota que la abre si la sección tiene varias, o el enunciado común", {
  v <- function(etiqueta, seccion = "### MÓDULO C. GOBIERNO", contexto = NA_character_) {
    list(etiqueta = etiqueta, seccion = list(id = "c", etiqueta = seccion), contexto = contexto)
  }
  nota <- "¿Qué tan de acuerdo estás con las siguientes afirmaciones?"
  tramo <- list(v("Confío en el rectorado", contexto = nota), v("Los cargos se otorgan bien", contexto = nota))
  expect_identical(.tablero_titulo_de_bateria(tramo, 1L), "MÓDULO C. GOBIERNO")
  expect_identical(.tablero_titulo_de_bateria(tramo, 2L), nota)
  sin_seccion <- list(v("¿Con qué frecuencia usas WhatsApp?", seccion = NA_character_),
                      v("¿Con qué frecuencia usas Instagram?", seccion = NA_character_))
  expect_identical(.tablero_titulo_de_bateria(sin_seccion, 1L), "¿Con qué frecuencia usas")
  expect_identical(.tablero_enunciado_comun(c("Confío en que", "Los cargos de")), NA_character_)
  # El común no termina colgando de una preposición.
  expect_identical(.tablero_enunciado_comun(c("Nivel de confianza en la policía", "Nivel de confianza en el municipio")), "Nivel de confianza")
})

test_that("el resumen de la fuente y la plantilla Preguntas nombran las secciones sin Markdown (acnur_acg)", {
  pulso <- system.file("reference_projects", "acnur_acg", "acnur_acg.pulso", package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "acnur_acg", "acnur_acg.pulso")
  testthat::skip_if_not(file.exists(pulso), "sin el proyecto acnur_acg")
  copia <- withr::local_tempdir()
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id))
  fuente <- .tablero_fuente(ld$session_id)
  sv <- fuente$survey
  grupos <- which(as.character(sv$type) == "begin_group")
  # El primer grupo con preguntas lleva la marca de un encabezado; el segundo, ninguna etiqueta.
  con_marca <- grupos[[2]]
  sin_etiqueta <- grupos[[3]]
  sv$label[[con_marca]] <- paste("###", sv$label[[con_marca]])
  nombre_sin <- as.character(sv$name[[sin_etiqueta]])
  sv$label[[sin_etiqueta]] <- NA_character_
  fuente$survey <- sv
  vars <- .tablero_fuente_resumen(fuente)$variables
  etiquetas <- unique(unlist(lapply(vars, function(x) x$seccion_raiz$etiqueta)))
  expect_false(any(grepl("#", etiquetas, fixed = TRUE)))
  ids <- vapply(vars, function(x) as.character(x$seccion_raiz$id %||% ""), "")
  sin <- vars[[which(ids == nombre_sin)[[1]]]]
  expect_identical(sin$seccion_raiz$etiqueta, .tablero_nombre_de_grupo(NA_character_, nombre_sin))
  # La plantilla Preguntas nombra la página con la etiqueta limpia.
  paginas <- .tablero_plantilla_preguntas(fuente, variables = vars)$documento$paginas
  nombres <- vapply(paginas, `[[`, "", "nombre")
  expect_false(any(grepl("#", nombres, fixed = TRUE)))
  # Una batería sola en su sección se titula con la sección, no con "Escala".
  escalas <- Filter(function(b) identical(b$tipo, "escala"), unlist(lapply(paginas, `[[`, "bloques"), recursive = FALSE))
  expect_gt(length(escalas), 0L)
  for (b in escalas) expect_true(is.character(b$aspecto$titulo) && nzchar(b$aspecto$titulo), info = b$id)
})
