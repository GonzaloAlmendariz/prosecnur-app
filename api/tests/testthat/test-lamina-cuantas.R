source("setup-load-all.R")

# La maqueta avisa en cuántas láminas sale un gráfico sin armar el PowerPoint (lamina_cuantas.R). Aquí se compara la
# cuenta con las láminas que de verdad compone el motor.

.cuantas_ctx <- function(k, publicos = FALSE) {
  v <- sprintf("s%02d", seq_len(k))
  inst <- list(survey = data.frame(name = v, type = "select_one ac", list_name = "ac",
                                   label = sprintf("Afirmación %d: la Unidad informa a tiempo las decisiones que afectan a la comunidad", seq_len(k)), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "ac", name = as.character(1:4), label = c("Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo"), stringsAsFactors = FALSE),
               orders_list = NULL, listas_ordinales_declaradas = "ac")
  data <- as.data.frame(stats::setNames(lapply(seq_len(k), function(i) rep(c("1", "2", "3", "4"), c(10, 20, 40, 30))), v), stringsAsFactors = FALSE)
  list(slide = list(id = "s1", tipo = "p_slide_1_grafico", payload = list(titulo = "Tres de cada cuatro valoran la gestión", grafico = list(
         graficador = "p_barras_multiapiladas", args = list(modo = "var", vars = as.list(v))))),
       icon_registry = NULL, data_sources = list(base = data), inst_sources = list(base = inst), presets_json = NULL, paletas = list(),
       template_pptx = NULL, template_id = NULL, opciones_motor = list(), auto_otros_slides = FALSE, folio = 1L)
}

test_that("la cuenta de láminas de una escala es la que sale en el PowerPoint", {
  skip_if_not_installed("officer"); skip_if_not_installed("rvg")
  cuentas <- vapply(c(1L, 6L, 12L), function(k) {
    ctx <- .cuantas_ctx(k)
    dicho <- suppressMessages(.maqueta_cifras_lamina(ctx))$graficos$grafico$laminas
    f <- tempfile(fileext = ".pptx"); on.exit(unlink(f), add = TRUE)
    suppressWarnings(suppressMessages(.mini_render_pptx(ctx, f)))
    expect_identical(dicho, length(.pptx_slide_paths(f)), info = paste(k, "afirmaciones"))
    dicho
  }, 1L)
  expect_gt(cuentas[3], 1L)   # con doce afirmaciones hay reparto: si no, la prueba no compara nada
})
