source("setup-load-all.R")

# Preguntas de lugar del estudio (territorio_estudio.R; decisión de Gonzalo, 2026-12-19): se marcan en el editor de
# formularios (`pulso_lugar` en survey, `ubigeo` y `zona` en choices) o, si el formulario no lo hizo, en Procesamiento.
# Datos sintéticos.

.te_inst <- function(marca = "distrito", ubigeo = c("", "40103", "", "")) {
  list(survey = data.frame(name = c("sat", "dist", "otra"), type = c("select_one s", "select_one d", "select_one o"),
                           label = c("Satisfacción", "Distrito de residencia", "Área"), pulso_lugar = c("", marca, ""),
                           stringsAsFactors = FALSE),
       choices = data.frame(list_name = c("s", "s", "d", "d", "d", "d", "o", "o", "o"),
                            name = c("1", "2", "150122", "2", "3", "4", "1", "2", "3"),
                            label = c("No", "Sí", "Miraflores", "Cayma", "Extranjero", "Cerro Colorado", "Arequipa", "Cusco", "Puno"),
                            ubigeo = c("", "", ubigeo, "", "", ""), zona = c("", "", "Sur", "Sur", "", "Norte", "", "", ""),
                            stringsAsFactors = FALSE))
}

test_that("lee la pregunta marcada con su nivel y el ubigeo efectivo de cada opción", {
  l <- territorio_estudio_lugares(.te_inst())
  expect_identical(names(l), "dist")
  expect_identical(l$dist$nivel, "distrito")
  op <- l$dist$opciones
  # Los códigos 1, 2 y 3 de otras listas no se leen como los departamentos 01, 02 y 03.
  # El código ya es ubigeo (Miraflores), el escrito con el cero perdido se completa (Cayma) y sin código queda vacío.
  expect_identical(op$ubigeo, c("150122", "040103", "", ""))
  expect_identical(op$zona, c("Sur", "Sur", "", "Norte"))
  expect_identical(territorio_estudio_ubigeos(l$dist), c("150122" = "150122", "2" = "040103"))
  expect_length(territorio_estudio_lugares(.te_inst(marca = "")), 0L)
  expect_length(territorio_estudio_lugares(.te_inst(marca = "comarca")), 0L)
  expect_identical(territorio_estudio_lugares(.te_inst(marca = "Región"))$dist$nivel, "departamento")
})

test_that("Procesamiento marca, corrige y desmarca sin tocar el formulario, y valida lo que recibe", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "rp_inst", .te_inst(marca = ""))
  r <- territorio_estudio_resumen(sid)
  expect_length(r$lugares, 0L)
  # "otra" tiene nombres de departamentos: se ofrece como candidata.
  expect_true("otra" %in% vapply(r$candidatas, `[[`, "", "variable"))

  r <- territorio_estudio_declarar(sid, list(variable = "otra", nivel = "departamento",
                                             ambitos = list(list(codigo = "1", ubigeo = "04", zona = "Sur"))))
  expect_identical(vapply(r$lugares, `[[`, "", "variable"), "otra")
  expect_identical(r$lugares[[1]]$origen, "procesamiento")
  # Cusco y Puno sin código: el resumen propone su ubigeo por nombre, sin aplicarlo.
  sug <- vapply(r$lugares[[1]]$opciones, function(o) o$sugerido$ubigeo %||% "", "")
  expect_identical(sug[2:3], c("08", "21"))
  expect_identical(r$lugares[[1]]$con_area, 1L)
  # El instrumento crudo no cambia; el de Gráficos y el Dashboard lleva la marca.
  expect_length(territorio_estudio_lugares(estudio_inst_sources_crudas(sid)[[1]]), 0L)
  expect_identical(unname(territorio_estudio_ubigeos(territorio_estudio_lugares(estudio_inst_sources(sid)[[1]])$otra)), "04")

  expect_error(territorio_estudio_declarar(sid, list(variable = "otra", nivel = "departamento", ambitos = list(list(codigo = "9", ubigeo = "04")))),
               class = "api_error")
  expect_error(territorio_estudio_declarar(sid, list(variable = "otra", nivel = "departamento", ambitos = list(list(codigo = "1", ubigeo = "99")))),
               class = "api_error")
  expect_error(territorio_estudio_declarar(sid, list(variable = "otra", nivel = "comarca", ambitos = list())), class = "api_error")

  r <- territorio_estudio_declarar(sid, list(variable = "otra", restablecer = TRUE))
  expect_length(r$lugares, 0L)
})

test_that("desmarcar en Procesamiento una pregunta que el formulario marca la deja fuera y lo dice", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "rp_inst", .te_inst())
  r <- territorio_estudio_declarar(sid, list(variable = "dist", nivel = "ninguno", ambitos = list()))
  expect_length(r$lugares, 0L)
  expect_identical(unlist(r$desmarcadas), "dist")
})

test_that("lee también el instrumento de reporte_instrumento, con el tipo y la lista en columnas separadas", {
  inst <- .te_inst()
  inst$survey$list_name <- c("s", "d", "o")
  inst$survey$type <- "select_one"
  expect_identical(names(territorio_estudio_lugares(inst)), "dist")
  inst$survey$pulso_lugar <- ""
  expect_true("dist" %in% vapply(.territorio_candidatas(inst), `[[`, "", "variable"))
})

test_that("GET y PUT /api/territorio/estudio: responden ok, marcan y rechazan cuerpos inválidos con E_BAD_REQUEST", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "rp_inst", .te_inst(marca = ""))
  testthat::local_mocked_bindings(session_header = function(req) sid, .package = "prosecnurapp")
  pr <- mount_territorio_estudio(plumber::pr())
  eps <- unlist(pr$endpoints, recursive = FALSE)
  ep <- function(verbo) eps[[which(vapply(eps, function(e) identical(e$path, "/api/territorio/estudio") && verbo %in% e$verbs, logical(1)))]]
  llamar <- function(verbo, cuerpo = NULL) {
    req <- new.env(parent = emptyenv()); req$postBody <- cuerpo %||% ""
    res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
    out <- ep(verbo)$getFunc()(req, res)
    list(out = out, status = as.integer(res$status))
  }
  r <- llamar("GET")
  expect_identical(r$status, 200L)
  expect_true(isTRUE(r$out$ok))
  expect_length(r$out$lugares, 0L)

  r <- llamar("PUT", jsonlite::toJSON(list(variable = "otra", nivel = "departamento",
                                           ambitos = list(list(codigo = "1", ubigeo = "04", zona = ""))), auto_unbox = TRUE))
  expect_identical(r$status, 200L)
  expect_identical(vapply(r$out$lugares, `[[`, "", "variable"), "otra")

  expect_identical(llamar("PUT", "{no es json")$status, 400L)
  ajeno <- llamar("PUT", jsonlite::toJSON(list(variable = "otra", otro = 1), auto_unbox = TRUE))
  expect_identical(ajeno$status, 400L)
  expect_identical(ajeno$out$error$code %||% ajeno$out$code, "E_BAD_REQUEST")
})

test_that("renombrar o quitar la base lleva o borra lo marcado en Procesamiento", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio <- list(bases = list(vieja = list(), otra_base = list()), active = "vieja")
  s$territorio_estudio <- list(vieja = list(otra = list(nivel = "departamento")), otra_base = list(x = list(nivel = "distrito")))
  .session_env[[sid]] <- s
  estudio_rename_base(sid, "vieja", "nueva")
  te <- session_get(sid)$territorio_estudio
  expect_false("vieja" %in% names(te))
  expect_identical(te$nueva$otra$nivel, "departamento")
  estudio_remove_base(sid, "otra_base")
  expect_false("otra_base" %in% names(session_get(sid)$territorio_estudio))
})
