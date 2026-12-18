# La base de los grupos de comparar en el paquete (dashboard_tablero_paquete_comparar.R; revisión metodológica del
# tablero publicado, F6).
#
# `categorias_de_comparar` de `escena~<escena>.json` guardaba los grupos con clave pregunta más corte, sin la base:
# la misma pregunta en dos bases daba una sola lista, la de la primera que se enumeró. Lo que fija este archivo:
#   1. Con dos bases (acrconta_mazo), la misma pregunta y el mismo corte enumerados en las dos son dos entradas, cada
#      una con su base y sus casos.
#   2. En el paquete cada entrada lleva `base_datos` con el código de la base (nunca el nombre interno), y conserva
#      `comparar`, `corte` y `categorias` como antes: un visor que lee por pregunta y corte sigue encontrándola.

source("setup-load-all.R")

.tpb_abrir <- function(slug, envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpb_b <- function(id, col, consulta) {
  list(id = id, tipo = "barras", posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L), consulta = consulta)
}
.tpb_en <- function(bloque) list(bloque = bloque, lado = NULL, filtro = list(), comparar_forma = NULL, comparar_grupos = NULL)
.tpb_escena <- function(bloques, comparar) {
  list(id = "e1", encuadre = list(pagina = "p1", bloques = lapply(bloques, .tpb_en), principal = NULL),
       composicion = if (length(bloques) == 1L) "uno-ancho" else "dos-lado",
       estado = list(filtro = list(), comparar = comparar))
}
.tpb_doc <- function(bloques, escena) {
  list(cortes = list(variables = list(), cruzar_dos = FALSE),
       paginas = list(list(id = "p1", nombre = "Uno", bloques = bloques)),
       recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(escena))))
}
.tpb_guardar <- function(sid, doc) invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))

.tpb_plan <- function(sid) {
  doc <- .tablero_leer(session_get(sid))
  .tablero_paquete_comparar_plan(.tablero_ctx(sid, .tablero_documento_con_graficos(doc)), doc)
}

test_that("con dos bases, la misma pregunta y corte son dos listas de grupos, cada una con su base (acrconta_mazo)", {
  sid <- .tpb_abrir("acrconta_mazo")
  activa <- estudio_active_base(sid)
  otra <- setdiff(names(.load_rp_sources(sid)$data_sources), activa)[[1]]
  bloques <- list(.tpb_b("a", 0L, list(medida = "frecuencia", variables = list("p6"))),
                  .tpb_b("b", 4L, list(medida = "frecuencia", variables = list("p6"), base_datos = otra)))
  .tpb_guardar(sid, .tpb_doc(bloques, .tpb_escena(c("a", "b"), "p5")))
  plan <- .tpb_plan(sid)
  expect_length(plan, 1L)
  cats <- plan[[1]]$categorias
  expect_length(cats, 2L)
  expect_setequal(vapply(cats, `[[`, "", "base_datos"), c(activa, otra))
  for (x in cats) {
    expect_identical(x$comparar, "p5")
    expect_identical(names(x), c("comparar", "base_datos", "corte", "categorias"))
  }
  # Cada lista trae los casos de su base, contados por otro camino.
  for (x in cats) {
    d <- .tablero_fuente(sid, x$base_datos)$data
    for (g in x$categorias) {
      n <- as.integer(sum(as.character(d$p5) == g$codigo & .peso_vec(d) > 0, na.rm = TRUE))
      expect_identical(as.integer(g$n), n, info = paste(x$base_datos, g$codigo))
    }
  }
  n_de <- function(base) vapply(Find(function(x) identical(x$base_datos, base), cats)$categorias, function(g) as.integer(g$n), 0L)
  expect_false(identical(n_de(activa), n_de(otra)))
})

test_that("en el paquete cada lista de grupos lleva el código de su base y sigue legible por pregunta y corte (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tpb_abrir("acnur_acg")
  .tpb_guardar(sid, .tpb_doc(list(.tpb_b("conf", 0L, list(medida = "frecuencia", variables = list("A7_trust")))),
                             .tpb_escena("conf", "E2_sex")))
  destino <- file.path(withr::local_tempdir(), "paquete")
  # La escena viaja en la entrega del recorrido r1; el armado también exige que toda base viaje como código.
  .tablero_paquete_armar(sid, destino, recorrido = "r1")
  esc <- .tablero_paquete_leer(file.path(destino, "datos", "_recorridos", "r1", "escena~e1.json"))
  expect_length(esc$categorias_de_comparar, 1L)
  x <- esc$categorias_de_comparar[[1]]
  expect_identical(names(x), c("comparar", "base_datos", "corte", "categorias"))
  expect_identical(x$base_datos, "b1")
  # La lectura de antes: por pregunta y corte.
  vieja <- Filter(function(c) identical(c$comparar, "E2_sex") && !length(c$corte), esc$categorias_de_comparar)
  expect_length(vieja, 1L)
  expect_identical(vapply(vieja[[1]]$categorias, `[[`, "", "codigo"), c("1", "2", "3"))
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    file.copy(file.path(destino, "datos", "_recorridos", "r1", "escena~e1.json"),
              file.path(ejemplos, "escena-e1-categorias-con-base.json"), overwrite = TRUE)
  }
})
