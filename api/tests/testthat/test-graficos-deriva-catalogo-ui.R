source("setup-load-all.R")

# Deriva entre lo que la UI ofrece y lo que el motor puede recibir.
#
# CORRECCION 2026-08-11: la primera version de este archivo resolvia el motor
# como `graficar_<x>` y daba por hecho que era lo que el router llamaba. No lo
# es. Hay DOS capas y el router llama a la primera:
#
#   p_<x>()        constructor de spec del plan. 7-38 formals: var, titulo,
#                  cruces, `overrides`, base, filtros... Es lo que resuelve
#                  `getExportedValue()` en router_graficos.R:402 y contra cuyos
#                  formals filtra `.clean_rebuild_args()` (linea 203).
#   graficar_<x>() el renderer. 17-130 formals. Recibe lo suyo por `overrides`,
#                  que es el canal libre entre ambas capas.
#
# Consecuencias del error: se midieron los formals de la capa equivocada y,
# peor, los 9 graficadores SIN `graficar_*` se saltaban con un `next` mudo —
# el test cubria 15 de 24 diciendo cubrirlos todos. Un test que se salta lo que
# no entiende es exactamente el falso verde que este loop existe para evitar.
#
# Medido sobre el banco de prueba (Conta 10-08, 66 grafs): el plan real no
# guarda NI UN argumento fuera de la firma de su `p_*`, y 42 de los 66 llevan
# `overrides` con contenido. O sea que la UI si anida bien y hoy no hay ningun
# control muerto.

# Los 9 que no tienen renderer separado: su universo ES la firma de `p_*`.
# Declarados a proposito para que no se salten en silencio.
.deriva_sin_renderer <- c(
  "p_barras_multiapiladas", "p_donut", "p_numerico", "p_tabla",
  "p_dicotomica",   # alias de p_barras_categoricas (G10): usa su renderer
  # Recetario p192–p194: su render arma la lámina con otros renders (barras).
  "p_filtro_subpregunta",
  # ADR 0137: dibuja con graficar_heatmap_pregunta_cruce() (graficos_heatmap_pregunta_cruce.R), no con un graficar_<x>.
  "p_heatmap_cruce",
  # F3.4: la cifra de cada barra sale de indicadores_resumen() y dibuja con la espec categórica, sin graficar_<x>.
  "p_barras_indicadores",
  # F3.4: la tabla de indicadores, con la espec "tabla/1" y las cifras de indicadores_resumen(), sin graficar_<x>.
  "p_tabla_indicadores",
  # F3.4: los cuadrantes de indicadores arman sus puntos con indicadores_resumen() y dibujan con graficar_matriz_cuadrantes().
  "p_cuadrantes_indicadores",
  # Gráficos por público y por opción: una especificación propia y su dibujo en lamina_nuevos_piezas.R.
  "p_opciones_publico", "p_opciones_tipo", "p_tipos_respuesta", "p_opcion_frecuencia", "p_puestos", "p_diferencias_total",
  "p_opciones_juntas", "p_casos_publico",
  # Línea por nivel (ef925428a): lámina nativa propia (lamina_lineas_nivel.R) y figura Word; no pasa por un graficar_*.
  "p_lineas_nivel",
  # Columnas por público (2026-12-29): toma la espec de la barra apilada y la dibuja en columnas (lamina_columnas_publicos.R).
  "p_sintesis_columnas"
)

# Args catalogados que no son formals de NINGUNA de las dos capas porque los
# consume el plan al renderizar. Verificado uno por uno:
#   mostrar_significancia / significancia_alpha -> reporte_plan_ppt.R:5114,
#     leidos de `overrides$...` por el propio plan.
#   iter_var / iter_level -> dashboard_dimensiones.R:148.
.deriva_consumidos_por_el_plan <- c(
  "mostrar_significancia", "significancia_alpha", "iter_var", "iter_level",
  # p_heatmap_cruce: la columna Top Two Box se lee de `overrides` (`via_overrides`, `.hm_cruce_box`)
  # (graficos_heatmap_top2box.R, 8c3176b01); comprobado en el mazo CCSS (lámina 63).
  "top2box", "top2box_labels",
  # p_heatmap_cruce y p_radar: paleta y color del mapa de calor, leídos de `overrides` por `.calor_aplicar_mandos`
  # (lamina_calor_paleta.R; test-calor-paleta.R).
  "paleta_calor", "color_calor",
  # p_barras_multiapiladas y p_heatmap_cruce: color del Top Two Box, leído de `overrides` por `.color_top_two_box`
  # (lamina_color_box.R; test-lamina-color-box.R lo comprueba en la lámina exportada).
  "color_barra_extra",
  # p_barras_agrupadas y p_barras_categoricas: respuestas de otra página de la pregunta, leídas de `overrides` por
  # `.plan_sin_otra_lamina` (graficos_opciones_otra_lamina.R; test-graficos-opciones-otra-lamina.R lo comprueba en el PPT exportado).
  "opciones_otra_lamina"
)

# Nunca van a la UI por diseno: los rellena el plan o son mecanica del export.
.deriva_args_internos <- c(
  "data", "instrumento", "contexto", "overrides", "cols_n", "cols_porcentaje",
  "etiquetas_series", "etiquetas_grupos", "etiquetas_leyenda", "reparto",
  "path_salida", "exportar", "dpi", "ancho", "alto",
  "ppt_append", "ppt_layout", "ppt_master",
  "usar_canvas", "centro_cowplot", "preservar_tamanos_texto"
)

.deriva_renderer <- function(nombre) {
  rn <- sub("^p_", "graficar_", nombre)
  if (exists(rn)) get(rn) else NULL
}

.deriva_args_en_ui <- function() {
  nombres <- function(lista) unique(unlist(lapply(lista, function(x)
    vapply(x$args %||% list(), function(a) as.character(a$name %||% ""), character(1)))))
  unique(c(nombres(.graficos_registry_payload()$graficadores),
           nombres(.presets_metadata_payload()$presets)))
}

test_that("los 48 graficadores del registro resuelven, ninguno se salta", {
  # 24 + p_cifra y p_mapa_resultado_distrital (F6) y p_mapa_distribucion (CCSS 2026), con renderer graficar_* propio, y
  # p_lineas_nivel (CCSS 2026), sin él. + las tres láminas de resumen del ADR 0135 (p_panorama, p_fortalezas,
  # p_cobertura), cada una con su renderer nativo (graficador_panorama.R, graficador_fortalezas.R,
  # graficador_cobertura.R): por eso NO entran en .deriva_sin_renderer. ADR 0137: + p_heatmap_cruce; salen
  # la tabla de letras entre públicos y los cinco de dimensiones (37 - 6 = 31). F3.4: + p_barras_indicadores (32), p_tabla_indicadores (33) y p_cuadrantes_indicadores (34). + p_ranking (35), con graficar_ranking.
  gs <- .graficos_registry_payload()$graficadores
  expect_length(gs, 49L)   # + las seis de Síntesis (D3 y ADR 0171), cada una con su graficar_sintesis_*
  for (nm in c("p_panorama", "p_fortalezas", "p_cobertura")) {
    expect_true(nm %in% vapply(gs, function(g) g$name, character(1)), info = nm)
    expect_true(is.function(.deriva_renderer(nm)), info = sprintf("%s debería tener su graficar_* nativo", nm))
  }
  for (g in gs) {
    fn <- tryCatch(getExportedValue("prosecnurapp", g$name), error = function(e) NULL)
    expect_true(is.function(fn), info = sprintf("%s no resuelve como el router lo resuelve", g$name))
  }
  # Y la lista de los que no tienen renderer es exacta: si alguien agrega uno,
  # o le escribe el renderer a otro, este test lo obliga a decirlo.
  reales <- vapply(gs, function(g) is.null(.deriva_renderer(g$name)), logical(1))
  expect_setequal(vapply(gs, function(g) g$name, character(1))[reales], .deriva_sin_renderer)
})

test_that("ningun control de la UI cae en el vacio", {
  # Un arg catalogado que no es formal de ninguna capa ni lo consume el plan
  # se descarta en silencio en router_graficos.R:203: el analista lo mueve y
  # no pasa nada. Es el caso que fundo el criterio 1 del loop.
  for (g in .graficos_registry_payload()$graficadores) {
    fn <- getExportedValue("prosecnurapp", g$name)
    rend <- .deriva_renderer(g$name)
    alcanzable <- c(names(formals(fn)), if (!is.null(rend)) names(formals(rend)),
                    .deriva_consumidos_por_el_plan)
    catalogados <- vapply(g$args %||% list(), function(a) as.character(a$name %||% ""), character(1))
    muertos <- setdiff(catalogados, alcanzable)
    expect_identical(
      muertos, character(0),
      info = sprintf("%s ofrece %s y nadie lo recibe", g$name, paste(muertos, collapse = ", "))
    )
  }
})

test_that("un ajuste anidado en overrides sobrevive y uno al ras se descarta", {
  # El mecanismo del que depende TODO lo anterior. Se prueba aqui y no sobre un
  # proyecto porque el unico .pulso versionado (acrconta) trae 1 lamina y cero
  # grafs: no puede sostener la invariante, y un `skip` la dejaria verde por no
  # mirar. Medido en cambio sobre el banco vivo del loop (Conta 10-08, 66
  # grafs): cero args al ras fuera de la firma, 42 grafs con overrides.
  fn <- getExportedValue("prosecnurapp", "p_barras_apiladas")
  expect_true("overrides" %in% names(formals(fn)))
  expect_false("size_ejes" %in% names(formals(fn)))

  limpio <- .clean_rebuild_args(
    list(var = "P1", overrides = list(size_ejes = 14), size_ejes = 14),
    fn
  )
  # Anidado llega intacto...
  expect_equal(limpio$overrides$size_ejes, 14)
  # ...y al ras lo tira el filtro, sin aviso. Por eso la UI TIENE que anidar.
  expect_null(limpio$size_ejes)
})
