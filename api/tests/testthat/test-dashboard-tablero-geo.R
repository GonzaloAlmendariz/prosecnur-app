# Territorio del tablero (plan del Dashboard, etapa E6; dashboard_tablero_geo.R).
#
# Lo que fija este archivo:
#   1. La cartografía del repositorio por nivel: 25 departamentos, 196 provincias con el
#      ubigeo del INEI y los 1,873 distritos del país (IMP en Lima y el Callao, IGN en los demás).
#   2. Cada categoría se empareja con su área por el ubigeo declarado para su CÓDIGO:
#      cambiar los rótulos no cambia nada. Lo que no empareja se lista con su motivo;
#      un código o un ubigeo que no existen fallan.
#   3. `GET /geo` da las áreas del nivel pedido, simplificadas, con su procedencia.
#   4. Un bloque de mapa trae por área la cifra del resolver, su base y su estado, en
#      modo aviso y en estricto, y responde a un solo filtro.
#   5. El paquete lleva `recursos/geo.json`.

source("setup-load-all.R")

.tgeo_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# Los seis distritos de acnur_acg con su ubigeo del INEI (los del fixture del documento).
.TGEO_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                      list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                      list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.tgeo_territorio <- function(ambitos = .TGEO_AMBITOS, nivel = "distrito") {
  .tablero_norm_territorio(list(variable = "M5_district", nivel = nivel, ambitos = ambitos))
}

.tgeo_bloque <- function(id, tipo, consulta, fila = 0L, aspecto = NULL) {
  b <- list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L), consulta = consulta)
  if (!is.null(aspecto)) b$aspecto <- aspecto
  b
}

.tgeo_doc <- function(proteccion = "aviso", mostrar_casos = FALSE, territorio = TRUE) {
  doc <- list(
    proteccion = proteccion, mostrar_casos = mostrar_casos,
    cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = FALSE),
    paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
      .tgeo_bloque("cobertura", "mapa_cobertura", list(medida = "frecuencia", variables = list("M5_district"))),
      .tgeo_bloque("resultado", "mapa_resultado", list(medida = "frecuencia", variables = list("A7_trust")), 4L,
                   aspecto = list(codigo = "1")),
      .tgeo_bloque("sin_cifra", "mapa_resultado", list(medida = "frecuencia", variables = list("A7_trust")), 8L)))))
  if (territorio) doc$territorio <- list(variable = "M5_district", nivel = "distrito", ambitos = .TGEO_AMBITOS)
  doc
}

.tgeo_resolver <- function(sid, corte = NULL) .tablero_resolver_documento(sid, NULL, corte)$resultados

.tgeo_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tgeo_avisos <- function(r) vapply(r$avisos, `[[`, "", "codigo")

test_that("la cartografía por nivel: 25 departamentos, 196 provincias del INEI y 1,873 distritos", {
  dep <- .tablero_geo_catalogo("departamento")
  expect_length(dep, 25L)
  expect_true(all(grepl("^[0-9]{2}$", names(dep))))
  prov <- .tablero_geo_catalogo("provincia")
  expect_length(prov, 196L)
  expect_setequal(names(prov), .tablero_geo_ubigeos_inei("provincia"))
  dis <- .tablero_geo_catalogo("distrito")
  expect_length(dis, 1873L)
  expect_true(all(grepl("^[0-9]{6}$", names(dis))))
  # Un solo polígono del IGN no es un distrito del INEI: Mazamari - Pangoa, el área en litigio entre los dos
  # distritos de Satipo. Se dibuja como contexto y ningún territorio la puede declarar.
  expect_identical(setdiff(names(dis), .tablero_geo_ubigeos_inei("distrito")), "120699")
  # Cada área tiene anillos y un centro dentro de su caja.
  for (a in c(dep, prov[1:20], dis)) {
    expect_gt(length(a$anillos), 0L)
    expect_true(a$centro[1] >= a$caja[1] - 1e-6 && a$centro[1] <= a$caja[3] + 1e-6, info = a$ubigeo)
  }
  expect_true(all(vapply(dis, `[[`, "", "contorno") %in% c("limite", "huella_urbana")))
  expect_identical(dis[["150103"]]$contorno, "limite")
})

test_that("cada categoría se empareja por el ubigeo de su código; los rótulos no cuentan (acnur_acg)", {
  sid <- .tgeo_abrir()
  fuente <- .tablero_fuente(sid)
  emp <- .tablero_geo_emparejar(fuente, .tgeo_territorio())
  # Cada código con el ubigeo que se declaró para él, en el orden de las categorías.
  par <- stats::setNames(vapply(emp$emparejadas, `[[`, "", "ubigeo"), vapply(emp$emparejadas, `[[`, "", "codigo"))
  declarado <- stats::setNames(vapply(.TGEO_AMBITOS, `[[`, "", "ubigeo"), vapply(.TGEO_AMBITOS, `[[`, "", "codigo"))
  expect_identical(par[names(declarado)], declarado)
  expect_identical(names(par), intersect(.tablero_ee_categorias(fuente, "M5_district"), names(declarado)))
  # Con otros rótulos el emparejamiento es el mismo.
  sin <- fuente
  sin$orders_list <- lapply(sin$orders_list, function(e) { e$labels <- rep("x", length(e$labels)); e })
  emp2 <- .tablero_geo_emparejar(sin, .tgeo_territorio())
  expect_identical(vapply(emp2$emparejadas, `[[`, "", "ubigeo"), vapply(emp$emparejadas, `[[`, "", "ubigeo"))
  # Toda categoría de la variable está en emparejadas o en sin_area: ninguna se pierde.
  todas <- .tablero_ee_categorias(fuente, "M5_district")
  expect_setequal(c(vapply(emp$emparejadas, `[[`, "", "codigo"), vapply(emp$sin_area, `[[`, "", "codigo")), todas)
})

test_that("una categoría sin ubigeo y un ubigeo sin contorno se listan con su motivo; no se descartan (acnur_acg)", {
  sid <- .tgeo_abrir()
  fuente <- .tablero_fuente(sid)
  # Sin declarar 'smp': queda fuera del mapa y se dice.
  emp <- .tablero_geo_emparejar(fuente, .tgeo_territorio(.TGEO_AMBITOS[1:5]))
  sa <- Filter(function(x) identical(x$codigo, "smp"), emp$sin_area)
  expect_length(sa, 1L)
  expect_identical(sa[[1]]$motivo, "sin_ubigeo")
  av <- Filter(function(a) identical(a$codigo, "categorias_sin_area"), emp$avisos)
  expect_length(av, 1L)
  expect_true("smp" %in% unlist(av[[1]]$codigos))
  # Un ubigeo real del INEI sin contorno en el repositorio (Ahuayro, Chincheros, Apurímac: distrito creado
  # después de la cartografía del IGN).
  amb <- .TGEO_AMBITOS; amb[[6]]$ubigeo <- "030612"
  emp2 <- .tablero_geo_emparejar(fuente, .tgeo_territorio(amb))
  sp <- Filter(function(x) identical(x$motivo, "sin_poligono"), emp2$sin_area)
  expect_identical(vapply(sp, `[[`, "", "codigo"), "smp")
  expect_true("areas_sin_poligono" %in% vapply(emp2$avisos, `[[`, "", "codigo"))
})

test_that("un código, un ubigeo o una cartografía que no existen fallan con E_TABLERO_TERRITORIO y su causa (acnur_acg)", {
  sid <- .tgeo_abrir()
  fuente <- .tablero_fuente(sid)
  amb <- .TGEO_AMBITOS; amb[[1]]$codigo <- "no_existe"
  e <- .tgeo_error(.tablero_geo_emparejar(fuente, .tgeo_territorio(amb)))
  expect_identical(e$code, "E_TABLERO_TERRITORIO"); expect_identical(e$status, 400)
  expect_identical(e$details$motivo, "codigo"); expect_identical(unlist(e$details$codigos), "no_existe")
  amb <- .TGEO_AMBITOS; amb[[1]]$ubigeo <- "159999"
  e2 <- .tgeo_error(.tablero_geo_emparejar(fuente, .tgeo_territorio(amb)))
  expect_identical(e2$details$motivo, "ubigeo"); expect_identical(unlist(e2$details$ubigeos), "159999")
  # Ningún área con contorno: el mapa no se ofrece.
  # Seis distritos del INEI creados después de la cartografía del IGN.
  sin_contorno <- c("030612", "050413", "050512", "050513", "050514", "050515")
  amb <- lapply(seq_along(.TGEO_AMBITOS), function(i) list(codigo = .TGEO_AMBITOS[[i]]$codigo, ubigeo = sin_contorno[[i]]))
  e3 <- .tgeo_error(.tablero_geo_emparejar(fuente, .tgeo_territorio(amb)))
  expect_identical(e3$status, 409); expect_identical(e3$details$motivo, "sin_cartografia")
  # Sin territorio declarado.
  e4 <- .tgeo_error(.tablero_geo_emparejar(fuente, NULL))
  expect_identical(e4$code, "E_TABLERO_TERRITORIO"); expect_identical(e4$status, 409)
  expect_identical(e4$details$motivo, "sin_territorio")
})

test_that("GET /geo: áreas del estudio y de contexto, simplificadas y con su procedencia (acnur_acg)", {
  sid <- .tgeo_abrir()
  pr <- mount_dashboard_tablero(plumber::pr())
  eps <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(eps, function(e) identical(e$path, "/api/dashboard/tablero/geo") && "GET" %in% e$verbs, logical(1)))
  expect_length(hit, 1L)
  llamar <- function(nivel = NULL) {
    req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
    res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
    out <- eps[[hit]]$getFunc()(req, res, nivel = nivel)
    list(status = as.integer(res$status), json = out)
  }
  # Sin territorio declarado, dice por qué.
  sin <- llamar()
  expect_identical(sin$json$error$code, "E_TABLERO_TERRITORIO")
  .tablero_guardar(sid, .tgeo_doc(), 0L)
  r <- llamar()$json
  expect_true(r$ok)
  expect_identical(r$nivel, "distrito")
  # Los seis distritos son del IMP; la vista alcanza tres de Cañete y Huarochirí (Chilca, Antioquía, San Antonio), del IGN.
  expect_identical(r$procedencia$licencia, "IMP: Sin licencia anotada; IGN: CC BY 3.0 IGO")
  est <- Filter(function(a) isTRUE(a$estudio), r$areas)
  expect_identical(vapply(est, `[[`, "", "ubigeo"), sort(vapply(.TGEO_AMBITOS, `[[`, "", "ubigeo")))
  expect_true(all(!is.na(vapply(est, `[[`, "", "codigo"))))
  ctx <- Filter(function(a) !isTRUE(a$estudio), r$areas)
  expect_gt(length(ctx), 0L)
  expect_true(all(is.na(vapply(ctx, `[[`, "", "codigo"))))
  for (a in r$areas) {
    for (an in a$anillos) expect_identical(length(an) %% 2L, 0L)
    expect_length(a$centro, 2L)
  }
  # La vista contiene el centro de cada área del estudio.
  for (a in est) expect_true(a$centro[1] > r$vista[1] && a$centro[1] < r$vista[3] && a$centro[2] > r$vista[2] && a$centro[2] < r$vista[4])
  # Simplificada: menos puntos que la fuente.
  fuente_pts <- sum(vapply(.tablero_geo_catalogo("distrito")[vapply(est, `[[`, "", "ubigeo")], function(a) sum(vapply(a$anillos, nrow, integer(1))), integer(1)))
  pts <- sum(vapply(est, function(a) sum(lengths(a$anillos)) / 2, numeric(1)))
  expect_lt(pts, fuente_pts)
  expect_identical(r$territorio$variable, "M5_district")
  # Un nivel más grueso: Lima, del estudio; uno más fino que el declarado falla.
  d <- llamar("departamento")$json
  expect_identical(vapply(Filter(function(a) isTRUE(a$estudio), d$areas), `[[`, "", "ubigeo"), "15")
  expect_identical(d$procedencia$licencia, "Dominio público")
  .tablero_guardar(sid, c(.tgeo_doc()[setdiff(names(.tgeo_doc()), "territorio")],
                          list(territorio = list(variable = "M5_district", nivel = "departamento",
                                                 ambitos = list(list(codigo = "ate", ubigeo = "15"))))),
                   .tablero_leer(session_get(sid))$revision)
  e <- llamar("distrito")$json
  expect_identical(e$error$code, "E_TABLERO_TERRITORIO")
})

test_that("mapa de cobertura y de resultado en modo aviso: la cifra del resolver en cada área, con su base (acnur_acg)", {
  sid <- .tgeo_abrir()
  doc <- .tablero_guardar(sid, .tgeo_doc(), 0L)
  res <- .tgeo_resolver(sid)
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), doc)
  # Cobertura: la frecuencia de la variable territorial.
  cob <- res$cobertura$territorio
  frec <- .tablero_resolver_consulta(fuente, list(medida = "frecuencia", variables = list("M5_district")),
                                     filtros = doc$cortes)
  for (a in cob$areas) {
    c0 <- Filter(function(c) identical(c$codigo, a$codigo), frec$celdas)[[1]]
    expect_equal(a$valor, c0$valor, info = a$codigo)
    expect_identical(a$base, frec$base)
    expect_identical(a$estado, "publicable")
    expect_true(is.na(a$n))
    expect_length(a$centro, 2L)
  }
  expect_identical(cob$cifra$tipo, "cobertura")
  # Resultado: el cruce de A7_trust por distrito, opción 1, sobre la base de cada columna.
  rr <- res$resultado$territorio
  expect_identical(rr$cifra, list(tipo = "codigo", codigo = "1"))
  con_casos <- fuente; con_casos$mostrar_casos <- TRUE
  cruce <- .tablero_resolver_consulta(con_casos, list(medida = "cruce", variables = list("A7_trust"), cruce = "M5_district"),
                                      filtros = doc$cortes)
  d <- fuente$data
  for (a in rr$areas) {
    c0 <- Filter(function(c) identical(c$codigo, "1") && identical(c$segmento_codigo, a$codigo), cruce$celdas)[[1]]
    expect_equal(a$valor, c0$valor, info = a$codigo)
    expect_identical(a$base, c0$denominador, info = a$codigo)
    # La base de la columna, contada por otro camino: casos del distrito con peso y respuesta.
    directo <- sum(.peso_vec(d) > 0 & as.character(d$M5_district) == a$codigo & !is.na(d$A7_trust) & nzchar(as.character(d$A7_trust)))
    expect_identical(a$base, as.integer(directo), info = a$codigo)
    expect_false(a$base_pequena)
  }
  # Las celdas del resultado no traen los casos sin mostrar_casos.
  expect_true(all(vapply(res$resultado$celdas, function(c) is.na(c$n), logical(1))))
  # Sin cifra elegida: el mapa lo dice.
  expect_true("mapa_sin_cifra" %in% .tgeo_avisos(res$sin_cifra))
  expect_true(all(is.na(vapply(res$sin_cifra$territorio$areas, `[[`, "", "estado"))))
})

test_that("un filtro chico: en modo aviso se muestra con base pequeña; en estricto el área va sin dato (acnur_acg)", {
  sid <- .tgeo_abrir()
  .tablero_guardar(sid, .tgeo_doc(), 0L)
  corte <- list(list(variable = "E2_sex", codigo = "3"))
  a <- .tgeo_resolver(sid, corte)$resultado$territorio$areas
  con_base <- Filter(function(x) isTRUE(x$base > 0L), a)
  expect_gt(length(con_base), 0L)
  for (x in con_base) {
    expect_identical(x$estado, "publicable")
    expect_true(x$base_pequena)
    expect_false(is.na(x$valor))
  }
  for (x in Filter(function(x) identical(x$base, 0L), a)) expect_identical(x$estado, "sin_casos")
  .tablero_guardar(sid, .tgeo_doc(proteccion = "estricta"), .tablero_leer(session_get(sid))$revision)
  e <- .tgeo_resolver(sid, corte)$resultado$territorio$areas
  for (x in e) {
    expect_true(x$estado %in% c("suprimida", "sin_casos"), info = x$codigo)
    expect_true(is.na(x$valor))
    expect_false(x$base_pequena)
  }
})

test_that("el mapa responde a un filtro: el territorial se marca y de dos se aplica el primero (acnur_acg)", {
  sid <- .tgeo_abrir()
  doc <- .tgeo_doc()
  doc$cortes$cruzar_dos <- TRUE
  .tablero_guardar(sid, doc, 0L)
  propio <- .tgeo_resolver(sid, list(list(variable = "M5_district", codigo = "ate")))$resultado
  expect_identical(propio$corte, list())
  expect_true("filtro_territorial_marcado" %in% .tgeo_avisos(propio))
  expect_length(propio$territorio$areas, length(.TGEO_AMBITOS))
  dos <- .tgeo_resolver(sid, list(list(variable = "E2_sex", codigo = "1"), list(variable = "M3_edu", codigo = "1")))
  r <- dos$resultado
  expect_identical(r$corte, list(list(variable = "E2_sex", codigo = "1")))
  av <- Filter(function(x) identical(x$codigo, "mapa_un_filtro"), r$avisos)
  expect_length(av, 1L)
  expect_identical(unlist(av[[1]]$variables), "M3_edu")
})

test_that("con mostrar_casos cada área trae sus casos; sin territorio un mapa falla con su causa (acnur_acg)", {
  sid <- .tgeo_abrir()
  .tablero_guardar(sid, .tgeo_doc(mostrar_casos = TRUE), 0L)
  cob <- .tgeo_resolver(sid)$cobertura$territorio$areas
  d <- .tablero_fuente(sid)$data
  for (a in cob) expect_identical(a$n, as.integer(sum(.peso_vec(d) > 0 & as.character(d$M5_district) == a$codigo)), info = a$codigo)
  .tablero_guardar(sid, .tgeo_doc(territorio = FALSE), .tablero_leer(session_get(sid))$revision)
  e <- .tgeo_error(.tgeo_resolver(sid))
  expect_identical(e$code, "E_TABLERO_TERRITORIO")
  expect_identical(e$details$motivo, "sin_territorio")
})

test_that("el paquete lleva recursos/geo.json con las áreas y pasa la lista cerrada (acnur_acg)", {
  sid <- .tgeo_abrir()
  doc <- .tgeo_doc()
  doc$cortes <- list(variables = list("E2_sex"), cruzar_dos = FALSE)
  .tablero_guardar(sid, doc, 0L)
  destino <- file.path(withr::local_tempdir(), "paquete")
  indice <- .tablero_paquete_armar(sid, destino)
  geo <- Filter(function(r) identical(r$id, "geo"), indice$recursos)
  expect_length(geo, 1L)
  ruta <- file.path(destino, geo[[1]]$archivo)
  expect_true(file.exists(ruta))
  g <- .tablero_paquete_leer(ruta)
  expect_identical(sum(vapply(g$areas, function(a) isTRUE(a$estudio), logical(1))), length(.TGEO_AMBITOS))
  expect_lt(file.size(ruta), 200000)
  todos <- .tablero_paquete_leer(file.path(destino, "datos", "p1", "todos.json"))
  por <- stats::setNames(todos$resultados, vapply(todos$resultados, `[[`, "", "bloque"))
  expect_length(por$cobertura$resultado$territorio$areas, length(.TGEO_AMBITOS))
})

test_that("áreas ordenadas: de resultado traen la forma del mapa de resultado y de cobertura la del de cobertura (acnur_acg)", {
  sid <- .tgeo_abrir()
  doc <- .tgeo_doc(mostrar_casos = TRUE)
  doc$paginas[[1]]$bloques <- c(doc$paginas[[1]]$bloques, list(
    .tgeo_bloque("areas_res", "areas", list(medida = "frecuencia", variables = list("A7_trust")), 12L,
                 aspecto = list(codigo = "1")),
    .tgeo_bloque("areas_cob", "areas", list(medida = "frecuencia", variables = list("M5_district")), 16L)))
  .tablero_guardar(sid, doc, 0L)
  res <- .tgeo_resolver(sid)
  # Mismas áreas, cifras, bases y casos que el mapa equivalente.
  expect_false(is.null(res$areas_res$territorio))
  expect_identical(res$areas_res$territorio, res$resultado$territorio)
  expect_identical(res$areas_cob$territorio, res$cobertura$territorio)
  expect_identical(res$areas_res$territorio$cifra, list(tipo = "codigo", codigo = "1"))
  expect_true(all(vapply(res$areas_res$territorio$areas, function(a) !is.na(a$n), logical(1))))
  # Sin mostrar_casos no viaja el n por área.
  rev <- .tablero_leer(session_get(sid))$revision
  doc$mostrar_casos <- FALSE
  .tablero_guardar(sid, doc, rev)
  res <- .tgeo_resolver(sid)
  expect_true(all(vapply(res$areas_res$territorio$areas, function(a) is.na(a$n), logical(1))))
  expect_identical(res$areas_res$territorio$areas[[1]]$estado, "publicable")
})
