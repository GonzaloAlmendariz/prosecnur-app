# Registro de reemplazos puntuales (ADR 0170): la manzana entregada queda en la muestra de Material y Monitoreo sin
# cambiar la huella del envío, no se repite y se puede quitar.

T1 <- "150101001001"; R1 <- "150101001009"; N1 <- "150101001020"

.mtrp_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}
.mtrp_bloque <- function(id = N1, titular = T1) list(id_manzana = id, distrito = "Lima", ubigeo = "150101", zona = "00200", manzana = "020",
  titular_id_manzana = titular, titular_hoja_num = 1L, replacement_order = 2L, rango_inicio = 1L, rango_fin = 5L, viviendas = 70L,
  entrevistas = 5L, tipo_manzana = "reemplazo")

test_that("registrar suma la manzana al envío sin cambiar su huella ni volverlo desactualizado", {
  sid <- .mtrp_sesion(); on.exit(session_delete(sid), add = TRUE)
  antes <- .mcamp_territorial_envio(session_get(sid), "field")
  firma <- .monitoreo_territorial_route_sig(sid, list(monitoreo_profile = list(family = "territorial"), territorial = list(active_route_phase = "field")))
  expect_identical(material_territorial_reemplazos_registrar(sid, "field", list(.mtrp_bloque()), " Manzana sin acceso "), 1L)
  s <- session_get(sid)
  envio <- .mcamp_territorial_envio(s, "field")
  expect_identical(envio$sample_fingerprint, antes$sample_fingerprint)
  expect_false(.mcamp_territorial_stale(s, "field", envio))
  expect_identical(envio$n_reemplazos, 2L)
  # Monitoreo la recibe como reemplazo y su caché se renueva.
  fuente <- .monitoreo_territorial_fuente_muestra(s$hojas_ruta_runs$field, envio)
  expect_true(N1 %in% .mtrp_ids(fuente$sample$replacement_blocks))
  expect_false(identical(.monitoreo_territorial_route_sig(sid, list(monitoreo_profile = list(family = "territorial"), territorial = list(active_route_phase = "field"))), firma))
  # Hereda al encuestador de su titular y sale en la lista con su motivo.
  u <- Find(function(x) identical(x$unit_id, N1), .mta_unidades(envio))
  expect_identical(c(u$label, u$titular_id), c("R 1.2", T1))
  r <- collection_territorial_reemplazos_get(sid)$reemplazos[[1]]
  expect_identical(c(r$motivo, r$titular_label), c("Manzana sin acceso", "UMP 1"))
  expect_true(r$vigente)
})

test_that("no se registra dos veces y una titular que salió de la muestra no arrastra su reemplazo", {
  sid <- .mtrp_sesion(); on.exit(session_delete(sid), add = TRUE)
  material_territorial_reemplazos_registrar(sid, "field", list(.mtrp_bloque()))
  expect_identical(material_territorial_reemplazos_registrar(sid, "field", list(.mtrp_bloque())), 0L)
  otra <- .hre_sample(prefijo = "1501030010")
  expect_identical(material_territorial_con_puntuales(session_get(sid), "field", otra), otra)
  expect_length(material_territorial_con_puntuales(session_get(sid), "field", .hre_sample())$replacement_blocks, 2L)
  expect_length(material_territorial_con_puntuales(session_get(sid), "pilot", .hre_sample())$replacement_blocks, 1L)
})

test_that("quitar la devuelve a como estaba; una manzana que no está es 404", {
  sid <- .mtrp_sesion(); on.exit(session_delete(sid), add = TRUE)
  material_territorial_reemplazos_registrar(sid, "field", list(.mtrp_bloque()))
  expect_length(collection_territorial_reemplazos_quitar(sid, NULL, N1)$reemplazos, 0L)
  expect_identical(.mcamp_territorial_envio(session_get(sid), "field")$n_reemplazos, 1L)
  expect_identical(.hre_code(collection_territorial_reemplazos_quitar(sid, NULL, N1)), "E_COLLECTION_TERRITORIAL_REEMPLAZO")
  expect_identical(.hre_status(collection_territorial_reemplazos_quitar(sid, NULL, N1)), 404L)
  # Deshacer la devuelve con su fecha; volver a entregarla no deja dos.
  expect_length(collection_territorial_reemplazos_quitar(sid, NULL, N1, restaurar = TRUE)$reemplazos, 1L)
  expect_identical(.mcamp_territorial_envio(session_get(sid), "field")$n_reemplazos, 2L)
  collection_territorial_reemplazos_quitar(sid, NULL, N1)
  material_territorial_reemplazos_registrar(sid, "field", list(.mtrp_bloque()), "Portón cerrado")
  expect_length(.mtrp_todos(session_get(sid)), 1L)
  expect_identical(collection_territorial_reemplazos_get(sid)$reemplazos[[1]]$motivo, "Portón cerrado")
})

test_that("los reemplazos nuevos se numeran después de los que la titular ya tiene", {
  nuevos <- data.frame(titular_id_manzana = c(T1, "X"), replacement_order = 1L, replacement_total = 1L, rango_inicio = 1L, rango_fin = 5L)
  previos <- data.frame(titular_id_manzana = c(T1, T1))
  n <- material_territorial_continuar_orden(nuevos, previos)
  expect_identical(n$replacement_order, c(3L, 1L))
  expect_identical(material_territorial_continuar_orden(nuevos, data.frame()), nuevos)
})
