# Ficha técnica del tablero (plan del Dashboard, etapa E4; dashboard_tablero_ficha.R).
#
# Lo que fija este archivo: los casos salen de la misma función que el conteo
# de casos del tablero; tipo de estudio, ventana de campo y universo solo si
# están DECLARADOS (lo deducido no cuenta y lo que falta va null); la ficha no
# responde al filtro del lector; se pide por POST /resolver como cualquier
# bloque (por id) o con `ficha: true`, y viaja en el paquete.

source("setup-load-all.R")

.tf_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tf_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tf_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tf_declarar <- function(sid, seccion, valor) {
  .planner_declarar(sid, seccion, valor, .planner_leer(session_get(sid))$revision)
}

.tf_ficha_doc <- function() {
  list(cortes = list(variables = list("E2_sex")),
       paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
         list(id = "ficha", tipo = "ficha_tecnica", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 4L)),
         list(id = "casos", tipo = "cifra", posicion = list(col = 6L, fila = 0L, ancho = 6L, alto = 2L),
              consulta = list(medida = "conteo", variables = list()))))))
}

test_that("sin nada declarado: casos, base y ponderación del motor; tipo, campo y universo en null (acnur_acg)", {
  sid <- .tf_abrir()
  fuente <- .tablero_fuente(sid)
  f <- .tablero_ficha_datos(fuente)
  # La misma cifra que el conteo de casos de un bloque Cifra.
  conteo <- .tablero_resolver_consulta(fuente, list(medida = "conteo", variables = list()))
  expect_identical(f$casos, conteo$base)
  expect_identical(f$casos, as.integer(.frecuencias_base_con_peso(fuente$data)))
  expect_identical(f$casos, 1283L)
  expect_identical(f$base, fuente$base)
  expect_false(f$ponderado)
  expect_identical(f$ponderacion$estado, "sin_config")
  expect_null(f$ponderacion$columna)
  expect_null(f$tipo)
  expect_null(f$campo)
  expect_null(f$universo)
  expect_identical(unlist(f$faltan), c("tipo", "campo", "universo"))
  expect_identical(f$minimo_casos, TABLERO_MINIMO_DEFECTO)
  # Lo deducido para fijar los modos no es una declaración.
  s <- session_get(sid)
  expect_null(.planner_leer(s)$secciones$perfiles)
})

test_that("con la Ficha del estudio y Cálculo declarados, trae tipo, campo y universo; lo inferido no cuenta (acnur_acg)", {
  sid <- .tf_abrir()
  .tf_declarar(sid, "perfiles", list(list(tipo = "territorial")))
  .tf_declarar(sid, "ventana", list(inicio = "2026-03-02", fin = "2026-03-21"))
  session_set(sid, "calc_muestra_representatividad",
              list(schema = "representatividad_v1",
                   universo = list(nivel = "distrito", valor = NULL, etiqueta = "Lima Metropolitana",
                                   poblacion = 15000.4, inferido = FALSE)))
  f <- .tablero_ficha_datos(.tablero_fuente(sid), list(suprimir = 6L, insuficiente = 40L))
  expect_identical(f$tipo, "territorial")
  expect_identical(f$campo, list(inicio = "2026-03-02", fin = "2026-03-21"))
  expect_identical(f$universo, list(nivel = "distrito", etiqueta = "Lima Metropolitana", poblacion = 15000L))
  expect_identical(f$faltan, list())
  expect_identical(f$minimo_casos, list(suprimir = 6L, insuficiente = 40L))

  # Un universo deducido (no declarado por quien diseña la muestra) no se publica.
  rep <- session_get(sid)$calc_muestra_representatividad
  rep$universo$inferido <- TRUE
  session_set(sid, "calc_muestra_representatividad", rep)
  f2 <- .tablero_ficha_datos(.tablero_fuente(sid))
  expect_null(f2$universo)
  expect_identical(unlist(f2$faltan), "universo")
})

test_that("la ponderación aplicada viaja como datos, con columna, n efectivo y efecto de diseño", {
  sid <- .tf_abrir()
  fuente <- .tablero_fuente(sid)
  attr(fuente$data, "ponderacion_estado") <- list(status = "aplicada", modo = "columna", peso_columna = "w_final",
                                                  n_eff = 911.2, deff = 1.41)
  fuente$ponderado <- TRUE
  f <- .tablero_ficha_datos(fuente)
  expect_true(f$ponderado)
  expect_identical(f$ponderacion$estado, "aplicada")
  expect_identical(f$ponderacion$modo, "columna")
  expect_identical(f$ponderacion$columna, "w_final")
  expect_equal(f$ponderacion$n_efectivo, 911.2)
  expect_equal(f$ponderacion$deff, 1.41)
})

test_that("con menos casos que el mínimo, los casos van null como el conteo", {
  sid <- .tf_abrir()
  fuente <- .tablero_fuente(sid)
  fuente$data <- fuente$data[1:3, , drop = FALSE]
  f <- .tablero_ficha_datos(fuente)
  expect_null(f$casos)
  r <- .tablero_ficha_resultado(fuente)
  expect_identical(r$base, NA_integer_)
})

test_that("un bloque ficha técnica se resuelve como cualquier bloque y no responde al filtro del lector (acnur_acg)", {
  sid <- .tf_abrir()
  doc <- .tablero_guardar(sid, .tf_ficha_doc(), 0L)
  fuente <- .tablero_fuente(sid)
  pg <- doc$paginas[[1]]
  sin <- .tablero_resolver_bloques(fuente, pg$bloques, doc$cortes, NULL, doc$minimo_casos, pagina = pg, documento = doc)
  expect_identical(names(sin), c("ficha", "casos"))
  expect_identical(sin$ficha$medida, "ficha")
  expect_identical(sin$ficha$ficha$casos, sin$casos$base)
  con <- .tablero_resolver_bloques(fuente, pg$bloques, doc$cortes, list(list(variable = "E2_sex", codigo = "1")),
                                   doc$minimo_casos, pagina = pg, documento = doc)
  expect_identical(con$ficha$corte, list())
  expect_identical(con$ficha$ficha$casos, 1283L)
  expect_lt(con$casos$base, 1283L)
})

test_that("POST /resolver: la ficha por id del bloque guardado y con ficha: true sin guardar (acnur_acg)", {
  sid <- .tf_abrir()
  llamar <- function(body) {
    pr <- mount_dashboard_tablero(plumber::pr())
    eps <- unlist(pr$endpoints, recursive = FALSE)
    hit <- which(vapply(eps, function(e) identical(e$path, "/api/dashboard/tablero/resolver") && "POST" %in% e$verbs, logical(1)))
    req <- new.env(parent = emptyenv())
    req$HTTP_X_PULSO_SESSION <- sid
    req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
    res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
    out <- eps[[hit]]$getFunc()(req, res)
    list(status = as.integer(res$status), json = out)
  }
  suelta <- llamar(list(ficha = TRUE))
  expect_identical(suelta$status, 200L)
  expect_identical(suelta$json$ficha$casos, 1283L)
  expect_identical(suelta$json$resultados, list())
  expect_identical(llamar(list(ficha = "si"))$json$error$code, "E_BAD_REQUEST")

  .tablero_guardar(sid, .tf_ficha_doc(), 0L)
  r <- llamar(list(bloques = list("ficha")))
  expect_identical(r$status, 200L)
  expect_identical(r$json$resultados$ficha$medida, "ficha")
  expect_null(r$json$ficha)
  # El JSON lleva null en lo no declarado, no {} ni la clave ausente.
  txt <- .tablero_cuerpo_json(r$json)
  expect_match(txt, "\"tipo\":null", fixed = TRUE)
  expect_match(txt, "\"campo\":null", fixed = TRUE)
  expect_match(txt, "\"universo\":null", fixed = TRUE)
})

test_that("la ficha viaja en el estado sin filtro del paquete y pasa la lista cerrada (acnur_acg)", {
  sid <- .tf_abrir()
  .tf_declarar(sid, "ventana", list(inicio = "2026-03-02", fin = "2026-03-21"))
  .tf_declarar(sid, "perfiles", list(list(tipo = "territorial")))
  session_set(sid, "calc_muestra_representatividad",
              list(schema = "representatividad_v1",
                   universo = list(nivel = "distrito", etiqueta = "Distrito A", poblacion = 1200, inferido = FALSE)))
  .tablero_guardar(sid, .tf_ficha_doc(), 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  bloques <- vapply(todos$resultados, `[[`, "", "bloque")
  expect_true("ficha" %in% bloques)
  ficha <- todos$resultados[[match("ficha", bloques)]]$resultado$ficha
  expect_identical(ficha$campo$inicio, "2026-03-02")
  expect_identical(ficha$casos, 1283L)
  expect_identical(ficha$tipo, "territorial")
  expect_identical(ficha$universo$poblacion, 1200L)
  # Con filtro no se repite: describe el estudio completo.
  con <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "E2_sex=1.json"))
  expect_false("ficha" %in% vapply(con$resultados, `[[`, "", "bloque"))
})
