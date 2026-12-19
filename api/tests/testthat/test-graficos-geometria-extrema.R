source("setup-load-all.R")

# Gate permanente de geometría (lecciones de la auditoría de desbordes, docs/qa/catalogo-desbordes-graficos-2026-12-19.md).
#
# Renderiza las 152 láminas del catálogo del recetario con datos al extremo (helper-catalogo-extremo.R) y lee cada lámina
# del .pptx con `.lam_verificar_geometria()`: tinta de textos que se pisa, textos a medias sobre barras y formas fuera de
# la lámina. Verde por conformidad: un choque sólo se tolera si su defecto está declarado abajo con el código del
# catálogo, y un pendiente declarado que ya no choca hace fallar el test para que se quite de la lista (y se marque
# hecho en el catálogo). Tarda unos cinco minutos.

PENDIENTES_GEOMETRIA <- data.frame(stringsAsFactors = FALSE, rbind(
  c("G",  "fuera",             "^Ningún ciclo supera el 20"),                             # diseños antiguos (ruta ggplot)
  c("H",  "texto_sobre_texto", "^Uno de cada cuatro estudiantes"),                        # panel de cuatro gráficos
  c("B2", "texto_sobre_forma", "^Los egresados son los que menos desacuerdo"),            # cifra chica sobre la barra vecina
  c("F1", "fuera",             "^Docentes, estudiantes y egresados coinciden en estados financieros"),   # radar con tabla
  c("E2", "texto_sobre_texto", "^El acuerdo con estados financieros subió"),              # cifras de la serie
  c("F3", "texto_sobre_texto", "^Las herramientas digitales dominan"),                    # radar de 16 ejes
  c("K",  "texto_sobre_texto", "^.Laboral. es la palabra más repetida"),                  # nube de palabras
  c("K",  "texto_sobre_texto", "^Laboral, mercado y cursos son las palabras"),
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

  # Cada entrada se controla sola: si una de las dos láminas de K deja de chocar, también se avisa.
  quedan <- seq_len(nrow(PENDIENTES_GEOMETRIA))[!seq_len(nrow(PENDIENTES_GEOMETRIA)) %in% declarado]
  resueltos <- with(PENDIENTES_GEOMETRIA[quedan, , drop = FALSE], paste(codigo, regla, titulo))
  expect_length(resueltos, 0)
  if (length(resueltos)) message("Ya no chocan (quitarlos de PENDIENTES_GEOMETRIA y marcarlos hechos en el catálogo): ", paste(resueltos, collapse = ", "))
})
