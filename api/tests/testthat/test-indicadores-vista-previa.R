# Vista previa de un borrador y cifra anterior al editar (ADR 0153), etapa F2.2.
#
# Lo que fija este archivo:
#   1. POST /resumen con un borrador como objeto calcula la cifra con la misma
#      función que el id y NO escribe: ni la clave `indicadores` (revisión), ni
#      las calculadas, ni `project_dirty`, ni una columna nueva en la data de
#      Analítica que queda en la sesión.
#   2. El borrador se valida como el PUT (422 con su causa) y puede citar
#      indicadores guardados.
#   3. `cifra_anterior` se descarta al cambiar la definición y se conserva al
#      cambiar nombre o presentación (Gonzalo, 2026-12-01: "Quitarla al editar").

source("setup-load-all.R")

.vp_call <- function(verbo, ruta, sid, body = NULL, ...) .bv_call(mount_indicadores, verbo, ruta, sid, body = body, ...)
.vp_code <- function(r) r$error$code %||% r$code

.vp_atencion <- function() {
  list(id = "atencion", nombre = "Atención recibida", tipo = "puntaje",
       caso = list(regla = "puntaje", opciones = list("1", "2"),
                   preguntas = list(list(variable = "q1", sin_respuesta = list("99")),
                                    list(variable = "q2", sin_respuesta = list("99")))))
}
.vp_edad <- function() list(id = "edad", nombre = "Edad", tipo = "promedio", columna = "q3")

# Estudio con dos indicadores guardados y el proyecto limpio: una escritura lo marcaría.
.vp_estudio <- function() {
  sid <- .bv_estudio()
  estudio_active_base_set(sid, "2026")
  r <- .vp_call("PUT", "/api/indicadores", sid,
                body = list(base = "2026", expected_revision = 0L,
                            documento = list(indicadores = list(.vp_atencion(), .vp_edad()))))
  stopifnot(identical(r$revision, 1L))
  s <- session_get(sid)
  s$project_dirty <- FALSE
  s$project_dirty_reasons <- NULL
  .session_env[[sid]] <- s
  sid
}

.vp_foto <- function(sid) {
  s <- session_get(sid)
  list(indicadores = s$indicadores, calculadas = s$estudio$bases[["2026"]]$variables_calculadas,
       dirty = isTRUE(s$project_dirty), razones = s$project_dirty_reasons,
       columnas_cache = names(s$analitica_rp_data_sources[["2026"]] %||% list()))
}

# q3 = 18 + (fila %% 10) en 40 filas: q3 >= 23 en 20 de 40.
.vp_mayores <- function(id = "mayores") {
  list(id = id, nombre = "Mayores de 22", tipo = "porcentaje",
       caso = list(regla = "condiciones", modo = "alguna", condiciones = list(list(variable = "q3", min = 23))))
}

test_that("un borrador nuevo da su cifra y no escribe nada", {
  skip_if_not_installed("haven")
  sid <- .vp_estudio(); on.exit(session_delete(sid), add = TRUE)
  # La lectura por id llena la caché de Analítica: la foto se toma después.
  .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "edad"))
  antes <- .vp_foto(sid)
  expect_false(antes$dirty)
  r <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = .vp_mayores()))
  expect_true(isTRUE(r$ok))
  expect_true(isTRUE(r$vista_previa))
  expect_identical(r$total$estado, "ok")
  expect_identical(r$total$n, 40L)
  expect_equal(r$total$valor, 50)
  despues <- .vp_foto(sid)
  expect_identical(despues, antes)
  expect_identical(.indicadores_leer(session_get(sid))$revision, 1L)
  expect_false("ind_mayores" %in% names(.load_rp_sources(sid)$data_sources[["2026"]]))
  # Un id que el documento no tiene sigue sin existir.
  expect_identical(.vp_code(.vp_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = "mayores"))), "E_INDICADORES_NO_ENCONTRADO")
})

test_that("el borrador de un indicador guardado sin cambios da la misma cifra que su id; editado, no toca lo guardado", {
  skip_if_not_installed("haven")
  sid <- .vp_estudio(); on.exit(session_delete(sid), add = TRUE)
  por_id <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "edad"))
  por_borrador <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = .vp_edad()))
  expect_equal(por_borrador$total, por_id$total)
  # El puntaje guardado, con su caso, también.
  guardado <- .vp_call("GET", "/api/indicadores", sid, base = "2026")$documento$indicadores[[1]]
  expect_equal(.vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = guardado))$total,
               .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "atencion"))$total)
  # Editado: la vista previa sale con la mediana y lo guardado sigue en promedio.
  editado <- .vp_edad(); editado$resumen <- "mediana"
  antes <- .vp_foto(sid)
  r <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = editado))
  expect_identical(r$resumen, "mediana")
  expect_identical(.vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "edad"))$resumen,
                   "promedio")
  expect_identical(.vp_foto(sid)$indicadores, antes$indicadores)
  expect_false(.vp_foto(sid)$dirty)
})

test_that("un borrador cita indicadores guardados y se valida como el PUT", {
  skip_if_not_installed("haven")
  sid <- .vp_estudio(); on.exit(session_delete(sid), add = TRUE)
  idx <- list(id = "indice", nombre = "Índice", tipo = "compuesto", componentes = list(list(indicador = "atencion")),
              caso = list(regla = "indice", componentes = list("ind_atencion")))
  r <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = idx))
  expect_true(isTRUE(r$ok))
  # Mismos casos con valor que el componente.
  expect_identical(r$total$n, .vp_call("POST", "/api/indicadores/resumen", sid,
                                       body = list(base = "2026", indicador = "atencion"))$total$n)
  # Cita a un indicador que no existe.
  roto <- idx; roto$componentes <- list(list(indicador = "nada"))
  e <- .vp_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = roto))
  expect_identical(.vp_code(e), "E_INDICADORES_INVALIDO")
  expect_match(e$error$message %||% e$message, "cita 'nada'")
  # Campo mal formado.
  malo <- .vp_edad(); malo$decimales <- 9
  expect_identical(.vp_code(.vp_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = malo))), "E_INDICADORES_INVALIDO")
  # Valor por caso que parte de una columna que la base no trae.
  sin_col <- .vp_mayores(); sin_col$caso$condiciones[[1]]$variable <- "no_existe"
  expect_identical(.vp_code(.vp_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = sin_col))), "E_INDICADOR_CASO_INVALIDO")
  # Sin id.
  expect_identical(.vp_code(.vp_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = list(tipo = "promedio")))),
                   "E_INDICADORES_INVALIDO")
  expect_identical(.vp_code(.vp_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = "edad", distribucion = "si"))),
                   "E_BAD_REQUEST")
  expect_false(.vp_foto(sid)$dirty)
  expect_identical(.indicadores_leer(session_get(sid))$revision, 1L)
})

# --- cifra_anterior --------------------------------------------------------------

.vp_con_anterior <- function(ind) c(ind, list(cifra_anterior = list(valor = 50, n = 24L, ponderado = FALSE)))

.vp_put <- function(sid, inds, rev, dims = list()) {
  indicadores_guardar_base(sid, "2026", list(indicadores = inds, dimensiones = dims), rev)
}

.vp_anterior_de <- function(r, id) Find(function(i) identical(i$id, id), r$documento$indicadores)$cifra_anterior

test_that("cifra_anterior se conserva al cambiar nombre y presentación y se quita al cambiar la definición", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  r <- .vp_put(sid, list(.vp_con_anterior(.vp_atencion()), .vp_con_anterior(.vp_edad())), 0L)
  expect_false(is.null(.vp_anterior_de(r, "atencion")))

  # Lo que vuelve del GET, con solo presentación cambiada: se conserva en los dos.
  doc <- indicadores_consultar(sid, "2026")$documento
  doc$indicadores <- lapply(doc$indicadores, function(i) {
    i$nombre <- paste(i$nombre, "(nuevo nombre)"); i$nombre_corto <- "Corto"; i$unidad <- "puntos"
    i$decimales <- 1L; i$dimension <- "d1"
    i$lectura <- list(tipo = "semaforo", modo = "bandas", cortes = list(40, 70), sentido = "menor_mejor")
    i
  })
  r <- .vp_put(sid, doc$indicadores, 1L, dims = list(list(id = "d1", nombre = "Servicio")))
  expect_identical(.vp_anterior_de(r, "atencion")$valor, 50)
  expect_identical(.vp_anterior_de(r, "edad")$valor, 50)

  # El valor por caso cambia (se invierte una pregunta): se quita en ese y no en el otro.
  doc <- indicadores_consultar(sid, "2026")$documento
  doc$indicadores[[1]]$caso$preguntas[[2]]$invertir <- TRUE
  r <- .vp_put(sid, doc$indicadores, 2L, dims = list(list(id = "d1", nombre = "Servicio")))
  expect_null(.vp_anterior_de(r, "atencion"))
  expect_identical(.vp_anterior_de(r, "edad")$valor, 50)

  # El resumen cambia: se quita.
  doc <- indicadores_consultar(sid, "2026")$documento
  doc$indicadores[[2]]$resumen <- "mediana"
  r <- .vp_put(sid, doc$indicadores, 3L, dims = list(list(id = "d1", nombre = "Servicio")))
  expect_null(.vp_anterior_de(r, "edad"))
})

test_that("sin valor por caso propio, cambiar la columna es cambiar la definición", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  .vp_put(sid, list(.vp_con_anterior(.vp_edad())), 0L)
  otra <- .vp_con_anterior(.vp_edad()); otra$columna <- "q1"
  expect_null(.vp_anterior_de(.vp_put(sid, list(otra), 1L), "edad"))
  # La cobertura es definición; con valor por caso propio, la columna es solo un nombre.
  r <- .vp_put(sid, list(.vp_con_anterior(.vp_atencion())), 2L)
  doc <- indicadores_consultar(sid, "2026")$documento
  doc$indicadores[[1]]$cobertura <- 1
  doc$indicadores[[1]]$caso$cobertura <- NULL
  expect_null(.vp_anterior_de(.vp_put(sid, doc$indicadores, 3L), "atencion"))
})
