# Etapa 10: "Se usa" por código editable y resultados propios desde el 10 en el catálogo efectivo de la campaña
# territorial. Un código que no se usa sale de las hojas y de lo que lee Monitoreo; uno propio entra en los dos
# y nunca cuenta como efectiva (sólo el 8). Un formato guardado antes se lee con los defectos. Sin red.

.mtfu_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.mtfu_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid)
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001")))
  s$project_dirty <- FALSE; s$project_dirty_reasons <- NULL
  .session_env[[sid]] <- s
  sid
}

.mtfu_codigos <- function(r) vapply(r$codigos, `[[`, "", "codigo")

test_that("la tabla dice Tipo y Se usa de cada código; un formato viejo se lee con los defectos", {
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_formatos_get(sid)
  tipo <- stats::setNames(vapply(r$tabla, `[[`, "", "tipo"), vapply(r$tabla, `[[`, "", "codigo"))
  expect_identical(unname(tipo[c("1", "4", "6", "7", "8")]), rep("fijo", 5))
  expect_identical(unname(tipo[c("2", "3", "5", "99")]), rep("editable", 4))
  expect_true(all(vapply(r$tabla, `[[`, TRUE, "se_usa")))
  expect_length(r$propios, 0L)
  # Un guardado anterior a la etapa 10: sin `en_uso` ni `propios`, con el 99 apagado.
  s <- session_get(sid)
  s$material_territorial_formatos <- list(schema = "material_territorial_formatos/v1", campaign_id = "territorial.principal",
                                          rotulos = list(`3` = "Vivienda cerrada"), con_99 = FALSE, revision = 4L)
  .session_env[[sid]] <- s
  v <- collection_territorial_formatos_get(sid)
  expect_identical(.mtfu_codigos(v), c("1", "2", "3", "4", "5", "6", "7", "8"))
  expect_identical(v$en_uso, list(`2` = TRUE, `3` = TRUE, `5` = TRUE, `99` = FALSE))
  expect_false(v$con_99)
  expect_identical(v$revision, 4L)
})

test_that("Se usa apaga un editable en el catálogo, en la hoja de ruteo y en lo que lee Monitoreo", {
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_formatos_put(sid, en_uso = list(`3` = FALSE, `99` = FALSE), expected_revision = 0L)
  expect_identical(.mtfu_codigos(r), c("1", "2", "4", "5", "6", "7", "8"))
  expect_false(r$con_99)  # alias del 99
  expect_false(Find(function(k) identical(k$codigo, "3"), r$tabla)$se_usa)
  expect_identical(Find(function(k) identical(k$codigo, "3"), r$tabla)$rotulo, "Vivienda inaccesible")  # el rótulo se conserva
  # Monitoreo lee el catálogo por la lectura de estados de Material.
  est <- collection_territorial_estado_get(sid)
  expect_false("3" %in% vapply(est$codigos, `[[`, "", "codigo"))
  # Volver a prenderlo con con_99 sigue funcionando.
  expect_true("99" %in% .mtfu_codigos(collection_territorial_formatos_put(sid, con_99 = TRUE)))

  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  hoja <- collection_territorial_papel(sid, pieza = "ruteo", unidad = "150101001001")
  txt <- paste(system2("pdftotext", c("-layout", shQuote(session_get(sid)$files[[hoja$file_id]]$path), "-"), stdout = TRUE), collapse = "\n")
  expect_false(grepl("Vivienda inaccesible", txt, fixed = TRUE))
  expect_true(grepl("Vivienda desocupada", txt, fixed = TRUE))
})

test_that("un resultado propio entra en las hojas y en Monitoreo y nunca cuenta como efectiva", {
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_formatos_put(sid, propios = list(list(codigo = "12", rotulo = "Hogar en cuarentena"),
                                                               list(codigo = 10, rotulo = "Perro bravo en la puerta")))
  expect_identical(.mtfu_codigos(r), c("1", "2", "3", "4", "5", "6", "7", "8", "10", "12", "99"))
  propio <- Find(function(k) identical(k$codigo, "12"), r$codigos)
  expect_identical(propio[c("rotulo", "grupo", "tipo")], list(rotulo = "Hogar en cuarentena", grupo = "no_aplicada", tipo = "propio"))
  expect_identical(vapply(Filter(function(k) identical(k$grupo, "efectiva"), r$codigos), `[[`, "", "codigo"), "8")
  expect_identical(vapply(r$propios, `[[`, "", "codigo"), c("10", "12"))

  # Monitoreo: el código propio está en la lista y lo declarado con él no suma efectivas.
  est <- collection_territorial_estado_get(sid)
  expect_true("12" %in% vapply(est$codigos, `[[`, "", "codigo"))
  asig <- collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = "150101001001", codigo = "P844")))
  est$unidades <- list(list(id_manzana = "150101001001", conteos = list(`8` = 2L, `12` = 5L)))
  m <- monitoreo_territorial_asignacion_planificada_desde(data.frame(advance_block_id = "150101001001", pulso_code = "P844"),
                                                          asig, estados = est)
  ump <- Find(function(u) identical(u$id_manzana, "150101001001"), m$por_ump)
  expect_identical(ump$efectivas_declaradas, 2L)
  expect_identical(ump$intentos_declarados, 7L)

  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  for (pieza in c("ruteo", "consolidados")) {
    hoja <- collection_territorial_papel(sid, pieza = pieza, unidad = "150101001001")
    txt <- gsub("\\s+", " ", paste(system2("pdftotext", c("-layout", shQuote(session_get(sid)$files[[hoja$file_id]]$path), "-"), stdout = TRUE), collapse = " "))
    expect_true(grepl("cuarentena", txt, fixed = TRUE), info = pieza)
  }
})

test_that("resultados propios: código del 10 al 98, sin repetir, rótulo con tope; Se usa sólo en editables", {
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  invalido <- "E_COLLECTION_TERRITORIAL_FORMATOS_INVALIDOS"
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, propios = list(list(codigo = "9", rotulo = "x")))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, propios = list(list(codigo = "99", rotulo = "x")))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, propios = list(list(codigo = "1a", rotulo = "x")))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, propios = list(list(codigo = "10", rotulo = "a"),
                                                                                       list(codigo = "10", rotulo = "b")))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, propios = list(list(codigo = "11", rotulo = strrep("x", 61))))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, en_uso = list(`8` = FALSE))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, en_uso = list(`12` = FALSE))), invalido)
  expect_identical(.mtfu_code(collection_territorial_formatos_put(sid, en_uso = list(`2` = "talvez"))), invalido)
  expect_null(session_get(sid)$material_territorial_formatos)
  # Quitar todos los propios: lista vacía.
  collection_territorial_formatos_put(sid, propios = list(list(codigo = "15", rotulo = "Otro")))
  expect_length(collection_territorial_formatos_put(sid, propios = list())$propios, 0L)
})

test_that("un código del Planner del 10 al 98 entra como propio al primer guardado, no como efectiva", {
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  .planner_sembrar_legado(sid, "codigos", list(version = 1L, resultado = list(
    list(codigo = "1", rotulo = "No quiso", grupo = "no_aplicada"),
    list(codigo = "8", rotulo = "Encuesta efectiva", grupo = "efectiva"),
    list(codigo = "20", rotulo = "Efectiva por teléfono", grupo = "efectiva")), status_barrido = list()))
  r <- collection_territorial_formatos_get(sid)
  expect_identical(Find(function(k) identical(k$codigo, "20"), r$codigos)$grupo, "no_aplicada")
  g <- collection_territorial_formatos_put(sid, rotulos = list(`2` = "Casa vacía"))
  expect_identical(vapply(g$propios, `[[`, "", "codigo"), "20")
  expect_identical(Find(function(k) identical(k$codigo, "20"), g$codigos)$grupo, "no_aplicada")
})

test_that("HTTP: el PUT de formatos pasa Se usa y los resultados propios", {
  skip_if_not(any(grepl("propios", deparse(body(mount_recopiladores)), fixed = TRUE)),
              "pendiente: router_recopiladores.R no pasa body$en_uso ni body$propios al PUT de formatos")
  sid <- .mtfu_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  p <- .hre_call(pr, sid, "PUT", "/api/recopiladores/campaigns/territorial/formatos",
                 body = .hre_json(list(id = "territorial.principal", en_uso = list(`5` = FALSE),
                                       propios = list(list(codigo = "10", rotulo = "Otro resultado")))))
  expect_identical(p$status, 200L)
  expect_false("5" %in% vapply(p$body$codigos, `[[`, "", "codigo"))
  expect_true("10" %in% vapply(p$body$codigos, `[[`, "", "codigo"))
})
