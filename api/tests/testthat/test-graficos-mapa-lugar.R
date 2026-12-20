source("setup-load-all.R")

# Los dos mapas de Gráficos sobre la pregunta de lugar del estudio (graficos_mapa_lugar.R, graficos_mapa_cartografia.R,
# graficos_mapa_resultado_lugar.R, graficos_plan_mapa_lugar.R, dashboard_tablero_geo_estudio.R). Datos sintéticos.

.ml_lugar <- function(nivel = "distrito", ubigeos = c("150101", "150122", "070101", ""), etiquetas = c("Cercado de Lima", "Miraflores", "Callao", "Extranjero")) {
  inst <- list(survey = data.frame(name = c("sat", "dist"), type = c("select_one s", "select_one d"), label = c("Satisfacción", "Distrito"),
                                   pulso_lugar = c("", nivel), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("s", 5), rep("d", length(ubigeos))), name = c(as.character(1:5), as.character(seq_along(ubigeos))),
                                    label = c("Muy insatisfecho", "Insatisfecho", "Ni uno ni otro", "Satisfecho", "Muy satisfecho", etiquetas),
                                    ubigeo = c(rep("", 5), ubigeos), stringsAsFactors = FALSE), orders_list = NULL)
  inst
}

test_that("los departamentos escritos para la ficha del gráfico son los del catálogo del INEI", {
  d <- .tablero_geo_nombres("departamento")
  d <- unique(d[nchar(d$ubigeo) == 2L, c("ubigeo", "nombre")])
  expect_setequal(names(.MAPA_DEPARTAMENTOS), d$ubigeo)
  expect_identical(unname(.MAPA_DEPARTAMENTOS[d$ubigeo]), .mapa_nombre_lugar(d$nombre))
})

test_that("la clave de cada ubigeo se corta al nivel del mapa y el recorte automático sigue a los datos", {
  lima <- .mapa_cartografia_nivel("distrito", "auto", c("150101", "070101"))
  expect_identical(lima$recorte, "lima_callao")
  expect_identical(.mapa_clave_de_ubigeo(c("150101", "070101", "040101", ""), lima), c("150101", "070101", NA, NA))
  prov <- .mapa_cartografia_nivel("provincia", "auto", c("1501", "0701"))
  expect_identical(.mapa_clave_de_ubigeo(c("150101", "150122", "070101"), prov), c("1501", "1501", "0701"))
  dep <- .mapa_cartografia_nivel("departamento", "auto", c("04", "08"))
  expect_identical(dep$recorte, "peru"); expect_identical(dep$area, "peru")
  are <- .mapa_cartografia_nivel("distrito", "auto", c("040101", "040103"))
  expect_identical(are$recorte, "0401"); expect_identical(are$area, "region")
  expect_identical(.mapa_cartografia_nivel("distrito", "04", c("040101", "040103"))$recorte, "04")
})

test_that("lo que el mapa no puede dibujar se dice con su causa", {
  l <- territorio_estudio_lugar(.ml_lugar(nivel = "provincia", ubigeos = c("1501", "0701", "", "")), "dist")
  s <- .mapa_sitio(list(nivel = "distrito"), l, "dist")
  expect_match(s$nulo, "marcada por provincia")
  s <- .mapa_sitio(list(nivel = "auto"), NULL, "dist")
  expect_match(s$nulo %||% "", "^$|no está marcada")   # sin nivel elegido, el mapa guardado sale por nombre (compatibilidad)
  s <- .mapa_sitio(list(nivel = "distrito"), NULL, "dist")
  expect_match(s$nulo, "no está marcada como pregunta de lugar")
  sin <- territorio_estudio_lugar(.ml_lugar(ubigeos = c("", "", "", "")), "dist")
  expect_match(.mapa_sitio(list(nivel = "auto"), sin, "dist")$nulo, "ninguna opción")
})

test_that("las clases salen de los datos y nunca son más que los valores distintos", {
  expect_identical(.mapa_cortes_de_datos(c(68, 39), k = 4, tope = 100), 50)
  expect_identical(.mapa_cortes_de_datos(c(82, 73, 73, 68, 66, 62, 58, 57, 52, 35, 27, 15), k = 4, tope = 100), c(50, 60, 70))
  expect_null(.mapa_cortes_de_datos(c(40, 40)))
})

test_that("el mapa de un resultado suma por área, dice al pie lo que queda fuera y no inventa 'Sin encuestados'", {
  inst <- .ml_lugar()
  l <- territorio_estudio_lugar(inst, "dist")
  data <- data.frame(dist = rep(c("1", "2", "3", "4"), each = 40), sat = rep(c(rep("5", 30), rep("2", 10)), 4), stringsAsFactors = FALSE)
  f <- .mapa_resultado_calcular(data, inst, "sat", "dist", c("4", "5"))
  carto <- .mapa_cartografia_nivel("provincia", "auto", unname(territorio_estudio_ubigeos(l)))
  e <- .espec_mapa_resultado_lugar(f, carto, territorio_estudio_ubigeos(l), NULL, 30L, attr(f, "indicador"))
  expect_identical(e$ranking$ubigeo, c("0701", "1501"))
  expect_identical(e$ranking$n, c(40L, 80L))   # Cercado y Miraflores suman en la provincia de Lima
  expect_identical(e$nota_fuera, "Fuera del mapa: Extranjero (40).")
  expect_false("Sin encuestados" %in% e$leyenda$rotulos)   # las dos áreas del recorte tienen casos
  expect_identical(e$leyenda$titulo, "Por provincia")
})

test_that("sin lugar elegido, el mapa de resultado usa la pregunta de lugar del estudio y no invierte los papeles", {
  inst <- .ml_lugar()
  ds <- list(principal = data.frame(dist = "1", sat = "5")); is_ <- list(principal = inst)
  expect_identical(.mapa_resultado_elegir_lugar(list(var = "sat"), ds, is_)$cruces, "dist")
  expect_match(.mapa_resultado_elegir_lugar(list(var = "dist"), ds, is_)$nulo, "Mapa de encuestados por área")
  expect_match(.mapa_resultado_elegir_lugar(list(var = "dist", cruces = "sat"), ds, is_)$nulo, "es la pregunta de lugar")
  sin <- inst; sin$survey$pulso_lugar <- ""
  expect_match(.mapa_resultado_elegir_lugar(list(var = "sat"), ds, list(principal = sin))$nulo, "no tiene una pregunta de lugar")
})

test_that("el plan sugerido propone el mapa para la pregunta de lugar y deja lo demás", {
  inst <- .ml_lugar()
  slides <- list(list(payload = list(grafico = list(graficador = "p_barras_apiladas", args = list(var = "dist", titulo = "T")))),
                 list(payload = list(grafico = list(graficador = "p_barras_agrupadas", args = list(var = "sat")))),
                 list(payload = list(grafico = list(graficador = "p_barras_agrupadas", args = list(var = "dist", cruces = "sat")))))
  out <- .graficos_plan_mapa_lugares(slides, list(principal = inst))
  expect_identical(out[[1]]$payload$grafico, list(graficador = "p_mapa_distribucion", args = list(var = "dist", titulo = "T")))
  expect_identical(out[2:3], slides[2:3])
})

test_that("el Dashboard toma la pregunta de lugar del estudio si la base no declaró territorio", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "rp_inst", .ml_lugar())
  fuente <- list(sid = sid, base = "default", data = data.frame(dist = "1", sat = "5"))
  t <- .tablero_territorio_efectivo(fuente, NULL)
  expect_identical(t$variable, "dist"); expect_identical(t$nivel, "distrito")
  expect_identical(vapply(t$ambitos, `[[`, "", "ubigeo"), c("150101", "150122", "070101"))
  propio <- list(variable = "otra", nivel = "departamento", ambitos = list())
  expect_identical(.tablero_territorio_efectivo(fuente, propio), propio)
})
