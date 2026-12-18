# Filtros del lector con varias opciones (hilo "Filtrar el Dashboard con varias opciones", 2026-12-18).
#
# Lo que fija este archivo:
#   1. Forma: varios pares de la misma variable son opciones de un filtro y se suman (O); variables
#      distintas se cruzan (Y). Un par por variable, con `codigos` solo cuando hay más de una opción;
#      un filtro de una opción queda igual que antes. Tope de dos variables, no de dos pares.
#   2. Cálculo: con dos opciones, las cifras son las de la base con cualquiera de ellas (paridad con la
#      base filtrada a mano), los casos suman los de cada opción y el resultado devuelve las opciones.
#   3. Con protección estricta, varias opciones a la vez fallan con E_TABLERO_CORTE: la resta contra una
#      sola despejaría lo que se oculta.
#   4. Mapa: un filtro con varias áreas sobre la propia pregunta territorial marca todas.

source("setup-load-all.R")

.tfv_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tfv_bloque <- function(id, fila, tipo, consulta) {
  list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 3L), consulta = consulta)
}

.tfv_doc <- function(proteccion = NULL) {
  doc <- list(
    cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE),
    mostrar_casos = TRUE,
    paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
      .tfv_bloque("edu", 0L, "barras", list(medida = "frecuencia", variables = list("M3_edu"))),
      .tfv_bloque("info", 3L, "multiple", list(medida = "multiple", variables = list("D1_information"))),
      .tfv_bloque("cruce", 6L, "cruce", list(medida = "cruce", variables = list("A1_leg"), cruce = "M3_edu")),
      .tfv_bloque("casos", 9L, "cifra", list(medida = "conteo", variables = list()))))))
  if (!is.null(proteccion)) doc$proteccion <- proteccion
  doc
}

.tfv_par <- function(variable, codigo) list(variable = variable, codigo = codigo)

test_that("forma: pares de la misma variable se juntan en un filtro y el tope cuenta variables", {
  uno <- .tablero_corte_forma(list(.tfv_par("M5_district", "smp")))
  expect_identical(uno, list(list(variable = "M5_district", codigo = "smp")))
  dos <- .tablero_corte_forma(list(.tfv_par("M5_district", "smp"), .tfv_par("E2_sex", "1"), .tfv_par("M5_district", "ate"),
                                   .tfv_par("M5_district", "smp")))
  expect_length(dos, 2L)
  expect_identical(dos[[1]], list(variable = "M5_district", codigo = "smp", codigos = c("smp", "ate")))
  expect_identical(dos[[2]], list(variable = "E2_sex", codigo = "1"))
  # La forma interna (`codigos`) también entra, y vuelve a pares para el cliente.
  expect_identical(.tablero_corte_forma(list(list(variable = "M5_district", codigos = list("ate", "sjl")))),
                   list(list(variable = "M5_district", codigo = "ate", codigos = c("ate", "sjl"))))
  expect_length(.tablero_corte_pares(dos), 3L)
  # Tres variables distintas siguen fuera del tope, por muchas opciones que lleve cada una.
  e <- tryCatch(.tablero_corte_forma(list(.tfv_par("a", "1"), .tfv_par("b", "1"), .tfv_par("c", "1"))),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_true(.tablero_corte_con_varias(dos))
  expect_false(.tablero_corte_con_varias(uno))
})

test_that("cálculo: dos distritos suman sus casos y sus cifras son las de la base con cualquiera de ellos (acnur_acg)", {
  sid <- .tfv_abrir()
  .tablero_guardar(sid, .tfv_doc(), 0L)
  # Con dos variables de filtro el cruce pasaría el tope (segmento y dos filtros): no se pide.
  resolver <- function(corte) {
    ids <- c("edu", "info", "cruce", "casos")
    if (length(unique(vapply(corte, `[[`, "", "variable"))) >= 2L) ids <- setdiff(ids, "cruce")
    .tablero_resolver_documento(sid, ids, corte)$resultados
  }
  smp <- resolver(list(.tfv_par("M5_district", "smp")))
  ate <- resolver(list(.tfv_par("M5_district", "ate")))
  ambos <- resolver(list(.tfv_par("M5_district", "smp"), .tfv_par("M5_district", "ate")))
  expect_identical(ambos$casos$base, smp$casos$base + ate$casos$base)
  expect_identical(ambos$edu$base, smp$edu$base + ate$edu$base)
  # Cada celda cuenta los casos de las dos opciones.
  n <- function(r) stats::setNames(vapply(r$celdas, function(c) as.integer(c$n %||% NA_integer_), 0L),
                                   vapply(r$celdas, `[[`, "", "codigo"))
  expect_identical(n(ambos$edu), n(smp$edu) + n(ate$edu))
  # El resultado dice con qué opciones se calculó, en el orden del instrumento, sea cual sea el del pedido.
  expect_setequal(ambos$edu$corte[[1]]$codigos, c("ate", "smp"))
  al_reves <- resolver(list(.tfv_par("M5_district", "ate"), .tfv_par("M5_district", "smp")))
  expect_identical(al_reves$edu$corte, ambos$edu$corte)
  expect_identical(n(ambos$cruce) , n(smp$cruce) + n(ate$cruce))
  # Paridad: lo mismo que la base filtrada a mano y calculada sin corte.
  fuente <- .tablero_fuente(sid)
  fuente <- .tablero_fuente_con_documento(fuente, .tablero_leer(session_get(sid)))
  mano <- fuente
  mano$data <- fuente$data[as.character(fuente$data$M5_district) %in% c("smp", "ate"), , drop = FALSE]
  for (id in c("edu", "info")) {
    consulta <- .tablero_leer(session_get(sid))$paginas[[1]]$bloques[[match(id, c("edu", "info", "cruce", "casos"))]]$consulta
    ref <- .tablero_resolver_consulta(mano, consulta, corte = NULL, minimo = list(suprimir = 5L, insuficiente = 30L))
    expect_equal(vapply(ambos[[id]]$celdas, function(c) as.numeric(c$valor %||% NA_real_), 0),
                 vapply(ref$celdas, function(c) as.numeric(c$valor %||% NA_real_), 0), tolerance = 1e-12, info = id)
  }
  # Con otra variable se cruzan: (smp o ate) y mujer.
  cruz <- resolver(list(.tfv_par("M5_district", "smp"), .tfv_par("E2_sex", "2"), .tfv_par("M5_district", "ate")))
  d <- fuente$data
  esperado <- sum(as.character(d$M5_district) %in% c("smp", "ate") & as.character(d$E2_sex) == "2")
  expect_identical(cruz$casos$base, as.integer(esperado))
})

test_that("con protección estricta, varias opciones a la vez fallan con su causa (acnur_acg)", {
  sid <- .tfv_abrir()
  .tablero_guardar(sid, .tfv_doc(proteccion = "estricta"), 0L)
  e <- tryCatch(.tablero_resolver_documento(sid, "edu", list(.tfv_par("M5_district", "smp"), .tfv_par("M5_district", "ate"))),
                api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_match(conditionMessage(e), "estricta")
  # Una opción sigue como antes.
  r <- .tablero_resolver_documento(sid, "edu", list(.tfv_par("M5_district", "smp")))$resultados$edu
  expect_true(r$base > 0L)
})

test_that("una categoría que no existe entre varias opciones falla y no se descarta en silencio (acnur_acg)", {
  sid <- .tfv_abrir()
  .tablero_guardar(sid, .tfv_doc(), 0L)
  e <- tryCatch(.tablero_resolver_documento(sid, "edu", list(.tfv_par("M5_district", "smp"), .tfv_par("M5_district", "lima"))),
                api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$codigo, "lima")
})

test_that("mapa: varias áreas de la propia pregunta territorial quedan marcadas", {
  r <- .tablero_geo_corte(list(list(variable = "dep", codigo = "15", codigos = c("15", "07")),
                               list(variable = "E2_sex", codigo = "1")), "dep")
  marcado <- Filter(function(a) identical(a$codigo, "filtro_territorial_marcado"), r$avisos)[[1]]
  expect_identical(unlist(marcado$codigos), c("15", "07"))
  expect_identical(r$corte, list(list(variable = "E2_sex", codigo = "1")))
})

# --- Tablero publicado -------------------------------------------------------------------------------------------------

test_that("opciones a la vez: la regla del armado, la misma que modelo/opcionesALaVez.test.ts", {
  cats <- function(...) { k <- c(...); stats::setNames(lapply(k, function(n) as.character(seq_len(n))), names(k)) }
  # Sexo, turno, ciclo y región, sin cruzar: los chicos enteros, el ciclo entero y la región de a tres.
  expect_identical(.tablero_paquete_opciones_a_la_vez(cats(sexo = 3, turno = 3, ciclo = 6, region = 11), FALSE),
                   list(sexo = 3L, turno = 3L, ciclo = 6L, region = 3L))
  # Un filtro con varias opciones se usa solo: cruzar dos filtros no cambia el reparto.
  expect_identical(.tablero_paquete_opciones_a_la_vez(cats(sexo = 3, turno = 3, ciclo = 6, region = 11), TRUE),
                   list(sexo = 3L, turno = 3L, ciclo = 6L, region = 3L))
  # Sin encenderlo en el tablero, una por filtro.
  expect_identical(.tablero_paquete_opciones_a_la_vez(cats(sexo = 3, region = 11), FALSE, "aviso", FALSE),
                   list(sexo = 1L, region = 1L))
  # Con protección estricta, una por filtro.
  expect_identical(.tablero_paquete_opciones_a_la_vez(cats(sexo = 3, region = 11), FALSE, "estricta"),
                   list(sexo = 1L, region = 1L))
  # Los estados contados son los que se construyen.
  cc <- cats(sexo = 3, ciclo = 6)
  topes <- .tablero_paquete_opciones_a_la_vez(cc, TRUE)
  expect_identical(length(.tablero_paquete_estados(cc, TRUE, topes)), .tablero_paquete_contar_estados(cc, TRUE, topes))
  expect_lte(.tablero_paquete_contar_estados(cc, TRUE, topes) - .tablero_paquete_contar_estados(cc, TRUE),
             TABLERO_PAQUETE_PRESUPUESTO_VARIAS)
  # Nombre de archivo: opciones ordenadas por su forma escrita, en cualquier orden de pedido.
  expect_identical(.tablero_paquete_nombre_estado(list(list(variable = "dep", codigo = "15", codigos = c("15", "07")))),
                   "dep=07,15.json")
  expect_identical(.tablero_paquete_nombre_estado(list(list(variable = "dep", codigo = "07"), list(variable = "dep", codigo = "15"))),
                   "dep=07,15.json")
})

test_that("el paquete trae cada combinación de opciones y sus cifras son las del motor en vivo (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tfv_abrir()
  doc <- .tfv_doc()
  doc$cortes <- list(variables = list("M5_district"), cruzar_dos = FALSE)
  doc$paginas[[1]]$bloques <- doc$paginas[[1]]$bloques[c(1L, 2L, 4L)]
  # Sin `varias_opciones` el paquete queda como antes: una opción por filtro, 7 estados.
  .tablero_guardar(sid, doc, 0L)
  antes <- .tablero_paquete_armar(sid, file.path(withr::local_tempdir(), "paquete"))
  expect_identical(antes$resumen$opciones_a_la_vez$M5_district, 1L)
  expect_identical(as.integer(antes$resumen$estados), 7L)
  doc$cortes$varias_opciones <- TRUE
  .tablero_guardar(sid, doc, 1L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  # Seis distritos: caben todas sus combinaciones (57) además de los 7 estados de siempre.
  expect_identical(indice$resumen$opciones_a_la_vez$M5_district, 6L)
  expect_identical(as.integer(indice$resumen$estados), 64L)
  ruta <- file.path(destino, "datos", "p1", "M5_district=ate,smp.json")
  expect_true(file.exists(ruta))
  x <- .tablero_paquete_leer(ruta)
  vivo <- .tablero_resolver_documento(sid, c("edu", "casos"), list(.tfv_par("M5_district", "smp"), .tfv_par("M5_district", "ate")))$resultados
  casos <- Filter(function(r) identical(r$bloque, "casos"), x$resultados)[[1]]$resultado
  expect_identical(as.integer(casos$base), vivo$casos$base)
  edu <- Filter(function(r) identical(r$bloque, "edu"), x$resultados)[[1]]$resultado
  expect_equal(vapply(edu$celdas, function(c) as.numeric(c$valor), 0), vapply(vivo$edu$celdas, function(c) as.numeric(c$valor), 0),
               tolerance = 1e-12)
  # Los casos de cada estado viajan con un par por opción.
  con_dos <- Filter(function(e) identical(e$estado, "M5_district=ate,smp.json"), indice$resumen$casos_por_estado)
  expect_length(con_dos, 1L)
  expect_identical(con_dos[[1]]$casos, vivo$casos$base)
  expect_length(con_dos[[1]]$corte, 2L)
  # Las seis juntas también viajan.
  expect_true(file.exists(file.path(destino, "datos", "p1", "M5_district=ate,chorrillos,olivos,sjl,sjm,smp.json")))
})

test_that("el visor pide para cada bloque el archivo del estado con varias opciones", {
  b <- list(id = "edu", tipo = "barras", consulta = list(medida = "frecuencia", variables = list("M3_edu")))
  cb <- .tablero_visor_corte_del_bloque(b, list(id = "p1"), list(.tfv_par("M5_district", "smp"), .tfv_par("E2_sex", "1"),
                                                                 .tfv_par("M5_district", "ate")))
  expect_length(cb$aplica, 2L)
  expect_identical(cb$aplica[[1]]$codigos, c("smp", "ate"))
  expect_identical(.tablero_paquete_nombre_estado(.tablero_visor_ordenar_corte(cb$aplica, c("M5_district", "E2_sex"))),
                   "M5_district=ate,smp+E2_sex=1.json")
})
