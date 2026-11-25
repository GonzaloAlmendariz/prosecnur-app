# Forma del fixture compartido del pedido comparado (contrato comparar-guardar-publicar, 4.2):
# `fixtures/tablero/escenas-pedidos-comparados.json`. Es un test del fixture, no de la regla: comprueba que cada caso
# trae todas sus claves, que sus valores están en los vocabularios cerrados del contrato y que el esperado es coherente
# con sus propias categorías (códigos que existen, de 2 a 12 grupos, orden del cuestionario). La regla la prueban
# `test-dashboard-tablero-escenas-comparar.R` en R y `pedidoComparado.fixture.test.ts` en TypeScript.
# También revisa los invariantes de `escenas-consultas-comparadas.nuevo.json`, la versión que reemplazará al fixture de
# consultas comparadas cuando entren los escritores.

.fx_leer <- function(archivo) {
  ruta <- testthat::test_path("fixtures", "tablero", archivo)
  jsonlite::fromJSON(paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n"), simplifyVector = FALSE)
}

# Vocabularios cerrados, copiados del contrato (2.1, 3.2, 3.3, 4.1) y de consultaComparada.ts / porPartes.ts.
.FX_FORMAS <- c("donas", "pegadas", "puntos", "apiladas", "calor", "tabla", "cifras", "lista", "superpuestas", "paneles")
.FX_MOTIVOS <- c("sin_consulta", "tipo", "medida", "varias_preguntas", "con_segmento", "con_items", "compara_bases")
.FX_VIAS <- c("cruce", "grupos", "items", "mapas", "paneles_o_sustitucion")
.FX_CAUSAS <- c("filtro", "estricta", "sin_grupos", "un_grupo", "misma", "mapa_sin_declarar")
.FX_CLAVES <- list(
  caso = c("nombre", "tablero", "pagina", "bloque", "escena", "entrada", "categorias", "esperado"),
  tablero = c("proteccion", "cortes"),
  pagina = c("id", "filtro"),
  bloque = c("id", "tipo", "consulta"),
  escena = c("comparar", "filtro"),
  entrada = c("lado", "filtro", "comparar_grupos", "comparar_forma"),
  esperado = c("motivo", "via", "causa", "elegidos", "sin_casos", "con_casos", "sustituida", "partes", "corte_de_grupos")
)

.fx_chr <- function(x) vapply(x, function(v) as.character(v), "")

# Problemas de forma de un caso; vacío si está bien.
.fx_problemas <- function(k) {
  p <- character()
  falta <- function(obj, claves, donde) {
    f <- setdiff(claves, names(obj))
    if (length(f)) p <<- c(p, sprintf("%s sin %s", donde, paste(f, collapse = ", ")))
  }
  falta(k, .FX_CLAVES$caso, "caso")
  if (length(p)) return(p)
  for (parte in setdiff(names(.FX_CLAVES), "caso")) falta(k[[parte]], .FX_CLAVES[[parte]], parte)
  if (length(p)) return(p)

  e <- k$esperado
  comparar <- k$escena$comparar
  cats <- k$categorias[[comparar]]
  if (is.null(cats)) return(c(p, "categorias no trae la pregunta de comparar"))
  cods <- .fx_chr(lapply(cats, `[[`, "codigo"))
  n <- vapply(cats, function(g) as.numeric(g$n), 0)

  if (!k$tablero$proteccion %in% c("aviso", "estricta")) p <- c(p, "proteccion fuera de la lista")
  forma <- k$entrada$comparar_forma
  if (!is.null(forma) && !forma %in% .FX_FORMAS) p <- c(p, sprintf("forma '%s' fuera de la lista del contrato", forma))
  guardados <- k$entrada$comparar_grupos
  if (!is.null(guardados)) {
    g <- .fx_chr(guardados)
    if (length(g) < 2L || length(g) > 12L || anyDuplicated(g) || any(!nzchar(g))) p <- c(p, "comparar_grupos no es un valor que el documento admita")
  }
  if (!is.null(e$motivo) && !e$motivo %in% .FX_MOTIVOS) p <- c(p, "motivo fuera del vocabulario")
  if (!is.null(e$via) && !e$via %in% .FX_VIAS) p <- c(p, "via fuera del vocabulario")
  if (!is.null(e$causa) && !e$causa$tipo %in% .FX_CAUSAS) p <- c(p, "causa fuera del vocabulario")
  if (!is.null(e$motivo) && (!is.null(e$via) || !is.null(e$causa) || length(e$partes))) p <- c(p, "con motivo no hay via, causa ni partes")
  if (is.null(e$motivo) && is.null(e$via)) p <- c(p, "sin motivo tiene que haber via")
  if (!is.null(e$causa) && (!is.null(e$elegidos) || length(e$partes))) p <- c(p, "con causa no hay elegidos ni partes")

  activo <- is.null(e$motivo) && is.null(e$causa)
  if (activo && identical(k$tablero$proteccion, "aviso") && is.null(e$elegidos)) p <- c(p, "en aviso, sin motivo ni causa, tiene que haber elegidos")
  if (activo && identical(k$tablero$proteccion, "estricta") && !is.null(e$elegidos)) p <- c(p, "en estricta el pedido no elige grupos")
  if (!is.null(e$elegidos)) {
    el <- .fx_chr(e$elegidos)
    if (length(el) > 12L) p <- c(p, "más de 12 elegidos")
    if (activo && length(el) < 2L) p <- c(p, "menos de 2 elegidos sin motivo ni causa")
    if (!all(el %in% cods)) p <- c(p, "un elegido no está en categorias")
    else if (is.unsorted(match(el, cods))) p <- c(p, "elegidos fuera del orden del cuestionario")
    if (any(n[match(el, cods)] <= 0, na.rm = TRUE)) p <- c(p, "un elegido no tiene casos")
    if (!identical(.fx_chr(e$sin_casos), cods[n <= 0])) p <- c(p, "sin_casos no son los de n 0")
    if (!identical(as.integer(e$con_casos), sum(n > 0))) p <- c(p, "con_casos no cuenta los de n mayor que 0")
  }

  partes <- e$partes
  parte_de <- vapply(partes, function(x) if (is.null(x$parte)) NA_character_ else as.character(x$parte), "")
  if (activo) {
    via <- e$via
    if (identical(via, "cruce") || !is.null(e$sustituida)) {
      if (length(partes) != 1L || !is.na(parte_de[1])) p <- c(p, "cruce y sustitución piden una sola parte sin código")
    } else if (via %in% c("grupos", "paneles_o_sustitucion", "mapas")) {
      if (!identical(unname(parte_de), .fx_chr(e$elegidos))) p <- c(p, "las partes por grupo no son los elegidos")
      if (identical(via, "mapas") && !all(vapply(partes, function(x) is.null(x$consulta) && !is.null(x$corte), NA))) p <- c(p, "una parte de mapa lleva consulta o no lleva corte")
    } else if (identical(via, "items")) {
      items <- .fx_chr(lapply(k$bloque$consulta$items, `[[`, "id"))
      grupo <- startsWith(parte_de, "@")
      if (!all(parte_de[!grupo] %in% items)) p <- c(p, "una parte de ítem no es un ítem de la fila")
      if (!all(substring(parte_de[grupo], 2L) %in% .fx_chr(e$elegidos))) p <- c(p, "una parte de grupo de la fila no es un elegido")
    }
    for (x in partes) if (!is.null(x$consulta) && !identical(x$consulta$comparar_total, FALSE)) p <- c(p, "una parte pide comparar con el total")
  }
  p
}

test_that("el fixture de pedidos comparados se lee y cada caso tiene la forma del contrato", {
  f <- .fx_leer("escenas-pedidos-comparados.json")
  casos <- f$casos
  expect_true(length(f[["_nota"]]) > 0L)
  # Recorre todos los casos: un fixture vacío no aprueba.
  expect_gte(length(casos), 60L)
  nombres <- vapply(casos, `[[`, "", "nombre")
  expect_false(anyDuplicated(nombres) > 0L)
  for (k in casos) expect_identical(.fx_problemas(k), character(), info = k$nombre)

  # Cobertura: cada vía, cada causa y cada motivo aparece al menos una vez, y hay casos estrictos y con grupos guardados.
  esp <- lapply(casos, `[[`, "esperado")
  vias <- unique(unlist(lapply(esp, function(e) e$via)))
  causas <- unique(unlist(lapply(esp, function(e) e$causa$tipo)))
  motivos <- unique(unlist(lapply(esp, function(e) e$motivo)))
  expect_setequal(vias, .FX_VIAS)
  expect_setequal(causas, .FX_CAUSAS)
  expect_setequal(motivos, .FX_MOTIVOS)
  expect_true(any(vapply(casos, function(k) identical(k$tablero$proteccion, "estricta"), NA)))
  expect_true(any(vapply(casos, function(k) !is.null(k$entrada$comparar_grupos), NA)))
  expect_true(any(vapply(casos, function(k) !is.null(k$entrada$comparar_forma), NA)))
  expect_true(any(vapply(esp, function(e) length(e$elegidos) == 12L, NA)))
  expect_true(any(vapply(esp, function(e) !is.null(e$sustituida), NA)))
})

test_that("la revisión de forma se pone roja con un caso mal escrito", {
  casos <- .fx_leer("escenas-pedidos-comparados.json")$casos
  por_nombre <- function(n) casos[[which(vapply(casos, `[[`, "", "nombre") == n)]]
  base <- por_nombre("16 grupos con dos empatados en el puesto 12: gana el primero del cuestionario")
  expect_identical(.fx_problemas(base), character())

  trece <- base
  trece$esperado$elegidos <- c(trece$esperado$elegidos, list("05"))
  expect_true("más de 12 elegidos" %in% .fx_problemas(trece))

  ajeno <- base
  ajeno$esperado$elegidos[[1]] <- "99"
  expect_true("un elegido no está en categorias" %in% .fx_problemas(ajeno))

  desordenado <- base
  desordenado$esperado$elegidos <- rev(desordenado$esperado$elegidos)
  expect_true("elegidos fuera del orden del cuestionario" %in% .fx_problemas(desordenado))

  uno <- base
  uno$esperado$elegidos <- list("1")
  expect_true("menos de 2 elegidos sin motivo ni causa" %in% .fx_problemas(uno))

  girado <- base
  girado$entrada$comparar_forma <- "calorGirado"
  expect_true(any(grepl("fuera de la lista del contrato", .fx_problemas(girado))))

  sin_clave <- base
  sin_clave$esperado$partes <- NULL
  expect_true(any(grepl("^esperado sin partes", .fx_problemas(sin_clave))))

  estricto <- por_nombre("barras en protección estricta: cruce sin elegir grupos")
  expect_identical(.fx_problemas(estricto), character())
  estricto$esperado$elegidos <- list("1", "2")
  expect_true("en estricta el pedido no elige grupos" %in% .fx_problemas(estricto))
})

test_that("la versión nueva del fixture de consultas comparadas cumple sus invariantes", {
  f <- .fx_leer("escenas-consultas-comparadas.nuevo.json")
  casos <- f$casos
  expect_gte(length(casos), 25L)
  hoy <- .fx_leer("escenas-consultas-comparadas.json")$casos
  # El primer caso no cambia: lo usa el test de rojo de test-dashboard-tablero-escenas-paridad.R.
  expect_identical(casos[[1]][c("nombre", "bloque", "comparar", "esperado", "motivo")], hoy[[1]][c("nombre", "bloque", "comparar", "esperado", "motivo")])
  for (k in casos) {
    expect_true(is.null(k$motivo) || k$motivo %in% .FX_MOTIVOS, info = k$nombre)
    expect_true(is.null(k$via) || k$via %in% .FX_VIAS, info = k$nombre)
    expect_identical(is.null(k$motivo), !is.null(k$via), info = k$nombre)
    expect_identical(!is.null(k$esperado), identical(k$via, "cruce"), info = k$nombre)
  }
  vias <- unique(unlist(lapply(casos, `[[`, "via")))
  expect_setequal(vias, .FX_VIAS)
  # Hay casos de varias preguntas que pasan a cruce.
  expect_true(any(vapply(casos, function(k) identical(k$via, "cruce") && length(k$bloque$consulta$variables) > 1L, NA)))
})
