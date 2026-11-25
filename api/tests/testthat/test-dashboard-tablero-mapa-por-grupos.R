# Un mapa comparado por una pregunta en un solo pedido (dashboard_tablero_mapa_por_grupos.R).
#
# Lo que fija este archivo:
#   1. Con una pregunta de seis grupos, el pedido trae los seis mapas: cada uno es el resultado
#      del bloque con el filtro de su grupo (el estado de página que lee el paquete), y la cifra
#      de un área sale a mano.
#   2. Las causas de no comparar son las de la regla de comparar: misma pregunta, pregunta sin
#      declarar como filtro, un bloque que no es un mapa.
#   3. La ruta POST /api/dashboard/tablero/mapa/grupos responde lo mismo y rechaza un cuerpo ajeno.

source("setup-load-all.R")

.tmg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.TMG_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                     list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                     list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.tmg_bloque <- function(id, tipo, consulta, fila = 0L, aspecto = NULL) {
  b <- list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L), consulta = consulta)
  if (!is.null(aspecto)) b$aspecto <- aspecto
  b
}

.tmg_doc <- function() list(
  mostrar_casos = TRUE,
  cortes = list(variables = list("M4_employment", "E2_sex"), cruzar_dos = FALSE),
  territorio = list(variable = "M5_district", nivel = "distrito", ambitos = .TMG_AMBITOS),
  paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
    .tmg_bloque("resultado", "mapa_resultado", list(medida = "frecuencia", variables = list("A7_trust")), aspecto = list(codigo = "1")),
    .tmg_bloque("barras", "barras", list(medida = "frecuencia", variables = list("A7_trust")), 4L)))))

.tmg_guardar <- function(sid) .tablero_guardar(sid, .tmg_doc(), .tablero_leer(session_get(sid))$revision)

test_that("un mapa por una pregunta de seis grupos trae los seis, cada uno con el filtro de su grupo (acnur_acg)", {
  sid <- .tmg_abrir()
  .tmg_guardar(sid)
  d <- .tablero_fuente(sid)$data
  codigos <- unique(as.character(d$M4_employment))
  r <- .tablero_mapa_por_grupos(sid, list(bloque = "resultado", comparar = "M4_employment", corte = NULL, grupos = NULL))
  expect_null(r$causa)
  expect_null(r$motivo)
  expect_identical(r$via, "mapas")
  expect_length(r$grupos, 6L)
  expect_setequal(vapply(r$grupos, `[[`, "", "codigo"), codigos)
  for (g in r$grupos) {
    filtro <- list(list(variable = "M4_employment", codigo = g$codigo))
    expect_identical(g$corte, filtro)
    solo <- .tablero_resolver_documento(sid, "resultado", filtro)$resultados$resultado
    expect_identical(g$resultado$territorio, solo$territorio, info = g$codigo)
    expect_identical(g$n, as.integer(sum(as.character(d$M4_employment) == g$codigo & .peso_vec(d) > 0)), info = g$codigo)
    # Un área a mano: opción 1 de A7_trust sobre quienes respondieron, en el grupo y el distrito.
    a <- Find(function(x) identical(x$codigo, "sjl"), g$resultado$territorio$areas)
    en <- as.character(d$M4_employment) == g$codigo & as.character(d$M5_district) == "sjl" &
      !is.na(d$A7_trust) & nzchar(as.character(d$A7_trust))
    expect_identical(a$base, as.integer(sum(en)), info = g$codigo)
    if (identical(a$estado, "publicable")) {
      expect_equal(a$valor, sum(en & as.character(d$A7_trust) == "1") / sum(en), info = g$codigo)
    }
  }
  # Con los grupos guardados, solo esos.
  r2 <- .tablero_mapa_por_grupos(sid, list(bloque = "resultado", comparar = "M4_employment", corte = NULL,
                                           grupos = codigos[1:4]))
  expect_setequal(vapply(r2$grupos, `[[`, "", "codigo"), codigos[1:4])
})

test_that("las causas de no comparar son las de la regla de comparar (acnur_acg)", {
  sid <- .tmg_abrir()
  .tmg_guardar(sid)
  pedir <- function(bloque, comparar) .tablero_mapa_por_grupos(sid, list(bloque = bloque, comparar = comparar, corte = NULL, grupos = NULL))
  sin <- pedir("resultado", "M3_edu")
  expect_identical(sin$causa$tipo, "mapa_sin_declarar")
  expect_length(sin$grupos, 0L)
  expect_identical(pedir("barras", "M4_employment")$motivo, "tipo")
  e <- tryCatch(pedir("no_existe", "M4_employment"), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_BLOQUE")
})

.tmg_llamar <- function(sid, cuerpo) {
  pr <- mount_dashboard_tablero(plumber::pr())
  endpoints <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(endpoints, function(e) identical(e$path, "/api/dashboard/tablero/mapa/grupos") &&
                        "POST" %in% e$verbs, logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
  req$postBody <- jsonlite::toJSON(cuerpo, auto_unbox = TRUE, null = "null")
  res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
  out <- endpoints[[hit]]$getFunc()(req, res)
  list(status = as.integer(res$status), cuerpo = jsonlite::fromJSON(.tablero_cuerpo_json(out), simplifyVector = FALSE))
}

test_that("POST /mapa/grupos por la ruta: los grupos con su territorio y el cuerpo ajeno rechazado (acnur_acg)", {
  sid <- .tmg_abrir()
  .tmg_guardar(sid)
  filtro <- list(list(variable = "E2_sex", codigo = "1"))
  # Con un filtro de la escena, el grupo suma un segundo filtro: sin cruzar dos no se pide.
  sin <- .tmg_llamar(sid, list(bloque = "resultado", comparar = "M4_employment", corte = filtro))
  expect_identical(sin$status, 200L)
  expect_identical(sin$cuerpo$causa$tipo, "mapa_sin_declarar")
  expect_length(sin$cuerpo$grupos, 0L)
  doc <- .tmg_doc(); doc$cortes$cruzar_dos <- TRUE
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  r <- .tmg_llamar(sid, list(bloque = "resultado", comparar = "M4_employment", corte = filtro))
  expect_identical(r$status, 200L)
  expect_true(r$cuerpo$ok)
  expect_length(r$cuerpo$grupos, 6L)
  g <- r$cuerpo$grupos[[1]]
  expect_true(all(c("codigo", "etiqueta", "n", "corte", "resultado") %in% names(g)))
  expect_length(g$corte, 2L)
  expect_length(g$resultado$territorio$areas, 6L)
  expect_false(is.null(g$resultado$territorio$cuentas$umbral_base_pequena))
  malo <- .tmg_llamar(sid, list(bloque = "resultado", comparar = "M4_employment", otro = 1))
  expect_identical(malo$status, 400L)
  expect_identical(malo$cuerpo$error$code, "E_BAD_REQUEST")
  falta <- .tmg_llamar(sid, list(bloque = "resultado"))
  expect_identical(falta$status, 400L)
})
