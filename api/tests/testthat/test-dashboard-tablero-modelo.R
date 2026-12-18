# Modelo del tablero (ADR 0151, secciones 2, 3 y 5): forma canónica, validación
# con su código, revisión con 409, marca de proyecto modificado y candado de
# versión del .pulso.

source("setup-load-all.R")

# --- Ayudas ----------------------------------------------------------------------

.tm_bloque <- function(id, col = 0L, fila = 0L, ancho = 6L, alto = 2L, tipo = "barras",
                       consulta = list(medida = "frecuencia", variables = list("E2_sex"))) {
  list(id = id, tipo = tipo, posicion = list(col = col, fila = fila, ancho = ancho, alto = alto),
       consulta = consulta, aspecto = list(paleta = "pulso"), interaccion = list(),
       animacion = list(entrada = "subir", duracion = 400L))
}

# Las capas planas que pasan los tests se leen bajo la base predeterminada (`base_1`).
.tm_documento <- function(..., bases = list(predeterminada = "base_1")) {
  list(
    schema = "tablero/v1", revision = 0L, bases = bases,
    identidad = list(titulo = "Resultados", subtitulo = "Primera ola"),
    tema = list(modo = "claro", radio = 8L, oscuro = FALSE),
    cortes = list(variables = list("M5_district", "E2_sex"), cruzar_dos = TRUE),
    minimo_casos = list(suprimir = 5L, insuficiente = 30L),
    paginas = list(
      list(id = "p1", nombre = "Resumen", icono = "grafico", bloques = list(
        .tm_bloque("b1"),
        .tm_bloque("b2", col = 6L),
        .tm_bloque("b3", fila = 2L, ancho = 12L, tipo = "texto", consulta = NULL)
      )),
      list(id = "p2", nombre = "Cruces", icono = "", bloques = list(
        .tm_bloque("b4", ancho = 12L, tipo = "cruce",
                   consulta = list(medida = "cruce", variables = list("M4_employment"), cruce = "E2_sex"))
      ))
    ),
    ...
  )
}

.tm_codigo <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) return(NA_character_)
  e$code
}

.tm_sesion_con_proyecto <- function(envir = parent.frame()) {
  sid <- session_create()
  withr::defer(session_delete(sid), envir = envir)
  s <- session_get(sid)
  s$project_path <- file.path(tempdir(), "tablero-prueba.pulso")
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  sid
}

# --- Forma canónica ----------------------------------------------------------------

test_that("NULL es el tablero vacío en la revisión 0", {
  t <- .tablero_normalizar(NULL)
  expect_identical(t$schema, "tablero/v1")
  expect_identical(t$revision, 0L)
  expect_identical(t$paginas, list())
  expect_identical(t$minimo_casos, list(suprimir = 5L, insuficiente = 30L))
  vacio <- stats::setNames(list(), character(0))
  expect_identical(t$cortes, list(variables = list(), cruzar_dos = FALSE, formas = vacio))
  expect_identical(t$identidad, list(titulo = "", subtitulo = "", logos = list()))
  expect_identical(t[c("paletas", "rotulos", "agrupaciones")], list(paletas = vacio, rotulos = vacio, agrupaciones = vacio))
  # Las capas van por base: vacías son un objeto sin bases.
  expect_identical(t[c("excluidas", "escalas", "territorio")], list(excluidas = vacio, escalas = vacio, territorio = vacio))
  expect_identical(t[c("vistas", "recorridos")], list(vistas = list(), recorridos = list()))
  expect_identical(t$bases, list(predeterminada = NULL, rotulos = vacio))
  # Los objetos vacíos viajan como objeto JSON, no como arreglo.
  expect_match(as.character(jsonlite::toJSON(t, auto_unbox = TRUE, null = "null")), '"paletas":\\{\\}')
})

test_that("la normalización es idempotente y la ida y vuelta por JSON no pierde nada", {
  t <- .tablero_normalizar(.tm_documento())
  expect_identical(.tablero_normalizar(t), t)
  json <- jsonlite::toJSON(t, auto_unbox = TRUE, null = "null", digits = NA)
  vuelta <- .tablero_normalizar(jsonlite::fromJSON(json, simplifyVector = FALSE))
  expect_identical(vuelta, t)
  # Lo libre viaja tal cual; el bloque de texto conserva su consulta nula.
  b3 <- t$paginas[[1]]$bloques[[3]]
  expect_null(b3$consulta)
  expect_true("consulta" %in% names(b3))
  expect_identical(t$paginas[[1]]$bloques[[1]]$animacion, list(entrada = "subir", duracion = 400L))
  expect_identical(t$paginas[[2]]$bloques[[1]]$consulta$cruce, "E2_sex")
  expect_true(t$paginas[[2]]$bloques[[1]]$consulta$cortes)
  # También la del documento vacío.
  vacio <- .tablero_normalizar(NULL)
  expect_identical(
    .tablero_normalizar(jsonlite::fromJSON(jsonlite::toJSON(vacio, auto_unbox = TRUE, null = "null"),
                                           simplifyVector = FALSE)),
    vacio
  )
})

test_that("un documento sin schema se lee como tablero/v1 y uno con otro schema falla", {
  doc <- .tm_documento()
  doc$schema <- NULL
  expect_identical(.tablero_normalizar(doc)$schema, "tablero/v1")
  doc$schema <- "tablero/v2"
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
})

# --- Validación, una regla por código ----------------------------------------------

test_that("ids de página y de bloque repetidos fallan con E_TABLERO_ID_DUPLICADO", {
  doc <- .tm_documento()
  doc$paginas[[2]]$id <- "p1"
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_ID_DUPLICADO")
  doc <- .tm_documento()
  doc$paginas[[2]]$bloques[[1]]$id <- "b1"   # repetido en OTRA página
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_ID_DUPLICADO")
  doc <- .tm_documento()
  doc$paginas[[1]]$id <- "p 1"
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
})

test_that("un tipo de bloque desconocido o fuera de esta etapa falla, no se descarta", {
  for (tipo in c("grafico_raro", "dimensiones", "foda", "matriz", "medidor")) {
    doc <- .tm_documento()
    doc$paginas[[1]]$bloques[[1]]$tipo <- tipo
    expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_TIPO_BLOQUE", info = tipo)
  }
})

test_that("una medida desconocida falla con E_TABLERO_MEDIDA y una clave de consulta ajena con E_TABLERO_CONSULTA", {
  for (medida in c("indicador", "foda", "Promedio", "")) {
    doc <- .tm_documento()
    doc$paginas[[1]]$bloques[[1]]$consulta$medida <- medida
    expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_MEDIDA", info = medida)
  }
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$consulta$base <- "respondieron"
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_CONSULTA")
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$consulta$variables <- list("E2_sex", "E2_sex")
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_CONSULTA")
})

test_that("la posición respeta la rejilla de 12 columnas", {
  casos <- list(
    list(col = 8L, ancho = 6L),          # 8 + 6 > 12
    list(col = -1L),
    list(ancho = 0L),
    list(alto = 0L),
    list(fila = 1.5)
  )
  for (cambio in casos) {
    doc <- .tm_documento()
    for (k in names(cambio)) doc$paginas[[1]]$bloques[[1]]$posicion[[k]] <- cambio[[k]]
    expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_POSICION", info = names(cambio))
  }
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$posicion <- NULL
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_POSICION")
  # El borde exacto sí cabe.
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[2]]$posicion$col <- 6L
  doc$paginas[[1]]$bloques[[2]]$posicion$ancho <- 6L
  expect_silent(.tablero_normalizar(doc))
})

test_that("dos bloques que se montan en la misma página fallan con E_TABLERO_SOLAPE", {
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[2]]$posicion$col <- 5L   # pisa la columna 5 de b1
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_SOLAPE")
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[3]]$posicion$fila <- 1L  # pisa la fila 1 de b1 y b2
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_SOLAPE")
  # Tocarse por el borde no es montarse.
  doc <- .tm_documento()
  expect_silent(.tablero_normalizar(doc))
})

test_that("el mínimo de casos y el tema se validan con su código", {
  doc <- .tm_documento()
  doc$minimo_casos <- list(suprimir = 10L, insuficiente = 5L)
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_MINIMO")
  doc$minimo_casos <- list(suprimir = 0L)
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_MINIMO")
  doc <- .tm_documento()
  doc$tema <- list(paleta = list("a", "b"))
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
  doc <- .tm_documento()
  doc$extra <- 1L
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
})

# --- Forma ampliada del documento (plan del Dashboard, etapa E0) ----------------------

.tm_error <- function(expr) {
  tryCatch({ force(expr); NULL }, api_error = function(e) e)
}

.tm_fixture_ruta <- function() testthat::test_path("fixtures", "tablero", "documento-v1-completo.json")

.tm_fixture <- function() {
  jsonlite::fromJSON(paste(readLines(.tm_fixture_ruta(), warn = FALSE, encoding = "UTF-8"), collapse = "\n"),
                     simplifyVector = FALSE)
}

# Paso con valores de partida; un argumento con NULL deja ese campo en null.
.tm_paso <- function(id, ...) {
  p <- list(id = id, maqueta = "grafico", pagina = "p1", foco = "b1")
  cambios <- list(...)
  for (k in names(cambios)) p[k] <- list(cambios[[k]])
  p
}

test_that("un campo que el bloque, su posición o la página no conocen falla, no se descarta", {
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$formato <- list(decimales = 1L)
  e <- .tm_error(.tablero_normalizar(doc))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$campo, "formato")
  expect_identical(e$details$bloque, "b1")

  doc <- .tm_documento()
  doc$paginas[[1]]$slug <- "resumen"
  e <- .tm_error(.tablero_normalizar(doc))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$campo, "slug")
  expect_identical(e$details$pagina, "p1")

  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$posicion$w <- 6L
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_POSICION")
})

test_that("el filtro fijo de la página se conserva por código y uno mal formado falla", {
  doc <- .tm_documento()
  doc$paginas[[2]]$filtro <- list(variable = "M3_edu", codigo = 3L)
  t <- .tablero_normalizar(doc)
  expect_identical(t$paginas[[2]]$filtro, list(variable = "M3_edu", codigo = "3"))
  expect_null(t$paginas[[1]]$filtro)
  expect_true("filtro" %in% names(t$paginas[[1]]))
  malos <- list(list(variable = "M3_edu"), list(codigo = "3"), list("M3_edu", "3"),
                list(variable = "M3_edu", codigo = "3", y = list(variable = "E2_sex", codigo = "1")),
                list(variable = "", codigo = "3"), "M3_edu:3")
  for (m in malos) {
    doc <- .tm_documento()
    doc$paginas[[2]]$filtro <- m
    e <- .tm_error(.tablero_normalizar(doc))
    expect_identical(e$code, "E_TABLERO_CORTE", info = deparse(m))
    expect_identical(e$details$pagina, "p2", info = deparse(m))
  }
})

test_that("una vista apunta a una página que existe y a filtros declarados", {
  vista <- list(id = "v1", nombre = "Mujeres", pagina = "p2",
                filtro = list(list(variable = "E2_sex", codigo = "2")))
  t <- .tablero_normalizar(.tm_documento(vistas = list(vista)))
  expect_identical(t$vistas[[1]], vista)

  vista$pagina <- "p9"
  e <- .tm_error(.tablero_normalizar(.tm_documento(vistas = list(vista))))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$vista, "v1")
  expect_identical(e$details$pagina, "p9")

  vista$pagina <- "p2"
  vista$filtro <- list(list(variable = "M3_edu", codigo = "1"))   # M3_edu no es un filtro declarado
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(vistas = list(vista)))), "E_TABLERO_CORTE")
  vista$filtro <- list()
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(vistas = list(vista, vista)))), "E_TABLERO_ID_DUPLICADO")
  vista$extra <- TRUE
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(vistas = list(vista)))), "E_TABLERO_INVALIDO")
})

test_that("un paso de recorrido apunta a una página, un bloque y un ítem que existen", {
  rec <- function(...) list(list(id = "r1", nombre = "Gerencia", estilo = "editorial", pasos = list(...)))
  t <- .tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1"))))
  # Una lámina se lee como escena (dashboard_tablero_escenas_migrar.R).
  expect_identical(t$recorridos[[1]]$pasos[[1]]$encuadre$bloques[[1]]$bloque, "b1")
  expect_identical(t$recorridos[[1]]$pasos[[1]]$composicion, "uno-ancho")
  expect_identical(t$recorridos[[1]]$patron$logo, "arriba")

  e <- .tm_error(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", foco = NULL), .tm_paso("s2", foco = "b99")))))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$paso, "s2")
  expect_identical(e$details$bloque, "b99")

  # El bloque existe pero en otra página.
  e <- .tm_error(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", foco = "b4")))))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$bloque, "b4")

  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", pagina = "p9"))))),
                   "E_TABLERO_INVALIDO")
  # El ítem se nombra por su id; b1 no tiene ítems.
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", item = "i1"))))),
                   "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(
    .tm_paso("s1", filtro = list(list(variable = "M3_edu", codigo = "1"))))))), "E_TABLERO_CORTE")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", maqueta = "diapositiva"))))),
                   "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1", paginaId = "p1"))))),
                   "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(.tm_paso("s1"), .tm_paso("s1"))))),
                   "E_TABLERO_ID_DUPLICADO")
})

test_that("el estilo y la paleta del recorrido salen de su catálogo y la paleta de partida no se escribe", {
  rec <- function(...) list(c(list(id = "r1", nombre = "Gerencia", pasos = list(.tm_paso("s1"))), list(...)))
  t <- .tablero_normalizar(.tm_documento(recorridos = rec(estilo = "informe", paleta = "vino")))
  expect_identical(t$recorridos[[1]]$estilo, "informe")
  expect_identical(t$recorridos[[1]]$paleta, "vino")
  expect_identical(names(t$recorridos[[1]])[1:5], c("id", "nombre", "estilo", "paleta", "patron"))
  expect_identical(.tablero_normalizar(t), t)

  t <- .tablero_normalizar(.tm_documento(recorridos = rec(estilo = "contraste", paleta = "tablero")))
  expect_false("paleta" %in% names(t$recorridos[[1]]))
  for (e in TABLERO_ESTILOS_RECORRIDO) {
    expect_identical(.tablero_normalizar(.tm_documento(recorridos = rec(estilo = e)))$recorridos[[1]]$estilo, e)
  }
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(paleta = "fucsia")))), "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(estilo = "revista")))), "E_TABLERO_INVALIDO")
})

test_that("la forma del recorrido sale de su catálogo y la clásica no se escribe", {
  rec <- function(...) list(c(list(id = "r1", nombre = "Gerencia", pasos = list(.tm_paso("s1"))), list(...)))
  t <- .tablero_normalizar(.tm_documento(recorridos = rec(paleta = "vino", forma = "revista")))
  expect_identical(t$recorridos[[1]]$forma, "revista")
  expect_identical(names(t$recorridos[[1]])[1:6], c("id", "nombre", "estilo", "paleta", "forma", "patron"))
  expect_identical(.tablero_normalizar(t), t)
  expect_false("forma" %in% names(.tablero_normalizar(.tm_documento(recorridos = rec(forma = "clasica")))$recorridos[[1]]))
  for (f in TABLERO_FORMAS_RECORRIDO) {
    expect_identical(.tablero_normalizar(.tm_documento(recorridos = rec(forma = f)))$recorridos[[1]]$forma %||% "clasica", f)
  }
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(recorridos = rec(forma = "espiral")))), "E_TABLERO_INVALIDO")
})

test_that("los créditos de la portada se guardan recortados, ausentes heredan y vacíos ocultan", {
  rec <- function(...) list(c(list(id = "r1", nombre = "Gerencia", pasos = list(.tm_paso("s1"))), list(...)))
  t <- .tablero_normalizar(.tm_documento(recorridos = rec(elaborado_por = " Pulso ", por_encargo_de = "la Facultad")))
  expect_identical(t$recorridos[[1]]$elaborado_por, "Pulso")
  expect_identical(t$recorridos[[1]]$por_encargo_de, "la Facultad")
  expect_identical(.tablero_normalizar(t), t)
  t <- .tablero_normalizar(.tm_documento(recorridos = rec(por_encargo_de = "")))
  expect_identical(t$recorridos[[1]]$por_encargo_de, "")
  expect_false("elaborado_por" %in% names(t$recorridos[[1]]))
  expect_identical(.tablero_normalizar(t), t)
})

test_that("las agrupaciones son por código, con ids únicos y sin un código en dos grupos", {
  grupos <- function(...) list(A7_trust = list(...))
  fav <- list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5"))
  t <- .tablero_normalizar(.tm_documento(agrupaciones = grupos(fav, list(id = "_otros", etiqueta = "Otros", codigos = list("3")))))
  expect_identical(t$agrupaciones$base_1$A7_trust[[1]], fav)

  e <- .tm_error(.tablero_normalizar(.tm_documento(agrupaciones = grupos(fav, fav))))
  expect_identical(e$code, "E_TABLERO_ID_DUPLICADO")
  expect_identical(e$details$variable, "A7_trust")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(agrupaciones = grupos(
    fav, list(id = "medio", etiqueta = "Medio", codigos = list("3", "4")))))), "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(agrupaciones = grupos(
    list(id = "_resto", etiqueta = "Resto", codigos = list("1")))))), "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(agrupaciones = grupos(
    list(id = "vacio", etiqueta = "Vacío", codigos = list()))))), "E_TABLERO_INVALIDO")
})

test_that("rótulos, paletas, formas de filtro y territorio se validan con su código", {
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(rotulos = list(A7_trust = "")))), "E_TABLERO_INVALIDO")
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(paletas = list(sex = list(`1` = "azul")))) ),
                   "E_TABLERO_INVALIDO")
  doc <- .tm_documento()
  doc$cortes$formas <- list(M3_edu = "fichas")   # M3_edu no es un filtro declarado
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
  doc$cortes$formas <- list(E2_sex = "botones")
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
  terr <- list(variable = "M5_district", nivel = "distrito", ambitos = list(list(codigo = "ate", ubigeo = "1501")))
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(territorio = terr))), "E_TABLERO_INVALIDO")
  terr$ambitos <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "ate", ubigeo = "150108"))
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(territorio = terr))), "E_TABLERO_ID_DUPLICADO")
})

test_that("tipos de bloque nuevos, medida promedio y la consulta con filtro, ítems y total se admiten", {
  doc <- .tm_documento()
  for (tipo in c("dona", "lineas", "dispersion", "mapa_cobertura", "mapa_resultado", "areas")) {
    doc$paginas[[1]]$bloques[[1]]$tipo <- tipo
    expect_identical(.tablero_normalizar(doc)$paginas[[1]]$bloques[[1]]$tipo, tipo)
  }
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$consulta <- list(
    medida = "promedio", variables = list("A7_trust"), filtro = list(variable = "M3_edu", codigo = "3"),
    comparar_total = TRUE)
  q <- .tablero_normalizar(doc)$paginas[[1]]$bloques[[1]]$consulta
  expect_identical(q$medida, "promedio")
  expect_identical(q$filtro, list(variable = "M3_edu", codigo = "3"))
  expect_true(q$comparar_total)
  expect_identical(q$items, list())

  doc$paginas[[1]]$bloques[[1]]$consulta <- list(medida = "conteo", items = list(
    list(id = "i1", medida = "frecuencia", variables = list("E2_sex"), codigo = "2"),
    list(id = "i1", medida = "conteo")))
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_ID_DUPLICADO")
  doc$paginas[[1]]$bloques[[1]]$consulta$items[[2]] <- list(id = "i2", medida = "indicador")
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_MEDIDA")
  doc$paginas[[1]]$bloques[[1]]$consulta$items[[2]] <- list(id = "i2", medida = "conteo", rotulo = "Casos")
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_CONSULTA")
})

test_that("el documento completo del fixture entra y sale igual (lo lee también el frontend)", {
  fx <- .tm_fixture()
  t <- .tablero_normalizar(fx)
  expect_identical(t, fx)
  expect_identical(.tablero_normalizar(t), t)
  # Usa todos los campos de primer nivel y todos los de un paso.
  expect_setequal(names(fx), c("schema", "revision", "identidad", "tema", "paletas", "rotulos", "excluidas",
                               "cortes", "minimo_casos", "agrupaciones", "territorio", "paginas", "vistas",
                               "recorridos", "escalas", "proteccion", "mostrar_casos", "bases"))
  expect_length(fx$paginas, 2L)
  bloques <- unlist(lapply(fx$paginas, function(p) lapply(p$bloques, `[[`, "tipo")))
  expect_gte(length(unique(bloques)), 6L)
  expect_length(fx$vistas, 1L)
  # Recorrido de escenas: cada clase y cada composición, un gráfico propio y "comparar por".
  pasos <- fx$recorridos[[1]]$pasos
  expect_setequal(unlist(lapply(pasos, `[[`, "clase")), TABLERO_CLASES_ESCENA)
  expect_setequal(unlist(lapply(pasos, `[[`, "composicion")), names(TABLERO_COMPOSICIONES))
  expect_length(fx$recorridos[[1]]$graficos, 1L)
  expect_true(any(vapply(pasos, function(p) !is.null(p$estado$comparar), logical(1))))
  expect_setequal(unique(unlist(lapply(pasos, function(p) vapply(p$elementos, `[[`, "", "tipo")))),
                  TABLERO_ELEMENTOS_ESCENA)
  expect_true(any(vapply(fx$paginas, function(p) !is.null(p$filtro), logical(1))))
  consultas <- Filter(Negate(is.null), unlist(lapply(fx$paginas, function(p) lapply(p$bloques, `[[`, "consulta")),
                                              recursive = FALSE))
  expect_true(any(vapply(consultas, function(q) !is.null(q$filtro), logical(1))))
  expect_true(any(vapply(consultas, function(q) length(q$items) > 0L, logical(1))))
  expect_true(any(vapply(consultas, function(q) isTRUE(q$comparar_total), logical(1))))
  expect_gte(length(fx$identidad$logos), 1L)
  expect_gte(length(fx$territorio[["Monitoreo territorial"]]$ambitos), 1L)
  # Varias bases: base de página, de consulta, origen de un filtro, capas de dos bases y un bloque que compara.
  expect_true(any(vapply(fx$paginas, function(p) !is.null(p$base_datos), logical(1))))
  expect_true(any(vapply(consultas, function(q) !is.null(q$base_datos), logical(1))))
  expect_true(any(vapply(consultas, function(q) length(q$comparar_bases) >= 2L, logical(1))))
  expect_length(fx$cortes$origen, 1L)
  expect_length(fx$escalas, 2L)
})

# Cuerpo de la respuesta con EL serializador de la API (`.api_serializer()`), que
# escribe cada NULL de R como {}.
.tm_cable <- function(val) {
  res <- local({
    self <- new.env(parent = emptyenv())
    self$setHeader <- function(...) invisible(NULL)
    self$toResponse <- function() list(body = self$body)
    self
  })
  out <- .api_serializer()(val, list(), res, function(req, res, err) stop(err))
  cuerpo <- if (is.raw(out$body)) rawToChar(out$body) else as.character(out$body)
  jsonlite::fromJSON(cuerpo, simplifyVector = FALSE)
}

# El golden está versionado y lo lee el frontend: esta prueba lo compara con lo que el motor produce hoy y solo lo
# reescribe a propósito, con TABLERO_REGENERAR_DOCUMENTO_GET=1 (antes lo reescribía en cada corrida).
.TM_REGENERAR_GOLDEN <- "TABLERO_REGENERAR_DOCUMENTO_GET"

test_that("el GET de las rutas del tablero escribe null como null; su forma exacta es la del golden guardado", {
  t <- .tablero_normalizar(.tm_fixture())
  cuerpo <- .tablero_cuerpo_json(list(ok = TRUE, documento = t))
  # Golden para el frontend: la forma EXACTA en que el GET devuelve el fixture.
  golden <- testthat::test_path("fixtures", "tablero", "documento-v1-completo.get.json")
  if (identical(Sys.getenv(.TM_REGENERAR_GOLDEN), "1")) writeLines(cuerpo, golden, useBytes = TRUE)
  expect_identical(jsonlite::fromJSON(golden, simplifyVector = FALSE), jsonlite::fromJSON(cuerpo, simplifyVector = FALSE),
                   info = paste0("la forma del GET ya no es la del golden; si el cambio es el esperado, regenéralo con ",
                                 .TM_REGENERAR_GOLDEN, "=1 y revisa su diff"))
  expect_identical(paste(readLines(golden, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), enc2utf8(as.character(cuerpo)))
  expect_match(cuerpo, '"fondo":null', fixed = TRUE)
  expect_match(cuerpo, '"referencia":null', fixed = TRUE)
  expect_match(cuerpo, '"territorio":{"Monitoreo territorial":{"variable"', fixed = TRUE)
  vuelta <- jsonlite::fromJSON(cuerpo, simplifyVector = FALSE)$documento
  expect_identical(.tablero_normalizar(vuelta), t)
  # Un null dentro de un contenedor libre vuelve como null, no como {}.
  formato <- vuelta$paginas[[1]]$bloques[[2]]$aspecto$formato
  expect_true("referencia" %in% names(formato))
  expect_null(formato$referencia)
  expect_true("fondo" %in% names(vuelta$tema))
  expect_null(vuelta$tema$fondo)
})

test_that("un cliente con el serializador general ({} por null) sigue pudiendo guardar: un {} en un campo opcional es null", {
  t <- .tablero_normalizar(.tm_fixture())
  # Los nulos dentro de un contenedor libre no tienen lectura tolerante (vuelven como {}).
  t$paginas[[1]]$bloques[[2]]$aspecto$formato["referencia"] <- NULL
  cable <- .tm_cable(t)
  # El serializador escribe los null como {}; el modelo los vuelve a leer como null.
  expect_identical(cable$paginas[[1]]$filtro, stats::setNames(list(), character(0)))
  expect_identical(.tablero_normalizar(cable), t)
  vacio <- .tablero_normalizar(NULL)
  expect_identical(.tablero_normalizar(.tm_cable(vacio)), vacio)
  # Un bloque de texto: la consulta {} es un bloque sin consulta.
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[3]]$consulta <- stats::setNames(list(), character(0))
  expect_null(.tablero_normalizar(doc)$paginas[[1]]$bloques[[3]]$consulta)
  # Dentro de una lista de filtros, un {} no es un filtro: falla.
  vista <- list(id = "v1", nombre = "V", pagina = "p1", filtro = list(stats::setNames(list(), character(0))))
  expect_identical(.tm_codigo(.tablero_normalizar(.tm_documento(vistas = list(vista)))), "E_TABLERO_CORTE")
})

test_that("la imagen de un paso es uno de los logos del documento", {
  logo <- "6f1c2a9e-3b7d-4e1a-9c55-2d8f0b7a4e13"
  rec <- list(list(id = "r1", nombre = "R", pasos = list(.tm_paso("s1", maqueta = "imagen", imagen = logo))))
  doc <- .tm_documento(recorridos = rec)
  e <- .tm_error(.tablero_normalizar(doc))
  expect_identical(e$code, "E_TABLERO_INVALIDO")
  expect_identical(e$details$imagen, logo)
  doc$identidad$logos <- list(list(id = logo, alt = "Logo"))
  escena <- .tablero_normalizar(doc)$recorridos[[1]]$pasos[[1]]
  # La lámina Imagen pasa a la clase imagen con un elemento imagen; su bloque no se dibujaba y no pasa.
  expect_identical(escena$clase, "imagen")
  expect_identical(escena$elementos[[1]][c("tipo", "imagen")], list(tipo = "imagen", imagen = logo))
  expect_identical(escena$encuadre$bloques, list())
})

test_that("un bloque no suma más de dos variables entre filtro de página, filtro de bloque y segmento", {
  doc <- .tm_documento()
  doc$paginas[[2]]$filtro <- list(variable = "M5_district", codigo = "ate")
  expect_silent(.tablero_normalizar(doc))   # filtro de página + segmento del cruce: dos
  doc$paginas[[2]]$bloques[[1]]$consulta$filtro <- list(variable = "M3_edu", codigo = "3")
  e <- .tm_error(.tablero_normalizar(doc))
  # El mismo código que al calcular (`.tablero_corte_efectivo`).
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$bloque, "b4")
  expect_setequal(unlist(e$details$variables), c("M5_district", "M3_edu", "E2_sex"))
})

test_that("el filtro del bloque y el de su página sobre la misma pregunta: repetir pasa, contradecirse falla", {
  doc <- .tm_documento()
  doc$paginas[[2]]$filtro <- list(variable = "M3_edu", codigo = "3")
  doc$paginas[[2]]$bloques[[1]]$consulta$filtro <- list(variable = "M3_edu", codigo = "3")
  expect_silent(.tablero_normalizar(doc))   # una sola variable, aunque esté dos veces
  doc$paginas[[2]]$bloques[[1]]$consulta$filtro <- list(variable = "M3_edu", codigo = "1")
  e <- .tm_error(.tablero_normalizar(doc))
  expect_identical(e$code, "E_TABLERO_CORTE")
  expect_identical(e$details$variable, "M3_edu")
  expect_identical(e$details$bloque, "b4")
})

test_that("un bloque sin aspecto, interacción ni animación y un documento sin tema salen iguales en dos pasadas", {
  doc <- .tm_documento()
  doc$tema <- NULL
  doc$paginas[[1]]$bloques[[1]][c("aspecto", "interaccion", "animacion")] <- NULL
  una <- .tablero_normalizar(doc)
  expect_identical(.tablero_normalizar(una), una)
  vacio <- stats::setNames(list(), character(0))
  expect_identical(una$tema, vacio)
  expect_identical(una$paginas[[1]]$bloques[[1]]$aspecto, vacio)
  expect_identical(una$paginas[[1]]$bloques[[1]]$interaccion, vacio)
  expect_identical(una$paginas[[1]]$bloques[[1]]$animacion, vacio)
  # Y se escriben como objeto, no como arreglo.
  expect_match(.tablero_cuerpo_json(una), '"tema":{}', fixed = TRUE)
  expect_match(.tablero_cuerpo_json(una), '"interaccion":{}', fixed = TRUE)
})

# --- Lectura y escritura -------------------------------------------------------------

test_that("guardar exige la revisión vigente, la sube y responde 409 con la vigente", {
  sid <- .tm_sesion_con_proyecto()
  g1 <- .tablero_guardar(sid, .tm_documento(), 0L)
  expect_identical(g1$revision, 1L)
  expect_identical(.tablero_leer(session_get(sid))$revision, 1L)

  e <- tryCatch(.tablero_guardar(sid, .tm_documento(), 0L), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$status, 409)
  expect_identical(e$code, "E_TABLERO_REVISION")
  expect_identical(e$details$expected_revision, 0L)
  expect_identical(e$details$current_revision, 1L)

  expect_identical(.tm_codigo(.tablero_guardar(sid, .tm_documento(), NULL)), "E_TABLERO_REVISION")
  expect_identical(.tablero_guardar(sid, .tm_documento(), 1L)$revision, 2L)
  # La revisión la fija el servidor, no la que trae el documento.
  doc <- .tm_documento(); doc$revision <- 99L
  expect_identical(.tablero_guardar(sid, doc, 2L)$revision, 3L)
})

test_that("un documento inválido no se guarda ni sube la revisión", {
  sid <- .tm_sesion_con_proyecto()
  doc <- .tm_documento()
  doc$paginas[[1]]$bloques[[1]]$tipo <- "medidor"
  expect_identical(.tm_codigo(.tablero_guardar(sid, doc, 0L)), "E_TABLERO_TIPO_BLOQUE")
  expect_null(session_get(sid)$dashboard_tablero)
  expect_false(isTRUE(session_get(sid)$project_dirty))
})

test_that("guardar marca el proyecto como modificado y leer no", {
  sid <- .tm_sesion_con_proyecto()
  t <- .tablero_leer(session_get(sid))
  expect_identical(t$revision, 0L)
  expect_false(isTRUE(session_get(sid)$project_dirty))
  expect_false("dashboard_tablero" %in% names(session_get(sid)))

  .tablero_guardar(sid, .tm_documento(), 0L)
  s <- session_get(sid)
  expect_true(isTRUE(s$project_dirty))
  expect_true("dashboard_tablero" %in% names(s$project_dirty_reasons))

  # Leer después de guardar tampoco vuelve a marcar.
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  .tablero_leer(session_get(sid))
  expect_false(isTRUE(session_get(sid)$project_dirty))
})

# --- Candado de versión (ADR 0151 §3) -------------------------------------------------

test_that("la capacidad dashboard_tablero se exige con cualquier tablero guardado (revisión 1 o más)", {
  expect_identical(unname(PULSO_CAPACIDADES[["dashboard_tablero"]]), "tablero/v1")
  sid <- .tm_sesion_con_proyecto()
  expect_null(.pulso_requiere_de(session_get(sid))$dashboard_tablero)

  # Datos se configura antes de crear una página: rótulos y agrupaciones sin páginas.
  datos <- list(rotulos = list(A7_trust = "Confianza"),
                agrupaciones = list(A7_trust = list(list(id = "favorable", etiqueta = "De acuerdo", codigos = list("4", "5")))))
  .tablero_guardar(sid, datos, 0L)
  expect_identical(.pulso_requiere_de(session_get(sid))$dashboard_tablero, "tablero/v1")

  .tablero_guardar(sid, .tm_documento(), 1L)
  expect_identical(.pulso_requiere_de(session_get(sid))$dashboard_tablero, "tablero/v1")
  # Una sesión con la clave escrita a mano en la revisión 0 no la exige.
  s <- session_get(sid); s$dashboard_tablero$revision <- 0L; .session_env[[sid]] <- s
  expect_null(.pulso_requiere_de(session_get(sid))$dashboard_tablero)
})

test_that("un .pulso con tablero lo declara, lo devuelve entero y una app que no lo conoce lo abre con candado", {
  dir <- withr::local_tempdir()
  sid <- .tm_sesion_con_proyecto()
  guardado <- .tablero_guardar(sid, .tm_documento(), 0L)
  ruta <- file.path(dir, "con-tablero.pulso")
  build_pulso(sid, ruta, project_name = "con-tablero")

  x <- withr::local_tempdir()
  zip::unzip(ruta, files = "manifest.json", exdir = x)
  m <- jsonlite::fromJSON(file.path(x, "manifest.json"), simplifyVector = TRUE)
  expect_identical(m$requiere$dashboard_tablero, "tablero/v1")

  ld <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld$session_id))
  expect_identical(.tablero_leer(session_get(ld$session_id)), guardado)
  expect_false(isTRUE(.pulso_version_de_sesion(ld$session_id)$bloqueado))

  local_mocked_bindings(.pulso_capacidades_conocidas = function() {
    PULSO_CAPACIDADES[names(PULSO_CAPACIDADES) != "dashboard_tablero"]
  })
  ld2 <- suppressMessages(load_pulso(ruta))
  withr::defer(session_delete(ld2$session_id))
  expect_true(isTRUE(.pulso_version_de_sesion(ld2$session_id)$bloqueado))
})

test_that("las escalas confirmadas se validan, se normalizan igual en dos pasadas y viajan por el documento", {
  doc <- .tm_documento()
  vacio <- .tablero_normalizar(doc)
  sin_bases <- stats::setNames(list(), character(0))
  expect_identical(vacio$escalas, sin_bases)
  doc$escalas <- list(confirmadas = list("likert", " sex "), descartadas = list("employment_status"))
  una <- .tablero_normalizar(doc)
  # Una capa plana se lee bajo la base predeterminada.
  expect_identical(una$escalas, list(base_1 = list(confirmadas = list("likert", "sex"), descartadas = list("employment_status"))))
  expect_identical(.tablero_normalizar(una), una)
  # Ida y vuelta por JSON, como la del .pulso y las rutas.
  json <- jsonlite::fromJSON(as.character(jsonlite::toJSON(una, auto_unbox = TRUE, null = "null")), simplifyVector = FALSE)
  expect_identical(.tablero_normalizar(json)$escalas, una$escalas)
  # null es vacío.
  doc$escalas <- NULL
  expect_identical(.tablero_normalizar(doc)$escalas, sin_bases)
  for (malo in list(list(confirmadas = list("likert", "likert")),
                    list(confirmadas = list("likert"), descartadas = list("likert")),
                    list(confirmadas = list(""), descartadas = list()),
                    list(confirmadas = list("likert"), otra = list()),
                    "likert")) {
    doc$escalas <- malo
    expect_identical(.tm_error(.tablero_normalizar(doc))$code, "E_TABLERO_INVALIDO")
  }
})

test_that("cortes.comparar: se conserva, vacía no ofrece ninguno y no entra en la clave de cifras (ADR 0151, 2026-11-27)", {
  sin <- .tablero_normalizar(.tm_documento())
  expect_null(sin$cortes$comparar)
  expect_identical(.tablero_cortes_para_comparar(sin$cortes), c("M5_district", "E2_sex"))
  doc <- .tm_documento()
  doc$cortes$comparar <- list("E2_sex")
  con <- .tablero_normalizar(doc)
  expect_identical(con$cortes$comparar, list("E2_sex"))
  expect_identical(.tablero_cortes_para_comparar(con$cortes), "E2_sex")
  doc$cortes$comparar <- list()
  ninguno <- .tablero_normalizar(doc)
  expect_identical(ninguno$cortes$comparar, list())
  expect_identical(.tablero_cortes_para_comparar(ninguno$cortes), character(0))
  # No decide cifras: el documento con o sin la lista da la misma parte de la clave.
  expect_identical(.tablero_cache_parte_documento(con), .tablero_cache_parte_documento(sin))
  # Tampoco viaja al documento publicado.
  expect_null(.tablero_paquete_documento_publico(con)$cortes$comparar)
  doc$cortes$comparar <- list("M3_edu")   # no es un filtro declarado
  expect_identical(.tm_codigo(.tablero_normalizar(doc)), "E_TABLERO_INVALIDO")
})
