# Caso real (10-12): el texto de un "Otro" se codificó como pregunta abierta y
# después se emparejó con su cerrada. Los códigos quedaban bajo el texto y, al
# aplicar, salían dos veces (la cerrada y `<texto>_recod`). Al unir, los códigos
# pasan a la cerrada y el texto queda sin códigos propios.

g <- function(codigo, etiqueta, respuestas = character(0), origen = "nuevo") {
  list(id = paste0("g", codigo), codigo = codigo, etiqueta = etiqueta, respuestas = as.list(respuestas), origen = origen)
}

test_that("los códigos del texto se juntan con la opción del mismo nombre y no pisan números", {
  opciones <- c("1" = "Página web", "2" = "Redes sociales", "7" = "Otro")
  madre <- list(g("1", "Página web", origen = "existente"))
  texto <- list(g("1", "Compañeros de estudio", c("por companeros")), g("2", "redes sociales", c("facebook")))
  out <- .codif_unir_grupos_del_texto(madre, texto, opciones, varios = TRUE)
  cods <- vapply(out, function(x) x$codigo, character(1))
  etiq <- vapply(out, function(x) x$etiqueta, character(1))
  expect_identical(cods, c("1", "8", "2"))
  expect_identical(etiq[[2]], "Compañeros de estudio")
  # "redes sociales" es la opción 2 aunque la cerrada no la tuviera guardada.
  expect_identical(out[[3]]$origen, "existente")
  expect_identical(unlist(out[[3]]$respuestas), "facebook")
})

test_that("en opción única una respuesta queda con un solo código: manda lo del texto", {
  madre <- list(g("6", "Sesiones de clase", c("me lo conto un docente"), origen = "existente"))
  texto <- list(g("1", "Docentes", c("me lo conto un docente")))
  unica <- .codif_unir_grupos_del_texto(madre, texto, varios = FALSE)
  expect_length(unlist(unica[[1]]$respuestas), 0L)
  multiple <- .codif_unir_grupos_del_texto(madre, texto, varios = TRUE)
  expect_identical(unlist(multiple[[1]]$respuestas), "me lo conto un docente")
})

test_that("al unir, los códigos del texto pasan a la cerrada y el texto deja de estar marcado", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  draft <- list(rows = list(
    list(parent = "canales", tipo = "select_multiple", text_col = "canales_otro", list_norm = ""),
    list(parent = "canales_otro", tipo = "text", text_col = "")
  ))
  codif_set(sid, "familias_draft", draft)
  codif_set(sid, "marcadas", list(canales_otro = TRUE))
  codif_set(sid, "grupos_recod", list(canales_otro = list(g("1", "Compañeros", c("por companeros")))))

  expect_identical(codif_absorber_codigos_del_otro(sid), "canales_otro")
  mapa <- codif_get(sid, "grupos_recod")
  expect_null(mapa$canales_otro)
  expect_identical(unlist(mapa$canales[[1]]$respuestas), "por companeros")
  expect_identical(unlist(codif_get(sid, "respuestas_recod")$canales), "por companeros")
  expect_null(codif_get(sid, "marcadas")$canales_otro)
  # Idempotente: una segunda pasada no mueve nada ni duplica.
  expect_length(codif_absorber_codigos_del_otro(sid), 0L)
  expect_length(codif_get(sid, "grupos_recod")$canales, 1L)
})

test_that("el código nuevo salta los ocupados, también los especiales de 70 en adelante", {
  expect_identical(.codif_codigo_siguiente(c("1", "2")), "3")
  expect_identical(.codif_codigo_siguiente(c("98", "99")), "100")
  expect_identical(.codif_codigo_siguiente(c("1", "2", "3", "70", "71", "72")), "4")
  expect_identical(.codif_codigo_siguiente(c("69", "70", "71")), "72")
})

test_that("en opción única modo hijo el texto conserva su catálogo propio", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(
    codif_inst_cached = function(...) list(),
    .choices_lookup = function(...) c("1" = "Docentes", "2" = "Afiches", "9" = "Otro")
  )
  draft <- list(rows = list(
    list(parent = "medio", tipo = "select_one", modo_so = "hijo", text_col = "medio_otro", list_norm = "medios")
  ))
  codif_set(sid, "familias_draft", draft)
  codif_set(sid, "grupos_recod", list(medio_otro = list(
    g("1", "Docentes", c("un profesor")),
    g("2", "Radio", c("por la radio"))
  )))
  expect_identical(codif_absorber_codigos_del_otro(sid), "medio_otro")
  grupos <- codif_get(sid, "grupos_recod")$medio
  expect_identical(vapply(grupos, function(x) x$origen, character(1)), c("nuevo", "nuevo"))
  # Sin opciones de por medio, los números del texto no se renumeran.
  expect_identical(vapply(grupos, function(x) x$codigo, character(1)), c("1", "2"))
})
