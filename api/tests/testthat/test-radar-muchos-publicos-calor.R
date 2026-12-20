source("setup-load-all.R")

# Prueba de Acreditación (2026-12-20), decisión de Gonzalo: hasta 5 públicos el radar va con la tabla al costado; desde 6,
# el radar automático se dibuja como el mapa de calor nativo de la casa con las mismas cifras y lo avisa. Si el analista eligió
# la forma "radar", sigue siendo radar. El plan guardado no cambia (graficos_radar_calor.R).

.mc_fuente <- function(prefijo, n_temas, desplaza) {
  base <- c("3", "4", "3", "1", "4", "3", "3", "2")
  data <- data.frame(id = seq_along(base), stringsAsFactors = FALSE)
  for (k in seq_len(n_temas)) data[[paste0(prefijo, k)]] <- base[(seq_along(base) + desplaza + k - 2L) %% length(base) + 1L]
  lst <- paste0("lst_", prefijo); vars <- paste0(prefijo, seq_len(n_temas))
  list(data = data, inst = list(
    survey = data.frame(type = c("integer", rep("select_one", n_temas)), list_name = c(NA, rep(lst, n_temas)),
                        name = c("id", vars), label = c("id", vars), stringsAsFactors = FALSE),
    choices = data.frame(list_name = lst, name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien"),
                         stringsAsFactors = FALSE)))
}
.mc_render <- function(n_publicos, forma = NULL, n_temas = 5L) {
  bases <- c("docentes", "estudiantes", "egresados", "administrativos", "empleadores", "autoridades", "graduados")[seq_len(n_publicos)]
  f <- lapply(seq_along(bases), function(j) .mc_fuente(paste0("p", j, "_"), n_temas, j))
  data_sources <- stats::setNames(lapply(f, `[[`, "data"), bases)
  instrument_sources <- stats::setNames(lapply(f, `[[`, "inst"), bases)
  vars <- stats::setNames(lapply(seq_len(n_temas), function(k) paste0(bases, "$p", seq_along(bases), "_", k)), paste("Tema", seq_len(n_temas)))
  el <- p_radar(modo = "publicos", vars = vars, corte = "3,4", corte_etiqueta = "Bien + Muy bien", mostrar_tabla = FALSE)
  if (!is.null(forma)) el$forma <- forma
  avisos <- character(0)
  g <- withCallingHandlers(.render_radar_publicos(el), message = function(m) {
    avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage")
  })
  list(g = g, avisos = avisos[grepl(.PULSO_AVISO_SELLO, avisos, fixed = TRUE)])
}

test_that("con 5 públicos sigue siendo radar y sin aviso de calor", {
  r <- .mc_render(5L)
  expect_false(identical(attr(r$g, "pulso_espec")$tipo, "heatmap_dim"))
  expect_false(any(grepl("mapa de calor", r$avisos, fixed = TRUE)))
})

test_that("con 6 públicos el radar automático sale como mapa de calor, con las mismas cifras, y lo avisa", {
  r <- .mc_render(6L)
  e <- attr(r$g, "pulso_espec")
  expect_identical(e$tipo, "heatmap_dim"); expect_identical(e$variante, "radar_publicos")
  expect_true(any(grepl("más de 5 públicos", r$avisos, fixed = TRUE)))
  expect_true(any(grepl("tiene 6", r$avisos, fixed = TRUE)))
  # Las cifras son las del radar: las mismas que calcula `.radar_mb_datos`.
  expect_identical(dim(e$valores), c(5L, 6L))
  expect_identical(e$columnas$rotulo[1:2], c("Docentes", "Estudiantes"))
  expect_true(.lam_heatmap_cabe(e))
})

test_that("si el analista eligió la forma radar, con 6 públicos sigue siendo radar", {
  r <- .mc_render(6L, forma = "radar")
  expect_false(identical(attr(r$g, "pulso_espec")$tipo, "heatmap_dim"))
  expect_false(any(grepl("mapa de calor", r$avisos, fixed = TRUE)))
})

test_that("con criterios fuera de rango manda la regla de criterios (barras o puntos), no el calor", {
  r <- .mc_render(6L, n_temas = 9L)
  expect_false(identical(attr(r$g, "pulso_espec")$tipo, "heatmap_dim"))
  expect_true(any(grepl("más de 8", r$avisos, fixed = TRUE)))
})
