# Periodo de campo del estudio en el paquete publicado (dashboard_tablero_paquete_campo.R).
#
# Lo que fija este archivo:
#   1. `.tablero_paquete_campo` devuelve la ventana que declara la Ficha del estudio; sin declarar, o con
#      un periodo que solo se deduce de la fecha de Monitoreo, devuelve NULL.
#   2. Con la ventana declarada, `indice.resumen.campo` viaja en el zip aunque ningún recorrido tenga una
#      escena de cierre o de metodología (sin ficha.json), y en el HTML único, que incrusta ese índice.
#   3. Sin ventana declarada la clave no viaja: el índice no lleva `campo` vacío ni un texto de reemplazo.

source("setup-load-all.R")

.tpc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

# La Ficha del estudio con o sin ventana de campo (clave `planner`, planner_modelo.R).
.tpc_ventana <- function(sid, inicio = NULL, fin = NULL) {
  p <- session_get(sid)$planner %||% list(schema = PLANNER_SCHEMA, revision = 0L)
  p$ventana <- if (is.null(inicio)) NULL else list(inicio = inicio, fin = fin)
  session_set(sid, "planner", p)
}

# Visor mínimo con las dos etiquetas que el HTML único reemplaza.
.tpc_visor <- function(envir = parent.frame()) {
  d <- withr::local_tempdir(.local_envir = envir)
  writeLines(enc2utf8(c("<!doctype html>", '<html lang="es">', "  <head>", '    <meta charset="UTF-8" />',
                        "    <title>Tablero</title>", '    <script defer src="./visor.js"></script>',
                        '    <link rel="stylesheet" href="./visor.css">', "  </head>", "  <body>",
                        '    <div id="visor"></div>', "  </body>", "</html>")),
             file.path(d, "index.html"), useBytes = TRUE)
  writeLines("window.__visor = 1;", file.path(d, "visor.js"))
  writeLines(".visor{color:#222}", file.path(d, "visor.css"))
  list(dir = d, archivos = sort(list.files(d, recursive = TRUE)))
}

# Un tablero sin recorridos: ninguna escena de cierre ni de metodología pide la ficha.
.tpc_doc <- function() list(
  cortes = list(variables = list("E2_sex")),
  paginas = list(list(id = "p1", nombre = "Panorama", bloques = list(
    list(id = "confianza", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 6L, alto = 3L),
         consulta = list(medida = "frecuencia", variables = list("A7_trust")))))))

.tpc_armar <- function(sid, visor = NULL, envir = parent.frame()) {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() visor)
  .tablero_guardar(sid, .tpc_doc(), .tablero_leer(session_get(sid))$revision)
  destino <- file.path(withr::local_tempdir(.local_envir = envir), "paquete")
  list(destino = destino, indice = .tablero_paquete_armar(sid, destino))
}

test_that("la ventana de campo sale de la Ficha del estudio; lo deducido de Monitoreo no es una declaración", {
  sid <- .tpc_abrir()
  .tpc_ventana(sid)
  expect_null(.tablero_paquete_campo(session_get(sid)))
  # Un periodo que la ficha técnica deduce de la fecha de Monitoreo no viaja como periodo del estudio.
  local_mocked_bindings(.estudio_ficha_campo = function(s, data) {
    .estudio_ficha_pieza(list(inicio = "2026-05-01", fin = "2026-05-20"), "monitoreo", FALSE, "Deducido.")
  })
  expect_null(.tablero_paquete_campo(session_get(sid)))
})

test_that("con la ventana declarada, el zip y el HTML único llevan el periodo de campo sin escena de cierre (acnur_acg)", {
  sid <- .tpc_abrir()
  .tpc_ventana(sid, "2026-10-05", "2026-10-24")
  expect_identical(.tablero_paquete_campo(session_get(sid)), list(inicio = "2026-10-05", fin = "2026-10-24"))
  visor <- .tpc_visor()
  r <- .tpc_armar(sid, visor)
  # Sin escenas que pidan la ficha técnica: ficha.json no viaja, el periodo sí.
  expect_true(is.na(r$indice$ficha))
  expect_identical(r$indice$resumen$campo, list(inicio = "2026-10-05", fin = "2026-10-24"))
  escrito <- .tablero_paquete_leer(file.path(r$destino, "indice.json"))
  expect_identical(escrito$resumen$campo, list(inicio = "2026-10-05", fin = "2026-10-24"))
  # El HTML único incrusta el mismo índice.
  html <- file.path(dirname(r$destino), "tablero.html")
  .tablero_html_unico_escribir(r$destino, html, visor)
  ix <- .tablero_html_unico_indice(html)
  expect_identical(ix$resumen$campo, list(inicio = "2026-10-05", fin = "2026-10-24"))
})

test_that("sin ventana declarada el índice no lleva el periodo de campo (acnur_acg)", {
  sid <- .tpc_abrir()
  .tpc_ventana(sid)
  r <- .tpc_armar(sid)
  expect_false("campo" %in% names(r$indice$resumen))
  expect_false("campo" %in% names(.tablero_paquete_leer(file.path(r$destino, "indice.json"))$resumen))
})
