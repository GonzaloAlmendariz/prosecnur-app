source("setup-load-all.R")

# Las formas que toma una lámina cuando se llena (ADR 0165), con el título corto y con uno de tres líneas y la pregunta de
# subtítulo: ningún texto pisa a otro, nada sale de la lámina y todo son piezas nativas. El catálogo completo con datos al
# extremo está en test-graficos-geometria-extrema.R.

.dg_graficos <- function() list(
  nueve_opciones = p_barras_agrupadas("est$tema"),
  promedio_quince = p_numerico("est$horas", metrica = "mean", cruce = "est$region"),
  caja_quince = p_boxplot("est$horas", cruce = "est$region"),
  rango_quince = p_media_rango("est$horas", cruce = "est$region"),
  puntos_quince = p_puntos_comparativos("est$a1", cruces = "est$region", corte = c("3", "4")),
  ranking_veinte = p_lollipop("est$op20"),
  divergentes_doce = p_barras_divergentes(vars = paste0("est$a", 1:12), n_negativas = 2),
  escala_un_publico = p_barras_multiapiladas(modo = "var", vars = list("est$a1"), top2box = TRUE, top2box_labels = .ld_escala[3:4]),
  frecuencia_un_publico = p_barras_multiapiladas(modo = "var", vars = list("est$frec")),
  si_no_un_publico = p_barras_multiapiladas(modo = "var", vars = list("est$sn")),
  una_cifra = p_cifra("est$sn", modo = "porcentaje", categoria = "1", rotulo = "conoce la misión de la Facultad"),
  promedio_solo = p_numerico("est$horas", metrica = "mean"))
.dg_largo <- "Los estudiantes de todas las regiones consultadas dan una respuesta parecida, con diferencias de pocos puntos entre las sedes y entre los años de ingreso"

test_that("ninguna lámina llena pisa sus textos ni cae al gráfico de respaldo, con título corto y con título de tres líneas", {
  skip_if_not_installed("officer")
  for (largo in c(FALSE, TRUE)) {
    m <- do.call(.ld_mazo, unname(lapply(.dg_graficos(), function(g) {
      if (largo) p_slide_1_grafico(grafico = g, titulo = .dg_largo, subtitulo = "¿Qué respondió cada grupo de estudiantes en la consulta de este año?")
      else p_slide_1_grafico(grafico = g, titulo = "Resultado de la consulta")
    })))
    expect_gte(length(m), length(.dg_graficos()))
    g <- .lam_verificar_geometria(attr(m, "archivo")); nn <- .lam_contar_no_nativas(attr(m, "archivo"))
    expect_equal(nrow(g), 0L, info = paste(sprintf("título largo %s, lámina %d: %s, %s / %s, %s", largo, g$lamina, g$regla, g$a, g$b, g$detalle), collapse = "\n"))
    expect_equal(nrow(nn), 0L, info = paste(largo, paste(nn$lamina, collapse = ", ")))
  }
})
