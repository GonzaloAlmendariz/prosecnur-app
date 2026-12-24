test_that("un formulario tiene respuestas por su base, por una base sin formulario conocido o por Kobo", {
  entry <- list(id = "f1", workbook = list(), source = list())
  revisiones <- list(r1 = list(revision_id = "r1", form_id = "f1"), r2 = list(revision_id = "r2", form_id = "f2"))
  con <- function(...) list(instrument_revisions = revisiones, estudio = list(bases = list(default = list(...))))
  expect_false(xlsform_form_con_respuestas(list(), entry))
  expect_true(xlsform_form_con_respuestas(con(n_filas = 10L, instrument_revision_id = "r1"), entry))
  expect_false(xlsform_form_con_respuestas(con(n_filas = 10L, instrument_revision_id = "r2"), entry))
  expect_false(xlsform_form_con_respuestas(con(n_filas = 0L, instrument_revision_id = "r1"), entry))
  expect_true(xlsform_form_con_respuestas(con(n_filas = 10L, instrument_revision_id = ""), entry))
})

guardar_sesion <- function(sid, s) {
  for (k in c("xlsform_forms", "monitoreo_config", "analitica_config", "graficos_config", "dashboard_tablero")) session_set(sid, k, s[[k]])
}

sesion_con_usos <- function(otro = NULL) {
  libro <- function(...) list(survey = list(columns = list("type", "name", "label"), rows = lapply(c(...), function(v) list("text", v, v))))
  sid <- session_create()
  s <- session_get(sid)
  s$xlsform_forms <- list(f1 = list(id = "f1", name = "Encuesta", workbook = libro("distrito", "sexo", "p9")))
  if (!is.null(otro)) s$xlsform_forms$f2 <- list(id = "f2", name = "Otra", workbook = libro(otro))
  s$monitoreo_config <- list(territorial = list(district_var = "distrito", titulo = "sexo"), id_var = "id")
  s$analitica_config <- list(cruces = list(cruces_vars = list(list(name = "distrito"), list(name = "sexo", excluidas = list("p9")))),
                             datos = list(variable_labels = list(distrito = "Distrito")))
  s$graficos_config <- list(plan = list(slides = list(
    list(id = "p9", payload = list(titulo = "distrito")),
    list(id = "x", payload = list(grafico = list(args = list(vars = list("default$distrito", "default$sexo"))))),
    list(id = "y", payload = list(grafico = list(args = list(var = "distrito"))))
  )))
  s$dashboard_tablero <- list(cortes = list(variables = c("sexo", "distrito")), paginas = list(list(bloques = list(list(consulta = list(variables = list("distrito")))))))
  guardar_sesion(sid, s)
  sid
}

test_that("los usos se leen por su clave en cada módulo, no por coincidencia de texto", {
  sid <- sesion_con_usos()
  usos <- xlsform_usos_de(sid, "f1")$usos
  de <- function(v) Reduce(function(a, u) { if (u$variable == v) a[[u$modulo]] <- unlist(u$detalle); a }, usos, list())
  expect_equal(de("distrito"), list(
    Monitoreo = "Distrito de cada entrevista", `Analítica` = c("Variable de cruce", "Datos y etiquetas"),
    `Gráficos` = "Láminas 2 y 3", Dashboard = c("Filtro", "1 gráfico")
  ))
  expect_null(de("sexo")$Monitoreo)
  expect_length(de("p9"), 0L)
})

test_that("el código cambia en todos los módulos y vuelve con el cambio inverso", {
  sid <- sesion_con_usos()
  antes <- session_get(sid)
  r <- xlsform_usos_renombrar(sid, "f1", "distrito", "distrito_res")
  expect_equal(unlist(r$modulos), c("Monitoreo", "Analítica", "Gráficos", "Dashboard"))
  s <- session_get(sid)
  expect_equal(s$monitoreo_config$territorial$district_var, "distrito_res")
  expect_equal(s$analitica_config$cruces$cruces_vars[[1]]$name, "distrito_res")
  expect_equal(names(s$analitica_config$datos$variable_labels), "distrito_res")
  expect_equal(s$graficos_config$plan$slides[[2]]$payload$grafico$args$vars[[1]], "default$distrito_res")
  expect_equal(s$graficos_config$plan$slides[[1]]$payload$titulo, "distrito")
  expect_equal(s$dashboard_tablero$cortes$variables, c("sexo", "distrito_res"))
  xlsform_usos_renombrar(sid, "f1", "distrito", "distrito_res") # sin usos: no cambia nada
  s$xlsform_forms$f1$workbook$survey$rows[[1]][[2]] <- "distrito_res"
  guardar_sesion(sid, s)
  xlsform_usos_renombrar(sid, "f1", "distrito_res", "distrito")
  expect_equal(session_get(sid)$graficos_config, antes$graficos_config)
  expect_equal(session_get(sid)$analitica_config, antes$analitica_config)
})

test_that("un código que también tiene otro formulario no se cambia en los módulos", {
  sid <- sesion_con_usos(otro = "distrito")
  expect_equal(unlist(xlsform_usos_de(sid, "f1")$compartidas), "distrito")
  expect_error(xlsform_usos_renombrar(sid, "f1", "distrito", "d2"), "Otro formulario")
})

test_that("un documento con revisión la sube al cambiar un código, y solo si cambió", {
  sid <- sesion_con_usos()
  s <- session_get(sid)
  session_set(sid, "dashboard_tablero", c(s$dashboard_tablero, list(revision = 4L)))
  session_set(sid, "indicadores", list(revision = 2L, bases = list(default = list(indicadores = list(list(variables = list("distrito")))))))
  session_set(sid, "graficos_consolidado_draft", list(revision = 7L, config = s$graficos_config))
  revisiones <- function() vapply(c("dashboard_tablero", "indicadores", "graficos_consolidado_draft"), function(k) session_get(sid)[[k]]$revision, 0L)
  xlsform_usos_renombrar(sid, "f1", "p9", "p10") # Analítica lo guarda como opción excluida: ninguno de los tres cambia
  expect_equal(unname(revisiones()), c(4L, 2L, 7L))
  xlsform_usos_renombrar(sid, "f1", "distrito", "distrito_res")
  expect_equal(unname(revisiones()), c(5L, 3L, 8L))
  expect_equal(session_get(sid)$graficos_consolidado_draft$config$plan$slides[[3]]$payload$grafico$args$var, "distrito_res")
})
