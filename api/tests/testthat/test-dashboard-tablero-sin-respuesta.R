# Casos de un cruce sin respuesta en la pregunta que lo parte (dashboard_tablero_sin_respuesta.R; revisión
# metodológica del tablero publicado, F3).
#
# La app escribía "N casos no respondieron <pregunta>" restando la base del Total menos la suma de las bases de los
# grupos, sin mirar el mínimo de casos. El motor publica ese N en `sin_respuesta_en_cruce` de todo resultado de un
# cruce. Lo que fija este archivo:
#   1. Con números: base 300 y grupos de 100, 100 y 90 son 10 sin respuesta; con mínimo 5 y 3 sin respuesta en
#      protección estricta va protegido; en modo aviso, el número.
#   2. Sobre acnur_acg (1,283 casos; E6_impact la responden 37): el número es el de la base contado por otro camino y
#      la base del cruce menos la suma de las bases de sus grupos.
#   3. Con ponderación es un número de casos sin ponderar: el mismo que sin peso.
#   4. Protección estricta: bajo el mínimo va protegido sin el número; con la base suprimida, también.
#   5. Cada parte de un cruce de varias preguntas trae el suyo.
#   6. Viaja en el paquete: en el estado de página con cruce y en `escena~<escena>.json`, igual al de la app.

source("setup-load-all.R")

.tsr_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tsr_doc <- function(bloques = list(), proteccion = "aviso", minimo = NULL, recorridos = NULL) {
  doc <- list(proteccion = proteccion, cortes = list(variables = list("E6_impact", "E2_sex"), cruzar_dos = FALSE),
              paginas = list(list(id = "p1", nombre = "Uno", bloques = bloques)))
  if (!is.null(minimo)) doc$minimo_casos <- minimo
  if (!is.null(recorridos)) doc$recorridos <- recorridos
  doc
}

.tsr_guardar <- function(sid, doc = .tsr_doc()) invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))

.tsr_resolver <- function(sid, consulta, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  .tablero_resolver_consulta(.tablero_ctx_fuente(ctx), consulta, corte, ctx$documento$minimo_casos,
                             filtros = ctx$documento$cortes)
}

.tsr_cruce <- function(var, por) list(medida = "cruce", variables = as.list(var), cruce = por)

# Suma de las bases de los grupos que publica el cruce: el `denominador` de una celda de cada columna.
.tsr_base_grupos <- function(r) {
  segs <- unique(vapply(r$celdas, function(c) as.character(c$segmento_codigo), ""))
  as.integer(sum(vapply(segs, function(s) as.integer(Find(function(c) identical(c$segmento_codigo, s), r$celdas)$denominador),
                        integer(1))))
}

.tsr_sin_responder <- function(d, var, por) {
  vacio <- function(x) is.na(x) | !nzchar(trimws(as.character(x)))
  as.integer(sum(!vacio(d[[var]]) & vacio(d[[por]]) & .peso_vec(d) > 0))
}

.tsr_cuenta <- function(base, grupos, fuera = 0L, multiple = FALSE) {
  list(base_cruce = as.integer(base), base_grupos = as.integer(sum(grupos)), fuera = as.integer(fuera),
       sin_respuesta = as.integer(base - sum(grupos) - fuera), multiple_segmento = multiple, grano_de_la_base = TRUE)
}

.TSR_ESTRICTA <- list(estricta = TRUE, minimo = list(suprimir = 5L, insuficiente = 30L))
.TSR_AVISO <- list(estricta = FALSE, minimo = list(suprimir = 0L, insuficiente = 0L))

# --- 1. Con números --------------------------------------------------------------------------------------

test_that("base 300 con grupos de 100, 100 y 90: 10 sin respuesta; con mínimo 5 y 3 en estricta, protegido", {
  diez <- .tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 90L)), 300L, .TSR_ESTRICTA)
  expect_identical(diez, list(variable = "sexo", casos = 10L, estado = "publicable", motivo = NULL))
  tres <- .tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 97L)), 300L, .TSR_ESTRICTA)
  expect_identical(tres, list(variable = "sexo", casos = NA_integer_, estado = "suprimida", motivo = "menos_del_minimo"))
  # En modo aviso no se oculta nada.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 97L)), 300L, .TSR_AVISO)$casos, 3L)
  # Cero no se protege: no dice nada de nadie. Cinco, el mínimo, se publica.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(150L, 150L)), 300L, .TSR_ESTRICTA)$casos, 0L)
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(150L, 145L)), 300L, .TSR_ESTRICTA)$casos, 5L)
  # Los valores que no son ningún grupo no cuentan como sin respuesta.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 90L), fuera = 4L), 300L,
                                                   .TSR_AVISO)$casos, 6L)
  # Base suprimida: no se publica ninguna cifra del cruce, tampoco esta.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(4L, c(2L, 1L)), NA_integer_, .TSR_ESTRICTA),
                   list(variable = "sexo", casos = NA_integer_, estado = "suprimida", motivo = "base_suprimida"))
  # Comparar por una múltiple: la suma de las bases de sus grupos no es un número de casos.
  expect_identical(.tablero_sin_respuesta_en_cruce("medios", .tsr_cuenta(300L, c(200L, 180L), multiple = TRUE), 300L, .TSR_AVISO),
                   list(variable = "medios", casos = NA_integer_, estado = "no_se_cuenta", motivo = "comparar_multiple"))
  # Una cuenta negativa o sin cuenta no se publica en silencio: es un error interno con su referencia.
  expect_error(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(200L, 180L)), 300L, .TSR_AVISO), class = "api_error")
  e <- tryCatch(.tablero_sin_respuesta_en_cruce("sexo", NULL, 300L, .TSR_AVISO), api_error = function(e) e)
  expect_identical(e$code, "E_INTERNAL")
  for (x in list(diez, tres)) {
    expect_true(x$estado %in% TABLERO_SIN_RESPUESTA_ESTADOS)
    expect_true(is.null(x$motivo) || x$motivo %in% TABLERO_SIN_RESPUESTA_MOTIVOS)
  }
})

# --- 2. Sobre acnur_acg ----------------------------------------------------------------------------------

test_that("el cruce publica sus casos sin respuesta en la pregunta que lo parte, contados por otro camino (acnur_acg)", {
  sid <- .tsr_abrir()
  .tsr_guardar(sid)
  d <- .tablero_fuente(sid)$data
  r <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  x <- r[[TABLERO_SIN_RESPUESTA_CAMPO]]
  esperado <- .tsr_sin_responder(d, "M4_employment", "E6_impact")
  expect_gt(esperado, 1000L)   # 1,246 de 1,283: el caso no es verde por ausencia
  expect_identical(x, list(variable = "E6_impact", casos = esperado, estado = "publicable", motivo = NULL))
  expect_identical(x$casos, r$base - .tsr_base_grupos(r))
  # Sexo lo responden todos: cero, publicado.
  sexo <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E2_sex"))[[TABLERO_SIN_RESPUESTA_CAMPO]]
  expect_identical(sexo$casos, 0L)
  # Con un filtro, la base es la del filtro.
  filtrado <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"), list(list(variable = "E2_sex", codigo = "1")))
  hombres <- d[as.character(d$E2_sex) == "1", , drop = FALSE]
  expect_identical(filtrado[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos, .tsr_sin_responder(hombres, "M4_employment", "E6_impact"))
  # Una frecuencia no lo trae: no hay pregunta que la parta.
  expect_false(TABLERO_SIN_RESPUESTA_CAMPO %in% names(.tsr_resolver(sid, list(medida = "frecuencia", variables = list("M4_employment")))))
})

# --- 3. Con ponderación ----------------------------------------------------------------------------------

test_that("con ponderación son casos sin ponderar: el mismo número que sin peso (acnur_acg)", {
  sid <- .tsr_abrir()
  .tsr_guardar(sid)
  sin_peso <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  .analitica_config_set(sid, cfg)
  con_peso <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  expect_true(isTRUE(con_peso$ponderado))
  expect_identical(con_peso[[TABLERO_SIN_RESPUESTA_CAMPO]], sin_peso[[TABLERO_SIN_RESPUESTA_CAMPO]])
  expect_true(is.integer(con_peso[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos))
})

# --- 4. Protección estricta -------------------------------------------------------------------------------

test_that("en protección estricta bajo el mínimo va protegido y sin el número; con la base suprimida, también (acnur_acg)", {
  sid <- .tsr_abrir()
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta"))
  x <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))[[TABLERO_SIN_RESPUESTA_CAMPO]]
  expect_identical(x$estado, "publicable")   # 1,246 pasa el mínimo de 5
  n <- x$casos
  # Con un mínimo mayor que los sin respuesta y no mayor que la base, el número no se publica.
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta", minimo = list(suprimir = n + 1L, insuficiente = n + 1L)))
  y <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  expect_identical(y[[TABLERO_SIN_RESPUESTA_CAMPO]],
                   list(variable = "E6_impact", casos = NA_integer_, estado = "suprimida", motivo = "menos_del_minimo"))
  # Con un filtro de 2 casos la base queda bajo el mínimo: nada del cruce se publica.
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta"))
  z <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"), list(list(variable = "E2_sex", codigo = "3")))
  expect_true(is.na(z$base))
  expect_identical(z[[TABLERO_SIN_RESPUESTA_CAMPO]]$motivo, "base_suprimida")
  expect_true(is.na(z[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos))
})

# --- 5. Partes ---------------------------------------------------------------------------------------------

test_that("cada parte de un cruce de varias preguntas trae sus casos sin respuesta (acnur_acg)", {
  sid <- .tsr_abrir()
  .tsr_guardar(sid)
  d <- .tablero_fuente(sid)$data
  r <- .tsr_resolver(sid, .tsr_cruce(c("M4_employment", "A1_leg"), "E6_impact"))
  expect_length(r$partes, 2L)
  for (p in r$partes) {
    expect_identical(p$resultado[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos, .tsr_sin_responder(d, p$clave, "E6_impact"), info = p$clave)
  }
})

# --- 6. Paquete ---------------------------------------------------------------------------------------------

test_that("viaja en el paquete: en el estado de página con cruce y en escena~<escena>.json, igual al de la app (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  expect_true(TABLERO_SIN_RESPUESTA_CAMPO %in% TABLERO_PAQUETE_CLAVES)
  sid <- .tsr_abrir()
  b <- function(id, col, tipo, consulta) list(id = id, tipo = tipo, posicion = list(col = col, fila = 0L, ancho = 4L, alto = 3L),
                                               consulta = consulta)
  bloques <- list(b("empleo", 0L, "cruce", .tsr_cruce("M4_employment", "E6_impact")),
                  b("conf", 4L, "barras", list(medida = "frecuencia", variables = list("A7_trust"))))
  escena <- list(id = "e1", encuadre = list(pagina = "p1", principal = NULL,
                                            bloques = list(list(bloque = "conf", lado = NULL, filtro = list(),
                                                                comparar_forma = NULL, comparar_grupos = NULL))),
                 composicion = "uno-ancho", estado = list(filtro = list(), comparar = "E6_impact"))
  doc <- .tsr_doc(bloques, recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(escena))))
  doc$cortes$variables <- list()
  .tsr_guardar(sid, doc)
  destino <- file.path(withr::local_tempdir(), "paquete")
  ix <- .tablero_paquete_armar(sid, destino)
  d <- .tablero_fuente(sid)$data
  # Estado de página sin filtro, bloque con cruce.
  datos <- grep("^datos/p1/.*\\.json$", vapply(ix$archivos, `[[`, "", "ruta"), value = TRUE)
  expect_length(datos, 1L)
  pagina <- .tablero_paquete_leer(file.path(destino, datos))
  empleo <- Find(function(x) identical(x$bloque, "empleo"), pagina$resultados)$resultado
  expect_identical(empleo[[TABLERO_SIN_RESPUESTA_CAMPO]],
                   list(variable = "E6_impact", casos = .tsr_sin_responder(d, "M4_employment", "E6_impact"),
                        estado = "publicable", motivo = NULL))
  # Escena comparada por E6_impact: la parte del cruce trae el número de su pregunta.
  esc <- .tablero_paquete_leer(file.path(destino, "datos", "_recorridos", "r1", "escena~e1.json"))
  parte <- Find(function(x) identical(x$bloque, "conf"), esc$resultados)
  expect_identical(parte$via, "cruce")
  expect_identical(parte$resultado[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos, .tsr_sin_responder(d, "A7_trust", "E6_impact"))
  # Igual al de la app para la misma consulta.
  vivo <- .tsr_resolver(sid, .tsr_cruce("A7_trust", "E6_impact"))[[TABLERO_SIN_RESPUESTA_CAMPO]]
  expect_identical(parte$resultado[[TABLERO_SIN_RESPUESTA_CAMPO]], vivo)
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    file.copy(file.path(destino, "datos", "_recorridos", "r1", "escena~e1.json"), file.path(ejemplos, "escena-e1-con-sin-respuesta.json"),
              overwrite = TRUE)
  }
})
