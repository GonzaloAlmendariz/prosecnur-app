# La lista de variables del explorador (Validación › Explorar) clasifica lo que
# trae una base real de Kobo: la madre de una múltiple llega en minúsculas, los
# `calculate` llegan como texto y la plataforma suma columnas de sistema.

inventario_fixture <- function() {
  survey <- data.frame(
    type = c("select_one sino", "select_multiple medios", "calculate", "text"),
    name = c("consent", "D1_information", "duracion_A_seg", "comentario"),
    label = c("¿Acepta?", "¿Dónde vio los mensajes?", "Duración A", "Comentario"),
    stringsAsFactors = FALSE
  )
  n <- 30L
  data <- data.frame(
    consent = rep(c("1", "2"), length.out = n),
    d1_information.1 = rep(c("1", "0"), length.out = n),
    d1_information.2 = rep(c("0", "1"), length.out = n),
    duracion_A_seg = c("NaN", as.character(seq_len(n - 1L) * 7L)),
    comentario = paste("texto", seq_len(n)),
    kobo_fecha = rep(c("2026-07-01", "2026-07-02", "2026-07-03"), length.out = n),
    `_status` = rep("submitted_via_web", n),
    formhub.uuid = rep("abc", n),
    `__version__` = rep("v1", n),
    check.names = FALSE,
    stringsAsFactors = FALSE
  )
  list(data = data, instrumento = list(survey = survey))
}

variables_de <- function(inv) {
  unlist(lapply(inv$secciones, function(s) lapply(s$variables, function(v) {
    stats::setNames(v$tipo, v$name)
  })))
}

test_that("la múltiple en minúsculas es una sola variable y sus dummies no se listan", {
  f <- inventario_fixture()
  vars <- variables_de(.explorar_inventario(f$data, f$instrumento))
  expect_equal(unname(vars["d1_information"]), "sm")
  expect_false(any(grepl("^d1_information\\.", names(vars))))
})

test_that("un calculate numérico es numérica y una fecha ISO es fecha", {
  f <- inventario_fixture()
  vars <- variables_de(.explorar_inventario(f$data, f$instrumento))
  expect_equal(unname(vars["duracion_A_seg"]), "num")
  expect_equal(unname(vars["kobo_fecha"]), "fecha")
})

test_that("las columnas de sistema de la plataforma no se listan como preguntas", {
  f <- inventario_fixture()
  vars <- variables_de(.explorar_inventario(f$data, f$instrumento))
  expect_false(any(c("_status", "formhub.uuid", "__version__") %in% names(vars)))
  expect_true(all(c("consent", "comentario") %in% names(vars)))
})

test_that("pocos códigos numéricos en texto siguen siendo una única", {
  expect_equal(.explorar_tipo_var("x", df = data.frame(x = rep(c("1", "2", "3"), 10))), "so")
})

test_that("cada sección lleva el rótulo de su grupo en el formulario (ítem 38)", {
  survey <- data.frame(
    type = c("begin_group", "select_one sino", "end_group", "begin_group", "integer", "end_group", "text"),
    name = c("seccion_D_7", "p1", "", "sin_rotulo", "p2", "", "suelta"),
    label = c("Sobre tu futuro y el de tu familia", "¿Acepta?", "", "", "Edad", "", "Comentario"),
    stringsAsFactors = FALSE
  )
  data <- data.frame(p1 = c("1", "2", "1"), p2 = c(15, 16, 17), suelta = c("a", "b", "c"), stringsAsFactors = FALSE)
  inv <- .explorar_inventario(data, list(survey = survey))
  por_nombre <- stats::setNames(inv$secciones, vapply(inv$secciones, `[[`, "", "nombre"))
  expect_identical(por_nombre$seccion_D_7$etiqueta, "Sobre tu futuro y el de tu familia")
  # Un grupo sin rótulo y las preguntas sueltas van sin `etiqueta`: la lista
  # muestra el nombre del grupo o "Sin sección".
  expect_null(por_nombre$sin_rotulo$etiqueta)
  expect_null(por_nombre$General$etiqueta)
  expect_identical(names(por_nombre$seccion_D_7), c("nombre", "etiqueta", "variables"))
})

test_that("P29: un rótulo que difiere del código solo en mayúsculas es un rótulo", {
  surv <- data.frame(name = c("sexo", "p1", "edad"), label = c("Sexo", "p1", "EDAD"), stringsAsFactors = FALSE)
  expect_identical(.explorar_label_from_df(surv, "sexo"), "Sexo")
  expect_identical(.explorar_label_from_df(surv, "p1"), "")
  expect_identical(.explorar_label_from_df(surv, "edad"), "EDAD")
})
