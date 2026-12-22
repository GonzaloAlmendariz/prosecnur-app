source("setup-load-all.R")

# Fase 3 del formato (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 19): la línea del pie, el separador y
# la portada se eligen en la pestaña Estilo, se guardan en `estilo_cliente.formato_informe` y entran a `presets$base`.

test_that("el estilo del cliente acepta el formato del informe y rechaza claves, opciones y colores inválidos", {
  ok <- list(formato_informe = list(pie_linea = "si", seccion_estilo = "banda", seccion_color = "#0072BC",
                                    portada_logos = "pie", portada_fondo = "0072bc", portada_filete = "#9688D3"))
  expect_silent(.graficos_estilo_cliente_validar(ok))
  expect_error(.graficos_estilo_cliente_validar(list(formato_informe = list(pie = "si"))), "desconocida")
  expect_error(.graficos_estilo_cliente_validar(list(formato_informe = list(seccion_estilo = "lateral"))), "ilustracion")
  expect_error(.graficos_estilo_cliente_validar(list(formato_informe = list(portada_acento = "azul"))), "color")
})

test_that("las claves elegidas entran a presets$base sin pisar las que los presets ya traen", {
  ec <- list(formato_informe = list(pie_linea = "si", seccion_estilo = "barra"))
  p <- .graficos_formato_informe_presets(list(base = list(seccion_estilo = "banda")), ec)
  expect_identical(p$base$pie_linea, "si")
  expect_identical(p$base$seccion_estilo, "banda")
  expect_identical(.graficos_formato_informe_presets(list(base = list(a = 1)), list()), list(base = list(a = 1)))
  # Un guardado inválido no rompe el export: se descarta con aviso
  expect_warning(p2 <- .graficos_formato_informe_presets(list(), list(formato_informe = list(pie_linea = "quizas"))), "descartó")
  expect_identical(p2, list())
})

test_that("con los presets del JSON enriquecidos y construidos, las fases leen la clave elegida", {
  ec <- list(formato_informe = list(pie_linea = "si", seccion_estilo = "banda", portada_mayusculas = "si"))
  json <- .graficos_formato_informe_presets(list(base = list(size_titulo_slide = 24)), ec)
  construidos <- .build_presets(.enriquecer_presets(json, NULL))
  expect_true(.graficos_formato_pie(construidos)$linea)
  expect_identical(.graficos_formato_seccion(construidos)$estilo, "banda")
  expect_true(.graficos_formato_portada(construidos)$mayus)
})

test_that("el formato del informe se conserva al quitar lo que coincide con el default", {
  x <- .graficos_estilo_cliente_solo_decisiones(list(formato_informe = list(pie_linea = "no")))
  expect_identical(x$formato_informe$pie_linea, "no")
})
