# Meta única del telefónico: un estudio sin eje de cuota que solo declara un
# objetivo total (PDM InfoACNUR 2026 Q4: 400 entrevistas, barrido y Kobo). Sin
# eje, `cuotas_variable` salía vacío y el Avance quedaba en "Sin cuotas
# declaradas"; el rodeo era inventar un eje con un solo valor.
# Fixture: los constructores de test-monitoreo-telefonico-rms.R.

for (.mu_expr in parse(testthat::test_path("test-monitoreo-telefonico-rms.R"), keep.source = FALSE)) {
  if (is.call(.mu_expr) && identical(.mu_expr[[1]], as.name("<-"))) eval(.mu_expr)
}
rm(.mu_expr)

# El escenario RMS sin la columna de actor en el barrido: no queda ningún eje.
mu_escenario <- function(objetivo_total = 400L, control_vars = list(), goals = list()) {
  bar <- rms_barrido()
  resp <- rms_respuestas(bar)
  fuente <- function(id, rol, kind, label) list(
    id = id, kind = kind, label = label, enabled = TRUE, role = rol,
    integration_mode = "connected_read", dimensions = list(),
    sheet_binding = list(spreadsheet_id = paste0("fx_", rol), sheet_name = "Barrido", header_row = 1L),
    last_sync_at = "2026-10-23T12:00:00Z"
  )
  fuentes <- monitoreo_normalize_sources(list(
    fuente("mu_barrido", "barrido", "google_sheets", "Barrido"),
    fuente("mu_kobo", "respuestas", "kobo", "Kobo")
  ))
  src <- function(id) Filter(function(f) identical(f$id, id), fuentes)[[1]]
  resp <- .monitoreo_set_source_variable_labels(resp, "mu_kobo", c(`intro/Intro01` = "Código proGres"))
  datos <- .monitoreo_bind_rows(list(
    .monitoreo_add_source_columns(bar, src("mu_barrido")),
    .monitoreo_add_source_columns(resp, src("mu_kobo"))
  ))
  perfil <- rms_escenario()$cfg$monitoreo_profile
  cfg <- monitoreo_normalize_config(list(
    objetivo_total = objetivo_total, date_var = "Fecha", control_vars = control_vars, goals = goals,
    operational_model = list(
      cases = list(enabled = TRUE, case_id_var = "Código proGres", person_label_var = "Nombre",
                   status_var = "Status", contact_vars = list("Telefono 1"), roster_source = "universo"),
      state_rules = rms_state_rules()),
    monitoreo_profile = perfil
  ), datos)
  list(datos = datos, cfg = cfg, bar = bar, resp = resp)
}

mu_bloques <- function(esc, datos = esc$datos) {
  b <- .monitoreo_report_phone_blocks(datos, esc$cfg$monitoreo_profile, esc$cfg)
  b <- stats::setNames(b, vapply(b, function(x) x$id, ""))
  lapply(b, function(x) {
    r <- x$rows
    if (is.data.frame(r)) return(r)
    if (!length(r)) return(data.frame())
    do.call(rbind, lapply(r, function(y) as.data.frame(y, check.names = FALSE, stringsAsFactors = FALSE)))
  })
}

test_that("la constante del contrato con el frontend es \".meta_unica\"", {
  expect_identical(.MONITOREO_PHONE_META_UNICA, ".meta_unica")
  expect_identical(.MONITOREO_PHONE_META_UNICA_VALOR, "Total")
})

test_that("sin eje y con objetivo total, cuotas_variable publica una sola fila con la meta del estudio", {
  esc <- mu_escenario(objetivo_total = 400L)
  b <- mu_bloques(esc)
  q <- b$cuotas_variable

  expect_identical(nrow(q), 1L)
  expect_identical(as.character(q$Variable), ".meta_unica")
  expect_identical(as.character(q$Valor), "Total")
  expect_identical(as.character(q$Actor), "Total")
  expect_identical(as.integer(q$Meta), 400L)
  # Universo: todo el listado del barrido.
  expect_identical(as.integer(q$Universo), nrow(esc$bar))
  # Mismo numerador que una cuota normal: las efectivas de la plataforma que
  # cruzan con la base (el diario las publica en "Efectivas Kobo" y aparta las
  # que quedan fuera de la base).
  dia <- b$avance_efectivo_dia
  esperadas <- sum(as.integer(dia$`Efectivas Kobo`)) - sum(as.integer(dia$`Fuera de la base`))
  expect_gt(esperadas, 0L)
  expect_identical(as.integer(q$Efectivas), as.integer(esperadas))
  expect_identical(as.character(q$Origen), "kobo")
  expect_equal(as.numeric(q$`Avance meta`), round(100 * esperadas / 400, 1))
  expect_identical(as.integer(q$Brecha), 400L - as.integer(esperadas))
  expect_identical(as.character(q$`Estado cuota`), "Brecha")
  expect_identical(as.character(q$Caracter), "meta")
  expect_identical(as.character(q$Fuente), "declarada")
  expect_identical(as.character(q$estado_cuota), "falta")
})

test_that("la serie diaria de la meta única suma las mismas efectivas que su fila", {
  esc <- mu_escenario(objetivo_total = 400L)
  b <- mu_bloques(esc)
  d <- b$avance_efectivo_variable_dia

  expect_gt(nrow(d), 0L)
  expect_identical(unique(as.character(d$Variable)), ".meta_unica")
  expect_identical(unique(as.character(d$Valor)), "Total")
  expect_false(anyDuplicated(as.character(d$Fecha)) > 0L)
  expect_identical(sum(as.integer(d$Efectivas)), as.integer(b$cuotas_variable$Efectivas))
})

test_that("sin respuestas de plataforma, la meta única cuenta las completas de la hoja", {
  esc <- mu_escenario(objetivo_total = 400L)
  sin_kobo <- esc$datos[esc$datos$.source_role != "respuestas", , drop = FALSE]
  b <- mu_bloques(esc, sin_kobo)
  q <- b$cuotas_variable

  expect_identical(nrow(q), 1L)
  expect_identical(as.character(q$Origen), "hoja")
  expect_gt(as.integer(q$Efectivas), 0L)
  expect_identical(sum(as.integer(b$avance_efectivo_variable_dia$Efectivas)), as.integer(q$Efectivas))
})

test_that("la columna sintética no llega al detalle por caso ni a la cola", {
  esc <- mu_escenario(objetivo_total = 400L)
  b <- mu_bloques(esc)
  otros <- setdiff(names(b), c("cuotas_variable", "avance_efectivo_variable_dia"))
  for (id in otros) {
    expect_false(".meta_unica" %in% names(b[[id]]), info = id)
    celdas <- unlist(lapply(b[[id]], as.character), use.names = FALSE)
    expect_false(any(celdas %in% ".meta_unica"), info = id)
  }
})

test_that("sin objetivo total no hay meta única: el bloque queda vacío", {
  esc <- mu_escenario(objetivo_total = 0L)
  b <- mu_bloques(esc)
  expect_identical(nrow(b$cuotas_variable), 0L)
  expect_identical(nrow(b$avance_efectivo_variable_dia), 0L)
  phone <- esc$datos[esc$datos$.source_role == "barrido", , drop = FALSE]
  expect_false(.monitoreo_phone_meta_unica(phone, esc$cfg))
})

test_that("con un eje declarado no aparece la meta única", {
  esc <- rms_escenario() # objetivo_total = 40 y el periodo de llegada como eje
  b <- mu_bloques(esc)
  expect_gt(nrow(b$cuotas_variable), 0L)
  expect_false(any(as.character(b$cuotas_variable$Variable) == ".meta_unica"))
  expect_false(any(as.character(b$avance_efectivo_variable_dia$Variable) == ".meta_unica"))
})

test_that("la detección exige objetivo total y ningún eje, declarado o inferido", {
  phone <- data.frame(Status = c("Completa", "No contesta"), stringsAsFactors = FALSE)
  expect_true(.monitoreo_phone_meta_unica(phone, list(objetivo_total = 400L)))
  expect_false(.monitoreo_phone_meta_unica(phone, list(objetivo_total = 0L)))
  expect_false(.monitoreo_phone_meta_unica(phone, list()))
  expect_false(.monitoreo_phone_meta_unica(phone, list(objetivo_total = 400L, control_vars = list("sexo"))))
  expect_false(.monitoreo_phone_meta_unica(
    phone, list(objetivo_total = 400L, goals = list(list(filters = list(sexo = "Mujer"), meta = 200L)))
  ))
  # Una columna conocida de la base ya es un eje aunque nadie la haya declarado.
  con_distrito <- cbind(phone, distrito = c("Lima", "Callao"), stringsAsFactors = FALSE)
  expect_false(.monitoreo_phone_meta_unica(con_distrito, list(objetivo_total = 400L)))
  expect_false(.monitoreo_phone_meta_unica(phone[0, , drop = FALSE], list(objetivo_total = 400L)))
})

test_that("el modelo del PDF con meta única trae una sola línea, sin la fila Total repetida", {
  esc <- mu_escenario(objetivo_total = 400L)
  model <- build_monitoreo_telefonico_report_model(list(data = esc$datos), esc$cfg, include_targets = TRUE)

  expect_identical(nrow(model$quotas), 1L)
  expect_identical(as.character(model$quotas$Variable), ".meta_unica")
  expect_identical(unname(unlist(model$quota_labels)), "Meta del estudio")

  hechos <- .mtpdf_report_facts(model)
  expect_true(hechos$meta_unica)
  expect_identical(hechos$quota_title, "Avance")
  expect_identical(nrow(hechos$quota_rows), 1L)
  expect_identical(hechos$quota_rows$segment, "Meta del estudio")
  expect_false(any(hechos$quota_rows$segment == "Total"))
  expect_equal(hechos$quota_target, 400)
  expect_equal(hechos$quota_actual, as.numeric(model$quotas$Efectivas))
  expect_identical(hechos$category_count, 1L)
  # El documento dibuja la tabla por grupo solo con más de un grupo: con una
  # línea no hay tabla ni fila de total que la repita.
  expect_identical(nrow(.mtav_grupos(hechos)), 1L)
})

test_that("con ejes, el título del avance nombra la variable y no hay meta única en el PDF", {
  esc <- rms_escenario()
  model <- build_monitoreo_telefonico_report_model(list(data = esc$datos), esc$cfg, include_targets = TRUE)
  hechos <- .mtpdf_report_facts(model)
  expect_false(hechos$meta_unica)
  expect_false(any(as.character(model$quotas$Variable) == ".meta_unica"))
  expect_match(hechos$quota_title, "^Avance por ")
  expect_gt(nrow(hechos$quota_rows), 1L)
})

test_that("la hoja interna de Sheets rotula la meta única y no publica la constante", {
  esc <- mu_escenario(objetivo_total = 400L)
  bloques <- .monitoreo_report_phone_blocks(esc$datos, esc$cfg$monitoreo_profile, esc$cfg)
  reportes <- list(sheets = list(list(id = "monitoreo_telefonico", blocks = bloques)))
  hoja <- .monitoreo_publication_phone_internal_progress_df(reportes)
  celdas <- unlist(lapply(hoja, as.character), use.names = FALSE)
  expect_false(any(celdas %in% ".meta_unica"))
  expect_true(any(celdas %in% "Meta del estudio"))
})
