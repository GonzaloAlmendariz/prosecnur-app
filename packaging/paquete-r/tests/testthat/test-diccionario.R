publicas <- getNamespaceExports("prosecnur")
argumentos <- function(f) names(formals(getExportedValue("prosecnur", f)))
interno <- asNamespace("prosecnur")

test_that("cada función está en el diccionario y cada argumento tiene su descripción", {
  d <- diccionario()
  expect_setequal(d$funcion, publicas)
  for (f in publicas) {
    x <- diccionario(f)
    expect_identical(x$argumento, if (length(argumentos(f))) argumentos(f) else x$argumento)
    expect_false(anyNA(x$descripcion), info = f)
  }
})

test_that("los argumentos siguen un solo orden y no hay descripciones sin uso", {
  usados <- unique(unlist(lapply(publicas, argumentos)))
  expect_setequal(names(interno$.PQ_ARGUMENTOS), usados)
  for (f in publicas) {
    a <- argumentos(f)
    if ("estudio" %in% a) expect_identical(a[1], "estudio", info = f)
    if (all(c("estudio", "variables") %in% a) && !startsWith(f, "unir_") && f != "unir_columnas") expect_identical(a[2], "variables", info = f)
    if ("motivo" %in% a) expect_identical(a[length(a)], "motivo", info = f)
    if (all(c("cuando", "mensaje", "gravedad") %in% a)) expect_identical(utils::tail(a, 3), c("cuando", "mensaje", "gravedad"), info = f)
  }
})

test_that("la primera palabra dice lo que devuelve", {
  e <- leer_ejemplo()
  expect_s3_class(tabla_variables(e), "data.frame")
  expect_s3_class(grafico_barras(e, "sexo"), "ggplot")
  con_archivo <- grep("^exportar_", publicas, value = TRUE)
  expect_true(all(vapply(con_archivo, function(f) "archivo" %in% argumentos(f), NA)))
  expect_false(any(vapply(setdiff(publicas, c(con_archivo, "leer_codigos")), function(f) "archivo" %in% argumentos(f), NA)))
})

test_that("diccionario() admite secciones, funciones y avisa si no encuentra", {
  expect_true(all(startsWith(diccionario("gráficos")$funcion, "grafico_") | diccionario("gráficos")$funcion == "exportar_grafico"))
  expect_error(diccionario("graficar"), "No hay una sección ni una función")
})
