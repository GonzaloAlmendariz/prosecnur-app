# Áreas del resultado de un mapa (dashboard_tablero_geo_areas.R; ADR 0151, enmienda P20).
#
# Lo que fija este archivo:
#   1. Orden de la lista (R2): primero las áreas con cifra y base suficiente, luego las de
#      base pequeña y al final las que no tienen cifra; dentro de cada grupo, de mayor a
#      menor cifra. Cada área lleva su `orden` y su `base_pequena`, con el mismo umbral de
#      los demás bloques (`minimo_casos.insuficiente`). En estricto no hay base pequeña.
#   2. Cuentas explícitas (R8): opciones, opciones en el mapa y fuera, áreas del territorio,
#      dibujadas, con casos y con cifra; las mismas en el mapa de cobertura, el de resultado y
#      las áreas ordenadas, con filtro y sin él. La causa de lo que queda fuera es un código.
#   3. Varias opciones en una misma área (R10): sus casos se suman en el área (numerador y
#      base, con el cálculo de siempre sobre la variable con las opciones juntas) y el área
#      dice qué opciones la componen. El mismo código dos veces sigue siendo un error.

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

test_that("en modo estricto no hay base pequeña: primero las que tienen cifra, luego las suprimidas (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(proteccion = "estricta", minimo = list(suprimir = 5L, insuficiente = 215L)))
  t <- .tga_resolver(sid)$resultado$territorio
  expect_false(any(vapply(t$areas, `[[`, logical(1), "base_pequena")))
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
                   areas_dibujadas = 6L, areas_con_casos = 6L, areas_con_cifra = 6L, areas_base_pequena = 0L)
  for (id in c("cobertura", "resultado", "lista")) expect_identical(res[[id]]$territorio$cuentas, esperado, info = id)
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

test_that("una opción sin ubigeo y un ubigeo sin contorno quedan fuera del mapa con su causa como código (acnur_acg)", {
  sid <- .tga_abrir()
  .tga_guardar(sid, .tga_doc(ambitos = .TGA_AMBITOS[1:5]))
  t <- .tga_resolver(sid)$resultado$territorio
  expect_identical(t$cuentas[c("opciones", "opciones_en_mapa", "opciones_fuera", "areas_territorio", "areas_dibujadas")],
                   list(opciones = 6L, opciones_en_mapa = 5L, opciones_fuera = 1L, areas_territorio = 5L, areas_dibujadas = 5L))
  expect_identical(vapply(t$sin_area, `[[`, "", "motivo"), "sin_ubigeo")
  # Chachapoyas (Amazonas): del INEI, sin contorno en el repositorio.
  amb <- .TGA_AMBITOS; amb[[6]]$ubigeo <- "010101"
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
