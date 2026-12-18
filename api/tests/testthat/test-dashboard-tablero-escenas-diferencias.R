# Tarjeta de diferencias guardada en una escena (dashboard_tablero_escenas_diferencias.R;
# contrato E3, 21.1 y 21.2; tests 1, 2 y 4 de 21.7).
#
#   1. Cada regla "al guardar" falla con E_TABLERO_INVALIDO y su campo; sin la comprobación
#      el caso pasa (discriminante con la función mutada).
#   2. Un documento sin `diferencias` se lee como null y el GET escribe "diferencias":null.
#   4. Cada aviso y cada motivo de la revisión aparece en un documento preparado, y un aviso
#      detiene el armado con E_TABLERO_RECORRIDO.

source("setup-load-all.R")

.ted_leer <- function(nombre) {
  jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", nombre), warn = FALSE, encoding = "UTF-8"),
                           collapse = "\n"), simplifyVector = FALSE)
}
.ted_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

# Escenas del fixture con tarjeta: 8 (e_dos_principal, sin lados) y 15 (e_comparacion_bloques, lado b).
.TED_SIMPLE <- 8L
.TED_LADOS <- 15L

# --- 1. Al guardar --------------------------------------------------------------------------

.ted_casos_guardar <- function() {
  D <- function(i, f) function(d) { d$recorridos[[1]]$pasos[[i]]$estado <- f(d$recorridos[[1]]$pasos[[i]]$estado); d }
  dif <- function(i, f) D(i, function(e) { e$diferencias <- f(e$diferencias); e })
  list(
    no_objeto = list(dif(.TED_SIMPLE, function(x) "A7_trust"), "estado.diferencias",
                     "La tarjeta de diferencias de la escena debe ser un objeto."),
    clave_desconocida = list(dif(.TED_SIMPLE, function(x) { x$nota <- "x"; x }), "nota",
                             "La tarjeta de diferencias trae un campo que no se conoce: 'nota'."),
    sin_bloque = list(dif(.TED_SIMPLE, function(x) { x["bloque"] <- list(NULL); x }), "estado.diferencias.bloque",
                      "'diferencias.bloque' debe ser"),
    variable_con_espacio = list(dif(.TED_SIMPLE, function(x) { x$variable <- "A7 trust"; x }), "estado.diferencias.variable",
                                "'diferencias.variable' debe ser"),
    sin_variable = list(dif(.TED_SIMPLE, function(x) { x["variable"] <- list(NULL); x }), "estado.diferencias.variable",
                        "'diferencias.variable' debe ser"),
    codigo_vacio = list(dif(.TED_SIMPLE, function(x) { x$codigo <- " "; x }), "estado.diferencias.codigo",
                        "'diferencias.codigo' debe ser"),
    sin_por = list(dif(.TED_SIMPLE, function(x) { x["por"] <- list(NULL); x }), "estado.diferencias.por",
                   "'diferencias.por' debe ser"),
    otra_no_codigo = list(dif(.TED_SIMPLE, function(x) { x$otra <- list("1", "2"); x }), "estado.diferencias.otra",
                          "'diferencias.otra' debe ser"),
    lado_desconocido = list(dif(.TED_LADOS, function(x) { x$lado <- "c"; x }), "estado.diferencias.lado",
                            "'diferencias.lado' debe ser"),
    bloque_fuera_del_encuadre = list(dif(.TED_SIMPLE, function(x) { x$bloque <- "b_mapa"; x }), "estado.diferencias.bloque",
                                     "La tarjeta de diferencias sale del bloque 'b_mapa', que no está en el encuadre de la escena."),
    lado_que_no_muestra_el_bloque = list(dif(.TED_LADOS, function(x) { x$lado <- "a"; x }), "estado.diferencias.bloque",
                                         "sale del bloque 'b_informacion'"),
    sin_lado_en_comparacion = list(dif(.TED_LADOS, function(x) { x["lado"] <- list(NULL); x }), "estado.diferencias.lado",
                                   "En una comparación la tarjeta dice de qué lado sale."),
    lado_fuera_de_comparacion = list(dif(.TED_SIMPLE, function(x) { x$lado <- "a"; x }), "estado.diferencias.lado",
                                     "Solo una comparación tiene lados."),
    por_igual_a_variable = list(dif(.TED_SIMPLE, function(x) { x$por <- "A7_trust"; x }), "estado.diferencias.por",
                                "La pregunta no se compara por sí misma: elige otro grupo."),
    otra_con_total = list(dif(.TED_SIMPLE, function(x) { x$por <- "total"; x$otra <- "2"; x }), "estado.diferencias.otra",
                          "'Con otra respuesta' se compara por un grupo: 'otra' no va con 'por' igual a 'total'."),
    otra_igual_a_codigo = list(dif(.TED_SIMPLE, function(x) { x$otra <- "1"; x }), "estado.diferencias.otra",
                               "'otra' tiene que ser otra respuesta de la pregunta, no la misma."),
    con_comparar = list(D(.TED_SIMPLE, function(e) { e$comparar <- "M3_edu"; e }), "estado.diferencias",
                        "La escena compara por una pregunta o muestra una tarjeta de diferencias, no las dos.")
  )
}

test_that("cada regla de la tarjeta al guardar falla con E_TABLERO_INVALIDO, su campo y su mensaje", {
  base <- .ted_leer("documento-v1-completo.json")
  t <- .tablero_normalizar(base)
  expect_identical(t, base)   # el fixture ya está normalizado, con dos tarjetas
  expect_identical(t$recorridos[[1]]$pasos[[.TED_SIMPLE]]$estado$diferencias,
                   list(bloque = "b_confianza", lado = NULL, variable = "A7_trust", codigo = "1", por = "E2_sex", otra = NULL))
  expect_identical(t$recorridos[[1]]$pasos[[.TED_LADOS]]$estado$diferencias$lado, "b")
  casos <- .ted_casos_guardar()
  for (nombre in names(casos)) {
    caso <- casos[[nombre]]
    e <- .ted_error(.tablero_normalizar(caso[[1]](base)))
    expect_s3_class(e, "api_error")
    expect_identical(e$code, "E_TABLERO_INVALIDO", info = nombre)
    expect_identical(e$details$campo, caso[[2]], info = nombre)
    expect_true(grepl(caso[[3]], e$message, fixed = TRUE), info = paste(nombre, e$message))
  }
  fuera <- .ted_error(.tablero_normalizar(casos$bloque_fuera_del_encuadre[[1]](base)))
  expect_identical(fuera$details[c("bloque", "lado")], list(bloque = "b_mapa", lado = NA_character_))
  expect_identical(fuera$details$paso, "e_dos_principal")
  # Un código numérico se guarda como texto, igual que la opción resaltada.
  num <- casos$no_objeto[[1]](base)
  num$recorridos[[1]]$pasos[[.TED_SIMPLE]]$estado$diferencias <- list(bloque = "b_confianza", variable = "A7_trust",
                                                                       codigo = 1, por = "total")
  d <- .tablero_normalizar(num)$recorridos[[1]]$pasos[[.TED_SIMPLE]]$estado$diferencias
  expect_identical(d, list(bloque = "b_confianza", lado = NULL, variable = "A7_trust", codigo = "1", por = "total", otra = NULL))
})

test_that("sin la comprobación de la tarjeta, los casos pasan (el test discrimina)", {
  base <- .ted_leer("documento-v1-completo.json")
  casos <- .ted_casos_guardar()
  cruzados <- c("bloque_fuera_del_encuadre", "lado_que_no_muestra_el_bloque", "sin_lado_en_comparacion",
                "lado_fuera_de_comparacion", "con_comparar")
  local_mocked_bindings(.tablero_exigir_diferencias = function(...) invisible(TRUE))
  for (nombre in cruzados) expect_null(.ted_error(.tablero_normalizar(casos[[nombre]][[1]](base))), info = nombre)
  local_mocked_bindings(.tablero_norm_diferencias = function(x, contexto) .tablero_nulo(x))
  for (nombre in c("no_objeto", "por_igual_a_variable", "otra_igual_a_codigo", "otra_con_total")) {
    expect_null(.ted_error(.tablero_normalizar(casos[[nombre]][[1]](base))), info = nombre)
  }
})

# --- 2. Documento anterior sin la clave --------------------------------------------------------

.ted_cable <- function(val) {
  res <- new.env(parent = emptyenv())
  res$setHeader <- function(...) invisible(NULL)
  res$toResponse <- function() list(body = res$body)
  out <- .api_serializer()(val, list(), res, function(req, res, err) stop(err))
  cuerpo <- if (is.raw(out$body)) rawToChar(out$body) else as.character(out$body)
  jsonlite::fromJSON(cuerpo, simplifyVector = FALSE)
}

test_that("un documento sin 'diferencias' se lee como null y el GET escribe \"diferencias\":null", {
  base <- .ted_leer("documento-v1-completo.json")
  viejo <- base
  for (i in seq_along(viejo$recorridos[[1]]$pasos)) viejo$recorridos[[1]]$pasos[[i]]$estado$diferencias <- NULL
  expect_false(any(vapply(viejo$recorridos[[1]]$pasos, function(p) "diferencias" %in% names(p$estado), logical(1))))
  t <- .tablero_normalizar(viejo)
  for (p in t$recorridos[[1]]$pasos) {
    expect_true("diferencias" %in% names(p$estado), info = p$id)
    expect_null(p$estado$diferencias)
    expect_identical(names(p$estado), .TABLERO_CLAVES_ESTADO)
  }
  cuerpo <- .tablero_cuerpo_json(list(ok = TRUE, documento = t))
  n <- lengths(regmatches(cuerpo, gregexpr('"diferencias":null', cuerpo, fixed = TRUE)))
  expect_identical(n, length(t$recorridos[[1]]$pasos))
  # Por el cable del GET y de vuelta por el PUT, con y sin tarjeta.
  vuelta <- function(x) jsonlite::fromJSON(.tablero_cuerpo_json(list(documento = x)), simplifyVector = FALSE)$documento
  expect_identical(.tablero_normalizar(vuelta(t)), t)
  expect_identical(.tablero_normalizar(vuelta(.tablero_normalizar(base))), .tablero_normalizar(base))
  # El serializador de la API escribe NULL como {}: la tarjeta y sus campos vacíos se leen como null.
  cable <- .ted_cable(list(estado = t$recorridos[[1]]$pasos[[3]]$estado,
                           tarjeta = .tablero_normalizar(base)$recorridos[[1]]$pasos[[.TED_SIMPLE]]$estado$diferencias))
  expect_identical(cable$estado$diferencias, setNames(list(), character(0)))
  vacio <- base
  vacio$recorridos[[1]]$pasos[[3]]$estado$diferencias <- cable$estado$diferencias
  vacio$recorridos[[1]]$pasos[[.TED_SIMPLE]]$estado$diferencias <- cable$tarjeta
  expect_identical(.tablero_normalizar(vacio), .tablero_normalizar(base))
  # Un recorrido con láminas (migrado a escenas) también sale con la clave.
  legado <- .tablero_normalizar(.ted_leer("recorrido-laminas-legado.json"))
  expect_true(all(vapply(legado$recorridos[[1]]$pasos, function(p) "diferencias" %in% names(p$estado) &&
                           is.null(p$estado$diferencias), logical(1))))
})

# --- 4. Avisos de la revisión ------------------------------------------------------------------

# Una escena con una entrada y su tarjeta; `l` es la entrada del índice de la revisión.
.ted_escena <- function(d, filtro = list(), filtro_entrada = list()) {
  list(id = "e1", estado = list(filtro = filtro, resaltada = NULL, comparar = NULL, diferencias = d),
       encuadre = list(pagina = "p1", bloques = list(list(bloque = d$bloque, lado = d$lado, filtro = filtro_entrada))))
}
.ted_d <- function(...) modifyList(list(bloque = "leg", lado = NULL, variable = "A1_leg", codigo = "4", por = "M5_district",
                                        otra = NULL), list(...))
.ted_l <- function(consulta = list(medida = "frecuencia", variables = list("A1_leg")), tipo = "barras", filtro_pagina = NULL,
                   base = "b1") {
  list(bloque = list(id = "leg", tipo = tipo, consulta = consulta), pagina = list(id = "p1", filtro = filtro_pagina),
       base = base)
}
.TED_POR_VAR <- list(
  A1_leg = list(opciones = list(list(codigo = "4"), list(codigo = "5"))),
  M5_district = list(sirve_como_corte = TRUE, categorias = list(list(codigo = "ate"))),
  E2_sex = list(sirve_como_corte = TRUE, categorias = list(list(codigo = "1"), list(codigo = "2"))),
  D1_information = list(opciones = list(list(codigo = "1")), sirve_como_corte = FALSE))
.ted_doc <- function(cortes = list("M5_district", "E2_sex"), excluidas = list()) {
  list(cortes = list(variables = cortes), excluidas = excluidas, paginas = list(list(id = "p1", filtro = NULL)))
}

.ted_avisos <- function(d, l = .ted_l(), doc = .ted_doc(), por_var = .TED_POR_VAR, varias = FALSE, activa = NULL, ...) {
  doc$paginas <- list(l$pagina)   # la página proyectada de la base del bloque es la del bloque
  .tablero_escena_avisos_diferencias(.ted_escena(d, ...), l, por_var, doc, varias = varias, activa = activa)
}

test_that("revisión: cada motivo de diferencias_no_aplica sale con su campo, y la tarjeta que se calcula no avisa", {
  expect_length(.ted_avisos(.ted_d()), 0L)
  esperar <- function(avisos, motivo, campo, valor) {
    expect_length(avisos, 1L)
    a <- avisos[[1]]
    expect_identical(a$codigo, "diferencias_no_aplica", info = motivo)
    expect_identical(a$motivo, motivo)
    expect_identical(a$campo, campo, info = motivo)
    expect_identical(a$valor, valor, info = motivo)
    expect_identical(a$bloque, "leg", info = motivo)
    expect_true(nzchar(a$mensaje))
  }
  esperar(.ted_avisos(.ted_d(variable = "A7_trust")), "bloque_sin_pregunta", "estado.diferencias.variable", "A7_trust")
  esperar(.ted_avisos(.ted_d(), l = .ted_l(consulta = NULL, tipo = "texto")), "bloque_sin_pregunta",
          "estado.diferencias.variable", "A1_leg")
  esperar(.ted_avisos(.ted_d(), l = .ted_l(consulta = list(medida = "frecuencia", variables = list(), comparar_bases = list(
    list(base_datos = "b1", variable = "A1_leg"), list(base_datos = "b2", variable = "A1_leg"))))),
    "compara_bases", "estado.diferencias.bloque", "leg")
  esperar(.ted_avisos(.ted_d(), por_var = .TED_POR_VAR[c("M5_district", "E2_sex")]), "no_esta", "estado.diferencias.variable", "A1_leg")
  esperar(.ted_avisos(.ted_d(codigo = "77")), "codigo_no_esta", "estado.diferencias.codigo", "77")
  esperar(.ted_avisos(.ted_d(otra = "88")), "codigo_no_esta", "estado.diferencias.otra", "88")
  esperar(.ted_avisos(.ted_d(por = "XX_no_existe")), "grupo_no_esta", "estado.diferencias.por", "XX_no_existe")
  esperar(.ted_avisos(.ted_d(por = "D1_information")), "grupo_no_es_unica", "estado.diferencias.por", "D1_information")
  esperar(.ted_avisos(.ted_d(), doc = .ted_doc(excluidas = list("A1_leg"))), "excluida", "estado.diferencias.variable", "A1_leg")
  esperar(.ted_avisos(.ted_d(), doc = .ted_doc(excluidas = list("M5_district"))), "excluida", "estado.diferencias.por", "M5_district")
  esperar(.ted_avisos(.ted_d(), varias = TRUE, activa = "b2"), "cruce_fuera_de_la_activa", "estado.diferencias.bloque", "leg")
  expect_length(.ted_avisos(.ted_d(), varias = TRUE, activa = "b1"), 0L)
  esperar(.ted_avisos(.ted_d(por = "total"), doc = .ted_doc(cortes = list())), "sin_filtros", "estado.diferencias.por", "total")
  expect_length(.ted_avisos(.ted_d(por = "total")), 0L)
  # Cada código de aviso está en la lista cerrada que lee el frontend.
  expect_true(all(c("diferencias_no_aplica", "diferencias_fuera_del_tope", "diferencias_no_calcula") %in% TABLERO_RECORRIDO_AVISOS))
})

test_that("revisión: fijos, filtros de la escena sin los de la pregunta y el grupo, más el grupo, no pasan de dos", {
  fijos <- .ted_l(consulta = list(medida = "frecuencia", variables = list("A1_leg"), filtro = list(variable = "M3_edu", codigo = "3")),
                  filtro_pagina = list(variable = "E2_sex", codigo = "1"))
  a <- .ted_avisos(.ted_d(), l = fijos)
  expect_length(a, 1L)
  expect_identical(a[[1]]$codigo, "diferencias_fuera_del_tope")
  expect_identical(a[[1]]$variables, list("E2_sex", "M3_edu", "M5_district"))
  # Un fijo y un filtro de la escena más el grupo también son tres.
  uno <- .ted_l(consulta = list(medida = "frecuencia", variables = list("A1_leg"), filtro = list(variable = "M3_edu", codigo = "3")))
  expect_identical(.ted_avisos(.ted_d(), l = uno, filtro = list(list(variable = "E2_sex", codigo = "1")))[[1]]$codigo,
                   "diferencias_fuera_del_tope")
  # El filtro de la escena sobre el grupo o la propia pregunta no cuenta (lo quita la consulta).
  expect_length(.ted_avisos(.ted_d(), l = uno, filtro = list(list(variable = "M5_district", codigo = "ate"))), 0L)
  # El filtro del lado cuenta como el de la escena.
  expect_length(.ted_avisos(.ted_d(), l = uno, filtro_entrada = list(list(variable = "E2_sex", codigo = "2"))), 1L)
  # Con el total no se mira por escena: cada parte que no cabe sale en `omitidos`.
  expect_length(.ted_avisos(.ted_d(por = "total"), l = fijos), 0L)
})

.ted_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.ted_doc_acg <- function(d) list(
  cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = FALSE),
  paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
    list(id = "leg", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 3L),
         consulta = list(medida = "frecuencia", variables = list("A1_leg")))))),
  recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(
    list(id = "e1", composicion = "uno-ancho", encuadre = list(pagina = "p1", bloques = list(list(bloque = "leg"))),
         estado = list(diferencias = d))))))

test_that("revisión y armado con la base: la tarjeta que se calcula no avisa; la rota avisa y detiene el armado (acnur_acg)", {
  sid <- .ted_abrir()
  .tablero_guardar(sid, .ted_doc_acg(.ted_d()), .tablero_leer(session_get(sid))$revision)
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
  .tablero_guardar(sid, .ted_doc_acg(.ted_d(codigo = "77", por = "D1_information")), .tablero_leer(session_get(sid))$revision)
  rev <- .tablero_recorridos_revision(sid)
  expect_identical(rev$total, 1L)
  a <- rev$recorridos[[1]]$pasos[[1]]$avisos[[1]]
  expect_identical(c(rev$recorridos[[1]]$pasos[[1]]$paso, a$codigo, a$motivo, a$campo),
                   c("e1", "diferencias_no_aplica", "codigo_no_esta", "estado.diferencias.codigo"))
  destino <- file.path(withr::local_tempdir(), "p")
  # La escena viaja en la entrega del recorrido r1, no en el dashboard.
  e <- .ted_error(.tablero_paquete_armar(sid, destino, recorrido = "r1"))
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  expect_false(dir.exists(destino))
  # Sin la llamada desde `.tablero_escena_avisos`, la revisión no ve nada: el test discrimina.
  local_mocked_bindings(.tablero_escena_avisos_diferencias = function(...) list())
  expect_identical(.tablero_recorridos_revision(sid)$total, 0L)
})
