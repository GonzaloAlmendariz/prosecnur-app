# "Comparar por" en el paquete publicado (contrato comparar-guardar-publicar, secciones 3, 4.3, 7
# y 8; dashboard_tablero_paquete_comparar.R). Sobre acnur_acg.
#
# Lo que fija este archivo:
#   1. Cada escena comparada escribe `escena~<escena>.json` con una parte por consulta de su vía
#      (cruce, batería, media grupo por grupo, fila mixta, líneas, paneles y sustitución), los
#      grupos que la regla enumeró (`categorias_de_comparar`) y la lista cerrada al día.
#   2. Una cifra, una función: cada resultado del archivo es, celda por celda y base por base, el
#      de `POST /resolver` con la consulta suelta de su parte y los fijos de página en el corte;
#      sin peso, y con peso y la exclusión de Ate en Cruces.
#   3. Un grupo guardado que no existe y una parte que el motor no calcula detienen el armado sin
#      dejar carpeta; el resumen previo cuenta los mismos archivos que el armado.
#   4. Protección estricta: no viaja `categorias_de_comparar`; lo grupo por grupo no se pide.
#   5. La estimación de peso de las comparaciones queda entre el peso real y 30 % por encima.

source("setup-load-all.R")

.tpc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpc_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tpc_b <- function(id, col, fila, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = fila, ancho = 4L, alto = 3L), consulta = consulta)
}
.tpc_e <- function(id, bloques, comparar, filtro = list(), pagina = "p1", composicion = NULL) {
  list(id = id, encuadre = list(pagina = pagina, bloques = bloques, principal = NULL),
       composicion = composicion %||% (if (length(bloques) == 1L) "uno-ancho" else "dos-lado"),
       estado = list(filtro = filtro, comparar = comparar))
}
.tpc_en <- function(bloque, grupos = NULL, forma = NULL) list(bloque = bloque, lado = NULL, filtro = list(),
                                                            comparar_forma = forma, comparar_grupos = grupos)

.TPC_ITEMS <- list(list(id = "i_casos", medida = "conteo", variables = list()),
                   list(id = "i_conf", medida = "frecuencia", variables = list("A7_trust"), codigo = "4"),
                   list(id = "i_edad", medida = "media", variables = list("E1_age")))

.tpc_doc <- function(escenas = .tpc_escenas(), proteccion = "aviso", cortes = list("M5_district", "M3_edu")) list(
  proteccion = proteccion,
  cortes = list(variables = cortes, cruzar_dos = TRUE),
  escalas = list(confirmadas = list("likert")),
  paginas = list(
    list(id = "p1", nombre = "Panorama", bloques = list(
      .tpc_b("conf", 0L, 0L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))),
      .tpc_b("bat", 4L, 0L, "escala", list(medida = "frecuencia",
                                          variables = list("A1_leg", "A2_leg_inv", "A3_int", "A4_eco", "A5_soc", "A6_sec_inv", "A7_trust"))),
      .tpc_b("edad", 8L, 0L, "cifra", list(medida = "media", variables = list("E1_age"))),
      .tpc_b("fila", 0L, 3L, "fila_cifras", list(medida = "conteo", variables = list(), items = .TPC_ITEMS)),
      .tpc_b("empleo", 4L, 3L, "cruce", list(medida = "cruce", variables = list("M4_employment"), cruce = "E2_sex")),
      .tpc_b("leg", 8L, 3L, "lineas", list(medida = "promedio", variables = list("A1_leg"), cruce = "E2_sex")))),
    # Una página con filtro fijo: la parte por grupo lo lleva en su corte (contrato, 4.3).
    list(id = "p2", nombre = "Mujeres", filtro = list(variable = "E2_sex", codigo = "2"), bloques = list(
      .tpc_b("edad_m", 0L, 0L, "cifra", list(medida = "media", variables = list("E1_age")))))),
  recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = escenas)))

.tpc_escenas <- function() list(
  .tpc_e("e_cruce", list(.tpc_en("conf"), .tpc_en("bat")), "M5_district", filtro = list(list(variable = "M3_edu", codigo = "3"))),
  .tpc_e("e_grupos", list(.tpc_en("edad"), .tpc_en("leg")), "M3_edu"),
  .tpc_e("e_items", list(.tpc_en("fila", grupos = list("smp", "sjl", "ate"))), "M5_district"),
  .tpc_e("e_paneles", list(.tpc_en("empleo", forma = "paneles")), "M3_edu"),
  .tpc_e("e_sust", list(.tpc_en("empleo")), "M5_district"),
  .tpc_e("e_fijo", list(.tpc_en("edad_m")), "M3_edu", pagina = "p2"))

.tpc_guardar <- function(sid, doc = .tpc_doc()) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)

# Las escenas viajan en la entrega del recorrido r1, aparte del dashboard.
.tpc_armar <- function(sid, envir = parent.frame()) {
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  ix <- .tablero_paquete_armar(sid, destino, recorrido = "r1")
  list(destino = destino, indice = ix)
}

.tpc_escena <- function(p, id) .tablero_paquete_leer(file.path(p$destino, "datos", "_recorridos", "r1", paste0("escena~", id, ".json")))

.tpc_partes <- function(x) vapply(x$resultados, function(r) paste(r$bloque, r$via, r$parte %||% "-", sep = "|"), "")

# Peso y exclusión de Ate en distrito, como los demás tests ponderados del tablero.
.tpc_configurar <- function(sid, peso, excluir) {
  cfg <- .analitica_config_get(sid)
  if (peso) cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  distrito <- if (excluir) list(name = "M5_district", excluidas = list("ate")) else list(name = "M5_district")
  cfg$cruces$cruces_vars <- list(distrito, list(name = "M3_edu"))
  .analitica_config_set(sid, cfg)
  invisible(sid)
}

# Celdas de un resultado por (código, segmento), con lo que se compara.
.tpc_celdas <- function(r) {
  out <- list()
  todas <- c(r$celdas %||% list(), unlist(lapply(r$partes %||% list(), function(p) {
    lapply(p$resultado$celdas, function(c) { c$parte <- p$clave; c })
  }), recursive = FALSE))
  for (c in todas) {
    k <- paste(c$parte %||% "", c$codigo %||% "NA", c$segmento_codigo %||% "", sep = "|")
    out[[k]] <- list(valor = c$valor, n = c$n, denominador = c$denominador, estado = c$estado)
  }
  out[order(names(out))]
}

.tpc_bases <- function(r) {
  c(list(base = r$base), lapply(r$partes %||% list(), function(p) p$resultado$base))
}

# La consulta suelta tal como viajaría: el mismo escritor JSON del paquete (15 cifras, NA como null).
.tpc_ida_vuelta <- function(r) {
  f <- tempfile(fileext = ".json")
  on.exit(unlink(f))
  .tablero_paquete_json(r, f)
  .tablero_paquete_leer(f)
}

# 4.3: cada parte publicada contra la consulta suelta de `POST /resolver`.
.tpc_una_funcion <- function(sid, p, ponderado) {
  plan <- .tablero_paquete_comparar_plan(.tablero_ctx(sid, .tablero_documento_con_graficos(.tablero_leer(session_get(sid)))),
                                          .tablero_leer(session_get(sid)))
  vistas <- 0L
  for (cm in plan) {
    archivo <- .tpc_escena(p, cm$escena)
    for (en in cm$entradas) for (parte in Filter(function(x) !is.null(x$consulta), en$pedido$partes)) {
      pub <- Filter(function(r) identical(r$bloque, en$bloque$id) && identical(r$parte %||% NULL, parte$parte %||% NULL),
                    archivo$resultados)
      expect_length(pub, 1L)
      cb <- .tablero_comparar_cabe(parte$bloque, en$pagina, en$pares, en$territorio)
      # El corte de la consulta suelta: los fijos de página y la parte del lector (el filtro fijo del
      # bloque, como el del grupo, va en la consulta).
      corte <- c(if (!is.null(en$pagina$filtro)) list(en$pagina$filtro[c("variable", "codigo")]), cb$lector)
      suelta <- .tpc_ida_vuelta(.tablero_resolver_consultas(sid, list(x = parte$consulta), corte = corte)$x)
      info <- paste(cm$escena, en$bloque$id, parte$parte %||% "-")
      expect_identical(isTRUE(suelta$ponderado), ponderado, info = info)
      expect_identical(.tpc_celdas(pub[[1]]$resultado), .tpc_celdas(suelta), info = info)
      expect_identical(.tpc_bases(pub[[1]]$resultado), .tpc_bases(suelta), info = info)
      vistas <- vistas + 1L
    }
  }
  vistas
}

test_that("paquete: cada vía escribe sus partes, sus grupos y una cifra igual a la de POST /resolver (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpc_abrir()
  .tpc_guardar(sid)
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
  p <- .tpc_armar(sid)
  # Cruce y batería: una parte cada una, con el corte de la escena.
  cruce <- .tpc_escena(p, "e_cruce")
  expect_identical(.tpc_partes(cruce), c("conf|cruce|-", "bat|cruce|-"))
  expect_identical(cruce$resultados[[1]]$corte, list(list(variable = "M3_edu", codigo = "3")))
  expect_length(cruce$resultados[[2]]$resultado$partes, 7L)
  expect_identical(cruce$categorias_de_comparar[[1]]$comparar, "M5_district")
  expect_identical(cruce$categorias_de_comparar[[1]]$corte, list(list(variable = "M3_edu", codigo = "3")))
  d <- .tablero_fuente(sid)$data
  n_smp <- sum(as.character(d$M5_district) == "smp" & as.character(d$M3_edu) == "3" & .peso_vec(d) > 0, na.rm = TRUE)
  smp <- Filter(function(c) identical(c$codigo, "smp"), cruce$categorias_de_comparar[[1]]$categorias)[[1]]
  expect_identical(smp$n, as.integer(n_smp))
  expect_false("menos_del_minimo" %in% names(smp))
  # Media y líneas grupo por grupo; parte = código del grupo; el corte trae el filtro del grupo.
  grupos <- .tpc_escena(p, "e_grupos")
  expect_identical(.tpc_partes(grupos), c(paste0("edad|grupos|", 1:3), paste0("leg|grupos|", 1:3)))
  expect_identical(grupos$resultados[[1]]$corte, list(list(variable = "M3_edu", codigo = "1")))
  # Fila mixta: el porcentaje del cruce de su ítem; casos y media grupo por grupo con los guardados.
  items <- .tpc_escena(p, "e_items")
  expect_identical(.tpc_partes(items), c("fila|items|i_conf", "fila|items|@smp", "fila|items|@sjl", "fila|items|@ate"))
  # Paneles (3 grupos, 3 segmentos) y sustitución (6 grupos).
  expect_identical(.tpc_partes(.tpc_escena(p, "e_paneles")), paste0("empleo|grupos|", 1:3))
  sust <- .tpc_escena(p, "e_sust")
  expect_identical(.tpc_partes(sust), "empleo|sustitucion|-")
  expect_identical(sust$resultados[[1]]$resultado$cruce, "M5_district")
  # Página con filtro fijo: el corte de la parte lleva el filtro del grupo y el de la página.
  fijo <- .tpc_escena(p, "e_fijo")
  expect_identical(fijo$resultados[[1]]$corte, list(list(variable = "M3_edu", codigo = "1"), list(variable = "E2_sex", codigo = "2")))
  # La base viaja como código.
  expect_match(cruce$resultados[[1]]$resultado$base_datos %||% "b1", "^b[0-9]+$")
  # Una cifra, una función: cada parte publicada es la de la consulta suelta.
  expect_gte(.tpc_una_funcion(sid, p, ponderado = FALSE), 19L)
  # Resumen previo igual al armado, también con las escenas de cada vía y, desde e74c01d98, con los archivos de
  # "Comparar por" de cada página (clase "comparar").
  res <- .tablero_publicar_resumen(sid, recorrido = "r1")
  datos <- sum(vapply(p$indice$archivos, function(a) a$clase %in% c("datos", "comparar"), logical(1)))
  expect_identical(res$archivos_de_datos, as.integer(datos))
})

test_that("una cifra, una función también con peso y con Ate fuera de Cruces; sin los fijos de página no cuadra", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpc_abrir()
  .tpc_configurar(sid, peso = TRUE, excluir = TRUE)
  # Con una exclusión en Cruces el motor no publica un cruce con filtro (dashboard_tablero_base_de_cruces.R):
  # sin filtros declarados ni filtro de escena, y sin los paneles de un cruce, que piden cada grupo como filtro.
  escenas <- .tpc_escenas()[-4]
  escenas[[1]]$estado$filtro <- list()
  # Las líneas también piden cada grupo como filtro sobre un segmento: fuera de esta prueba.
  escenas[[2]]$encuadre$bloques <- escenas[[2]]$encuadre$bloques[1]
  escenas[[2]]$composicion <- "uno-ancho"
  .tpc_guardar(sid, .tpc_doc(escenas, cortes = list()))
  p <- .tpc_armar(sid)
  expect_gte(.tpc_una_funcion(sid, p, ponderado = TRUE), 13L)
  # Rojo: la parte por grupo de la página con filtro, pedida sin el fijo de la página, da otra cifra.
  fijo <- .tpc_escena(p, "e_fijo")$resultados[[1]]
  q <- .tablero_consulta_del_grupo(list(medida = "media", variables = list("E1_age")), "M3_edu", "1")
  sin_fijo <- .tpc_ida_vuelta(.tablero_resolver_consultas(sid, list(x = q))$x)
  expect_false(identical(.tpc_bases(fijo$resultado), .tpc_bases(sin_fijo)))
})

test_that("un grupo guardado que no existe y una parte que el motor no calcula detienen el armado sin dejar carpeta", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpc_abrir()
  escenas <- .tpc_escenas()
  escenas[[3]]$encuadre$bloques[[1]]$comparar_grupos <- list("smp", "zz")
  .tpc_guardar(sid, .tpc_doc(escenas))
  rev <- .tablero_recorridos_revision(sid)
  avisos <- unlist(lapply(rev$recorridos[[1]]$pasos, function(x) vapply(x$avisos, function(a) paste(x$paso, a$codigo, a$valor, sep = "|"), "")))
  expect_identical(avisos, "e_items|comparar_grupos_no_aplica|zz")
  destino <- file.path(withr::local_tempdir(), "p")
  e <- .tpc_error(.tablero_paquete_armar(sid, destino, recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  expect_false(dir.exists(destino))
  # Una parte que el motor no calcula: comparar_no_calcula con el código del motor. La carpeta de
  # destino ya existe vacía: si el cálculo corriera después de crearla, la limpieza del armado la
  # borraría; como corre antes, queda intacta.
  .tpc_guardar(sid)
  dir.create(destino)
  local_mocked_bindings(.tablero_paquete_comparar_parte = function(ctx, en, parte, codigos, declaradas) {
    if (identical(en$bloque$id, "edad")) stop_api(400, "E_TABLERO_CONSULTA", "La consulta no se puede calcular.")
    list()
  })
  e <- .tpc_error(.tablero_paquete_armar(sid, destino, recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  aviso <- e$details$recorridos[[1]]$pasos[[1]]$avisos[[1]]
  expect_identical(aviso[c("codigo", "bloque", "motivo")], list(codigo = "comparar_no_calcula", bloque = "edad", motivo = "E_TABLERO_CONSULTA"))
  expect_identical(e$details$recorridos[[1]]$pasos[[1]]$paso, "e_grupos")
  expect_true("comparar_no_calcula" %in% TABLERO_RECORRIDO_AVISOS)
  expect_true(dir.exists(destino))
  expect_length(list.files(destino, all.files = TRUE, no.. = TRUE), 0L)
})

test_that("protección estricta: sin categorias_de_comparar; lo grupo por grupo no se pide y la revisión lo dice", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpc_abrir()
  doc <- .tablero_guardar(sid, .tpc_doc(proteccion = "estricta"), .tablero_leer(session_get(sid))$revision)
  plan <- .tablero_paquete_comparar_plan(.tablero_ctx(sid, .tablero_documento_con_graficos(doc)), doc)
  causa <- function(escena, bloque) {
    cm <- Filter(function(x) identical(x$escena, escena), plan)[[1]]
    Filter(function(en) identical(en$bloque$id, bloque), cm$entradas)[[1]]$pedido
  }
  expect_identical(causa("e_grupos", "edad")$causa$tipo, "estricta")
  expect_identical(causa("e_grupos", "leg")$causa$tipo, "estricta")
  expect_identical(causa("e_items", "fila")$causa$tipo, "estricta")
  expect_identical(causa("e_paneles", "empleo")$sustituida, list(antes = "E2_sex", ahora = "M3_edu"))
  expect_null(causa("e_cruce", "conf")$elegidos)
  expect_true(all(vapply(plan, function(cm) !length(cm$categorias), logical(1))))
  # Las causas del documento detienen el armado: la revisión las lista.
  rev <- .tablero_recorridos_revision(sid)
  motivos <- unlist(lapply(rev$recorridos[[1]]$pasos, function(x) vapply(x$avisos, function(a) paste(x$paso, a$motivo %||% "", sep = "|"), "")))
  expect_true(all(c("e_grupos|estricta", "e_items|estricta", "e_fijo|estricta") %in% motivos))
  # Con solo cruce y sustitución el paquete se arma, sin `categorias_de_comparar`.
  .tablero_guardar(sid, .tpc_doc(.tpc_escenas()[c(1, 4)], proteccion = "estricta"), .tablero_leer(session_get(sid))$revision)
  p <- .tpc_armar(sid)
  for (id in c("e_cruce", "e_paneles")) expect_false("categorias_de_comparar" %in% names(.tpc_escena(p, id)), info = id)
  expect_identical(.tpc_partes(.tpc_escena(p, "e_paneles")), "empleo|sustitucion|-")
})

test_that("la estimación de peso de las comparaciones queda entre el peso real y 30 % por encima", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpc_abrir()
  doc <- .tpc_guardar(sid)
  p <- .tpc_armar(sid)
  rutas <- list.files(file.path(p$destino, "datos", "_recorridos", "r1"), pattern = "^escena~.*\\.json$", full.names = TRUE)
  expect_length(rutas, 6L)
  real <- sum(file.size(rutas))
  ctx <- .tablero_ctx(sid, .tablero_documento_con_graficos(doc))
  plan <- .tablero_paquete_comparar_plan(ctx, doc)
  estimado <- .tablero_paquete_comparar_bytes(session_get(sid), plan, .tablero_documento_con_graficos(doc), .tablero_ctx_activa(ctx))
  cat(sprintf("\n[paquete-comparar] comparaciones estimadas %d, reales %d (%+.1f %%)\n", as.integer(estimado), as.integer(real),
              100 * (estimado / real - 1)))
  expect_gte(estimado, real)
  expect_lte(estimado, 1.3 * real)
  # La batería comparada sola: 7 preguntas de 5 opciones por 6 distritos.
  bat <- .tpc_escena(p, "e_cruce")
  expect_identical(length(bat$resultados[[2]]$resultado$partes), 7L)
  # Rojo: con 2.5 kB por comparación, como antes, la estimación queda por debajo del peso real.
  expect_lt(length(Filter(.tablero_paquete_comparar_escribe, plan)) * TABLERO_HTML_BYTES_POR_ESCENA, real)
})
