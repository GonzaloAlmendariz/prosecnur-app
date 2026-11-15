# Monitoreo ata cada dimensión de cuota a su columna (ADR 0147 §8): clave persistible
# `monitoreo_territorial_dimensiones`, por fase, validada contra el catálogo del envío. Datos sintéticos, sin red.

.mtdim_envio <- function() {
  celdas <- list()
  for (s in c("hombre", "mujer")) for (c in c("cursa", "no_cursa")) celdas[[length(celdas) + 1L]] <- list(celda = list(sexo = s, condicion = c), n = 2L)
  list(kind = "cuotas", sample_fingerprint = paste0("sha256:", strrep("b", 64)), enviado_at = "2026-11-15T10:00:00Z",
       config = list(), n_zonas = 1L, n_entrevistas = 8L,
       zonas = list(list(id_zona = "150128", ubigeo = "150128", nombre = "RIMAC", n = 8L, cuotas = celdas,
                         dimensiones = list("sexo", "condicion"))),
       dimensiones = list(schema = "cuotas_dimensiones_v1", dimensiones = list(
         list(clave = "sexo", etiqueta = "Sexo", tipo = "sexo", reparto = "igual"),
         list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
              niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa"))))),
       fichas = list(list(ump = 1L, zona_o_area = "150128", rango_encuestas = list(desde = 1L, hasta = 8L),
                          metas = lapply(celdas, function(q) list(celda = q$celda, n = 2L)), estrato = list(),
                          area_asignada = list(), tope_por_punto = NULL)))
}

.mtdim_sesion <- function(envio = .mtdim_envio()) {
  sid <- session_create()
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")  # con un .pulso abierto, cada mutación marca el proyecto
  s$hojas_ruta_runs <- list(field = list(config = list(), envio = envio))
  s$monitoreo_snapshot <- list(data = data.frame(sexo = "1", edad = 20, p_cond = "cursa", n_ficha = "1", stringsAsFactors = FALSE),
                               territorial_report_cache = list(schema = "x", entries = list(a = 1)))
  .session_env[[sid]] <- s
  sid
}

.mtdim_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

test_that("normaliza lo guardado y tolera un .pulso sin la clave", {
  vacia <- monitoreo_territorial_dimensiones_normalizar(NULL)
  expect_identical(vacia, list(schema = "monitoreo_territorial_dimensiones_v1", pilot = list(), field = list()))
  x <- monitoreo_territorial_dimensiones_normalizar(list(field = list(condicion = " p_cond ", lugar = "", otra = NA)))
  expect_identical(x$field, list(condicion = "p_cond"))
})

test_that("una clave que no es dimensión del envío, o sexo y edad, se rechazan con su causa (422)", {
  canon <- hojas_ruta_cuotas_canonicas(.mtdim_envio())
  ok <- monitoreo_territorial_dimensiones_aplicar(list(), list(condicion = "p_cond", `_ficha` = "n_ficha"), canon)
  expect_identical(ok, list(condicion = "p_cond", `_ficha` = "n_ficha"))
  expect_identical(.mtdim_code(monitoreo_territorial_dimensiones_aplicar(list(), list(lugar = "x"), canon)),
                   "E_MONITOREO_TERRITORIAL_DIMENSION_DESCONOCIDA")
  e <- tryCatch(monitoreo_territorial_dimensiones_aplicar(list(), list(sexo = "x"), canon), api_error = function(e) e)
  expect_equal(e$status, 422)
  expect_match(conditionMessage(e), "variable de sexo")
  # Un envío heredado no declara dimensiones: nada que atar.
  heredado <- hojas_ruta_cuotas_canonicas(list(kind = "cuotas", zonas = list(list(id_zona = "1", ubigeo = "1", n = 1L, cuotas = list()))))
  expect_identical(.mtdim_code(monitoreo_territorial_dimensiones_aplicar(list(), list(condicion = "x"), heredado)),
                   "E_MONITOREO_TERRITORIAL_DIMENSION_DESCONOCIDA")
  # Vaciar una columna quita el mapeo.
  expect_identical(monitoreo_territorial_dimensiones_aplicar(ok, list(condicion = ""), canon), list(`_ficha` = "n_ficha"))
})

test_that("POST guarda sólo la fase pedida, marca el proyecto y el GET dice el estado de cada columna", {
  sid <- .mtdim_sesion(); on.exit(session_delete(sid), add = TRUE)
  out <- monitoreo_territorial_dimensiones_guardar(sid, list(fase = "field", mapeo = list(condicion = "p_cond", `_ficha` = "no_existe")))
  expect_identical(out$fase, "field")
  expect_true(out$declarado)
  s <- session_get(sid)
  expect_identical(s$monitoreo_territorial_dimensiones$field, list(condicion = "p_cond", `_ficha` = "no_existe"))
  expect_identical(s$monitoreo_territorial_dimensiones$pilot, list())
  expect_true(isTRUE(s$project_dirty))
  # El tablero guardado no mira este mapeo en su llave: se invalida.
  expect_null(s$monitoreo_snapshot$territorial_report_cache)
  dims <- stats::setNames(out$dimensiones, vapply(out$dimensiones, function(d) d$clave, ""))
  expect_identical(dims$condicion$estado, "mapeada")
  expect_identical(dims$condicion$fuente, "mapeo")
  expect_identical(dims$sexo$fuente, "sex_var")
  esp <- stats::setNames(out$especiales, vapply(out$especiales, function(d) d$clave, ""))
  expect_identical(esp[["_ficha"]]$estado, "columna_ausente")
  expect_true(esp[["_ficha"]]$aplica)
  expect_false(esp[["_centro_poblado"]]$aplica)
  # El contexto canónico del tablero lee este mapeo.
  ctx <- .monitoreo_territorial_contexto_canonico(s, "field", list(kind = "cuotas", envio = .mcamp_territorial_envio(s, "field")))
  expect_identical(ctx$mapeo$condicion, "p_cond")
  expect_true(ctx$canonico$declarado)
  expect_identical(.mtdim_code(monitoreo_territorial_dimensiones_guardar(sid, list(fase = "field", mapeo = list(otra = "x")))),
                   "E_MONITOREO_TERRITORIAL_DIMENSION_DESCONOCIDA")
})

test_that("el mapeo de dimensiones viaja en el .pulso y vuelve igual", {
  sid <- .mtdim_sesion(); on.exit(session_delete(sid), add = TRUE)
  monitoreo_territorial_dimensiones_guardar(sid, list(fase = "field", mapeo = list(condicion = "p_cond")))
  ruta <- withr::local_tempfile(fileext = ".pulso")
  build_pulso(sid, ruta, project_name = "dimensiones", allow_empty_overwrite = TRUE)
  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id))
  s2 <- session_get(ld$session_id)
  expect_identical(monitoreo_territorial_dimensiones_fase(s2, "field"), list(condicion = "p_cond"))
  expect_identical(s2$monitoreo_territorial_dimensiones$schema, "monitoreo_territorial_dimensiones_v1")
})

test_that("la clave está censada como persistible y el endpoint queda fuera del modo público", {
  schema <- session_schema()
  fila <- schema[schema$clave == "monitoreo_territorial_dimensiones", , drop = FALSE]
  expect_identical(nrow(fila), 1L)
  expect_identical(fila$categoria, "persistible")
  expect_false(any(grepl("/api/monitoreo/territorial/dimensiones", PUBLIC_MODE_WHITELIST, fixed = TRUE)))
})

test_that("el endpoint responde por HTTP con el mismo contrato (GET y POST)", {
  sid <- .mtdim_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_monitoreo_territorial_dimensiones(plumber::pr())
  p <- .hre_call(pr, sid, "POST", "/api/monitoreo/territorial/dimensiones",
                 body = .hre_json(list(fase = "field", mapeo = list(condicion = "p_cond"))))
  expect_identical(p$status, 200L)
  expect_identical(unlist(p$body$mapeo$condicion), "p_cond")
  g <- .hre_call(pr, sid, "GET", "/api/monitoreo/territorial/dimensiones", query = "fase=field")
  expect_identical(g$status, 200L)
  expect_identical(unlist(g$body$schema), "monitoreo_territorial_dimensiones_v1")
  expect_identical(vapply(g$body$dimensiones, function(d) unlist(d$clave), ""), c("sexo", "condicion"))
  # Una clave desconocida responde 422 con su código.
  mal <- .hre_call(pr, sid, "POST", "/api/monitoreo/territorial/dimensiones",
                   body = .hre_json(list(fase = "field", mapeo = list(lugar = "x"))))
  expect_identical(mal$status, 422L)
  expect_identical(unlist(mal$body$error$code %||% mal$body$code), "E_MONITOREO_TERRITORIAL_DIMENSION_DESCONOCIDA")
})
