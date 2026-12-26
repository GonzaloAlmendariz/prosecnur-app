# Material impreso por encuestador (ADR 0170): qué lleva cada persona, el PDF que recibe y qué cambió desde entonces.

T1 <- "150101001001"; T2 <- "150101001002"; R1 <- "150101001009"

.mtpe_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid)
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001"),
    list(codigo_pulso = "P930", nombre = "Encuestadora Ejemplo Dos", dni = "40000002")))
  .session_env[[sid]] <- s
  sid
}

.mtpe_codigo_error <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.mtpe_persona <- function(g, cod) Find(function(p) identical(p$codigo, cod), g$personas)

test_that("cada persona lleva sus titulares y el reemplazo de su titular; lo que falta asignar se cuenta", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  g0 <- collection_territorial_por_encuestador_get(sid)
  expect_length(g0$personas, 0L)
  expect_identical(g0$sin_encuestador, 2L)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  antes <- session_get(sid)
  g <- collection_territorial_por_encuestador_get(sid)
  expect_identical(session_get(sid), antes)  # lectura pura
  expect_identical(g$sin_encuestador, 1L)
  p <- .mtpe_persona(g, "P844")
  expect_identical(c(p$titulares, p$reemplazos, p$encuestas), c(1L, 1L, 5L))  # las encuestas del reemplazo no se suman
  expect_identical(p$estado, "sin_generar")
  expect_false(grepl("40000001", jsonlite::toJSON(g, auto_unbox = TRUE)))
})

test_that("tras imprimir queda al día; al reasignar dice qué entró y qué salió, y quien quedó sin UMP sigue en la lista", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844"), list(id_manzana = T2, codigo = "P930")))
  t <- .mtpe_trabajo(sid, NULL, NULL, list(piezas = "ruteo", con_reemplazos = FALSE))
  .mtpe_registrar(sid, t$cid, t$opciones, t$huellas)
  g <- collection_territorial_por_encuestador_get(sid)
  expect_identical(vapply(g$personas, `[[`, "", "estado"), c("al_dia", "al_dia"))
  expect_identical(unlist(g$opciones$piezas), "ruteo")  # la elección queda para la próxima vez
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P930"), list(id_manzana = T2, codigo = "P930")))
  g <- collection_territorial_por_encuestador_get(sid)
  expect_identical(.mtpe_persona(g, "P930")$estado, "cambio")
  expect_identical(.mtpe_persona(g, "P930")$entran, list("UMP 1"))
  expect_identical(.mtpe_persona(g, "P844")$salen, list("UMP 1"))
  expect_identical(.mtpe_persona(g, "P844")$titulares, 0L)
})

test_that("solo lo que cambió: las hojas de la UMP que entra y, en la relación, la que se devuelve", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  op <- list(piezas = c("ruteo", "carta"), con_reemplazos = FALSE, doble_cara = FALSE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844"), list(id_manzana = T2, codigo = "P930")))
  t <- .mtpe_trabajo(sid, NULL, NULL, op); .mtpe_registrar(sid, t$cid, t$opciones, t$huellas)
  expect_identical(.mtpe_codigo_error(.mtpe_trabajo(sid, NULL, NULL, op, solo_cambios = TRUE)), "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR")
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P930"), list(id_manzana = T2, codigo = "P930")))
  dibujar <- function(cod) {
    x <- .mtpe_trabajo(sid, NULL, cod, op, solo_cambios = TRUE)
    f <- tempfile(fileext = ".pdf"); collection_territorial_por_encuestador_dibujar(x$trabajo, f)
    list(t = x, txt = pdftools::pdf_text(f))
  }
  recibe <- dibujar("P930")
  expect_identical(vapply(recibe$t$trabajo$personas[[1]]$unidades, `[[`, "", "unit_id"), T1)
  expect_length(recibe$txt, 3L)  # la relación y la hoja de ruteo de UMP 1 por las dos caras
  expect_match(recibe$txt[[1]], "Cambios en el material")
  expect_match(recibe$txt[[1]], "1 por entregar")
  entrega <- dibujar("P844")
  expect_length(entrega$txt, 1L)
  expect_match(entrega$txt[[1]], "Por devolver")
  expect_match(entrega$txt[[1]], "UMP 1")
  expect_match(entrega$txt[[1]], "UMP que cambian")
  # Por cuotas el material va por ficha o zona: la relación habla de unidades.
  cuotas <- entrega$t$trabajo; cuotas$kind <- "cuotas"
  f <- tempfile(fileext = ".pdf"); collection_territorial_por_encuestador_dibujar(cuotas, f)
  expect_match(pdftools::pdf_text(f)[[1]], "Unidades que cambian")
  expect_no_match(pdftools::pdf_text(f)[[1]], "UMP que cambian")
  todo <- .mtpe_trabajo(sid, NULL, NULL, op, solo_cambios = TRUE)
  .mtpe_registrar(sid, todo$cid, todo$opciones, todo$huellas)
  g <- collection_territorial_por_encuestador_get(sid)
  expect_identical(vapply(g$personas, `[[`, "", "codigo"), "P930")  # P844 ya devolvió lo suyo
  expect_identical(g$personas[[1]]$estado, "al_dia")
})

test_that("se reimprime la UMP cuyos datos impresos son otros, no las demás", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844"), list(id_manzana = T2, codigo = "P844")))
  t <- .mtpe_trabajo(sid, NULL, NULL, list(piezas = "ruteo", con_reemplazos = FALSE))
  otra <- t$huellas; otra$P844$por_unidad[[T1]] <- "otra"; otra$P844$huella <- "otra"
  .mtpe_registrar(sid, t$cid, t$opciones, otra)
  x <- .mtpe_trabajo(sid, NULL, NULL, list(piezas = "ruteo"), solo_cambios = TRUE)
  expect_identical(vapply(x$trabajo$personas[[1]]$unidades, `[[`, "", "unit_id"), T1)
})

test_that("un supervisor nuevo cambia lo impreso", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  t <- .mtpe_trabajo(sid, NULL, "P844", list(piezas = "ruteo"))
  .mtpe_registrar(sid, t$cid, t$opciones, t$huellas)
  collection_territorial_asignacion_put(sid, asignacion = NULL, supervisores = list(mesa = "Mesa Uno", campo = list(`150101` = "Campo Uno")))
  expect_identical(.mtpe_persona(collection_territorial_por_encuestador_get(sid), "P844")$estado, "cambio")
})

test_that("el PDF de una persona: relación con firmas, y un juego por UMP que con doble cara empieza en hoja nueva", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  dibujar <- function(...) {
    t <- .mtpe_trabajo(sid, NULL, "P844", list(piezas = c("relacion", "carta", "ruteo", "consolidados"), ...))
    f <- tempfile(fileext = ".pdf")
    r <- collection_territorial_por_encuestador_dibujar(t$trabajo, f)
    list(r = r, txt = pdftools::pdf_text(f))
  }
  una <- dibujar(doble_cara = FALSE, con_reemplazos = FALSE)
  expect_identical(una$r$paginas, 5L)  # relación, carta, ruteo por las dos caras y consolidados
  expect_match(una$txt[[1]], "Relación de entrega")
  expect_match(una$txt[[1]], "Encuestador Ejemplo Uno")
  expect_match(una$txt[[1]], "Devolución del material")
  expect_match(una$txt[[1]], "Cada UMP lleva hoja de ruteo y hoja de consolidados.", fixed = TRUE)
  expect_false(any(grepl("40000001", una$txt)))
  doble <- dibujar(doble_cara = TRUE, con_reemplazos = FALSE)
  expect_match(doble$txt[[3]], "Carta de presentación")
  expect_identical(which(grepl("Hoja de ruteo", doble$txt))[1] %% 2L, 1L)
  con <- dibujar(doble_cara = FALSE, con_reemplazos = TRUE)
  expect_match(con$txt[[1]], "Reemplaza a UMP 1")
  expect_identical(con$r$umps, 2L)
})

test_that("con 10 UMP y sus mapas la relación lleva las firmas en la misma página; con 11 pasan a la segunda", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  ctx <- .mtp_contexto(sid, NULL, T1, "titulares")
  fila <- list(ump = "UMP 1", distrito = "LIMA", zona = "001", manzana = "A", encuestas = 5L, reemplazo = FALSE,
               enlace = .mtpe_enlace_mapa(-12.05, -77.04))
  paginas <- function(n) {
    p <- list(codigo = "P844", nombre = "Encuestador Ejemplo Uno", supervisor = "", kind = "ump", encuestas = 5L * n, filas = rep(list(fila), n))
    f <- tempfile(fileext = ".pdf")
    .mtpe_relacion_pdf(ctx, p, c("carta", "fichas", "ruteo", "consolidados"), f)
    pdftools::pdf_text(f)
  }
  diez <- paginas(10L)
  expect_length(diez, 1L)
  expect_match(diez, "Devolución del material")
  expect_length(paginas(11L), 2L)
})

test_that("con varias personas sale un ZIP con un PDF por persona", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844"), list(id_manzana = T2, codigo = "P930")))
  t <- .mtpe_trabajo(sid, NULL, NULL, list(piezas = "ruteo"))
  f <- tempfile(fileext = ".zip")
  collection_territorial_por_encuestador_dibujar(t$trabajo, f)
  expect_length(zip::zip_list(f)$filename, 2L)
  expect_match(zip::zip_list(f)$filename, "^P(844|930).*[.]pdf$")
})

test_that("sin documentos o sin UMP no se genera; una muestra que cambió, tampoco", {
  sid <- .mtpe_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mtpe_codigo_error(.mtpe_trabajo(sid, NULL, NULL, list())), "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR")
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  expect_identical(.mtpe_codigo_error(.mtpe_trabajo(sid, NULL, NULL, list(piezas = list()))), "E_COLLECTION_TERRITORIAL_POR_ENCUESTADOR")
  s <- session_get(sid); s$hojas_ruta_runs$field$workspace_outputs$sample$seed <- 9L; .session_env[[sid]] <- s
  expect_identical(.mtpe_codigo_error(.mtpe_trabajo(sid, NULL, NULL, list())), "E_COLLECTION_TERRITORIAL_DESACTUALIZADA")
})

test_that("el enlace del mapa lleva latitud y longitud; sin cartografía queda vacío", {
  u <- list(list(unit_id = "A", ubigeo = "150101"), list(unit_id = "B", ubigeo = "990101"))
  e <- .mtpe_enlaces(u, puntos = function(ub, ids) if (ub == "150101") data.frame(lat = -12.046374, lon = -77.042793) else NULL)
  expect_identical(unname(e), c("https://www.google.com/maps/search/?api=1&query=-12.04637%2C-77.04279", NA))
})
