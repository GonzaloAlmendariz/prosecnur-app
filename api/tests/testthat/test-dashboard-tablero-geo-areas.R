# Áreas del resultado de un mapa (dashboard_tablero_geo_areas.R; ADR 0151, enmienda P20).
#
# Lo que fija este archivo:
#   1. Orden de la lista (R2): primero las áreas con cifra y base suficiente, luego las de
#      base pequeña y al final las que no tienen cifra; dentro de cada grupo, de mayor a
#      menor cifra. Cada área lleva su `orden` y su `base_pequena`, con el mismo umbral de
#      los demás bloques (`minimo_casos.insuficiente`), en los dos modos y en los tres bloques.
#   2. Cuentas explícitas (R8): opciones, opciones en el mapa y fuera, áreas del territorio,
#      dibujadas, con casos y con cifra; las mismas en el mapa de cobertura, el de resultado y
#      las áreas ordenadas, con filtro y sin él. La causa de lo que queda fuera es un código.
#   3. Varias opciones en una misma área (R10): sus casos se suman en el área (numerador y
#      base, con el cálculo de siempre sobre la variable con las opciones juntas) y el área
#      dice qué opciones la componen. El mismo código dos veces sigue siendo un error.
#   4. Un área cuya opción excluye Cruces (M4): estado "excluida", sin cifra ni base, no
#      cuenta como sin casos y las cuentas del territorio siguen iguales a las de cobertura.

source("setup-load-all.R")

.tga_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

# Los seis distritos de acnur_acg (categorías en este orden: smp sjl chorrillos olivos ate sjm).
.TGA_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                     list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                     list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.tga_bloque <- function(id, tipo, consulta, fila = 0L, aspecto = NULL) {
  b <- list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L), consulta = consulta)
  if (!is.null(aspecto)) b$aspecto <- aspecto
  b
}

.tga_doc <- function(ambitos = .TGA_AMBITOS, proteccion = "aviso", mostrar_casos = FALSE, minimo = NULL) {
  doc <- list(
    proteccion = proteccion, mostrar_casos = mostrar_casos,
    cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE),
    territorio = list(variable = "M5_district", nivel = "distrito", ambitos = ambitos),
    paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
      .tga_bloque("cobertura", "mapa_cobertura", list(medida = "frecuencia", variables = list("M5_district"))),
      .tga_bloque("resultado", "mapa_resultado", list(medida = "frecuencia", variables = list("A7_trust")), 4L,
                  aspecto = list(codigo = "1")),
      .tga_bloque("lista", "areas", list(medida = "frecuencia", variables = list("A7_trust")), 8L,
                  aspecto = list(codigo = "1"))))))
  if (!is.null(minimo)) doc$minimo_casos <- minimo
  doc
}

.tga_guardar <- function(sid, doc) .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
.tga_resolver <- function(sid, corte = NULL) .tablero_resolver_documento(sid, NULL, corte)$resultados
.tga_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)
.tga_codigos <- function(areas) vapply(areas, `[[`, "", "codigo")

# --- 1. Orden y base pequeña ------------------------------------------------------------------

test_that("la lista del mapa pone las áreas de base pequeña después de las demás, cada grupo por cifra (acnur_acg)", {
  sid <- .tga_abrir()
  # Con insuficiente = 215 quedan con base pequeña ate (210), olivos (204) y sjl (207).
  .tga_guardar(sid, .tga_doc(minimo = list(suprimir = 5L, insuficiente = 215L)))
  t <- .tga_resolver(sid)$resultado$territorio
  expect_identical(t$umbral, 215L)
  por <- stats::setNames(t$areas, .tga_codigos(t$areas))
  expect_identical(vapply(por[c("ate", "olivos", "sjl")], `[[`, logical(1), "base_pequena"), c(ate = TRUE, olivos = TRUE, sjl = TRUE))
  expect_identical(vapply(por[c("chorrillos", "sjm", "smp")], `[[`, logical(1), "base_pequena"),
                   c(chorrillos = FALSE, sjm = FALSE, smp = FALSE))
  # Opción 1 (59/210 ate, 20/216 chorrillos, 18/204 olivos, 48/207 sjl, 28/224 sjm, 39/222 smp).
  expect_identical(.tga_codigos(t$areas), c("smp", "sjm", "chorrillos", "ate", "sjl", "olivos"))
  expect_identical(vapply(t$areas, `[[`, integer(1), "orden"), 1:6)
  # Cada área sigue con su cifra: la base pequeña se marca, no se oculta.
  expect_true(all(!is.na(vapply(t$areas, `[[`, numeric(1), "valor"))))
  # Las áreas ordenadas traen lo mismo que el mapa de resultado.
  expect_identical(.tga_resolver(sid)$lista$territorio$areas, t$areas)
})

test_that("en modo estricto, base pequeña en las de base insuficiente; primero las que tienen cifra, luego las suprimidas (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(proteccion = "estricta", minimo = list(suprimir = 5L, insuficiente = 215L)))
  t <- .tga_resolver(sid)$resultado$territorio
  # B6: una base publicada bajo `insuficiente` es base pequeña también en estricto (estado "base_insuficiente").
  chica <- vapply(t$areas, `[[`, logical(1), "base_pequena")
  estado <- vapply(t$areas, `[[`, "", "estado")
  base <- vapply(t$areas, function(a) as.integer(a$base %||% NA_integer_), integer(1))
  expect_identical(chica, !is.na(base) & base > 0L & base < 215L)
  expect_true(all(chica[estado == "base_insuficiente"]))
  expect_gt(sum(chica), 0L)
  expect_false(any(chica[is.na(base)]))
  expect_identical(t$cuentas$areas_base_pequena, as.integer(sum(chica)))
  expect_true(is.na(t$umbral))
  # La protección de estricto deja sin cifra a las de base insuficiente y, por la
  # complementaria, a alguna más: las que tienen cifra van primero, de mayor a menor.
  v <- vapply(t$areas, `[[`, numeric(1), "valor")
  k <- sum(!is.na(v))
  expect_gt(k, 0L)
  expect_lt(k, 6L)
  expect_true(all(!is.na(v[seq_len(k)])))
  expect_false(is.unsorted(rev(v[seq_len(k)])))
  # Las que no tienen cifra van al final, en el orden de las categorías.
  resto <- .tga_codigos(t$areas)[-seq_len(k)]
  expect_identical(resto, intersect(c("smp", "sjl", "chorrillos", "olivos", "ate", "sjm"), resto))
  expect_true(all(c("ate", "olivos", "sjl") %in% resto))
  expect_identical(vapply(t$areas, `[[`, integer(1), "orden"), 1:6)
})

# --- 2. Cuentas --------------------------------------------------------------------------------

test_that("cuentas del territorio: las mismas en los tres bloques, con filtro y sin él (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc())
  res <- .tga_resolver(sid)
  esperado <- list(opciones = 6L, opciones_en_mapa = 6L, opciones_fuera = 0L, areas_territorio = 6L,
                   areas_dibujadas = 6L, areas_con_casos = 6L, areas_con_cifra = 6L, areas_base_pequena = 0L,
                   areas_excluidas = 0L, umbral_base_pequena = 30L)
  # Los casos del territorio, que también van en las cuentas, se fijan en test-dashboard-tablero-geo-casos.R.
  for (id in c("cobertura", "resultado", "lista")) expect_identical(res[[id]]$territorio$cuentas[names(esperado)], esperado, info = id)
  # Con un filtro chico (E2_sex = 3, dos casos) cambian las áreas con casos, no las dibujadas.
  chico <- .tga_resolver(sid, list(list(variable = "E2_sex", codigo = "3")))
  for (id in c("cobertura", "resultado", "lista")) {
    cu <- chico[[id]]$territorio$cuentas
    expect_identical(cu$areas_dibujadas, 6L, info = id)
    expect_identical(cu$areas_territorio, 6L, info = id)
    expect_identical(cu$opciones_en_mapa, 6L, info = id)
    expect_lte(cu$areas_con_casos, 2L)
    expect_identical(length(chico[[id]]$territorio$areas), 6L, info = id)
  }
  cu <- chico$resultado$territorio$cuentas
  expect_identical(cu$areas_con_casos, sum(vapply(chico$resultado$territorio$areas, function(a) isTRUE(a$base > 0L), logical(1))))
  expect_identical(cu$areas_base_pequena, cu$areas_con_casos)
})

test_that("casi todas las áreas con base pequeña: las cuentas dicen cuántas, de cuántas y con qué umbral (acnur_acg, N2)", {
  sid <- .tga_abrir()
  # Con insuficiente = 223 solo sjm (224) tiene base suficiente: 5 de 6 áreas con base pequeña.
  .tga_guardar(sid, .tga_doc(minimo = list(suprimir = 5L, insuficiente = 223L)))
  res <- .tga_resolver(sid)
  for (id in c("resultado", "lista")) {
    t <- res[[id]]$territorio
    cu <- t$cuentas
    expect_identical(cu$umbral_base_pequena, 223L, info = id)
    expect_identical(cu$areas_con_casos, 6L, info = id)
    expect_identical(cu$areas_con_cifra, 6L, info = id)
    expect_identical(cu$areas_base_pequena, 5L, info = id)
    expect_identical(cu$areas_base_pequena, as.integer(sum(vapply(t$areas, `[[`, logical(1), "base_pequena"))), info = id)
    # La de base suficiente va primero; las cinco de base pequeña siguen con su cifra.
    expect_identical(t$areas[[1]]$codigo, "sjm", info = id)
    expect_false(t$areas[[1]]$base_pequena)
    expect_true(all(!is.na(vapply(t$areas, `[[`, numeric(1), "valor"))), info = id)
  }
  # En estricto, `territorio.umbral` es nulo y el de las cuentas sigue siendo el que marcó las áreas.
  .tga_guardar(sid, .tga_doc(proteccion = "estricta", minimo = list(suprimir = 5L, insuficiente = 223L)))
  t <- .tga_resolver(sid)$resultado$territorio
  expect_true(is.na(t$umbral))
  expect_identical(t$cuentas$umbral_base_pequena, 223L)
  expect_identical(t$cuentas$areas_base_pequena, as.integer(sum(vapply(t$areas, `[[`, logical(1), "base_pequena"))))
  expect_true("umbral_base_pequena" %in% TABLERO_PAQUETE_CLAVES)
})

test_that("una opción sin ubigeo y un ubigeo sin contorno quedan fuera del mapa con su causa como código (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(ambitos = .TGA_AMBITOS[1:5]))
  t <- .tga_resolver(sid)$resultado$territorio
  expect_identical(t$cuentas[c("opciones", "opciones_en_mapa", "opciones_fuera", "areas_territorio", "areas_dibujadas")],
                   list(opciones = 6L, opciones_en_mapa = 5L, opciones_fuera = 1L, areas_territorio = 5L, areas_dibujadas = 5L))
  expect_identical(vapply(t$sin_area, `[[`, "", "motivo"), "sin_ubigeo")
  # Ahuayro (Chincheros, Apurímac): del INEI, sin contorno en el repositorio.
  amb <- .TGA_AMBITOS; amb[[6]]$ubigeo <- "030612"
  .tga_guardar(sid, .tga_doc(ambitos = amb))
  t <- .tga_resolver(sid)$cobertura$territorio
  expect_identical(t$cuentas[c("opciones_fuera", "areas_territorio", "areas_dibujadas")],
                   list(opciones_fuera = 1L, areas_territorio = 6L, areas_dibujadas = 5L))
  expect_identical(vapply(t$sin_area, `[[`, "", "motivo"), "sin_poligono")
})

# --- 3. Varias opciones en una misma área -----------------------------------------------------

.TGA_COMPARTIDA <- c(list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150103")),
                     .TGA_AMBITOS[3:6])

test_that("dos opciones con el mismo ubigeo se suman en su área y el área dice qué opciones la componen (acnur_acg)", {
  sid <- .tga_abrir()
  doc <- .tga_guardar(sid, .tga_doc(ambitos = .TGA_COMPARTIDA, mostrar_casos = TRUE))
  plano <- .tablero_documento_para_fuente(.tablero_fuente(sid), doc)
  expect_identical(vapply(plano$territorio$ambitos, `[[`, "", "ubigeo")[1:2], c("150103", "150103"))
  res <- .tga_resolver(sid)
  d <- .tablero_fuente(sid)$data
  junto <- as.character(d$M5_district) %in% c("ate", "chorrillos") & .peso_vec(d) > 0
  # Resultado: numerador y base de las dos opciones.
  t <- res$resultado$territorio
  expect_length(t$areas, 5L)
  a <- Filter(function(x) identical(x$ubigeo, "150103"), t$areas)
  expect_length(a, 1L); a <- a[[1]]
  expect_setequal(vapply(a$opciones, `[[`, "", "codigo"), c("ate", "chorrillos"))
  base <- sum(junto & !is.na(d$A7_trust) & nzchar(as.character(d$A7_trust)))
  expect_identical(a$base, as.integer(base))
  expect_identical(a$n, as.integer(sum(junto & as.character(d$A7_trust) == "1", na.rm = TRUE)))
  expect_equal(a$valor, a$n / a$base)
  # Cobertura: los casos de las dos opciones sobre la base de la tabla.
  cob <- Filter(function(x) identical(x$ubigeo, "150103"), res$cobertura$territorio$areas)[[1]]
  expect_identical(cob$n, as.integer(sum(junto)))
  expect_equal(cob$valor, sum(junto) / res$cobertura$territorio$areas[[1]]$base)
  # Ninguna opción queda fuera y las cuentas lo dicen.
  expect_length(t$sin_area, 0L)
  expect_identical(t$cuentas[c("opciones", "opciones_en_mapa", "opciones_fuera", "areas_territorio", "areas_dibujadas")],
                   list(opciones = 6L, opciones_en_mapa = 6L, opciones_fuera = 0L, areas_territorio = 5L, areas_dibujadas = 5L))
  # Un área con una sola opción la nombra igual.
  otra <- Filter(function(x) identical(x$ubigeo, "150135"), t$areas)[[1]]
  expect_identical(vapply(otra$opciones, `[[`, "", "codigo"), "smp")
  # El cruce de siempre, sin juntar, no cambia: ate y chorrillos siguen siendo dos columnas.
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  cruce <- .tablero_resolver_consulta(f, list(medida = "cruce", variables = list("A7_trust"), cruce = "M5_district"),
                                      filtros = doc$cortes)
  expect_true(all(c("ate", "chorrillos") %in% vapply(cruce$celdas, `[[`, "", "segmento_codigo")))
})

test_that("con peso, la cobertura de un área compartida es la suma ponderada de sus opciones (acnur_acg)", {
  sid <- .tga_abrir()
  doc <- .tga_guardar(sid, .tga_doc(ambitos = .TGA_COMPARTIDA))
  f <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  f$data$peso <- ifelse(as.character(f$data$M5_district) == "ate", 2, 1)
  f$ponderado <- TRUE; f$peso <- "peso"
  b <- doc$paginas[[1]]$bloques[[1]]
  r <- .tablero_geo_resolver_bloque(f, b, NULL, doc$minimo_casos, .tablero_documento_para_fuente(f, doc))
  frec <- .tablero_resolver_consulta(f, list(medida = "frecuencia", variables = list("M5_district")), filtros = doc$cortes)
  pv <- stats::setNames(vapply(frec$celdas, `[[`, numeric(1), "valor"), vapply(frec$celdas, `[[`, "", "codigo"))
  a <- Filter(function(x) identical(x$ubigeo, "150103"), r$territorio$areas)[[1]]
  expect_equal(a$valor, unname(pv[["ate"]] + pv[["chorrillos"]]))
  # La suma ponderada no es la sin ponderar.
  expect_false(isTRUE(all.equal(a$valor, (210 + 216) / 1283)))
})

test_that("el geo del paquete dice qué opciones van a cada área; el mismo código dos veces sigue fallando (acnur_acg)", {
  sid <- .tga_abrir()
  doc <- .tga_guardar(sid, .tga_doc(ambitos = .TGA_COMPARTIDA))
  f <- .tablero_fuente(sid)
  g <- .tablero_geo_mapa(f, .tablero_documento_para_fuente(f, doc)$territorio)
  a <- Filter(function(x) identical(x$ubigeo, "150103"), g$areas)[[1]]
  expect_true(a$estudio)
  expect_setequal(unlist(a$codigos), c("ate", "chorrillos"))
  expect_identical(a$codigo, unlist(a$codigos)[[1]])
  # El mismo código dos veces es un error del territorio.
  e <- .tga_error(.tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito", ambitos = list(
    list(codigo = "ate", ubigeo = "150103"), list(codigo = "ate", ubigeo = "150108")))))
  expect_identical(e$code, "E_TABLERO_ID_DUPLICADO")
  expect_identical(unlist(e$details$ids), "ate")
})

test_that("el paquete con un área compartida pasa la lista cerrada y trae las claves nuevas (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(ambitos = .TGA_COMPARTIDA))
  destino <- file.path(withr::local_tempdir(), "paquete")
  .tablero_paquete_armar(sid, destino)
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  por <- stats::setNames(todos$resultados, vapply(todos$resultados, `[[`, "", "bloque"))
  t <- por$resultado$resultado$territorio
  expect_identical(t$cuentas$areas_dibujadas, 5L)
  expect_identical(vapply(t$areas, function(a) as.integer(a$orden), integer(1)), 1:5)
  expect_true(all(vapply(t$areas, function(a) length(a$opciones) >= 1L, logical(1))))
})

# --- 4. Base pequeña en cada modo y en cada bloque (B6) -----------------------------------------

test_that("base pequeña por área en modo aviso: resultado, áreas ordenadas, cobertura y promedio (acnur_acg)", {
  sid <- .tga_abrir()
  doc <- .tga_doc(minimo = list(suprimir = 5L, insuficiente = 215L))
  doc$escalas <- list(confirmadas = list("likert"), descartadas = list())
  doc$paginas[[1]]$bloques[[4]] <- .tga_bloque("promedio", "mapa_resultado",
    list(medida = "promedio", variables = list("A7_trust")), 12L)
  .tga_guardar(sid, doc)
  res <- .tga_resolver(sid)
  for (id in c("resultado", "lista", "promedio")) {
    a <- res[[id]]$territorio$areas
    base <- vapply(a, function(x) as.integer(x$base %||% NA_integer_), integer(1))
    expect_identical(vapply(a, `[[`, logical(1), "base_pequena"), base > 0L & base < 215L, info = id)
    expect_gt(sum(base < 215L), 0L)
  }
  # Cobertura: la base del área es la de la tabla; con el filtro de dos casos, todas son de base pequeña.
  chico <- .tga_resolver(sid, list(list(variable = "E2_sex", codigo = "3")))$cobertura$territorio$areas
  b <- vapply(chico, function(x) as.integer(x$base %||% NA_integer_), integer(1))
  expect_true(all(b == 2L))
  expect_true(all(vapply(chico, `[[`, logical(1), "base_pequena")))
  expect_false(any(vapply(res$cobertura$territorio$areas, `[[`, logical(1), "base_pequena")))
})

test_that("base pequeña por área en modo estricto: cobertura con base publicada bajo el umbral (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(proteccion = "estricta", minimo = list(suprimir = 5L, insuficiente = 1300L)))
  a <- .tga_resolver(sid)$cobertura$territorio$areas
  base <- vapply(a, function(x) as.integer(x$base %||% NA_integer_), integer(1))
  expect_true(all(base == 1283L))
  expect_true(all(vapply(a, `[[`, logical(1), "base_pequena")))
})

# --- 5. Área excluida en Cruces (M4) ------------------------------------------------------------

test_that("un área cuya opción excluye Cruces va como excluida, no sin casos, y las cuentas siguen iguales (acnur_acg)", {
  sid <- .tga_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "M5_district", excluidas = list("sjm")), list(name = "E2_sex"))
  .analitica_config_set(sid, cfg)
  .tga_guardar(sid, .tga_doc(mostrar_casos = TRUE))
  res <- .tga_resolver(sid)
  t <- res$resultado$territorio
  sjm <- Find(function(a) identical(a$codigo, "sjm"), t$areas)
  expect_identical(sjm$estado, "excluida")
  expect_true(is.na(sjm$base))
  expect_true(is.na(sjm$valor))
  expect_true(is.na(sjm$n))
  expect_false(sjm$base_pequena)
  # Las cuentas del territorio son las de cobertura (sjm tiene 224 casos en la base analítica).
  cob <- res$cobertura$territorio
  expect_identical(Find(function(a) identical(a$codigo, "sjm"), cob$areas)$n, 224L)
  claves <- c("opciones", "opciones_en_mapa", "opciones_fuera", "areas_territorio", "areas_dibujadas", "areas_con_casos")
  expect_identical(t$cuentas[claves], cob$cuentas[claves])
  expect_identical(res$lista$territorio$cuentas, t$cuentas)
  expect_identical(t$cuentas$areas_con_casos, 6L)
  expect_identical(t$cuentas$areas_excluidas, 1L)
  expect_identical(cob$cuentas$areas_excluidas, 0L)
  expect_identical(t$cuentas$areas_con_cifra, 5L)
  # Ninguna área de la lista dice "sin_casos", y el aviso de la columna excluida sigue.
  expect_false(any(vapply(t$areas, function(a) identical(a$estado, "sin_casos"), logical(1))))
  expect_true(any(vapply(res$resultado$avisos, function(a) identical(a$codigo, "columnas_excluidas"), logical(1))))
  # La excluida va al final de la lista.
  expect_identical(t$areas[[length(t$areas)]]$codigo, "sjm")
})

test_that("un área compartida con una opción excluida en Cruces va entera como excluida (acnur_acg)", {
  sid <- .tga_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "M5_district", excluidas = list("chorrillos")), list(name = "E2_sex"))
  .analitica_config_set(sid, cfg)
  .tga_guardar(sid, .tga_doc(ambitos = .TGA_COMPARTIDA))
  res <- .tga_resolver(sid)
  a <- Find(function(x) identical(x$ubigeo, "150103"), res$resultado$territorio$areas)
  expect_identical(a$estado, "excluida")
  expect_identical(res$resultado$territorio$cuentas$areas_con_casos, res$cobertura$territorio$cuentas$areas_con_casos)
})
