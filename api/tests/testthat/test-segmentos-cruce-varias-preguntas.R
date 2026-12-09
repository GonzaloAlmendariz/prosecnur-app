# Enmienda 2026-12-08 al ADR 0107: un segmento de cruce puede salir de varias
# preguntas de una misma base, cada una con su mapa a la misma escala. Caso
# tipo: el distrito de Lima en `distrito_lima` (con la opción "Otro distrito")
# y los demás en `distrito_otro`. La calculada `cruce_distrito` toma por caso el
# primer valor recodificado no NA en el orden declarado.
#
# Fixture: dos bases separadas en Excel. "2026" trae el distrito repartido en
# dos preguntas; "2025", en una sola (el segmento de siempre).

.svp_opciones <- function(...) {
  x <- c(...)
  lapply(seq_along(x), function(i) list(codigo = names(x)[[i]], etiqueta = x[[i]]))
}

.svp_escala <- .svp_opciones(ate = "Ate", sjl = "San Juan de Lurigancho", cayma = "Cayma",
                             yanahuara = "Yanahuara")

# Caso a caso: 1 Ate, 2 SJL, 3 "Otro distrito" en Lima; 10 Cayma, 11 Yanahuara fuera.
# Caso 5 trae las dos (Ate y Cayma): gana la primera. Caso 8 sólo trae "Otro" sin
# la segunda: queda sin dato.
.svp_lima <- c("1", "2", "3", "3", "1", NA, "2", "3")
.svp_otro <- c(NA, NA, "10", "11", "10", "10", NA, NA)
.svp_esperado <- c("ate", "sjl", "cayma", "yanahuara", "ate", "cayma", "sjl", NA)

.svp_estudio <- function() {
  sid <- session_create()
  inst_26 <- list(
    survey = data.frame(type = c("select_one lima", "select_one otro"),
                        name = c("distrito_lima", "distrito_otro"),
                        label = c("Distrito (Lima)", "Distrito (otro)"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("lima", "lima", "lima", "otro", "otro"),
                         name = c("1", "2", "3", "10", "11"),
                         label = c("Ate", "San Juan de Lurigancho", "Otro distrito", "Cayma", "Yanahuara"),
                         stringsAsFactors = FALSE)
  )
  data_26 <- data.frame(`_uuid` = sprintf("u%02d", seq_along(.svp_lima)), distrito_lima = .svp_lima,
                        distrito_otro = .svp_otro, check.names = FALSE, stringsAsFactors = FALSE)
  .bv_add_base(sid, "2026", inst_26, .bv_xlsx_bytes(list(data = data_26)), "data_2026.xlsx", "xlsx")
  inst_25 <- list(
    survey = data.frame(type = "select_one d", name = "distrito", label = "Distrito", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "d", name = c("1", "2"), label = c("Ate", "Cayma"), stringsAsFactors = FALSE)
  )
  data_25 <- data.frame(`_uuid` = sprintf("v%02d", 1:4), distrito = c("1", "2", "1", "2"),
                        check.names = FALSE, stringsAsFactors = FALSE)
  .bv_add_base(sid, "2025", inst_25, .bv_xlsx_bytes(list(data = data_25)), "data_2025.xlsx", "xlsx")
  estudio_set_topology(sid, "separate")
  sid
}

.svp_mapa_lima <- list(`1` = "ate", `2` = "sjl", `3` = "")
.svp_mapa_otro <- list(`10` = "cayma", `11` = "yanahuara")

.svp_distrito <- function(adicionales = list(list(origen = "distrito_otro", mapa = .svp_mapa_otro)),
                          mapa_lima = .svp_mapa_lima) list(
  clave = "distrito", etiqueta = "Distrito", escala = .svp_escala,
  por_base = list(
    `2026` = list(origen = "distrito_lima", mapa = mapa_lima, adicionales = adicionales),
    `2025` = list(origen = "distrito", mapa = list(`1` = "ate", `2` = "cayma"))
  )
)

.svp_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.svp_seg <- function(out) out$segmentos[[1]]

# --- Materialización -----------------------------------------------------------

test_that("dos preguntas con mapas distintos se unen en cruce_distrito; si las dos traen valor gana la primera", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  out <- segmentos_guardar(sid, .svp_distrito())
  s <- session_get(sid)
  cv <- s$estudio$bases[["2026"]]$variables_calculadas[[1]]
  expect_identical(cv$nombre, "cruce_distrito")
  expect_identical(cv$regla, "recodificar")
  expect_identical(unlist(cv$variables), c("distrito_lima", "distrito_otro"))
  # El "sin dato" explícito del mapa no entra a la calculada.
  expect_identical(cv$mapa, list(`1` = "ate", `2` = "sjl"))
  expect_identical(cv$mapas_adicionales, list(list(`10` = "cayma", `11` = "yanahuara")))
  expect_identical(as.character(s$rp_data_sources[["2026"]]$cruce_distrito), .svp_esperado)
  # La base con una sola pregunta queda como siempre: sin `mapas_adicionales`.
  cv25 <- s$estudio$bases[["2025"]]$variables_calculadas[[1]]
  expect_identical(unlist(cv25$variables), "distrito")
  expect_null(cv25$mapas_adicionales)
  expect_identical(as.character(s$rp_data_sources[["2025"]]$cruce_distrito), c("ate", "cayma", "ate", "cayma"))
  # La entrada guardada del segmento lleva sus adicionales; la de una sola pregunta no lleva el campo.
  pb <- s$estudio$segmentos_cruce$distrito$por_base
  expect_identical(pb[["2026"]]$adicionales[[1]]$origen, "distrito_otro")
  expect_false("adicionales" %in% names(pb[["2025"]]))
})

test_that("el orden declarado decide: con la otra pregunta primero, gana ella", {
  df <- data.frame(a = c("1", "1", NA), b = c("10", NA, "10"), stringsAsFactors = FALSE)
  cv <- list(nombre = "x", regla = "recodificar", variables = list("a", "b"),
             mapa = list(`1` = "ate"), mapas_adicionales = list(list(`10` = "cayma")),
             escala = .svp_opciones(ate = "Ate", cayma = "Cayma"))
  expect_identical(as.character(base_variables_calcular(df, cv)), c("ate", "ate", "cayma"))
  cv$variables <- list("b", "a")
  cv$mapa <- list(`10` = "cayma"); cv$mapas_adicionales <- list(list(`1` = "ate"))
  expect_identical(as.character(base_variables_calcular(df, cv)), c("cayma", "ate", "cayma"))
})

test_that("recodificar acepta varias variables sólo con mapas_adicionales del mismo largo", {
  columnas <- c("a", "b", "c")
  esc <- .svp_opciones(ate = "Ate", cayma = "Cayma")
  base <- list(nombre = "x", regla = "recodificar", mapa = list(`1` = "ate"), escala = esc)
  err <- function(cv) .svp_code(base_variables_validar_calculada(cv, columnas, character(0)))
  # Sin mapas adicionales, el error de siempre.
  expect_identical(err(modifyList(base, list(variables = list("a", "b")))), "E_BASE_VARIABLE_REGLA_INCOMPLETA")
  # Con un largo que no calza, también.
  expect_identical(err(modifyList(base, list(variables = list("a", "b", "c"),
                                             mapas_adicionales = list(list(`10` = "cayma"))))),
                   "E_BASE_VARIABLE_REGLA_INCOMPLETA")
  # Un mapa adicional fuera de la escala.
  expect_identical(err(modifyList(base, list(variables = list("a", "b"),
                                             mapas_adicionales = list(list(`10` = "lima"))))),
                   "E_BASE_VARIABLE_MAPA_INVALIDO")
  ok <- base_variables_validar_calculada(modifyList(base, list(variables = list("a", "b"),
                                                                mapas_adicionales = list(list(`10` = "cayma")))),
                                         columnas, character(0))
  expect_identical(ok$mapas_adicionales, list(list(`10` = "cayma")))
  uno <- base_variables_validar_calculada(modifyList(base, list(variables = list("a"))), columnas, character(0))
  expect_null(uno$mapas_adicionales)
})

# --- Validación del segmento ---------------------------------------------------------

test_that("una pregunta repetida, un mapa fuera de escala o una adicional sin origen cortan antes de escribir", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  repite_origen <- .svp_distrito(list(list(origen = "distrito_lima", mapa = .svp_mapa_otro)))
  expect_identical(.svp_code(segmentos_guardar(sid, repite_origen)), "E_SEGMENTO_ORIGEN_REPETIDO")
  dos_veces <- .svp_distrito(list(list(origen = "distrito_otro", mapa = .svp_mapa_otro),
                                  list(origen = "distrito_otro", mapa = .svp_mapa_otro)))
  expect_identical(.svp_code(segmentos_guardar(sid, dos_veces)), "E_SEGMENTO_ORIGEN_REPETIDO")
  fuera <- .svp_distrito(list(list(origen = "distrito_otro", mapa = list(`10` = "arequipa"))))
  err <- tryCatch(segmentos_guardar(sid, fuera), api_error = function(e) e)
  expect_identical(err$code, "E_SEGMENTO_MAPA_FUERA_DE_ESCALA")
  expect_equal(err$status, 422)
  expect_match(conditionMessage(err), 'pregunta "distrito_otro"', fixed = TRUE)
  no_existe <- .svp_distrito(list(list(origen = "distrito_xx", mapa = .svp_mapa_otro)))
  expect_identical(.svp_code(segmentos_guardar(sid, no_existe)), "E_SEGMENTO_ORIGEN_INEXISTENTE")
  vacia <- .svp_distrito(list(list(origen = "", mapa = .svp_mapa_otro)))
  expect_identical(.svp_code(segmentos_guardar(sid, vacia)), "E_SEGMENTO_ORIGEN_INEXISTENTE")
  sin_origen <- .svp_distrito()
  sin_origen$por_base$`2026`$origen <- ""
  expect_identical(.svp_code(segmentos_guardar(sid, sin_origen)), "E_SEGMENTO_ORIGEN_INEXISTENTE")
  expect_length(session_get(sid)$estudio$segmentos_cruce %||% list(), 0L)
  expect_length(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas %||% list(), 0L)
  expect_true("E_SEGMENTO_ORIGEN_REPETIDO" %in% errores_registrados()$codigo)
})

# --- Estado (GET) -----------------------------------------------------------------------

test_that("GET devuelve las adicionales con sus códigos sin mapa; la base queda incompleta si a una le faltan", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  seg <- .svp_seg(segmentos_guardar(sid, .svp_distrito()))
  e26 <- seg$por_base[["2026"]]
  expect_identical(e26$estado, "definido")
  expect_identical(names(e26), c("origen", "mapa", "estado", "n_sin_mapa", "codigos_sin_mapa", "adicionales"))
  expect_length(e26$adicionales, 1L)
  expect_identical(names(e26$adicionales[[1]]), c("origen", "mapa", "codigos_sin_mapa", "n_sin_mapa"))
  expect_identical(e26$adicionales[[1]]$origen, "distrito_otro")
  expect_identical(e26$adicionales[[1]]$n_sin_mapa, 0L)
  expect_identical(seg$por_base[["2025"]]$adicionales, list())

  # Yanahuara (11) sin declarar en la segunda pregunta: 1 caso.
  seg2 <- .svp_seg(segmentos_guardar(sid, .svp_distrito(list(list(origen = "distrito_otro",
                                                                   mapa = list(`10` = "cayma"))))))
  e <- seg2$por_base[["2026"]]
  expect_identical(e$estado, "incompleto")
  expect_identical(e$codigos_sin_mapa, list())
  expect_identical(e$adicionales[[1]]$codigos_sin_mapa, list("11"))
  expect_identical(e$adicionales[[1]]$n_sin_mapa, 1L)
  expect_identical(e$n_sin_mapa, 1L)

  # Faltan códigos en las dos: n_sin_mapa de la base suma ambas (3 en Lima: el código 3; 1 en otro).
  seg3 <- .svp_seg(segmentos_guardar(sid, .svp_distrito(list(list(origen = "distrito_otro",
                                                                   mapa = list(`10` = "cayma"))),
                                                        mapa_lima = list(`1` = "ate", `2` = "sjl"))))
  e3 <- seg3$por_base[["2026"]]
  expect_identical(e3$codigos_sin_mapa, list("3"))
  expect_identical(e3$n_sin_mapa, 4L)

  # Por HTTP, la forma del JSON.
  g <- .bv_call(mount_segmentos, "GET", "/api/carga/segmentos", sid)
  back <- jsonlite::fromJSON(jsonlite::toJSON(g, auto_unbox = TRUE, null = "null"), simplifyVector = FALSE)
  pb <- back$segmentos[[1]]$por_base
  expect_identical(pb[["2025"]]$adicionales, list())
  expect_identical(pb[["2026"]]$adicionales[[1]]$codigos_sin_mapa, list("11"))
  expect_identical(pb[["2026"]]$adicionales[[1]]$mapa, list(`10` = "cayma"))
})

test_that("POST por HTTP con adicionales materializa y un repetido responde 422 con su código", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  p <- .bv_call(mount_segmentos, "POST", "/api/carga/segmentos", sid, body = .svp_distrito())
  expect_true(isTRUE(p$ok))
  expect_identical(p$segmentos[[1]]$por_base[["2026"]]$adicionales[[1]]$origen, "distrito_otro")
  expect_identical(as.character(session_get(sid)$rp_data_sources[["2026"]]$cruce_distrito), .svp_esperado)
  res <- plumber:::PlumberResponse$new()
  ep <- .bv_endpoint(mount_segmentos, "POST", "/api/carga/segmentos")
  mal <- ep$getFunc()(req = .bv_req(sid, .svp_distrito(list(list(origen = "distrito_lima")))), res = res)
  expect_identical(mal$error$code %||% mal$code, "E_SEGMENTO_ORIGEN_REPETIDO")
  expect_identical(as.integer(res$status), 422L)
})

# --- Persistencia ---------------------------------------------------------------------------

test_that("las adicionales viajan en el .pulso y reabrir da lo mismo", {
  sid <- .svp_estudio()
  segmentos_guardar(sid, .svp_distrito())
  antes <- segmentos_consultar(sid)
  tmp <- tempfile(fileext = ".pulso")
  on.exit({ unlink(tmp, force = TRUE); session_delete(sid) }, add = TRUE)
  expect_true(build_pulso(sid, tmp, project_name = "Distritos")$ok)
  res <- load_pulso(tmp)
  sid2 <- res$session_id
  on.exit(session_delete(sid2), add = TRUE)
  .pulso_rebuild_estudio_runtime_sources(sid2)
  expect_identical(segmentos_consultar(sid2)$segmentos, antes$segmentos)
  expect_identical(session_get(sid2)$estudio$segmentos_cruce$distrito$por_base[["2026"]]$adicionales,
                   session_get(sid)$estudio$segmentos_cruce$distrito$por_base[["2026"]]$adicionales)
  expect_identical(as.character(estudio_data_sources(sid2)[["2026"]]$cruce_distrito), .svp_esperado)
})

test_that("un estado guardado sin adicionales se lee igual que antes", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  segmentos_guardar(sid, .svp_distrito(adicionales = NULL))
  s <- session_get(sid)
  # Lo que dejaba un .pulso anterior a la enmienda: entrada { origen, mapa } y calculada de una variable.
  viejo <- s$estudio$segmentos_cruce$distrito
  expect_identical(names(viejo$por_base[["2026"]]), c("origen", "mapa"))
  cv <- s$estudio$bases[["2026"]]$variables_calculadas[[1]]
  expect_identical(unlist(cv$variables), "distrito_lima")
  expect_false("mapas_adicionales" %in% names(cv))
  expect_identical(as.character(s$rp_data_sources[["2026"]]$cruce_distrito),
                   c("ate", "sjl", NA, NA, "ate", NA, "sjl", NA))
  e <- .svp_seg(segmentos_consultar(sid))$por_base[["2026"]]
  expect_identical(e$estado, "definido")
  expect_identical(e$adicionales, list())
  expect_identical(e$n_sin_mapa, 0L)
  # Reescribir el estado a mano sin el campo (como un state.rds viejo) no cambia nada.
  s$estudio$segmentos_cruce$distrito$por_base[["2026"]]$adicionales <- NULL
  .session_env[[sid]] <- s
  expect_identical(.svp_seg(segmentos_consultar(sid))$por_base[["2026"]], e)
})

# --- Dashboard: el mapa lee la variable unida --------------------------------------------------

test_that("el tablero empareja cruce_distrito como variable territorial de un mapa", {
  sid <- .svp_estudio()
  on.exit(session_delete(sid), add = TRUE)
  segmentos_guardar(sid, .svp_distrito())
  fuente <- .tablero_fuente(sid, "2026")
  expect_identical(as.character(fuente$data$cruce_distrito), .svp_esperado)
  territorio <- .tablero_norm_territorio(list(variable = "cruce_distrito", nivel = "distrito", ambitos = list(
    list(codigo = "ate", ubigeo = "150103"), list(codigo = "sjl", ubigeo = "150132"),
    list(codigo = "cayma", ubigeo = "040103"))))
  emp <- .tablero_geo_emparejar(fuente, territorio)
  par <- stats::setNames(vapply(emp$emparejadas, `[[`, "", "ubigeo"), vapply(emp$emparejadas, `[[`, "", "codigo"))
  expect_identical(par[c("ate", "sjl", "cayma")], c(ate = "150103", sjl = "150132", cayma = "040103"))
  # Las categorías salen de la escala del segmento, con su rótulo: la de la segunda pregunta incluida.
  expect_identical(vapply(emp$emparejadas, `[[`, "", "etiqueta")[match("cayma", names(par))], "Cayma")
  # Yanahuara no tiene ubigeo declarado: se lista con su motivo, no se descarta.
  sa <- Filter(function(x) identical(x$codigo, "yanahuara"), emp$sin_area)
  expect_length(sa, 1L)
  expect_identical(sa[[1]]$motivo, "sin_ubigeo")
})
