# Orden de las tablas de Frecuencias y Cruces: la regla de Gráficos por defecto (Gonzalo, 2026-12-17).

test_that("de mayor a menor manda Otros y NS/NR al final en el orden del formulario", {
  etiquetas <- c("Rojo", "Azul", "Otro", "Verde", "NS/NR", "No aplica")
  n <- c(5, 20, 40, 10, 30, 25)
  idx <- .orden_por_frecuencia_idx(etiquetas, n, "desc")
  expect_equal(etiquetas[idx], c("Azul", "Verde", "Rojo", "Otro", "NS/NR", "No aplica"))
  idx_asc <- .orden_por_frecuencia_idx(etiquetas, n, "asc")
  expect_equal(etiquetas[idx_asc], c("Rojo", "Verde", "Azul", "Otro", "NS/NR", "No aplica"))
})

test_that("una pregunta de Sí o No conserva el orden del formulario; una múltiple no", {
  etiquetas <- c("Sí", "No", "No sabe")
  n <- c(10, 60, 5)
  expect_equal(etiquetas[.orden_por_frecuencia_idx(etiquetas, n, "desc")], c("Sí", "No", "No sabe"))
  expect_equal(etiquetas[.orden_por_frecuencia_idx(etiquetas, n, "desc", multiple = TRUE)], c("No", "Sí", "No sabe"))
})

test_that("los empates conservan el orden del formulario", {
  etiquetas <- c("A", "B", "C")
  expect_equal(.orden_por_frecuencia_idx(etiquetas, c(5, 5, 5), "desc"), 1:3)
})

test_that("Frecuencias ordena el cuerpo y deja el Total al final", {
  data <- data.frame(color = c(rep("1", 2), rep("2", 6), rep("3", 9), rep("4", 4)), stringsAsFactors = FALSE)
  survey <- data.frame(name = "color", type = "select_one colores", label = "Color", stringsAsFactors = FALSE)
  orders_list <- list(color = list(names = c("1", "2", "3", "4"), labels = c("Rojo", "Azul", "Otro", "Verde"), label = "Color"))
  tab <- .freq_tabla_archivo(data, "color", survey = survey, orders_list = orders_list, orden = "desc")
  expect_equal(tab$Opciones, c("Azul", "Verde", "Rojo", "Otros", "Total"))
  tab_form <- .freq_tabla_archivo(data, "color", survey = survey, orders_list = orders_list, orden = "original")
  expect_equal(tab_form$Opciones, c("Rojo", "Azul", "Otros", "Verde", "Total"))
})

test_that("el \"original\" guardado antes de la v6 se lee como de mayor a menor", {
  expect_equal(.analitica_orden_tablas("original", 5), "desc")
  expect_equal(.analitica_orden_tablas("original", NULL), "desc")
  expect_equal(.analitica_orden_tablas("original", 6), "original")
  expect_equal(.analitica_orden_tablas("asc", 5), "asc")
  expect_equal(.analitica_orden_tablas(NULL, 6), "desc")
  expect_equal(.analitica_orden_tablas("basura", 6), "desc")
})

test_that("Gráficos y las tablas reconocen las mismas respuestas residuales", {
  inst <- list(orders_list = list(p = list(names = c("1", "2", "3", "4"), labels = c("Uno", "Dos", "NS/NR", "No aplica"))))
  cats <- .goc_categorias(inst, "p")
  expect_equal(cats$residual, c(FALSE, FALSE, TRUE, TRUE))
})

test_that("Cruces ordena las filas con la misma regla; una escala conserva su orden", {
  data <- data.frame(color = c(rep("1", 2), rep("2", 6), rep("3", 9), rep("4", 4)), stringsAsFactors = FALSE)
  survey <- data.frame(name = "color", type = "select_one colores", label = "Color", stringsAsFactors = FALSE)
  cats <- list(codes_row = c("1", "2", "3", "4"), opciones = c("Rojo", "Azul", "NS/NR", "Verde"))
  out <- .cruces_tabla_ordenar(cats, data, "color", "so", survey, "desc", character(0), NULL)
  expect_equal(out$opciones, c("Azul", "Verde", "Rojo", "NS/NR"))
  expect_equal(out$codes_row, c("2", "4", "1", "3"))
  escala <- .cruces_tabla_ordenar(cats, data, "color", "so", survey, "desc", "colores", NULL)
  expect_equal(escala$opciones, cats$opciones)
})

test_that("una lista de tres opciones con dos observadas se sigue ordenando por frecuencia", {
  idx <- .orden_por_frecuencia_idx(c("Rojo", "Azul"), c(2, 8), "desc",
    etiquetas_instrumento = c("Rojo", "Azul", "Verde"))
  expect_equal(idx, c(2L, 1L))
  expect_equal(.orden_por_frecuencia_idx(c("Rojo", "Azul"), c(2, 8), "desc"), c(1L, 2L))
  data <- data.frame(color = c(rep("1", 2), rep("2", 8)), stringsAsFactors = FALSE)
  survey <- data.frame(name = "color", type = "select_one colores", label = "Color", stringsAsFactors = FALSE)
  orders_list <- list(color = list(names = c("1", "2", "3"), labels = c("Rojo", "Azul", "Verde")))
  tab <- .freq_tabla_archivo(data, "color", survey = survey, orders_list = orders_list,
    mostrar_todo = FALSE, orden = "desc")
  expect_equal(tab$Opciones, c("Azul", "Rojo", "Total"))
})

test_that("Cruces decide la dicotomía con la lista del instrumento", {
  data <- data.frame(color = c(rep("1", 2), rep("2", 8)), stringsAsFactors = FALSE)
  survey <- data.frame(name = "color", type = "select_one colores", label = "Color", stringsAsFactors = FALSE)
  cats <- list(codes_row = c("1", "2"), opciones = c("Rojo", "Azul"),
               lista_instrumento = c("Rojo", "Azul", "Verde"))
  out <- .cruces_tabla_ordenar(cats, data, "color", "so", survey, "desc", character(0), NULL)
  expect_equal(out$opciones, c("Azul", "Rojo"))
})
