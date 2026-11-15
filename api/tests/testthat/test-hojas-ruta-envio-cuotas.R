# El envío por cuotas a Material (ADR 0125 §2, hojas_ruta_envio_cuotas.R): zonas con su N y su cuota por celda,
# con huella propia, sin sorteo de manzanas. Usa el marco INEI empaquetado: sin red.

.hrc_session <- function(territorios = list("150103", "150132"), n = 200L) {
  sid <- .hre_session(field = NULL)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(list(territorios = territorios, n_objetivo = n))
  .session_env[[sid]] <- s
  sid
}

test_that("las zonas salen de las celdas: una por distrito, con su N y sus cuotas ordenadas", {
  cells <- data.frame(
    territorio = c("Ate", "Ate", "Ate", "Comas"), ubigeo = c("150103", "150103", "150103", "150110"),
    rango_id = c("r2", "r1", "r1", "r1"), rango_edad = c("30-44", "18-29", "18-29", "18-29"),
    sexo = c("Mujer", "Mujer", "Hombre", "Mujer"), cuota = c(4L, 6L, 5L, 3L), stringsAsFactors = FALSE
  )
  z <- .hojas_ruta_zonas_de_cuotas(cells, list(list(ubigeo = "150103", distrito = "ATE")))
  expect_length(z, 2L)
  expect_identical(z[[1]]$id_zona, "150103")
  expect_identical(z[[1]]$nombre, "ATE")
  expect_identical(z[[1]]$n, 15L)
  expect_identical(vapply(z[[1]]$cuotas, `[[`, "", "sexo"), c("Hombre", "Mujer", "Mujer"))
  # El orden de los rangos es el de la matriz (r2 aparece primero en estas celdas).
  expect_identical(vapply(z[[1]]$cuotas, `[[`, "", "rango_id"), c("r1", "r2", "r1"))
  # Sin nombre en el catálogo, el de la celda.
  expect_identical(z[[2]]$nombre, "Comas")
  expect_length(.hojas_ruta_zonas_de_cuotas(cells[0, ], list()), 0L)
})

test_that("enviar por cuotas guarda la foto con huella; cambiar el N la deja desactualizada", {
  sid <- .hrc_session()
  on.exit(session_delete(sid), add = TRUE)
  r <- hojas_ruta_enviar_cuotas(sid)
  expect_true(r$ok)
  expect_identical(r$envio_meta$kind, "cuotas")
  expect_identical(r$envio_meta$n_zonas, 2L)
  expect_gt(r$envio_meta$n_entrevistas, 0L)
  expect_false(r$envio_meta$desactualizado)
  envio <- session_get(sid)$hojas_ruta_runs$field[["envio"]]
  expect_identical(envio$kind, "cuotas")
  expect_match(envio$sample_fingerprint, "^sha256:[0-9a-f]{64}$")
  expect_true(all(vapply(envio$zonas, function(z) length(z$cuotas) > 0L, logical(1))))
  # La foto no viaja por HTTP; los metadatos sí.
  expect_null(.hojas_ruta_runs_publicos(session_get(sid)$hojas_ruta_runs)$field[["envio"]])  # [[ ]]: $envio pesca envio_meta
  # Otra N: otras cuotas, otra huella. Con la lógica «Calculado» el N sale del cálculo y `n_objetivo` no cuenta
  # (hojas_ruta_n_calculado.R); otro N es otro N total escrito.
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config$sample_size_mode <- "external_total"
  s$hojas_ruta_runs$field$config$n_objetivo <- 400L
  .session_env[[sid]] <- s
  expect_true(hojas_ruta_envio_meta(session_get(sid)$hojas_ruta_runs$field)$desactualizado)
})

test_that("sin distritos no hay envío por cuotas; el envío por UMP dice su tipo", {
  sid <- .hrc_session(territorios = list())
  on.exit(session_delete(sid), add = TRUE)
  expect_identical(.hre_code(hojas_ruta_enviar_cuotas(sid)), "E_HOJAS_RUTA_ENVIO_SIN_CUOTAS")
  ump <- .hre_session()
  on.exit(session_delete(ump), add = TRUE)
  expect_identical(hojas_ruta_enviar(ump)$envio_meta$kind, "ump")
})

test_that("HTTP: POST /envio con kind = cuotas, y un kind desconocido es 422", {
  sid <- .hrc_session()
  on.exit(session_delete(sid), add = TRUE)
  pr <- mount_hojas_ruta_envio(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  r <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/envio", .hre_json(list(kind = "cuotas")))
  expect_identical(r$status, 200L)
  expect_identical(r$body$envio_meta$kind, "cuotas")
  mal <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/envio", .hre_json(list(kind = "otro")))
  expect_identical(mal$status, 422L)
})

test_that("normalizar el run conserva el envío por cuotas con sus zonas (no lo descarta por no traer bloques)", {
  sid <- .hrc_session()
  on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar_cuotas(sid)
  crudo <- session_get(sid)$hojas_ruta_runs$field
  run <- .hojas_ruta_run_normalize(crudo, "field")
  expect_identical(sort(names(run[["envio"]])), sort(.HOJAS_RUTA_ENVIO_CUOTAS_KEYS))
  expect_identical(run[["envio"]]$sample_fingerprint, crudo[["envio"]]$sample_fingerprint)
  expect_length(run[["envio"]]$zonas, 2L)
})


test_that("Material lee el envío por cuotas: unidades son zonas con su cuota y la huella sigue a la config", {
  sid <- .hrc_session()
  on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar_cuotas(sid)
  r <- collection_campaign_create(sid, "territorial", "Cuotas Lima", fase = "field", expected_registry_revision = 0L)
  expect_identical(r$campaign$estado$kind, "cuotas")
  expect_identical(r$campaign$estado$zonas, 2L)
  expect_gt(r$campaign$estado$entrevistas, 0L)
  expect_false(r$campaign$estado$stale)

  u <- collection_territorial_unidades(sid, "territorial.principal")
  expect_identical(u$kind, "cuotas")
  expect_identical(u$unit_type, "territorial_zona")
  expect_length(u$units, 2L)
  expect_identical(vapply(u$units, `[[`, "", "unit_id"), c("150103", "150132"))
  expect_true(all(vapply(u$units, `[[`, "", "role") == "zona"))
  # La cuota de cada zona suma su N y el total, las entrevistas del envío.
  for (z in u$units) expect_identical(sum(vapply(z$cuotas, `[[`, 0L, "n")), z$n)
  expect_identical(sum(vapply(u$units, `[[`, 0L, "n")), u$n_entrevistas)
  expect_identical(u$n_titulares, 0L)
  expect_false(u$stale)

  # Cambiar el N en Hojas deja la lista desactualizada, sin reescribir la foto (un N total escrito: con «Calculado»
  # `n_objetivo` no cuenta).
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config$sample_size_mode <- "external_total"
  s$hojas_ruta_runs$field$config$n_objetivo <- 300L
  .session_env[[sid]] <- s
  expect_true(collection_territorial_unidades(sid, "territorial.principal")$stale)
  expect_identical(collection_territorial_unidades(sid, "territorial.principal")$n_entrevistas, u$n_entrevistas)
})

test_that("la lectura UMP declara su kind", {
  sid <- .hre_session()
  on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP", fase = "field", expected_registry_revision = 0L)
  u <- collection_territorial_unidades(sid, "territorial.principal")
  expect_identical(u$kind, "ump")
  expect_identical(u$unit_type, "territorial_ump")
})

test_that("golden ADR 0147 §7: la huella de un envío sexo × edad sin dimensiones declaradas no cambia ni un byte", {
  # Fijado ANTES de implementar las dimensiones declaradas (2026-11-15). No se edita: si este test se pone rojo,
  # un estudio vigente vería su envío desactualizado sin haber cambiado nada.
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(list(
    territorios = list("150103", "150132"), sample_size_mode = "external_district",
    n_por_distrito = list(`150103` = 100L, `150132` = 120L)
  ))
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid)
  envio <- session_get(sid)$hojas_ruta_runs$field[["envio"]]
  expect_identical(envio$sample_fingerprint, "sha256:b46b9debf0a9de04287fe6b190376adac867e0385ed73117b4d45d1ebbf42fd6")
  expect_identical(collection_fingerprint(envio$config), "sha256:75c1f9a67491c5ea8215a76244774122a6c0b0c6d1ac237c46fd4d29338b5573")
  expect_identical(collection_fingerprint(hojas_ruta_integrada_normalize_config(list())),
                   "sha256:d8efd2ff24f5842af166d0f7994c7f9c8ff9f8f1e1b80bf5382ebbc43b3fec38")
  expect_identical(names(envio$zonas[[1]]$cuotas[[1]]), c("sexo", "rango_id", "rango_edad", "n"))
  expect_null(envio$dimensiones)
  expect_null(envio$zonas[[1]]$dimensiones)
  expect_false(hojas_ruta_envio_meta(session_get(sid)$hojas_ruta_runs$field)$desactualizado)
})

# ADR 0147 §7: con dimensiones declaradas el envío suma catálogo, sedes y fichas, y la huella los incluye.
.hrc_declarado <- function(urbano = 0.76) list(
  territorios = list("080101", "080104"), sample_size_mode = "external_district",
  n_por_distrito = list(`080101` = 100L, `080104` = 100L),
  dimensiones_cuota = list(
    dimensiones = list(
      list(clave = "sexo", tipo = "sexo", reparto = "igual"),
      list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "proporciones",
           niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
           proporciones_por = list(`0801` = list(urbano = urbano, periurbano = 1 - urbano)))),
    sedes = list(list(id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = list("080101", "080104"))),
    fichas = list(meta_por_celda = 2L, dimensiones = list("sexo"))
  )
)

test_that("el envío declarado lleva dimensiones, sedes y fichas; la normalización de la corrida no las pierde", {
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(.hrc_declarado())
  .session_env[[sid]] <- s
  r <- hojas_ruta_enviar_cuotas(sid)
  expect_false(r$envio_meta$desactualizado)
  crudo <- session_get(sid)$hojas_ruta_runs$field[["envio"]]
  expect_identical(sort(names(crudo)), sort(c(.HOJAS_RUTA_ENVIO_CUOTAS_KEYS, .HOJAS_RUTA_ENVIO_CUOTAS_DECLARADAS_KEYS)))
  expect_identical(crudo$sedes[[1]]$n, 200L)
  expect_identical(vapply(crudo$sedes[[1]]$cuotas, function(q) q$n, 0L), c(76L, 24L, 76L, 24L))
  expect_null(crudo$dimensiones$sedes)
  expect_length(crudo$fichas, 50L)
  run <- .hojas_ruta_run_normalize(session_get(sid)$hojas_ruta_runs$field, "field")
  for (k in .HOJAS_RUTA_ENVIO_CUOTAS_DECLARADAS_KEYS) expect_identical(run[["envio"]][[k]], crudo[[k]])
  # Ida y vuelta por JSON (como llega del .pulso o del cliente) y normalización: la misma huella y el mismo envío.
  json <- jsonlite::fromJSON(jsonlite::toJSON(crudo, auto_unbox = TRUE, null = "null", na = "null", digits = NA), simplifyVector = FALSE)
  json$sample_fingerprint <- NULL # sin huella guardada se recalcula con la misma función
  expect_identical(.hojas_ruta_envio_normalize(json)$sample_fingerprint, crudo$sample_fingerprint)
  # Material compara con la misma función (las zonas vigentes llevan el resto de la huella como atributo).
  expect_identical(.hojas_ruta_cuotas_fingerprint(.hojas_ruta_zonas_vigentes(run$config)), crudo$sample_fingerprint)
})

test_that("cambiar una proporción deja el envío declarado desactualizado, aunque los enteros no cambien", {
  sid <- .hre_session(field = NULL)
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(.hrc_declarado())
  .session_env[[sid]] <- s
  hojas_ruta_enviar_cuotas(sid)
  s <- session_get(sid)
  s$hojas_ruta_runs$field$config <- hojas_ruta_integrada_normalize_config(.hrc_declarado(urbano = 0.761))
  .session_env[[sid]] <- s
  expect_true(hojas_ruta_envio_meta(session_get(sid)$hojas_ruta_runs$field)$desactualizado)
  # Una declaración inválida no tiene zonas vigentes: desactualizado, y enviar dice la causa.
  s$hojas_ruta_runs$field$config$dimensiones_cuota$dimensiones[[2]]$proporciones_por$`0801`$urbano <- 0.5
  .session_env[[sid]] <- s
  expect_true(hojas_ruta_envio_meta(session_get(sid)$hojas_ruta_runs$field)$desactualizado)
  expect_identical(.hre_code(hojas_ruta_enviar_cuotas(sid)), "E_HOJAS_RUTA_DIMENSION_PROPORCIONES")
})
