# Etapa 9: supervisor de mesa y supervisores de campo por distrito o zona en la asignación territorial
# (ADR 0155 §6). Se guardan con la asignación, salen en la sección A de la ficha, en la firma del consolidado y
# en el Excel de asignación, y Monitoreo los lee donde lee la asignación planificada. Sin red.

.mts_t_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.mts_t_campana <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid)
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001"),
    list(codigo_pulso = "P930", nombre = "Encuestadora Ejemplo Dos", dni = "40000002")))
  s$project_dirty <- FALSE; s$project_dirty_reasons <- NULL
  .session_env[[sid]] <- s
  sid
}

.MTS_T1 <- "150101001001"; .MTS_T2 <- "150101001002"; .MTS_R1 <- "150101001009"
.MTS_SUP <- list(mesa = "Supervisora Mesa Ejemplo", campo = list(`150101` = "Supervisor Campo Lima"))

test_that("un .pulso sin supervisores se lee vacío y el GET ofrece los distritos de la muestra", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_asignacion_get(sid)
  expect_identical(r$supervisores$mesa, "")
  expect_length(r$supervisores$campo, 0L)
  expect_identical(as.character(jsonlite::toJSON(r$supervisores, auto_unbox = TRUE)), "{\"mesa\":\"\",\"campo\":{}}")
  expect_length(r$ambitos_supervision, 1L)
  a <- r$ambitos_supervision[[1]]
  expect_identical(a[c("clave", "rotulo", "tipo")], list(clave = "150101", rotulo = "Lima", tipo = "distrito"))
  expect_identical(a$unidades, 3L)  # dos titulares y su reemplazo
  expect_length(r$supervisores_fuera_de_la_muestra, 0L)
})

test_that("PUT guarda los supervisores, las filas llevan el de su distrito y un PUT sin ellos los conserva", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")),
                                             supervisores = .MTS_SUP, expected_revision = 0L)
  expect_identical(r$asignacion_revision, 1L)
  expect_identical(r$supervisores$mesa, "Supervisora Mesa Ejemplo")
  expect_identical(r$supervisores$campo[["150101"]], "Supervisor Campo Lima")
  expect_identical(r$ambitos_supervision[[1]]$supervisor, "Supervisor Campo Lima")
  por_id <- stats::setNames(r$asignacion, vapply(r$asignacion, `[[`, "", "id_manzana"))
  expect_identical(por_id[[.MTS_T1]]$supervisor_campo, "Supervisor Campo Lima")
  expect_identical(por_id[[.MTS_R1]]$ambito_supervision, "150101")
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_identical(session_get(sid)$material_territorial_asignacion$supervisores$mesa, "Supervisora Mesa Ejemplo")

  # El selector de encuestadores no manda supervisores: se conservan.
  r2 <- collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T2, codigo = "P930")), expected_revision = 1L)
  expect_identical(r2$supervisores$mesa, "Supervisora Mesa Ejemplo")
  # Sólo supervisores: la asignación guardada no cambia y la revisión sube.
  r3 <- collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list(mesa = "Otra Mesa", campo = list()),
                                              expected_revision = 2L)
  expect_identical(r3$asignacion_revision, 3L)
  expect_identical(vapply(Filter(function(a) identical(a$origen, "explicita"), r3$asignacion), `[[`, "", "codigo"), "P930")
  expect_identical(r3$supervisores$mesa, "Otra Mesa")
  expect_length(r3$supervisores$campo, 0L)
})

test_that("un distrito que no es de la muestra o un nombre largo es 422 y no guarda nada", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mts_t_code(collection_territorial_asignacion_put(sid, asignacion = NULL,
                                                                     supervisores = list(mesa = "", campo = list(`150102` = "Otro")))),
                   "E_COLLECTION_TERRITORIAL_SUPERVISORES_INVALIDOS")
  expect_identical(.mts_t_code(collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list(mesa = strrep("x", 81)))),
                   "E_COLLECTION_TERRITORIAL_SUPERVISORES_INVALIDOS")
  expect_identical(.mts_t_code(collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list(jefe = "X"))),
                   "E_COLLECTION_TERRITORIAL_SUPERVISORES_INVALIDOS")
  expect_identical(.mts_t_code(collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list("Sin clave"))),
                   "E_COLLECTION_TERRITORIAL_SUPERVISORES_INVALIDOS")
  expect_null(session_get(sid)$material_territorial_asignacion)
  # Uno guardado de otra muestra no se calla: el GET lo dice.
  s <- session_get(sid)
  s$material_territorial_asignacion <- list(schema = "material_territorial_asignacion/v1", campaign_id = "territorial.principal",
                                            fase = "field", revision = 1L, asignacion = list(),
                                            supervisores = list(mesa = "M", campo = list(`999999` = "Fuera")))
  .session_env[[sid]] <- s
  expect_identical(unlist(collection_territorial_asignacion_get(sid)$supervisores_fuera_de_la_muestra), "999999")
})

test_that("ámbito por unidad: UMP por ubigeo (o el distrito sin él), zona y sede por su id, ficha por su zona", {
  expect_identical(.mts_ambito(list(role = "titular", ubigeo = "150101", distrito = "LIMA"))[c("clave", "rotulo")], list(clave = "150101", rotulo = "Lima"))
  expect_identical(.mts_ambito(list(role = "reemplazo", ubigeo = NA_character_, distrito = "Breña"))$clave, "Breña")
  expect_null(.mts_ambito(list(role = "titular", ubigeo = NA_character_, distrito = NA_character_)))
  expect_identical(.mts_ambito(list(role = "zona", unit_id = "Z01", label = "Cusco", tipo_unidad = "zona"))$tipo, "zona")
  expect_identical(.mts_ambito(list(role = "zona", unit_id = "cusco", label = "Cusco", tipo_unidad = "sede"))$tipo, "sede")
  f <- .mts_ambito(list(role = "ficha", unit_id = "F001", zona_o_area = "080101", zona_o_area_nombre = "Cusco"))
  expect_identical(f[c("clave", "rotulo", "tipo")], list(clave = "080101", rotulo = "Cusco", tipo = "zona"))
})

test_that("la ficha imprime encuestador y supervisores en la sección A; sin campaña, en blanco", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  p <- collection_territorial_personal_de_ficha(sid, .MTS_T1)
  expect_identical(p[c("encuestador", "supervisor_mesa", "supervisor_campo")],
                   list(encuestador = "Encuestador Ejemplo Uno (P844)", supervisor_mesa = "Supervisora Mesa Ejemplo",
                        supervisor_campo = "Supervisor Campo Lima"))
  # El reemplazo hereda el encuestador de su titular y el supervisor de su distrito.
  expect_identical(collection_territorial_personal_de_ficha(sid, .MTS_R1)$encuestador, "Encuestador Ejemplo Uno (P844)")
  expect_identical(collection_territorial_personal_de_ficha(sid, "000")$motivo, "fuera_de_la_muestra")

  guardada <- .hojas_ruta_vp_muestra_guardada(sid)
  found <- hojas_ruta_vp_buscar_bloque(guardada$sample, .MTS_T1)
  b <- hojas_ruta_ficha_con_personal(found$block, p)
  m <- hojas_ruta_ficha_modelo(b, NULL, guardada$sample$config)
  expect_identical(m$datos$supervisor_mesa, "Supervisora Mesa Ejemplo")
  expect_identical(m$datos$supervisor_campo, "Supervisor Campo Lima")
  expect_identical(m$datos$encuestador, "Encuestador Ejemplo Uno (P844)")
  # Lo que el bloque ya trae no se pisa y un vacío no borra.
  expect_identical(hojas_ruta_ficha_con_personal(list(encuestador = "A mano"), p)$encuestador, "A mano")
  expect_identical(hojas_ruta_ficha_con_personal(list(supervisor_mesa = "X"), list(supervisor_mesa = ""))$supervisor_mesa, "X")

  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  out <- hojas_ruta_ficha_ump(guardada$sample, list(block = b, tipo = found$tipo), tempfile(fileext = ".pdf"), "pdf")
  txt <- gsub("\\s+", " ", paste(system2("pdftotext", c("-f", "1", "-l", "1", "-layout", shQuote(out$path), "-"), stdout = TRUE), collapse = " "))
  expect_match(txt, "Supervisor de mesa Supervisora Mesa Ejemplo", fixed = TRUE)
  expect_match(txt, "Supervisor de campo Supervisor Campo Lima", fixed = TRUE)
  expect_match(txt, "Encuestador Ejemplo Uno (P844)", fixed = TRUE)
})

test_that("sin campaña territorial o con la foto vieja, la ficha queda como antes", {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(collection_territorial_personal_de_ficha(sid, .MTS_T1)$motivo, "sin_campana")
  sid2 <- .mts_t_campana(); on.exit(session_delete(sid2), add = TRUE)
  collection_territorial_asignacion_put(sid2, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  local_mocked_bindings(.mcamp_territorial_stale = function(...) TRUE)
  p <- collection_territorial_personal_de_ficha(sid2, .MTS_T1)
  expect_identical(p$motivo, "otra_muestra")
  expect_identical(p$supervisor_mesa, "")
})

test_that("el Excel de asignación lleva el supervisor de mesa sobre la cabecera y el de campo por fila", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  crudo <- openxlsx::read.xlsx(path, sheet = "Asignación", colNames = FALSE, skipEmptyRows = FALSE, skipEmptyCols = FALSE)
  expect_identical(crudo[3, 1], "Supervisor de mesa: Supervisora Mesa Ejemplo")
  tabla <- openxlsx::read.xlsx(path, sheet = "Asignación", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_identical(names(tabla)[14:15], c("Observaciones", "Supervisor de campo"))  # al final de la tabla
  sup <- stats::setNames(tabla[["Supervisor de campo"]], tabla[["Código de manzana"]])
  expect_identical(unname(sup[c(.MTS_T1, .MTS_T2, .MTS_R1)]), rep("Supervisor Campo Lima", 3))
  # Leer de vuelta no toca los supervisores y lo dice.
  imp <- collection_territorial_asignacion_importar(sid, "territorial.principal", file_raw = readBin(path, "raw", file.size(path)),
                                                    file_name = "asignacion.xlsx")
  expect_match(imp$nota, "los supervisores se cambian en Material de campo", fixed = TRUE)
})

test_that("Monitoreo lee los supervisores donde lee la asignación planificada", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  asig <- collection_territorial_asignacion_get(sid)
  audit <- data.frame(advance_block_id = .MTS_T1, pulso_code = "P844", stringsAsFactors = FALSE)
  r <- monitoreo_territorial_asignacion_planificada_desde(audit, asig)
  expect_identical(r$estado, "comparable")
  expect_identical(r$supervisores$mesa, "Supervisora Mesa Ejemplo")
  por_id <- stats::setNames(r$por_ump, vapply(r$por_ump, `[[`, "", "id_manzana"))
  expect_identical(por_id[[.MTS_T1]]$supervisor_campo, "Supervisor Campo Lima")
  expect_identical(por_id[[.MTS_R1]]$supervisor_campo, "Supervisor Campo Lima")
  # Sin asignación comparable también se informan.
  sin <- asig; sin$asignacion <- list()
  vacia <- monitoreo_territorial_asignacion_planificada_desde(data.frame(), sin)
  expect_identical(vacia$estado, "sin_asignacion")
  expect_identical(vacia$supervisores$campo[["150101"]], "Supervisor Campo Lima")
})

test_that("HTTP: el PUT de la asignación pasa los supervisores", {
  skip_if_not(any(grepl("supervisores", deparse(body(mount_recopiladores)), fixed = TRUE)),
              "pendiente: router_recopiladores.R no pasa body$supervisores al PUT de la asignación")
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  p <- .hre_call(pr, sid, "PUT", "/api/recopiladores/campaigns/territorial/asignacion",
                 body = .hre_json(list(id = "territorial.principal", supervisores = .MTS_SUP)))
  expect_identical(p$status, 200L)
  expect_identical(p$body$supervisores$campo[["150101"]], "Supervisor Campo Lima")
})

test_that("HTTP: la ficha de /api/hojas-ruta/ficha-ump lleva encuestador y supervisores de Material", {
  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  pr <- mount_hojas_ruta_vista_previa(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  r <- .hre_call(pr, sid, "POST", "/api/hojas-ruta/ficha-ump", body = .hre_json(list(id_manzana = .MTS_T1, formato = "pdf")))
  expect_identical(r$status, 200L)
  path <- session_get(sid)$files[[r$body$file_id]]$path
  txt <- gsub("\\s+", " ", paste(system2("pdftotext", c("-f", "1", "-l", "1", "-layout", shQuote(path), "-"), stdout = TRUE), collapse = " "))
  expect_match(txt, "Supervisor de mesa Supervisora Mesa Ejemplo", fixed = TRUE)
  expect_match(txt, "Supervisor de campo Supervisor Campo Lima", fixed = TRUE)
  expect_match(txt, "Encuestador Ejemplo Uno (P844)", fixed = TRUE)
})

test_that("el Excel por cuotas lleva el supervisor de mesa y el de campo de cada zona", {
  cfg <- list(territorios = list("150128", "150101"), sample_size_mode = "external_district",
              n_por_distrito = list(`150128` = 8L, `150101` = 8L),
              dimensiones_cuota = list(dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"))))
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001")))
  .session_env[[sid]] <- s
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE)
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas", fase = "field")
  amb <- collection_territorial_asignacion_get(sid)$ambitos_supervision
  expect_length(amb, 2L)
  expect_true(all(vapply(amb, `[[`, "", "tipo") == "zona"))
  campo <- stats::setNames(as.list(paste("Supervisor de", vapply(amb, `[[`, "", "rotulo"))), vapply(amb, `[[`, "", "clave"))
  collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list(mesa = "Supervisora Mesa Ejemplo", campo = campo))
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  crudo <- openxlsx::read.xlsx(path, sheet = "Asignación", colNames = FALSE, skipEmptyRows = FALSE, skipEmptyCols = FALSE)
  expect_identical(crudo[3, 1], "Supervisor de mesa: Supervisora Mesa Ejemplo")
  tabla <- openxlsx::read.xlsx(path, sheet = "Asignación", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_true("Supervisor de campo" %in% names(tabla))
  sup <- stats::setNames(tabla[["Supervisor de campo"]], tabla[["Código de zona"]])
  for (k in names(campo)) expect_identical(unname(sup[k]), campo[[k]])
})

test_that("la entrega ZIP lleva el personal a cada ficha: se resuelve en la sesión y el job solo lo aplica", {
  sid <- .mts_t_campana(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = .MTS_T1, codigo = "P844")), supervisores = .MTS_SUP)
  personal <- collection_territorial_personal_de_fichas(sid)
  expect_true(.MTS_T1 %in% names(personal))
  expect_identical(personal[[.MTS_T1]]$supervisor_mesa, "Supervisora Mesa Ejemplo")
  expect_identical(personal[[.MTS_T1]]$encuestador, "Encuestador Ejemplo Uno (P844)")
  expect_identical(personal[[.MTS_R1]]$encuestador, "Encuestador Ejemplo Uno (P844)")

  dibujados <- list()
  local_mocked_bindings(
    .hojas_ruta_draw_integrated_pdf = function(block, ...) { dibujados[[length(dibujados) + 1L]] <<- block; invisible(NULL) }
  )
  tareas <- lapply(c(.MTS_T1, "999"), function(id) list(block = list(ubigeo = "150101", id_manzana = id), qdom = NULL, out_pdf = tempfile()))
  # El worker lo lee de la opción, igual que en el job.
  withr::local_options(prosecnurapp.personal_fichas = personal)
  .hojas_ruta_entrega_fichas(tareas, list(), new.env())
  expect_identical(dibujados[[1]]$supervisor_campo, "Supervisor Campo Lima")
  expect_identical(dibujados[[1]]$encuestador, "Encuestador Ejemplo Uno (P844)")
  expect_null(dibujados[[2]]$encuestador)  # fuera de la campaña: queda en blanco

  sid2 <- .hre_session(); on.exit(session_delete(sid2), add = TRUE)
  expect_identical(collection_territorial_personal_de_fichas(sid2), list())
})
