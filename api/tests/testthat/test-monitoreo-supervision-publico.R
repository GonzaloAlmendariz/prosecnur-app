# Supervisión del multiactor por público (decisión de Gonzalo, 2026-12-11):
# cada ronda sale de las efectivas de un público telefónico y queda atada a la
# telefónica de ese público. Fixture sintético: públicos "Estudiantes" y
# "Docentes", códigos EST-0xx y DOC-0xx y operadores "Op-0N" inventados.

mxs_escenario <- function() {
  mkb <- function(pref, n) data.frame(
    CodPulso = sprintf("%s-%03d", pref, seq_len(n)),
    Responsable = rep(c("Op-01", "Op-02"), length.out = n),
    Status = rep(c("Efectivo", "Efectivo", "No contesta"), length.out = n),
    Intentos = "1", Fecha = "10/06/2026", check.names = FALSE, stringsAsFactors = FALSE)
  mkr <- function(cods) data.frame(
    start = "2026-06-10T10:00:00.000-05:00", end = "2026-06-10T10:20:00.000-05:00",
    CodPulso = cods, response_status = "completed", check.names = FALSE, stringsAsFactors = FALSE)
  be <- mkb("EST", 9)
  bd <- mkb("DOC", 6)
  # EST-001: la hoja dice Efectivo, pero no hay envío de la plataforma (caso de la hoja sin envío).
  re <- mkr(setdiff(be$CodPulso[be$Status == "Efectivo"], "EST-001"))
  rd <- mkr(bd$CodPulso[bd$Status == "Efectivo"])
  mk <- function(id, rol, kind, actor) list(
    id = id, kind = kind, label = id, enabled = TRUE, role = rol, integration_mode = "connected_read",
    dimensions = list(actor = actor, channel = "Telefónico"),
    sheet_binding = list(spreadsheet_id = paste0("fx_", id), sheet_name = "Hoja", header_row = 1L))
  fuentes <- monitoreo_normalize_sources(list(
    mk("b_est", "barrido", "google_sheets", "Estudiantes"), mk("r_est", "respuestas", "kobo", "Estudiantes"),
    mk("b_doc", "barrido", "google_sheets", "Docentes"), mk("r_doc", "respuestas", "kobo", "Docentes")))
  src <- function(id) Filter(function(f) identical(f$id, id), fuentes)[[1]]
  datos <- .monitoreo_bind_rows(list(
    .monitoreo_add_source_columns(be, src("b_est")), .monitoreo_add_source_columns(re, src("r_est")),
    .monitoreo_add_source_columns(bd, src("b_doc")), .monitoreo_add_source_columns(rd, src("r_doc"))))
  attr(datos, "monitoreo_sources") <- fuentes
  spec <- list(monitoreo_profile = list(
    family = "acreditacion", variant = "multi_actor", status = "active", route_selected = TRUE,
    units = list(list(id = "estudiantes", actor = "Estudiantes", phone = list(enabled = TRUE)),
                 list(id = "docentes", actor = "Docentes", phone = list(enabled = TRUE)),
                 list(id = "egresados", actor = "Egresados")),
    key_rules = list(universe_fields = list("CodPulso"), response_fields = list("CodPulso"),
                     use_name_fallback = FALSE, automatic_detection = TRUE)))
  list(datos = datos, cfg = monitoreo_normalize_config(spec, datos))
}

mxs_ctx <- function(e = mxs_escenario()) {
  corte <- .monitoreo_supervision_corte("", "", e$datos, e$cfg)
  list(s = list(), cfg = e$cfg, base = corte$base, externos = corte$externos, avisos = corte$avisos,
       truncado = FALSE, rondas = list())
}

test_that("el multiactor publica la base de supervisión con el público y los casos de la hoja con el suyo", {
  e <- mxs_escenario()
  perfil <- e$cfg$monitoreo_profile
  bloques <- .monitoreo_report_phone_blocks(.monitoreo_report_phone_scope_data(e$datos, perfil, e$cfg), perfil, e$cfg)
  ids <- vapply(bloques, function(b) b$id, "")
  expect_true(all(c("supervision_base", "discrepancias_telefonicas", "supervision_rondas") %in% ids))
  base <- bloques[[match("supervision_base", ids)]]$rows
  expect_setequal(unique(vapply(base, function(r) r$`Categoría`, "")), c("Estudiantes", "Docentes"))
  disc <- bloques[[match("discrepancias_telefonicas", ids)]]
  expect_true("Público" %in% unlist(disc$columns))
  fila <- Find(function(r) identical(r$CodPulso, "EST-001"), disc$rows)
  expect_identical(fila$Sentido, "hoja_sin_kobo")
  expect_identical(fila$`Público`, "Estudiantes")
})

test_that("el telefónico no cambia: sus discrepancias no llevan Público", {
  bloques <- list(list(id = "otra", rows = list(list(CodPulso = "A")), columns = list("CodPulso")))
  expect_identical(.monitoreo_supervision_publico_en_discrepancias(bloques, "A", "X"), bloques)
})

test_that("una llave con dos públicos distintos no se atribuye a ninguno", {
  b <- list(list(id = "discrepancias_telefonicas", columns = list("CodPulso"),
                 rows = list(list(CodPulso = "K-1"), list(CodPulso = "K-2"))))
  out <- .monitoreo_supervision_publico_en_discrepancias(b, c("K-1", "K-1", "K-2"), c("A", "B", "A"))
  expect_identical(vapply(out[[1]]$rows, function(r) r$`Público`, ""), c("", "A"))
})

test_that("el público se pide por id, actor o rótulo; con dos públicos telefónicos es obligatorio", {
  cfg <- mxs_escenario()$cfg
  expect_identical(.monitoreo_supervision_publico_pedido(cfg, "docentes")$actor, "Docentes")
  expect_identical(.monitoreo_supervision_publico_pedido(cfg, "Estudiantes")$actor, "Estudiantes")
  expect_error(.monitoreo_supervision_publico_pedido(cfg, NULL), "Elige el público")
  # Egresados no tiene canal telefónico.
  expect_error(.monitoreo_supervision_publico_pedido(cfg, "egresados"), "no es un público con canal telefónico")
  # Un solo público telefónico: se toma sin pedirlo. En el telefónico no aplica.
  uno <- cfg
  uno$monitoreo_profile$units <- uno$monitoreo_profile$units[1]
  expect_identical(.monitoreo_supervision_publico_pedido(uno, "")$actor, "Estudiantes")
  expect_null(.monitoreo_supervision_publico_pedido(list(monitoreo_profile = list(family = "telefonico")), "x"))
})

test_that("cada ronda sale de un solo público y numera entre todas", {
  ctx <- mxs_ctx()
  doc <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, "docentes"))
  expect_true(nrow(doc$base) > 0L)
  expect_true(all(doc$base[["Categoría"]] == "Docentes"))
  r1 <- .monitoreo_supervision_ronda_nueva(doc$base, doc$rondas, doc$cfg, porcentaje = 100, externos = doc$externos,
                                           numero = length(doc$rondas_todas) + 1L)
  r1$publico <- "Docentes"
  expect_identical(r1$numero, 1L)
  expect_true(all(grepl("^DOC-?", r1$casos$CodPulso)))
  ctx$rondas <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(r1)))
  est <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, "estudiantes"))
  # Las rondas de Docentes no cuentan para el universo de Estudiantes, pero sí para el número.
  expect_length(est$rondas, 0L)
  r2 <- .monitoreo_supervision_ronda_nueva(est$base, est$rondas, est$cfg, porcentaje = 100, externos = est$externos,
                                           numero = length(est$rondas_todas) + 1L)
  expect_identical(r2$numero, 2L)
  expect_true(all(grepl("^EST-?", r2$casos$CodPulso)))
  # El caso de la hoja sin envío entra como sospechoso en la ronda de su público.
  expect_true("EST-001" %in% r2$casos$CodPulso)
  r2$publico <- "Estudiantes"
  g <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(r1, r2)))
  expect_identical(vapply(g, function(r) r$publico, ""), c("Docentes", "Estudiantes"))
  df <- .monitoreo_supervision_rondas_df(g)
  expect_identical(df[["Público"]], c("Docentes", "Estudiantes"))
  expect_true("Público" %in% names(.monitoreo_supervision_rondas_df(list())))
})

test_that("la ronda se ata a la telefónica de su público solo si es una", {
  pub <- list(id = "docentes", actor = "Docentes", clave = .monitoreo_nombre_clave("Docentes"))
  camp <- function(id, publico, archived = FALSE) list(id = id, tipo = "telefonica", archived = archived, relacion = list(publico = publico))
  local_mocked_bindings(.mcamp_list = function(s) list(campaigns = list(
    camp("telefonica.doc", "docentes"), camp("telefonica.vieja", "docentes", archived = TRUE),
    camp("telefonica.est", "estudiantes"), list(id = "correo.1", tipo = "correo", relacion = list(publico = "docentes")))))
  expect_identical(.monitoreo_supervision_campana_del_publico(list(), pub), "telefonica.doc")
  local_mocked_bindings(.mcamp_list = function(s) list(campaigns = list(
    camp("telefonica.a", "docentes"), camp("telefonica.b", "docentes"))))
  expect_identical(.monitoreo_supervision_campana_del_publico(list(), pub), "")
  expect_identical(.monitoreo_supervision_campana_del_publico(list(), NULL), "")
})

test_that("guardar tal cual la Ronda 1 sin guardar del multiactor deja solo los casos del público", {
  ctx <- mxs_ctx()
  cfg <- ctx$cfg
  cfg$supervision_n <- 6L
  est <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(cfg, "estudiantes"))
  virtual <- .monitoreo_supervision_ronda_nueva(est$base_todas, list(), cfg, tal_cual = TRUE)
  ronda <- .monitoreo_supervision_virtual_del_publico(virtual, est$publico, est$base)
  esperados <- virtual$casos$CodPulso[virtual$casos[["Categoría"]] == "Estudiantes"]
  expect_identical(ronda$casos$CodPulso, esperados)
  expect_identical(ronda$casos$N, seq_along(esperados))
  expect_identical(ronda$universo, nrow(est$base))
  expect_identical(sum(ronda$reparto$Efectivas), nrow(est$base))
  expect_identical(sum(ronda$reparto$Casos), length(esperados))
  vacia <- virtual
  vacia$casos <- vacia$casos[0, , drop = FALSE]
  expect_error(.monitoreo_supervision_virtual_del_publico(vacia, est$publico, est$base), "no trae casos de Estudiantes")
})

test_that("el canal telefónico se reconoce como en el frente: Telefónico, Teléfono o Telefónica", {
  expect_true(all(vapply(c("Telefónico", "Teléfono", "telefonica", "TELEFONO"), .monitoreo_source_channel_is_phone, logical(1))))
  expect_false(any(vapply(c("Correo", "", "Presencial"), .monitoreo_source_channel_is_phone, logical(1))))
})

test_that("la base del multiactor lleva solo las efectivas del canal telefónico", {
  e <- mxs_escenario()
  # Una respuesta por correo de Estudiantes: no se vuelve a llamar.
  correo <- list(id = "r_correo", kind = "surveymonkey", label = "Encuesta en línea", enabled = TRUE, role = "respuestas",
                 integration_mode = "connected_read", dimensions = list(actor = "Estudiantes", channel = "Correo"),
                 sheet_binding = list(spreadsheet_id = "", sheet_name = "", header_row = 1L))
  fuentes <- monitoreo_normalize_sources(c(attr(e$datos, "monitoreo_sources"), list(correo)))
  fila <- data.frame(start = "2026-06-11T10:00:00.000-05:00", end = "2026-06-11T10:20:00.000-05:00", CodPulso = "EST-003",
                     response_status = "completed", check.names = FALSE, stringsAsFactors = FALSE)
  datos <- .monitoreo_bind_rows(list(e$datos, .monitoreo_add_source_columns(fila, fuentes[[length(fuentes)]])))
  attr(datos, "monitoreo_sources") <- fuentes
  perfil <- e$cfg$monitoreo_profile
  bloques <- .monitoreo_report_phone_blocks(.monitoreo_report_phone_scope_data(datos, perfil, e$cfg), perfil, e$cfg)
  ids <- vapply(bloques, function(b) b$id, "")
  base <- vapply(bloques[[match("supervision_base", ids)]]$rows, function(r) r$CodPulso, "")
  expect_false(any(.monitoreo_nombre_clave(base) == .monitoreo_nombre_clave("EST-003")))
  expect_true(any(.monitoreo_nombre_clave(base) == .monitoreo_nombre_clave("EST-002")))
})

test_that("la base marca fila a fila las efectivas que ninguna ronda guardada tuvo en su universo", {
  e <- mxs_escenario()
  perfil <- e$cfg$monitoreo_profile
  scope <- .monitoreo_report_phone_scope_data(e$datos, perfil, e$cfg)
  sin_rondas <- .monitoreo_report_phone_blocks(scope, perfil, e$cfg)
  base0 <- Find(function(b) identical(b$id, "supervision_base"), sin_rondas)$rows
  expect_true(all(vapply(base0, function(r) r$`Sin ronda`, "") == ""))
  ctx <- mxs_ctx(e)
  doc <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, "docentes"))
  r1 <- .monitoreo_supervision_ronda_nueva(doc$base, list(), doc$cfg, porcentaje = 1, externos = doc$externos[0, , drop = FALSE])
  r1$publico <- "Docentes"
  cfg <- e$cfg
  cfg$monitoreo_profile$supervision_rondas <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(r1)))
  con_ronda <- .monitoreo_report_phone_blocks(scope, cfg$monitoreo_profile, cfg)
  base1 <- Find(function(b) identical(b$id, "supervision_base"), con_ronda)$rows
  sin <- vapply(base1, function(r) r$`Sin ronda`, "")
  cat <- vapply(base1, function(r) r$`Categoría`, "")
  # Todo Docentes estuvo en el universo de la Ronda 1 (aunque solo salió un caso); Estudiantes sigue nueva.
  expect_true(all(sin[cat == "Docentes"] == "No"))
  expect_true(all(sin[cat == "Estudiantes"] == "Sí"))
})

test_that("la hoja de supervisión del estudio, sin público, entra al alcance telefónico del multiactor", {
  e <- mxs_escenario()
  hoja <- list(id = "sup", kind = "google_sheets", label = "Hoja de supervisión", enabled = TRUE, role = "supervision",
               integration_mode = "connected_read", dimensions = list(),
               sheet_binding = list(spreadsheet_id = "fx_sup", sheet_name = "Ronda 1", header_row = 1L))
  fuentes <- monitoreo_normalize_sources(c(attr(e$datos, "monitoreo_sources"), list(hoja)))
  fila <- data.frame(`Código PULSO` = "EST-002", `Status final` = "Efectivo", check.names = FALSE, stringsAsFactors = FALSE)
  datos <- .monitoreo_bind_rows(list(e$datos, .monitoreo_add_source_columns(fila, fuentes[[length(fuentes)]])))
  attr(datos, "monitoreo_sources") <- fuentes
  scope <- .monitoreo_report_phone_scope_data(datos, e$cfg$monitoreo_profile, e$cfg)
  expect_identical(sum(.monitoreo_report_role_mask(scope, .MONITOREO_SUPERVISION_ROL)), 1L)
})

test_that("un caso marcado de otro público no impide la ronda del público elegido", {
  ctx <- mxs_ctx()
  est <- .monitoreo_supervision_ctx_publico(ctx, .monitoreo_supervision_publico_pedido(ctx$cfg, "estudiantes"))
  doc_cod <- ctx$base$CodPulso[ctx$base[["Categoría"]] == "Docentes"][[1]]
  est_cod <- est$base$CodPulso[[2]]
  marcados <- .monitoreo_supervision_marcados_del_publico(est, c(doc_cod, est_cod, "NO-EXISTE"))
  # El de Docentes sale; el desconocido se queda para que la selección avise.
  expect_identical(marcados, c(est_cod, "NO-EXISTE"))
  r <- .monitoreo_supervision_ronda_nueva(est$base, est$rondas, est$cfg, porcentaje = 10, externos = est$externos,
                                          marcados = .monitoreo_supervision_marcados_del_publico(est, c(doc_cod, est_cod)),
                                          numero = 1L)
  expect_true(est_cod %in% r$casos$CodPulso)
  expect_false(doc_cod %in% r$casos$CodPulso)
  # Sin el filtro, el marcado de Docentes hace fallar la ronda de Estudiantes.
  expect_error(.monitoreo_supervision_ronda_nueva(est$base, est$rondas, est$cfg, porcentaje = 10, externos = est$externos,
                                                  marcados = c(doc_cod, est_cod), numero = 1L))
  # Sin público (telefónico), los marcados pasan tal cual.
  expect_identical(.monitoreo_supervision_marcados_del_publico(ctx, c(doc_cod, "X")), c(doc_cod, "X"))
})
