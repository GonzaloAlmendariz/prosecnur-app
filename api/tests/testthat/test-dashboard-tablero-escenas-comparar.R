# La regla única de "comparar por" en R (contrato comparar-guardar-publicar, secciones 2, 4.2 y
# 4.4; dashboard_tablero_escenas_comparar.R y dashboard_tablero_escenas_revision_comparar.R).
#
# Lo que fija este archivo:
#   1. Cada caso de `fixtures/tablero/escenas-pedidos-comparados.json` (escrito a mano por el
#      lead) sale igual de `.tablero_escena_pedido_comparado`: motivo, vía, causa, grupos elegidos,
#      sin casos, corte de los grupos, sustitución y cada parte con su consulta. El mismo fixture
#      lo lee `pedidoComparado.fixture.test.ts`. Un caso por test, para ver cuál falla.
#   2. El fixture discrimina: con el tope de grupos en 11 o con el empate resuelto por código, falla.
#   3. La revisión contra la base: grupos guardados que la pregunta no tiene, bloque de otra base
#      y las causas del documento (misma, estricta, mapa_sin_declarar) son avisos con su motivo.
#   4. Las dos claves nuevas de la entrada: valores cerrados, cada regla de guardado con su campo
#      y un documento sin ellas que se lee igual que antes.

source("setup-load-all.R")

.tec_leer <- function(archivo) {
  ruta <- testthat::test_path("fixtures", "tablero", archivo)
  jsonlite::fromJSON(paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), simplifyVector = FALSE)
}

.tec_ordenar <- function(x) {
  if (is.list(x) && !is.null(names(x))) lapply(x[order(names(x))], .tec_ordenar)
  else if (is.list(x)) lapply(x, .tec_ordenar)
  else x
}

.tec_chr <- function(x) if (is.null(x)) NULL else as.character(unlist(x))
.tec_corte <- function(x) if (is.null(x)) NULL else vapply(x, function(f) paste0(f$variable, "=", f$codigo), "")

.tec_bloque <- function(caso) {
  b <- caso$bloque[c("id", "tipo")]
  b["consulta"] <- list(caso$bloque$consulta)
  b
}

# Lo que R pide para un caso: las categorías del caso ya vienen contadas con su corte.
.tec_pedido <- function(caso) {
  filtro <- .tablero_filtros_del_lado(caso$escena$filtro %||% list(), caso$entrada$filtro %||% list())
  .tablero_escena_pedido_comparado(.tec_bloque(caso), caso$pagina, caso$escena$comparar, filtro,
                                   caso$entrada$comparar_grupos, proteccion = caso$tablero$proteccion,
                                   cortes = caso$tablero$cortes,
                                   grupos_de = function(v, corte) caso$categorias[[v]])
}

# Diferencias entre lo que R pide y el esperado del caso; vacío si coinciden.
.tec_diferencias <- function(caso, r = .tec_pedido(caso)) {
  e <- caso$esperado
  dif <- character(0)
  igual <- function(que, a, b) if (!identical(a, b)) dif <<- c(dif, sprintf("%s: R %s, esperado %s", que,
    paste(deparse(a), collapse = ""), paste(deparse(b), collapse = "")))
  igual("motivo", r$motivo, e$motivo)
  igual("via", r$via, e$via)
  igual("causa", .tec_ordenar(r$causa), .tec_ordenar(e$causa))
  igual("elegidos", .tec_chr(r$elegidos), .tec_chr(e$elegidos))
  igual("sin_casos", .tec_chr(r$sin_casos), .tec_chr(e$sin_casos))
  igual("con_casos", if (is.null(r$con_casos)) NULL else as.integer(r$con_casos), if (is.null(e$con_casos)) NULL else as.integer(e$con_casos))
  igual("corte_de_grupos", .tec_corte(r$corte_de_grupos), .tec_corte(e$corte_de_grupos))
  igual("sustituida", .tec_ordenar(r$sustituida), .tec_ordenar(e$sustituida))
  igual("partes (cuántas)", length(r$partes), length(e$partes))
  if (length(r$partes) == length(e$partes)) {
    for (i in seq_along(e$partes)) {
      igual(sprintf("parte %d", i), r$partes[[i]]$parte, e$partes[[i]]$parte)
      igual(sprintf("parte %d (consulta)", i), .tec_ordenar(r$partes[[i]]$consulta), .tec_ordenar(e$partes[[i]]$consulta))
      igual(sprintf("parte %d (corte)", i), .tec_corte(r$partes[[i]]$corte), .tec_corte(e$partes[[i]]$corte))
    }
  }
  dif
}

.tec_casos <- function() .tec_leer("escenas-pedidos-comparados.json")$casos

# --- 1. Cada caso del fixture -----------------------------------------------------------------

test_that("el fixture de pedidos comparados trae los casos que este archivo recorre", {
  casos <- .tec_casos()
  expect_gte(length(casos), 80L)
  expect_false(anyDuplicated(vapply(casos, `[[`, "", "nombre")) > 0L)
})

for (caso in .tec_casos()) {
  local({
    k <- caso
    test_that(paste("pedido comparado:", k$nombre), {
      expect_identical(.tec_diferencias(k), character(0))
    })
  })
}

# --- 2. El fixture discrimina -----------------------------------------------------------------

test_that("el fixture se pone rojo con el tope de grupos en 11 o con el empate resuelto por código", {
  casos <- .tec_casos()
  verdes <- function() sum(vapply(casos, function(k) !length(.tec_diferencias(k)), logical(1)))
  todos <- verdes()
  expect_identical(todos, length(casos))
  original <- .tablero_grupos_elegidos
  # Tope en 11: los casos de más de 12 grupos fallan.
  local({
    local_mocked_bindings(.tablero_grupos_elegidos = function(categorias, pedidos = NULL) {
      g <- original(categorias, pedidos)
      if (length(g$elegidos) > 11L) { g$elegidos <- g$elegidos[1:11]; g$etiquetas <- g$etiquetas[1:11] }
      g
    })
    expect_lt(verdes(), todos)
  })
  # Empate por código: el caso de los dos empatados en el puesto 12 falla.
  local({
    local_mocked_bindings(.tablero_grupos_elegidos = function(categorias, pedidos = NULL) {
      orden <- order(vapply(categorias, function(g) as.character(g$codigo), ""))
      original(categorias[orden], pedidos)
    })
    empate <- Filter(function(k) grepl("empatados en el puesto 12", k$nombre), casos)[[1]]
    expect_gt(length(.tec_diferencias(empate)), 0L)
  })
})

test_that("el tope de grupos es el de partes de una consulta y el del editor", {
  expect_identical(TABLERO_MAX_GRUPOS_COMPARAR, TABLERO_MAX_PARTES)
  expect_identical(TABLERO_MAX_GRUPOS_COMPARAR, 12L)
})

# --- 3. Revisión contra la base ---------------------------------------------------------------

# Avisos de "comparar por" de la entrada de un caso, con una base sintética que trae las
# categorías del caso como las del instrumento.
.tec_revision <- function(caso) {
  b <- .tec_bloque(caso)
  comparar <- caso$escena$comparar
  por_var <- lapply(caso$categorias, function(cs) list(sirve_como_corte = TRUE, categorias = cs, opciones = list()))
  activa <- caso$tablero$base_activa
  e <- list(bloque = b$id, lado = caso$entrada$lado, filtro = caso$entrada$filtro %||% list(),
            comparar_grupos = caso$entrada$comparar_grupos)
  lado <- list(bloque = b, pagina = caso$pagina, base = b$consulta$base_datos %||% activa)
  .tablero_escena_avisos_comparar(comparar, e, lado, .tablero_filtros_del_lado(caso$escena$filtro %||% list(), e$filtro),
                                  por_var, NULL, varias = !is.null(activa), activa = activa,
                                  documento = list(proteccion = caso$tablero$proteccion, cortes = caso$tablero$cortes))
}

test_that("revisión: los avisos que fija el fixture y las causas del documento, con su motivo", {
  casos <- .tec_casos()
  con_revision <- 0L
  for (k in casos) {
    if (!is.null(k$esperado$motivo)) next
    avisos <- .tec_revision(k)
    codigos <- vapply(avisos, `[[`, "", "codigo")
    rev <- k$esperado$revision
    tipo <- k$esperado$causa$tipo
    if (!is.null(rev)) {
      con_revision <- con_revision + 1L
      hit <- Filter(function(a) identical(a$codigo, rev$aviso) && identical(a$motivo, rev$motivo), avisos)
      expect_length(hit, 1L)
      if (!is.null(rev$valor)) expect_identical(hit[[1]]$valor, rev$valor, info = k$nombre)
      expect_true(all(c("campo", "bloque", "valor") %in% names(hit[[1]])), info = k$nombre)
    } else if (!is.null(tipo) && tipo %in% c("misma", "estricta", "mapa_sin_declarar")) {
      hit <- Filter(function(a) identical(a$codigo, "comparar_no_aplica"), avisos)
      expect_identical(vapply(hit, `[[`, "", "motivo"), tipo, info = k$nombre)
    } else {
      expect_false(any(c("comparar_no_aplica", "comparar_grupos_no_aplica") %in% codigos), info = k$nombre)
    }
  }
  expect_identical(con_revision, 3L)
})

test_that("revisión: un grupo guardado ausente se pone rojo si se deja de mirar", {
  k <- Filter(function(k) grepl("grupo guardado que no existe", k$nombre), .tec_casos())[[1]]
  expect_true("comparar_grupos_no_aplica" %in% vapply(.tec_revision(k), `[[`, "", "codigo"))
  k$entrada$comparar_grupos <- list("1", "2")
  expect_false("comparar_grupos_no_aplica" %in% vapply(.tec_revision(k), `[[`, "", "codigo"))
})

# --- 4. Claves de la entrada --------------------------------------------------------------------

.tec_doc <- function() .tablero_normalizar(.tec_leer("documento-v1-completo.json"))
.tec_paso <- function(doc, id) which(vapply(doc$recorridos[[1]]$pasos, `[[`, "", "id") == id)
.tec_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

test_that("forma y grupos de comparar: valores cerrados y una lista de 2 a 12 códigos distintos", {
  expect_identical(TABLERO_FORMAS_COMPARAR, c("donas", "pegadas", "puntos", "apiladas", "calor", "tabla", "cifras",
                                              "lista", "superpuestas", "paneles"))
  expect_true(all(c("comparar_forma", "comparar_grupos") %in% .TABLERO_CLAVES_ENTRADA))
  doc <- .tec_doc()
  i <- .tec_paso(doc, "e_dos_lado")
  con <- function(forma, grupos) {
    d <- doc
    d$recorridos[[1]]$pasos[[i]]$encuadre$bloques[[1]]$comparar_forma <- forma
    d$recorridos[[1]]$pasos[[i]]$encuadre$bloques[[1]]$comparar_grupos <- grupos
    .tec_error(.tablero_normalizar(d))
  }
  ok <- function(forma, grupos) { d <- doc
    d$recorridos[[1]]$pasos[[i]]$encuadre$bloques[[1]][c("comparar_forma", "comparar_grupos")] <- list(forma, grupos)
    .tablero_normalizar(d)$recorridos[[1]]$pasos[[i]]$encuadre$bloques[[1]] }
  # Se leen y se conservan.
  e <- ok("donas", list("1", 3))
  expect_identical(e$comparar_forma, "donas")
  expect_identical(e$comparar_grupos, list("1", "3"))
  # Cada fila de la tabla 2.2 con su código y su campo.
  casos <- list(
    list("calorGirado", NULL, "encuadre.bloques.comparar_forma"),
    list("barras", NULL, "encuadre.bloques.comparar_forma"),
    list(NULL, "1", "encuadre.bloques.comparar_grupos"),
    list(NULL, list("1"), "encuadre.bloques.comparar_grupos"),
    list(NULL, list("1", ""), "encuadre.bloques.comparar_grupos"),
    list(NULL, list("1", "1"), "encuadre.bloques.comparar_grupos"),
    list(NULL, as.list(as.character(1:13)), "encuadre.bloques.comparar_grupos"),
    list(NULL, list(a = "1", b = "2"), "encuadre.bloques.comparar_grupos"))
  for (c in casos) {
    err <- con(c[[1]], c[[2]])
    expect_identical(err$code, "E_TABLERO_INVALIDO", info = c[[3]])
    expect_identical(err$details$campo, c[[3]], info = paste(deparse(c[[1]]), deparse(c[[2]])))
  }
  expect_null(con(NULL, as.list(as.character(1:12))))
})

test_that("forma y grupos de comparar solo van en una escena que compara", {
  doc <- .tec_doc()
  i <- .tec_paso(doc, "e_uno_texto")
  expect_null(doc$recorridos[[1]]$pasos[[i]]$estado$comparar)
  for (k in c("comparar_forma", "comparar_grupos")) {
    d <- doc
    d$recorridos[[1]]$pasos[[i]]$encuadre$bloques[[1]][[k]] <- if (k == "comparar_forma") "donas" else list("1", "2")
    err <- .tec_error(.tablero_normalizar(d))
    expect_identical(err$code, "E_TABLERO_INVALIDO", info = k)
    expect_identical(err$details$campo, paste0("encuadre.bloques.", k))
    expect_match(err$message, "solo van en una escena que compara", fixed = TRUE)
  }
})

test_that("un documento sin las claves se lee con las dos en null y el GET las escribe", {
  crudo <- .tec_leer("documento-v1-completo.json")
  for (r in seq_along(crudo$recorridos)) for (p in seq_along(crudo$recorridos[[r]]$pasos)) {
    for (j in seq_along(crudo$recorridos[[r]]$pasos[[p]]$encuadre$bloques)) {
      crudo$recorridos[[r]]$pasos[[p]]$encuadre$bloques[[j]][c("comparar_forma", "comparar_grupos")] <- NULL
    }
  }
  t <- .tablero_normalizar(crudo)
  entradas <- unlist(lapply(t$recorridos[[1]]$pasos, function(p) p$encuadre$bloques), recursive = FALSE)
  expect_gt(length(entradas), 5L)
  for (e in entradas) {
    expect_true(all(c("comparar_forma", "comparar_grupos") %in% names(e)))
    expect_null(e$comparar_forma)
    expect_null(e$comparar_grupos)
  }
  cuerpo <- .tablero_cuerpo_json(list(ok = TRUE, documento = t))
  expect_match(cuerpo, '"comparar_forma":null,"comparar_grupos":null', fixed = TRUE)
})
