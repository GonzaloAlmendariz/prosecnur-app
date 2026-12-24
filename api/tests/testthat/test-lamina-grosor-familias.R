source("setup-load-all.R")

# Las láminas categóricas de un mazo salen con la misma barra, la mínima de su familia. Las de escala miden lo mismo por su
# número de barras, sin familias (ADR 0164).

test_that("las familias se arman por firma y sólo cuentan las de dos o más láminas", {
  L <- list(list(firma = "categorias", grosor = 0.57), list(firma = "categorias", grosor = 0.44), list(firma = "otra", grosor = 0.7))
  f <- .lam_gf_familias(L)
  expect_identical(f$firma, "categorias"); expect_equal(f$minimo, 0.44)
})

test_that("una gemela bajo el piso del estándar no adelgaza a su familia", {
  piso <- 1.12 / 2.54
  L <- list(list(firma = "categorias", grosor = 0.55, piso = piso), list(firma = "categorias", grosor = 0.48, piso = piso),
            list(firma = "categorias", grosor = 0.24, piso = piso))
  f <- .lam_gf_familias(L)
  expect_equal(f$minimo, 0.48); expect_identical(f$n, 2L)
  # Sola sobre el piso, ya no hay familia: cada lámina conserva su barra.
  expect_equal(nrow(.lam_gf_familias(L[c(1, 3)])), 0L)
})

.gf_inst <- function(etiquetas) list(
  survey = data.frame(name = paste0("p", seq_along(etiquetas)), type = "select_one lk", list_name = "lk", label = etiquetas, stringsAsFactors = FALSE),
  choices = data.frame(list_name = "lk", name = as.character(1:4), label = c("Nada", "Poco", "Algo", "Mucho"), stringsAsFactors = FALSE), orders_list = NULL)

test_that("dos láminas de escala con las mismas barras miden lo mismo en el mazo aunque una tenga enunciados largos", {
  set.seed(4)
  d <- as.data.frame(replicate(8, sample(as.character(1:4), 120, TRUE)), stringsAsFactors = FALSE); names(d) <- paste0("p", 1:8)
  largo <- paste("Enunciado largo de una pregunta que ocupa varias líneas en la columna de las premisas y que obliga a la fila a crecer", 1:4)
  inst <- .gf_inst(c(paste("Corta", 1:4), largo))
  plan <- list(p_slide_1_grafico(p_barras_multiapiladas(vars = paste0("p", 1:4)), titulo = "Cortas"),
               p_slide_1_grafico(p_barras_multiapiladas(vars = paste0("p", 5:8)), titulo = "Largas"))
  out <- withr::local_tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  ps <- .pptx_slide_paths(out)
  g <- vapply(1:2, function(i) .verif_grosores_de_lamina(.verif_formas(.pptx_leer_parte(out, ps[i])), i)$grosor, 0)
  expect_equal(g[1], g[2], tolerance = 0.01)
  expect_identical(nrow(verificar_mazo(out)$hallazgos[verificar_mazo(out)$hallazgos$regla == "B4 gemelas desiguales", ]), 0L)
})

test_that("ronda 6: verificar_mazo ve la barra Sí/No y la cuenta en la firma de la lámina", {
  caja <- function(col, x, y, w, h = 0.48, texto = "") list(col = col, x = x, y = y, w = w, h = h, texto = texto)
  esc <- list(caja("ADD493", 3, 2, 3), caja("70AD47", 6, 2, 2), caja("ADD493", 3, 3, 3), caja("70AD47", 6, 3, 2))
  si_no <- list(caja("081F5C", 3, 5, 2.4), caja("9DC3E6", 5.4, 5, 3.8))
  expect_identical(.verif_barras_si_no(c(esc, si_no)), 1L)
  expect_identical(.verif_barras_si_no(esc), 0L)
  expect_identical(.verif_barras_si_no(list(caja("081F5C", 3, 5, 2.4, texto = "38%"), caja("9DC3E6", 5.4, 5, 3.8, texto = "62%"))), 1L)   # con su texto dentro
  expect_match(.verif_grosores_de_lamina(c(esc, si_no), 1L)$firma, "-si_no:1$")
  expect_false(grepl("si_no", .verif_grosores_de_lamina(esc, 2L)$firma))
})

test_that("la escala de un solo público, con una barra por categoría, no es gemela de una apilada (ADR 0165)", {
  una <- function(x, y, w, col) list(x = x, y = y, w = w, h = 0.5, col = col, texto = "", n = "")
  verdes <- c("70AD47", "ADD493", "FFD965", "F4B183")
  categorias <- lapply(1:4, function(i) una(3, i, 2 + i / 2, verdes[i]))
  expect_match(.verif_grosores_de_lamina(categorias, 1L)$firma, "-categorias$")
  apilada <- unlist(lapply(1:4, function(i) lapply(1:4, function(k) una(3 + 1.6 * (k - 1), i, 1.6, verdes[k]))), recursive = FALSE)
  expect_no_match(.verif_grosores_de_lamina(apilada, 1L)$firma, "categorias")
})
