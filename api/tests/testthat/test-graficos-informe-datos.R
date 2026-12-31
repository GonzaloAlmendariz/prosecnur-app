source("setup-load-all.R")

# Datos del informe (graficos_informe_datos.R): medición anterior escrita (G8), públicos por variable (G12) y
# ediciones por actor (G13).

.id_inst <- function() {
  list(survey = data.frame(name = c("p1", "p2", "p3", "carrera"),
                           type = c("select_one acu", "select_one acu", "select_one acu", "select_one car"),
                           label = c("Los reglamentos se aplican", "Los docentes están actualizados", "La biblioteca atiende", "Carrera"),
                           stringsAsFactors = FALSE),
       choices = data.frame(list_name = c(rep("acu", 5), "car", "car", "car"), name = c(as.character(1:5), "1", "2", "3"),
                            label = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo",
                                      "Totalmente de acuerdo", "Ingeniería civil", "Arquitectura", "Derecho"),
                            stringsAsFactors = FALSE))
}
.id_src <- function() {
  est <- data.frame(p1 = c("5", "4", "1", "2", "5", "5"), p2 = c("5", "5", "4", "1", "1", "2"), p3 = c("1", "4", "4", "2", "2", "5"),
                    carrera = c("1", "1", "1", "2", "2", "2"), stringsAsFactors = FALSE)
  doc <- data.frame(p1 = c("1", "4"), p2 = c("4", "4"), p3 = c("2", "5"), stringsAsFactors = FALSE)
  list(data_sources = list(estudiantes = est, docentes = doc), inst_sources = list(estudiantes = .id_inst(), docentes = .id_inst()))
}
.id_render <- function(f, el, src) { data_sources <- src$data_sources; instrument_sources <- src$inst_sources; f(el) }
.id_con_informe <- function(informe, code) {
  previa <- .informe_activar(informe); on.exit(options(previa), add = TRUE)
  force(code)
}

test_that("normalizar: nada declarado es NULL; lo que no se entiende falla con E_INFORME_INVALIDO", {
  expect_null(.graficos_informe_normalizar(NULL))
  expect_null(.graficos_informe_normalizar(list(publicos = list(origen = "bases"))))
  x <- .graficos_informe_normalizar(list(
    publicos = list(origen = "variable", variable = "carrera", base = "estudiantes"),
    medicion_anterior = list(rotulo = "2024", cifras = "p1: 40; p2: 55.5"),
    ediciones = list(list(id = "civil", rotulo = "Ingeniería civil", filtro = list(carrera = "1")))
  ))
  expect_identical(x$publicos, list(origen = "variable", variable = "carrera", base = "estudiantes"))
  expect_identical(x$medicion_anterior$cifras, list(p1 = 40, p2 = 55.5))
  expect_identical(x$ediciones[[1]]$filtro, list(carrera = "1"))
  codigo <- function(expr) tryCatch(expr, error = function(e) e$code)
  expect_identical(codigo(.graficos_informe_normalizar(list(publicos = list(origen = "carrera")))), "E_INFORME_INVALIDO")
  expect_identical(codigo(.graficos_informe_normalizar(list(publicos = list(origen = "variable")))), "E_INFORME_INVALIDO")
  expect_identical(codigo(.graficos_informe_normalizar(list(medicion_anterior = list(cifras = list(p1 = 140))))), "E_INFORME_INVALIDO")
  expect_identical(codigo(.graficos_informe_normalizar(list(ediciones = list(list(id = "a b", rotulo = "A", filtro = list(x = "1")))))),
                   "E_INFORME_INVALIDO")
  expect_identical(codigo(.graficos_informe_normalizar(list(ediciones = list(list(id = "a", rotulo = "A", filtro = list()))))),
                   "E_INFORME_INVALIDO")
  dos <- list(list(id = "a", rotulo = "A", filtro = list(x = "1")), list(id = "a", rotulo = "B", filtro = list(x = "2")))
  expect_identical(codigo(.graficos_informe_normalizar(list(ediciones = dos))), "E_INFORME_INVALIDO")
})

test_that("G13: la edición filtra cada base que tiene la variable y avisa la que va completa", {
  inf <- .graficos_informe_normalizar(list(ediciones = list(list(id = "civil", rotulo = "Ingeniería civil", filtro = list(carrera = "1")))))
  ed <- .informe_edicion(inf, "civil")
  out <- .informe_filtrar_fuentes(.id_src(), ed)
  expect_identical(nrow(out$data_sources$estudiantes), 3L)
  expect_identical(nrow(out$data_sources$docentes), 2L)
  expect_match(attr(out, "avisos"), "docentes no tiene carrera y va completa")
  expect_null(.informe_edicion(inf, ""))
  expect_identical(.informe_sufijo_archivo(ed), "_civil")
  err <- tryCatch(.informe_edicion(inf, "derecho"), error = identity)
  expect_identical(err$code, "E_INFORME_EDICION")
  expect_match(conditionMessage(err), "están: civil")
  mala <- list(id = "x", rotulo = "X", filtro = list(sede = "1"))
  expect_identical(tryCatch(.informe_filtrar_fuentes(.id_src(), mala), error = function(e) e$code), "E_INFORME_FILTRO")
})

test_that("G13: validar contra las bases rechaza variables que no existen", {
  src <- .id_src()
  ok <- .graficos_informe_normalizar(list(publicos = list(origen = "variable", variable = "carrera", base = "estudiantes")))
  expect_true(.informe_validar_contra_fuentes(ok, src))
  mal <- .graficos_informe_normalizar(list(publicos = list(origen = "variable", variable = "carrera", base = "docentes")))
  expect_identical(tryCatch(.informe_validar_contra_fuentes(mal, src), error = function(e) e$code), "E_INFORME_PUBLICO")
  ed <- .graficos_informe_normalizar(list(ediciones = list(list(id = "s", rotulo = "Sede", filtro = list(sede = "1")))))
  expect_identical(tryCatch(.informe_validar_contra_fuentes(ed, src), error = function(e) e$code), "E_INFORME_FILTRO")
  vars <- .informe_variables_candidatas(src)
  carrera <- Filter(function(v) identical(v$variable, "carrera"), vars)
  expect_length(carrera, 1L)
  expect_identical(vapply(carrera[[1]]$categorias, `[[`, "", "rotulo"), c("Ingeniería civil", "Arquitectura"))
})

test_that("G12: con públicos por variable, cada categoría es un público de la síntesis (cifras de .panorama_datos)", {
  src <- .id_src()
  inf <- .graficos_informe_normalizar(list(publicos = list(origen = "variable", variable = "carrera")))
  el <- p_sintesis_calor(vars = "estudiantes$*", corte = "4,5")
  datos <- .id_con_informe(inf, .sintesis_datos(el, src))
  expect_identical(levels(datos$publico), c("Ingeniería civil", "Arquitectura"))
  # La cifra de cada público es la de la base filtrada por su categoría, con la misma función.
  civil <- list(data_sources = list(civil = src$data_sources$estudiantes[1:3, ]), inst_sources = list(civil = .id_inst()))
  esperado <- .panorama_datos("civil$*", "4,5", civil, decimales = 0L)   # como la síntesis, que escribe enteros
  got <- datos[as.character(datos$publico) == "Ingeniería civil", ]
  expect_equal(got$valor[match(esperado$item, got$item)], esperado$valor)
  # Sin informe, la base entera es un público.
  expect_identical(nlevels(.sintesis_datos(el, src)$publico), 1L)
  # Con dos bases, cada base sigue siendo un público aunque el informe diga variable.
  el2 <- p_sintesis_calor(vars = c("estudiantes$p1", "docentes$p1"), corte = "4,5")
  expect_identical(nlevels(.id_con_informe(inf, .sintesis_datos(el2, src))$publico), 2L)
})

test_that("G12: el dibujo sale con un público por categoría", {
  src <- .id_src()
  inf <- .graficos_informe_normalizar(list(publicos = list(origen = "variable", variable = "carrera", base = "estudiantes")))
  p <- .id_con_informe(inf, .id_render(.render_sintesis_puntos, p_sintesis_puntos(vars = "estudiantes$*", corte = "4,5"), src))
  expect_s3_class(p, "ggplot")
  expect_setequal(as.character(unique(attr(p, "pulso_espec")$celdas$publico)), c("Ingeniería civil", "Arquitectura"))
})

test_that("G8: la pendiente con una base usa la medición anterior escrita en el informe", {
  src <- .id_src()
  el <- p_sintesis_pendiente(vars = "estudiantes$*", corte = "4,5")   # una base sin `anterior`: se arma
  # Sin medición anterior en el informe, falla al dibujar con su causa.
  err <- tryCatch(.id_render(.render_sintesis_pendiente, el, src), error = identity)
  expect_identical(err$code, "E_SINTESIS_MEDICIONES")
  expect_match(conditionMessage(err), "necesita la medición anterior")
  inf <- .graficos_informe_normalizar(list(medicion_anterior = list(rotulo = "2024", cifras = list(p1 = 40, p2 = 55, p9 = 10))))
  p <- .id_con_informe(inf, .id_render(.render_sintesis_pendiente, el, src))
  expect_s3_class(p, "ggplot")
  e <- attr(p, "pulso_espec")
  expect_identical(e$mediciones, c("2024", "Medición actual"))
  celdas <- e$celdas[as.character(e$celdas$publico) == "2024", ]
  expect_identical(celdas$texto[match(c("p1", "p2"), celdas$item)], c("40%", "55%"))
  expect_false("p3" %in% celdas$item)   # sin cifra anterior escrita, p3 solo tiene la medición actual
  # Cifras de otras preguntas: falla con la lista, no dibuja una pendiente vacía.
  otra <- .graficos_informe_normalizar(list(medicion_anterior = list(cifras = list(p9 = 10))))
  expect_identical(tryCatch(.id_con_informe(otra, .id_render(.render_sintesis_pendiente, el, src)), error = function(e) e$code),
                   "E_SINTESIS_MEDICIONES")
})

test_that("el autosave del editor no borra los datos del informe y la config los normaliza", {
  previa <- list(informe = list(publicos = list(origen = "variable", variable = "carrera", base = "")))
  expect_identical(.graficos_conservar_campos_backend(list(), previa)$informe, previa$informe)
  expect_false("informe" %in% names(.graficos_unknown_fields(list(informe = list(), rara = 1))))
})

# ---- Endpoint y paso al worker ---------------------------------------------------------------------------------------

.id_post <- function(pr, sid, path, cuerpo) {
  body <- charToRaw(enc2utf8(as.character(jsonlite::toJSON(cuerpo, auto_unbox = TRUE, null = "null"))))
  req <- as.environment(list(REQUEST_METHOD = "POST", PATH_INFO = path, QUERY_STRING = "", CONTENT_TYPE = "application/json",
                             HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid, `content-type` = "application/json"),
                             bodyRaw = body,
                             rook.input = list(read = function(...) body, rewind = function() invisible(0), read_lines = function(...) rawToChar(body))))
  res <- pr$call(req)
  list(status = as.integer(res$status), body = jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE))
}
.id_get <- function(pr, sid, path) {
  req <- as.environment(list(REQUEST_METHOD = "GET", PATH_INFO = path, QUERY_STRING = "",
                             HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid),
                             rook.input = list(read = function(...) raw(0), rewind = function() invisible(0), read_lines = function(...) character())))
  res <- pr$call(req)
  list(status = as.integer(res$status), body = jsonlite::fromJSON(as.character(res$body), simplifyVector = FALSE))
}

test_that("POST /api/graficos/datos-informe guarda lo normalizado, valida contra las bases y el GET lo devuelve", {
  skip_if_not_installed("plumber")
  src <- .id_src()
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "estudio", list(bases = list(estudiantes = list(nombre = "estudiantes"), docentes = list(nombre = "docentes")),
                                   active_base = "estudiantes", processing_mode = "multibase"))
  session_set(sid, "rp_data_sources", src$data_sources); session_set(sid, "rp_inst_sources", src$inst_sources)
  .graficos_config_set(sid, list(plan = list(slides = list())))
  pr <- mount_graficos_informe(plumber::pr_set_serializer(plumber::pr(), .api_serializer()))
  r <- .id_post(pr, sid, "/api/graficos/datos-informe", list(informe = list(
    publicos = list(origen = "variable", variable = "carrera", base = "estudiantes"),
    ediciones = list(list(id = "civil", rotulo = "Ingeniería civil", filtro = list(carrera = list("1")))))))
  expect_identical(r$status, 200L)
  expect_identical(.graficos_config_get(sid)$informe$publicos$variable, "carrera")
  # La regla de la casa del autosave: un guardado del editor sin `informe` no lo borra.
  cfg <- .graficos_conservar_campos_backend(.graficos_normalize_config(list(plan = list(slides = list())), sid = sid),
                                            .graficos_config_get(sid))
  expect_identical(cfg$informe$ediciones[[1]]$id, "civil")
  # Lo que no existe en las bases: 400 con su código.
  r2 <- .id_post(pr, sid, "/api/graficos/datos-informe", list(informe = list(publicos = list(origen = "variable", variable = "sede"))))
  expect_identical(r2$status, 400L)
  expect_identical(r2$body$error$code %||% r2$body$code, "E_INFORME_PUBLICO")
  g <- .id_get(pr, sid, "/api/graficos/datos-informe")
  expect_identical(g$body$informe$ediciones[[1]]$rotulo, "Ingeniería civil")
  expect_true("carrera" %in% vapply(g$body$variables, `[[`, "", "variable"))
  expect_true("p1" %in% vapply(g$body$preguntas, `[[`, "", "variable"))
})

test_that("G8: el diálogo elige las preguntas de la medición anterior de una lista, una por nombre y con su rótulo", {
  src <- .id_src()
  pr <- .informe_preguntas_candidatas(src)
  expect_identical(vapply(pr, `[[`, "", "variable"), c("p1", "p2", "p3", "carrera"))
  expect_identical(pr[[1]]$rotulo, "Los reglamentos se aplican")
  expect_identical(as.character(pr[[1]]$bases), c("estudiantes", "docentes"))
  expect_identical(as.character(pr[[4]]$bases), "estudiantes")
  expect_length(.informe_preguntas_candidatas(list()), 0L)
})

test_that("el worker activa los datos del informe y los repone al salir", {
  inf <- .graficos_informe_normalizar(list(medicion_anterior = list(cifras = list(p1 = 40))))
  arg <- .sig_arg_job("sin-sesion", list(informe = inf, plan = list(slides = list())))
  expect_identical(arg$significancia$graficos_config$informe, inf)
  src <- .id_src()
  antes <- getOption("prosecnur.informe")
  previa <- suppressMessages(.sig_informe_preparar(arg$significancia, src$data_sources, src$inst_sources, "estudiantes"))
  expect_identical(.informe_vigente(), inf)
  options(previa)
  expect_identical(getOption("prosecnur.informe"), antes)
})

test_that("G12: dos códigos con el mismo rótulo o un rótulo con $ siguen siendo dos públicos", {
  src <- .id_src()
  inst <- .id_inst()
  inst$choices$label[inst$choices$list_name == "car"] <- c("Sede $ norte", "Sede $ norte", "Derecho")
  src$inst_sources$estudiantes <- inst
  inf <- .graficos_informe_normalizar(list(publicos = list(origen = "variable", variable = "carrera")))
  datos <- .id_con_informe(inf, .sintesis_datos(p_sintesis_calor(vars = "estudiantes$*", corte = "4,5"), src))
  expect_identical(levels(datos$publico), c("Sede $ norte (1)", "Sede $ norte (2)"))
  expect_identical(nrow(datos), 6L)
})

test_that("G12 y G13: con el tipo y la lista en columnas aparte, como los deja el lector del cuestionario, salen las mismas preguntas", {
  src <- .id_src()
  aparte <- function(inst) {
    inst$survey$list_name <- sub("^select_one ", "", inst$survey$type)
    inst$survey$type <- "select_one"
    rbind_aux <- data.frame(name = c("__aux", "abierta"), type = c("select_one acu", "text"), label = c("Auxiliar", "Comentario"),
                            list_name = NA_character_, stringsAsFactors = FALSE)
    inst$survey <- rbind(inst$survey, rbind_aux)
    inst
  }
  leido <- src
  leido$inst_sources <- lapply(src$inst_sources, aparte)
  leido$data_sources <- lapply(src$data_sources, function(d) { d$`__aux` <- d$p1; d$abierta <- "x"; d })
  expect_identical(.informe_variables_candidatas(leido), .informe_variables_candidatas(src))
  expect_identical(.informe_preguntas_candidatas(leido), .informe_preguntas_candidatas(src))
  expect_identical(.informe_categorias(leido$data_sources$estudiantes, leido$inst_sources$estudiantes, "carrera")$rotulo,
                   c("Ingeniería civil", "Arquitectura"))
})
