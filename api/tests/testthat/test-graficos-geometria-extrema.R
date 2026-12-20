source("setup-load-all.R")

# Gate permanente de geometría (lecciones de la auditoría de desbordes, docs/qa/catalogo-desbordes-graficos-2026-12-19.md).
#
# Renderiza las 152 láminas del catálogo del recetario con datos al extremo (helper-catalogo-extremo.R) y lee cada lámina
# del .pptx con `.lam_verificar_geometria()`: tinta de textos que se pisa, textos a medias sobre barras y formas fuera de
# la lámina. Verde por conformidad: un choque sólo se tolera si su defecto está declarado abajo con el código del
# catálogo, y un pendiente declarado que ya no choca hace fallar el test para que se quite de la lista (y se marque
# hecho en el catálogo). Tarda unos cinco minutos.

PENDIENTES_GEOMETRIA <- data.frame(stringsAsFactors = FALSE, rbind(
  c("B2", "texto_sobre_forma", "^Los egresados son los que menos desacuerdo"),            # cifra chica sobre la barra vecina
  c("I",  "texto_sobre_texto", "^Los egresados piden conectar la malla"),                 # citas: distintivo bajo el título
  c("I",  "texto_sobre_forma", "^Los egresados piden conectar la malla"),
  c("L1", "texto_sobre_texto", "^El acuerdo con que la Unidad informa a tiempo, ciclo por ciclo")))   # línea por nivel
names(PENDIENTES_GEOMETRIA) <- c("codigo", "regla", "titulo")

test_that("el catálogo con datos al extremo no tiene choques de geometría fuera de los pendientes declarados", {
  withr::local_seed(20261219L)
  path <- withr::local_tempfile(fileext = ".pptx")
  m <- suppressMessages(catalogo_extremo_mazo(path))
  expect_length(m$caidas, 0)
  expect_gte(m$resultado$n_slides, 140)

  g <- .lam_verificar_geometria(path)
  declarado <- vapply(seq_len(nrow(g)), function(i) {
    k <- which(PENDIENTES_GEOMETRIA$regla == g$regla[i] & vapply(PENDIENTES_GEOMETRIA$titulo, grepl, TRUE, x = g$titulo[i]))
    if (length(k)) k[1] else NA_integer_
  }, 1L)
  nuevos <- g[is.na(declarado), , drop = FALSE]
  expect_equal(nrow(nuevos), 0, info = paste(sprintf("lámina %d (%s): %s, %s / %s, %s", nuevos$lamina, substr(nuevos$titulo, 1, 60),
                                                     nuevos$regla, nuevos$a, nuevos$b, nuevos$detalle), collapse = "\n"))

  # Cada entrada se controla sola: si una de las dos de I deja de chocar, también se avisa.
  quedan <- seq_len(nrow(PENDIENTES_GEOMETRIA))[!seq_len(nrow(PENDIENTES_GEOMETRIA)) %in% declarado]
  resueltos <- with(PENDIENTES_GEOMETRIA[quedan, , drop = FALSE], paste(codigo, regla, titulo))
  expect_length(resueltos, 0)
  if (length(resueltos)) message("Ya no chocan (quitarlos de PENDIENTES_GEOMETRIA y marcarlos hechos en el catálogo): ", paste(resueltos, collapse = ", "))

  # Todos los gráficos en piezas nativas (Gonzalo, 2026-12-20): ninguna lámina del catálogo extremo lleva un gráfico de
  # respaldo (formas sueltas de rvg) ni una imagen que no sea logo, ícono o ilustración (lamina_nativas_contar.R). Va en
  # el mismo test para no renderizar el mazo dos veces.
  nn <- .lam_contar_no_nativas(path)
  # Las cuatro síntesis (D3) llegaron de main dibujadas como imagen dentro de la lámina; su pieza nativa está pendiente.
  # Cada una se controla sola: cuando sale nativa, el test avisa para quitarla de esta lista.
  NO_NATIVAS_PENDIENTES <- c(sintesis_premisas = "^Competencias ordenadas por acuerdo en cada público",
                             sintesis_calor = "^Acuerdo por competencia y público", sintesis_puntos = "^Distancia entre públicos en cada competencia",
                             sintesis_pendiente = "^Cambio frente a la medición anterior")
  pendiente <- vapply(nn$titulo, function(t) any(vapply(NO_NATIVAS_PENDIENTES, grepl, TRUE, x = t)), TRUE)
  ya_nativas <- names(NO_NATIVAS_PENDIENTES)[!vapply(NO_NATIVAS_PENDIENTES, function(r) any(grepl(r, nn$titulo)), TRUE)]
  expect_length(ya_nativas, 0)
  nn <- nn[!pendiente, , drop = FALSE]
  expect_equal(nrow(nn), 0, info = paste(sprintf("lámina %d (%s): %d formas de rvg, %d imágenes", nn$lamina, substr(nn$titulo, 1, 60),
                                                 nn$rvg, nn$imagenes), collapse = "\n"))
})
