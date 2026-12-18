# Casos de cada estado en el índice del paquete (dashboard_tablero_paquete_casos.R; defecto D1).
#
# Lo que fija este archivo: `indice.resumen.casos_por_estado` trae un registro por estado
# del lector, con el nombre de sus archivos de datos, su corte y los casos con la
# definición del bloque de conteo; con varias bases, por base, y una base a la que no se
# le aplica el filtro lo dice con su causa. El verificador del paquete lo exige.

source("setup-load-all.R")

.tpc_abrir <- function(slug, envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tpc_bloque <- function(id, consulta, col = 0L) {
  list(id = id, tipo = "barras", posicion = list(col = col, fila = 0L, ancho = 6L, alto = 3L), consulta = consulta)
}

.tpc_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tpc_armar <- function(sid, doc, env = parent.frame()) {
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = env), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino))
}

.tpc_doc <- function(proteccion = "aviso") list(
  proteccion = proteccion,
  cortes = list(variables = list("E2_sex", "M3_edu"), cruzar_dos = TRUE),
  paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
    .tpc_bloque("trust", list(medida = "frecuencia", variables = list("A7_trust")))))))

test_that("un registro por estado, con el nombre de sus archivos y los casos del bloque de conteo (acnur_acg)", {
  sid <- .tpc_abrir("acnur_acg")
  p <- .tpc_armar(sid, .tpc_doc())
  ix <- .tablero_paquete_leer(file.path(p$destino, "indice.json"))
  cpe <- ix$resumen$casos_por_estado
  expect_length(cpe, ix$resumen$estados)
  nombres <- vapply(cpe, `[[`, "", "estado")
  expect_identical(nombres[[1]], "todos.json")
  # Cada estado es un archivo de datos de la página (el bloque responde a los dos filtros).
  expect_setequal(nombres, list.files(file.path(p$destino, "datos", "p1"), pattern = "\\.json$"))
  # Sin filtro, los mismos casos que `resumen.casos`.
  expect_identical(cpe[[1]]$casos, ix$resumen$casos)
  expect_length(cpe[[1]]$corte, 0L)
  # Con un filtro y con dos, contados por otro camino: filas con peso y ese corte. Varias opciones de un mismo
  # filtro se suman (O); filtros distintos se cruzan (Y).
  d <- .tablero_fuente(sid)$data
  directo <- function(corte) {
    ok <- .peso_vec(d) > 0
    for (v in unique(vapply(corte, `[[`, "", "variable"))) {
      cods <- vapply(Filter(function(f) identical(f$variable, v), corte), `[[`, "", "codigo")
      ok <- ok & !is.na(d[[v]]) & as.character(d[[v]]) %in% cods
    }
    as.integer(sum(ok))
  }
  for (e in cpe[-1]) expect_identical(e$casos, directo(e$corte), info = e$estado)
  uno <- Filter(function(e) identical(e$estado, "E2_sex=1.json"), cpe)[[1]]
  expect_identical(uno$corte, list(list(variable = "E2_sex", codigo = "1")))
  expect_true(any(vapply(cpe, function(e) length(e$corte) == 2L, logical(1))))
  # Con una sola base no viaja el detalle por base.
  expect_null(cpe[[1]]$casos_por_base)
})

test_that("en estricto un estado de menos de 'suprimir' casos viaja sin cifra, como un bloque de conteo (acnur_acg)", {
  sid <- .tpc_abrir("acnur_acg")
  p <- .tpc_armar(sid, .tpc_doc("estricta"))
  cpe <- .tablero_paquete_leer(file.path(p$destino, "indice.json"))$resumen$casos_por_estado
  tres <- Filter(function(e) identical(e$estado, "E2_sex=3.json"), cpe)[[1]]
  expect_null(tres$casos)   # dos casos, menos de 5
  # Con el total a la vista, el de menor base (640) se oculta además para que los 2 no salgan restando
  # (decisión D7, dashboard_tablero_grupo_vecino.R); el de 641 se publica.
  expect_null(Filter(function(e) identical(e$estado, "E2_sex=1.json"), cpe)[[1]]$casos)
  expect_gt(Filter(function(e) identical(e$estado, "E2_sex=2.json"), cpe)[[1]]$casos, 5L)
})

test_that("el verificador del paquete exige los casos de cada estado (acnur_acg)", {
  sid <- .tpc_abrir("acnur_acg")
  p <- .tpc_armar(sid, .tpc_doc())
  ruta <- file.path(p$destino, "indice.json")
  original <- .tablero_paquete_leer(ruta)
  sabotear <- function(f) {
    ix <- f(original)
    .tablero_paquete_json(ix, ruta)
    .tablero_paquete_escribir_js(p$destino, "indice.json")
    .tpc_error(.tablero_paquete_verificar_lista(p$destino))
  }
  e <- sabotear(function(ix) { ix$resumen$casos_por_estado <- ix$resumen$casos_por_estado[-2]; ix })
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA"); expect_identical(e$details$clave, "casos_por_estado")
  e <- sabotear(function(ix) { ix$resumen$casos_por_estado[[2]]$casos <- -3L; ix })
  expect_identical(e$details$clave, "casos_por_estado")
  e <- sabotear(function(ix) { ix$resumen$casos_por_estado <- NULL; ix })
  expect_identical(e$details$clave, "casos_por_estado")
  # Una clave que no está en la lista dentro de un registro también falla.
  e <- sabotear(function(ix) { ix$resumen$casos_por_estado[[2]]$respuestas <- list(1, 2); ix })
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_null(sabotear(identity))
})

test_that("con varias bases, casos por base con su código; un filtro que no se aplica lo dice (acrconta_mazo)", {
  sid <- .tpc_abrir("acrconta_mazo")
  doc <- list(
    bases = list(predeterminada = "estudiantes"),
    cortes = list(variables = list("p5"), origen = list(p5 = "estudiantes")),
    paginas = list(
      list(id = "p_est", bloques = list(.tpc_bloque("b_est", list(medida = "frecuencia", variables = list("p13_1"))))),
      list(id = "p_doc", base_datos = "docentes",
           bloques = list(.tpc_bloque("b_doc", list(medida = "frecuencia", variables = list("p15_1")))))))
  p <- .tpc_armar(sid, doc)
  ix <- .tablero_paquete_leer(file.path(p$destino, "indice.json"))
  cpe <- ix$resumen$casos_por_estado
  todos <- cpe[[1]]
  expect_identical(vapply(todos$casos_por_base, `[[`, "", "base_datos"), c("b1", "b2"))
  expect_identical(lapply(todos$casos_por_base, `[[`, "casos"), lapply(ix$resumen$casos_por_base, `[[`, "casos"))
  # Un estado con el filtro de estudiantes: b1 lo cuenta, b2 (docentes) no tiene ese filtro.
  f1 <- cpe[[2]]
  expect_identical(f1$corte[[1]]$variable, "p5")
  expect_identical(f1$casos, f1$casos_por_base[[1]]$casos)
  expect_lte(f1$casos, todos$casos)
  expect_null(f1$casos_por_base[[2]]$casos)
  expect_identical(f1$casos_por_base[[2]]$motivo, "filtro_no_aplica")
})
