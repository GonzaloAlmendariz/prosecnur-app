# Monitoreo toma el barrido de Material (ADR 0155 §3, etapa 7). Sin red: el estado se arma a mano y Google se
# reemplaza por un doble. Lo que se fija: la fuente virtual aparece sólo sin conexión manual de barrido, una manual al
# mismo documento queda y se marca, una manual a otro gana con aviso, nada se escribe en `monitoreo_sources`, y leer
# el barrido por la virtual da las mismas filas que por la manual.

.mfm_material <- function(pestanas = list("telefonica.principal" = "Barrido")) {
  list(campaign_id = "telefonica.principal", spreadsheet_id = "LIBRO1", pestanas = pestanas,
       actualizado_en = "2026-12-01T10:00:00-05:00")
}

.mfm_kobo <- list(id = "kobo_a1", kind = "kobo", asset_uid = "a1", role = "respuestas", label = "Encuesta")

.mfm_manual <- function(id = "LIBRO1", hoja = "Barrido") {
  list(kind = "google_sheets", role = "barrido", label = "Barrido",
       sheet_binding = list(spreadsheet_id = id, sheet_name = hoja))
}

test_that("sin conexión manual de barrido, Monitoreo lista la pestaña de Material como fuente virtual de solo lectura", {
  s <- list(material_telefonica_sheets = .mfm_material(), monitoreo_sources = list(.mfm_kobo))
  r <- monitoreo_fuente_material_resolver(s)
  expect_length(r$fuentes, 2L)
  v <- r$fuentes[[2]]
  expect_identical(v[c("kind", "role", "origen", "solo_lectura", "campaign_id")],
                   list(kind = "google_sheets", role = "barrido", origen = "material", solo_lectura = TRUE,
                        campaign_id = "telefonica.principal"))
  expect_identical(v$sheet_binding[c("spreadsheet_id", "sheet_name")], list(spreadsheet_id = "LIBRO1", sheet_name = "Barrido"))
  expect_identical(v$url, "https://docs.google.com/spreadsheets/d/LIBRO1/edit")
  expect_identical(v$label, "Libro de barrido")
  # El mismo id que tendría la fuente conectada a mano: si después se conecta o el sync la guarda, es la misma.
  expect_identical(v$id, monitoreo_normalize_sources(list(.mfm_manual()))[[1]]$id)
  # Fecha estable: dos lecturas dan la misma lista (la llave de la caché del estado no cambia).
  # La fuente Kobo lleva su fecha, como la guardada en el proyecto: sin ella se fecha al leerla y las dos lecturas difieren
  # si caen en segundos distintos.
  fechado <- s; fechado$monitoreo_sources[[1]]$created_at <- "2026-11-30T08:00:00Z"
  primera <- monitoreo_fuentes_con_material(fechado); Sys.sleep(1.1)
  expect_identical(monitoreo_fuentes_con_material(fechado), primera)
  expect_identical(r$por_campana, list("telefonica.principal" = "material"))
  # La fuente Kobo no cambia: la plataforma se sigue conectando en Monitoreo.
  kobo <- c(.mfm_kobo, list(created_at = "2026-11-30T08:00:00Z"))
  expect_identical(monitoreo_fuente_material_resolver(list(material_telefonica_sheets = .mfm_material(),
                                                           monitoreo_sources = list(kobo)))$fuentes[[1]],
                   monitoreo_normalize_sources(list(kobo))[[1]])
})

test_that("una conexión manual al mismo documento y pestaña queda tal cual y se marca de Material, sin virtual", {
  s <- list(material_telefonica_sheets = .mfm_material(), monitoreo_sources = list(.mfm_kobo, .mfm_manual()))
  r <- monitoreo_fuente_material_resolver(s)
  expect_length(r$fuentes, 2L)
  expect_identical(r$fuentes[[2]]$origen, "material")
  expect_identical(r$fuentes[[2]]$label, "Barrido")
  expect_null(r$fuentes[[2]]$aviso_material)
  expect_identical(r$por_campana[["telefonica.principal"]], "material")
})

test_that("una conexión manual a otro documento gana, lleva el aviso y no se agrega la virtual", {
  s <- list(material_telefonica_sheets = .mfm_material(), monitoreo_sources = list(.mfm_manual("OTRO9")))
  r <- monitoreo_fuente_material_resolver(s)
  expect_length(r$fuentes, 1L)
  m <- r$fuentes[[1]]
  expect_identical(m$sheet_binding$spreadsheet_id, "OTRO9")
  expect_identical(m$origen, "manual")
  expect_identical(m$aviso_material, "Distinto al barrido de Material")
  expect_identical(m$barrido_material[[1]]$url, "https://docs.google.com/spreadsheets/d/LIBRO1/edit")
  expect_identical(r$por_campana[["telefonica.principal"]], "otro_documento")
  # Otra pestaña del mismo documento también es otro barrido.
  r2 <- monitoreo_fuente_material_resolver(list(material_telefonica_sheets = .mfm_material(),
                                                monitoreo_sources = list(.mfm_manual("LIBRO1", "Hoja 1"))))
  expect_identical(r2$fuentes[[1]]$aviso_material, "Distinto al barrido de Material")
  expect_length(r2$fuentes, 1L)
})

test_that("sin barrido en Material la lista es exactamente la guardada", {
  s <- list(monitoreo_sources = list(.mfm_kobo, .mfm_manual("OTRO9")))
  expect_identical(monitoreo_fuentes_con_material(s), monitoreo_normalize_sources(s$monitoreo_sources))
  s$material_telefonica_sheets <- list(spreadsheet_id = "LIBRO1")  # documento sin pestaña sembrada
  expect_identical(monitoreo_fuentes_con_material(s), monitoreo_normalize_sources(s$monitoreo_sources))
})

test_that("cada campaña con su pestaña da su virtual; la que ya está conectada a mano no se duplica", {
  s <- list(material_telefonica_sheets = .mfm_material(list("telefonica.principal" = "Barrido",
                                                            "telefonica.egresados-r2" = "Barrido egresados-r2")),
            monitoreo_sources = list(.mfm_manual("LIBRO1", "Barrido egresados-r2")))
  r <- monitoreo_fuente_material_resolver(s)
  hojas <- vapply(r$fuentes, function(f) f$sheet_binding$sheet_name, "")
  expect_identical(hojas, c("Barrido egresados-r2", "Barrido"))
  expect_true(all(vapply(r$fuentes, function(f) identical(f$origen, "material"), TRUE)))
  # La pestaña conectada con otro rol no se lee dos veces.
  universo <- .mfm_manual(); universo$role <- "universo"
  r3 <- monitoreo_fuente_material_resolver(list(material_telefonica_sheets = .mfm_material(), monitoreo_sources = list(universo)))
  expect_length(r3$fuentes, 1L)
  expect_identical(r3$por_campana[["telefonica.principal"]], "otro_papel")
})

test_that("Material ve si Monitoreo toma su barrido", {
  base <- list(material_telefonica_sheets = .mfm_material())
  expect_identical(.mtel_barrido_estado(base, "telefonica.principal")$monitoreo_lo_toma, "material")
  otro <- c(base, list(monitoreo_sources = list(.mfm_manual("OTRO9"))))
  expect_identical(.mtel_barrido_estado(otro, "telefonica.principal")$monitoreo_lo_toma, "otro_documento")
  expect_null(.mtel_barrido_estado(list(), "telefonica.principal")$monitoreo_lo_toma)
})

test_that("leer el barrido por la fuente virtual da las mismas filas que por la conexión manual", {
  pedidas <- character(0)
  local_mocked_bindings(.monitoreo_google_api = function(url, method = "GET", body = NULL, ...) {
    pedidas <<- c(pedidas, url)
    list(values = list(list("Cod pulso", "Código", "Responsable", "Status"),
                       list("1", "T001", "Op-01", "Efectivo"),
                       list("2", "T002", "Op-02", "No contesta"),
                       list("3", "T003", "Op-01", "")))
  })
  virtual <- monitoreo_fuentes_con_material(list(material_telefonica_sheets = .mfm_material()))
  manual <- monitoreo_normalize_sources(list(.mfm_manual()))
  a <- monitoreo_sync_sources(virtual, list(), build_dashboard = FALSE)$data
  b <- monitoreo_sync_sources(manual, list(), build_dashboard = FALSE)$data
  expect_identical(pedidas[[1]], pedidas[[2]])  # el mismo documento y pestaña
  expect_identical(nrow(a), 3L)
  comunes <- setdiff(names(b), ".source_label")
  expect_identical(names(a), names(b))
  expect_identical(a[comunes], b[comunes])
  expect_identical(unique(a$.source_role), "barrido")
})

.mfm_call <- function(pr, sid, method, path, body = "") {
  raw_body <- charToRaw(enc2utf8(body))
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(REQUEST_METHOD = method, PATH_INFO = path, QUERY_STRING = "", CONTENT_TYPE = "application/json",
                             HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input))
  r <- pr$call(req)
  list(status = as.integer(r$status), body = jsonlite::fromJSON(as.character(r$body), simplifyVector = FALSE))
}

test_that("HTTP: el estado lista la virtual con origen material, el sync la lee y nada se guarda en las fuentes", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "material_telefonica_sheets", .mfm_material())
  session_set(sid, "monitoreo_sources", list(.mfm_kobo))
  pr <- mount_monitoreo(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  estado <- .monitoreo_state_payload(sid, include_reports = FALSE)
  origenes <- vapply(estado$sources, function(f) f$origen %||% "", "")
  expect_identical(origenes, c("", "material"))

  enviadas <- NULL
  local_mocked_bindings(job_submit = function(sid, kind, func, args, ...) {
    enviadas <<- readRDS(args$sources_path)
    "job-de-prueba"
  })
  r <- .mfm_call(pr, sid, "POST", "/api/monitoreo/sync", body = '{"sync_mode": "full"}')
  expect_identical(r$status, 200L)
  expect_true(any(vapply(enviadas, function(f) identical(f$origen, "material") &&
                           identical(f$sheet_binding$spreadsheet_id, "LIBRO1"), TRUE)))
  # La virtual no se escribió en las fuentes guardadas.
  expect_length(session_get(sid)$monitoreo_sources, 1L)

  enviadas_sheets <- NULL
  local_mocked_bindings(monitoreo_sheets_sync_submit_job = function(sid, sources, cfg, ...) {
    enviadas_sheets <<- sources
    list(ok = TRUE, job_id = "job-sheets")
  })
  r2 <- .mfm_call(pr, sid, "POST", "/api/monitoreo/sheets/sync", body = '{"async": true}')
  expect_identical(r2$status, 200L)
  expect_identical(vapply(enviadas_sheets, `[[`, "", "origen"), "material")
})

test_that("multiactor: el barrido manual de un público no apaga el barrido de Material de los otros", {
  # Gonzalo (11 dic 2026): estudios con un barrido hecho a mano en Drive para un público y las llamadas de los
  # demás armadas en Material. Antes, cualquier barrido manual a otro documento dejaba a TODAS las campañas sin su
  # pestaña, y Docentes perdía el barrido que Material ya le había creado.
  s <- list(
    material_telefonica_sheets = .mfm_material(list("telefonica.docentes-r2" = "Barrido docentes")),
    material_campaigns = list(campaigns = list(list(id = "telefonica.docentes-r2", tipo = "telefonica",
                                                    relacion = list(publico = "Docentes", ronda = 2L)))),
    monitoreo_sources = list(c(.mfm_manual("DRIVE7", "Llamadas"), list(dimensions = list(actor = "Egresados"))))
  )
  r <- monitoreo_fuente_material_resolver(s)
  expect_identical(r$por_campana[["telefonica.docentes-r2"]], "material")
  hojas <- vapply(r$fuentes, function(f) f$sheet_binding$sheet_name, "")
  expect_setequal(hojas, c("Llamadas", "Barrido docentes"))
  # La pestaña de Material es el barrido de SU público: así se agrupa y se cuenta con Docentes.
  expect_identical(r$fuentes[[which(hojas == "Barrido docentes")]]$dimensions$actor, "Docentes")
  manual <- r$fuentes[[which(hojas == "Llamadas")]]
  expect_identical(manual$origen, "manual")
  expect_null(manual$aviso_material)
  # El barrido manual del MISMO público sí reemplaza al de Material, con su aviso.
  s$monitoreo_sources <- list(c(.mfm_manual("DRIVE7", "Llamadas"), list(dimensions = list(actor = "docentes "))))
  r2 <- monitoreo_fuente_material_resolver(s)
  expect_identical(r2$por_campana[["telefonica.docentes-r2"]], "otro_documento")
  expect_length(r2$fuentes, 1L)
  expect_identical(r2$fuentes[[1]]$aviso_material, "Distinto al barrido de Material")
})
