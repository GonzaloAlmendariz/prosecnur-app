# Plantillas del tablero (plan del Dashboard, etapa E1): blanco y Panorama.
#
# Lo que fija este archivo: la plantilla devuelve un documento tablero/v1 válido
# sin guardarlo; Panorama elige sus preguntas por código, tipo y casos (nunca
# por rótulo), solo usa medidas que el motor calcula y se resuelve entera en los
# tres proyectos de referencia.

source("setup-load-all.R")

.tpl_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tpl_abrir <- function(slug, envir = parent.frame()) {
  pulso <- .tpl_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.tpl_codigo <- function(expr) {
  e <- tryCatch({ force(expr); NULL }, api_error = function(e) e)
  if (is.null(e)) return(NA_character_)
  e$code
}

test_that("blanco es una página vacía, sin filtros ni logos", {
  sid <- .tpl_abrir("acnur_acg")
  p <- .tablero_plantilla(sid, "blanco")
  doc <- p$documento
  expect_identical(.tablero_normalizar(doc), doc)
  expect_length(doc$paginas, 1L)
  expect_length(doc$paginas[[1]]$bloques, 0L)
  expect_identical(doc$cortes$variables, list())
  expect_identical(doc$identidad$logos, list())
  expect_identical(p$avisos, list())
})

test_that("una clave que no existe falla con su código", {
  sid <- .tpl_abrir("acnur_acg")
  e <- tryCatch(.tablero_plantilla(sid, "informe"), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PLANTILLA")
  expect_identical(e$status, 400)
  expect_true("panorama" %in% unlist(e$details$admitidas))
  expect_identical(.tpl_codigo(.tablero_plantilla(sid, NULL)), "E_TABLERO_PLANTILLA")
})

for (slug in c("acnur_acg", "acrconta", "acnur_pdm")) {
  test_that(sprintf("Panorama es válida, no se guarda y se resuelve entera (%s)", slug), {
    sid <- .tpl_abrir(slug)
    antes <- session_get(sid)
    p <- .tablero_plantilla(sid, "panorama")
    doc <- p$documento
    # Válida, idempotente y sin escribir la sesión.
    expect_identical(.tablero_normalizar(doc), doc)
    expect_identical(session_get(sid)$dashboard_tablero, antes$dashboard_tablero)
    expect_identical(isTRUE(session_get(sid)$project_dirty), isTRUE(antes$project_dirty))
    expect_identical(doc$identidad$logos, list())

    expect_length(doc$paginas, 1L)
    pg <- doc$paginas[[1]]
    expect_identical(pg$id, "panorama")
    expect_identical(pg$nombre, "Panorama")
    expect_null(pg$filtro)
    tipos <- vapply(pg$bloques, `[[`, "", "tipo")
    expect_identical(tipos[[1]], "cifra")
    expect_identical(pg$bloques[[1]]$consulta$medida, "conteo")
    barras <- pg$bloques[tipos == "barras"]
    expect_gte(length(barras), 3L)
    expect_lte(length(barras), 5L)

    # Cada barra y cada filtro son de una opción con 2 a 8 categorías, por código.
    fuente <- .tablero_fuente(sid)
    resumen <- .tablero_fuente_resumen(fuente)
    por_var <- stats::setNames(resumen$variables, vapply(resumen$variables, `[[`, "", "variable"))
    for (b in barras) {
      v <- b$consulta$variables[[1]]
      expect_identical(b$consulta$medida, "frecuencia", info = v)
      expect_identical(por_var[[v]]$tipo, "unica", info = v)
      expect_gte(length(por_var[[v]]$opciones), 2L)
      expect_lte(length(por_var[[v]]$opciones), 8L)
    }
    filtros <- unlist(doc$cortes$variables)
    expect_gte(length(filtros), 1L)
    expect_lte(length(filtros), 3L)
    expect_false(doc$cortes$cruzar_dos)
    for (v in filtros) {
      cats <- Filter(function(c) c$n > 0L, por_var[[v]]$categorias)
      expect_true(isTRUE(por_var[[v]]$sirve_como_corte), info = v)
      expect_lt(por_var[[v]]$bateria, 3L)   # una pregunta de una escala no es filtro de partida
      expect_gte(length(cats), 2L)
      expect_lte(length(cats), 8L)
      expect_true(all(vapply(cats, function(c) c$n >= doc$minimo_casos$suprimir, logical(1))), info = v)
    }
    # Una barra no repite un filtro.
    expect_length(intersect(filtros, vapply(barras, function(b) b$consulta$variables[[1]], "")), 0L)

    # Solo medidas que el motor calcula, y se resuelve sin filtro y con cada categoría de cada filtro.
    expect_silent(.tablero_exigir_calculable_documento(doc))
    res <- .tablero_resolver_bloques(fuente, pg$bloques, doc$cortes, NULL, doc$minimo_casos, pagina = pg)
    expect_identical(names(res), vapply(pg$bloques, `[[`, "", "id"))
    for (v in filtros) for (cat in por_var[[v]]$categorias) {
      if (cat$n < 1L) next
      r <- .tablero_resolver_bloques(fuente, pg$bloques, doc$cortes, list(list(variable = v, codigo = cat$codigo)),
                                     doc$minimo_casos, pagina = pg)
      expect_length(r, length(pg$bloques))
    }
    # Y cabe en el tope de estados del paquete.
    categorias <- .tablero_paquete_categorias(fuente, doc)
    expect_lte(.tablero_paquete_contar_estados(categorias, doc$cortes$cruzar_dos), TABLERO_PAQUETE_MAX_ESTADOS)
  })
}

test_that("Panorama elige por código, tipo y casos: borrar todos los rótulos no cambia la elección (acnur_acg)", {
  sid <- .tpl_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  con_rotulos <- .tablero_plantilla_panorama(fuente)
  sin <- fuente
  sin$survey$label <- NA_character_
  sin$orders_list <- lapply(sin$orders_list, function(e) { e$labels <- rep("x", length(e$labels)); e })
  # La elección es la misma; solo cambian los títulos, que sí son los rótulos.
  sin_titulos <- function(d) { d$paginas[[1]]$bloques <- lapply(d$paginas[[1]]$bloques, function(b) { b$aspecto <- NULL; b }); d }
  expect_identical(sin_titulos(.tablero_plantilla_panorama(sin)$documento), sin_titulos(con_rotulos$documento))
})

test_that("sin preguntas que sirvan, Panorama trae solo la cifra de casos y lo avisa", {
  sid <- .tpl_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  # Una base donde ninguna pregunta de una opción tiene casos: todas en NA.
  vacias <- fuente
  unicas <- as.character(fuente$survey$name[grepl("^select_one", fuente$survey$type)])
  for (v in intersect(unicas, names(vacias$data))) vacias$data[[v]] <- NA
  p <- .tablero_plantilla_panorama(vacias)
  expect_identical(vapply(p$documento$paginas[[1]]$bloques, `[[`, "", "tipo"), "cifra")
  expect_identical(p$documento$cortes$variables, list())
  expect_setequal(vapply(p$avisos, `[[`, "", "codigo"), c("sin_barras", "sin_filtros"))
})

test_that("una pregunta de una batería de tres o más con la misma lista no es filtro de partida (acnur_acg)", {
  sid <- .tpl_abrir("acnur_acg")
  filtros <- unlist(.tablero_plantilla(sid, "panorama")$documento$cortes$variables)
  expect_false("A1_leg" %in% filtros)
  expect_identical(filtros, c("M5_district", "M3_edu", "C1_negative"))
})

test_that("Panorama lleva el nombre del estudio y titula cada bloque con el enunciado de su pregunta (acnur_acg)", {
  sid <- .tpl_abrir("acnur_acg")
  # Sin nombre declarado ni del proyecto: título vacío, nunca un identificador.
  doc <- .tablero_plantilla(sid, "panorama")$documento
  expect_identical(doc$identidad$titulo, "")
  expect_identical(doc$identidad$subtitulo, "")
  # El nombre del proyecto, si no hay Ficha.
  s <- session_get(sid); s$estudio$nombre <- "Convivencia 2026"; .session_env[[sid]] <- s
  expect_identical(.tablero_plantilla(sid, "panorama")$documento$identidad$titulo, "Convivencia 2026")
  # La Ficha del estudio manda.
  .planner_declarar(sid, "estudio", list(nombre = "Convivencia e integración en Lima"), 0L)
  doc <- .tablero_plantilla(sid, "panorama")$documento
  expect_identical(doc$identidad$titulo, "Convivencia e integración en Lima")
  expect_identical(.tablero_plantilla(sid, "blanco")$documento$identidad$titulo, "Convivencia e integración en Lima")

  sv <- as.data.frame(.tablero_fuente(sid)$survey)
  bloques <- doc$paginas[[1]]$bloques
  expect_identical(bloques[[1]]$aspecto$titulo, "Casos")
  # Las barras con el enunciado de su pregunta; la Escala de la batería lleva el nombre de su sección.
  for (b in Filter(function(b) identical(b$tipo, "barras"), bloques)) {
    v <- b$consulta$variables[[1]]
    expect_identical(b$aspecto$titulo, as.character(sv$label[match(v, sv$name)]), info = v)   # tal cual, sin recortar
  }
})

test_that("empacar iguala el alto de cada fila: ningún bloque deja un espacio en blanco debajo", {
  b <- function(id, ancho, alto) list(id = id, posicion = list(ancho = ancho, alto = alto))
  out <- .tablero_plantilla_empacar(list(b("a", 4L, 5L), b("b", 4L, 8L), b("c", 4L, 4L), b("d", 6L, 4L), b("e", 6L, 6L)))
  pos <- lapply(out, `[[`, "posicion")
  expect_equal(vapply(pos, `[[`, 1L, "alto"), c(8L, 8L, 8L, 6L, 6L))
  expect_equal(vapply(pos, `[[`, 1L, "fila"), c(0L, 0L, 0L, 8L, 8L))
  expect_equal(vapply(pos, `[[`, 1L, "col"), c(0L, 4L, 8L, 0L, 6L))
})
