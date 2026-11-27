# Zonas del territorio (dashboard_tablero_zonas.R; ADR 0151).
#
# Lo que fija este archivo:
#   1. La declaración (`territorio.zonas`) se valida: un área en dos zonas, dos zonas con el
#      mismo identificador o un ubigeo con otros dígitos fallan; sin zonas, el territorio
#      queda igual que antes.
#   2. Cada caso va a la zona del área que respondió, por el ubigeo declarado para el CÓDIGO
#      de su opción. Con varias preguntas se lee la primera que el caso respondió.
#   3. Un caso cuya área no está en ninguna zona no se descarta: sigue en la base, va a
#      `sin_zona` y se avisa. Sin casos fuera no hay aviso ni `sin_zona`.
#   4. La cifra de cada zona es la suma de los casos de sus áreas, con las reglas del resolver.
#   5. `GET /geo` lleva los contornos de las zonas con la zona de cada área.

source("setup-load-all.R")

.tzon_abrir <- function(envir = parent.frame()) {
  slug <- "acnur_acg"
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

# Los seis distritos de acnur_acg con su ubigeo del INEI.
.TZON_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                      list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                      list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.tzon_grupos <- function(completo = TRUE) {
  c(list(list(id = "este", etiqueta = "Lima Este", areas = list("150103", "150132")),
         list(id = "sur", etiqueta = "Lima Sur", areas = list("150108", "150133"))),
    if (completo) list(list(id = "norte", etiqueta = "Lima Norte", areas = list("150117", "150135"))))
}

.tzon_territorio <- function(grupos = .tzon_grupos(), ambitos = .TZON_AMBITOS) {
  list(variable = "M5_district", nivel = "distrito", ambitos = .TZON_AMBITOS,
       zonas = list(nivel = "distrito", preguntas = list(list(variable = "M5_district", ambitos = ambitos)),
                    grupos = grupos))
}

.tzon_doc <- function(territorio, mostrar_casos = TRUE, proteccion = "aviso") {
  list(proteccion = proteccion, mostrar_casos = mostrar_casos,
       cortes = list(variables = list("E2_sex"), cruzar_dos = FALSE), territorio = territorio,
       paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
         list(id = "zonas", tipo = "mapa_cobertura", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 6L),
              consulta = list(medida = "frecuencia", variables = list("M5_district")),
              aspecto = list(modo_mapa = "zonas"))))))
}

.tzon_resolver <- function(sid, territorio, corte = NULL, ...) {
  .tablero_guardar(sid, .tzon_doc(territorio, ...), .tablero_leer(session_get(sid))$revision %||% 0L)
  .tablero_resolver_documento(sid, NULL, corte)$resultados$zonas
}

.tzon_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("la declaración de zonas se valida y un territorio sin zonas queda como estaba", {
  sin <- .tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito", ambitos = .TZON_AMBITOS))
  expect_false("zonas" %in% names(sin))
  con <- .tablero_norm_territorio(.tzon_territorio())
  expect_identical(vapply(con$zonas$grupos, `[[`, "", "id"), c("este", "sur", "norte"))
  expect_identical(unlist(con$zonas$grupos[[1]]$areas), c("150103", "150132"))
  expect_identical(con$zonas$preguntas[[1]]$variable, "M5_district")

  dos <- .tzon_grupos()
  dos[[2]]$areas <- list("150108", "150103")
  e <- .tzon_error(.tablero_norm_territorio(.tzon_territorio(dos)))
  expect_s3_class(e, "api_error")
  expect_match(e$message, "dos zonas")

  repetida <- .tzon_grupos()
  repetida[[2]]$id <- "este"
  expect_s3_class(.tzon_error(.tablero_norm_territorio(.tzon_territorio(repetida))), "api_error")

  corto <- .tzon_grupos()
  corto[[1]]$areas <- list("1501")
  expect_s3_class(.tzon_error(.tablero_norm_territorio(.tzon_territorio(corto))), "api_error")
})

test_that("cada caso va a la zona de su área por el ubigeo de su código; con dos preguntas se lee la que respondió", {
  zonas <- .tablero_norm_zonas(list(
    nivel = "distrito",
    preguntas = list(list(variable = "lima", ambitos = list(list(codigo = "1", ubigeo = "150101"), list(codigo = "2", ubigeo = "150140"),
                                                           list(codigo = "3", ubigeo = "150103"))),
                     list(variable = "callao", ambitos = list(list(codigo = "1", ubigeo = "070101")))),
    grupos = list(list(id = "centro", etiqueta = "Centro", areas = list("150101")),
                  list(id = "norte", etiqueta = "Norte y Callao", areas = list("070101", "150140")))))
  data <- data.frame(lima = c("1", "2", "3", NA, NA, "9"), callao = c(NA, NA, NA, "1", NA, NA), stringsAsFactors = FALSE)
  col <- .tablero_zonas_columna(data, zonas, orders_list = NULL)
  # El código 1 es "centro" en una pregunta y "norte" en la otra: decide la pregunta, no el código suelto.
  expect_identical(col$zona, c("centro", "norte", TABLERO_ZONA_FUERA, "norte", NA, TABLERO_ZONA_FUERA))
  # Fuera de las zonas: el área declarada sin zona y la opción sin ubigeo, cada una con su causa.
  expect_identical(vapply(col$fuera, `[[`, "", "motivo"), c("sin_zona", "sin_ubigeo"))
  expect_identical(vapply(col$fuera, `[[`, "", "codigo"), c("3", "9"))
})

test_that("un mapa con zonas suma los casos de sus áreas y coincide con la frecuencia de la pregunta (acnur_acg)", {
  sid <- .tzon_abrir()
  r <- .tzon_resolver(sid, .tzon_territorio())
  z <- r$territorio$zonas
  expect_identical(vapply(z$grupos, `[[`, "", "id"), c("este", "sur", "norte"))
  # Las áreas del mismo resultado, por ubigeo: cada zona suma las suyas.
  n_area <- stats::setNames(vapply(r$territorio$areas, function(a) as.integer(a$n), integer(1)),
                            vapply(r$territorio$areas, `[[`, "", "ubigeo"))
  esperado <- c(este = sum(n_area[c("150103", "150132")]), sur = sum(n_area[c("150108", "150133")]),
                norte = sum(n_area[c("150117", "150135")]))
  expect_identical(vapply(z$grupos, function(g) as.integer(g$n), integer(1)), unname(esperado))
  expect_identical(as.integer(z$base), as.integer(sum(esperado)))
  expect_equal(vapply(z$grupos, function(g) g$valor, numeric(1)), unname(esperado) / sum(esperado), tolerance = 1e-9)
  # Todas las áreas con casos tienen zona: no hay fila de fuera ni aviso.
  expect_null(z$sin_zona)
  expect_false("casos_sin_zona" %in% vapply(z$avisos, `[[`, "", "codigo"))
})

test_that("un área sin zona no se descarta: sus casos siguen en la base, van a sin_zona y se avisa", {
  sid <- .tzon_abrir()
  completo <- .tzon_resolver(sid, .tzon_territorio())$territorio$zonas
  r <- .tzon_resolver(sid, .tzon_territorio(.tzon_grupos(completo = FALSE)))
  z <- r$territorio$zonas
  expect_identical(vapply(z$grupos, `[[`, "", "id"), c("este", "sur"))
  # La base no baja: los casos de Lima Norte siguen contando.
  expect_identical(as.integer(z$base), as.integer(completo$base))
  expect_identical(as.integer(z$sin_zona$n), as.integer(completo$grupos[[3]]$n))
  expect_gt(z$sin_zona$n, 0L)
  aviso <- Filter(function(a) identical(a$codigo, "casos_sin_zona"), z$avisos)
  expect_length(aviso, 1L)
  expect_match(aviso[[1]]$mensaje, "no está|no están")
  # Las cifras de las zonas se siguen calculando sobre toda la base.
  expect_equal(z$grupos[[1]]$valor, completo$grupos[[1]]$valor, tolerance = 1e-9)
})

test_that("sin mostrar casos la zona publica su porcentaje y no su conteo", {
  sid <- .tzon_abrir()
  z <- .tzon_resolver(sid, .tzon_territorio(), mostrar_casos = FALSE)$territorio$zonas
  expect_true(all(vapply(z$grupos, function(g) is.na(g$n), logical(1))))
  expect_true(all(vapply(z$grupos, function(g) is.finite(g$valor), logical(1))))
})

test_that("las zonas responden al filtro del lector", {
  sid <- .tzon_abrir()
  fuente <- .tablero_fuente(sid)
  sexo <- .tablero_ee_categorias(fuente, "E2_sex")[[1]]
  todo <- .tzon_resolver(sid, .tzon_territorio())$territorio$zonas
  filtrado <- .tzon_resolver(sid, .tzon_territorio(), corte = list(list(variable = "E2_sex", codigo = sexo)))$territorio$zonas
  expect_lt(filtrado$base, todo$base)
  expect_identical(as.integer(filtrado$base), sum(vapply(filtrado$grupos, function(g) as.integer(g$n), integer(1))))
})

test_that("GET /geo lleva los contornos de las zonas y la zona de cada área", {
  sid <- .tzon_abrir()
  fuente <- .tablero_fuente(sid)
  geo <- .tablero_geo_mapa(fuente, .tablero_norm_territorio(.tzon_territorio(.tzon_grupos(completo = FALSE))))
  z <- geo$zonas
  expect_identical(z$nivel, "distrito")
  zona_de <- stats::setNames(vapply(z$areas, function(a) as.character(a$zona), ""), vapply(z$areas, `[[`, "", "ubigeo"))
  expect_identical(unname(zona_de[c("150103", "150132", "150108", "150133")]), c("este", "este", "sur", "sur"))
  # Un área sin zona viaja como contexto, sin zona.
  expect_true(is.na(zona_de[["150117"]]))
  expect_true(all(vapply(z$areas, function(a) length(a$anillos) > 0L, logical(1))))
  # Sin zonas declaradas, la respuesta no las trae.
  sin <- .tablero_geo_mapa(fuente, .tablero_norm_territorio(list(variable = "M5_district", nivel = "distrito", ambitos = .TZON_AMBITOS)))
  expect_null(sin$zonas)
})

test_that("lo que las zonas ponen en el resultado y en los contornos viaja en el paquete", {
  sid <- .tzon_abrir()
  r <- .tzon_resolver(sid, .tzon_territorio(.tzon_grupos(completo = FALSE)))
  geo <- .tablero_geo_mapa(.tablero_fuente(sid), .tablero_norm_territorio(.tzon_territorio()), sugerir = FALSE)
  claves <- function(x) if (is.list(x)) unique(c(names(x), unlist(lapply(x, claves)))) else character(0)
  usadas <- setdiff(unique(c(claves(r$territorio$zonas), claves(geo$zonas), claves(.tablero_norm_territorio(.tzon_territorio())$zonas))), "")
  expect_identical(setdiff(usadas, TABLERO_PAQUETE_CLAVES), character(0))
  # Sin `sugerir` (el paquete) no van las propuestas de código del editor.
  expect_null(geo$zonas_sugeridas)
  # Un aviso del mapa que nombra áreas también viaja: antes `ubigeos` hacía fallar la publicación.
  expect_true("ubigeos" %in% TABLERO_PAQUETE_CLAVES)
})

test_that("GET /geo propone por nombre el código de área de las opciones de las preguntas de las zonas", {
  sid <- .tzon_abrir()
  fuente <- .tablero_fuente(sid)
  terr <- .tzon_territorio(.tzon_grupos(), ambitos = .TZON_AMBITOS[1:2])
  sug <- .tablero_geo_mapa(fuente, .tablero_norm_territorio(terr))$zonas_sugeridas
  expect_true(all(vapply(sug, `[[`, "", "variable") == "M5_district"))
  # Solo para las opciones que no tienen código todavía.
  expect_false(any(vapply(sug, `[[`, "", "codigo") %in% c("ate", "chorrillos")))
  expect_true(all(grepl("^[0-9]{6}$", vapply(sug, `[[`, "", "ubigeo"))))
})

test_that("una base sintética de 400 casos da las cifras del informe por zona, con la pregunta de Lima y la del Callao", {
  # Cinco zonas como las de un informe de Lima y el Callao: el código 1 del Callao y el 1 de Lima son áreas distintas.
  zonas <- .tablero_norm_zonas(list(
    nivel = "distrito",
    preguntas = list(
      list(variable = "lima", ambitos = list(list(codigo = "1", ubigeo = "150121"), list(codigo = "2", ubigeo = "150135"),
                                             list(codigo = "3", ubigeo = "150140"), list(codigo = "4", ubigeo = "150103"),
                                             list(codigo = "5", ubigeo = "150108"), list(codigo = "6", ubigeo = "150142"))),
      list(variable = "callao", ambitos = list(list(codigo = "1", ubigeo = "070101")))),
    grupos = list(list(id = "pucp", etiqueta = "Distritos próximos", areas = list("150121")),
                  list(id = "norte", etiqueta = "Norte y Callao", areas = list("150135", "070101")),
                  list(id = "centro", etiqueta = "Centro", areas = list("150140")),
                  list(id = "este", etiqueta = "Este", areas = list("150103")),
                  list(id = "sur", etiqueta = "Sur", areas = list("150108")))))
  lima <- c(rep("1", 176), rep("2", 60), rep(NA, 35), rep("3", 71), rep("4", 32), rep("5", 26))
  callao <- c(rep(NA, 236), rep("1", 35), rep(NA, 129))
  col <- .tablero_zonas_columna(data.frame(lima = lima, callao = callao, stringsAsFactors = FALSE), zonas)
  n <- table(factor(col$zona, levels = c("pucp", "norte", "centro", "este", "sur")))
  expect_identical(as.integer(n), c(176L, 95L, 71L, 32L, 26L))
  expect_identical(sum(n), 400L)
  expect_length(col$fuera, 0L)
  # Un caso en un distrito declarado sin zona (Villa El Salvador, código 6) no se pierde: queda fuera y se nombra.
  col2 <- .tablero_zonas_columna(data.frame(lima = c(lima, "6"), callao = c(callao, NA), stringsAsFactors = FALSE), zonas)
  expect_identical(sum(col2$zona == TABLERO_ZONA_FUERA, na.rm = TRUE), 1L)
  expect_identical(col2$fuera[[1]]$ubigeo, "150142")
  expect_identical(col2$fuera[[1]]$motivo, "sin_zona")
})
