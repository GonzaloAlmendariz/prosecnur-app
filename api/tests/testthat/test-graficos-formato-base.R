source("setup-load-all.R")

# Fase 2 del frente "formato del informe", E4a: el texto de la base de una lámina de gráfico y su lugar son propiedades
# del formato (`presets$base$base_texto`, `presets$base$base_lugar`), no del perfil ACNUR. Sin las claves, cada perfil
# sigue como antes: Pulso "Base: N" en la ranura de abajo a la izquierda; ACNUR la base de la muestra sobre el pie, a la
# derecha.

.fb_acnur <- "acnur_kobo_cruncher_plus"

test_that("la resolución lee las claves del formato y, sin ellas, cae al comportamiento de cada perfil", {
  r <- .graficos_formato_base(list(), "")
  expect_identical(r[c("texto", "lugar")], list(texto = "corto", lugar = "abajo_izquierda"))
  expect_false(r$texto_declarado)
  r <- .graficos_formato_base(list(), "pulso_estandar")
  expect_identical(r[c("texto", "lugar")], list(texto = "corto", lugar = "abajo_izquierda"))
  r <- .graficos_formato_base(list(), .fb_acnur)
  expect_identical(r[c("texto", "lugar")], list(texto = "muestra", lugar = "pie_derecha"))

  # Las claves mandan sobre el perfil, en los dos sentidos.
  p <- list(base = list(base_texto = "muestra", base_lugar = "pie_derecha"))
  expect_identical(.graficos_formato_base(p, "")[c("texto", "lugar")], list(texto = "muestra", lugar = "pie_derecha"))
  p <- list(base = list(base_texto = "corto", base_lugar = "abajo_izquierda"))
  r <- .graficos_formato_base(p, .fb_acnur)
  expect_identical(r[c("texto", "lugar")], list(texto = "corto", lugar = "abajo_izquierda"))
  expect_true(r$texto_declarado)

  # Una sola clave: la otra sale del perfil. Un valor desconocido no se adivina: cae al perfil.
  expect_identical(.graficos_formato_base(list(base = list(base_lugar = "pie_derecha")), "")[c("texto", "lugar")],
                   list(texto = "corto", lugar = "pie_derecha"))
  expect_identical(.graficos_formato_base(list(base = list(base_texto = "otra")), .fb_acnur)$texto, "muestra")

  # Presets ya construidos (`p_presets`: `base$args`) se leen igual.
  expect_identical(.graficos_formato_base(list(base = list(args = list(base_texto = "encuestas"))), "")$texto, "encuestas")

  # El perfil ACNUR declara las dos claves explícitamente.
  base_acnur <- .PPT_STYLE_PROFILES[[.fb_acnur]]$presets$base
  expect_identical(base_acnur$base_texto, "muestra")
  expect_identical(base_acnur$base_lugar, "pie_derecha")
})

test_that("el texto corto o con encuestas pasa al formato de la ranura de base y las claves no llegan al motor", {
  pr <- .graficos_formato_base_presets(list(base = list(base_texto = "corto", base_lugar = "abajo_izquierda",
                                                         formato = "Base: %s", sufijo_auto = "encuestas")),
                                       .graficos_formato_base(list(base = list(base_texto = "corto")), .fb_acnur))
  expect_identical(pr$base$formato, "Base: %s")
  expect_identical(pr$base$sufijo_auto, "")
  expect_null(pr$base$base_texto)
  expect_null(pr$base$base_lugar)
  pr <- .graficos_formato_base_presets(list(base = list(base_texto = "encuestas")),
                                       .graficos_formato_base(list(base = list(base_texto = "encuestas")), ""))
  expect_identical(pr$base$sufijo_auto, "encuestas")
  # Sin claves, los presets quedan intactos (paridad con el formato actual de cada estudio).
  sin <- list(base = list(formato = "n = %s", sufijo_auto = "docentes"))
  expect_identical(.graficos_formato_base_presets(sin, .graficos_formato_base(sin, "")), sin)
})

# ---- En el PPT ----------------------------------------------------------------------------------------------------------

.fb_fixture <- function() {
  sid <- session_create()
  datos <- data.frame(`_index` = 1:4, satisfaccion = c("si", "si", "no", ""), obstaculo = c("lejos costo", "lejos", "", "costo"),
                      check.names = FALSE, stringsAsFactors = FALSE)
  inst <- list(
    survey = data.frame(type = c("begin_group", "select_one satisfaccion_list", "select_multiple obstaculo_list", "end_group"),
                        name = c("perfil", "satisfaccion", "obstaculo", ""),
                        label = c("Perfil", "Satisfaccion con la atencion recibida", "Obstaculos del trayecto", ""),
                        stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("satisfaccion_list", "satisfaccion_list", "obstaculo_list", "obstaculo_list"),
                         name = c("si", "no", "lejos", "costo"), label = c("Si", "No", "Queda lejos", "Cuesta mucho"),
                         stringsAsFactors = FALSE))
  estudio_add_base(sid, "default", "xls-main", "data-main", "xlsx", datos, inst, nrow(datos), ncol(datos),
                   extra_meta = list(source_kind = "kobo", source_title = "PDM"))
  sid
}

# Exporta una lámina a mano por el mismo camino del job (`.graficos_ppt_job_args` + worker) y devuelve el XML de la
# lámina. `acnur` elige el perfil; `claves` se escriben en `presets$base`.
.fb_render <- function(sid, acnur = FALSE, claves = list(), var = "satisfaccion", titulo = "Satisfacción") {
  prof <- .PPT_STYLE_PROFILES[[.fb_acnur]]
  cfg <- .graficos_default_config(NULL)
  if (acnur) {
    cfg$presets <- prof$presets; cfg$paletas <- prof$paletas; cfg$scope_rules <- prof$scope_rules
    # Sin claves es el perfil de hoy, sin las dos declaraciones nuevas.
    if (!length(claves)) cfg$presets$base[c("base_texto", "base_lugar")] <- NULL
  } else {
    cfg$scope_rules <- list(global = list(template_id = "generic_16_9", perfil_auto = FALSE))
  }
  if (length(claves)) cfg$presets$base <- utils::modifyList(cfg$presets$base %||% list(), claves)
  plan <- .normalize_plan(list(slides = list(list(id = "a1", tipo = "p_slide_1_grafico", payload = list(
    titulo = titulo, grafico = list(graficador = "p_barras_agrupadas", args = list(var = paste0("default$", var))))))))
  args <- .graficos_ppt_job_args(sid, cfg, plan, cfg$presets, .graficos_processing_sources(sid))
  args$result_path <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(do.call(graficos_job_worker_ppt, args)))
  slides <- .pptx_slide_paths(args$result_path)
  x <- NULL
  for (s in slides) {
    cand <- xml2::read_xml(.pptx_leer_parte(args$result_path, s))
    if (any(grepl(titulo, xml2::xml_text(xml2::xml_find_all(cand, "//a:t", xml2::xml_ns(cand)))))) { x <- cand; break }
  }
  x
}
.fb_textos <- function(x) trimws(xml2::xml_text(xml2::xml_find_all(x, "//a:t", xml2::xml_ns(x))))
.fb_x_de <- function(x, patron) {
  ns <- xml2::xml_ns(x)
  sp <- xml2::xml_find_all(x, sprintf("//p:sp[.//a:t[contains(., '%s')]]", patron), ns)
  if (!length(sp)) return(NA_real_)
  as.numeric(xml2::xml_attr(xml2::xml_find_first(sp[[1]], ".//a:off", ns), "x")) / 914400
}
# Caja (pulgadas) de la primera forma cuyo texto contiene `patron`: x, y, ancho y alto.
.fb_caja <- function(x, patron) {
  ns <- xml2::xml_ns(x)
  sp <- xml2::xml_find_all(x, sprintf("//p:sp[.//a:t[contains(., '%s')]]", patron), ns)
  if (!length(sp)) return(NULL)
  off <- xml2::xml_find_first(sp[[1]], ".//a:off", ns); ext <- xml2::xml_find_first(sp[[1]], ".//a:ext", ns)
  v <- function(n, a) as.numeric(xml2::xml_attr(n, a)) / 914400
  list(x = v(off, "x"), y = v(off, "y"), w = v(ext, "cx"), h = v(ext, "cy"))
}

test_that("sin claves, Pulso y ACNUR escriben la base como hoy", {
  skip_if_not_installed("officer")
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  pulso <- .fb_textos(.fb_render(sid))
  expect_true("Base: 3" %in% pulso)
  expect_false(any(grepl("muestra total", pulso)))
  acnur <- .fb_textos(.fb_render(sid, acnur = TRUE))
  expect_true("3 respuestas de la muestra total (75%)." %in% acnur)
  expect_false(any(grepl("^Base:", acnur)))
})

test_that("Pulso con la base de la muestra sobre el pie la escribe a la derecha y sin 'Base:'", {
  skip_if_not_installed("officer")
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  x <- .fb_render(sid, claves = list(base_texto = "muestra", base_lugar = "pie_derecha"))
  t <- .fb_textos(x)
  expect_true("3 respuestas de la muestra total (75%)." %in% t)
  expect_false(any(grepl("^Base:", t)))
  # La lámina nativa la escribe alineada a la derecha, encima de la línea del pie: termina donde empieza el folio.
  base <- .fb_caja(x, "muestra total")
  expect_true(identical(xml2::xml_attr(xml2::xml_find_first(x, "//p:sp[.//a:t[contains(., 'muestra total')]]//a:pPr", xml2::xml_ns(x)), "algn"), "r"))
  expect_gt(base$x + base$w, 10)                                        # llega al borde derecho del contenido
  ns <- xml2::xml_ns(x)
  folio_sp <- xml2::xml_find_first(x, "//p:sp[.//p:cNvPr[@name='Folio lamina']]", ns)
  folio_y <- as.numeric(xml2::xml_attr(xml2::xml_find_first(folio_sp, ".//a:off", ns), "y")) / 914400
  expect_lte(base$y + base$h, folio_y + 1e-6)                           # no se monta sobre el folio
})

test_that("ACNUR con texto corto en la ranura de abajo a la izquierda escribe 'Base: 3'", {
  skip_if_not_installed("officer")
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  x <- .fb_render(sid, acnur = TRUE, claves = list(base_texto = "corto", base_lugar = "abajo_izquierda"))
  t <- .fb_textos(x)
  expect_true("Base: 3" %in% t)
  expect_false(any(grepl("muestra total", t)))
  expect_lt(.fb_x_de(x, "Base: 3"), 3)
})

test_that("las combinaciones restantes también se respetan", {
  skip_if_not_installed("officer")
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  # Texto con encuestas en la ranura.
  t <- .fb_textos(.fb_render(sid, claves = list(base_texto = "encuestas")))
  expect_true("Base: 3 encuestas" %in% t)
  # La base de la muestra en la ranura de abajo a la izquierda.
  x <- .fb_render(sid, claves = list(base_texto = "muestra", base_lugar = "abajo_izquierda"))
  expect_true("3 respuestas de la muestra total (75%)." %in% .fb_textos(x))
  expect_lt(.fb_x_de(x, "muestra total"), 3)
  # El texto corto sobre el pie, a la derecha.
  x <- .fb_render(sid, acnur = TRUE, claves = list(base_texto = "corto", base_lugar = "pie_derecha"))
  expect_true("Base: 3" %in% .fb_textos(x))
  expect_gt(.fb_x_de(x, "Base: 3"), 6)
})

# Metodología (decisión del lead): en opción múltiple cualquier texto de base lleva las menciones y el aviso de que los
# porcentajes no suman 100%; no es exclusivo de "muestra".
test_that("en opción múltiple cualquier texto de base lleva las menciones", {
  skip_if_not_installed("officer")
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  multi <- "Base: 3; 4 menciones. Los porcentajes no suman 100%."
  t <- .fb_textos(.fb_render(sid, acnur = TRUE, claves = list(base_texto = "corto", base_lugar = "abajo_izquierda"),
                             var = "obstaculo", titulo = "Obstáculos"))
  expect_true(multi %in% t)
  t <- .fb_textos(.fb_render(sid, claves = list(base_texto = "corto"), var = "obstaculo", titulo = "Obstáculos"))
  expect_true(multi %in% t)
  t <- .fb_textos(.fb_render(sid, claves = list(base_texto = "encuestas"), var = "obstaculo", titulo = "Obstáculos"))
  expect_true("Base: 3 encuestas; 4 menciones. Los porcentajes no suman 100%." %in% t)
  # Sin claves, Pulso sigue como hoy.
  t <- .fb_textos(.fb_render(sid, var = "obstaculo", titulo = "Obstáculos"))
  expect_false(any(grepl("menciones", t)))
})

test_that("el plan sugerido ACNUR toma el texto y el lugar de la base del formato", {
  sid <- .fb_fixture(); on.exit(session_delete(sid), add = TRUE)
  nota_de <- function(claves = NULL) {
    cfg <- list(profile_id = .fb_acnur)
    if (!is.null(claves)) cfg$presets <- list(base = claves)
    plan <- .graficos_suggested_plan(sid, config = cfg)$plan
    g <- Filter(function(x) identical(x$payload$grafico$args$var, "satisfaccion") ||
                  identical(x$payload$grafico$args$var, "default$satisfaccion"), plan$slides)[[1]]
    g$payload$grafico$args$overrides
  }
  hoy <- nota_de()
  expect_identical(hoy$nota_pie, "3 respuestas de la muestra total (75%).")
  expect_null(hoy$pos_nota_pie)
  corto <- nota_de(list(base_texto = "corto", base_lugar = "abajo_izquierda"))
  expect_identical(corto$nota_pie, "Base: 3")
  expect_identical(corto$pos_nota_pie, "izquierda")
})

test_that("barras horizontales y nube de palabras respetan el lugar de la nota al pie", {
  df <- data.frame(categoria = c("A", "B", "C"), valor = c(.5, .3, .2), pct = c(.5, .3, .2), label = c("50%", "30%", "20%"),
                   fill = c("#000000", "#111111", "#222222"), stringsAsFactors = FALSE)
  hj <- function(p) ggplot2::calc_element("plot.caption", ggplot2::theme_get() + p$theme)$hjust
  expect_identical(hj(.graficar_categoricas_horizontal(df, nota = "Base: 3")), 1)
  expect_identical(hj(.graficar_categoricas_horizontal(df, nota = "Base: 3", pos_nota = "izquierda")), 0)
  expect_identical(.graficos_hjust_nota("centro"), 0.5)
  expect_identical(.graficos_hjust_nota(c("izquierda", "derecha", "centro")), 0)   # nube: su respaldo sigue a la izquierda
})

test_that("los graficadores con nota al pie propia la ponen donde pide pos_nota_pie (derecha por defecto)", {
  skip_if_not_installed("ggplot2")
  hjust_de <- function(p) ggplot2::calc_element("plot.caption", ggplot2::theme_get() + p$theme)$hjust
  rank <- data.frame(opcion = c("Transporte", "Salud", "Trabajo"), pct = c(52, 61, 38), stringsAsFactors = FALSE)
  expect_identical(hjust_de(graficar_lollipop(rank, "opcion", "pct", nota_pie = "Base: 3")), 1)
  expect_identical(hjust_de(graficar_lollipop(rank, "opcion", "pct", nota_pie = "Base: 3", pos_nota_pie = "izquierda")), 0)
  likert <- data.frame(item = c("Trato", "Espera"), a = c(3, 11), b = c(6, 18), c = c(12, 21), d = c(44, 33), e = c(35, 17))
  p <- graficar_barras_divergentes(data = likert, var_categoria = "item", cols_porcentaje = c("a", "b", "c", "d", "e"),
                                   n_negativas = 2, nota_pie = "Base: 2", pos_nota_pie = "izquierda")
  expect_identical(hjust_de(p), 0)
  for (f in c("graficar_dumbbell", "graficar_puntos_comparativos", "graficar_serie_temporal", "graficar_barras_divergentes",
              "graficar_lollipop")) {
    expect_identical(formals(get(f))$pos_nota_pie, "derecha", info = f)
  }
  expect_identical(formals(.serie_recetario)$pos_nota_pie, "derecha")
})
