source("setup-load-all.R")

# Una pregunta con más opciones que el tope se parte en "k de N" y cada lámina divide entre el total de la PREGUNTA
# (graficos_opciones_otra_lamina.R). Datos inventados.

.ool_n <- c(30, 20, 14, 10, 8, 6, 4, 3, 2, 1, 1, 1)   # 100 personas, 12 opciones
.ool_fixture <- function() {
  cods <- sprintf("o%02d", 1:12)
  inst <- list(
    survey = data.frame(type = c("begin_group", "select_one l", "end_group"), name = c("g", "lugar", ""),
                        label = c("Perfil", "¿Dónde vive?", ""), list_name = c("", "l", ""), stringsAsFactors = FALSE),
    choices = data.frame(list_name = "l", name = cods, label = paste("Lugar", LETTERS[1:12]), stringsAsFactors = FALSE)
  )
  df <- data.frame(lugar = rep(cods, .ool_n), stringsAsFactors = FALSE)
  sid <- session_create()
  estudio_add_base(sid, "principal", "x", "d", "xlsx", df, inst, nrow(df), ncol(df),
                   extra_meta = list(source_kind = "kobo", source_title = "Estudio inventado"))
  sid
}
.ool_plan <- function(sid) {
  plan <- .graficos_suggested_plan(sid, config = list(profile_id = .GRAFICOS_ACNUR_PERFIL))$plan
  plan$slides <- Filter(function(s) identical(s$payload$grafico$args$var, "principal$lugar"), plan$slides)
  plan
}
# El mismo plan como lo guardaban las versiones hasta la 0.11.7.
.ool_plan_guardado <- function(plan) {
  plan$slides <- lapply(plan$slides, function(s) {
    ov <- s$payload$grafico$args$overrides
    ov$excluir_opciones <- c(ov$excluir_opciones, ov$opciones_otra_lamina); ov$opciones_otra_lamina <- NULL
    s$payload$grafico$args$overrides <- ov
    s
  })
  plan
}
.ool_cifras <- function(sid, plan) {
  src <- .graficos_processing_sources(sid)
  registro <- stats::setNames(lapply(.slide_names(), function(nm) list(grafs = setdiff(.slide_slots(nm), "icono"))), .slide_names())
  slides <- .graficos_job_rebuild_slides(.graficos_calificar_refs_plan(plan, "principal"), registro, .graf_names(), list())
  out <- tempfile(fileext = ".pptx"); on.exit(unlink(out))
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = src$data_sources, instrumento = src$inst_sources, path_ppt = out, mensajes_progreso = FALSE,
    presets = .build_presets(.enriquecer_presets(.PPT_STYLE_PROFILES[[.GRAFICOS_ACNUR_PERFIL]]$presets)), plan = p_plan(slides = slides),
    template_pptx = .graficos_resolve_template_pptx(profile_id = .GRAFICOS_ACNUR_PERFIL, template_id = "acnur_16_9"), template_id = "acnur_16_9")))
  lapply(.pptx_slide_paths(out), function(p) {
    t <- xml2::xml_text(xml2::xml_find_all(xml2::read_xml(.pptx_leer_parte(out, p)), "//*[local-name()='t']"))
    as.numeric(sub("%", "", grep("^[0-9]+\\.[0-9]%$", t, value = TRUE)))
  })
}

test_that("las láminas de una pregunta partida suman 100 % entre todas, con el plan nuevo y con uno guardado", {
  skip_if_not_installed("officer")
  sid <- .ool_fixture(); on.exit(session_delete(sid), add = TRUE)
  plan <- .ool_plan(sid)
  expect_length(plan$slides, 2L)
  for (p in list(plan, .normalize_plan(.ool_plan_guardado(plan)))) {
    cifras <- .ool_cifras(sid, p)
    expect_length(cifras, 2L)
    expect_equal(sort(unlist(cifras), decreasing = TRUE), .ool_n)   # con el error, la primera decía 34.1 y no 30.0
  }
})

test_that("la migración sólo mueve las opciones de las otras páginas y es idempotente", {
  g <- function(k, excl, sub = sprintf("%d de 2", k)) list(tipo = "p_slide_1_grafico", payload = list(grafico = list(
    graficador = "p_barras_agrupadas", args = list(var = "q", overrides = list(subtitulo = sub, excluir_opciones = excl)))))
  m <- .graficos_migrar_paginas_opciones(list(g(1, c("c", "d", "88")), g(2, list("a", "b", "88"))))
  ov <- lapply(m, function(s) s$payload$grafico$args$overrides)
  expect_equal(unlist(ov[[1]]$excluir_opciones), "88")   # la sacó el analista de las dos: sigue fuera del total
  expect_equal(unlist(ov[[1]]$opciones_otra_lamina), c("c", "d"))
  expect_equal(unlist(ov[[2]]$opciones_otra_lamina), c("a", "b"))
  expect_identical(.graficos_migrar_paginas_opciones(m), m)
  # Falta la tercera lámina: sus opciones se repiten en las dos que quedan y siguen en el total de la pregunta.
  borrada <- .graficos_migrar_paginas_opciones(list(g(1, c("b", "c"), "1 de 3"), g(2, c("a", "c"), "2 de 3")))
  ob <- lapply(borrada, function(s) s$payload$grafico$args$overrides)
  expect_null(ob[[1]]$excluir_opciones)
  expect_equal(unlist(ob[[1]]$opciones_otra_lamina), c("b", "c"))
  expect_equal(unlist(ob[[2]]$opciones_otra_lamina), c("a", "c"))
  # Sin la marca de página, "Opciones a ocultar" es del analista y no se toca.
  libre <- list(g(1, c("c", "d"), sub = "Personas adultas"))
  expect_identical(.graficos_migrar_paginas_opciones(libre), libre)
  # Con par territorial, el subtítulo lleva la página entre paréntesis.
  expect_equal(.graficos_pagina_de_subtitulo("Lima Norte (2 de 3)"), list(resto = "Lima Norte", k = 2L, n = 3L))
  expect_null(.graficos_pagina_de_subtitulo("5 de 3"))
})

test_that("excluir_opciones sigue saliendo del total y opciones_otra_lamina no", {
  tab <- data.frame(Opciones = c("A", "B", "C", "Total"), n = c(50, 30, 20, 100), n_casos = c(50L, 30L, 20L, 100L))
  base <- .reporte_plan_prepare_freq_options(tab)
  sin <- .reporte_plan_filter_freq_options(base, "C")
  expect_equal(.plan_base_de_tab(tab, sin)$n, 80)
  expect_equal(.plan_sin_otra_lamina(base, list(opciones_otra_lamina = "C"))$Opciones, c("A", "B"))
  expect_equal(.plan_base_de_tab(tab, base)$n, 100)
})

test_that("una torta de una pregunta partida queda en una lámina con todas las opciones", {
  sid <- .ool_fixture(); on.exit(session_delete(sid), add = TRUE)
  s <- .graficos_aplicar_grafico_por_pregunta(.ool_plan(sid)$slides, list("principal$lugar" = "torta"))
  expect_length(s, 1L)
  expect_null(s[[1]]$payload$grafico$args$overrides$subtitulo)
  expect_null(s[[1]]$payload$grafico$args$overrides$opciones_otra_lamina)
  # Un plan ya abierto en la tarjeta trae la clave también suelta en `args`.
  s <- .graficos_aplicar_grafico_por_pregunta(.normalize_plan(.ool_plan(sid))$slides, list("principal$lugar" = "torta"))
  expect_length(s, 1L)
  expect_null(s[[1]]$payload$grafico$args$opciones_otra_lamina)
})
