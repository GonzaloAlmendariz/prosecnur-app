# Quien rechazó por teléfono o en la encuesta no entra en la siguiente carga de correo (collection_mail_rechazos.R).
# Datos sintéticos, sin red.

.rch_perfil <- list(family = "acreditacion", key_rules = list(
  universe_fields = list("Código personal", "Correo", "CodPulso"), automatic_detection = TRUE))

# Tres personas en el universo; la hoja de llamadas solo trae el código personal y el teléfono, y la lista de correo
# solo CodPulso y correo: el universo es el puente.
.rch_datos <- function(estados = c("Rechazo", "No contesta", "Rechazo")) {
  u <- data.frame(CodPulso = c("E1", "E2", "E3"), Correo = c("a@x.pe", "b@x.pe", "c@x.pe"),
                  `Código personal` = c("AAAA1", "BBBB2", "CCCC3"), Celular = "999000111", Status = "",
                  .source_role = "universo", dim_actor = "Egresados", check.names = FALSE, stringsAsFactors = FALSE)
  ll <- u; ll$CodPulso <- ""; ll$Correo <- ""; ll$.source_role <- "barrido"; ll$Status <- estados
  rbind(u, ll)
}

.rch_store <- function() list(rows = data.frame(CodPulso = c("E1", "E2", "E3"), Correo = c("a@x.pe", "b@x.pe", "c@x.pe"), stringsAsFactors = FALSE),
                              mapping = list(email_column = "Correo"))

.rch_rollup <- function(cuentan = character(0)) function(data, profile, ...) data.frame(
  actor = "Egresados", case_key = c("codigo:AAAA1", "codigo:BBBB2", "codigo:CCCC3"),
  advancement = ifelse(c("codigo:AAAA1", "codigo:BBBB2", "codigo:CCCC3") %in% cuentan, "effective", "pending"),
  counts_in_advance = c("codigo:AAAA1", "codigo:BBBB2", "codigo:CCCC3") %in% cuentan, stringsAsFactors = FALSE)

test_that("el rechazo de la hoja de llamadas se cruza con la lista de correo por el universo, no por el teléfono", {
  local_mocked_bindings(.monitoreo_acreditacion_case_rollup_df = .rch_rollup(),
                        .monitoreo_apply_source_metadata_to_data = function(data, sources) data)
  s <- list(id = "rch1", monitoreo_config = list(monitoreo_profile = .rch_perfil), monitoreo_snapshot = list(data = .rch_datos()))
  camp <- list(campaign_id = "egresados", actor = "Egresados")
  # Las tres comparten el mismo celular: solo salen las dos que rechazaron.
  expect_setequal(.cmail_rechazaron_segun_monitoreo(s, camp, .rch_store()), c("a@x.pe", "c@x.pe"))
  # Otro público no se toca.
  s$id <- "rch2"
  expect_length(.cmail_rechazaron_segun_monitoreo(s, list(campaign_id = "docentes", actor = "Docentes"), .rch_store()), 0L)
})

test_that("quien rechazó y después respondió no cuenta como rechazo", {
  local_mocked_bindings(.monitoreo_acreditacion_case_rollup_df = .rch_rollup("codigo:CCCC3"),
                        .monitoreo_apply_source_metadata_to_data = function(data, sources) data)
  s <- list(id = "rch3", monitoreo_config = list(monitoreo_profile = .rch_perfil), monitoreo_snapshot = list(data = .rch_datos()))
  expect_identical(.cmail_rechazaron_segun_monitoreo(s, list(campaign_id = "egresados", actor = "Egresados"), .rch_store()), "a@x.pe")
})
