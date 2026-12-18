# Paquete de publicación del tablero (ADR 0151 §10 y §7).
#
# Lo que fija este archivo: el paquete trae un archivo por página y estado de
# filtro con los MISMOS resultados que el resolver en vivo; lo que no se publica
# no viaja; la lista cerrada y el detector de datos personales corren siempre y
# se ponen rojos cuando aparece algo de más; el tope de estados falla con su
# código. Las comprobaciones discriminantes inyectan el defecto a mano.

source("setup-load-all.R")

.tp_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tp_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tp_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tp_bloque <- function(id, col, consulta, tipo = "barras") {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 2L), consulta = consulta)
}

.tp_doc_acg <- function(filtros = list("M5_district"), cruzar_dos = FALSE, identidad = list(titulo = "Resultados")) {
  list(
    identidad = identidad,
    # Estos tests fijan la protección de las cifras: modo estricto explícito
    # (el modo aviso, el de por defecto, está en test-dashboard-tablero-modo.R).
    proteccion = "estricta",
    cortes = list(variables = filtros, cruzar_dos = cruzar_dos),
    paginas = list(
      list(id = "p1", nombre = "Resumen", bloques = list(
        .tp_bloque("edu", 0L, list(medida = "frecuencia", variables = list("M3_edu"))),
        .tp_bloque("empleo", 4L, list(medida = "frecuencia", variables = list("M4_employment"))),
        .tp_bloque("info", 8L, list(medida = "multiple", variables = list("D1_information")))
      )),
      list(id = "p2", nombre = "Cruces", bloques = list(
        .tp_bloque("cruce", 0L, list(medida = "cruce", variables = list("M4_employment"), cruce = "E2_sex"), tipo = "cruce"),
        .tp_bloque("total", 4L, list(medida = "conteo", variables = list(), cortes = FALSE), tipo = "cifra"),
        .tp_bloque("nota", 8L, NULL, tipo = "texto")
      ))
    )
  )
}

# `recorrido = NULL` arma el dashboard, que no lleva recorridos; con el id de un recorrido arma ese recorrido solo.
.tp_armar <- function(sid, doc, recorrido = NULL, envir = parent.frame()) {
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, doc, rev)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  indice <- .tablero_paquete_armar(sid, destino, recorrido = recorrido)
  list(destino = destino, indice = indice)
}

.tp_codigo <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) return(NA_character_)
  e$code
}

# Mismo camino de serialización que el paquete, para comparar con lo leído.
.tp_ida_vuelta <- function(x) {
  jsonlite::fromJSON(as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null", digits = NA)),
                     simplifyVector = FALSE)
}

# Archivos de datos (.json) del índice; cada uno tiene además su copia .js.
# Los estados de página; "Comparar por" del lector va aparte (test-dashboard-tablero-paquete-comparar-pagina.R).
.tp_datos <- function(indice) grep("^datos/(?!_comparar/).*\\.json$", vapply(indice$archivos, `[[`, "", "ruta"), value = TRUE, perl = TRUE)

# Paridad con el resolver en vivo: cada bloque de cada archivo de datos trae lo que
# da el resolver con la parte del lector del corte del archivo (el corte efectivo
# que pide el visor, sin los fijos del bloque, que el resolver vuelve a poner).
.tp_paridad <- function(sid, p) {
  doc <- .tablero_leer(session_get(sid))
  fuente <- .tablero_fuente(sid)
  # Varias bases (contrato E3 §15): en el paquete la base viaja como código y el
  # territorio es el de la base de cada bloque.
  ctx <- .tablero_ctx(sid, doc)
  codigos <- .tablero_paquete_codigos_base(ctx)
  activa <- .tablero_ctx_activa(ctx)
  for (f in .tp_datos(p$indice)) {
    x <- .tablero_paquete_leer(file.path(p$destino, f))
    pagina <- Filter(function(pg) identical(pg$id, x$pagina), doc$paginas)[[1]]
    corte <- lapply(x$corte, function(c) list(variable = c$variable, codigo = c$codigo))
    for (r in x$resultados) {
      b <- Filter(function(b) identical(b$id, r$bloque), pagina$bloques)[[1]]
      fijos <- vapply(.tablero_visor_fijos(b, pagina, .tablero_territorio_del_bloque(doc, pagina, b, activa)), `[[`, "",
                      "variable")
      lector <- Filter(function(c) !c$variable %in% fijos, corte)
      vivo <- .tablero_paquete_sanear(.tablero_resolver_bloques(fuente, list(b), doc$cortes, lector, doc$minimo_casos,
                                                                pagina = pagina, documento = doc))
      vivo <- lapply(vivo, .tablero_paquete_resultado_codificado, codigos = codigos)
      expect_identical(r$resultado, .tp_ida_vuelta(vivo[[b$id]]), info = paste(f, b$id))
    }
  }
}

# Cobertura del visor: en cada estado del lector, cada bloque con consulta encuentra
# su resultado en el archivo que el visor le pide (`corteDelBloque` en R), salvo los
# omitidos del plan, que se avisan.
.tp_cobertura_visor <- function(sid, p, estados = NULL) {
  doc <- .tablero_leer(session_get(sid))
  categorias <- .tablero_paquete_categorias(.tablero_fuente_con_documento(.tablero_fuente(sid), doc), doc)
  activa <- .tablero_ctx_activa(.tablero_ctx(sid, doc))
  plan <- .tablero_paquete_plan(doc, categorias, activa)
  estados <- estados %||% plan$estados
  omitidos <- vapply(plan$omitidos, function(o) paste(o$pagina, o$bloque), "")
  vistos <- 0L
  for (corte in estados) for (pg in doc$paginas) for (b in pg$bloques) {
    if (is.null(b$consulta) || paste(pg$id, b$id) %in% omitidos) next
    cb <- .tablero_visor_corte_del_bloque(b, pg, corte, .tablero_territorio_del_bloque(doc, pg, b, activa))
    ruta <- file.path(p$destino, "datos", .tablero_paquete_segmento(pg$id),
                      .tablero_paquete_nombre_estado(.tablero_visor_ordenar_corte(cb$aplica, as.character(unlist(doc$cortes$variables)))))
    info <- paste(pg$id, b$id, basename(ruta))
    expect_true(file.exists(ruta), info = info)
    if (!file.exists(ruta)) next
    ids <- vapply(.tablero_paquete_leer(ruta)$resultados, `[[`, "", "bloque")
    expect_true(b$id %in% ids, info = info)
    expect_true(file.exists(sub("\\.json$", ".js", ruta)), info = info)
    vistos <- vistos + 1L
  }
  vistos
}

# --- Estructura -------------------------------------------------------------------------

test_that("con un filtro: tablero, índice, un archivo por página y estado, recursos y sin visor", {
  # Sin visor compilado, declarado: `api/inst/visor/` lo escribe el build del
  # frontend (vite.visor.config.ts) en el árbol compartido y no puede decidir
  # este test. El caso con visor está en su propio test, más abajo.
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg())
  presentes <- sort(list.files(p$destino, recursive = TRUE))
  # "Comparar por" del lector: una página por pregunta, en su carpeta (test-dashboard-tablero-paquete-comparar-pagina.R).
  comparar <- c("datos/_comparar/p1+M5_district.json", "datos/_comparar/p1+M5_district.js")
  expect_true(all(comparar %in% presentes))
  presentes <- setdiff(presentes, comparar)
  distritos <- c("ate", "chorrillos", "olivos", "sjl", "sjm", "smp")
  json <- c("tablero.json",
    file.path("datos", "p1", c("todos.json", paste0("M5_district=", distritos, ".json"))),
    file.path("datos", "p2", c("todos.json", paste0("M5_district=", distritos, ".json"))))
  # Cada JSON que lee el visor tiene su copia .js; indice.js no se declara en el índice.
  esperados <- sort(c("indice.json", "indice.js", json, sub("\\.json$", ".js", json)))
  expect_identical(presentes, esperados)
  expect_true(dir.exists(file.path(p$destino, "recursos")))
  expect_length(list.files(file.path(p$destino, "recursos")), 0L)

  ix <- .tablero_paquete_leer(file.path(p$destino, "indice.json"))
  expect_identical(ix$schema, "paquete/v1")
  expect_false(ix$visor)
  expect_identical(ix$resumen$paginas, 2L)
  expect_identical(ix$resumen$bloques, 6L)
  expect_identical(ix$resumen$estados, 7L)
  expect_identical(ix$resumen$completos + ix$resumen$base_insuficiente + ix$resumen$sin_publicar, 7L)
  tam <- vapply(ix$archivos, function(a) a$bytes, integer(1))
  rutas <- vapply(ix$archivos, function(a) a$ruta, character(1))
  expect_identical(unname(tam), as.integer(file.size(file.path(p$destino, rutas))))
  expect_identical(sort(setdiff(rutas[vapply(ix$archivos, `[[`, "", "clase") == "js"], comparar)), sort(sub("\\.json$", ".js", json)))
  expect_identical(ix$peso_total_bytes, sum(tam))

  # tablero.json es el documento normalizado y nada más, con la base como código (contrato E3 §15).
  doc <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  vigente <- .tablero_leer(session_get(sid))
  ctx <- .tablero_ctx(sid, vigente)
  codigos <- .tablero_paquete_codigos_base(ctx)
  rotulos <- vapply(names(codigos), function(b) .tablero_rotulo_base(ctx$s, vigente, b)$rotulo, character(1))
  esperado <- .tablero_paquete_documento_codificado(vigente, codigos, rotulos)
  # Más los créditos de la portada que el paquete resuelve al publicar (dashboard_tablero_identidad.R).
  esperado$identidad <- .tablero_identidad_con_encargo(esperado$identidad, session_get(sid))
  expect_identical(.tablero_normalizar(doc), .tablero_normalizar(esperado))
  expect_identical(doc$bases$predeterminada, "b1")
  # La página con un bloque que no responde a filtros: los archivos filtrados no lo traen.
  filtrado <- .tablero_paquete_leer(file.path(p$destino, "datos", "p2", "M5_district=ate.json"))
  expect_identical(vapply(filtrado$resultados, function(r) r$bloque, ""), "cruce")
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "p2", "todos.json"))
  expect_identical(vapply(todos$resultados, function(r) r$bloque, ""), c("cruce", "total"))
  expect_identical(filtrado$corte, list(list(variable = "M5_district", codigo = "ate")))
})

test_that("los nombres de archivo salen de ids y códigos, sin texto libre", {
  expect_identical(.tablero_paquete_segmento("M5_district"), "M5_district")
  expect_identical(.tablero_paquete_segmento("a b/ñ"), "a~20b~2F~C3~B1")
  expect_identical(.tablero_paquete_nombre_estado(list(list(variable = "p5", codigo = "1"),
                                                        list(variable = "p6", codigo = "2"))), "p5=1+p6=2.json")
  expect_identical(.tablero_paquete_nombre_estado(list()), "todos.json")
})

# --- Paridad con el resolver en vivo -------------------------------------------------------

test_that("con dos filtros, cada resultado del paquete es el del resolver en vivo y el visor encuentra cada bloque (acnur_acg)", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = TRUE))
  ix <- p$indice
  expect_identical(ix$resumen$estados, 1L + 6L + 3L + 18L)
  datos <- .tp_datos(ix)
  # p1 lleva los 28 estados. En p2 el cruce va partido por E2_sex: un filtro de sexo cae
  # sobre su propia pregunta y el visor lee el archivo sin ese filtro, y con distrito y
  # sexo lee el de distrito (un solo filtro, C3). El conteo no responde a filtros. Así
  # p2 tiene su archivo sin filtro y los 6 de distrito.
  expect_identical(length(datos), 28L + 7L)
  expect_false(any(grepl("^datos/p2/.*(\\+|E2_sex)", datos)))
  .tp_paridad(sid, p)
  expect_gt(.tp_cobertura_visor(sid, p), 0L)
})

test_that("una celda que no se publica no viaja con su valor en ningún archivo", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = TRUE))
  suprimidas <- 0L
  for (f in list.files(file.path(p$destino, "datos"), pattern = "\\.json$", recursive = TRUE, full.names = TRUE)) {
    x <- .tablero_paquete_leer(f)
    for (r in x$resultados) for (c in r$resultado$celdas) {
      if (identical(c$estado, "suprimida")) {
        suprimidas <- suprimidas + 1L
        expect_null(c$valor)
        expect_null(c$n)
        expect_null(c$denominador)
      }
      if (identical(c$estado, "base_insuficiente")) expect_null(c$valor)
    }
  }
  expect_gt(suprimidas, 0L)
  # El 98 de empleo tiene 4 casos: en todos.json va sin n ni valor, y su n real no aparece.
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "p1", "todos.json"))
  empleo <- Filter(function(r) identical(r$bloque, "empleo"), todos$resultados)[[1]]$resultado
  c98 <- Filter(function(c) identical(c$codigo, "98"), empleo$celdas)[[1]]
  expect_identical(c98$estado, "suprimida")
  expect_null(c98$n)
  # E2_sex = 3 tiene 2 casos: su archivo no publica ninguna cifra.
  sexo3 <- .tablero_paquete_leer(file.path(p$destino, "datos", "p1", "E2_sex=3.json"))
  estados <- unlist(lapply(sexo3$resultados, function(r) vapply(r$resultado$celdas, `[[`, "", "estado")))
  expect_true(all(estados == "suprimida"))
})

# --- Lista cerrada ---------------------------------------------------------------------------

test_that("la lista cerrada falla con un archivo, una carpeta o una clave de más (discriminante)", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg())
  expect_true(.tablero_paquete_verificar_lista(p$destino))

  extra <- file.path(p$destino, "datos", "p1", "base.json")
  writeLines("{}", extra)
  e <- tryCatch(.tablero_paquete_verificar_lista(p$destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, "datos/p1/base.json")
  unlink(extra)
  expect_true(.tablero_paquete_verificar_lista(p$destino))

  dir.create(file.path(p$destino, "filas"))
  expect_identical(.tp_codigo(.tablero_paquete_verificar_lista(p$destino)), "E_TABLERO_PAQUETE_LISTA")
  unlink(file.path(p$destino, "filas"), recursive = TRUE)

  ruta <- file.path(p$destino, "datos", "p1", "todos.json")
  original <- readLines(ruta, warn = FALSE)
  x <- .tablero_paquete_leer(ruta)
  x$resultados[[1]]$resultado$celdas[[1]]$`_uuid` <- "a1b2"
  .tablero_paquete_json(x, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/p1/todos.json")
  e <- tryCatch(.tablero_paquete_verificar_lista(p$destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, "datos/p1/todos.json")
  expect_identical(e$details$clave, "_uuid")
  writeLines(original, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/p1/todos.json")

  # Una clave desconocida que no es estructural también falla.
  x <- .tablero_paquete_leer(ruta)
  x$filas_base <- list(1, 2)
  .tablero_paquete_json(x, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/p1/todos.json")
  expect_identical(.tp_codigo(.tablero_paquete_verificar_lista(p$destino)), "E_TABLERO_PAQUETE_LISTA")
  writeLines(original, ruta)
  .tablero_paquete_escribir_js(p$destino, "datos/p1/todos.json")

  # Los contenedores libres admiten claves propias, pero no una estructural.
  tj <- file.path(p$destino, "tablero.json")
  doc <- .tablero_paquete_leer(tj)
  doc$paginas[[1]]$bloques[[1]]$aspecto <- list(color = "azul")
  .tablero_paquete_json(doc, tj)
  .tablero_paquete_escribir_js(p$destino, "tablero.json")
  expect_true(.tablero_paquete_verificar_lista(p$destino))
  doc$paginas[[1]]$bloques[[1]]$aspecto <- list(KEY = "x")
  .tablero_paquete_json(doc, tj)
  .tablero_paquete_escribir_js(p$destino, "tablero.json")
  expect_identical(.tp_codigo(.tablero_paquete_verificar_lista(p$destino)), "E_TABLERO_PAQUETE_LISTA")
})

# --- Datos personales ------------------------------------------------------------------------

test_that("el documento completo (vistas, recorridos, agrupaciones, territorio) cabe en la lista cerrada", {
  fx <- jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                                           warn = FALSE, encoding = "UTF-8"), collapse = "\n"),
                           simplifyVector = FALSE)
  # Lo que viaja es el documento público (sin nota del expositor ni excluidas).
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx <- .tablero_paquete_documento_publico(fx)
  expect_silent(.tablero_paquete_claves_json(fx, "tablero.json"))
  # Los contenedores con claves del estudio (variables, listas, códigos) no aflojan la prohibición.
  fx$rotulos[["Monitoreo territorial"]]$start <- "Inicio de la entrevista"
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx$rotulos[["Monitoreo territorial"]]$start <- NULL
  fx$recorridos[[1]]$pasos[[1]]$respuestas <- list()
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
})

test_that("la nota del expositor y las preguntas excluidas no viajan; el texto de una anotación sí", {
  sid <- .tp_abrir()
  doc <- .tp_doc_acg()
  doc$excluidas <- list("whynotconsent")
  doc$recorridos <- list(list(id = "r1", nombre = "Gerencia", pasos = list(list(
    id = "s1", maqueta = "grafico", pagina = "p1", foco = "edu", nota = "Interno: revisar con el cliente",
    anotaciones = list(list(id = "a1", tipo = "llamada", ancla = "3", nota = "La más alta"))))))
  # La lámina viaja en la entrega del recorrido r1, aparte del dashboard.
  p <- .tp_armar(sid, doc, recorrido = "r1")
  t <- .tablero_paquete_leer(file.path(p$destino, "tablero.json"))
  expect_false("excluidas" %in% names(t))
  paso <- t$recorridos[[1]]$pasos[[1]]
  expect_false("nota" %in% names(paso))
  # La lámina se publica como escena: la nota de la anotación pasa a su texto (dashboard_tablero_escenas_migrar.R).
  expect_identical(paso$elementos[[1]]$texto, "La más alta")
  texto <- paste(readLines(file.path(p$destino, "tablero.json"), warn = FALSE), collapse = "")
  expect_false(grepl("Interno: revisar", texto, fixed = TRUE))
  expect_false(grepl("whynotconsent", texto, fixed = TRUE))
})

test_that("debajo del primer nivel de rotulos, formas y agrupaciones rige la lista cerrada", {
  fx <- jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", "documento-v1-completo.json"),
                                           warn = FALSE, encoding = "UTF-8"), collapse = "\n"),
                           simplifyVector = FALSE)
  fx <- .tablero_paquete_documento_publico(fx)
  expect_silent(.tablero_paquete_claves_json(fx, "tablero.json"))
  # Las capas van por base (contrato E3 §15): base y variable son libres; debajo, la lista cerrada.
  b <- "Monitoreo territorial"
  fx$agrupaciones[[b]]$A7_trust[[1]]$respuesta_abierta <- "x"
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx$agrupaciones[[b]]$A7_trust[[1]]$respuesta_abierta <- NULL
  fx$cortes$formas$E2_sex <- list(clave_ajena = "x")
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx$cortes$formas$E2_sex <- "segmentado"
  # En paletas son libres la lista y el código; debajo, nada. (`color` sí está en la lista cerrada
  # desde las escenas, por el elemento forma: la clave de prueba es otra.)
  fx$paletas[[b]]$sex$`1` <- list(hexadecimal = "#2F6DB5")
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx$paletas[[b]]$sex$`1` <- "#2F6DB5"
  # En escalas y territorio solo la base es libre.
  fx$escalas[[b]]$propuestas <- list("likert")
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
  fx$escalas[[b]]$propuestas <- NULL
  fx$territorio[[b]]$fuente_interna <- "x"
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(fx, "tablero.json")), "E_TABLERO_PAQUETE_LISTA")
})

# --- Agrupaciones, promedio, filtro fijo y total (etapa E3) ---------------------------------

.tp_doc_e3 <- function() {
  d <- .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = TRUE)
  d$escalas <- list(confirmadas = list("likert"))
  d$agrupaciones <- list(
    A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5"))),
    M4_employment = list(list(id = "_otros", etiqueta = "Otros", codigos = list("98", "99"))))
  d$paginas[[1]]$bloques[[1]]$consulta <- list(medida = "frecuencia", variables = list("A7_trust"),
                                               filtro = list(variable = "M3_edu", codigo = "3"), comparar_total = TRUE)
  d$paginas[[1]]$bloques[[2]]$consulta$comparar_total <- TRUE
  d$paginas[[1]]$bloques[[3]] <- .tp_bloque("prom", 8L, list(medida = "conteo", items = list(
    list(id = "i_prom", medida = "promedio", variables = list("A1_leg")),
    list(id = "i_fav", medida = "frecuencia", variables = list("A7_trust"), codigo = "favorable"))), tipo = "fila_cifras")
  d$paginas[[2]]$filtro <- list(variable = "M3_edu", codigo = "3")
  d
}

test_that("agrupaciones, promedio, filtro fijo y total se publican: cada estado es el del resolver en vivo (acnur_acg)", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_e3())
  doc <- .tablero_leer(session_get(sid))
  fuente <- .tablero_fuente(sid)
  # La lista cerrada pasó con las formas nuevas (grupos, total, valor_total, diferencia).
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "p1", "todos.json"))
  por_bloque <- stats::setNames(lapply(todos$resultados, `[[`, "resultado"), vapply(todos$resultados, `[[`, "", "bloque"))
  expect_false(is.null(por_bloque$empleo$grupos))
  expect_identical(por_bloque$empleo$grupos[[1]]$codigo, "_otros")
  .tp_paridad(sid, p)
  expect_gt(.tp_cobertura_visor(sid, p), 0L)
  # Filtro fijo del bloque edu (M3_edu = 3, no declarado): el visor lo pide en
  # datos/p1/M3_edu=3.json, no en todos.json; con distrito, en M5_district=ate+M3_edu=3.json.
  edu <- function(ruta) Filter(function(r) identical(r$bloque, "edu"), .tablero_paquete_leer(file.path(p$destino, ruta))$resultados)
  expect_length(edu("datos/p1/todos.json"), 0L)
  fijo <- edu("datos/p1/M3_edu=3.json")[[1]]$resultado
  expect_false(is.null(fijo$total))
  expect_true("valor_total" %in% names(fijo$celdas[[1]]))
  expect_identical(fijo$corte, list(list(variable = "M3_edu", codigo = "3")))
  expect_length(edu("datos/p1/M5_district=ate+M3_edu=3.json"), 1L)
  # Página fija en M3_edu = 3: el cruce (por E2_sex) y el conteo leen datos/p2/M3_edu=3.json, con el
  # fijo en el corte del archivo; el cruce no admite otro filtro (C3), así que p2 no tiene archivos de distrito.
  p2 <- .tablero_paquete_leer(file.path(p$destino, "datos", "p2", "M3_edu=3.json"))
  expect_identical(p2$corte, list(list(variable = "M3_edu", codigo = "3")))
  expect_setequal(vapply(p2$resultados, `[[`, "", "bloque"), c("cruce", "total"))
  expect_false(any(grepl("^datos/p2/M5_district", .tp_datos(p$indice))))
  expect_length(.tablero_paquete_leer(file.path(p$destino, "datos", "p2", "todos.json"))$resultados, 0L)
})

test_that("al publicar, una agrupación con un código que la pregunta no tiene falla y no deja la carpeta", {
  sid <- .tp_abrir()
  doc <- .tp_doc_acg()
  doc$agrupaciones <- list(M3_edu = list(list(id = "x", etiqueta = "X", codigos = list("1", "9"))))
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, doc, rev)
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- tryCatch(.tablero_paquete_armar(sid, destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$codigo, "9")
  expect_false(dir.exists(destino))
})

test_that("la lista cerrada, la clase y el saneado cubren grupos y total (discriminante)", {
  celda <- function(codigo, estado, etiqueta = "x") list(codigo = codigo, etiqueta = etiqueta, estado = estado,
                                                        valor = NA_real_, valor_total = 0.5, diferencia = NA_real_)
  r <- list(celdas = list(celda("1", "suprimida")), grupos = list(c(celda("g", "publicable"), list(codigos = list("1")))),
            total = list(celdas = list(celda(NA_character_, "publicable", "Respuesta escrita")), avisos = list()),
            avisos = list())
  expect_silent(.tablero_paquete_claves_json(list(resultado = r), "datos/p1/todos.json"))
  # Una clave nueva dentro de un grupo no viaja.
  r_mal <- r
  r_mal$grupos[[1]]$respuesta <- "x"
  expect_identical(.tp_codigo(.tablero_paquete_claves_json(list(resultado = r_mal), "datos/p1/todos.json")),
                   "E_TABLERO_PAQUETE_LISTA")
  # Los grupos cuentan para la clase; el total de comparación, no.
  expect_identical(.tablero_paquete_clase(list(b = r)), "completo")
  solo_total <- r
  solo_total$grupos <- list()
  expect_identical(.tablero_paquete_clase(list(b = solo_total)), "sin_publicar")
  # El saneado recorre el total: una fila sin código no viaja con su rótulo.
  s <- .tablero_paquete_sanear_resultado(r)
  expect_true(is.na(s$total$celdas[[1]]$etiqueta))
})

# --- Partes (fila de cifras y varias preguntas, etapa E2) ---------------------------------

.tp_doc_partes <- function() list(
  proteccion = "estricta",
  cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
  paginas = list(list(id = "p1", nombre = "Cifras", bloques = list(
    .tp_bloque("cifras", 0L, list(medida = "conteo", items = list(
      list(id = "i_casos", medida = "conteo", variables = list(), codigo = NULL),
      list(id = "i_trust", medida = "frecuencia", variables = list("A7_trust"), codigo = "1"))), tipo = "fila_cifras"),
    # E6_impact tiene opciones de 2 a 4 casos: celdas suprimidas dentro de una parte.
    .tp_bloque("escala", 4L, list(medida = "frecuencia", variables = list("A1_leg", "A7_trust", "E6_impact")),
               tipo = "escala")))))

test_that("fila de cifras y escala se publican: cada parte es la del resolver en vivo y la clase lee las partes (acnur_acg)", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_partes())
  fuente <- .tablero_fuente(sid)
  doc <- .tablero_leer(session_get(sid))
  datos <- .tp_datos(p$indice)
  expect_length(datos, 4L)
  suprimidas <- 0L
  for (f in datos) {
    x <- .tablero_paquete_leer(file.path(p$destino, f))
    corte <- lapply(x$corte, function(c) list(variable = c$variable, codigo = c$codigo))
    vivo <- .tablero_resolver_bloques(fuente, doc$paginas[[1]]$bloques, doc$cortes, corte, doc$minimo_casos)
    esperado <- .tp_ida_vuelta(lapply(names(vivo), function(id) list(bloque = id, resultado = vivo[[id]])))
    expect_identical(x$resultados, esperado, info = f)
    for (r in x$resultados) {
      expect_length(r$resultado$celdas, 0L)
      expect_gt(length(r$resultado$partes), 0L)
      for (pt in r$resultado$partes) for (c in pt$resultado$celdas) {
        if (identical(c$estado, "suprimida")) {
          suprimidas <- suprimidas + 1L
          expect_null(c$valor); expect_null(c$n); expect_null(c$denominador)
        }
        if (identical(c$estado, "base_insuficiente")) expect_null(c$valor)
      }
    }
  }
  expect_gt(suprimidas, 0L)
  # E2_sex = 3 tiene 2 casos y no publica cifras; E2_sex = 1 (640, el de menor base) tampoco, para que esos 2 no
  # salgan restando del total (decisión A, dashboard_tablero_grupo_vecino.R). Los otros dos (sin filtro y
  # E2_sex = 2) publican en sus partes, aunque arriba ningún resultado traiga celdas.
  expect_identical(p$indice$resumen$completos, 2L)
  expect_identical(p$indice$resumen$sin_publicar, 2L)
})

test_that("el saneado recorre las partes: ninguna fila sin código viaja con su rótulo dentro de una parte", {
  celda <- function(codigo, etiqueta, estado = "publicable") list(
    codigo = codigo, etiqueta = etiqueta, segmento_codigo = NA_character_, segmento_etiqueta = NA_character_,
    valor = 0.5, n = 10L, denominador = 20L, estado = estado)
  hoja <- list(medida = "frecuencia", avisos = list(list(codigo = "fila_sin_codigo", mensaje = "x",
                                                         etiquetas = list("Juan Pérez, mi vecino"))),
               celdas = list(celda("1", "Sí"), celda(NA_character_, "Juan Pérez, mi vecino")))
  contenedor <- list(medida = "frecuencia", avisos = list(), celdas = list(),
                     partes = list(list(clave = "p6", resultado = hoja),
                                   list(clave = "p7", resultado = list(medida = "frecuencia", avisos = list(), celdas = list(),
                                                                       partes = list(list(clave = "x", resultado = hoja))))))
  s <- .tablero_paquete_sanear(list(b1 = contenedor))$b1
  for (r in list(s$partes[[1]]$resultado, s$partes[[2]]$resultado$partes[[1]]$resultado)) {
    expect_identical(r$celdas[[1]]$etiqueta, "Sí")
    expect_true(is.na(r$celdas[[2]]$etiqueta))
    expect_null(r$avisos[[1]]$etiquetas)
  }
  expect_false(grepl("Juan", paste(unlist(s), collapse = " ")))
  # Sin partes, el resultado no gana la clave.
  expect_false("partes" %in% names(.tablero_paquete_sanear(list(b = hoja))$b))
})

test_that("la clase de un estado lee las celdas de las partes", {
  parte <- function(estado) list(clave = "v", resultado = list(celdas = list(list(estado = estado))))
  cont <- function(...) list(celdas = list(), partes = list(...))
  expect_identical(.tablero_paquete_clase(list(a = cont(parte("suprimida"), parte("publicable")))), "completo")
  expect_identical(.tablero_paquete_clase(list(a = cont(parte("base_insuficiente")))), "base_insuficiente")
  expect_identical(.tablero_paquete_clase(list(a = cont(parte("suprimida")), b = NULL)), "sin_publicar")
})

test_that("el control de texto abierto mira ítems, filtro del bloque y filtro de la página", {
  fuente <- list(survey = data.frame(type = c("select_one sex", "integer", "text"),
                                     name = c("E2_sex", "E1_age", "nota_abierta"), stringsAsFactors = FALSE))
  doc <- .tablero_normalizar(list(paginas = list(list(id = "p1", bloques = list(
    .tp_bloque("b1", 0L, list(medida = "frecuencia", variables = list("E2_sex"))))))))
  expect_silent(.tablero_paquete_exigir_variables(fuente, doc))
  item <- doc; item$paginas[[1]]$bloques[[1]]$consulta$items <- list(
    list(id = "i1", medida = "frecuencia", variables = list("nota_abierta"), codigo = NULL))
  filtro <- doc; filtro$paginas[[1]]$bloques[[1]]$consulta$filtro <- list(variable = "nota_abierta", codigo = "x")
  pagina <- doc; pagina$paginas[[1]]$filtro <- list(variable = "nota_abierta", codigo = "x")
  for (d in list(item, filtro, pagina)) {
    e <- tryCatch(.tablero_paquete_exigir_variables(fuente, d), api_error = function(e) e)
    expect_s3_class(e, "api_error")
    expect_identical(e$code, "E_TABLERO_PAQUETE_TEXTO")
    expect_identical(e$details$variable, "nota_abierta")
  }
})

test_that("ningún estado deja ver qué opciones tienen casos: sus códigos son los del total o ninguno (acnur_acg)", {
  sid <- .tp_abrir()
  doc <- .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = FALSE)
  doc$paginas[[1]]$bloques[[4]] <- list(id = "actividad", tipo = "barras",
    posicion = list(col = 0L, fila = 2L, ancho = 4L, alto = 2L),
    consulta = list(medida = "frecuencia", variables = list("D2_activity")))
  p <- .tp_armar(sid, doc)
  claves <- function(r) sort(vapply(r$celdas, function(c) paste0(c$codigo %||% "", "@", c$segmento_codigo %||% ""), ""))
  for (pg in c("p1", "p2")) {
    total <- .tablero_paquete_leer(file.path(p$destino, "datos", pg, "todos.json"))
    ref <- stats::setNames(lapply(total$resultados, function(x) claves(x$resultado)),
                           vapply(total$resultados, `[[`, "", "bloque"))
    for (f in list.files(file.path(p$destino, "datos", pg), pattern = "\\.json$", full.names = TRUE)) {
      x <- .tablero_paquete_leer(f)
      for (r in x$resultados) {
        k <- claves(r$resultado)
        expect_true(!length(k) || identical(k, ref[[r$bloque]]), info = paste(basename(f), r$bloque))
      }
    }
  }
  # E2_sex = 3 tiene 2 casos: su archivo no trae celdas, y lo dice.
  sexo3 <- .tablero_paquete_leer(file.path(p$destino, "datos", "p1", "E2_sex=3.json"))
  for (r in sexo3$resultados) {
    expect_length(r$resultado$celdas, 0L)
    expect_true("base_suprimida" %in% vapply(r$resultado$avisos, `[[`, "", "codigo"), info = r$bloque)
  }
})

test_that("el índice trae las categorías de cada filtro declarado por código y rótulo, sin casos", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg(filtros = list("M5_district", "E2_sex")))
  ix <- .tablero_paquete_leer(file.path(p$destino, "indice.json"))
  filtros <- ix$resumen$categorias
  expect_identical(vapply(filtros, `[[`, "", "variable"), c("M5_district", "E2_sex"))
  # Cada filtro trae el enunciado de su pregunta, tal como viene del instrumento.
  sv <- as.data.frame(.tablero_fuente(sid)$survey)
  expect_identical(names(filtros[[2]]), c("variable", "etiqueta", "categorias", "base_datos"))
  expect_identical(filtros[[2]]$base_datos, "b1")
  expect_identical(vapply(filtros, `[[`, "", "etiqueta"),
                   as.character(sv$label[match(c("M5_district", "E2_sex"), sv$name)]))
  sexo <- filtros[[2]]$categorias
  expect_identical(vapply(sexo, `[[`, "", "codigo"), c("1", "2", "3"))
  expect_identical(vapply(sexo, `[[`, "", "etiqueta"), c("Hombre", "Mujer", "Otro"))
  expect_true(all(vapply(sexo, function(c) identical(sort(names(c)), c("codigo", "etiqueta")), logical(1))))
  # Los mismos códigos que los estados del paquete.
  expect_identical(vapply(filtros[[1]]$categorias, `[[`, "", "codigo"),
                   .tablero_paquete_categorias(.tablero_fuente(sid), .tablero_leer(session_get(sid)))[["M5_district"]])
})

test_that("el detector encuentra un correo o un documento inyectado en un valor (discriminante)", {
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg())
  expect_identical(nrow(.tablero_paquete_detectar_pii(p$destino)), 0L)
  ruta <- file.path(p$destino, "datos", "p1", "todos.json")
  original <- readLines(ruta, warn = FALSE)
  for (caso in list(c("correo", "Escribe a maria.perez@correo.pe"), c("dni_pe", "DNI 41234567"),
                    c("celular_pe", "Llamar al 987654321"))) {
    x <- .tablero_paquete_leer(ruta)
    x$resultados[[1]]$resultado$celdas[[1]]$etiqueta <- caso[[2]]
    .tablero_paquete_json(x, ruta)
    h <- .tablero_paquete_detectar_pii(p$destino)
    expect_true(caso[[1]] %in% h$tipo, info = caso[[1]])
    expect_identical(unique(h$archivo), "datos/p1/todos.json")
    writeLines(original, ruta)
  }
  # Una fecha compacta no es un documento.
  x <- .tablero_paquete_leer(ruta)
  x$resultados[[1]]$resultado$celdas[[1]]$etiqueta <- "Corte al 20261120"
  .tablero_paquete_json(x, ruta)
  expect_identical(nrow(.tablero_paquete_detectar_pii(p$destino)), 0L)
})

test_that("armar con un dato personal en el documento falla y no deja la carpeta", {
  sid <- .tp_abrir()
  for (ident in list(list(titulo = "Resultados", subtitulo = "Consultas a contacto@estudio.pe"),
                     list(titulo = "Responsable DNI 41234567"))) {
    rev <- .tablero_leer(session_get(sid))$revision
    .tablero_guardar(sid, .tp_doc_acg(identidad = ident), rev)
    destino <- file.path(withr::local_tempdir(), "paquete")
    e <- tryCatch(.tablero_paquete_armar(sid, destino), api_error = function(e) e)
    expect_identical(e$code, "E_TABLERO_PAQUETE_PII")
    expect_identical(e$details$hallazgos[[1]]$archivo, "tablero.json")
    expect_false(dir.exists(destino))
  }
})

# --- Tope, destino y variables ---------------------------------------------------------------

test_that("el tope de estados falla con su código, cuántos serían y sin escribir nada", {
  sid <- .tp_abrir()
  .tablero_guardar(sid, .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = TRUE), 0L)
  local_mocked_bindings(TABLERO_PAQUETE_MAX_ESTADOS = 20L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- tryCatch(.tablero_paquete_armar(sid, destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PAQUETE_TOPE")
  expect_identical(e$details$estados, 28L)
  expect_match(e$message, "combinación de dos filtros", fixed = TRUE)
  # La causa: cuántas categorías tiene cada filtro y que se cruzan dos.
  expect_true(e$details$cruzar_dos)
  expect_identical(e$details$filtros, list(list(variable = "M5_district", categorias = 6L),
                                           list(variable = "E2_sex", categorias = 3L)))
  expect_false(dir.exists(destino))
  expect_identical(.tablero_paquete_contar_estados(list(a = 1:6, b = 1:3), TRUE), 28L)
  expect_identical(.tablero_paquete_contar_estados(list(a = 1:6, b = 1:3), FALSE), 10L)
})

test_that("destino con archivos, tablero vacío y variable de texto abierto fallan con su código", {
  sid <- .tp_abrir()
  ocupado <- withr::local_tempdir()
  writeLines("x", file.path(ocupado, "otro.txt"))
  expect_identical(.tp_codigo(.tablero_paquete_armar(sid, ocupado)), "E_TABLERO_PAQUETE_VACIO")
  .tablero_guardar(sid, .tp_doc_acg(), 0L)
  expect_identical(.tp_codigo(.tablero_paquete_armar(sid, ocupado)), "E_TABLERO_PAQUETE_DESTINO")
  expect_true(file.exists(file.path(ocupado, "otro.txt")))

  sv <- .tablero_fuente(sid)$survey
  texto <- as.character(sv$name[sv$type == "text"])[1]
  skip_if(is.na(texto), "acnur_acg sin preguntas de texto")
  doc <- .tp_doc_acg()
  doc$paginas[[1]]$bloques[[1]]$consulta <- list(medida = "frecuencia", variables = list(texto))
  .tablero_guardar(sid, doc, 1L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- tryCatch(.tablero_paquete_armar(sid, destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PAQUETE_TEXTO")
  expect_identical(e$details$variable, texto)
  expect_false(dir.exists(destino))
})

test_that("si existe el visor compilado se copia y entra al índice y a la lista cerrada", {
  sid <- .tp_abrir()
  visor <- withr::local_tempdir()
  writeLines("<!doctype html>", file.path(visor, "index.html"))
  writeLines("//", file.path(visor, "visor.js"))
  local_mocked_bindings(.tablero_paquete_visor_origen = function() {
    list(dir = visor, archivos = c("index.html", "visor.js"))
  })
  p <- .tp_armar(sid, .tp_doc_acg())
  expect_true(p$indice$visor)
  expect_true(all(file.exists(file.path(p$destino, c("index.html", "visor.js")))))
  expect_true(.tablero_paquete_verificar_lista(p$destino))
})

# --- Segundo estudio --------------------------------------------------------------------------

test_that("acrconta: el paquete con un filtro coincide con el resolver en vivo", {
  sid <- .tp_abrir("acrconta")
  doc <- list(proteccion = "estricta", cortes = list(variables = list("p5")), paginas = list(list(id = "p1", bloques = list(
    .tp_bloque("p7", 0L, list(medida = "frecuencia", variables = list("p7"))),
    .tp_bloque("p10", 4L, list(medida = "cruce", variables = list("p10_1"), cruce = "p6"))))))
  p <- .tp_armar(sid, doc)
  fuente <- .tablero_fuente(sid)
  guardado <- .tablero_leer(session_get(sid))
  datos <- .tp_datos(p$indice)
  expect_identical(length(datos), p$indice$resumen$estados)
  for (f in datos) {
    x <- .tablero_paquete_leer(file.path(p$destino, f))
    corte <- lapply(x$corte, function(c) list(variable = c$variable, codigo = c$codigo))
    vivo <- .tablero_resolver_bloques(fuente, guardado$paginas[[1]]$bloques, guardado$cortes, corte,
                                      guardado$minimo_casos)
    expect_identical(x$resultados, .tp_ida_vuelta(lapply(names(vivo), function(id) list(bloque = id, resultado = vivo[[id]]))),
                     info = f)
  }
})

test_that("con exclusiones de Cruces, un cruce con filtro no se publica y el armado lo dice (acnur_acg)", {
  sid <- .tp_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "E2_sex", excluidas = list("3")))
  .analitica_config_set(sid, cfg)
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, .tp_doc_acg(), rev)
  destino <- file.path(withr::local_tempdir(), "paquete")
  e <- tryCatch(.tablero_paquete_armar(sid, destino), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$bloque, "cruce")
  expect_identical(e$details$casos_cruces, 1281L)
  expect_false(dir.exists(destino))
})

# --- Etapa E8: copias .js, casos por opción y listas del visor ------------------------------

.tp_js_partes <- function(path) {
  txt <- rawToChar(readBin(path, "raw", n = file.size(path)))
  Encoding(txt) <- "UTF-8"
  m <- regmatches(txt, regexec("^window\\.__TABLERO_DATOS=window\\.__TABLERO_DATOS\\|\\|\\{\\};window\\.__TABLERO_DATOS\\[(\"[^\"]*\")\\]=(.*);\n$", txt))[[1]]
  if (length(m) != 3L) return(NULL)
  list(ruta = jsonlite::fromJSON(m[[2]]), dato = jsonlite::fromJSON(m[[3]], simplifyVector = FALSE))
}

test_that("cada JSON que lee el visor va también como .js con el mismo dato y su ruta; la lista lo exige (discriminante)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tp_abrir()
  p <- .tp_armar(sid, .tp_doc_acg(identidad = list(titulo = "Encuesta de convivencia   2026")))
  json <- list.files(p$destino, pattern = "\\.json$", recursive = TRUE)
  expect_true(all(c("tablero.json", "indice.json") %in% json))
  for (f in json) {
    js <- file.path(p$destino, sub("\\.json$", ".js", f))
    expect_true(file.exists(js), info = f)
    partes <- .tp_js_partes(js)
    expect_false(is.null(partes), info = f)
    # La clave es la ruta que pide el visor (`lectorPorScript`), con la extensión .json.
    expect_identical(partes$ruta, f)
    expect_identical(partes$dato, .tablero_paquete_leer(file.path(p$destino, f)), info = f)
  }
  # El separador de línea U+2028 va escapado: un motor de JavaScript anterior a ES2019 no lo acepta crudo.
  expect_false(grepl(" ", paste(readLines(file.path(p$destino, "tablero.js"), warn = FALSE, encoding = "UTF-8"), collapse = ""), fixed = TRUE))
  expect_true(.tablero_paquete_verificar_lista(p$destino))

  # Un .js que no coincide con su JSON no pasa: así una clave o un dato personal no se esconden en él.
  js <- file.path(p$destino, "datos", "p1", "todos.js")
  original <- readBin(js, "raw", n = file.size(js))
  writeLines('window.__TABLERO_DATOS=window.__TABLERO_DATOS||{};window.__TABLERO_DATOS["datos/p1/todos.json"]={"correo":"a@b.pe"};', js)
  e <- tryCatch(.tablero_paquete_verificar_lista(p$destino), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, "datos/p1/todos.js")
  writeBin(original, js)
  expect_true(.tablero_paquete_verificar_lista(p$destino))
  # Un .js sin su JSON tampoco.
  file.rename(file.path(p$destino, "datos", "p1", "todos.json"), file.path(p$destino, "otro.txt"))
  expect_identical(.tp_codigo(.tablero_paquete_verificar_lista(p$destino)), "E_TABLERO_PAQUETE_LISTA")
})

# Claves `n` y `denominador` no nulas en cualquier nivel de un JSON. El `denominador`
# de una celda con segmento es la base del grupo y viaja siempre (decisión del dueño,
# 2026-11-23; test-dashboard-tablero-base-grupo.R): no cuenta como casos.
.tp_casos_en <- function(x, ruta = "") {
  if (!is.list(x)) return(character(0))
  out <- character(0)
  de_segmento <- !is.null(x$segmento_codigo) && !is.na(x$segmento_codigo)
  for (k in names(x)) {
    if (identical(k, "denominador") && de_segmento) next
    if (k %in% c("n", "denominador") && !is.null(x[[k]])) out <- c(out, paste0(ruta, "/", k))
  }
  for (i in seq_along(x)) out <- c(out, .tp_casos_en(x[[i]], paste0(ruta, "/", names(x)[i] %||% i)))
  out
}

test_that("modo aviso sin mostrar_casos: ningún n ni denominador sin segmento viaja en ningún archivo, tampoco en mapas ni totales (acnur_acg)", {
  sid <- .tp_abrir()
  doc <- .tp_doc_acg(filtros = list("M5_district", "E2_sex"), cruzar_dos = TRUE)
  doc$proteccion <- NULL   # por defecto: aviso
  doc$mostrar_casos <- FALSE
  doc$agrupaciones <- list(M4_employment = list(list(id = "_otros", etiqueta = "Otros", codigos = list("98", "99"))))
  doc$paginas[[1]]$bloques[[2]]$consulta$comparar_total <- TRUE
  doc$territorio <- list(variable = "M5_district", nivel = "distrito", ambitos = list(
    list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
    list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
    list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135")))
  doc$paginas[[1]]$bloques[[4]] <- list(id = "mapa", tipo = "mapa_resultado",
    posicion = list(col = 0L, fila = 2L, ancho = 6L, alto = 4L),
    consulta = list(medida = "frecuencia", variables = list("A7_trust")), aspecto = list(codigo = "1"))
  doc$paginas[[1]]$bloques[[5]] <- list(id = "areas", tipo = "areas",
    posicion = list(col = 6L, fila = 2L, ancho = 6L, alto = 4L),
    consulta = list(medida = "frecuencia", variables = list("A7_trust")), aspecto = list(codigo = "1"))
  p <- .tp_armar(sid, doc)
  json <- list.files(p$destino, pattern = "\\.json$", recursive = TRUE)
  hallados <- unlist(lapply(json, function(f) .tp_casos_en(.tablero_paquete_leer(file.path(p$destino, f)), f)))
  expect_identical(hallados, character(0))
  # Las bases sí viajan, y el mapa y las áreas traen sus áreas.
  todos <- .tablero_paquete_leer(file.path(p$destino, "datos", "p1", "todos.json"))
  por_bloque <- stats::setNames(lapply(todos$resultados, `[[`, "resultado"), vapply(todos$resultados, `[[`, "", "bloque"))
  expect_true(is.numeric(por_bloque$edu$base) && por_bloque$edu$base > 0)
  expect_gt(length(por_bloque$mapa$territorio$areas), 0L)
  expect_gt(length(por_bloque$areas$territorio$areas), 0L)
  expect_true(file.exists(file.path(p$destino, "recursos", "geo.json")))
  expect_true(file.exists(file.path(p$destino, "recursos", "geo.js")))
  # Un mapa con dos filtros: el visor quita el territorial (propio) y pide el otro.
  expect_gt(.tp_cobertura_visor(sid, p), 0L)

  # Discriminante: con mostrar_casos el mismo recorrido sí encuentra casos.
  rev <- .tablero_leer(session_get(sid))$revision
  doc$mostrar_casos <- TRUE
  .tablero_guardar(sid, doc, rev)
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  con <- unlist(lapply(list.files(destino, pattern = "\\.json$", recursive = TRUE),
                       function(f) .tp_casos_en(.tablero_paquete_leer(file.path(destino, f)), f)))
  expect_gt(length(con), 0L)
})

test_that("las listas de tipos del puerto de corteDelBloque son las del frontend", {
  raiz <- testthat::test_path("..", "..", "..", "frontend", "src", "features", "dashboard", "tablero", "modelo")
  skip_if_not(dir.exists(raiz), "sin el frontend en el árbol")
  corte <- paste(readLines(file.path(raiz, "corteDeBloque.ts"), warn = FALSE), collapse = "\n")
  lista <- function(nombre) {
    m <- regmatches(corte, regexec(paste0("const ", nombre, "[^=]*= new Set<TipoBloque>\\(\\[([^]]*)\\]"), corte))[[1]]
    sort(gsub("[\" ]", "", strsplit(m[[2]], ",")[[1]]))
  }
  expect_identical(lista("SIN_DATOS"), sort(.TABLERO_VISOR_SIN_DATOS))
  expect_identical(lista("CON_SEGMENTO"), sort(.TABLERO_VISOR_CON_SEGMENTO))
  catalogo <- readLines(file.path(raiz, "catalogo.ts"), warn = FALSE)
  territoriales <- sub("^\\s*([a-z_]+):.*$", "\\1", grep("territorio: true", catalogo, value = TRUE))
  expect_identical(sort(territoriales), sort(.TABLERO_VISOR_TERRITORIO))
  # El resolver trata como mapa los mismos tipos territoriales (dashboard_tablero_geo.R).
  expect_identical(sort(TABLERO_TIPOS_MAPA), sort(.TABLERO_VISOR_TERRITORIO))
  # `segmentoDe` cuenta además la medida: las medidas con segmento son las del puerto, y
  # un tipo territorial nunca lo tiene (su segmento es la pregunta territorial).
  cuerpo <- regmatches(corte, regexpr("export function segmentoDe[^{]*\\{[^}]*\\}", corte))
  expect_length(cuerpo, 1L)
  medidas <- regmatches(cuerpo, gregexpr('medida === "[a-z_]+"', cuerpo))[[1]]
  expect_identical(sort(sub('medida === "([a-z_]+)"', "\\1", medidas)), sort(.TABLERO_VISOR_MEDIDAS_CON_SEGMENTO))
  expect_true(grepl("if (CATALOGO[bloque.tipo].territorio) return null;", cuerpo, fixed = TRUE))
})

test_that("el corte del bloque en R es el del visor: fijos primero, propios fuera, tope y segmento", {
  pg <- list(id = "p", filtro = list(variable = "M3_edu", codigo = "3"))
  b <- function(tipo, vars, cruce = NULL, filtro = NULL, cortes = TRUE) list(id = "b", tipo = tipo,
    consulta = list(medida = if (is.null(cruce)) "frecuencia" else "cruce", variables = as.list(vars), cruce = cruce,
                    filtro = filtro, cortes = cortes))
  f <- function(v, c) list(variable = v, codigo = c)
  cb <- .tablero_visor_corte_del_bloque(b("barras", "A7_trust"), pg, list(f("E2_sex", "1"), f("M5_district", "ate")))
  expect_identical(cb$aplica, list(f("M3_edu", "3"), f("E2_sex", "1")))
  expect_identical(vapply(cb$ignorados, `[[`, "", "causa"), "tope")
  # Un filtro sobre la propia pregunta no parte el bloque.
  cb <- .tablero_visor_corte_del_bloque(b("barras", "E2_sex"), NULL, list(f("E2_sex", "1")))
  expect_length(cb$aplica, 0L)
  expect_length(cb$propios, 1L)
  # Un cruce admite un filtro; un bloque que no responde se queda con sus fijos.
  cb <- .tablero_visor_corte_del_bloque(b("cruce", "A7_trust", cruce = "E2_sex"), NULL, list(f("M5_district", "ate"), f("M3_edu", "1")))
  expect_identical(cb$aplica, list(f("M5_district", "ate")))
  # La medida también parte el bloque (`segmentoDe`): unas barras con medida cruce o un promedio por segmento
  # admiten un filtro, y el segmento cae como pregunta propia. Un mapa no: su segmento es la territorial.
  barras_cruce <- b("barras", "A7_trust", cruce = "E2_sex")
  cb <- .tablero_visor_corte_del_bloque(barras_cruce, NULL, list(f("M5_district", "ate"), f("M3_edu", "1")))
  expect_identical(cb$aplica, list(f("M5_district", "ate")))
  expect_identical(cb$ignorados[[1]]$causa, "tope")
  cb <- .tablero_visor_corte_del_bloque(barras_cruce, NULL, list(f("E2_sex", "1")))
  expect_length(cb$aplica, 0L)
  expect_length(cb$propios, 1L)
  promedio <- barras_cruce
  promedio$consulta$medida <- "promedio"
  expect_length(.tablero_visor_corte_del_bloque(promedio, NULL, list(f("M5_district", "ate"), f("M3_edu", "1")))$aplica, 1L)
  sin_segmento <- b("barras", "A7_trust")
  sin_segmento$consulta$cruce <- "E2_sex"   # cruce sin medida que lo use: no parte el bloque
  expect_length(.tablero_visor_corte_del_bloque(sin_segmento, NULL, list(f("M5_district", "ate"), f("M3_edu", "1")))$aplica, 2L)
  mapa <- b("mapa_resultado", "A7_trust", cruce = "E2_sex")
  expect_length(.tablero_visor_corte_del_bloque(mapa, NULL, list(f("M5_district", "ate"), f("M3_edu", "1")))$aplica, 2L)
  cb <- .tablero_visor_corte_del_bloque(b("barras", "A7_trust", cortes = FALSE), pg, list(f("E2_sex", "1")))
  expect_identical(cb$aplica, list(f("M3_edu", "3")))
  expect_identical(cb$ignorados[[1]]$causa, "no_responde")
  # Orden del nombre: por cortes.variables; uno no declarado al final.
  expect_identical(.tablero_paquete_nombre_estado(.tablero_visor_ordenar_corte(list(f("M3_edu", "3"), f("E2_sex", "1")),
                                                                              c("M5_district", "E2_sex"))),
                   "E2_sex=1+M3_edu=3.json")
})

test_that("unas barras con medida cruce se publican con un filtro, como las pide el visor, y no quedan omitidas (acnur_acg)", {
  sid <- .tp_abrir()
  doc <- .tp_doc_acg(filtros = list("M5_district", "M3_edu"), cruzar_dos = TRUE)
  # Tipo barras con medida cruce: el visor lo cuenta partido por el segmento (`segmentoDe` mira la medida) y le
  # pide un solo filtro, el mismo tope que aplica el resolver.
  doc$paginas[[2]]$bloques[[1]]$tipo <- "barras"
  rev <- .tablero_leer(session_get(sid))$revision
  .tablero_guardar(sid, doc, rev)
  r <- .tablero_publicar_resumen(sid)
  expect_length(r$omitidos, 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  ix <- .tablero_paquete_armar(sid, destino)
  p <- list(destino = destino, indice = ix)
  # Ningún archivo de dos filtros lo lleva; cada estado lo encuentra en el de un filtro.
  dos <- grep("^datos/p2/.*\\+.*\\.json$", .tp_datos(ix), value = TRUE)
  for (f in dos) expect_false("cruce" %in% vapply(.tablero_paquete_leer(file.path(destino, f))$resultados, `[[`, "", "bloque"))
  expect_gt(.tp_cobertura_visor(sid, p), 0L)
  .tp_paridad(sid, p)
  # Desde e74c01d98 el resumen previo cuenta también los datos de "Comparar por" (clase "comparar").
  con_comparar <- sum(vapply(ix$archivos, function(a) a$clase %in% c("datos", "comparar"), logical(1)))
  expect_identical(r$archivos_de_datos, as.integer(con_comparar))
})

test_that("el resumen todavía avisa el bloque que ni con un filtro cabe en el resolver (dos fijos y segmento)", {
  pg <- list(id = "p", filtro = list(variable = "M3_edu", codigo = "3"))
  b <- list(id = "b", tipo = "barras", consulta = list(medida = "cruce", variables = list("A7_trust"), cruce = "E2_sex",
                                                       filtro = list(variable = "M5_district", codigo = "ate")))
  doc <- list(cortes = list(variables = list(), cruzar_dos = FALSE), territorio = NULL,
              paginas = list(list(id = "p", filtro = pg$filtro, bloques = list(b))))
  plan <- .tablero_paquete_plan(doc, list())
  expect_length(plan$omitidos, 1L)
  expect_identical(plan$omitidos[[1]]$bloque, "b")
})
