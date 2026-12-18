# Casos de un cruce sin respuesta en la pregunta que lo parte (dashboard_tablero_sin_respuesta.R; revisión
# metodológica del tablero publicado, F3).
#
# La app escribía "N casos no respondieron <pregunta>" restando la base del Total menos la suma de las bases de los
# grupos, sin mirar el mínimo de casos. El motor publica ese N en `sin_respuesta_en_cruce` de todo resultado de un
# cruce. Lo que fija este archivo:
#   1. Con números: base 300 y grupos de 100, 100 y 90 son 10 sin respuesta; con mínimo 5 y 3 sin respuesta se
#      publican los 3, también en protección estricta (decisión del dueño del producto del 2026-11-25).
#   2. Sobre acnur_acg (1,283 casos; E6_impact la responden 37): el número es el de la base contado por otro camino y
#      la base del cruce menos la suma de las bases de sus grupos.
#   3. Con ponderación es un número de casos sin ponderar: el mismo que sin peso.
#   4. Protección estricta: el número se publica aunque sea menor que el mínimo, siempre que el cruce publique su
#      base; con la base suprimida no se publica.
#   5. Cada parte de un cruce de varias preguntas trae el suyo.
#   6. Viaja en el paquete: en el estado de página con cruce y en `escena~<escena>.json`, igual al de la app.
#   7. El aviso de dos bases del mismo cruce (`grupos_sobre_otra_base`) escribe el número del campo, que decide una
#      sola función: cada causa con su número, también en protección estricta; si el cruce no publica su base, no va.
#   8. La regla nueva y su borde: en estricta, 3 casos sin respuesta con la base publicada son "publicable" con 3;
#      con la base del cruce suprimida no se publican.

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

test_that("base 300 con grupos de 100, 100 y 90: 10 sin respuesta; con mínimo 5 y 3 en estricta, se publican los 3", {
  diez <- .tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 90L)), 300L, .TSR_ESTRICTA)
  expect_identical(diez, list(variable = "sexo", casos = 10L, estado = "publicable", motivo = NULL))
  tres <- .tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 97L)), 300L, .TSR_ESTRICTA)
  expect_identical(tres, list(variable = "sexo", casos = 3L, estado = "publicable", motivo = NULL))
  # En modo aviso, el mismo número.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(100L, 100L, 97L)), 300L, .TSR_AVISO)$casos, 3L)
  # Cero y cinco, igual.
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

test_that("en protección estricta el número se publica aunque sea menor que el mínimo; con la base suprimida, no (acnur_acg)", {
  sid <- .tsr_abrir()
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta"))
  x <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))[[TABLERO_SIN_RESPUESTA_CAMPO]]
  expect_identical(x$estado, "publicable")   # 1,246 pasa el mínimo de 5
  n <- x$casos
  # Con un mínimo mayor que los sin respuesta y no mayor que la base, el cruce publica su base y el número va.
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta", minimo = list(suprimir = n + 1L, insuficiente = n + 1L)))
  y <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  expect_false(is.na(y$base))
  expect_gt(y$base, n)
  expect_identical(y[[TABLERO_SIN_RESPUESTA_CAMPO]],
                   list(variable = "E6_impact", casos = n, estado = "publicable", motivo = NULL))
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
  # Escena comparada por E6_impact: la parte del cruce trae el número de su pregunta. El recorrido se publica en su
  # propio paquete (dos entregables, 2026-12-18).
  destino_r <- file.path(withr::local_tempdir(), "paquete-r1")
  .tablero_paquete_armar(sid, destino_r, recorrido = "r1")
  esc <- .tablero_paquete_leer(file.path(destino_r, "datos", "_recorridos", "r1", "escena~e1.json"))
  parte <- Find(function(x) identical(x$bloque, "conf"), esc$resultados)
  expect_identical(parte$via, "cruce")
  expect_identical(parte$resultado[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos, .tsr_sin_responder(d, "A7_trust", "E6_impact"))
  # Igual al de la app para la misma consulta.
  vivo <- .tsr_resolver(sid, .tsr_cruce("A7_trust", "E6_impact"))[[TABLERO_SIN_RESPUESTA_CAMPO]]
  expect_identical(parte$resultado[[TABLERO_SIN_RESPUESTA_CAMPO]], vivo)
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    file.copy(file.path(destino_r, "datos", "_recorridos", "r1", "escena~e1.json"), file.path(ejemplos, "escena-e1-con-sin-respuesta.json"),
              overwrite = TRUE)
  }
})

# --- 7. El aviso de dos bases escribe el número del campo ------------------------------------------------------

# Números enteros que escribe un texto ("1,283" es 1283).
.tsr_numeros <- function(texto) {
  as.integer(gsub(",", "", unlist(regmatches(texto, gregexpr("[0-9][0-9,]*", texto))), fixed = TRUE))
}

# El aviso de dos bases con la cuenta y el total dados, sin una sesión: el total se fija con un doble.
.tsr_aviso_otra_base <- function(cuenta, base_total, modo) {
  local_mocked_bindings(.has_var_or_dummies = function(...) TRUE, .tablero_filtrar = function(d, ...) d,
                        .frecuencias_base_categorica = function(...) as.integer(base_total))
  fuente <- list(data = data.frame(), survey = NULL, orders_list = NULL, mostrar_todo = FALSE, codigos_especiales = NULL)
  campo <- .tablero_sin_respuesta_en_cruce("sexo", cuenta, cuenta$base_cruce, modo)
  list(campo = campo, aviso = .tablero_cruce_aviso_otra_base(fuente, "p1", list(), cuenta, modo, campo))
}

test_that("con números: base 300, grupos 297, total 310 y mínimo 5; el aviso escribe cada causa con su número, también los 3 sin respuesta", {
  x <- .tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 97L)), 310L, .TSR_ESTRICTA)
  expect_identical(x$campo, list(variable = "sexo", casos = 3L, estado = "publicable", motivo = NULL))
  expect_length(x$aviso, 1L)   # el aviso va: el total y los grupos son de dos bases
  a <- x$aviso[[1]]
  expect_identical(a$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE)
  # El número del aviso es el del campo.
  expect_identical(a$sin_respuesta, 3L)
  expect_identical(a$sin_respuesta, x$campo$casos)
  expect_identical(a[c("base_total", "base_grupos")], list(base_total = 310L, base_grupos = 297L))
  expect_identical(a$mensaje, paste0("Los grupos suman 297 casos y el total, 310: la base de Cruces tiene 10 casos menos, porque sus ",
                                     "exclusiones de categorías quitan casos de toda la base y 3 casos no respondieron la pregunta de los grupos."))
  # En estricta el mensaje es el mismo que en modo aviso: ya no hay una frase sin números.
  expect_identical(a, .tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 97L)), 310L, .TSR_AVISO)$aviso[[1]])
  expect_false(grepl("No se escribe el número", a$mensaje, fixed = TRUE))
  # Con valores que no son ningún grupo, también su número. Un caso, en singular.
  y <- .tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 91L), fuera = 6L), 300L, .TSR_ESTRICTA)$aviso[[1]]
  expect_identical(y$sin_respuesta, 3L)
  expect_identical(y$mensaje, paste0("Los grupos suman 291 casos y el total, 300: 6 casos tienen en la pregunta de los grupos un valor que no ",
                                     "es ninguno de ellos y 3 casos no respondieron la pregunta de los grupos."))
  uno <- .tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 98L), fuera = 1L), 301L, .TSR_ESTRICTA)$aviso[[1]]
  expect_identical(uno$sin_respuesta, 1L)
  expect_identical(uno$mensaje, paste0("Los grupos suman 298 casos y el total, 301: la base de Cruces tiene 1 caso menos, porque sus ",
                                       "exclusiones de categorías quitan casos de toda la base, 1 caso tiene en la pregunta de los grupos un ",
                                       "valor que no es ninguno de ellos y 1 caso no respondió la pregunta de los grupos."))
  # Con 10 sin respuesta, como antes.
  diez <- .tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 90L)), 310L, .TSR_ESTRICTA)$aviso[[1]]
  expect_identical(diez$sin_respuesta, 10L)
  expect_identical(diez$mensaje, paste0("Los grupos suman 290 casos y el total, 310: la base de Cruces tiene 10 casos menos, porque sus ",
                                        "exclusiones de categorías quitan casos de toda la base y 10 casos no respondieron la pregunta de los grupos."))
  # Cero casos sin respuesta no se nombra.
  cero <- .tsr_aviso_otra_base(.tsr_cuenta(300L, c(150L, 150L)), 310L, .TSR_ESTRICTA)$aviso[[1]]
  expect_identical(cero$sin_respuesta, 0L)
  expect_false(grepl("no respond", cero$mensaje, fixed = TRUE))
  # Si el campo no se publica porque la base del cruce no se publica, el aviso no va.
  sin_base <- .tsr_cuenta(300L, c(100L, 100L, 97L))
  campo <- .tablero_sin_respuesta_en_cruce("sexo", sin_base, NA_integer_, .TSR_ESTRICTA)
  expect_identical(campo$motivo, "base_suprimida")
  local_mocked_bindings(.has_var_or_dummies = function(...) TRUE, .tablero_filtrar = function(d, ...) d,
                        .frecuencias_base_categorica = function(...) 310L)
  fuente <- list(data = data.frame(), survey = NULL, orders_list = NULL, mostrar_todo = FALSE, codigos_especiales = NULL)
  expect_length(.tablero_cruce_aviso_otra_base(fuente, "p1", list(), sin_base, .TSR_ESTRICTA, campo), 0L)
  # Tampoco va si la base del total no se publica (menor que el mínimo): no se escribe ninguna de las dos.
  expect_length(.tsr_aviso_otra_base(.tsr_cuenta(300L, c(100L, 100L, 97L)), 4L, .TSR_ESTRICTA)$aviso, 0L)
})

test_that("en protección estricta el aviso del cruce escribe el número de su campo (acnur_acg, con una exclusión de Cruces)", {
  sid <- .tsr_abrir()
  # Con Ate excluido en Cruces, el Total y los grupos son de dos bases: el aviso va.
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "M5_district", excluidas = list("ate")), list(name = "E6_impact"))
  .analitica_config_set(sid, cfg)
  .tsr_guardar(sid, .tsr_doc(proteccion = "aviso"))
  libre <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  n <- libre[[TABLERO_SIN_RESPUESTA_CAMPO]]$casos
  a0 <- Filter(function(a) identical(a$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE), libre$avisos)
  expect_length(a0, 1L)
  expect_gt(n, 1000L)
  expect_identical(a0[[1]]$sin_respuesta, n)
  # Estricta, con un mínimo mayor que los casos sin respuesta y no mayor que la base: el campo y el aviso llevan el número.
  .tsr_guardar(sid, .tsr_doc(proteccion = "estricta", minimo = list(suprimir = n + 1L, insuficiente = n + 1L)))
  r <- .tsr_resolver(sid, .tsr_cruce("M4_employment", "E6_impact"))
  expect_identical(r[[TABLERO_SIN_RESPUESTA_CAMPO]], list(variable = "E6_impact", casos = n, estado = "publicable", motivo = NULL))
  a <- Filter(function(a) identical(a$codigo, TABLERO_AVISO_GRUPOS_OTRA_BASE), r$avisos)
  expect_length(a, 1L)
  a <- a[[1]]
  expect_identical(a$sin_respuesta, n)
  expect_true(n %in% .tsr_numeros(a$mensaje))
  # Las cifras son las del modo aviso, salvo la suma de los grupos: con este mínimo todos los grupos quedan por
  # debajo de `suprimir` y el aviso no la escribe (A1, decisión de Gonzalo del 2026-12-09).
  expect_identical(a[c("base_total", "sin_respuesta")], a0[[1]][c("base_total", "sin_respuesta")])
  expect_null(a$base_grupos)
  expect_match(a$mensaje, "^Los grupos no suman el total")
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    writeLines(jsonlite::toJSON(list(sin_respuesta_en_cruce = r[[TABLERO_SIN_RESPUESTA_CAMPO]], avisos = r$avisos, base = r$base),
                                auto_unbox = TRUE, null = "null", na = "null", pretty = TRUE),
               file.path(ejemplos, "estricta-aviso-y-campo.json"))
  }
})

# --- 8. La regla nueva y su borde -------------------------------------------------------------------------------

test_that("regla del 2026-11-25: en estricta, 3 casos sin respuesta con la base publicada son publicables con 3; con la base suprimida, no", {
  cuenta <- .tsr_cuenta(300L, c(100L, 100L, 97L))
  # La base del cruce se publica (300, con mínimo 5): los 3 van.
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", cuenta, 300L, .TSR_ESTRICTA),
                   list(variable = "sexo", casos = 3L, estado = "publicable", motivo = NULL))
  # De 1 a 4, todos.
  for (k in 1:4) {
    x <- .tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(300L, c(200L, 100L - k)), 300L, .TSR_ESTRICTA)
    expect_identical(x[c("casos", "estado")], list(casos = k, estado = "publicable"), info = k)
  }
  # Borde: la base del cruce no se publica (suprimida por el mínimo o cerrada por la protección entre estados).
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", cuenta, NA_integer_, .TSR_ESTRICTA),
                   list(variable = "sexo", casos = NA_integer_, estado = "suprimida", motivo = "base_suprimida"))
  expect_identical(.tablero_sin_respuesta_en_cruce("sexo", .tsr_cuenta(4L, c(1L)), 4L, .TSR_ESTRICTA),
                   list(variable = "sexo", casos = NA_integer_, estado = "suprimida", motivo = "base_suprimida"))
  # Respuesta múltiple: no se cuenta, con cualquier base.
  expect_identical(.tablero_sin_respuesta_en_cruce("medios", .tsr_cuenta(300L, c(200L, 180L), multiple = TRUE), 300L, .TSR_ESTRICTA)$estado,
                   "no_se_cuenta")
  # El motor ya no produce el motivo de antes.
  expect_false("menos_del_minimo" %in% TABLERO_SIN_RESPUESTA_MOTIVOS)
  expect_identical(TABLERO_SIN_RESPUESTA_MOTIVOS, c("base_suprimida", "comparar_multiple"))
})
