# La llave del caso se declara en Material de campo y la heredan Monitoreo y Formularios (decisión de Gonzalo
# 2026-12-09, estudio_llave_del_caso.R). Datos sintéticos.

.ellc_sesion <- function(llave = "Código de usuario") {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  if (!is.null(llave)) {
    collection_telefonica_config_put(sid, llave = llave, estratos = list(), telefonos = 1L, reemplazo = FALSE,
                                     responsables = list("Operador 1"), expected_revision = 0L)
  }
  sid
}

test_that("el nombre de pregunta sugerido sale sin tildes, en minúsculas y con guion bajo", {
  expect_identical(.estudio_llave_campo("Código de usuario"), "codigo_de_usuario")
  expect_identical(.estudio_llave_campo("  DNI / CE "), "dni_ce")
  expect_identical(.estudio_llave_campo("2do código"), "c_2do_codigo")
  expect_identical(.estudio_llave_campo(""), "")
})

test_that("la llave es la que guardó la campaña telefónica; sin configuración no se supone ninguna", {
  sid <- .ellc_sesion(); on.exit(session_delete(sid), add = TRUE)
  llave <- estudio_llave_del_caso(session_get(sid))
  expect_identical(llave$nombre, "Código de usuario")
  expect_identical(llave$campo, "codigo_de_usuario")

  sin <- .ellc_sesion(llave = NULL); on.exit(session_delete(sin), add = TRUE)
  expect_null(estudio_llave_del_caso(session_get(sin)))
  expect_null(estudio_llave_del_caso(session_get(session_create())))
})

test_that("Monitoreo pone la llave de Material al frente de sus campos de cruce y conserva los suyos", {
  sid <- .ellc_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  cfg <- list(monitoreo_profile = list(family = "telefonico", key_rules = list(
    universe_fields = list("CodPulso"), response_fields = list("CodPulso", "Código de usuario"))))
  out <- monitoreo_config_con_llave_del_caso(cfg, s)
  expect_identical(unlist(out$monitoreo_profile$key_rules$universe_fields), c("Código de usuario", "codigo_de_usuario", "CodPulso"))
  expect_identical(unlist(out$monitoreo_profile$key_rules$response_fields), c("Código de usuario", "codigo_de_usuario", "CodPulso"))
  # Dos veces da lo mismo: cada sincronización la vuelve a aplicar.
  expect_identical(monitoreo_config_con_llave_del_caso(out, s), out)

  # Con la llave heredada, una respuesta con la pregunta codigo_de_usuario se empareja con su caso.
  perfil <- monitoreo_normalize_config(out, data.frame())$monitoreo_profile
  claves_resp <- monitoreo_acreditacion_case_keys(list(codigo_de_usuario = "C-001"), perfil, "respuesta")
  claves_univ <- monitoreo_acreditacion_case_keys(list(`Código de usuario` = "C-001"), perfil, "universo")
  expect_true(length(intersect(claves_resp, claves_univ)) > 0L)
  # Sin la llave heredada, la misma respuesta no tenía con qué emparejarse.
  perfil_sin <- monitoreo_normalize_config(cfg, data.frame())$monitoreo_profile
  expect_length(monitoreo_acreditacion_case_keys(list(codigo_de_usuario = "C-001"), perfil_sin, "respuesta"), 0L)
})

test_that("sin llave declarada, la configuración de Monitoreo no cambia", {
  sid <- .ellc_sesion(llave = NULL); on.exit(session_delete(sid), add = TRUE)
  cfg <- list(monitoreo_profile = list(family = "telefonico", key_rules = list(universe_fields = list("CodPulso"))))
  expect_identical(monitoreo_config_con_llave_del_caso(cfg, session_get(sid)), cfg)
})
