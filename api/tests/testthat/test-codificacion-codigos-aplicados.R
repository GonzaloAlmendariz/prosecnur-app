# Aplicar guarda los códigos con que se generó la base codificada y dice qué cambió después.

.cca_rango <- function(codigo, etiqueta, min, max) {
  list(codigo = codigo, etiqueta = etiqueta, origen = "nuevo", respuestas = list(), regla = list(tipo = "between", min = min, max = max))
}

.cca_sesion <- function() {
  sid <- session_create()
  s <- session_get(sid)
  s$codif_por_base <- list(default = list(
    familias_draft = list(rows = list(
      list(parent = "edad", parent_label = "Edad", tipo = "integer", modo_so = "", text_col = "", use = TRUE),
      list(parent = "mejora", parent_label = "Mejora", tipo = "text", modo_so = "", text_col = "", use = TRUE)
    )),
    grupos_recod = list(
      edad = list(.cca_rango("1", "18 a 29", 18, 29), .cca_rango("2", "30 a 44", 30, 44)),
      mejora = list(list(codigo = "1", etiqueta = "Tiempo", origen = "nuevo", respuestas = list("demoran", "esperar menos")))
    ),
    aplicado = TRUE,
    data = data.frame(edad = c("18", "25", "29", "35", "50"), mejora = c("Demoran", "esperar menos", "precio", "", NA),
                      stringsAsFactors = FALSE)
  ))
  .session_env[[sid]] <- s
  sid
}

.cca_entry <- function(sid) session_get(sid)$codif_por_base$default

test_that("cambiar un rango después de aplicar se dice con las dos cifras de cada código", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  codificacion_fijar_codigos_aplicados(sid, "default")
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 0L)
  grupos <- codif_get(sid, "grupos_recod", source = "default")
  grupos$edad[[1]] <- .cca_rango("1", "18 a 24", 18, 24)
  codif_set(sid, "grupos_recod", grupos, source = "default")
  cambios <- codificacion_cambios_de_codigos(sid, "default")
  expect_length(cambios$preguntas, 1L)
  edad <- cambios$preguntas[[1]]
  expect_equal(edad$parent, "edad")
  expect_equal(vapply(edad$codigos, `[[`, 1L, "en_la_base"), c(3L, 1L))
  expect_equal(vapply(edad$codigos, `[[`, 1L, "en_codificar"), c(1L, 1L))
  expect_equal(c(edad$sin_codigo_en_la_base, edad$sin_codigo_en_codificar), c(1L, 3L))
  expect_equal(edad$codigos[[1]]$etiqueta_en_la_base, "18 a 29")
})

test_that("una base aplicada con una versión anterior conserva sus códigos al primer cambio y se pueden restaurar", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  antes <- codif_get(sid, "grupos_recod", source = "default")
  codif_set(sid, "familias_generated", TRUE, source = "default")
  expect_null(.cca_entry(sid)$codigos_aplicados)
  nuevos <- antes
  nuevos$mejora[[1]]$respuestas <- list("demoran", "esperar menos", "precio")
  codif_set(sid, "grupos_recod", nuevos, source = "default")
  nuevos$edad <- NULL
  codif_set(sid, "grupos_recod", nuevos, source = "default")
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 2L)
  cambios <- codificacion_cambios_de_codigos(sid, "default")$preguntas
  mejora <- Filter(function(p) p$parent == "mejora", cambios)[[1]]
  expect_equal(c(mejora$codigos[[1]]$en_la_base, mejora$codigos[[1]]$en_codificar), c(2L, 3L))
  expect_equal(codificacion_restaurar_aplicados(sid, "default")$preguntas, 2L)
  expect_identical(codif_get(sid, "grupos_recod", source = "default"), antes)
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 0L)
})

test_that("volver al código anterior, el orden de las respuestas o una opción sin uso no son un cambio", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  codificacion_fijar_codigos_aplicados(sid, "default")
  g <- codif_get(sid, "grupos_recod", source = "default")
  g$mejora[[1]]$respuestas <- list("Esperar menos", "demoran")
  g$mejora[[2]] <- list(codigo = "9", etiqueta = "Otro", origen = "existente", respuestas = list())
  codif_set(sid, "grupos_recod", g, source = "default")
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 0L)
  g$mejora[[1]]$etiqueta <- "Tiempo de espera"
  codif_set(sid, "grupos_recod", g, source = "default")
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 1L)
})

test_that("si la base se descarta, no queda una codificación aplicada con la cual comparar", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  codificacion_fijar_codigos_aplicados(sid, "default")
  entry <- .codif_strip_applied_state(.cca_entry(sid))
  expect_null(entry$codigos_aplicados)
  expect_equal(.codif_n_cambiadas(entry), 0L)
  s <- session_get(sid)
  s$codif_por_base$default <- entry
  .session_env[[sid]] <- s
  err <- tryCatch(codificacion_restaurar_aplicados(sid, "default"), error = identity)
  expect_equal(err$code, "E_CODIF_SIN_APLICADOS")
})

test_that("un rótulo que ya se escribió en la base codificada no queda pendiente", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  g <- codif_get(sid, "grupos_recod", source = "default")
  g$edad[[1]]$etiqueta <- "18 a 29 años"
  codif_set(sid, "grupos_recod", g, source = "default")
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 1L)
  .codif_aplicados_con_rotulos(sid, "default", "edad", list(list(codigo = "1", despues = "18 a 29 años")))
  expect_equal(.codif_n_cambiadas(.cca_entry(sid)), 0L)
})

test_that("el estado por fase dice cuántas preguntas cambiaron y arrastra a Analítica", {
  sid <- .cca_sesion()
  on.exit(session_delete(sid), add = TRUE)
  codificacion_fijar_codigos_aplicados(sid, "default")
  g <- codif_get(sid, "grupos_recod", source = "default")
  g$edad[[2]]$regla$max <- 60
  codif_set(sid, "grupos_recod", g, source = "default")
  fase <- .proc_fase_codificacion(session_get(sid), list(), "default", list(codificacion_adaptada = TRUE))
  expect_equal(fase$estado, "desactualizada")
  expect_equal(fase$motivo, "codigos_cambiaron")
  expect_equal(fase$causa, "1 pregunta cambió después de aplicar.")
  expect_equal(.proc_fase_salida(TRUE, list("Codificación" = fase), "Analítica")$estado, "desactualizada")
  expect_equal(.codif_texto_cambiadas(2L), "2 preguntas cambiaron después de aplicar.")
})
