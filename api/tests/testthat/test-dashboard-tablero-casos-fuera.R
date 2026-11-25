# Conteos de casos que quedan fuera de una tabla y la regla con que se publican (dashboard_tablero_casos_fuera.R;
# decisión del dueño del producto del 2026-11-25, filas A2, A3 y A5 del checklist del Dashboard).
#
# Lo que fija este archivo:
#   1. La regla, con números: un conteo de casos que quedan fuera sin decir la respuesta de nadie se publica siempre
#      que se publiquen las bases de las que sale, sea cual sea su tamaño; con una base sin publicar, no.
#   2. Los casos que quita una exclusión de Cruces: sin filtro se escriben siempre que las dos bases se publiquen
#      (salen restándolas); con filtro son los casos de las categorías excluidas dentro del filtro y siguen la regla
#      de las celdas.
#   3. El aviso `segmento_sin_columna` concuerda con el número ("1 caso tiene", "2 casos tienen").
#   4. Sobre acnur_acg: el aviso lleva los casos con un valor que no es ningún grupo; en protección estricta va
#      también con 3 casos si el cruce publica su base, y no va si la base del cruce no se publica.
#   5. Las cifras de los avisos se escriben con una sola función.

source("setup-load-all.R")

.tcf_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.tcf_doc <- function(proteccion = "aviso") {
  list(proteccion = proteccion, cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
       paginas = list(list(id = "p1", nombre = "Uno", bloques = list())))
}

# Fuente de la sesión con el documento guardado y, en las filas `filas`, un valor en `segmento` que no es ninguna
# de sus categorías: en la base analítica y en la que prepara Cruces, que es la del cruce.
.tcf_fuente_con_ajenos <- function(sid, doc, segmento, filas) {
  guardado <- .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), guardado)
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL
  f$data[[segmento]] <- as.character(f$data[[segmento]])
  f$data[[segmento]][filas] <- "zz"
  fc <- .tablero_fuente_cruces(f, segmento)
  fc$data[[segmento]] <- as.character(fc$data[[segmento]])
  fc$data[[segmento]][filas] <- "zz"
  assign(paste0("cruces::", segmento), fc, envir = f$cache)
  list(f = f, doc = guardado)
}

.tcf_cruce <- function(x, var, por, corte = NULL) {
  .tablero_resolver_consulta(x$f, list(medida = "cruce", variables = list(var), cruce = por), corte,
                             x$doc$minimo_casos, filtros = x$doc$cortes)
}

.tcf_aviso <- function(r) Filter(function(a) identical(a$codigo, "segmento_sin_columna"), r$avisos)

.TCF_ESTRICTA <- list(estricta = TRUE, minimo = list(suprimir = 5L, insuficiente = 30L))
.TCF_AVISO <- list(estricta = FALSE, minimo = list(suprimir = 0L, insuficiente = 0L))

# --- 1. La regla ------------------------------------------------------------------------------------------

test_that("un conteo de casos que quedan fuera se publica si se publican sus bases, sea cual sea su tamaño", {
  # En estricta con mínimo 5: una base de 300 se publica; una de 4, o una sin publicar, no.
  expect_true(.tablero_casos_fuera_se_publican(300L, .TCF_ESTRICTA))
  expect_true(.tablero_casos_fuera_se_publican(5L, .TCF_ESTRICTA))
  expect_false(.tablero_casos_fuera_se_publican(4L, .TCF_ESTRICTA))
  expect_false(.tablero_casos_fuera_se_publican(NA_integer_, .TCF_ESTRICTA))
  expect_false(.tablero_casos_fuera_se_publican(integer(0), .TCF_ESTRICTA))
  # Con dos bases, las dos.
  expect_true(.tablero_casos_fuera_se_publican(c(310L, 300L), .TCF_ESTRICTA))
  expect_false(.tablero_casos_fuera_se_publican(c(310L, 4L), .TCF_ESTRICTA))
  expect_false(.tablero_casos_fuera_se_publican(c(310L, NA), .TCF_ESTRICTA))
  # En modo aviso no se oculta nada.
  for (b in list(300L, 4L, 0L, NA_integer_)) expect_true(.tablero_casos_fuera_se_publican(b, .TCF_AVISO))
})

# --- 2. Los casos que quita una exclusión de Cruces --------------------------------------------------------

test_that("los casos que Cruces quita se escriben sin filtro si las dos bases se publican; con filtro siguen la regla de las celdas", {
  filtro <- list(list(variable = "sexo", codigo = "1"))
  # Sin filtro: 310 y 307 se publican por diseño y su resta da los 3. Se escriben.
  expect_true(.tablero_casos_de_cruces_se_publican(310L, 307L, list(), .TCF_ESTRICTA))
  expect_true(.tablero_casos_de_cruces_se_publican(310L, 300L, list(), .TCF_ESTRICTA))
  # Sin filtro, con una base sin publicar: no.
  expect_false(.tablero_casos_de_cruces_se_publican(310L, 4L, list(), .TCF_ESTRICTA))
  expect_false(.tablero_casos_de_cruces_se_publican(NA_integer_, 300L, list(), .TCF_ESTRICTA))
  # Con filtro: 640 y 637 difieren en 3 casos de una categoría excluida dentro del filtro. Es una celda: no.
  expect_false(.tablero_casos_de_cruces_se_publican(640L, 637L, filtro, .TCF_ESTRICTA))
  expect_false(.tablero_casos_de_cruces_se_publican(637L, 640L, filtro, .TCF_ESTRICTA))
  # Con filtro y 5 o más de diferencia: sí.
  expect_true(.tablero_casos_de_cruces_se_publican(640L, 635L, filtro, .TCF_ESTRICTA))
  expect_true(.tablero_casos_de_cruces_se_publican(640L, 538L, filtro, .TCF_ESTRICTA))
  # Con filtro y una base bajo el mínimo: no.
  expect_false(.tablero_casos_de_cruces_se_publican(640L, 4L, filtro, .TCF_ESTRICTA))
  # En modo aviso, siempre.
  expect_true(.tablero_casos_de_cruces_se_publican(640L, 637L, filtro, .TCF_AVISO))
  expect_true(.tablero_casos_de_cruces_se_publican(3L, 1L, filtro, .TCF_AVISO))
})

# --- 3. Concordancia del aviso -------------------------------------------------------------------------------

test_that("segmento_sin_columna concuerda con el número: 1 caso tiene, 2 casos tienen", {
  local_mocked_bindings(.tablero_pregunta_en_aviso = function(fuente, var) "\"Sexo\"")
  uno <- .tablero_aviso_segmento_sin_columna(list(), "sexo", 1L)
  expect_length(uno, 1L)
  expect_identical(uno[[1]], list(codigo = "segmento_sin_columna",
    mensaje = "1 caso tiene en \"Sexo\" un valor que no es ninguna categoría del segmento y queda fuera de las columnas.",
    casos = 1L))
  dos <- .tablero_aviso_segmento_sin_columna(list(), "sexo", 2L)[[1]]
  expect_identical(dos$mensaje, "2 casos tienen en \"Sexo\" un valor que no es ninguna categoría del segmento y quedan fuera de las columnas.")
  expect_identical(dos$casos, 2L)
  mil <- .tablero_aviso_segmento_sin_columna(list(), "sexo", 1283)[[1]]
  expect_match(mil$mensaje, "^1,283 casos tienen ")
  # Sin casos no hay aviso.
  for (x in list(0L, NA_integer_, NULL)) expect_length(.tablero_aviso_segmento_sin_columna(list(), "sexo", x), 0L)
})

# --- 4. Sobre acnur_acg ---------------------------------------------------------------------------------------

test_that("el cruce avisa los casos con un valor que no es ningún grupo, con su número y su concordancia (acnur_acg)", {
  sid <- .tcf_abrir()
  x <- .tcf_fuente_con_ajenos(sid, .tcf_doc("aviso"), "M3_edu", 1:2)
  r <- .tcf_cruce(x, "M4_employment", "M3_edu")
  a <- .tcf_aviso(r)
  expect_length(a, 1L)
  expect_identical(a[[1]]$casos, 2L)
  expect_identical(a[[1]]$mensaje, sprintf("2 casos tienen en %s un valor que no es ninguna categoría del segmento y quedan fuera de las columnas.",
                                           .tablero_pregunta_en_aviso(x$f, "M3_edu")))
  expect_false(grepl("caso(s)", a[[1]]$mensaje, fixed = TRUE))
  # La base del cruce menos las de sus grupos menos estos casos son los casos sin respuesta: nada queda sin contar.
  segs <- unique(vapply(r$celdas, function(c) as.character(c$segmento_codigo), ""))
  grupos <- sum(vapply(segs, function(s) as.integer(Find(function(c) identical(c$segmento_codigo, s), r$celdas)$denominador), integer(1)))
  expect_identical(r$base - as.integer(grupos) - a[[1]]$casos, r[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos)
  # Con uno solo, en singular.
  y <- .tcf_fuente_con_ajenos(sid, .tcf_doc("aviso"), "M3_edu", 1L)
  b <- .tcf_aviso(.tcf_cruce(y, "M4_employment", "M3_edu"))[[1]]
  expect_identical(b$casos, 1L)
  expect_identical(b$mensaje, sprintf("1 caso tiene en %s un valor que no es ninguna categoría del segmento y queda fuera de las columnas.",
                                      .tablero_pregunta_en_aviso(y$f, "M3_edu")))
})

test_that("en protección estricta el aviso va con 3 casos si el cruce publica su base, y no va si no la publica (acnur_acg)", {
  sid <- .tcf_abrir()
  d <- .tablero_fuente(sid)$data
  # Tres casos con un valor ajeno, menos que el mínimo de 5: el cruce publica su base (1,283) y el aviso va con el 3.
  x <- .tcf_fuente_con_ajenos(sid, .tcf_doc("estricta"), "M3_edu", 1:3)
  r <- .tcf_cruce(x, "M4_employment", "M3_edu")
  expect_false(is.na(r$base))
  a <- .tcf_aviso(r)
  expect_length(a, 1L)
  expect_identical(a[[1]]$casos, 3L)
  # Borde: con el filtro de las 2 personas de sexo "Otro", la base del cruce queda bajo el mínimo y no se publica.
  # Sus 2 casos tienen un valor ajeno: el aviso no va y el 2 no viaja.
  otro <- which(as.character(d$E2_sex) == "3")
  expect_length(otro, 2L)
  y <- .tcf_fuente_con_ajenos(sid, .tcf_doc("estricta"), "M3_edu", otro)
  z <- .tcf_cruce(y, "M4_employment", "M3_edu", list(list(variable = "E2_sex", codigo = "3")))
  expect_true(is.na(z$base))
  expect_length(.tcf_aviso(z), 0L)
  expect_identical(z[[TABLERO_SIN_RESPUESTA_CAMPO]]$motivo, "base_suprimida")
  expect_false(grepl("2 caso", paste(vapply(z$avisos, function(a) a$mensaje %||% "", ""), collapse = " "), fixed = TRUE))
  # El mismo filtro en modo aviso: el aviso va con sus 2 casos.
  w <- .tcf_fuente_con_ajenos(sid, .tcf_doc("aviso"), "M3_edu", otro)
  aw <- .tcf_aviso(.tcf_cruce(w, "M4_employment", "M3_edu", list(list(variable = "E2_sex", codigo = "3"))))
  expect_length(aw, 1L)
  expect_identical(aw[[1]]$casos, 2L)
})

# --- 5. Cifras de los avisos ----------------------------------------------------------------------------------

test_that("las cifras de casos de los avisos: miles con coma y el sustantivo según el número", {
  expect_identical(.tablero_aviso_cifra(1283L), "1,283")
  expect_identical(.tablero_aviso_cifra(5), "5")
  expect_identical(vapply(c(0L, 1L, 2L, 1283L), .tablero_aviso_casos, ""), c("0 casos", "1 caso", "2 casos", "1,283 casos"))
})
