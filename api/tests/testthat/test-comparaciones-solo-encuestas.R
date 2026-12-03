source("setup-load-all.R")

# ADR 0157, punto 5: toda comparación entre bases compara encuestas; la tabla de
# un grupo que se repite es parte de su encuesta, no otro público ni otra
# medición. Este test recorre a los consumidores conocidos: si uno nuevo compara
# bases, se suma aquí con su guarda.

.cse_bases <- function() {
  list(
    `2025` = list(nombre = "2025", n_filas = 300L),
    rep_servicios = list(nombre = "rep_servicios", parent_base = "2025", repeat_group = "rep_servicios",
                         link_key = "_parent_index", parent_index_key = "_index", n_filas = 800L),
    `2026` = list(nombre = "2026", n_filas = 320L)
  )
}

test_that("estudio_sin_tablas deja solo las encuestas y respeta el orden", {
  expect_identical(estudio_sin_tablas(.cse_bases(), c("2026", "rep_servicios", "2025")), c("2026", "2025"))
  expect_identical(estudio_sin_tablas(.cse_bases(), character(0)), character(0))
  expect_identical(estudio_sin_tablas(list(), c("a", "b")), c("a", "b"))
})

test_that("cada consumidor que compara bases pasa por la guarda", {
  usa <- function(fn, patron) any(grepl(patron, deparse(body(fn)), fixed = TRUE))
  # Serie armonizada (periodos) y, por ella, el reporte comparativo.
  expect_true(usa(.armz_periodos_estudio, "estudio_sin_tablas"))
  # Panel longitudinal: las mediciones son encuestas.
  expect_true(usa(.analitica_panel_load_sources, "estudio_sin_tablas"))
  expect_true(usa(.analitica_panel_load_info_sources, "estudio_sin_tablas"))
  # Emparejado de preguntas entre dos públicos.
  expect_true(usa(.graficos_emparejado, "estudio_sin_tablas"))
  # Mancuerna entre públicos: sus temas, armados o explícitos, no toman una tabla de grupo como público.
  expect_true(usa(.regla_preguntas_ind_dumbbell_bases, "dumbbell_exigir_encuestas"))
  # Gráficos adjunta a sus fuentes las tablas que declara el estudio (la guarda canónica).
  expect_true(usa(.graficos_processing_sources, "estudio_es_tabla_dependiente"))
  # Tarjetas de diferencias entre públicos: se abstienen ante un diseño que no es independiente (grupo repetido).
  expect_true(usa(.tpub_datos_base, "independiente"))
  # Aviso de panel de la ficha técnica.
  expect_true(usa(.analitica_ficha_panel_hint, "estudio_bases_principales"))
})

test_that("la serie armonizada no toma la tabla como periodo", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio <- list(bases = .cse_bases(), processing_mode = "multibase", active_base = "2025")
  .session_env[[sid]] <- s
  expect_identical(.armz_periodos_estudio(sid, list()), c("2025", "2026"))
  # Declarada a mano, la tabla llega a `.armz_preparar`, que la rechaza con E_ARMONIZADA_PERIODO_REPEAT.
  expect_identical(.armz_periodos_estudio(sid, list(armonizacion_periodos = list("2026", "rep_servicios", "2025"))),
                   c("2026", "rep_servicios", "2025"))
})

test_that("el emparejado rechaza la tabla de un repeat como público", {
  err <- tryCatch(.graficos_emparejado(list(), list(inst_sources = list()), c("2025", "rep_servicios"),
                                       bases_estudio = .cse_bases()), error = function(e) e)
  expect_s3_class(err, "error")
  expect_match(conditionMessage(err), "dos encuestas")
})

test_that("la mancuerna entre públicos no toma la tabla de un grupo como público", {
  encuesta <- data.frame(p1 = c("1", "2"))
  tabla <- structure(data.frame(srv = c("1", "2", "1")), repeat_design = list(cluster_col = "_parent_index"))
  otra <- data.frame(p1 = c("2", "2"))
  # Una encuesta y su tabla: un solo público, no hay par.
  err <- tryCatch(.dumbbell_vars_desde_fuentes(list(), list(data_sources = list(`2025` = encuesta, rep_servicios = tabla))),
                  error = function(e) e)
  expect_s3_class(err, "api_error")
  # Dos encuestas y la tabla de una: el par son las dos encuestas.
  v <- .dumbbell_vars_desde_fuentes(list(), list(data_sources = list(`2025` = encuesta, rep_servicios = tabla, `2026` = otra)))
  expect_identical(unname(unlist(v)), c("2025$*", "2026$*"))
  # La tabla declarada a mano como público se rechaza con su motivo.
  err <- tryCatch(.dumbbell_vars_desde_fuentes(list(bases = c("2025", "rep_servicios")),
                                               list(data_sources = list(`2025` = encuesta, rep_servicios = tabla))),
                  error = function(e) e)
  expect_match(conditionMessage(err), "grupo que se repite", fixed = TRUE)
})

test_that("la mancuerna rechaza un tema con refs explícitas de una encuesta y su tabla", {
  fuentes <- list(data_sources = list(`2025` = data.frame(p = "1"), rep_servicios = data.frame(q = "1")),
                  tablas_de_grupo = "rep_servicios")
  err <- tryCatch(.dumbbell_exigir_encuestas(list(T = c("2025$p", "rep_servicios$q")), fuentes), error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_match(conditionMessage(err), "grupo que se repite", fixed = TRUE)
  # La tabla que declara el estudio cuenta aunque sus datos no traigan el diseño de registros.
  expect_identical(.dumbbell_tablas_de_grupo(fuentes), "rep_servicios")
  # Dos encuestas, o temas de una sola fuente, pasan.
  expect_true(.dumbbell_exigir_encuestas(list(T = c("2025$p", "2026$p")), fuentes))
  expect_true(.dumbbell_exigir_encuestas(list(T = c("rep_servicios$q")), fuentes))
})

test_that("las fuentes reales de Gráficos dicen qué base es la tabla de un grupo", {
  testthat::skip_if_not_installed("openxlsx")
  survey <- data.frame(type = c("select_one sx", "begin_repeat", "select_one yesno", "end_repeat"),
                       name = c("sexo", "rep_items", "ok", "rep_items"), label = c("Sexo", "Servicio", "¿Le sirvió?", ""),
                       stringsAsFactors = FALSE)
  choices <- data.frame(list_name = c("yesno", "yesno", "sx", "sx"), name = c("1", "0", "1", "2"),
                        label = c("Sí", "No", "Hombre", "Mujer"), stringsAsFactors = FALSE)
  madre <- data.frame(`_index` = 1:3, `_id` = letters[1:3], sexo = c("1", "2", "1"), check.names = FALSE, stringsAsFactors = FALSE)
  hija <- data.frame(ok = c("1", "0", "1", "1"), `_parent_index` = c(1L, 1L, 2L, 3L), `_index` = 1:4,
                     check.names = FALSE, stringsAsFactors = FALSE)
  inst <- tempfile(fileext = ".xlsx"); datos <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(survey = survey, choices = choices), inst)
  openxlsx::write.xlsx(list(datos = madre, rep_items = hija), datos)
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  save_upload(sid, "xlsform", "form.xlsx", readBin(inst, "raw", file.info(inst)$size))
  save_upload(sid, "data", "respuestas.xlsx", readBin(datos, "raw", file.info(datos)$size))
  estudio_init_default_base(sid)
  src <- suppressWarnings(suppressMessages(.graficos_processing_sources(sid)))
  expect_identical(as.character(src$tablas_de_grupo), "rep_items")
  # Con una encuesta y su tabla no hay par de públicos que contrastar.
  err <- tryCatch(.dumbbell_vars_desde_fuentes(list(), src), error = function(e) e)
  expect_s3_class(err, "api_error")
})


test_that("un plan de gráficos compartido se aplica a las encuestas, no a la tabla de un grupo", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio <- list(bases = .cse_bases(), processing_mode = "multibase", active_base = "2025")
  .session_env[[sid]] <- s
  expect_identical(.graficos_target_base_names(sid), c("2025", "2026"))
})
