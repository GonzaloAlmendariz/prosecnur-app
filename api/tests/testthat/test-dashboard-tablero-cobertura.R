# Cobertura y participación en el tablero (dashboard_tablero_cobertura.R; diseño de los gráficos de resumen,
# 2026-11-25, Q6 opción A).
#
# Lo que fija este archivo:
#   1. Los casos, el padrón y la meta salen de las funciones de Gráficos (`.cobertura_casos`,
#      `.graficos_padron_por_base`); la tasa es casos sobre padrón, redondeada a un decimal.
#   2. Sin padrón no hay tasa y el bloque lo dice; con más casos que padrón, tampoco.
#   3. En modo estricto un público con menos de `suprimir` casos no publica casos ni tasa.
#   4. La consulta mal formada falla con su causa, y el nombre interno de la base no viaja.

source("setup-load-all.R")

.tc_abrir <- function(slug = "acrconta_mazo", envir = parent.frame()) {
  pulso <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tc_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.TC_CONSULTA <- list(medida = "conteo", variables = list(), cobertura = TRUE)

# El estudio de referencia no declara padrón (vacío de fixture): se declara en Cálculo de muestra para la prueba.
.tc_declarar_padron <- function(sid) {
  session_set(sid, "calc_muestra_estudio", list(componentes = list(
    list(actor = "Docentes", marco = list(marco_validado = 80), meta = list(valor = 60, tipo = "cobertura")),
    list(actor = "Estudiantes", marco = list(marco_validado = 150), meta = list(valor = 120, tipo = "casos")),
    list(actor = "Administrativos", marco = list(marco_validado = 40), meta = list(valor = 30, tipo = "casos")))))
}

.tc_publico <- function(res, rotulo) Find(function(p) identical(p$rotulo_base, rotulo), res$cobertura$publicos)

test_that("sin padrón declarado no hay tasa y el bloque lo dice; los casos son los de Gráficos (acrconta_mazo)", {
  sid <- .tc_abrir()
  fuente <- .tablero_fuente(sid, "estudiantes")
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  src <- .graficos_processing_sources(sid)
  bases <- .cobertura_bases_publico(names(src$data_sources), src$inst_sources)
  expect_identical(vapply(res$cobertura$publicos, `[[`, 0L, "casos"),
                   as.integer(.cobertura_casos(bases, src$data_sources, list())))
  expect_true(all(vapply(res$cobertura$publicos, function(p) is.na(p$tasa), logical(1))))
  expect_true(all(vapply(res$cobertura$publicos, `[[`, "", "estado") == "sin_padron"))
  expect_false(res$cobertura$con_tasa)
  aviso <- Find(function(a) identical(a$codigo, "cobertura_sin_padron"), res$avisos)
  expect_identical(aviso$mensaje, "Ninguna base tiene padrón declarado en Cálculo de muestra ni en Monitoreo: no hay tasa de respuesta.")
  # El nombre interno de la base no viaja: la clave es la posición.
  expect_identical(vapply(res$cobertura$publicos, `[[`, "", "clave"), as.character(seq_along(bases)))
})

test_that("la tasa es casos sobre el padrón que declara Gráficos y la meta va en porcentaje del padrón (acrconta_mazo)", {
  sid <- .tc_abrir()
  .tc_declarar_padron(sid)
  fuente <- .tablero_fuente(sid, "estudiantes")
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  padron <- .graficos_padron_por_base(session_get(sid), c("docentes", "estudiantes", "egresados", "administrativos"))
  doc <- .tc_publico(res, "Docentes")
  expect_identical(doc$padron, as.integer(padron[[1]]$padron))
  expect_identical(doc$padron_origen, padron[[1]]$padron_origen)
  expect_equal(doc$tasa, .pulso_round_half_up(100 * doc$casos / 80, 1L))
  expect_equal(doc$meta, 60)
  adm <- .tc_publico(res, "Administrativos")
  expect_equal(adm$tasa, .pulso_round_half_up(100 * adm$casos / 40, 1L))
  expect_equal(adm$meta, 75)   # 30 casos de un padrón de 40
  # Más casos que padrón: sin tasa, con el aviso de Gráficos.
  est <- .tc_publico(res, "Estudiantes")
  expect_gt(est$casos, 150L)
  expect_identical(est$estado, "sobre_padron")
  expect_true(is.na(est$tasa))
  expect_true(any(vapply(res$avisos, function(a) identical(a$codigo, "cobertura_sobre_padron"), logical(1))))
  egr <- .tc_publico(res, "Egresados")
  expect_identical(egr$estado, "sin_padron")
  expect_match(egr$motivo, "Sin padrón declarado")
  expect_identical(Find(function(a) identical(a$codigo, "cobertura_sin_padron"), res$avisos)$mensaje,
                   "1 de 4 bases no tiene padrón declarado en Cálculo de muestra ni en Monitoreo: va sin tasa de respuesta.")
})

test_that("en modo estricto un público con menos casos que el umbral no publica casos ni tasa; en modo aviso sí (acrconta_mazo)", {
  sid <- .tc_abrir()
  .tc_declarar_padron(sid)
  fuente <- .tablero_fuente(sid, "estudiantes")
  minimo <- list(suprimir = 20L, insuficiente = 30L)
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA, minimo = minimo)
  adm <- .tc_publico(res, "Administrativos")
  expect_lt(.cobertura_casos("administrativos", .graficos_processing_sources(sid)$data_sources, list()), 20)
  expect_identical(adm$estado, "suprimida")
  expect_true(is.na(adm$casos))
  expect_true(is.na(adm$tasa))
  expect_identical(adm$padron, 40L)
  fuente$proteccion <- "aviso"
  res2 <- .tablero_resolver_consulta(fuente, .TC_CONSULTA, minimo = minimo)
  expect_identical(.tc_publico(res2, "Administrativos")$estado, "publicable")
})

test_that("la consulta de cobertura no lleva preguntas, cruce, filtro ni bases comparadas", {
  expect_true(.tablero_norm_consulta(.TC_CONSULTA)$cobertura)
  expect_null(.tablero_norm_consulta(list(medida = "conteo", variables = list(), cobertura = FALSE))$cobertura)
  malas <- list(
    list(q = list(medida = "frecuencia", variables = list(), cobertura = TRUE), code = "E_TABLERO_MEDIDA"),
    list(q = list(medida = "conteo", variables = list("p5"), cobertura = TRUE), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "conteo", variables = list(), cruce = "p5", cobertura = TRUE), code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "conteo", variables = list(), filtro = list(variable = "p5", codigo = "1"), cobertura = TRUE),
         code = "E_TABLERO_CONSULTA"),
    list(q = list(medida = "conteo", variables = list(), cobertura = "si"), code = "E_TABLERO_CONSULTA"))
  for (m in malas) {
    e <- .tc_error(.tablero_norm_consulta(m$q))
    expect_false(is.null(e))
    expect_identical(e$code, m$code)
  }
})

test_that("la cobertura no se guarda en la caché: un padrón nuevo en Cálculo de muestra se lee en el siguiente pedido (acrconta_mazo)", {
  sid <- .tc_abrir()
  doc <- list(bases = list(predeterminada = "estudiantes"), paginas = list(list(id = "p1", bloques = list(
    list(id = "cob", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 8L, alto = 5L), consulta = .TC_CONSULTA)))))
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  antes <- .tablero_resolver_documento(sid, "cob")$resultados$cob
  expect_identical(.tc_publico(antes, "Docentes")$estado, "sin_padron")
  .tc_declarar_padron(sid)
  despues <- .tablero_resolver_documento(sid, "cob")$resultados$cob
  expect_identical(.tc_publico(despues, "Docentes")$padron, 80L)
})

# --- Revisión metodológica 3 ------------------------------------------------------------------------------

test_that("la base hija de un grupo repetido no cuenta como público y se avisa (acnur_pdm, 667 evaluaciones de 426 personas)", {
  sid <- .tc_abrir("acnur_pdm")
  fuente <- .tablero_fuente(sid)
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  expect_length(res$cobertura$publicos, 1L)
  expect_identical(res$cobertura$publicos[[1]]$casos, 426L)
  aviso <- Find(function(a) identical(a$codigo, "cobertura_base_repeticion"), res$avisos)
  expect_identical(aviso$mensaje,
                   "Evaluación del servicio recibido no cuenta como público: cada fila es un registro de un grupo repetido.")
  sin <- Find(function(a) identical(a$codigo, "cobertura_sin_padron"), res$avisos)
  expect_identical(sin$mensaje, "Ninguna base tiene padrón declarado en Cálculo de muestra ni en Monitoreo: no hay tasa de respuesta.")
})

test_that("en modo estricto un público suprimido no deja ver sus casos en el aviso de más casos que padrón (acnur_acg, 4 casos y padrón 3)", {
  sid <- .tc_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  src <- .graficos_processing_sources(sid)
  b <- names(src$data_sources)[[1]]
  session_set(sid, "calc_muestra_estudio", list(componentes = list(list(actor = b, marco = list(marco_validado = 3)))))
  src$data_sources[[b]] <- src$data_sources[[b]][1:4, ]
  assign("cobertura::fuentes", src, envir = fuente$cache)
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  p <- res$cobertura$publicos[[1]]
  expect_identical(p$estado, "suprimida")
  expect_true(is.na(p$casos))
  expect_false(any(vapply(res$avisos, function(a) identical(a$codigo, "cobertura_sobre_padron"), logical(1))))
  expect_false(grepl("4 de 3", jsonlite::toJSON(res, auto_unbox = TRUE), fixed = TRUE))
  # En modo aviso el público se publica y el aviso lleva sus cifras.
  fuente$proteccion <- "aviso"
  r2 <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  expect_match(Find(function(a) identical(a$codigo, "cobertura_sobre_padron"), r2$avisos)$mensaje, "(4 de 3)", fixed = TRUE)
})

test_that("con dos bases del mismo rótulo los avisos nombran su posición y ningún nombre interno viaja (acrconta_mazo)", {
  sid <- .tc_abrir()
  testthat::local_mocked_bindings(.tablero_rotulo_base = function(s, documento, base) list(rotulo = "Público", origen = "tablero"))
  session_set(sid, "calc_muestra_estudio", list(componentes = list(
    list(actor = "Docentes", marco = list(marco_validado = 10)),
    list(actor = "Egresados", meta = list(valor = 20, tipo = "casos")))))
  fuente <- .tablero_fuente(sid, "estudiantes")
  res <- .tablero_resolver_consulta(fuente, .TC_CONSULTA)
  bases <- .cobertura_bases_publico(names(.graficos_processing_sources(sid)$data_sources), .graficos_processing_sources(sid)$inst_sources)
  i_doc <- match("docentes", bases); i_egr <- match("egresados", bases)
  mensajes <- vapply(res$avisos, `[[`, "", "mensaje")
  expect_true(any(startsWith(mensajes, sprintf("Público %d tiene más casos que su padrón", i_doc))))
  expect_true(any(grepl(sprintf("La meta de Público %d está en casos", i_egr), mensajes, fixed = TRUE)))
  # El origen dice la fuente, sin el actor.
  expect_identical(res$cobertura$publicos[[i_doc]]$padron_origen, "Cálculo de muestra: marco validado")
  json <- jsonlite::toJSON(res, auto_unbox = TRUE)
  for (b in bases) expect_false(grepl(b, json, fixed = TRUE), info = b)
})
