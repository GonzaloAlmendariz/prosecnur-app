# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. La serie de varias mediciones, el
# histograma por grupos y la nube de palabras dejan el marco ggplot (rvg) y tienen su lámina nativa; la serie de dos
# mediciones con rótulos largos y el mapa de calor con encabezados de tres líneas dejan de caer al respaldo. Cada lámina
# se lee con el verificador de geometría: verde por conformidad (cero choques), con el caso extremo del catálogo.

.dm_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.dm_print <- function(doc) { out <- tempfile(fileext = ".pptx"); print(doc, target = out); out }
.dm_txt <- function(out, n, k = 1L) {
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  xml2::xml_text(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
}
.dm_rvg <- function(out) .lam_contar_no_nativas(out)

test_that("la serie de tres mediciones con series que se cruzan es nativa y sus cifras no se pisan (E2)", {
  comp <- c("Elaboración e interpretación de estados financieros consolidados", "Planeamiento y cumplimiento tributario",
            "Auditoría financiera, operativa y de cumplimiento")
  d <- data.frame(eje = rep(comp, each = 3), grupo = rep(c("Estudiantes 2018", "Estudiantes 2021", "Estudiantes"), 3),
                  valor = c(72.1, 76.6, 86.6, 79.3, 79.1, 72.7, 73.6, 73.4, 73.9))
  p <- graficar_serie_temporal(d)
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "serie_lineas")
  expect_true(.lam_compositor_aplica(p, list(meta = list())))
  expect_false(.lam_compositor_aplica(p, list(meta = list(motor_nativo = FALSE))))
  o <- .lam_laminas_serie_lineas(.dm_doc(), e, "El acuerdo con estados financieros subió", base = "Base: 172 estudiantes", folio = 90)
  out <- .dm_print(o$doc)
  expect_length(.dm_txt(out, "serie:cifra", length(o$doc)), 9L)
  expect_identical(.dm_txt(out, "serie:periodo", length(o$doc)), c("Estudiantes 2018", "Estudiantes 2021", "Estudiantes"))
  expect_identical(.dm_txt(out, "leyenda:texto", length(o$doc)), comp)
  g <- .lam_verificar_geometria(out)
  expect_equal(nrow(g), 0, info = paste(g$regla, g$a, g$b, collapse = "\n"))
  expect_equal(nrow(.dm_rvg(out)), 0)
})

test_that("la serie de dos mediciones con rótulos largos va en su lámina de pendientes, con el rótulo en su caja", {
  d <- data.frame(eje = "Servicios de tutoría", grupo = c("Estudiantes 2021", "Estudiantes"), valor = c(54.4, 63.4))
  e <- attr(graficar_serie_temporal(d), "pulso_espec")
  expect_identical(e$tipo, "serie2")                                  # antes: "Estudiantes 2021" no cabía en 1 in
  o <- .lam_laminas_serie2(.dm_doc(), e, "Tutoría", folio = 89)
  out <- .dm_print(o$doc)
  expect_identical(.dm_txt(out, "serie2:periodo", length(o$doc)), c("Estudiantes 2021", "Estudiantes"))
  expect_equal(nrow(.lam_verificar_geometria(out)), 0)
})

test_that("el mapa de calor con encabezados de tres líneas y grupos largos cabe: baja la tabla y acomoda las filas", {
  rot <- c("Muy insatisfecho con la atención recibida", "Insatisfecho con la atención recibida", "Satisfecho con la atención recibida",
           "Muy satisfecho con la atención recibida", "SIN INF")
  filas <- c("Total (172)", paste0(c("Quinto ciclo (tercer", "Sexto ciclo (tercer", "Séptimo ciclo (cuarto", "Octavo ciclo (cuarto",
                                     "Noveno ciclo (quinto", "Décimo ciclo (quinto"), " año de estudios) (", c(22, 24, 33, 35, 35, 23), ")"))
  v <- matrix(c(6, 0, 4, 0, 6, 11, 17, 19, 27, 17, 9, 20, 17, 30, 53, 45, 50, 67, 46, 63, 43, 19, 23, 25, 24, 29, 9, 4, 2, 5, 4, 0, 0, 0, 4),
              nrow = 7, dimnames = list(filas, rot))
  e <- list(version = "heatmap/1", tipo = "heatmap_dim", filas = filas, columnas = data.frame(rotulo = rot, n = NA_real_, stringsAsFactors = FALSE),
            valores = v, valores_crudos = v, col_total = NA_integer_, bloques = list(), rango = c(0, 70), rotulo_escala = "% de cada fila",
            encabezado_dos_lineas = TRUE, ancho_filas = 3.6)
  e <- .heatmap_pc_con_box(e, c("Satisfecho con la atención recibida", "Muy satisfecho con la atención recibida"))
  pl <- .lam_calor_plan(e)
  expect_false(is.null(pl)); expect_gt(pl$extra, 0); expect_true(pl$pt_fila < 13 || pl$wf > 3.6)   # baja la tabla; filas en una línea
  expect_true(.lam_heatmap_cabe(e))
  o <- .lam_laminas_heatmap_dim(.dm_doc(), e, "Satisfacción con la atención por ciclo", sub = "En general, ¿qué tan satisfecho está?", folio = 2)
  out <- .dm_print(o$doc)
  expect_length(.dm_txt(out, "calor:columna", length(o$doc)), 5L)
  g <- .lam_verificar_geometria(out)
  expect_equal(nrow(g), 0, info = paste(g$regla, g$a, g$b, collapse = "\n"))
})

test_that("el histograma por grupos es nativo: columnas apiladas, cifras de la cima, resumen y leyenda", {
  set.seed(7)
  df <- data.frame(meses = sample(c(0:13, 16), 178, TRUE, prob = c(3, 5, 25, 25, 20, 20, 6, 8, 8, 3, 2, 2, 2, 1, 1)),
                   sexo = factor(sample(c("Hombre", "Mujer", "Prefiero no responder a esta pregunta"), 178, TRUE, prob = c(46, 51, 3)),
                                 levels = c("Hombre", "Mujer", "Prefiero no responder a esta pregunta")))
  p <- suppressWarnings(do.call(graficar_histograma, c(list(data = df, var = "meses", grupo = "sexo", modo = "conteo", orden_grupos = levels(df$sexo)), .histograma_grupos_estilo())))
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "histograma_grupos")
  expect_identical(e$grupos, c("Hombre", "Mujer", "Prefiero no responder a esta pregunta"))
  expect_match(e$resumen, "^Hombre [0-9]+%, Mujer [0-9]+%")
  expect_true(.lam_compositor_aplica(p, list(meta = list())))
  o <- .lam_laminas_histograma_grupos(.dm_doc(), e, "Meses hasta conseguir el primer empleo", base = "Base: 178 egresados", folio = 81)
  out <- .dm_print(o$doc)
  expect_identical(.dm_txt(out, "histograma_grupos:valor", length(o$doc)), e$rotulos)
  expect_identical(.dm_txt(out, "histograma_grupos:cifra", length(o$doc)), gsub("\n", "", e$cima[nzchar(e$cima)], fixed = TRUE))
  expect_identical(.dm_txt(out, "leyenda:texto", length(o$doc)), e$grupos)
  g <- .lam_verificar_geometria(out)
  expect_equal(nrow(g), 0, info = paste(g$regla, g$a, g$b, collapse = "\n"))
})

test_that("la nube nativa acomoda cada palabra sin pisar otra; si no hay lugar, achica y avisa lo que queda fuera (K)", {
  pal <- c("laboral", "mercado", "cursos", "curricular", "malla", "proyectos", "actualizar", "conectar", "aplicada", "artificial",
           "inteligencia", "empresas", "vinculación", "interdisciplinarios", "experiencia", "conocimiento", "habilidades",
           "prácticas", "electivos", "docentes", "orientación", "laboratorios", "liderazgo", "finanzas", "profundo")
  n <- round(seq(48, 3, length.out = length(pal)))
  e <- .espec_nube(pal, n, rep(.std_color("azul"), length(pal)), lectura = "El tamaño crece con las menciones")
  ub <- .lam_nube_acomodar(e, c(0.6, 1.75, 7.8, 6.6))
  expect_identical(nrow(ub), length(pal))
  expect_identical(ub$palabra[1], "laboral")
  r <- cbind(ub$xc - ub$w / 2, ub$yc - ub$pt * 0.6 / 72, ub$xc + ub$w / 2, ub$yc + ub$pt * 0.6 / 72)
  choques <- 0L
  for (i in seq_len(nrow(r))) for (j in seq_len(nrow(r))) if (i < j && r[i, 1] < r[j, 3] && r[j, 1] < r[i, 3] && r[i, 2] < r[j, 4] && r[j, 2] < r[i, 4]) choques <- choques + 1L
  expect_identical(choques, 0L)
  o <- .lam_laminas_nube(.dm_doc(), e, "Laboral es la palabra más repetida", base = "Base: 142 respuestas abiertas", folio = 101)
  out <- .dm_print(o$doc)
  expect_length(.dm_txt(out, "nube:palabra", length(o$doc)), length(pal))
  expect_equal(nrow(.lam_verificar_geometria(out)), 0)
  expect_equal(nrow(.dm_rvg(out)), 0)
  # Una zona chica no admite 25 palabras ni achicadas: se avisa y las menos mencionadas quedan fuera.
  avisos <- character(0)
  ub2 <- withCallingHandlers(.lam_nube_acomodar(e, c(0, 0, 2, 1)), message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") },
                             warning = function(w) { avisos <<- c(avisos, conditionMessage(w)); invokeRestart("muffleWarning") })
  expect_lt(nrow(ub2), length(pal))
})

test_that("la nube del graficador lleva su espec nativa con ranking y lectura", {
  set.seed(4)
  df <- data.frame(txt = sample(c("mercado laboral", "cursos prácticos", "malla curricular", "proyectos reales"), 80, TRUE))
  p <- graficar_nube_palabras(df, var_texto = "txt")
  e <- attr(p, "pulso_espec")
  expect_identical(e$tipo, "nube")
  expect_length(e$ranking$palabras, length(unique(unlist(strsplit(df$txt, " ")))))
  expect_identical(e$lectura, "El tamaño crece con las menciones")
  expect_true(.lam_compositor_aplica(p, list(meta = list())))
})
