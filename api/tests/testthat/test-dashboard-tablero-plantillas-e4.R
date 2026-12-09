# Plantillas de la etapa E4 del tablero: Preguntas, Comparaciones y Perfil de la
# muestra, y la lista de plantillas para la pantalla Empezar
# (dashboard_tablero_plantillas.R).
#
# Lo que fija este archivo: cada plantilla devuelve un documento válido sin
# guardarlo, determinista, que elige por tipo de pregunta, sección y casos (nunca
# por rótulo), no confirma escalas, respeta el tope de dos variables por cifra y
# se resuelve en los tres proyectos de referencia; la lista cuenta páginas y
# bloques sin escribir nada y deja fuera, con su causa, la que no aplica.

source("setup-load-all.R")

.tp4_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

# Una sesión por proyecto para todo el archivo: ninguna plantilla escribe la sesión
# (lo comprueba el primer test) y preparar la base es lo que más cuesta.
.tp4_sesiones <- new.env(parent = emptyenv())

.tp4_abrir <- function(slug) {
  if (!is.null(.tp4_sesiones[[slug]])) return(.tp4_sesiones[[slug]])
  pulso <- .tp4_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = testthat::teardown_env())
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = testthat::teardown_env())
  assign(slug, ld$session_id, envir = .tp4_sesiones)
  ld$session_id
}

.tp4_por_var <- function(fuente) {
  r <- .tablero_fuente_resumen(fuente)$variables
  stats::setNames(r, vapply(r, `[[`, "", "variable"))
}

.tp4_vars_de <- function(doc) {
  unlist(lapply(doc$paginas, function(p) lapply(p$bloques, function(b) unlist(b$consulta$variables))))
}

.tp4_sin_titulos <- function(d) {
  d$paginas <- lapply(d$paginas, function(p) {
    p$nombre <- NULL
    p$bloques <- lapply(p$bloques, function(b) { b$aspecto <- NULL; b })
    p
  })
  d
}

for (slug in c("acnur_acg", "acrconta", "acnur_pdm")) {
  test_that(sprintf("la lista cuenta lo que trae cada plantilla, sin escribir nada (%s)", slug), {
    sid <- .tp4_abrir(slug)
    antes <- session_get(sid)
    l <- .tablero_plantillas_lista(sid)
    expect_identical(session_get(sid)$dashboard_tablero, antes$dashboard_tablero)
    expect_identical(isTRUE(session_get(sid)$project_dirty), isTRUE(antes$project_dirty))
    claves <- vapply(l$plantillas, `[[`, "", "clave")
    expect_true(all(c("panorama", "blanco") %in% claves))
    expect_identical(claves, intersect(names(.TABLERO_PLANTILLAS_INFO), claves))
    no_aplican <- vapply(l$avisos, `[[`, "", "clave")
    expect_setequal(c(claves, no_aplican), names(.TABLERO_PLANTILLAS_INFO))
    for (p in l$plantillas) {
      expect_true(nzchar(p$nombre) && nzchar(p$descripcion), info = p$clave)
      doc <- .tablero_plantilla(sid, p$clave)$documento
      expect_identical(p$paginas, length(doc$paginas), info = p$clave)
      expect_identical(p$bloques, sum(vapply(doc$paginas, function(pg) length(pg$bloques), integer(1))), info = p$clave)
    }
  })

  test_that(sprintf("Preguntas, Comparaciones y Perfil son válidas, deterministas y se resuelven sin filtro (%s)", slug), {
    sid <- .tp4_abrir(slug)
    fuente <- .tablero_fuente(sid)
    por_var <- .tp4_por_var(fuente)
    claves <- vapply(.tablero_plantillas_lista(sid)$plantillas, `[[`, "", "clave")
    for (k in intersect(c("preguntas", "comparaciones", "perfil"), claves)) {
      doc <- .tablero_plantilla(sid, k)$documento
      expect_identical(.tablero_normalizar(doc), doc, info = k)
      expect_identical(.tablero_plantilla(sid, k)$documento, doc, info = k)   # determinista
      # No confirma escalas ni propone agrupaciones ni logos: lo decide el analista.
      # Las escalas van por base (contrato E3 §15): sin ninguna confirmada es un objeto vacío.
      expect_identical(doc$escalas, stats::setNames(list(), character(0)), info = k)
      expect_length(doc$agrupaciones, 0L)
      expect_identical(doc$identidad$logos, list())
      expect_false(doc$cortes$cruzar_dos)
      expect_silent(.tablero_exigir_calculable_documento(doc))
      for (v in .tp4_vars_de(doc)) expect_false(is.null(por_var[[v]]), info = paste(k, v))
      for (pg in doc$paginas) {
        res <- .tablero_resolver_bloques(fuente, pg$bloques, doc$cortes, NULL, doc$minimo_casos, pagina = pg, documento = doc)
        expect_identical(names(res), vapply(pg$bloques, `[[`, "", "id"), info = paste(k, pg$id))
      }
      # Tope de dos variables por cifra: un segmento más un filtro del lector.
      for (pg in doc$paginas) for (b in pg$bloques) {
        seg <- if (!is.null(b$consulta) && b$consulta$medida %in% c("cruce", "promedio")) b$consulta$cruce else NULL
        if (!is.null(seg)) expect_true(seg %in% unlist(doc$cortes$variables), info = b$id)
        expect_lte(length(seg) + 1L, TABLERO_TOPE_VARIABLES)
      }
    }
  })
}

test_that("Preguntas: una página por sección raíz, cada pregunta una sola vez y las baterías en Escala (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  por_var <- .tp4_por_var(fuente)
  doc <- .tablero_plantilla(sid, "preguntas")$documento
  vars <- .tp4_vars_de(doc)
  expect_false(anyDuplicated(vars) > 0L)
  # Entran todas las preguntas de opciones y numéricas con casos, salvo las de una sola respuesta en
  # toda la base (el consentimiento) y la original de una recodificada (va la recodificada).
  con_casos <- names(Filter(function(v) .tablero_plantilla_con_casos(v) && !.tablero_plantilla_una_respuesta(v),
                            .tablero_plantilla_sin_originales(por_var)))
  expect_false("consent" %in% vars)
  expect_true("D1_information_recod" %in% vars)
  expect_false("D1_information" %in% vars)
  expect_setequal(vars, con_casos)
  # El orden de las páginas es el de las secciones raíz en el cuestionario.
  raiz_de <- vapply(por_var[vars], function(v) as.character(v$seccion_raiz$id %||% ""), "")
  primera <- vapply(doc$paginas, function(p) raiz_de[[unlist(p$bloques[[1]]$consulta$variables)[[1]]]], "")
  expect_identical(unique(primera), unique(raiz_de))
  for (pg in doc$paginas) {
    expect_lte(length(pg$bloques), .TABLERO_PREGUNTAS_POR_PAGINA)
    # Cada página tiene preguntas de una sola sección raíz.
    r <- unique(raiz_de[unlist(lapply(pg$bloques, function(b) unlist(b$consulta$variables)))])
    expect_length(r, 1L)
    for (b in pg$bloques) {
      v <- unlist(b$consulta$variables)
      tipo <- por_var[[v[[1]]]]$tipo
      esperado <- if (length(v) > 1L) "escala" else switch(tipo, unica = "barras", multiple = "multiple", numerica = "cifra")
      expect_identical(b$tipo, esperado, info = b$id)
      if (length(v) > 1L) {
        expect_lte(length(v), TABLERO_MAX_PARTES)
        expect_length(unique(vapply(por_var[v], `[[`, "", "lista")), 1L)
        expect_identical(b$consulta$medida, "frecuencia")
      }
    }
  }
  # El nombre de la página es el rótulo de su sección, tal cual.
  sv <- as.data.frame(fuente$survey)
  con_seccion <- Filter(function(p) nzchar(raiz_de[[unlist(p$bloques[[1]]$consulta$variables)[[1]]]]), doc$paginas)
  for (p in con_seccion) {
    r <- raiz_de[[unlist(p$bloques[[1]]$consulta$variables)[[1]]]]
    expect_identical(sub(" \\([0-9]+ de [0-9]+\\)$", "", p$nombre), trimws(as.character(sv$label[match(r, sv$name)])))
  }
})

test_that("Preguntas parte una sección con más de 9 bloques y nunca pasa de 12 preguntas por Escala", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  vars <- .tablero_fuente_resumen(fuente)$variables
  # Todas las preguntas en una sola sección y sin baterías: más de 9 bloques.
  una <- lapply(seq_along(vars), function(i) {
    v <- vars[[i]]; v$seccion_raiz <- list(id = "todo", etiqueta = "Todo"); v$lista <- sprintf("l%d", i); v
  })
  doc <- .tablero_plantilla_preguntas(fuente, variables = una)$documento
  expect_gt(length(doc$paginas), 1L)
  expect_match(doc$paginas[[1]]$nombre, "^Todo \\(1 de [0-9]+\\)$")
  expect_false(anyDuplicated(vapply(doc$paginas, `[[`, "", "id")) > 0L)
  # Una batería de 14 preguntas de una opción con la misma lista: dos Escalas, de 12 y de 2.
  unicas <- Filter(function(v) identical(v$tipo, "unica") && .tablero_plantilla_con_casos(v) &&
                     !.tablero_plantilla_una_respuesta(v), vars)
  expect_gte(length(unicas), 14L)
  unicas <- unicas[1:14]
  bat <- lapply(unicas, function(v) { v$seccion_raiz <- list(id = "b", etiqueta = "B"); v$seccion <- v$seccion_raiz; v$lista <- "misma"; v })
  d2 <- .tablero_plantilla_preguntas(fuente, variables = bat)$documento
  largos <- vapply(d2$paginas[[1]]$bloques, function(b) length(b$consulta$variables), integer(1))
  expect_identical(largos, c(12L, 2L))
  # Si el último tramo queda con una sola pregunta, va en sus barras, no en una Escala de una.
  d3 <- .tablero_plantilla_preguntas(fuente, variables = bat[1:13])$documento
  expect_identical(vapply(d3$paginas[[1]]$bloques, `[[`, "", "tipo"), c("escala", "barras"))
})

test_that("Comparaciones cruza las preguntas principales por los filtros, sin mapa de calor (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  por_var <- .tp4_por_var(fuente)
  doc <- .tablero_plantilla(sid, "comparaciones")$documento
  elegidas <- .tablero_plantilla_elegir(unname(por_var), doc$minimo_casos, .TABLERO_COMPARACIONES_FILTROS)
  expect_identical(unlist(doc$cortes$variables), elegidas$filtros)
  bloques <- doc$paginas[[1]]$bloques
  cruces <- Filter(function(b) identical(b$tipo, "cruce"), bloques)
  expect_length(cruces, length(elegidas$filtros) * length(elegidas$barras))
  for (b in cruces) {
    expect_identical(b$consulta$medida, "cruce")
    expect_true(unlist(b$consulta$variables) %in% elegidas$barras)
  }
  # Sin mapa de calor: su cifra (opción, agrupación o promedio) la elige el analista.
  expect_identical(unique(vapply(bloques, `[[`, "", "tipo")), "cruce")
  # Con el filtro de la otra variable cada cruce queda en el tope (segmento más un filtro).
  pg <- doc$paginas[[1]]
  f2 <- elegidas$filtros[[2]]
  cat2 <- .tablero_ee_categorias(fuente, f2)[[1]]
  r <- .tablero_resolver_bloques(fuente, cruces[1], doc$cortes, list(list(variable = f2, codigo = cat2)),
                                 doc$minimo_casos, pagina = pg, documento = doc)
  expect_length(r[[1]]$corte, 1L)
})

test_that("los bloques de varias preguntas de una plantilla guardan el enunciado de cada una (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  doc <- .tablero_plantilla(sid, "preguntas")$documento
  varias <- Filter(function(b) length(b$consulta$variables) >= 2L, unlist(lapply(doc$paginas, `[[`, "bloques"), recursive = FALSE))
  expect_gt(length(varias), 0L)
  for (b in varias) {
    vars <- unlist(b$consulta$variables)
    en <- b$aspecto$enunciados
    expect_setequal(names(en), vars)
    for (v in vars) expect_identical(en[[v]], .tablero_enunciado(fuente, v), info = paste(b$id, v))
  }
  # Un bloque de una pregunta no lo lleva: su título ya es el enunciado.
  una <- Filter(function(b) length(b$consulta$variables) == 1L, unlist(lapply(doc$paginas, `[[`, "bloques"), recursive = FALSE))
  expect_true(all(vapply(una, function(b) is.null(b$aspecto$enunciados), logical(1))))
})

test_that("si Cruces tiene otras filas que la analítica, los cruces de Comparaciones no responden a filtros y lo avisan (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  orig <- .tablero_fuente_cruces
  local_mocked_bindings(.tablero_fuente_cruces = function(fuente, segmento) {
    fc <- orig(fuente, segmento)
    fc$data <- fc$data[-1, , drop = FALSE]
    fc
  })
  out <- .tablero_plantilla_comparaciones(fuente)
  bloques <- out$documento$paginas[[1]]$bloques
  expect_true(all(vapply(bloques, function(b) isFALSE(b$consulta$cortes), logical(1))))
  av <- Filter(function(a) identical(a$codigo, "cruce_sin_filtros"), out$avisos)
  expect_length(av, 1L)
  expect_setequal(unlist(av[[1]]$variables), unlist(out$documento$cortes$variables))
  # Con las mismas filas, responden a los filtros y no hay aviso.
  local_mocked_bindings(.tablero_fuente_cruces = orig)
  out2 <- .tablero_plantilla_comparaciones(fuente)
  expect_false(any(vapply(out2$documento$paginas[[1]]$bloques, function(b) isFALSE(b$consulta$cortes), logical(1))))
  expect_false("cruce_sin_filtros" %in% vapply(out2$avisos, `[[`, "", "codigo"))
})

test_that("Perfil trae casos, ficha técnica y las preguntas que sirven como filtro (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  por_var <- .tp4_por_var(fuente)
  doc <- .tablero_plantilla(sid, "perfil")$documento
  bloques <- doc$paginas[[1]]$bloques
  tipos <- vapply(bloques, `[[`, "", "tipo")
  expect_identical(tipos[1:2], c("cifra", "ficha_tecnica"))
  expect_null(bloques[[2]]$consulta)
  barras <- bloques[tipos == "barras"]
  expect_gte(length(barras), 1L)
  expect_lte(length(barras), .TABLERO_PERFIL_BARRAS)
  for (b in barras) {
    expect_true(.tablero_panorama_sirve_filtro(por_var[[unlist(b$consulta$variables)]], doc$minimo_casos))
  }
  expect_identical(unlist(doc$cortes$variables),
                   utils::head(vapply(barras, function(b) unlist(b$consulta$variables), ""), .TABLERO_PANORAMA_FILTROS))
})

test_that("las plantillas eligen sin leer rótulos: borrarlos solo cambia los títulos (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  sin <- fuente
  sin$survey$label <- NA_character_
  sin$orders_list <- lapply(sin$orders_list, function(e) { e$labels <- rep("x", length(e$labels)); e })
  for (k in c("preguntas", "comparaciones", "perfil")) {
    a <- .tablero_plantilla_armar(k, fuente, TABLERO_MINIMO_DEFECTO)$documento
    b <- .tablero_plantilla_armar(k, sin, TABLERO_MINIMO_DEFECTO)$documento
    expect_identical(.tp4_sin_titulos(b), .tp4_sin_titulos(a), info = k)
  }
})

test_that("sin preguntas que sirvan como filtro, Comparaciones y Perfil no se listan y dicen por qué; pedirlas falla con 409", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  vacias <- fuente
  unicas <- as.character(fuente$survey$name[grepl("^select_one", fuente$survey$type)])
  for (v in intersect(unicas, names(vacias$data))) vacias$data[[v]] <- NA
  local_mocked_bindings(.tablero_fuente = function(sid, ...) vacias)
  l <- .tablero_plantillas_lista(sid)
  claves <- vapply(l$plantillas, `[[`, "", "clave")
  expect_false(any(c("comparaciones", "perfil") %in% claves))
  expect_true(all(c("panorama", "blanco") %in% claves))
  av <- Filter(function(a) a$clave %in% c("comparaciones", "perfil"), l$avisos)
  expect_length(av, 2L)
  for (a in av) {
    expect_identical(a$codigo, "plantilla_no_aplica")
    expect_match(a$mensaje, "sirve como filtro")
  }
  e <- tryCatch(.tablero_plantilla(sid, "perfil"), api_error = function(e) e)
  expect_identical(e$code, "E_TABLERO_PLANTILLA")
  expect_identical(e$status, 409)
  expect_match(e$details$motivo, "sirve como filtro")
})

test_that("GET /plantillas responde la lista y no marca el proyecto (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  pr <- mount_dashboard_tablero(plumber::pr())
  eps <- unlist(pr$endpoints, recursive = FALSE)
  hit <- which(vapply(eps, function(e) identical(e$path, "/api/dashboard/tablero/plantillas") && "GET" %in% e$verbs, logical(1)))
  expect_length(hit, 1L)
  req <- new.env(parent = emptyenv()); req$HTTP_X_PULSO_SESSION <- sid
  res <- new.env(parent = emptyenv()); res$status <- 200L; res$setHeader <- function(...) invisible(NULL)
  out <- eps[[hit]]$getFunc()(req, res)
  expect_identical(as.integer(res$status), 200L)
  expect_true(out$ok)
  expect_identical(vapply(out$plantillas, `[[`, "", "clave")[[1]], "panorama")
  expect_false(isTRUE(session_get(sid)$project_dirty))
  txt <- .tablero_cuerpo_json(out)
  expect_match(txt, "\"paginas\":[0-9]+", perl = TRUE)
  expect_match(txt, "\"avisos\":[", fixed = TRUE)
})

test_that("Preguntas en un formulario sin secciones: una página 'Preguntas' con todas, baterías incluidas (sin E_INTERNAL)", {
  # Estudio sintético de servicio educativo (QA 2026-12-08): ninguna pregunta está en un grupo. Contar las
  # baterías de cada sección indexaba una tabla por la clave vacía y fallaba con "subscript out of bounds".
  v <- function(nm, lista = "acuerdo") list(
    variable = nm, tipo = "unica", lista = lista, seccion = NULL, seccion_raiz = NULL, bateria = 3L, sirve_como_corte = TRUE,
    opciones = list(list(codigo = "1"), list(codigo = "2")), categorias = list(list(codigo = "1", n = 10L), list(codigo = "2", n = 12L)))
  vars <- list(v("g1"), v("g2"), v("g3"), v("sexo", lista = "sexo"))
  fuente <- list(survey = data.frame(name = c("g1", "g2", "g3", "sexo"), label = c("A", "B", "C", "Sexo"), stringsAsFactors = FALSE))
  out <- .tablero_plantilla_preguntas(fuente, variables = vars)
  expect_null(out$no_aplica)
  paginas <- out$documento$paginas
  expect_length(paginas, 1L)
  expect_identical(paginas[[1]]$nombre, "Preguntas")
  tipos <- vapply(paginas[[1]]$bloques, `[[`, "", "tipo")
  expect_identical(tipos, c("escala", "barras"))
  expect_identical(unlist(paginas[[1]]$bloques[[1]]$consulta$variables), c("g1", "g2", "g3"))
  # La lista de plantillas arma Preguntas por el mismo camino.
  expect_null(.tablero_plantilla_armar("preguntas", fuente, TABLERO_MINIMO_DEFECTO, vars)$no_aplica)
})

test_that("Preguntas trae los filtros de partida de Panorama y avisa las preguntas de una sola respuesta (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  p <- .tablero_plantilla(sid, "preguntas")
  expect_identical(p$documento$cortes$variables, .tablero_plantilla(sid, "panorama")$documento$cortes$variables)
  expect_gt(length(p$documento$cortes$variables), 0L)
  aviso <- Filter(function(a) identical(a$codigo, "preguntas_una_respuesta"), p$avisos)
  expect_length(aviso, 1L)
  expect_true("consent" %in% unlist(aviso[[1]]$variables))
})

test_that("Panorama no pone una batería como barras sueltas: la junta en una Escala (acnur_acg)", {
  sid <- .tp4_abrir("acnur_acg")
  fuente <- .tablero_fuente(sid)
  por_var <- .tp4_por_var(fuente)
  doc <- .tablero_plantilla(sid, "panorama")$documento
  bloques <- doc$paginas[[1]]$bloques
  for (b in Filter(function(b) identical(b$tipo, "barras"), bloques)) {
    expect_lt(por_var[[b$consulta$variables[[1]]]]$bateria, .TABLERO_PANORAMA_BATERIA)
  }
  escala <- Filter(function(b) identical(b$tipo, "escala"), bloques)
  expect_length(escala, 1L)
  vars <- unlist(escala[[1]]$consulta$variables)
  expect_gte(length(vars), .TABLERO_PANORAMA_BATERIA)
  expect_length(unique(vapply(por_var[vars], `[[`, "", "lista")), 1L)
  # Ningún bloque se monta sobre otro.
  ocupa <- matrix(FALSE, 60, 12)
  for (b in bloques) {
    filas <- b$posicion$fila + seq_len(b$posicion$alto); cols <- b$posicion$col + seq_len(b$posicion$ancho)
    expect_false(any(ocupa[filas, cols]), info = b$id)
    ocupa[filas, cols] <- TRUE
  }
})
