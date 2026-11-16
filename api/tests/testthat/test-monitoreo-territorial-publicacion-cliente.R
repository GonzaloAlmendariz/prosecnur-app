# Cierre de Z24 (ADR 0149): hoja del cliente sin columnas del motor, un solo responsable por UMP y la brecha por
# distrito del resumen de ruta igual a la del avance. Cada bloque tiene el caso que lo ponía rojo en HEAD (6f6be14eb).

.pc_bloques <- function() {
  data.frame(
    id_manzana = c("T1", "T2", "T3", "T4", "R1", "R2", "R3", "R4"),
    tipo_manzana = c(rep("titular", 4L), rep("reemplazo", 4L)),
    titular_id_manzana = c("", "", "", "", "T1", "T2", "T3", "T4"),
    hoja_num = c(1L, 2L, 3L, 4L, 1L, 2L, 3L, 4L),
    ump = c("1", "2", "3", "4", "1", "2", "3", "4"),
    manzana = c("0101", "0102", "0103", "0104", "0201", "0202", "0203", "0204"),
    replacement_order = c(NA, NA, NA, NA, 1L, 1L, 1L, 1L),
    entrevistas = rep(8L, 8L),
    ubigeo = rep("150108", 8L), distrito = rep("CHORRILLOS", 8L),
    stringsAsFactors = FALSE
  )
}

# T1: 0 casos y R1 8 de P001 (sustituida, sin asignación). T2: 8 de P002. T3: 1 de P003 y R3 8 (6 de P003 y 2 de P009,
# casos en las dos manzanas sin declaración: sigue la titular). T4: sin casos ni asignación.
.pc_audit <- function() {
  bloque <- c(rep("R1", 8L), rep("T2", 8L), "T3", rep("R3", 8L))
  n <- length(bloque)
  data.frame(
    response_id = sprintf("c%02d", seq_len(n)), advance_block_id = bloque, advance_valid = rep(TRUE, n),
    advance_status = rep("validada", n), validation_status = rep("validada", n), observation_status = rep("sin_observacion", n),
    pulso_code = c(rep("P001", 8L), rep("P002", 8L), "P003", rep("P003", 6L), "P009", "P009"),
    enumerator_assigned = "", ubigeo = "150108",
    submission_date_iso = c(rep("2026-06-10", 8L), rep("2026-06-11", 8L), "2026-06-12", rep("2026-06-14", 8L)),
    stringsAsFactors = FALSE
  )
}

.pc_reports <- function() {
  b <- .pc_bloques()
  a <- .pc_audit()
  avance <- monitoreo_territorial_ump_en_uso_avance(list(), b[b$tipo_manzana == "titular", , drop = FALSE], b, a, list())
  list(advance = avance, block_progress = avance$block_progress, response_audit = a, kpis = list())
}

.pc_fila <- function(rows, ump_id) Filter(function(r) identical(r$ump_id, ump_id), rows)[[1]]

test_that("Punto 1: Avance por UMP del cliente sin columnas del motor, una fila por UMP con su manzana en uso", {
  frames <- .monitoreo_publication_territorial_model_frames(data.frame(), list(), reports = .pc_reports(), audience = "client")
  ump <- frames$avance_por_ump
  internas <- c("tipo_manzana", "reemplazo", "titular_id_manzana", "replacement_order", "UMP titular", "Reemplazo", "Reemplaza a")
  expect_false(any(internas %in% names(ump)))                       # HEAD: las cuatro internas viajaban al cliente
  expect_identical(names(ump), c("Distrito", "Zona", "UMP", "Manzana en uso", "Tipo", "Responsable", "Meta", "Total",
                                 "Efectivas", "% avance", "Brecha", "Estado"))
  expect_identical(nrow(ump), 4L)
  uno <- ump[ump$UMP == "UMP 1", , drop = FALSE]
  expect_identical(nrow(uno), 1L)
  expect_identical(uno$`Manzana en uso`, "0201")                    # la del reemplazo R1, que la sustituye
  expect_identical(uno$Tipo, "Reemplazo")
  expect_identical(uno$Total, 8L)
  expect_identical(uno$Efectivas, 8L)
  expect_identical(ump$Tipo[ump$UMP == "UMP 2"], "Titular")
  expect_identical(ump$Total, ump$Efectivas)
  # El contrato de QA de la hoja exige las columnas nuevas.
  req <- .monitoreo_publish_qa_sheet_contracts("territorial", "client")[["Avance por UMP"]]$required
  expect_true(all(req %in% names(ump)))
})

test_that("Punto 2: el responsable de la UMP es el asignado o, sin asignación, quien más llenó en la manzana en uso", {
  r <- .pc_reports()
  bp <- r$advance$block_progress
  expect_identical(.pc_fila(bp, "T1")$responsable, "P001")         # HEAD: sólo se ponía con asignación en Material
  expect_identical(.pc_fila(bp, "T3")$responsable, "P003")
  u <- r$advance$manzana_en_uso$ump
  expect_identical(vapply(u, monitoreo_territorial_ump_responsable, ""), c("P001", "P002", "P003", ""))
  # Con asignación en Material manda el asignado aunque otro haya llenado más.
  asig <- monitoreo_territorial_manzana_en_uso(.pc_bloques(), .pc_audit(), list(asignacion = list(T3 = list(codigo = "P009"))))
  expect_identical(monitoreo_territorial_ump_responsable(.pc_fila(asig$ump, "T3")), "P009")
})

test_that("Punto 2: Avance por responsable del cliente cuenta cada UMP una vez y cuadra con Avance por UMP", {
  r <- .pc_reports()
  frames <- .monitoreo_publication_territorial_model_frames(data.frame(), list(), reports = r, audience = "client")
  resp <- frames$avance_por_responsable
  expect_identical(resp$Responsable, c("P001", "P002", "P003", "Sin responsable"))
  expect_identical(resp$UMP, c(1L, 1L, 1L, 1L))
  expect_identical(resp$Meta, c(8L, 8L, 8L, 8L))
  expect_identical(resp$Efectivas, c(8L, 8L, 9L, 0L))               # HEAD: P009 aparecía con 2 casos de una UMP ajena
  expect_identical(resp$Brecha, c(0L, 0L, 0L, 8L))
  expect_identical(sum(resp$Efectivas), sum(frames$avance_por_ump$Efectivas))
  expect_true(all(c("Responsable", "Última actividad", "Estado") %in% names(resp)))
  expect_identical(resp$`Última actividad`[resp$Responsable == "Sin responsable"], "Sin registro")
  expect_false(identical(resp$`Última actividad`[[3]], "Sin registro"))
})

test_that("Punto 2: el Faltante por UMP toma el responsable de su UMP y avisa el bloque sin UMP", {
  uso <- .pc_reports()$advance$manzana_en_uso
  payload <- list(
    blocks = list(
      list(id_manzana = "T3", ump_id = "T3", responsable = "P009 último en enviar", responsible = "P009 último en enviar"),
      list(id_manzana = "R3", ump_id = "T3", tipo_manzana = "reemplazo", titular_id_manzana = "T3", responsable = "P009", responsible = "P009"),
      list(id_manzana = "T4", ump_id = "T4", responsable = "-", responsible = "-"),
      list(id_manzana = "X9", ump_id = "X9", responsable = "P777", responsible = "P777")
    ),
    ump_groups = list(list(ump_id = "T3"), list(ump_id = "T4"))
  )
  out <- monitoreo_territorial_quota_responsables(payload, uso)
  expect_identical(vapply(out$blocks, function(b) b$responsable, ""), c("P003", "P003", "Sin responsable", "P777"))
  expect_identical(vapply(out$blocks, function(b) b$responsible, ""), c("P003", "P003", "Sin responsable", "P777"))
  expect_identical(vapply(out$ump_groups, function(g) g$responsable, ""), c("P003", "Sin responsable"))
  expect_identical(out$responsable_sin_ump, 1L)
  # Sin lectura de manzana en uso el payload queda igual.
  expect_identical(monitoreo_territorial_quota_responsables(payload, list()), payload)
})

test_that("Punto 3: la brecha por distrito del resumen de ruta con cuotas es la del avance (una sola función)", {
  testthat::skip_if_not(file.exists(reference_project_path("territorial_cuotas")))
  copia <- tempfile(fileext = ".pulso")
  file.copy(reference_project_path("territorial_cuotas"), copia)
  Sys.chmod(copia, mode = "0644")
  sid <- suppressMessages(load_pulso(copia))$session_id
  s <- session_get(sid)
  cfg <- monitoreo_normalize_config(s$monitoreo_config, s$monitoreo_snapshot$data)
  data <- .monitoreo_territorial_filter_data_for_phase(s$monitoreo_snapshot$data, cfg, phase = "field")
  context <- .monitoreo_territorial_context(sid, cfg, phase = "field")
  av <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "advance_summary")
  rs <- monitoreo_territorial_reportes(data, cfg, context, report_scope = "route_summary")
  dist <- function(dp, u) Filter(function(d) identical(d$ubigeo, u), dp)[[1]]
  for (u in vapply(av$district_progress, function(d) d$ubigeo, "")) {
    expect_identical(dist(rs$district_progress, u)$brecha, dist(av$district_progress, u)$brecha, info = u)
    expect_identical(dist(rs$district_progress, u)$falta_en, dist(av$district_progress, u)$falta_en, info = u)
  }
  expect_identical(dist(rs$district_progress, "150110")$brecha, 19L)  # HEAD: NA y sin falta_en
  expect_true(is.na(dist(rs$district_progress, "080101")$brecha))
  expect_identical(dist(rs$district_progress, "080101")$falta_en, "cusco")
})
