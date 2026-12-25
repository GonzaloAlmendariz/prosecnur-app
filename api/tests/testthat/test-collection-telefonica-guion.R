# Telefónica › Material › Guion de llamada: guion de partida, guardado con revisión, campos válidos, restaurar y que
# el PUT de la configuración del barrido no lo borre. Fixture sintético.

.tg_tel <- "telefonica.principal"
.tg_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.tg_sesion <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  sid
}

test_that("sin guion guardado se lee el de partida, con sus campos", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_guion_get(sid, .tg_tel)
  expect_false(g$propio)
  expect_identical(g$revision, 0L)
  expect_identical(g$campana, "Barrido de prueba")
  expect_identical(unlist(g$campos), c("Nombre", "Operador", "Estudio"))
  expect_gte(length(g$pasos), 5L)
  expect_identical(g$pasos[[1]]$titulo, "Presentación")
  expect_gte(length(g$objeciones), 3L)
  # El guion de partida solo usa campos que existen.
  todos <- unlist(lapply(c(g$pasos, g$objeciones), function(x) .mtg_campos_de(paste(unlist(x), collapse = " "))))
  expect_true(all(todos %in% unlist(g$campos)))
  # Lo que solo el estudio sabe va entre corchetes, sin cifras inventadas (la duración no se supone).
  texto <- paste(unlist(lapply(g$pasos, `[[`, "texto")), collapse = " ")
  expect_match(texto, "[minutos]", fixed = TRUE)
  expect_match(texto, "[tema del estudio]", fixed = TRUE)
  expect_false(grepl("\\d+ minutos", texto))
})

test_that("guardar sube la revisión, limpia espacios y persiste por campaña", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  pasos <- list(list(id = "a", titulo = " Saludo ", texto = "Hola, {{ Nombre }}. Soy {{Operador}}."),
                list(id = "a", titulo = "Cierre", texto = "Gracias."))
  r <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = pasos, objeciones = list())
  expect_true(r$propio)
  expect_identical(r$revision, 1L)
  expect_identical(r$pasos[[1]]$titulo, "Saludo")
  # Dos pasos con el mismo id: el segundo recibe uno propio.
  expect_false(identical(r$pasos[[1]]$id, r$pasos[[2]]$id))
  expect_length(r$objeciones, 0L)
  expect_identical(collection_telefonica_guion_get(sid, .tg_tel)$revision, 1L)
  # Sin `objeciones`, se conservan las guardadas.
  r2 <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 1L, pasos = pasos[1])
  expect_length(r2$pasos, 1L)
  expect_length(r2$objeciones, 0L)
})

test_that("el saludo de partida se lee entero y el nombre del estudio en la llamada se guarda con el guion", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_guion_get(sid, .tg_tel)
  expect_match(g$pasos[[1]]$texto, "le llamo por el estudio \"{{Estudio}}\".", fixed = TRUE)
  expect_identical(g$estudio, "")
  r <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, estudio = " Encuesta de servicio ")
  expect_identical(r$estudio, "Encuesta de servicio")
  # Guardar solo los pasos conserva el nombre.
  r <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 1L, pasos = r$pasos)
  expect_identical(r$estudio, "Encuesta de servicio")
  expect_identical(.tg_code(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 2L, estudio = strrep("a", 121))),
                   "E_COLLECTION_TELEFONICA_GUION_INVALIDO")
})

test_that("revisión vieja da 409; campo inexistente, paso vacío o guion sin pasos dan 422", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  ok <- list(list(titulo = "Saludo", texto = "Hola"))
  expect_identical(.tg_code(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 3L, pasos = ok)),
                   "E_COLLECTION_TELEFONICA_GUION_STALE")
  e <- tryCatch(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L,
                                                pasos = list(list(titulo = "Saludo", texto = "Hola {{Apellido}}"))),
                api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_TELEFONICA_GUION_INVALIDO")
  expect_match(conditionMessage(e), "{{Apellido}}", fixed = TRUE)
  expect_identical(.tg_code(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L,
                                                            pasos = list(list(titulo = "", texto = "Hola")))),
                   "E_COLLECTION_TELEFONICA_GUION_INVALIDO")
  expect_identical(.tg_code(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = list())),
                   "E_COLLECTION_TELEFONICA_GUION_INVALIDO")
  expect_identical(collection_telefonica_guion_get(sid, .tg_tel)$revision, 0L)
})

test_that("restaurar vuelve al guion de partida y el PUT de la configuración no toca el guion", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = list(list(titulo = "Uno", texto = "Hola")))
  cfg <- collection_telefonica_config_get(sid, .tg_tel)
  collection_telefonica_config_put(sid, .tg_tel, muestra = 10L, expected_revision = cfg$revision)
  expect_identical(collection_telefonica_guion_get(sid, .tg_tel)$pasos[[1]]$titulo, "Uno")
  r <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 1L, restaurar = TRUE)
  expect_false(r$propio)
  expect_identical(r$pasos[[1]]$titulo, "Presentación")
  # La revisión sigue subiendo: una pestaña que leyó antes de restaurar no guarda encima.
  expect_identical(r$revision, 2L)
  expect_identical(.tg_code(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = list(list(titulo = "Vieja", texto = "x")))),
                   "E_COLLECTION_TELEFONICA_GUION_STALE")
  otra <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 2L, pasos = list(list(titulo = "Dos", texto = "Hola")))
  expect_true(otra$propio)
  expect_identical(otra$revision, 3L)
})

test_that("los estratos que el operador ve en su hoja son campos del guion; uno sensible o ajeno, no", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  cfg <- collection_telefonica_config_get(sid, .tg_tel)
  collection_telefonica_config_put(sid, .tg_tel, estratos = list("Sede", "Puntaje", "Nombre {x}"), sensibles = list("Puntaje"),
                                   expected_revision = cfg$revision)
  g <- collection_telefonica_guion_get(sid, .tg_tel)
  expect_identical(unlist(g$campos), c("Nombre", "Operador", "Estudio", "Sede"))
  pasos <- function(campo) list(list(titulo = "Saludo", texto = sprintf("Le llamo por la atención en {{%s}}.", campo)))
  r <- collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = pasos("Sede"))
  expect_match(r$pasos[[1]]$texto, "{{Sede}}", fixed = TRUE)
  e <- tryCatch(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 1L, pasos = pasos("Puntaje")), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_TELEFONICA_GUION_INVALIDO")
  expect_match(conditionMessage(e), "{{Sede}}", fixed = TRUE)
})

test_that("el caso de ejemplo trae el valor de cada campo que sale de una columna", {
  df <- data.frame(Nombre = c("", "Rosa"), Sede = c("Norte", " Sur "), Responsable = "Ana", stringsAsFactors = FALSE)
  casos <- list(df = df, llave = c("U-1", "U-2"), cuota = c("a", "a"), telefonos = character(0))
  x <- .mtca_ejemplo(casos, c(.MTG_CAMPOS, "Sede", "Turno"))
  expect_identical(x$caso, "U-2")
  expect_identical(x$datos, list(list(campo = "Sede", valor = "Sur")))
})

test_that("un paso puede ser una indicación para el operador, y un guion anterior a la marca conserva la de partida", {
  sid <- .tg_sesion(); on.exit(session_delete(sid), add = TRUE)
  marcas <- function(g) vapply(g$pasos, function(p) isTRUE(p$indicacion), NA)
  expect_identical(which(marcas(collection_telefonica_guion_get(sid, .tg_tel))), 5L)
  pasos <- list(list(id = "a", titulo = "Saludo", texto = "Hola.", indicacion = FALSE),
                list(id = "b", titulo = "Registro", texto = "Anote el código.", indicacion = TRUE))
  expect_identical(marcas(collection_telefonica_guion_put(sid, .tg_tel, expected_revision = 0L, pasos = pasos)), c(FALSE, TRUE))
  # Guardado sin la marca, como lo dejaba la versión anterior.
  s <- session_get(sid)
  s$material_telefonica_guion[[.tg_tel]]$pasos <- list(list(id = "saludo", titulo = "Saludo", texto = "Hola."),
                                                       list(id = "encuesta", titulo = "Encuesta", texto = "Abra la encuesta."))
  .session_env[[sid]] <- s
  expect_identical(marcas(collection_telefonica_guion_get(sid, .tg_tel)), c(FALSE, TRUE))
})
