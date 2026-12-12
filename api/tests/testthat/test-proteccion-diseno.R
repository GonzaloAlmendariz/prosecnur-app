# Protección del diseño con clave (ADR 0162): estado, clave, viaje en el .pulso
# y la guardia del motor sobre las escrituras de Cálculo de muestra, Hojas de
# ruta y el tipo de la Ficha.

test_that("la clave se guarda como hash con sal y desbloquea solo con la clave correcta", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  expect_false(proteccion_diseno_estado(sid)$activa)
  expect_error(proteccion_diseno_activar(sid, "abc"), class = "api_error")

  e <- proteccion_diseno_activar(sid, "pulso2026")
  expect_true(e$activa)
  # Quien la pone sigue trabajando.
  expect_false(e$bloqueada)
  guardado <- session_get(sid)$proteccion_diseno
  expect_false(grepl("pulso2026", paste(unlist(guardado), collapse = " "), fixed = TRUE))
  expect_identical(nchar(guardado$hash), 64L)
  expect_true(isTRUE(session_get(sid)$project_dirty) || is.null(session_get(sid)$project_path))

  expect_true(proteccion_diseno_bloquear(sid)$bloqueada)
  err <- tryCatch(proteccion_diseno_desbloquear(sid, "otra"), api_error = function(e) e)
  expect_identical(err$code, "E_DISENO_CLAVE_INCORRECTA")
  expect_true(proteccion_diseno_bloqueada(sid))
  expect_false(proteccion_diseno_desbloquear(sid, "pulso2026")$bloqueada)

  # Una segunda activación no pisa la clave.
  err <- tryCatch(proteccion_diseno_activar(sid, "nueva-clave"), api_error = function(e) e)
  expect_identical(err$code, "E_DISENO_PROTECCION_ESTADO")

  expect_identical(tryCatch(proteccion_diseno_quitar(sid, "mal"), api_error = function(e) e$code), "E_DISENO_CLAVE_INCORRECTA")
  fin <- proteccion_diseno_quitar(sid, "pulso2026")
  expect_false(fin$activa)
  expect_false(fin$bloqueada)
})

test_that("la protección viaja en el .pulso y se abre bloqueada; el desbloqueo no viaja", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  proteccion_diseno_activar(sid, "clave-del-diseno")
  tmp <- tempfile(fileext = ".pulso")
  on.exit(unlink(tmp, force = TRUE), add = TRUE)
  expect_true(build_pulso(sid, tmp, project_name = "Protegido")$ok)

  res <- load_pulso(tmp)
  on.exit(session_delete(res$session_id), add = TRUE)
  e <- proteccion_diseno_estado(res$session_id)
  expect_true(e$activa)
  expect_true(e$bloqueada)
  expect_false(proteccion_diseno_desbloquear(res$session_id, "clave-del-diseno")$bloqueada)

  # Otro proyecto abierto en la misma sesión no hereda el desbloqueo.
  s <- session_get(res$session_id)
  s$proteccion_diseno$hash <- paste(rep("0", 64), collapse = "")
  .session_env[[res$session_id]] <- s
  expect_true(proteccion_diseno_bloqueada(res$session_id))
})

test_that("la lista de rutas de diseño reconoce las escrituras y deja pasar lecturas y vistas previas", {
  expect_true(proteccion_diseno_ruta_bloqueada("POST", "/api/hojas-ruta/config"))
  expect_true(proteccion_diseno_ruta_bloqueada("POST", "/api/hojas-ruta/sample-preview"))
  expect_true(proteccion_diseno_ruta_bloqueada("DELETE", "/api/hojas-ruta/muestra-rural"))
  expect_true(proteccion_diseno_ruta_bloqueada("DELETE", "/api/calc-muestra/componente"))
  expect_true(proteccion_diseno_ruta_bloqueada("DELETE", "/api/calc-muestra/historico/estudios/abc"))
  expect_true(proteccion_diseno_ruta_bloqueada("POST", "/api/calc-muestra/aulas/seleccionar"))
  expect_true(proteccion_diseno_ruta_bloqueada("PUT", "/api/planner/perfiles"))
  expect_false(proteccion_diseno_ruta_bloqueada("PUT", "/api/planner/estudio"))
  expect_false(proteccion_diseno_ruta_bloqueada("PUT", "/api/planner/equipo"))
  expect_false(proteccion_diseno_ruta_bloqueada("POST", "/api/hojas-ruta/workspace"))
  expect_false(proteccion_diseno_ruta_bloqueada("POST", "/api/calc-muestra/explicar"))
  expect_false(proteccion_diseno_ruta_bloqueada("POST", "/api/calc-muestra/aulas/exportar"))
})

test_that("con el candado, el motor rechaza las rutas de diseño y deshace lo que cambie el diseño", {
  srv <- http_contract_server()
  r <- http_post_json(srv, "/api/session", body = list(fresh = TRUE))
  expect_identical(r$status, 200L)
  sid <- r$json$session_id

  base <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                         body = list(phase = "field", ligero = TRUE, config = list(territorios = list("150103"))))
  expect_identical(base$status, 200L)

  act <- http_post_json(srv, "/api/project/proteccion-diseno/activar", sid = sid, body = list(clave = "1234"))
  expect_identical(act$status, 200L)
  expect_true(isTRUE(act$json$activa))
  expect_false(isTRUE(act$json$bloqueada))
  expect_true(length(act$json$rutas_bloqueadas) > 10L)

  # Desbloqueada para quien la puso: puede seguir cambiando.
  ok <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                       body = list(phase = "field", ligero = TRUE, config = list(territorios = list("150103", "150108"))))
  expect_identical(ok$status, 200L)

  expect_true(isTRUE(http_post_json(srv, "/api/project/proteccion-diseno/bloquear", sid = sid)$json$bloqueada))

  ruta <- http_post_json(srv, "/api/hojas-ruta/config", sid = sid, body = list(config = list()))
  expect_identical(ruta$status, 423L)
  expect_identical(ruta$json$error$code, "E_DISENO_PROTEGIDO")
  ficha <- http_put_json(srv, "/api/planner/perfiles", sid = sid, body = list(valor = list(), expected_revision = 0))
  expect_identical(ficha$status, 423L)

  # Cambiar distritos por el guardado automático se deshace.
  cambio <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                           body = list(phase = "field", ligero = TRUE, config = list(territorios = list("150101"))))
  expect_identical(cambio$status, 423L)
  expect_identical(cambio$json$error$code, "E_DISENO_PROTEGIDO")
  estado <- http_get(srv, "/api/hojas-ruta/state", sid = sid)
  expect_setequal(unlist(estado$json$integrated_config$territorios), c("150103", "150108"))

  # Mirar y moverse por la UI no es cambiar el diseño.
  mirar <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                          body = list(phase = "field", ligero = TRUE, config = estado$json$integrated_config,
                                      ui_state = list(seccion = "muestra")))
  expect_identical(mirar$status, 200L)

  # La regla del piloto también es diseño.
  piloto <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                           body = list(phase = "field", ligero = TRUE, config = estado$json$integrated_config,
                                       pilot_exclusion_mode = "exclude_titulars"))
  expect_identical(piloto$status, 423L)
  sigue <- http_get(srv, "/api/hojas-ruta/state", sid = sid)
  expect_identical(sigue$json$runs$field$pilot_exclusion_mode, "ignore")

  mal <- http_post_json(srv, "/api/project/proteccion-diseno/desbloquear", sid = sid, body = list(clave = "9999"))
  expect_identical(mal$status, 403L)
  bien <- http_post_json(srv, "/api/project/proteccion-diseno/desbloquear", sid = sid, body = list(clave = "1234"))
  expect_identical(bien$status, 200L)
  expect_false(isTRUE(bien$json$bloqueada))
  otra <- http_post_json(srv, "/api/hojas-ruta/workspace", sid = sid,
                         body = list(phase = "field", ligero = TRUE, config = list(territorios = list("150101"))))
  expect_identical(otra$status, 200L)
})
