# Modelo de indicadores `indicadores/v1` (ADR 0153 §1, §2 y §10), etapa F1.1.
#
# Lo que fija este archivo:
#   1. Sin documento guardado, la lectura da el documento vacío en la revisión 0.
#   2. Cada regla de validación tiene un caso que la viola y responde 422
#      E_INDICADORES_INVALIDO; nada se descarta en silencio.
#   3. El único escritor sube la revisión y rechaza una revisión vieja con 409
#      E_INDICADORES_REVISION; escribir una base no toca a sus hermanas.
#   4. La clave viaja en el .pulso y el manifiesto exige `indicadores` solo
#      cuando hay al menos un indicador.

source("setup-load-all.R")

.im_sesion <- function(envir = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = envir)
  s <- session_get(sid)
  s$project_path <- file.path(tempdir(), "indicadores-prueba.pulso")
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  sid
}

.im_ind <- function(id, tipo = "porcentaje", ...) list(id = id, nombre = id, tipo = tipo, ...)

.im_doc <- function(bases) list(schema = "indicadores/v1", revision = 0L, bases = bases)

.im_base <- function(indicadores = list(), dimensiones = list()) {
  list(dimensiones = dimensiones, indicadores = indicadores)
}

.im_error <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  expect_false(is.null(e), info = "se esperaba un api_error")
  e
}

.im_espera_invalido <- function(doc, patron) {
  e <- .im_error(.indicadores_normalizar(doc))
  expect_identical(e$status, 422)
  expect_identical(e$code, "E_INDICADORES_INVALIDO")
  expect_match(e$message, patron)
  invisible(e)
}

# --- Documento vacío ---------------------------------------------------------------

test_that("sin documento guardado la lectura da el documento vacío en la revisión 0 y no escribe", {
  sid <- .im_sesion()
  doc <- .indicadores_leer(session_get(sid))
  expect_identical(doc, list(schema = "indicadores/v1", revision = 0L,
                             bases = stats::setNames(list(), character(0))))
  expect_identical(.indicadores_normalizar(NULL), doc)
  expect_identical(.indicadores_de_base(session_get(sid), "base_1"),
                   list(dimensiones = list(), indicadores = list(), alias = stats::setNames(list(), character(0)), analisis = list()))
  expect_null(session_get(sid)$indicadores)
  expect_false(isTRUE(session_get(sid)$project_dirty))
  # Una base sin listas declaradas se lee con las dos listas vacías.
  expect_identical(.indicadores_normalizar(.im_doc(list(b = list())))$bases$b,
                   list(dimensiones = list(), indicadores = list(), alias = stats::setNames(list(), character(0)), analisis = list()))
})

test_that("la normalización es idempotente, fija la cobertura por defecto y sobrevive la ida y vuelta por JSON", {
  doc <- .im_doc(list(base_1 = .im_base(
    dimensiones = list(list(id = "d1", nombre = "Servicios"),
                       list(id = "d2", nombre = "Atención", padre = "d1", sintesis = "i1")),
    indicadores = list(.im_ind("i1", "puntaje", dimension = "d2"),
                       .im_ind("i2", "compuesto", cobertura = 1,
                               componentes = list(list(indicador = "i1", peso = 2)))))))
  una <- .indicadores_normalizar(doc)
  expect_identical(una$bases$base_1$indicadores[[1]]$cobertura, 0.5)
  expect_identical(una$bases$base_1$indicadores[[2]]$cobertura, 1)
  expect_identical(.indicadores_normalizar(una), una)
  json <- jsonlite::fromJSON(as.character(jsonlite::toJSON(una, auto_unbox = TRUE, null = "null")),
                             simplifyVector = FALSE)
  expect_equal(.indicadores_normalizar(json), una)
})

test_that("los nueve tipos del ADR se aceptan", {
  tipos <- c("porcentaje", "neto", "promedio", "puntaje", "suma", "razon", "clasificacion", "compuesto", "formula")
  expect_identical(INDICADORES_TIPOS, tipos)
  # El neto pide sus códigos y la razón sus dos columnas (indicadores_modelo_campos.R).
  extra <- list(neto = list(positivos = list("5"), negativos = list("1")),
                razon = list(numerador = "n", denominador = "d"))
  inds <- lapply(seq_along(tipos), function(i) do.call(.im_ind, c(list(paste0("i", i), tipos[[i]]), extra[[tipos[[i]]]])))
  doc <- .indicadores_normalizar(.im_doc(list(b = .im_base(inds))))
  expect_identical(vapply(doc$bases$b$indicadores, `[[`, character(1), "tipo"), tipos)
})

test_that("los campos de resumen y presentación se validan, cada uno con su causa", {
  mal <- function(campos, patron) {
    ind <- do.call(.im_ind, c(list("i1", campos$tipo %||% "puntaje"), campos[setdiff(names(campos), "tipo")]))
    .im_espera_invalido(.im_doc(list(b = .im_base(list(ind)))), patron)
  }
  mal(list(columna = "1 mala"), "columna")
  mal(list(resumen = "total"), "resumen")
  mal(list(tipo = "porcentaje", codigos = list("1", " ")), "codigos")
  mal(list(tipo = "neto", positivos = list("5")), "negativos")
  mal(list(tipo = "clasificacion", niveles = list(list(codigo = "1"), list(codigo = "1"))), "se repite")
  mal(list(tipo = "razon", numerador = "n", denominador = "d", razon = "mediana"), "razon")
  mal(list(tipo = "razon", numerador = "n"), "denominador")
  mal(list(tipo = "porcentaje", especiales = "a_veces"), "especiales")
  mal(list(unidad = paste(rep("x", 30), collapse = "")), "unidad")
  mal(list(decimales = 2.5), "decimales")
  mal(list(lectura = list(tipo = "semaforo", modo = "bandas", cortes = list(80, 60))), "cortes")
  mal(list(nivel = "unidad"), "unidades")
  mal(list(tipo = "compuesto", combinar = "componentes"), "entre bases")
  ok <- .indicadores_normalizar(.im_doc(list(b = .im_base(list(.im_ind("i1", "suma", resumen = "total", decimales = 1,
    unidad = "soles", columna = "ind_i1", lectura = list(tipo = "meta", meta = 80, linea_base = 50)))))))
  expect_identical(ok$bases$b$indicadores[[1]][c("resumen", "decimales", "unidad")],
                   list(resumen = "total", decimales = 1L, unidad = "soles"))
})

# --- Validación: cada regla con un caso que la viola -----------------------------------

test_that("un schema distinto de indicadores/v1 falla; sin schema se lee como v1", {
  .im_espera_invalido(list(schema = "indicadores/v2", bases = list()), "indicadores/v2")
  expect_identical(.indicadores_normalizar(list(bases = list()))$schema, "indicadores/v1")
})

test_that("un campo desconocido en el documento o en una base falla", {
  .im_espera_invalido(list(bases = list(), extra = 1), "extra")
  .im_espera_invalido(.im_doc(list(b = list(indicadores = list(), sinonimos = list()))), "sinonimos")
})

test_that("la tabla de alias apunta columnas anteriores a indicadores de la misma base", {
  base <- list(indicadores = list(.im_ind("tec", "puntaje")), alias = list(sub_tec = "tec", r100_comp_1 = "tec"))
  ok <- .indicadores_normalizar(.im_doc(list(b = base)))
  expect_identical(ok$bases$b$alias, list(sub_tec = "tec", r100_comp_1 = "tec"))
  base$alias <- list(idx_comp = "comp")
  .im_espera_invalido(.im_doc(list(b = base)), "idx_comp")
  base$alias <- list("tec")
  .im_espera_invalido(.im_doc(list(b = base)), "alias")
  # Un alias no cruza de base.
  doc <- .im_doc(list(a = list(indicadores = list(.im_ind("tec"))), b = list(alias = list(sub_tec = "tec"))))
  .im_espera_invalido(doc, "sub_tec")
})

test_that("la revisión debe ser un entero de 0 en adelante", {
  .im_espera_invalido(list(revision = -1, bases = list()), "revisión")
  .im_espera_invalido(list(revision = 1.5, bases = list()), "revisión")
  .im_espera_invalido(list(revision = "2", bases = list()), "revisión")
})

test_that("bases debe ser un objeto por nombre de base y cada lista una lista", {
  .im_espera_invalido(list(bases = list(1, 2)), "bases")
  .im_espera_invalido(.im_doc(list(b = list(indicadores = list(id = "x")))), "indicadores")
})

test_that("un tipo fuera de los nueve falla y no se descarta", {
  e <- .im_espera_invalido(.im_doc(list(b = .im_base(list(.im_ind("i1", "media_movil"))))), "media_movil")
  expect_identical(e$details$indicador, "i1")
  .im_espera_invalido(.im_doc(list(b = .im_base(list(list(id = "i1"))))), "tipo")
})

test_that("un id vacío o con caracteres no permitidos falla", {
  .im_espera_invalido(.im_doc(list(b = .im_base(list(.im_ind("con espacio"))))), "identificador")
  .im_espera_invalido(.im_doc(list(b = .im_base(list(list(tipo = "suma"))))), "identificador")
})

test_that("ids repetidos dentro de una base fallan, en indicadores y en dimensiones", {
  .im_espera_invalido(.im_doc(list(b = .im_base(list(.im_ind("i1"), .im_ind("i1", "suma"))))), "repite.*'i1'")
  .im_espera_invalido(.im_doc(list(b = .im_base(dimensiones = list(list(id = "d1"), list(id = "d1"))))),
                      "repite.*'d1'")
  # El mismo id en dos bases distintas sí vale.
  doc <- .indicadores_normalizar(.im_doc(list(a = .im_base(list(.im_ind("i1"))), b = .im_base(list(.im_ind("i1"))))))
  expect_identical(names(doc$bases), c("a", "b"))
})

test_that("un indicador no puede citarse a sí mismo, ni directo ni a través de otros", {
  directo <- .im_ind("i1", "compuesto", componentes = list(list(indicador = "i1")))
  .im_espera_invalido(.im_doc(list(b = .im_base(list(directo)))), "se cita a sí mismo")
  formula <- .im_ind("i1", "formula", expresion = "ind:i1 * 2")
  .im_espera_invalido(.im_doc(list(b = .im_base(list(formula)))), "se cita a sí mismo")
  condicion <- .im_ind("i1", "porcentaje", condiciones = list(list(indicador = "i1", desde = 80)))
  .im_espera_invalido(.im_doc(list(b = .im_base(list(condicion)))), "se cita a sí mismo")
  ciclo <- list(.im_ind("i1", "compuesto", componentes = list(list(indicador = "i2"))),
                .im_ind("i2", "compuesto", componentes = list(list(indicador = "i1"))))
  .im_espera_invalido(.im_doc(list(b = .im_base(ciclo))), "depende de sí mismo")
})

test_that("un indicador que cita otro que no existe en su base falla", {
  ind <- .im_ind("i1", "compuesto", componentes = list(list(indicador = "fantasma")))
  e <- .im_espera_invalido(.im_doc(list(b = .im_base(list(ind)))), "fantasma")
  expect_identical(e$details$citado, "fantasma")
  # Citar uno de otra base tampoco vale: las bases no se emparejan por id.
  doc <- .im_doc(list(a = .im_base(list(.im_ind("i9"))), b = .im_base(list(
    .im_ind("i1", "compuesto", componentes = list(list(indicador = "i9")))))))
  .im_espera_invalido(doc, "'i9'.*base 'b'")
})

test_that("la dimensión de un indicador, el padre y la síntesis de una dimensión deben existir", {
  .im_espera_invalido(.im_doc(list(b = .im_base(list(.im_ind("i1", dimension = "d9"))))), "dimensión 'd9'")
  .im_espera_invalido(.im_doc(list(b = .im_base(dimensiones = list(list(id = "d1", padre = "d9"))))),
                      "cuelga de 'd9'")
  .im_espera_invalido(.im_doc(list(b = .im_base(dimensiones = list(list(id = "d1", sintesis = "i9"))))),
                      "indicador 'i9'")
  ciclo <- list(list(id = "d1", padre = "d2"), list(id = "d2", padre = "d1"))
  .im_espera_invalido(.im_doc(list(b = .im_base(dimensiones = ciclo))), "dentro de sí misma")
})

test_that("la cobertura mínima es una fracción mayor que 0 y hasta 1", {
  for (malo in list(0, -0.1, 1.2, "0.5", c(0.5, 0.6), NA_real_)) {
    .im_espera_invalido(.im_doc(list(b = .im_base(list(.im_ind("i1", "puntaje", cobertura = malo))))), "cobertura")
  }
  ok <- .indicadores_normalizar(.im_doc(list(b = .im_base(list(.im_ind("i1", "puntaje", cobertura = 0.25))))))
  expect_identical(ok$bases$b$indicadores[[1]]$cobertura, 0.25)
})

# --- Único escritor ----------------------------------------------------------------

test_that("guardar con la revisión vigente sube la revisión y marca el proyecto", {
  sid <- .im_sesion()
  g1 <- .indicadores_guardar(sid, .im_doc(list(b = .im_base(list(.im_ind("i1"))))), 0L)
  expect_identical(g1$revision, 1L)
  expect_identical(.indicadores_leer(session_get(sid)), g1)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_true("indicadores" %in% names(session_get(sid)$project_dirty_reasons))
  # La revisión que trae el documento no manda: la fija el escritor.
  g2 <- .indicadores_guardar(sid, c(g1[c("schema", "bases")], list(revision = 99L)), 1L)
  expect_identical(g2$revision, 2L)
})

test_that("una revisión vieja o ausente da 409 E_INDICADORES_REVISION y no escribe", {
  sid <- .im_sesion()
  .indicadores_guardar(sid, .im_doc(list(b = .im_base(list(.im_ind("i1"))))), 0L)
  for (vieja in list(0L, 5L, NULL, "x")) {
    e <- .im_error(.indicadores_guardar(sid, .im_doc(list()), vieja))
    expect_identical(e$status, 409)
    expect_identical(e$code, "E_INDICADORES_REVISION")
    expect_identical(e$details$current_revision, 1L)
  }
  expect_length(.indicadores_de_base(session_get(sid), "b")$indicadores, 1L)
})

test_that("un documento inválido no se escribe ni sube la revisión", {
  sid <- .im_sesion()
  e <- .im_error(.indicadores_guardar(sid, .im_doc(list(b = .im_base(list(.im_ind("i1", "otro"))))), 0L))
  expect_identical(e$code, "E_INDICADORES_INVALIDO")
  expect_null(session_get(sid)$indicadores)
  expect_false(isTRUE(session_get(sid)$project_dirty))
})

test_that("escribir los indicadores de una base conserva a sus hermanas y no cae en la primera", {
  sid <- .im_sesion()
  g1 <- .indicadores_guardar(sid, .im_doc(list(primera = .im_base(list(.im_ind("p1"))),
                                              segunda = .im_base())), 0L)
  doc <- g1
  doc$bases$segunda$indicadores <- list(.im_ind("s1", "suma"))
  g2 <- .indicadores_guardar(sid, doc, g1$revision)
  s <- session_get(sid)
  expect_identical(.indicadores_de_base(s, "primera"), g1$bases$primera)
  expect_identical(vapply(.indicadores_de_base(s, "segunda")$indicadores, `[[`, character(1), "id"), "s1")
  expect_identical(.indicadores_de_base(s, "no_existe"), list(dimensiones = list(), indicadores = list(), alias = stats::setNames(list(), character(0)), analisis = list()))
})

# --- .pulso y candado de versión ----------------------------------------------------

.im_manifiesto <- function(ruta) {
  x <- withr::local_tempdir()
  zip::unzip(ruta, files = "manifest.json", exdir = x)
  jsonlite::fromJSON(file.path(x, "manifest.json"), simplifyVector = FALSE)
}

.im_reabrir <- function(ruta, envir = parent.frame()) {
  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

test_that("la capacidad indicadores se exige solo cuando hay al menos un indicador", {
  expect_identical(unname(PULSO_CAPACIDADES[["indicadores"]]), "indicadores/v1")
  sid <- .im_sesion()
  expect_null(.pulso_requiere_de(session_get(sid))$indicadores)
  # Solo dimensiones, sin indicadores: no la exige.
  g1 <- .indicadores_guardar(sid, .im_doc(list(b = .im_base(dimensiones = list(list(id = "d1"))))), 0L)
  expect_null(.pulso_requiere_de(session_get(sid))$indicadores)
  # Un indicador en la segunda base basta.
  doc <- g1
  doc$bases$c <- .im_base(list(.im_ind("i1")))
  .indicadores_guardar(sid, doc, 1L)
  expect_identical(.pulso_requiere_de(session_get(sid))$indicadores, "indicadores/v1")
})

test_that("guardar y reabrir el .pulso conserva los indicadores; una app que no los conoce lo abre con candado", {
  sid <- .im_sesion()
  guardado <- .indicadores_guardar(sid, .im_doc(list(
    b1 = .im_base(dimensiones = list(list(id = "d1", nombre = "Servicios", sintesis = "i2")),
                  indicadores = list(.im_ind("i1", "puntaje", dimension = "d1", cobertura = 0.75),
                                     .im_ind("i2", "compuesto", componentes = list(list(indicador = "i1"))))),
    b2 = .im_base())), 0L)
  ruta <- file.path(withr::local_tempdir(), "con-indicadores.pulso")
  build_pulso(sid, ruta, project_name = "con-indicadores")
  expect_identical(.im_manifiesto(ruta)$requiere$indicadores, "indicadores/v1")

  sid2 <- .im_reabrir(ruta)
  expect_identical(.indicadores_leer(session_get(sid2)), guardado)
  expect_false(isTRUE(.pulso_version_de_sesion(sid2)$bloqueado))
  expect_false(isTRUE(session_get(sid2)$project_dirty))
  # Abrir no sube la revisión: guardar sobre ella funciona.
  expect_identical(.indicadores_guardar(sid2, guardado, guardado$revision)$revision, guardado$revision + 1L)

  local_mocked_bindings(.pulso_capacidades_conocidas = function() {
    PULSO_CAPACIDADES[names(PULSO_CAPACIDADES) != "indicadores"]
  })
  sid3 <- .im_reabrir(ruta)
  expect_true(isTRUE(.pulso_version_de_sesion(sid3)$bloqueado))
})

test_that("un .pulso sin indicadores no pide la capacidad y se reabre con el documento vacío", {
  sid <- .im_sesion()
  ruta <- file.path(withr::local_tempdir(), "sin-indicadores.pulso")
  build_pulso(sid, ruta, project_name = "sin-indicadores")
  expect_null(.im_manifiesto(ruta)$requiere$indicadores)
  sid2 <- .im_reabrir(ruta)
  expect_identical(.indicadores_leer(session_get(sid2))$revision, 0L)
})
