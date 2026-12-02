source("setup-load-all.R")

# Checklist graficos-acnur-lamina-a-lamina 2026-12-02: láminas armadas a mano con el perfil ACNUR.

.am_perfil <- function() .PPT_STYLE_PROFILES$acnur_kobo_cruncher_plus

# Ítem 4. El perfil declara las columnas en un solo azul con una lista sin nombres (por posición). El suelo de fábrica
# traía diez colores con claves genéricas (`Categoria_1`…) y `modifyList` descarta los elementos sin nombre: al render
# llegaban los diez de fábrica, no coincidían con ninguna categoría y la columna mayor salía en azul marino y el resto en
# gris azulado de Pulso. El test anterior leía el preset del perfil, no lo que llegaba al graficador.
test_that("barras categóricas con el perfil ACNUR llegan al graficador en un solo azul", {
  pr <- .enriquecer_presets(.am_perfil()$presets)
  azul <- .ACNUR_PPT_COLORS$blue
  expect_true(all(toupper(unlist(pr$barras_categoricas$colores_categorias)) == toupper(azul)))
  d <- data.frame(cat = c("Combi o bus", "Taxi", "A pie", "Otros"), p = c(.49, .27, .12, .12), stringsAsFactors = FALSE)
  g <- graficar_barras_categoricas(d, "cat", "p", orientacion = "vertical", colores_categorias = pr$barras_categoricas$colores_categorias)
  fill <- attr(g, "pulso_barras_categoricas_data")$fill
  expect_true(all(toupper(fill) == toupper(azul)))
})

test_that("sin colores del proyecto las columnas siguen con el realce de la marca", {
  pr <- .enriquecer_presets(list())
  d <- data.frame(cat = c("A", "B", "C"), p = c(.5, .3, .2), stringsAsFactors = FALSE)
  g <- graficar_barras_categoricas(d, "cat", "p", orientacion = "vertical", colores_categorias = pr$barras_categoricas$colores_categorias)
  cats <- .std_paleta("categorias")
  expect_identical(attr(g, "pulso_barras_categoricas_data")$fill, c(cats$mayor, cats$resto, cats$resto))
})

# Ítems 2 y 3. La lámina a mano escribía "Base: 4 encuestas" en la ranura de base, abajo a la izquierda y bajo el logo de
# Pulso; el informe de la plantilla escribe "3 respuestas de la muestra total (75%)." dentro del gráfico, a la derecha.
.am_fixture <- function() {
  sid <- session_create()
  datos <- data.frame(`_index` = 1:4, satisfaccion = c("si", "si", "no", ""), check.names = FALSE, stringsAsFactors = FALSE)
  inst <- list(
    survey = data.frame(type = c("begin_group", "select_one satisfaccion_list", "end_group"),
                        name = c("perfil", "satisfaccion", ""), label = c("Perfil", "Satisfaccion con la atencion recibida", ""),
                        stringsAsFactors = FALSE),
    choices = data.frame(list_name = "satisfaccion_list", name = c("si", "no"), label = c("Si", "No"), stringsAsFactors = FALSE))
  estudio_add_base(sid, "principal", "xls-main", "data-main", "xlsx", datos, inst, nrow(datos), ncol(datos),
                   extra_meta = list(source_kind = "kobo", source_title = "PDM"))
  sid
}
.am_lamina <- function(payload_extra = list(), args_extra = list()) {
  list(id = "a1", tipo = "p_slide_1_grafico", payload = c(list(titulo = "Satisfacción",
    grafico = list(graficador = "p_barras_agrupadas", args = c(list(var = "principal$satisfaccion"), args_extra))), payload_extra))
}
.am_nota <- function(s) .graficos_scalar_chr(s$payload$grafico$args$overrides$nota_pie, "")

test_that("la lámina a mano lleva la base del informe ACNUR, de la misma función y dentro del gráfico", {
  sid <- .am_fixture(); on.exit(session_delete(sid), add = TRUE)
  s <- .graficos_acnur_base_lamina(sid, .am_lamina(), .GRAFICOS_ACNUR_PERFIL, "principal")
  expect_identical(.am_nota(s), "3 respuestas de la muestra total (75%).")
  expect_true(isTRUE(s$payload$meta$suppress_base_placeholder))   # sin la ranura de base de abajo a la izquierda
  # El mismo texto que pone el informe de la plantilla para esa pregunta.
  plantilla <- .graficos_suggested_plan(sid, config = list(profile_id = .GRAFICOS_ACNUR_PERFIL))$plan
  g <- Filter(function(x) identical(x$payload$grafico$args$var, "principal$satisfaccion"), plantilla$slides)[[1]]
  expect_identical(.am_nota(s), .graficos_scalar_chr(g$payload$grafico$args$overrides$nota_pie, ""))
})

test_that("una base escrita, un cruce, un filtro u otro perfil dejan la lámina como estaba", {
  sid <- .am_fixture(); on.exit(session_delete(sid), add = TRUE)
  for (l in list(.am_lamina(list(base = "Base: estudiantes")), .am_lamina(args_extra = list(cruces = "principal$sexo")),
                 .am_lamina(args_extra = list(filtros = list(list(var = "x", valores = "1")))))) {
    expect_identical(.graficos_acnur_base_lamina(sid, l, .GRAFICOS_ACNUR_PERFIL, "principal"), l)
  }
  expect_identical(.graficos_acnur_base_lamina(sid, .am_lamina(), "", "principal"), .am_lamina())
  expect_identical(.graficos_acnur_base_lamina(sid, .am_lamina(), "pulso_estandar", "principal"), .am_lamina())
})

test_that("en el PPT con la plantilla ACNUR la base va a la derecha, lejos del logo del pie", {
  skip_if_not_installed("officer")
  sid <- .am_fixture(); on.exit(session_delete(sid), add = TRUE)
  plantilla <- .graficos_resolve_template_pptx(profile_id = .GRAFICOS_ACNUR_PERFIL, template_id = "acnur_16_9")
  skip_if_not(nzchar(plantilla %||% "") && file.exists(plantilla), "sin la plantilla ACNUR")
  plan <- .graficos_acnur_base_plan(sid, list(slides = list(.am_lamina())), .GRAFICOS_ACNUR_PERFIL, "principal")
  fuentes <- .graficos_processing_sources(sid)
  registro <- stats::setNames(lapply(.slide_names(), function(nm) list(grafs = setdiff(.slide_slots(nm), "icono"))), .slide_names())
  slides <- .graficos_job_rebuild_slides(.graficos_calificar_refs_plan(plan, "principal"), registro, .graf_names(), list())
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = fuentes$data_sources, instrumento = fuentes$inst_sources, path_ppt = out, mensajes_progreso = FALSE,
    presets = .build_presets(.enriquecer_presets(.am_perfil()$presets)), plan = p_plan(slides = slides),
    template_pptx = plantilla, template_id = "acnur_16_9")))
  x <- xml2::read_xml(.pptx_leer_parte(out, .pptx_slide_paths(out)[[1]]))
  ns <- xml2::xml_ns(x)
  textos <- xml2::xml_text(xml2::xml_find_all(x, "//a:t", ns))
  expect_false(any(grepl("^Base:", trimws(textos))))
  sp <- xml2::xml_find_all(x, "//p:sp[.//a:t[contains(., 'muestra total')]]", ns)
  expect_length(sp, 1L)
  x_base <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp[[1]], ".//a:off", ns), "x")) / 914400
  logo <- xml2::xml_find_first(x, "//p:pic[.//p:cNvPr[contains(@name, 'footer logo')]]", ns)
  logo_der <- (as.numeric(xml2::xml_attr(xml2::xml_find_first(logo, ".//a:off", ns), "x")) +
                 as.numeric(xml2::xml_attr(xml2::xml_find_first(logo, ".//a:ext", ns), "cx"))) / 914400
  expect_gt(x_base, logo_der + 1)
})

# Ítem 8. Insertadas a mano desde "Estructura del informe", la ficha salía con el título coral y la tabla estirada
# sobre el pie, y el índice con las bombillas de Pulso. Toman el estilo de las mismas funciones que el informe ACNUR.
test_that("ficha técnica e índice a mano toman el estilo ACNUR del informe de la plantilla", {
  filas <- list(list(criterio = "Población", detalle = "Personas atendidas"), list(criterio = "Muestra", detalle = "617 encuestas"))
  ficha <- list(id = "f", tipo = "p_slide_tabla_tecnica", payload = list(titulo = "Ficha técnica", filas = filas, pie = ""))
  f <- .graficos_acnur_base_lamina("sid", ficha, .GRAFICOS_ACNUR_PERFIL)
  expect_identical(f$payload$estilo, .graficos_acnur_estilo_ficha(filas))
  expect_identical(f$payload$estilo$title_color, "#0072BC")
  expect_length(f$payload$estilo$row_heights, 2L)                    # filas a su medida, no estiradas hasta el pie
  seccion <- list(id = "s", tipo = "p_slide_seccion", payload = list(titulo = "Acceso al Espacio de Protección"))
  indice <- list(id = "i", tipo = "p_slide_indice", payload = list())
  i <- .graficos_acnur_base_plan("sid", list(slides = list(indice, seccion)), .GRAFICOS_ACNUR_PERFIL)$slides[[1]]
  expect_true(isTRUE(i$payload$estilo$acnur_two_column_index))
  expect_identical(i$payload$secciones, "Acceso al Espacio de Protección")
  # Un estilo propio, otro perfil o un índice sin capítulos no se tocan.
  propio <- ficha; propio$payload$estilo <- list(title_color = "#000000")
  expect_identical(.graficos_acnur_base_lamina("sid", propio, .GRAFICOS_ACNUR_PERFIL), propio)
  expect_identical(.graficos_acnur_base_lamina("sid", ficha, ""), ficha)
  expect_null(.graficos_acnur_base_plan("sid", list(slides = list(indice)), .GRAFICOS_ACNUR_PERFIL)$slides[[1]]$payload$estilo)
})
