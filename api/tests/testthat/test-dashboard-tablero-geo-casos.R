# Casos del territorio de un mapa (dashboard_tablero_geo_casos.R; revisión de contratos del 2026-11-25).
#
# El mapa de cobertura decía "Suman 379 casos" con una base de 400 y la vista no podía explicar los 21 que faltan.
# `territorio.cuentas` trae ahora `casos_total`, `casos_en_mapa`, `casos_fuera` y `casos_fuera_por_motivo`. Lo que
# fija este archivo:
#   1. Con números: 400 casos, 379 en el mapa y 21 fuera (15 sin respuesta y 6 sin contorno); las partes suman el
#      total. En protección estricta los casos sin respuesta se publican siempre que se publiquen el total y la base
#      de la pregunta territorial (decisión del dueño del producto del 2026-11-25); un número de 1 a 4 de quienes sí
#      respondieron no se publica y ninguna resta del bloque lo da.
#   2. Sobre acnur_acg (1,283 casos): cada número es el de la base contado por otro camino; los tres bloques
#      (cobertura, resultado y áreas ordenadas) traen lo mismo; con un filtro, el total es el del filtro; viaja
#      también sin `mostrar_casos`.
#   3. Protección estricta sobre acnur_acg: 3 casos sin respuesta se publican; 3 casos de una opción sin área, no.
#   4. Varias bases: el total es el de la base del bloque, no el de la primera.
#   5. Viaja en el paquete, con sus claves en la lista cerrada.

source("setup-load-all.R")

.tgc_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

# Los seis distritos de acnur_acg con su ubigeo (smp tiene 222 casos).
.TGC_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                     list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                     list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.tgc_bloque <- function(id, tipo, consulta, fila = 0L, aspecto = NULL) {
  b <- list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L), consulta = consulta)
  if (!is.null(aspecto)) b$aspecto <- aspecto
  b
}

.tgc_doc <- function(ambitos = .TGC_AMBITOS, proteccion = "aviso", mostrar_casos = FALSE, minimo = NULL) {
  doc <- list(
    proteccion = proteccion, mostrar_casos = mostrar_casos,
    cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
    territorio = list(variable = "M5_district", nivel = "distrito", ambitos = ambitos),
    paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
      .tgc_bloque("cobertura", "mapa_cobertura", list(medida = "frecuencia", variables = list("M5_district"))),
      .tgc_bloque("resultado", "mapa_resultado", list(medida = "frecuencia", variables = list("A7_trust")), 4L,
                  aspecto = list(codigo = "1")),
      .tgc_bloque("lista", "areas", list(medida = "frecuencia", variables = list("A7_trust")), 8L,
                  aspecto = list(codigo = "1"))))))
  if (!is.null(minimo)) doc$minimo_casos <- minimo
  doc
}

.tgc_guardar <- function(sid, doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
.tgc_resolver <- function(sid, corte = NULL) .tablero_resolver_documento(sid, NULL, corte)$resultados
.TGC_CLAVES <- c("casos_total", "casos_en_mapa", "casos_fuera", "casos_fuera_por_motivo")
.tgc_casos <- function(r) r$territorio$cuentas[.TGC_CLAVES]
.tgc_motivo <- function(cuentas, motivo) Find(function(x) identical(x$motivo, motivo), cuentas$casos_fuera_por_motivo)

# Mapa de cobertura resuelto sobre una fuente dada (para poner casos sin respuesta sin tocar el proyecto).
.tgc_cobertura_de <- function(f, doc) {
  .tablero_geo_resolver_bloque(f, doc$paginas[[1]]$bloques[[1]], NULL, doc$minimo_casos, .tablero_documento_para_fuente(f, doc))
}

.TGC_ESTRICTA <- list(estricta = TRUE, minimo = list(suprimir = 5L, insuficiente = 30L))
.TGC_AVISO <- list(estricta = FALSE, minimo = list(suprimir = 0L, insuficiente = 0L))
.tgc_conteo <- function(en_mapa, sin_respuesta = 0L, sin_ubigeo = 0L, sin_poligono = 0L) {
  list(total = as.integer(en_mapa + sin_respuesta + sin_ubigeo + sin_poligono), en_mapa = as.integer(en_mapa),
       sin_respuesta = as.integer(sin_respuesta), sin_ubigeo = as.integer(sin_ubigeo), sin_poligono = as.integer(sin_poligono))
}

# ¿Lo publicado deja calcular, con una resta de este bloque, un número oculto? Las dos sumas del bloque:
# total = en_mapa + fuera, y fuera = sin_respuesta + sin_ubigeo + sin_poligono. El total y los casos sin respuesta
# están a la vista siempre que la base se publique.
.tgc_se_despeja <- function(v) {
  causas <- v[c("sin_respuesta", "sin_ubigeo", "sin_poligono")]
  (v[["total"]] && sum(!v[c("en_mapa", "fuera")]) == 1L) || sum(!c(v[["fuera"]], causas)) == 1L
}

# --- 1. Con números ---------------------------------------------------------------------------------------

test_that("400 casos con 379 en el mapa: 21 fuera, 15 sin respuesta y 6 sin contorno; en estricta los sin respuesta se publican y una opción con 1 a 4 casos, no", {
  c1 <- .tgc_conteo(379L, sin_respuesta = 15L, sin_poligono = 6L)
  expect_identical(c1$total, 400L)
  # Con 15 y 6 (pasan el mínimo de 5) se publica todo, en los dos modos.
  for (modo in list(.TGC_AVISO, .TGC_ESTRICTA)) expect_true(all(.tablero_geo_casos_visibles(c1, modo)))
  # 382 casos con 3 sin respuesta: se publica todo, también en estricta. Que 3 personas no hayan respondido no dice
  # la respuesta de nadie, y el número sale restando el total y la base de la pregunta territorial.
  c2 <- .tgc_conteo(379L, sin_respuesta = 3L)
  expect_true(all(.tablero_geo_casos_visibles(c2, .TGC_AVISO)))
  expect_true(all(.tablero_geo_casos_visibles(c2, .TGC_ESTRICTA)))
  # 21 fuera con 18 sin respuesta y 3 de una opción sin área declarada: los 18 se publican; los 3 no, y con ellos
  # se ocultan el total de fuera (21 menos 18 los daría) y los casos en el mapa (400 menos 18 menos 379, también).
  v3 <- .tablero_geo_casos_visibles(.tgc_conteo(379L, sin_respuesta = 18L, sin_ubigeo = 3L), .TGC_ESTRICTA)
  expect_identical(v3, c(total = TRUE, en_mapa = FALSE, fuera = FALSE, sin_respuesta = TRUE, sin_ubigeo = FALSE, sin_poligono = TRUE))
  # Lo mismo sin nadie sin respuesta: la opción de 3 casos sigue protegida, como antes de la decisión.
  v3b <- .tablero_geo_casos_visibles(.tgc_conteo(379L, sin_ubigeo = 3L), .TGC_ESTRICTA)
  expect_identical(v3b, c(total = TRUE, en_mapa = FALSE, fuera = FALSE, sin_respuesta = TRUE, sin_ubigeo = FALSE, sin_poligono = TRUE))
  # 3 casos sin área declarada y 7 sin contorno: se ocultan los dos (10 menos 7 daría los 3); el total de fuera y los
  # casos en el mapa siguen.
  v3c <- .tablero_geo_casos_visibles(.tgc_conteo(379L, sin_respuesta = 2L, sin_ubigeo = 3L, sin_poligono = 7L), .TGC_ESTRICTA)
  expect_identical(v3c, c(total = TRUE, en_mapa = TRUE, fuera = TRUE, sin_respuesta = TRUE, sin_ubigeo = FALSE, sin_poligono = FALSE))
  # 2 casos respondieron y 398 no: la base de la pregunta territorial (2) no se publica, así que los 398 no salen de
  # restar dos bases publicadas y darían esos 2. Rige la regla de las celdas, como antes de la decisión: se ocultan
  # los 2, el total de fuera y su única causa.
  v4 <- .tablero_geo_casos_visibles(.tgc_conteo(2L, sin_respuesta = 398L), .TGC_ESTRICTA)
  expect_identical(v4, c(total = TRUE, en_mapa = FALSE, fuera = FALSE, sin_respuesta = FALSE, sin_ubigeo = TRUE, sin_poligono = TRUE))
  # 3 casos de una sola opción sin área y 397 sin respuesta: tampoco se publican los 397 (400 menos 397 daría los 3).
  v5 <- .tablero_geo_casos_visibles(.tgc_conteo(0L, sin_respuesta = 397L, sin_ubigeo = 3L), .TGC_ESTRICTA)
  expect_identical(v5, c(total = TRUE, en_mapa = TRUE, fuera = TRUE, sin_respuesta = FALSE, sin_ubigeo = FALSE, sin_poligono = TRUE))
  # Nadie respondió: todo a la vista (400 sin respuesta y ceros).
  expect_true(all(.tablero_geo_casos_visibles(.tgc_conteo(0L, sin_respuesta = 400L), .TGC_ESTRICTA)))
  # Una base de menos de 5 casos no publica ninguno, tampoco los sin respuesta.
  expect_false(any(.tablero_geo_casos_visibles(.tgc_conteo(3L, sin_respuesta = 1L), .TGC_ESTRICTA)))
  # Todos los repartos de hasta 12 casos por parte. Con la base de la pregunta territorial publicada (5 o más
  # respuestas), los casos sin respuesta van siempre, también de 1 a 4. Un número de 1 a 4 de quienes respondieron
  # nunca se publica, un cero siempre (con el total publicado) y ninguna resta del bloque da un número oculto.
  partes <- c(0L, 1L, 4L, 5L, 12L)
  malos <- character(0)
  libres <- 0L
  for (m in partes) for (r in partes) for (u in partes) for (p in partes) {
    co <- .tgc_conteo(m, r, u, p)
    v <- .tablero_geo_casos_visibles(co, .TGC_ESTRICTA)
    clave <- paste(m, r, u, p)
    if (co$total < 5L) { if (any(v)) malos <- c(malos, paste(clave, "publica con base suprimida")); next }
    if (!v[["total"]]) malos <- c(malos, paste(clave, "oculta el total"))
    respondieron <- m + u + p
    if (respondieron >= 5L) {
      if (!v[["sin_respuesta"]]) malos <- c(malos, paste(clave, "oculta los casos sin respuesta"))
      if (r >= 1L && r <= 4L) libres <- libres + 1L
      # De quienes respondieron: los casos en el mapa, los de fuera sin contar los sin respuesta, y sus dos causas.
      n <- c(en_mapa = m, fuera = u + p, sin_ubigeo = u, sin_poligono = p)
    } else {
      n <- c(en_mapa = m, fuera = r + u + p, sin_respuesta = r, sin_ubigeo = u, sin_poligono = p)
    }
    if (any(v[names(n)][n >= 1L & n <= 4L])) malos <- c(malos, paste(clave, "publica menos de 5"))
    todos <- c(en_mapa = m, fuera = r + u + p, sin_respuesta = r, sin_ubigeo = u, sin_poligono = p)
    if (any(!v[names(todos)][todos == 0L])) malos <- c(malos, paste(clave, "oculta un cero"))
    if (.tgc_se_despeja(v)) malos <- c(malos, paste(clave, "se despeja restando"))
  }
  expect_identical(malos, character(0))
  expect_gt(libres, 0L)   # hubo repartos con 1 a 4 casos sin respuesta publicados: el caso no es verde por ausencia
  # Forma del campo, con el estado de cada causa: 382 casos con 3 sin respuesta.
  local_mocked_bindings(.tablero_geo_casos_contar = function(...) c2)
  x <- .tablero_geo_casos(list(), "distrito", list(), list(), list(), .TGC_ESTRICTA)
  expect_identical(names(x), .TGC_CLAVES)
  expect_identical(x[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 382L, casos_en_mapa = 379L, casos_fuera = 3L))
  expect_identical(x$casos_fuera_por_motivo, list(
    list(motivo = "sin_respuesta", casos = 3L, estado = "publicable"),
    list(motivo = "sin_ubigeo", casos = 0L, estado = "publicable"),
    list(motivo = "sin_poligono", casos = 0L, estado = "publicable")))
  expect_identical(vapply(x$casos_fuera_por_motivo, `[[`, "", "motivo"), TABLERO_GEO_CASOS_MOTIVOS)
  # Y con 3 casos de una opción sin área: su número no viaja.
  local_mocked_bindings(.tablero_geo_casos_contar = function(...) .tgc_conteo(379L, sin_respuesta = 18L, sin_ubigeo = 3L))
  y <- .tablero_geo_casos(list(), "distrito", list(), list(), list(), .TGC_ESTRICTA)
  expect_identical(y[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 400L, casos_en_mapa = NA_integer_, casos_fuera = NA_integer_))
  expect_identical(y$casos_fuera_por_motivo, list(
    list(motivo = "sin_respuesta", casos = 18L, estado = "publicable"),
    list(motivo = "sin_ubigeo", casos = NA_integer_, estado = "suprimida"),
    list(motivo = "sin_poligono", casos = 0L, estado = "publicable")))
})

# --- 2. Sobre acnur_acg -----------------------------------------------------------------------------------

test_that("las cuentas del mapa traen el total de la base, los casos en el mapa y los de fuera con su causa (acnur_acg)", {
  sid <- .tgc_abrir()
  d <- .tablero_fuente(sid)$data
  smp <- as.integer(sum(as.character(d$M5_district) == "smp" & .peso_vec(d) > 0))
  expect_identical(c(nrow(d), smp), c(1283L, 222L))
  # Todas las opciones con área: nadie queda fuera.
  .tgc_guardar(sid, .tgc_doc())
  res <- .tgc_resolver(sid)
  expect_identical(.tgc_casos(res$cobertura), list(
    casos_total = 1283L, casos_en_mapa = 1283L, casos_fuera = 0L,
    casos_fuera_por_motivo = list(list(motivo = "sin_respuesta", casos = 0L, estado = "publicable"),
                                  list(motivo = "sin_ubigeo", casos = 0L, estado = "publicable"),
                                  list(motivo = "sin_poligono", casos = 0L, estado = "publicable"))))
  # Una opción sin área declarada (smp): sus 222 casos quedan fuera con esa causa. Igual en los tres bloques.
  .tgc_guardar(sid, .tgc_doc(ambitos = .TGC_AMBITOS[1:5], mostrar_casos = TRUE))
  res <- .tgc_resolver(sid)
  cu <- res$cobertura$territorio$cuentas
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 1283L, casos_en_mapa = 1283L - smp, casos_fuera = smp))
  expect_identical(.tgc_motivo(cu, "sin_ubigeo"), list(motivo = "sin_ubigeo", casos = smp, estado = "publicable"))
  expect_identical(.tgc_motivo(cu, "sin_respuesta")$casos, 0L)
  expect_identical(.tgc_motivo(cu, "sin_poligono")$casos, 0L)
  for (id in c("resultado", "lista")) expect_identical(.tgc_casos(res[[id]]), .tgc_casos(res$cobertura), info = id)
  # Los casos en el mapa son la suma de los casos de las áreas del mapa de cobertura.
  expect_identical(cu$casos_en_mapa, as.integer(sum(vapply(res$cobertura$territorio$areas, `[[`, integer(1), "n"))))
  # El total es el conteo del bloque Cifra de casos y del paquete para ese estado.
  ctx <- .tablero_ctx(sid)
  expect_identical(cu$casos_total, .tablero_paquete_casos_del_corte(.tablero_ctx_fuente(ctx), list(), ctx$documento$minimo_casos))
  # El mismo ubigeo sin contorno en la cartografía (Ahuayro, Apurímac): la causa es otra.
  amb <- .TGC_AMBITOS; amb[[6]]$ubigeo <- "030612"
  .tgc_guardar(sid, .tgc_doc(ambitos = amb))
  cu <- .tgc_resolver(sid)$resultado$territorio$cuentas
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 1283L, casos_en_mapa = 1283L - smp, casos_fuera = smp))
  expect_identical(.tgc_motivo(cu, "sin_poligono"), list(motivo = "sin_poligono", casos = smp, estado = "publicable"))
  expect_identical(.tgc_motivo(cu, "sin_ubigeo")$casos, 0L)
  # Con un filtro del lector, el total es el del filtro: hombres, y los de smp entre ellos quedan fuera.
  hombres <- as.character(d$E2_sex) == "1" & .peso_vec(d) > 0
  con <- .tgc_resolver(sid, list(list(variable = "E2_sex", codigo = "1")))
  for (id in c("cobertura", "resultado", "lista")) {
    cf <- con[[id]]$territorio$cuentas
    expect_identical(cf$casos_total, as.integer(sum(hombres)), info = id)
    expect_identical(cf$casos_fuera, as.integer(sum(hombres & as.character(d$M5_district) == "smp")), info = id)
    expect_identical(cf$casos_en_mapa + cf$casos_fuera, cf$casos_total, info = id)
  }
  expect_lt(con$cobertura$territorio$cuentas$casos_total, 1283L)
})

test_that("casos sin respuesta en la pregunta territorial: 1,283 casos, 1,262 en el mapa y 21 fuera, también sin mostrar casos (acnur_acg)", {
  sid <- .tgc_abrir()
  doc <- .tgc_guardar(sid, .tgc_doc())   # `mostrar_casos` apagado, el valor por defecto
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL
  # 21 personas sin distrito: como un estudio cuya pregunta no trae el área de esas personas.
  f$data$M5_district[seq_len(21L)] <- NA
  r <- .tgc_cobertura_de(f, doc)
  cu <- r$territorio$cuentas
  expect_identical(r$base, 1262L)   # la base de la pregunta territorial: lo que la vista escribía como "Suman"
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 1283L, casos_en_mapa = 1262L, casos_fuera = 21L))
  expect_identical(.tgc_motivo(cu, "sin_respuesta"), list(motivo = "sin_respuesta", casos = 21L, estado = "publicable"))
  expect_identical(sum(vapply(cu$casos_fuera_por_motivo, `[[`, integer(1), "casos")), cu$casos_fuera)
  # Sin `mostrar_casos` los casos de cada área no viajan; los del territorio sí.
  expect_true(all(is.na(vapply(r$territorio$areas, `[[`, integer(1), "n"))))
  # Las cuentas de antes siguen.
  expect_identical(cu[c("areas_con_casos", "areas_dibujadas", "umbral_base_pequena")],
                   list(areas_con_casos = 6L, areas_dibujadas = 6L, umbral_base_pequena = 30L))
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    writeLines(jsonlite::toJSON(list(base = r$base, corte = r$corte, territorio = list(cuentas = cu)), auto_unbox = TRUE,
                                null = "null", na = "null", pretty = TRUE), file.path(ejemplos, "territorio-cuentas-acnur_acg.json"))
  }
})

# --- 3. Protección estricta ---------------------------------------------------------------------------------

test_that("en protección estricta 3 casos sin respuesta se publican y 3 casos de una opción sin área, no (acnur_acg)", {
  sid <- .tgc_abrir()
  doc <- .tgc_guardar(sid, .tgc_doc(proteccion = "estricta"))
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  f$cache <- new.env(parent = emptyenv()); f$memoria <- NULL
  # 3 personas sin distrito, menos que el mínimo de 5: se publican, con los casos en el mapa y el total de fuera.
  f$data$M5_district[seq_len(3L)] <- NA
  r <- .tgc_cobertura_de(f, doc)
  cu <- r$territorio$cuentas
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 1283L, casos_en_mapa = 1280L, casos_fuera = 3L))
  expect_identical(.tgc_motivo(cu, "sin_respuesta"), list(motivo = "sin_respuesta", casos = 3L, estado = "publicable"))
  expect_identical(.tgc_motivo(cu, "sin_ubigeo"), list(motivo = "sin_ubigeo", casos = 0L, estado = "publicable"))
  # Es el número que ya salía restando: el total menos la base que publica el mapa de cobertura.
  expect_identical(cu$casos_total - r$base, 3L)
  # Con 21 sin respuesta, igual.
  f$cache <- new.env(parent = emptyenv())
  f$data$M5_district[seq_len(21L)] <- NA
  cu <- .tgc_cobertura_de(f, doc)$territorio$cuentas
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")], list(casos_total = 1283L, casos_en_mapa = 1262L, casos_fuera = 21L))
  # 3 personas en un distrito sin área declarada (smp, dejado con 3 casos): ese número es el de una respuesta
  # concreta y sigue la regla de las celdas. No viaja, y con él se ocultan los casos en el mapa y el total de fuera;
  # los 21 sin respuesta siguen a la vista.
  doc5 <- .tgc_guardar(sid, .tgc_doc(ambitos = .TGC_AMBITOS[1:5], proteccion = "estricta"))
  f5 <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc5)
  f5$cache <- new.env(parent = emptyenv()); f5$memoria <- NULL
  f5$data$M5_district[seq_len(21L)] <- NA
  smp <- which(as.character(f5$data$M5_district) == "smp")
  f5$data$M5_district[smp[-(1:3)]] <- "sjl"
  cu <- .tgc_cobertura_de(f5, doc5)$territorio$cuentas
  expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                   list(casos_total = 1283L, casos_en_mapa = NA_integer_, casos_fuera = NA_integer_))
  expect_identical(.tgc_motivo(cu, "sin_respuesta"), list(motivo = "sin_respuesta", casos = 21L, estado = "publicable"))
  expect_identical(.tgc_motivo(cu, "sin_ubigeo"), list(motivo = "sin_ubigeo", casos = NA_integer_, estado = "suprimida"))
  json <- as.character(jsonlite::toJSON(cu[.TGC_CLAVES], auto_unbox = TRUE, null = "null", na = "null"))
  expect_false(grepl("[^0-9]3[^0-9]", json))
  expect_false(grepl("1259", json, fixed = TRUE))
  expect_false(grepl("[^0-9]24[^0-9]", json))
  # Con un filtro de dos casos la base no se publica: tampoco estos números, ni los casos sin respuesta.
  chico <- .tgc_resolver(sid, list(list(variable = "E2_sex", codigo = "3")))$cobertura$territorio$cuentas
  expect_true(all(is.na(unlist(chico[c("casos_total", "casos_en_mapa", "casos_fuera")]))))
  expect_identical(vapply(chico$casos_fuera_por_motivo, `[[`, "", "estado"), rep("suprimida", 3L))
})

# --- 4. Varias bases ----------------------------------------------------------------------------------------

test_that("varias bases: los casos del territorio son los de la base del bloque, no los de la primera (acrconta_mazo)", {
  sid <- .tgc_abrir("acrconta_mazo")
  activa <- estudio_active_base(sid)
  primera <- names(.load_rp_sources(sid)$data_sources)[[1]]
  expect_false(identical(activa, primera))
  prep <- .tablero_fuentes_preparadas(sid)
  f <- .tablero_fuente(sid, activa, preparadas = prep)
  f1 <- .tablero_fuente(sid, primera, preparadas = prep)
  cuenta <- function(fuente) {
    cods <- .tablero_ee_categorias(fuente, "p3_recod")
    .tablero_geo_casos_contar(fuente, "p3_recod", list(), lapply(cods, function(x) list(codigo = x)), list(sin_area = list()))
  }
  a <- cuenta(f)
  expect_identical(a$total, as.integer(sum(.peso_vec(f$data) > 0)))
  expect_false(identical(a$total, as.integer(sum(.peso_vec(f1$data) > 0))))
  expect_identical(a$en_mapa + a$sin_respuesta, a$total)
  expect_identical(a$en_mapa, .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("p3_recod")),
                                                         minimo = list(suprimir = 1L, insuficiente = 1L))$base)
})

# --- 5. Paquete ---------------------------------------------------------------------------------------------

test_that("los casos del territorio viajan en el paquete con sus claves en la lista cerrada (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  expect_true(all(.TGC_CLAVES %in% TABLERO_PAQUETE_CLAVES))
  sid <- .tgc_abrir()
  .tgc_guardar(sid, .tgc_doc(ambitos = .TGC_AMBITOS[1:5]))
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  por <- stats::setNames(todos$resultados, vapply(todos$resultados, `[[`, "", "bloque"))
  vivo <- .tgc_resolver(sid)
  for (id in c("cobertura", "resultado", "lista")) {
    cu <- por[[id]]$resultado$territorio$cuentas
    expect_identical(cu[c("casos_total", "casos_en_mapa", "casos_fuera")],
                     list(casos_total = 1283L, casos_en_mapa = 1061L, casos_fuera = 222L), info = id)
    expect_identical(cu$casos_fuera_por_motivo, vivo[[id]]$territorio$cuentas$casos_fuera_por_motivo, info = id)
  }
  # Un estado con filtro trae el total de ese filtro, el mismo que `casos_por_estado` del índice.
  indice <- .tablero_paquete_leer(file.path(destino, "indice.json"))
  hombres <- list(list(variable = "E2_sex", codigo = "1"))
  estado <- Find(function(e) identical(e$corte, hombres), indice$resumen$casos_por_estado)
  archivos <- lapply(list.files(file.path(destino, "datos", "p1"), pattern = "[.]json$", full.names = TRUE), .tablero_paquete_leer)
  filtrado <- Find(function(a) identical(a$corte, hombres), archivos)
  expect_false(is.null(estado)); expect_false(is.null(filtrado))
  cob <- Find(function(x) identical(x$bloque, "cobertura"), filtrado$resultados)$resultado
  expect_identical(cob$territorio$cuentas$casos_total, estado$casos)
  expect_lt(estado$casos, 1283L)
  ejemplos <- Sys.getenv("TABLERO_EJEMPLOS")
  if (nzchar(ejemplos)) {
    writeLines(jsonlite::toJSON(list(archivo = "datos/p1/todos.json", bloque = "cobertura", base = por$cobertura$resultado$base,
                                     territorio = list(cuentas = por$cobertura$resultado$territorio$cuentas)),
                                auto_unbox = TRUE, null = "null", na = "null", pretty = TRUE),
               file.path(ejemplos, "territorio-cuentas-en-el-paquete.json"))
  }
})
