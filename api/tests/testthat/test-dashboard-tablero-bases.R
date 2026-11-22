# Varias bases en un tablero (contrato E3, sección 15; decisiones D1 a D8).
#
# Lo que fija este archivo:
#   - el documento declara sus bases, la base de cada página y de cada consulta, y
#     sus capas por base; una capa plana se lee bajo la base predeterminada;
#   - T1: cada base se calcula con SU configuración de Analítica (igual a la vista
#     previa de Frecuencias con esa base activa);
#   - T2: una agrupación o un rótulo de una base no llega a otra con el mismo nombre de pregunta;
#   - T4: renombrar o quitar una base reescribe o marca el tablero, sin borrar nada;
#   - T6: sin base fija, en un estudio de varias bases no se publica;
#   - T7: una hija de repeats se filtra por una variable de su madre; un filtro que
#     no existe en la base del bloque no se aplica y se avisa;
#   - comparar la misma pregunta en varias bases exige la misma lista de opciones;
#   - el paquete no lleva el nombre interno de ninguna base.

source("setup-load-all.R")

# --- Ayudas ----------------------------------------------------------------------

.tb_ruta <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tb_abrir <- function(slug, envir = parent.frame()) {
  pulso <- .tb_ruta("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tb_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tb_bloque <- function(id, consulta, col = 0L, fila = 0L, tipo = "barras", ancho = 6L) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = fila, ancho = ancho, alto = 3L), consulta = consulta)
}

.tb_freq <- function(var, base_datos = NULL) {
  c(list(medida = "frecuencia", variables = list(var)), if (!is.null(base_datos)) list(base_datos = base_datos))
}

.tb_guardar <- function(sid, doc) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
}

.tb_fixture <- function(nombre) {
  jsonlite::fromJSON(paste(readLines(testthat::test_path("fixtures", "tablero", nombre), warn = FALSE, encoding = "UTF-8"),
                           collapse = "\n"), simplifyVector = FALSE)
}

# --- Modelo -----------------------------------------------------------------------

test_that("una capa plana se lee bajo la base predeterminada o, sin ella, la activa, sin escribir", {
  plano <- .tb_fixture("documento-v1-plano.json")
  # Sin base predeterminada ni activa, bajo la base única sin nombre.
  expect_identical(names(.tablero_normalizar(plano)$rotulos), TABLERO_BASE_SIN_ESTUDIO)
  t <- .tablero_normalizar(plano, base_activa = "Monitoreo territorial")
  expect_null(t$bases$predeterminada)
  expect_identical(names(t$agrupaciones), "Monitoreo territorial")
  expect_identical(t$agrupaciones[["Monitoreo territorial"]]$A7_trust, .tablero_norm_agrupaciones(plano$agrupaciones)$A7_trust)
  expect_identical(t$territorio[["Monitoreo territorial"]]$variable, "M5_district")
  expect_identical(t$escalas[["Monitoreo territorial"]]$confirmadas, list("likert"))
  expect_identical(t$excluidas[["Monitoreo territorial"]], list("whynotconsent"))
  # Idempotente: lo normalizado no vuelve a migrar, aunque cambie la base activa.
  expect_identical(.tablero_normalizar(t, base_activa = "otra"), t)
  # Con base predeterminada, la capa plana va bajo ella y no bajo la activa.
  plano$bases <- list(predeterminada = "docentes")
  t2 <- .tablero_normalizar(plano, base_activa = "estudiantes")
  expect_identical(names(t2$rotulos), "docentes")
  # Ida y vuelta por JSON.
  json <- jsonlite::fromJSON(as.character(jsonlite::toJSON(t2, auto_unbox = TRUE, null = "null")), simplifyVector = FALSE)
  expect_identical(.tablero_normalizar(json), t2)
})

test_that("las bases del documento se validan con su código", {
  doc <- list(bases = list(predeterminada = "a", rotulos = list(a = "A")))
  expect_identical(.tablero_normalizar(doc)$bases, list(predeterminada = "a", rotulos = list(a = "A")))
  for (malo in list(list(predeterminada = 3), list(predeterminada = "a$b"), list(rotulos = list(a = "")),
                    list(otra = "x"))) {
    expect_identical(.tb_error(.tablero_normalizar(list(bases = malo)))$code, "E_TABLERO_INVALIDO")
  }
  # Una capa que mezcla las dos formas falla.
  mezcla <- list(rotulos = list(p1 = "Uno", docentes = list(p2 = "Dos")), bases = list(predeterminada = "a"))
  expect_identical(.tb_error(.tablero_normalizar(mezcla))$code, "E_TABLERO_INVALIDO")
  # El origen de un filtro solo para filtros declarados.
  e <- .tb_error(.tablero_normalizar(list(cortes = list(variables = list("sexo"), origen = list(edad = "a")))))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  ok <- .tablero_normalizar(list(cortes = list(variables = list("sexo"), origen = list(sexo = "a"))))
  expect_identical(ok$cortes$origen, list(sexo = "a"))
  # Sin origen no se escribe la clave.
  expect_false("origen" %in% names(.tablero_normalizar(list(cortes = list(variables = list("sexo"))))$cortes))
})

test_that("comparar_bases se valida al guardar: 2 a 12 bases, sin repetir y sin variables ni filtro propio", {
  pag <- function(q) list(paginas = list(list(id = "p1", bloques = list(.tb_bloque("b1", q)))))
  cb <- list(list(base_datos = "a", variable = "p1"), list(base_datos = "b", variable = "p2"))
  t <- .tablero_normalizar(pag(list(medida = "frecuencia", comparar_bases = cb)))
  q <- t$paginas[[1]]$bloques[[1]]$consulta
  expect_identical(q$comparar_bases, cb)
  expect_null(q$base_datos)
  expect_identical(.tablero_normalizar(t), t)
  casos <- list(
    list(q = list(medida = "frecuencia", comparar_bases = cb[1]), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "frecuencia", comparar_bases = list(cb[[1]], cb[[1]])), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "frecuencia", variables = list("p1"), comparar_bases = cb), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "frecuencia", filtro = list(variable = "s", codigo = "1"), comparar_bases = cb), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "frecuencia", base_datos = "a", comparar_bases = cb), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "cruce", cruce = "s", comparar_bases = cb), code = "E_TABLERO_MEDIDA"),
    list(q = list(medida = "frecuencia", comparar_bases = list(list(base_datos = "a"), cb[[2]])), code = "E_TABLERO_CONSULTA"))
  for (k in casos) expect_identical(.tb_error(.tablero_normalizar(pag(k$q)))$code, k$code, info = deparse(k$q))
})

test_that("la base efectiva hereda de la consulta, la página y la predeterminada", {
  doc <- .tablero_normalizar(list(
    bases = list(predeterminada = "estudiantes"),
    paginas = list(
      list(id = "p1", bloques = list(.tb_bloque("b1", .tb_freq("x")), .tb_bloque("b2", .tb_freq("x", "docentes"), col = 6L))),
      list(id = "p2", base_datos = "egresados", bloques = list(.tb_bloque("b3", .tb_freq("x")))))))
  p1 <- doc$paginas[[1]]; p2 <- doc$paginas[[2]]
  expect_identical(.tablero_base_de_bloque(doc, p1, p1$bloques[[1]]), "estudiantes")
  expect_identical(.tablero_base_de_bloque(doc, p1, p1$bloques[[2]]), "docentes")
  expect_identical(.tablero_base_de_bloque(doc, p2, p2$bloques[[1]]), "egresados")
  expect_identical(.tablero_bases_usadas(doc), c("estudiantes", "docentes", "egresados"))
  # Sin predeterminada hereda la activa.
  doc$bases$predeterminada <- NULL
  expect_identical(.tablero_base_de_bloque(doc, p1, p1$bloques[[1]], activa = "administrativos"), "administrativos")
})

test_that("un filtro se aplica a su base, a la hija de su madre y con un solo instrumento; nunca por nombre entre bases separadas", {
  info <- list(nombres = c("m", "h", "d", "e"), madre = c(m = NA, h = "m", d = NA, e = NA), nombres_comparables = FALSE)
  expect_true(.tablero_filtro_aplica("d", "d", info))
  expect_true(.tablero_filtro_aplica("m", "h", info))
  expect_false(.tablero_filtro_aplica("h", "m", info))
  expect_false(.tablero_filtro_aplica("d", "e", info))
  info$nombres_comparables <- TRUE
  expect_true(.tablero_filtro_aplica("d", "e", info))
})

# --- Datos: acrconta_mazo (cuatro públicos, configuración de Analítica por base) ---------

.TB_BASES <- c("docentes", "estudiantes", "egresados", "administrativos")

# Preguntas de una opción por base. En docentes, p4_recod, p14_1 y p23_1 cambian si
# se calculan con la configuración de estudiantes (medido al escribir este test).
.TB_VARS <- list(docentes = c("p1", "p4_recod", "p14_1", "p14_2", "p23_1"),
                 estudiantes = c("p1", "p3_recod", "p5", "p13_1"),
                 egresados = c("p1", "p4_recod", "p5", "p20_1"),
                 administrativos = c("p1", "p3_recod", "p4", "p12_1"))

.tb_celdas <- function(res) {
  do.call(rbind, lapply(res$celdas, function(c) data.frame(codigo = c$codigo %||% NA_character_, valor = c$valor %||% NA_real_,
                                                           stringsAsFactors = FALSE)))
}

test_that("T1: cada base se calcula con su configuración de Analítica: igual a la vista previa de Frecuencias con esa base activa (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  expect_identical(estudio_active_base(sid), "estudiantes")
  expect_true(.analitica_config_es_por_base(sid))
  # Las cuatro configuraciones del proyecto dan los mismos porcentajes (difieren en orden y
  # presentación). Para que la prueba distinga, docentes oculta las opciones sin casos y
  # estudiantes las muestra: con la configuración activa para todas, docentes tendría otras filas.
  s <- session_get(sid)
  s$analitica_config_por_base$docentes$frecuencias$mostrar_todo <- FALSE
  s$analitica_config_por_base$estudiantes$frecuencias$mostrar_todo <- TRUE
  .session_env[[sid]] <- s
  # Las cuatro fuentes del tablero, con estudiantes activa.
  prep <- .tablero_fuentes_preparadas(sid)
  fuentes <- lapply(stats::setNames(.TB_BASES, .TB_BASES), function(b) .tablero_fuente(sid, b, preparadas = prep))
  comparadas <- 0L
  for (b in .TB_BASES) {
    expect_identical(fuentes[[b]]$base, b)
    estudio_active_base_set(sid, b)
    prev <- analitica_frecuencias_preview(sid, variables = .TB_VARS[[b]], limite = 500L)
    for (v in .TB_VARS[[b]]) {
      tabla <- Filter(function(t) identical(t$variable, v), prev$tablas)
      expect_length(tabla, 1L)
      tabla <- tabla[[1]]
      res <- .tablero_resolver_consulta(fuentes[[b]], list(medida = "frecuencia", variables = list(v)),
                                        minimo = list(suprimir = 1L, insuficiente = 1L))
      expect_identical(res$base, as.integer(tabla$base$n), info = paste(b, v))
      celdas <- .tb_celdas(res)
      expect_identical(nrow(celdas), length(tabla$filas), info = paste(b, v))
      for (f in tabla$filas) {
        fila <- celdas[!is.na(celdas$codigo) & celdas$codigo == f$codigo, , drop = FALSE]
        expect_identical(nrow(fila), 1L, info = paste(b, v, f$codigo))
        expect_identical(fila$valor, f$pct, info = paste(b, v, f$codigo))
        comparadas <- comparadas + 1L
      }
    }
  }
  expect_gte(comparadas, 50L)
  # Docentes oculta de verdad opciones sin casos en alguna pregunta (sin eso la prueba no distinguiría).
  ocultas <- vapply(.TB_VARS$docentes, function(v) {
    r <- .tablero_resolver_consulta(fuentes$docentes, .tb_freq(v), minimo = list(suprimir = 1L, insuficiente = 1L))
    length(r$celdas) < length(fuentes$docentes$orders_list[[v]]$names)
  }, logical(1))
  expect_true(any(ocultas))
})

test_that("T2: una agrupación, un rótulo y una escala de p13_1 en una base no llegan a otra base con el mismo nombre (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  fe <- .tablero_fuente(sid, "estudiantes")
  codigos <- as.character(fe$orders_list$p13_1$names)
  lista <- as.character(fe$survey$list_name[match("p13_1", fe$survey$name)])
  fav <- utils::tail(setdiff(codigos, as.character(96:99)), 2L)
  doc <- list(
    bases = list(predeterminada = "estudiantes"),
    rotulos = list(docentes = list(p13_1 = "Conoce el servicio de salud")),
    agrupaciones = list(estudiantes = list(p13_1 = list(list(id = "favorable", etiqueta = "Satisfecho", codigos = as.list(fav))))),
    escalas = list(estudiantes = list(confirmadas = list(lista), descartadas = list())),
    paginas = list(list(id = "p1", bloques = list(
      .tb_bloque("b_est", .tb_freq("p13_1")),
      .tb_bloque("b_doc", .tb_freq("p13_1", "docentes"), col = 6L),
      .tb_bloque("b_prom_doc", list(medida = "promedio", variables = list("p13_1"), base_datos = "docentes"), fila = 3L)))))
  .tb_guardar(sid, doc)
  r <- .tablero_resolver_documento(sid, c("b_est", "b_doc"))$resultados
  expect_identical(vapply(r$b_est$grupos, `[[`, "", "codigo"), "favorable")
  expect_null(r$b_doc$grupos)
  # En docentes p13_1 es otra pregunta, con otra lista de opciones.
  expect_false(identical(vapply(r$b_doc$celdas, function(c) c$codigo %||% NA_character_, ""),
                         vapply(r$b_est$celdas, function(c) c$codigo %||% NA_character_, "")))
  # La escala confirmada en estudiantes no confirma la lista de docentes.
  e <- .tb_error(.tablero_resolver_documento(sid, "b_prom_doc"))
  expect_identical(e$code, "E_TABLERO_MEDIDA")
  # La proyección de cada base lleva solo sus capas.
  ctx <- .tablero_ctx(sid)
  expect_identical(.tablero_ctx_documento(ctx, "docentes")$rotulos, list(p13_1 = "Conoce el servicio de salud"))
  expect_length(.tablero_ctx_documento(ctx, "estudiantes")$rotulos, 0L)
  expect_length(.tablero_ctx_documento(ctx, "docentes")$agrupaciones, 0L)
  expect_identical(.tablero_ctx_documento(ctx, "docentes")$escalas, list(confirmadas = list(), descartadas = list()))
})

test_that("cambiar la base activa en Analítica no cambia un tablero que fijó su base; uno sin fijar la sigue (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  doc <- list(bases = list(predeterminada = "docentes"),
              paginas = list(list(id = "p1", bloques = list(.tb_bloque("b1", .tb_freq("p1"))))))
  .tb_guardar(sid, doc)
  antes <- .tablero_resolver_documento(sid, "b1")$resultados$b1
  estudio_active_base_set(sid, "egresados")
  despues <- .tablero_resolver_documento(sid, "b1")$resultados$b1
  expect_identical(despues, antes)
  doc$bases <- NULL
  .tb_guardar(sid, doc)
  sin_fijar <- .tablero_resolver_documento(sid, "b1")$resultados$b1
  expect_identical(sin_fijar$base, .tablero_resolver_consulta(.tablero_fuente(sid, "egresados"), .tb_freq("p1"))$base)
})

test_that("T4: renombrar una base la reescribe en el tablero y sube su revisión; quitarla no borra nada y el resolver lo dice por bloque (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  doc <- list(
    bases = list(predeterminada = "estudiantes", rotulos = list(docentes = "Profesores")),
    cortes = list(variables = list("p1"), origen = list(p1 = "docentes")),
    rotulos = list(docentes = list(p15_1 = "Satisfacción")),
    paginas = list(
      list(id = "p_doc", base_datos = "docentes", bloques = list(.tb_bloque("b_doc", .tb_freq("p15_1")))),
      list(id = "p_est", bloques = list(
        .tb_bloque("b_est", .tb_freq("p13_1")),
        .tb_bloque("b_egr", .tb_freq("p1", "egresados"), col = 6L),
        .tb_bloque("b_cmp", list(medida = "frecuencia", comparar_bases = list(
          list(base_datos = "docentes", variable = "p15_1"), list(base_datos = "estudiantes", variable = "p13_1"))), fila = 3L),
        .tb_bloque("b_txt", NULL, fila = 6L, tipo = "texto")))))
  guardado <- .tb_guardar(sid, doc)
  s <- session_get(sid); s$project_dirty <- FALSE; .session_env[[sid]] <- s
  estudio_rename_base(sid, "docentes", "profesores")
  t <- .tablero_leer(session_get(sid))
  expect_identical(t$revision, guardado$revision + 1L)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_identical(t$paginas[[1]]$base_datos, "profesores")
  expect_identical(names(t$rotulos), "profesores")
  expect_identical(names(t$bases$rotulos), "profesores")
  expect_identical(t$cortes$origen, list(p1 = "profesores"))
  expect_identical(t$paginas[[2]]$bloques[[3]]$consulta$comparar_bases[[1]]$base_datos, "profesores")
  expect_false("docentes" %in% .tablero_bases_usadas(t))
  r <- .tablero_resolver_documento(sid, c("b_doc", "b_est"))$resultados
  expect_false(is.null(r$b_doc$base))

  # Quitar una base usada: el documento la conserva y queda como faltante.
  rev <- t$revision
  estudio_remove_base(sid, "egresados")
  t2 <- .tablero_leer(session_get(sid))
  expect_identical(t2$revision, rev + 1L)
  expect_identical(t2$paginas[[2]]$bloques[[2]]$consulta$base_datos, "egresados")
  expect_identical(.tablero_documento_respuesta(session_get(sid))$bases_faltantes, list("egresados"))
  e <- .tb_error(.tablero_resolver_documento(sid, c("b_est", "b_egr", "b_txt")))
  expect_identical(e$code, "E_TABLERO_BASE")
  expect_identical(e$details$bloques, list("b_egr"))
  # Con errores por bloque, el resto se resuelve y el bloque de texto no necesita base.
  r2 <- .tablero_resolver_documento(sid, c("b_est", "b_egr", "b_txt"), errores_por_bloque = TRUE)
  expect_null(r2$resultados$b_egr)
  expect_identical(r2$errores$b_egr$codigo, "E_TABLERO_BASE")
  expect_false(is.null(r2$resultados$b_est$base))
  expect_true("b_txt" %in% names(r2$resultados))
  expect_identical(.tb_error(.tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "x")))$code, "E_TABLERO_BASE")
  # Quitar una base que el tablero no usa no lo toca.
  rev2 <- t2$revision
  estudio_remove_base(sid, "administrativos")
  expect_identical(.tablero_leer(session_get(sid))$revision, rev2)
})

test_that("T6: sin base fija, un estudio de varias bases lo declara y no publica; con una sola base no hace falta (acrconta_mazo, acnur_acg)", {
  sid <- .tb_abrir("acrconta_mazo")
  doc <- list(paginas = list(list(id = "p1", bloques = list(.tb_bloque("b1", .tb_freq("p1"))))))
  .tb_guardar(sid, doc)
  r <- .tablero_documento_respuesta(session_get(sid))
  expect_true(r$base_sin_fijar)
  expect_identical(r$base_predeterminada, "estudiantes")
  expect_identical(.tb_error(.tablero_publicar_lanzar(sid))$code, "E_TABLERO_BASE_SIN_FIJAR")
  e <- .tb_error(.tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "x")))
  expect_identical(e$code, "E_TABLERO_BASE_SIN_FIJAR")
  expect_identical(e$status, 409)
  resumen <- .tablero_publicar_resumen(sid)
  expect_true(resumen$bases$sin_fijar)
  expect_identical(resumen$estados, 0L)
  # Fijar la base lo resuelve.
  doc$bases <- list(predeterminada = "estudiantes")
  .tb_guardar(sid, doc)
  expect_false(.tablero_documento_respuesta(session_get(sid))$base_sin_fijar)
  expect_false(.tablero_publicar_resumen(sid)$bases$sin_fijar)

  sid1 <- .tb_abrir("acnur_acg")
  .tb_guardar(sid1, list(paginas = list(list(id = "p1", bloques = list(.tb_bloque("b1", .tb_freq("E2_sex")))))))
  expect_false(.tablero_documento_respuesta(session_get(sid1))$base_sin_fijar)
})

test_that("comparar bases: una parte por base igual a su cifra suelta; listas distintas fallan; la base cuenta como eje (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  cmp <- function(...) list(medida = "frecuencia", comparar_bases = list(...))
  doc <- list(
    bases = list(predeterminada = "estudiantes"),
    cortes = list(variables = list("p5", "p6"), cruzar_dos = TRUE),
    paginas = list(list(id = "p1", bloques = list(
      .tb_bloque("b_ok", cmp(list(base_datos = "docentes", variable = "p15_1"),
                             list(base_datos = "estudiantes", variable = "p13_1")), ancho = 12L),
      .tb_bloque("b_mal", cmp(list(base_datos = "docentes", variable = "p13_1"),
                              list(base_datos = "estudiantes", variable = "p13_1")), fila = 3L, ancho = 12L)))))
  .tb_guardar(sid, doc)
  r <- .tablero_resolver_documento(sid, "b_ok")$resultados$b_ok
  expect_identical(vapply(r$partes, `[[`, "", "clave"), c("docentes", "estudiantes"))
  expect_identical(vapply(r$partes, `[[`, "", "rotulo_base"), c("Docentes", "Estudiantes"))
  ctx <- .tablero_ctx(sid)
  for (p in r$partes) {
    suelta <- .tablero_resolver_consulta(.tablero_ctx_fuente(ctx, p$base_datos), .tb_freq(p$variable),
                                         minimo = ctx$documento$minimo_casos)
    expect_identical(p$resultado$base, suelta$base, info = p$base_datos)
    expect_identical(p$resultado$celdas, suelta$celdas, info = p$base_datos)
  }
  e <- .tb_error(.tablero_resolver_documento(sid, "b_mal"))
  expect_identical(e$code, "E_TABLERO_COMPARAR_BASES")
  expect_identical(e$details$motivo, "listas_distintas")
  # Un filtro de estudiantes: se aplica a su parte y la de docentes lo avisa.
  cat_p5 <- as.character(.tablero_ctx_fuente(ctx, "estudiantes")$orders_list$p5$names[[1]])
  r1 <- .tablero_resolver_documento(sid, "b_ok", corte = list(list(variable = "p5", codigo = cat_p5)))$resultados$b_ok
  avisos_doc <- vapply(r1$partes[[1]]$resultado$avisos, `[[`, "", "codigo")
  expect_true("filtro_no_aplica" %in% avisos_doc)
  expect_identical(r1$partes[[1]]$resultado$base, r$partes[[1]]$resultado$base)
  expect_length(r1$partes[[2]]$resultado$corte, 1L)
  expect_false("filtro_no_aplica" %in% vapply(r1$partes[[2]]$resultado$avisos, `[[`, "", "codigo"))
  # Dos filtros más la base pasan el tope (D3).
  cat_p6 <- as.character(.tablero_ctx_fuente(ctx, "estudiantes")$orders_list$p6$names[[1]])
  e2 <- .tb_error(.tablero_resolver_documento(sid, "b_ok", corte = list(list(variable = "p5", codigo = cat_p5),
                                                                        list(variable = "p6", codigo = cat_p6))))
  expect_identical(e2$code, "E_TABLERO_CORTE")
  # La matriz sugiere la equivalente con la misma lista.
  sg <- .tablero_equivalencias_sugeridas(ctx, "docentes", "p15_1")
  est <- Filter(function(x) identical(x$base_datos, "estudiantes"), unlist(lapply(sg$sugerencias, `[[`, "bases"), recursive = FALSE))
  expect_identical(est[[1]]$variable, "p13_1")
  expect_true(est[[1]]$mismas_opciones)
})

test_that("un filtro que no existe en la base del bloque no se aplica y se avisa; nunca se empareja por nombre entre bases separadas (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  doc <- list(bases = list(predeterminada = "estudiantes"),
              cortes = list(variables = list("p5"), origen = list(p5 = "estudiantes")),
              paginas = list(list(id = "p1", bloques = list(
                .tb_bloque("b_est", .tb_freq("p6")), .tb_bloque("b_doc", .tb_freq("p6", "docentes"), col = 6L)))))
  .tb_guardar(sid, doc)
  ctx <- .tablero_ctx(sid)
  cat_p1 <- as.character(.tablero_ctx_fuente(ctx, "estudiantes")$orders_list$p5$names[[1]])
  sin <- .tablero_resolver_documento(sid, c("b_est", "b_doc"))$resultados
  con <- .tablero_resolver_documento(sid, c("b_est", "b_doc"), corte = list(list(variable = "p5", codigo = cat_p1)))$resultados
  # docentes también tiene una p5 (con dos categorías): no se filtra por ella.
  expect_gte(length(unique(stats::na.omit(.tablero_ctx_fuente(ctx, "docentes")$data$p5))), 2L)
  expect_identical(con$b_doc$base, sin$b_doc$base)
  expect_length(con$b_doc$corte, 0L)
  aviso <- Filter(function(a) identical(a$codigo, "filtro_no_aplica"), con$b_doc$avisos)[[1]]
  expect_identical(aviso$base_datos, "estudiantes")
  expect_identical(aviso$filtro, list(variable = "p5", codigo = cat_p1))
  expect_match(aviso$mensaje, "base Estudiantes", fixed = TRUE)
  expect_lt(con$b_est$base, sin$b_est$base)
  expect_identical(con$b_est$corte, list(list(variable = "p5", codigo = cat_p1)))
  expect_false("filtro_no_aplica" %in% vapply(con$b_est$avisos, `[[`, "", "codigo"))
})

test_that("la fuente responde por base y deja arriba la predeterminada; la ruta HTTP acepta ?bases= (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  .tb_guardar(sid, list(bases = list(predeterminada = "docentes"),
                        paginas = list(list(id = "p1", bloques = list(.tb_bloque("b1", .tb_freq("p1", "egresados")))))))
  r <- .tablero_fuente_respuesta(sid)
  expect_identical(r$base, "docentes")
  expect_identical(names(r$por_base), c("docentes", "egresados"))
  expect_identical(r$por_base$docentes$variables, r$variables)
  expect_identical(r$por_base$egresados$rotulo, "Egresados")
  expect_identical(vapply(r$bases_estudio, `[[`, "", "base_datos"), .TB_BASES)
  expect_identical(.tb_error(.tablero_fuente_respuesta(sid, "otra"))$code, "E_TABLERO_BASE")
  pr <- mount_dashboard_tablero(plumber::pr())
  ep <- Filter(function(e) identical(e$path, "/api/dashboard/tablero/fuente"), unlist(pr$endpoints, recursive = FALSE))[[1]]
  req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
  res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
  out <- ep$getFunc()(req, res, bases = "administrativos,estudiantes")
  expect_identical(names(out$por_base), c("administrativos", "estudiantes"))
  expect_identical(out$base, "docentes")
})

test_that("T7: la hija de repeats se filtra por una variable de su madre; un filtro de la hija no se aplica a la madre (acnur_pdm)", {
  sid <- .tb_abrir("acnur_pdm")
  info <- .tablero_bases_info(sid)
  hija <- names(info$madre)[!is.na(info$madre)][[1]]
  madre <- unname(info$madre[[hija]])
  fh <- .tablero_fuente(sid, hija)
  fm <- .tablero_fuente(sid, madre)
  so <- function(f) as.character(f$survey$name[grepl("^select_one", f$survey$type)])
  dos_o_mas <- function(f, v) length(unique(stats::na.omit(as.character(f$data[[v]])))) >= 2L
  # Una pregunta de la madre que la hija trae por el join, y una propia de la hija.
  # Frecuencias calcula la hija sin las columnas de la madre; la fuente del tablero las adjunta por `_index`.
  prep <- .tablero_fuentes_preparadas(sid)
  sin_madre <- names(.analitica_frecuencias_args_fn(sid, .tablero_cfg_de_base(sid, hija)$cfg)(
    prep$data_sources[[hija]], prep$inst_sources[[hija]], hija)$data)
  de_madre <- Filter(function(v) v %in% names(fh$data) && dos_o_mas(fh, v), setdiff(so(fm), sin_madre))[[1]]
  expect_false(de_madre %in% sin_madre)
  propia <- Filter(function(v) !v %in% names(fm$data) && v %in% names(fh$data) && dos_o_mas(fh, v), so(fh))
  expect_gte(length(propia), 2L)
  doc <- list(bases = list(predeterminada = madre),
              cortes = list(variables = list(de_madre, propia[[2]]), origen = stats::setNames(list(madre, hija), c(de_madre, propia[[2]]))),
              paginas = list(
                list(id = "p_hija", base_datos = hija, bloques = list(.tb_bloque("b_hija", .tb_freq(propia[[1]])))),
                list(id = "p_madre", bloques = list(.tb_bloque("b_madre", .tb_freq(de_madre))))))
  .tb_guardar(sid, doc)
  cod <- names(sort(table(as.character(fh$data[[de_madre]])), decreasing = TRUE))[[1]]
  sin <- .tablero_resolver_documento(sid, "b_hija")$resultados$b_hija
  con <- .tablero_resolver_documento(sid, "b_hija", corte = list(list(variable = de_madre, codigo = cod)))$resultados$b_hija
  expect_identical(con$corte, list(list(variable = de_madre, codigo = cod)))
  expect_lte(con$base, sin$base)
  expect_false("filtro_no_aplica" %in% vapply(con$avisos, `[[`, "", "codigo"))
  # Un filtro de la hija sobre un bloque de la madre: no se aplica (otro grano) y se avisa.
  cod_h <- names(sort(table(as.character(fh$data[[propia[[2]]]])), decreasing = TRUE))[[1]]
  rm <- .tablero_resolver_documento(sid, "b_madre", corte = list(list(variable = propia[[2]], codigo = cod_h)))$resultados$b_madre
  expect_true("filtro_no_aplica" %in% vapply(rm$avisos, `[[`, "", "codigo"))
  expect_length(rm$corte, 0L)
  expect_identical(.tablero_grano_base(info, hija), "instancia")
})

test_that("el paquete no lleva el nombre interno de ninguna base, solo su código y su rótulo; listas y categorías van por base (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  doc <- list(
    identidad = list(titulo = "Públicos"),
    bases = list(predeterminada = "estudiantes"),
    cortes = list(variables = list("p5"), origen = list(p5 = "estudiantes")),
    rotulos = list(docentes = list(p15_1 = "Satisfacción con salud")),
    paginas = list(
      list(id = "p_est", bloques = list(
        .tb_bloque("b_est", .tb_freq("p13_1")),
        .tb_bloque("b_cmp", list(medida = "frecuencia", comparar_bases = list(
          list(base_datos = "docentes", variable = "p15_1"), list(base_datos = "estudiantes", variable = "p13_1"))), col = 6L),
        list(id = "b_ficha", tipo = "ficha_tecnica", posicion = list(col = 0L, fila = 3L, ancho = 6L, alto = 3L),
             aspecto = list(todas_las_bases = TRUE)))),
      list(id = "p_doc", base_datos = "docentes", bloques = list(.tb_bloque("b_doc", .tb_freq("p15_1"))))))
  .tb_guardar(sid, doc)
  destino <- file.path(withr::local_tempdir(), "paquete")
  ix <- .tablero_paquete_armar(sid, destino)
  archivos <- list.files(destino, recursive = TRUE, pattern = "\\.(json|js)$")
  for (f in archivos) {
    txt <- paste(readLines(file.path(destino, f), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    for (b in .TB_BASES) expect_false(grepl(sprintf('"%s"', b), txt, fixed = TRUE), info = paste(f, b))
  }
  t <- .tablero_paquete_leer(file.path(destino, "tablero.json"))
  expect_identical(t$bases, list(predeterminada = "b1", rotulos = list(b1 = "Estudiantes", b2 = "Docentes")))
  expect_identical(names(t$rotulos), "b2")
  expect_identical(t$paginas[[2]]$base_datos, "b2")
  expect_identical(t$cortes$origen, list(p5 = "b1"))
  expect_true(all(vapply(ix$listas, function(l) l$base_datos %in% c("b1", "b2"), logical(1))))
  expect_identical(ix$resumen$categorias[[1]]$base_datos, "b1")
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p_est", "todos.json"))
  por_id <- stats::setNames(lapply(todos$resultados, `[[`, "resultado"), vapply(todos$resultados, `[[`, "", "bloque"))
  expect_identical(vapply(por_id$b_cmp$partes, `[[`, "", "clave"), c("b2", "b1"))
  expect_identical(vapply(por_id$b_ficha$ficha$bases, `[[`, "", "base"), c("b1", "b2"))
  # El bloque de docentes con el filtro de estudiantes viaja calculado sin él y lo avisa.
  filtrados <- setdiff(list.files(file.path(destino, "datos", "p_doc"), pattern = "\\.json$"), "todos.json")
  expect_gte(length(filtrados), 1L)
  uno <- .tablero_paquete_leer(file.path(destino, "datos", "p_doc", filtrados[[1]]))
  av <- Filter(function(a) identical(a$codigo, "filtro_no_aplica"), uno$resultados[[1]]$resultado$avisos)[[1]]
  expect_identical(av$base_datos, "b1")
  # La comprobación final se pone roja si un archivo nombra una base por su nombre interno.
  t$paginas[[2]]$base_datos <- "docentes"
  .tablero_paquete_json(t, file.path(destino, "tablero.json"))
  expect_identical(.tb_error(.tablero_paquete_exigir_bases_codificadas(destino))$code, "E_TABLERO_PAQUETE_LISTA")
})

test_that("el documento con varias bases vuelve idéntico del .pulso (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  guardado <- .tb_guardar(sid, .tb_fixture("documento-v1-completo.json"))
  ruta <- file.path(withr::local_tempdir(), "varias-bases.pulso")
  build_pulso(sid, ruta, project_name = "varias-bases")
  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id))
  expect_identical(.tablero_leer(session_get(ld$session_id)), guardado)
  expect_identical(guardado$bases$predeterminada, "Monitoreo territorial")
})

test_that("rutas HTTP: el documento declara su base, la matriz sugiere por la ruta y el resolver acepta errores por bloque (acrconta_mazo)", {
  sid <- .tb_abrir("acrconta_mazo")
  pr <- mount_dashboard_tablero(plumber::pr())
  llamar <- function(verbo, path, body = NULL, ...) {
    ep <- Filter(function(e) identical(e$path, path) && verbo %in% e$verbs, unlist(pr$endpoints, recursive = FALSE))[[1]]
    req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
    if (!is.null(body)) req$postBody <- as.character(jsonlite::toJSON(body, auto_unbox = TRUE, null = "null"))
    res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
    out <- ep$getFunc()(req, res, ...)
    list(status = as.integer(res$status), json = out)
  }
  doc <- list(paginas = list(list(id = "p1", bloques = list(
    .tb_bloque("b_est", .tb_freq("p5")), .tb_bloque("b_x", .tb_freq("p5", "otra_base"), col = 6L)))))
  put <- llamar("PUT", "/api/dashboard/tablero", list(documento = doc, expected_revision = 0L))
  expect_identical(put$status, 200L)
  get <- llamar("GET", "/api/dashboard/tablero")
  expect_true(get$json$base_sin_fijar)
  expect_identical(get$json$base_predeterminada, "estudiantes")
  expect_identical(get$json$bases_faltantes, list("otra_base"))
  r <- llamar("POST", "/api/dashboard/tablero/resolver", list(bloques = list("b_est", "b_x"), errores_por_bloque = TRUE))
  expect_identical(r$status, 200L)
  expect_identical(r$json$errores$b_x$codigo, "E_TABLERO_BASE")
  expect_false(is.null(r$json$resultados$b_est$base))
  r2 <- llamar("POST", "/api/dashboard/tablero/resolver", list(bloques = list("b_est", "b_x")))
  expect_identical(r2$status, 409L)
  expect_identical(r2$json$error$code %||% r2$json$code, "E_TABLERO_BASE")
  eq <- llamar("GET", "/api/dashboard/tablero/equivalencias", base_datos = "docentes", variable = "p15_1")
  expect_identical(eq$status, 200L)
  expect_identical(eq$json$variable, "p15_1")
  expect_gte(length(eq$json$sugerencias), 1L)
  sin_var <- llamar("GET", "/api/dashboard/tablero/equivalencias", base_datos = "docentes")
  expect_identical(sin_var$status, 400L)
  # Una consulta suelta del editor con su base.
  q <- llamar("POST", "/api/dashboard/tablero/resolver", list(consultas = list(x = list(medida = "frecuencia",
    variables = list("p15_1"), base_datos = "docentes"))))
  expect_identical(q$status, 200L)
  expect_false(is.null(q$json$consultas$x$base))
})
