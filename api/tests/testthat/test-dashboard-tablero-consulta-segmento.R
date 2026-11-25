# Una consulta con segmento se parte por él o falla (dashboard_tablero_consulta_segmento.R;
# segunda prueba con un estudio real, S6 y S2).
#
# Lo que fija este archivo:
#   1. Una múltiple con `cruce` sale partida: en cada grupo, el porcentaje que marcó cada
#      opción sobre los casos del grupo que marcaron al menos una (suma a mano), con su aviso
#      de que no suma 100 %. Con peso, la cifra de cada grupo es la de la misma múltiple con
#      el filtro de ese grupo.
#   2. Un mapa de calor de frecuencias (varias preguntas con `cruce`) trae cada parte
#      partida, con la base de cada grupo, por bloque y en el paquete.
#   3. Media y conteo con `cruce` fallan con su causa; nunca devuelven el total callado.
#   4. La medida pedida se sigue exigiendo con segmento.
#   5. El aviso de la múltiple nombra la pregunta por su texto, con comillas dobles.

source("setup-load-all.R")

.tcs_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.TCS_TODO <- list(suprimir = 1L, insuficiente = 1L)
.tcs_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)
.tcs_seg <- function(r) unique(vapply(r$celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), ""))

# --- 1. Múltiple por una pregunta ---------------------------------------------------------------

test_that("una múltiple con cruce sale partida por grupo, con la suma a mano y su aviso (acnur_acg, S6)", {
  sid <- .tcs_abrir()
  f <- .tablero_fuente(sid)
  r <- .tablero_resolver_consulta(f, list(medida = "multiple", variables = list("D1_information"), cruce = "M3_edu"),
                                  minimo = .TCS_TODO)
  expect_identical(r$medida, "cruce")
  expect_identical(r$cruce, "M3_edu")
  expect_false(r$proporciones_suman_uno)
  expect_setequal(.tcs_seg(r), c("1", "2", "3"))
  aviso <- Find(function(a) identical(a$codigo, "multiple_no_suma_uno"), r$avisos)
  expect_false(is.null(aviso))
  expect_match(aviso$mensaje, "no suman 100 %", fixed = TRUE)
  # A mano, sobre las dummies: n = casos del grupo con la opción marcada; base = casos del
  # grupo con al menos una opción marcada (entre las opciones de la tabla).
  d <- f$data
  codigos <- unique(vapply(r$celdas, `[[`, "", "codigo"))
  dummies <- as.matrix(as.data.frame(lapply(codigos, function(k) as.numeric(as.character(d[[paste0("D1_information.", k)]])))))
  dummies[is.na(dummies)] <- 0
  alguna <- rowSums(dummies == 1) > 0
  for (c in r$celdas) {
    g <- as.character(d$M3_edu) == c$segmento_codigo
    n <- sum(g & dummies[, match(c$codigo, codigos)] == 1)
    base <- sum(g & alguna)
    expect_identical(c$n, as.integer(n), info = paste(c$codigo, c$segmento_codigo))
    expect_identical(c$denominador, as.integer(base), info = paste(c$codigo, c$segmento_codigo))
    expect_equal(c$valor, n / base, tolerance = 1e-9, info = paste(c$codigo, c$segmento_codigo))
  }
  # Una persona marca varias: dentro de un grupo las cifras suman más de 1.
  suma <- sum(vapply(Filter(function(c) identical(c$segmento_codigo, "3"), r$celdas), `[[`, numeric(1), "valor"))
  expect_gt(suma, 1)
})

test_that("con peso, la múltiple cruzada da en cada grupo la misma cifra que la múltiple con ese filtro (acnur_acg)", {
  sid <- .tcs_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, rake = list(margins = list(list(var = "E2_sex", targets = list(`1` = 0.3, `2` = 0.6, `3` = 0.1)))))
  .analitica_config_set(sid, cfg)
  f <- .tablero_fuente(sid)
  expect_true(f$ponderado)
  r <- .tablero_resolver_consulta(f, list(medida = "multiple", variables = list("D1_information"), cruce = "M3_edu"),
                                  minimo = .TCS_TODO)
  expect_true(r$ponderado)
  for (g in c("2", "3")) {
    filtrada <- .tablero_resolver_consulta(f, list(medida = "multiple", variables = list("D1_information")),
                                           corte = list(list(variable = "M3_edu", codigo = g)), minimo = .TCS_TODO)
    por <- stats::setNames(vapply(filtrada$celdas, `[[`, numeric(1), "valor"), vapply(filtrada$celdas, `[[`, "", "codigo"))
    col <- Filter(function(c) identical(c$segmento_codigo, g), r$celdas)
    expect_gt(length(col), 0L)
    expect_length(col, length(filtrada$celdas))
    for (c in col) expect_equal(c$valor, unname(por[[c$codigo]]), tolerance = 1e-9, info = paste(g, c$codigo))
  }
})

# --- 2. Mapa de calor de frecuencias --------------------------------------------------------------

.TCS_BATERIA <- list("A1_leg", "A2_leg_inv", "A3_int")

test_that("un mapa de calor de frecuencias trae cada parte partida por su segmento, con la base de cada grupo (acnur_acg, S2)", {
  sid <- .tcs_abrir()
  f <- .tablero_fuente(sid)
  r <- .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = .TCS_BATERIA, cruce = "M3_edu"))
  expect_length(r$partes, 3L)
  for (p in r$partes) {
    expect_identical(p$resultado$medida, "cruce", info = p$clave)
    expect_setequal(.tcs_seg(p$resultado), c("1", "2", "3"))
    # La base de cada columna es la de los casos del grupo que respondieron esa pregunta.
    d <- f$data
    for (g in c("2", "3")) {
      den <- unique(vapply(Filter(function(c) identical(c$segmento_codigo, g) && !is.na(c$denominador), p$resultado$celdas),
                           `[[`, integer(1), "denominador"))
      v <- as.character(d[[p$clave]])
      esperado <- sum(as.character(d$M3_edu) == g & !is.na(v) & nzchar(v))
      expect_identical(den, as.integer(esperado), info = paste(p$clave, g))
    }
  }
  # Igual que el cruce de cada pregunta pedido suelto.
  suelto <- .tablero_resolver_consulta(f, list(medida = "cruce", variables = list("A1_leg"), cruce = "M3_edu"))
  expect_identical(r$partes[[1]]$resultado$celdas, suelto$celdas)
})

.tcs_doc <- function() list(
  cortes = list(variables = list("E2_sex", "E5_unhcr"), cruzar_dos = FALSE),
  paginas = list(list(id = "p1", nombre = "Calor", bloques = list(
    list(id = "calor", tipo = "mapa_calor", posicion = list(col = 0L, fila = 0L, ancho = 8L, alto = 6L),
         consulta = list(medida = "frecuencia", variables = .TCS_BATERIA, cruce = "M3_edu"),
         aspecto = list(codigo = "4"))))))

test_that("el mapa de calor sale partido al resolver el documento y en el paquete (acnur_acg, S2)", {
  sid <- .tcs_abrir()
  .tablero_guardar(sid, .tcs_doc(), .tablero_leer(session_get(sid))$revision)
  vivo <- .tablero_resolver_documento(sid, "calor")$resultados$calor
  for (p in vivo$partes) expect_setequal(.tcs_seg(p$resultado), c("1", "2", "3"))
  # Con un filtro del lector: el segmento cuenta en el tope y sigue partido.
  filtrado <- .tablero_resolver_documento(sid, "calor", list(list(variable = "E5_unhcr", codigo = "0")))$resultados$calor
  for (p in filtrado$partes) expect_setequal(.tcs_seg(p$resultado), c("1", "2", "3"))
  # El segmento entra en la cuenta del tope del paquete: con dos filtros no cabe.
  b <- .tablero_leer(session_get(sid))$paginas[[1]]$bloques[[1]]
  dos <- list(list(variable = "E2_sex", codigo = "1"), list(variable = "E5_unhcr", codigo = "0"))
  expect_false(.tablero_paquete_cabe_en_r(b, list(filtro = NULL), dos))
  expect_true(.tablero_paquete_cabe_en_r(b, list(filtro = NULL), dos[2]))
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  calor <- Find(function(x) identical(x$bloque, "calor"), todos$resultados)$resultado
  expect_length(calor$partes, 3L)
  for (p in calor$partes) {
    segs <- unique(vapply(p$resultado$celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), ""))
    expect_setequal(segs, c("1", "2", "3"))
  }
})

# --- 3. Medidas que no se parten ---------------------------------------------------------------------

test_that("media y conteo con cruce fallan con su causa, no devuelven el total (acnur_acg)", {
  sid <- .tcs_abrir()
  f <- .tablero_fuente(sid)
  e <- .tcs_error(.tablero_resolver_consulta(f, list(medida = "media", variables = list("E1_age"), cruce = "M3_edu")))
  expect_false(is.null(e))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$motivo, "medida_sin_segmento")
  e <- .tcs_error(.tablero_resolver_consulta(f, list(medida = "conteo", variables = list(), cruce = "M3_edu")))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$motivo, "medida_sin_segmento")
  # Sin cruce, las dos siguen calculándose.
  expect_length(.tablero_resolver_consulta(f, list(medida = "media", variables = list("E1_age")))$celdas, 1L)
})

test_that("con segmento, la medida tiene que ser la del tipo de pregunta (acnur_acg)", {
  sid <- .tcs_abrir()
  f <- .tablero_fuente(sid)
  e <- .tcs_error(.tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("D1_information"), cruce = "M3_edu")))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  e <- .tcs_error(.tablero_resolver_consulta(f, list(medida = "multiple", variables = list("A1_leg"), cruce = "M3_edu")))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
})

test_that("la protección entre estados registra el segmento de una frecuencia cruzada del documento", {
  f <- list(base = NULL)
  doc <- .tcs_doc()
  doc$paginas[[1]]$bloques[[1]]$consulta <- .tablero_norm_consulta(doc$paginas[[1]]$bloques[[1]]$consulta)
  out <- .tablero_fuente_con_documento(f, doc)
  expect_identical(out$segmentos$A1_leg, "M3_edu")
})

# --- 5. Texto del aviso -----------------------------------------------------------------------------

test_that("el aviso de la múltiple nombra la pregunta por su texto, con comillas dobles (acnur_acg, S5)", {
  sid <- .tcs_abrir()
  f <- .tablero_fuente(sid)
  texto <- .tablero_parte_texto_pregunta(f, "D1_information")
  for (q in list(list(medida = "multiple", variables = list("D1_information")),
                 list(medida = "cruce", variables = list("D1_information"), cruce = "M3_edu"))) {
    r <- .tablero_resolver_consulta(f, q, minimo = .TCS_TODO)
    m <- Find(function(a) identical(a$codigo, "multiple_no_suma_uno"), r$avisos)$mensaje
    expect_false(grepl("D1_information", m, fixed = TRUE), info = m)
    expect_false(grepl("'", m, fixed = TRUE), info = m)
    expect_true(grepl(paste0("\"", texto, "\""), m, fixed = TRUE), info = m)
  }
  # Sin texto en el instrumento, la pregunta no se nombra por su variable.
  f2 <- f
  f2$survey$label[f2$survey$name == "D1_information"] <- NA_character_
  m <- Find(function(a) identical(a$codigo, "multiple_no_suma_uno"),
            .tablero_resolver_consulta(f2, list(medida = "multiple", variables = list("D1_information")))$avisos)$mensaje
  expect_match(m, "^En esta pregunta ")
})

test_that("un mapa de cobertura con un segmento que no es la variable territorial falla con su causa (acnur_acg)", {
  sid <- .tcs_abrir()
  ambitos <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                  list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                  list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))
  doc <- list(territorio = list(variable = "M5_district", nivel = "distrito", ambitos = ambitos),
              paginas = list(list(id = "p1", nombre = "Mapa", bloques = list(
                list(id = "cob", tipo = "mapa_cobertura", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 4L),
                     consulta = list(medida = "frecuencia", variables = list("M5_district"), cruce = "M3_edu"))))))
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  e <- .tcs_error(.tablero_resolver_documento(sid, "cob"))
  expect_identical(e$code, "E_TABLERO_CONSULTA")
  expect_identical(e$details$motivo, "medida_sin_segmento")
  # Por bloque, el error va en `errores` y no tumba el pedido.
  r <- .tablero_resolver_documento(sid, "cob", errores_por_bloque = TRUE)
  expect_identical(r$errores$cob$codigo, "E_TABLERO_CONSULTA")
})
