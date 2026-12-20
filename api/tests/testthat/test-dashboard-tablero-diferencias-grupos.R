# Agrupaciones en la tarjeta de diferencias (dashboard_tablero_diferencias_grupos.R; contrato E3, sección 20).
#
# Lo que fija este archivo, sobre acnur_acg (prueba z, Bonferroni en la fila, base mínima 30, 10 puntos):
#   1. La cifra y la base de cada grupo son las de Cruces: la celda de la agrupación del cruce, la suma de las filas de
#      la tabla de Cruces y un conteo directo; el total, el grupo de la frecuencia. También con ponderación y con los
#      códigos especiales en la base.
#   2. La prueba es la de las láminas con Top Two Box: mismo p, p ajustado y marcas, con Bonferroni y con BH, y no
#      cambia el p de ninguna opción.
#   3. Una agrupación que no cuadra se abstiene con su motivo, sin marcas; el grupo que no cuadra va sin cifra ni base,
#      también con otra respuesta y sin prueba; "Con el total" lo dice arriba y la tarjeta no se publica.
#   4. Abstenciones: múltiple, extremo sin escala, no declarada, códigos que la pregunta no tiene, sin casos, mezcla con
#      respuestas fuera de la prueba (por lo que declara, no por el filtro ni por su nombre) e id igual al código de una opción.
#   5. Con otra respuesta: opción o agrupación; una que es parte de la otra se dice con un texto.
#   6. Un código inválido da E_TABLERO_DIFERENCIAS sin nombres internos; una agrupación no es grupo ni filtro.
#   7. Con el total, modo estricto y proyección publicable con su nombre.
#   8. Sin marcas, la nota dice solo lo que la prueba dice: cada grupo frente al resto, nunca el par extremo entre sí.

source("setup-load-all.R")

.tdg_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  ruta <- system.file("reference_projects", slug, paste0(slug, ".pulso"), package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", "reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(ruta), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(ruta, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer(session_delete(ld$session_id), envir = envir)
  if (identical(slug, "acnur_acg")) {
    # La regla de este archivo (z con Bonferroni en la fila) queda guardada como decisión del estudio: desde el revamp de
    # Gráficos (G4) la propuesta sale del diseño y en acnur_acg, por conglomerados, sería Rao-Scott con Benjamini-Hochberg.
    cfg <- .graficos_config_get(ld$session_id)
    cfg$significancia <- list(prueba = "z", correccion = "bonferroni_fila", conglomerado = "")
    .graficos_config_set(ld$session_id, cfg)
  }
  ld$session_id
}

.tdg_g <- function(id, codigos, etiqueta) list(id = id, etiqueta = etiqueta, codigos = as.list(codigos))

.tdg_doc <- function() list(
  cortes = list(variables = list("M5_district", "E2_sex", "M3_edu"), cruzar_dos = TRUE),
  rotulos = list(M5_district = "Distrito", E2_sex = "Sexo", M3_edu = "Nivel educativo", A1_leg = "Acuerdo con la ley"),
  escalas = list(confirmadas = list("likert"), descartadas = list()),
  agrupaciones = list(
    A1_leg = list(.tdg_g("favorable", c("4", "5"), "De acuerdo"), .tdg_g("desfavorable", c("1", "2"), "En desacuerdo")),
    M4_employment = list(.tdg_g("ocupado", c("1", "2"), "Con empleo"), .tdg_g("_otros", c("98", "99"), "Otros")),
    D1_information = list(.tdg_g("suma", c("1", "2"), "Dos medios"))),
  paginas = list(list(id = "p1", nombre = "Uno", bloques = list(
    list(id = "leg", tipo = "barras", posicion = list(col = 0L, fila = 0L, ancho = 12L, alto = 3L),
         consulta = list(medida = "frecuencia", variables = list("A1_leg")))))))

.tdg_guardar <- function(sid, doc = .tdg_doc()) {
  invisible(.tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision))
}

.tdg_pedir <- function(sid, ...) .tablero_diferencias(sid, .tablero_dif_entrada(list(...)))
.tdg_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)
.tdg_avisos <- function(r) vapply(r$avisos, `[[`, "", "codigo")

# Un texto que llega a una persona no lleva nombres de variables ni ids.
.tdg_sin_internos <- function(texto, vars = c("A1_leg", "A7_trust", "D1_information", "M4_employment", "M3_edu", "E2_sex"),
                              ids = c("favorable", "desfavorable", "_otros", "suma")) {
  for (v in c(vars, paste0("'", ids, "'"), "likert")) expect_false(grepl(v, texto, fixed = TRUE), info = paste(v, "en:", texto))
}

.tdg_resolver <- function(sid, consulta, corte = NULL) {
  ctx <- .tablero_ctx(sid)
  f <- .tablero_ctx_fuente(ctx)
  .tablero_resolver_consulta(f, consulta, corte, ctx$documento$minimo_casos, filtros = ctx$documento$cortes,
                             agrupaciones = .tablero_documento_para_fuente(f, ctx$documento)$agrupaciones)
}

.tdg_celda <- function(celdas, codigo, segmento = NA_character_) {
  Filter(function(c) identical(c$codigo, codigo) && identical(c$segmento_codigo %||% NA_character_, segmento), celdas)[[1]]
}

# La cifra de la tarjeta contra Cruces: celda de la agrupación, suma de las filas de la tabla y conteo directo.
.tdg_contra_cruces <- function(sid, r, var, id, codigos, por, ponderado = FALSE) {
  cruce <- .tdg_resolver(sid, list(medida = "cruce", variables = list(var), cruce = por))
  fuente <- .tablero_ctx_fuente(.tablero_ctx(sid))
  fc <- .tablero_fuente_cruces(fuente, por)
  w <- .peso_vec(fc$data)
  expect_gt(length(r$grupos), 1L)
  for (g in r$grupos) {
    c <- .tdg_celda(cruce$grupos, id, g$codigo)
    expect_identical(g$valor, c$valor, info = g$codigo)
    expect_identical(g$base, c$denominador, info = g$codigo)
    opciones <- lapply(codigos, function(k) .tdg_celda(cruce$celdas, k, g$codigo))
    expect_equal(g$valor, sum(vapply(opciones, function(o) as.numeric(o$valor), 0)), tolerance = 1e-12, info = g$codigo)
    expect_true(all(vapply(opciones, function(o) identical(o$denominador, g$base), logical(1))), info = g$codigo)
    en <- w > 0 & as.character(fc$data[[por]]) %in% g$codigo & !is.na(fc$data[[var]]) & nzchar(as.character(fc$data[[var]]))
    si <- as.character(fc$data[[var]]) %in% codigos
    expect_identical(g$base, as.integer(sum(en)), info = g$codigo)
    expect_equal(g$valor, sum(w[en & si]) / sum(w[en]), tolerance = 1e-12, info = g$codigo)
  }
  frec <- .tdg_resolver(sid, list(medida = "frecuencia", variables = list(var)))
  expect_identical(r$total$valor, .tdg_celda(frec$grupos, id)$valor)
  expect_identical(r$total$base, frec$base)
}

# --- 1. Cifra y base: las de Cruces --------------------------------------------------------------

test_that("la cifra y la base de una agrupación son las de Cruces, y la prueba se aplica frente al resto (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "M5_district", bloque = "leg")
  expect_identical(r$modo, "por")
  expect_identical(r$etiqueta, "De acuerdo")
  expect_identical(r$agrupacion, list(codigo = "De acuerdo", otra = NA_character_))
  .tdg_contra_cruces(sid, r, "A1_leg", "favorable", c("4", "5"), "M5_district")
  for (g in r$grupos) {
    otros <- Filter(function(x) !identical(x$codigo, g$codigo), r$grupos)
    resto <- sum(vapply(otros, function(x) x$valor * x$base, 0)) / sum(vapply(otros, `[[`, 0L, "base"))
    expect_equal(g$resto, resto, tolerance = 1e-12)
    expect_equal(g$diferencia, g$valor - g$resto, tolerance = 1e-12)
    expect_equal(g$p_ajustado, min(1, g$p * length(r$grupos)), tolerance = 1e-12)   # Bonferroni de su fila
  }
  # Una agrupación con el nombre de una opción dice qué suma: no son la misma cifra.
  opcion <- .tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")
  expect_gt(r$total$valor, opcion$total$valor)
  expect_true("agrupacion_homonima" %in% .tdg_avisos(r))
  expect_false("agrupacion_homonima" %in% .tdg_avisos(opcion))
  # La respuesta de una opción no cambia de forma.
  expect_false("agrupacion" %in% names(opcion))
})

test_that("los códigos especiales cuentan en la base de la agrupación como en Cruces; una de solo especiales no se prueba (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  r <- .tdg_pedir(sid, variable = "M4_employment", codigo = "ocupado", por = "M3_edu")
  .tdg_contra_cruces(sid, r, "M4_employment", "ocupado", c("1", "2"), "M3_edu")
  expect_true(all(vapply(r$grupos, function(g) is.finite(g$p), logical(1))))
  otros <- .tdg_pedir(sid, variable = "M4_employment", codigo = "_otros", por = "M3_edu")
  expect_identical(c(otros$estado, otros$motivo), c("sin_prueba", "fuera_de_prueba"))
  expect_identical(otros$etiqueta, "Otros")
  expect_true(all(vapply(otros$grupos, function(g) is.na(g$marca) && is.na(g$p), logical(1))))
})

test_that("con ponderación la cifra sigue siendo la de Cruces y la base, los casos sin ponderar (acnur_acg)", {
  sid <- .tdg_abrir()
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  .analitica_config_set(sid, cfg)
  .tdg_guardar(sid)
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "M3_edu")
  expect_true(r$ponderado)
  .tdg_contra_cruces(sid, r, "A1_leg", "favorable", c("4", "5"), "M3_edu")
  expect_false("no_cuadra" %in% .tdg_avisos(r))
  expect_true(any(vapply(r$grupos, function(g) is.finite(g$p), logical(1))))
})

# --- 2. La prueba de las láminas -------------------------------------------------------------------

.tdg_paridad <- function(sid, var = "A1_leg", id = "favorable", codigos = c("4", "5"), por = "M5_district") {
  r <- .tdg_pedir(sid, variable = var, codigo = id, por = por)
  sc <- .sig_contexto_sesion(sid)
  ind <- .sig_indicadores(sc$fuente$data, var, survey = sc$fuente$survey, orders_list = sc$fuente$orders_list)
  rot <- names(ind$codigos)[vapply(ind$codigos, function(cs) any(cs %in% codigos), logical(1))]
  lam <- .tarjetas_evaluar_cruce(sc$fuente, var, por, sc$ctx$regla, sc$ctx$familia, top2box = rot)
  pr <- lam$evaluacion$pares
  probados <- Filter(function(g) is.finite(g$p), r$grupos)
  expect_gt(length(probados), 1L)
  for (g in probados) {
    par <- pr[pr$a == g$codigo | pr$b == g$codigo, , drop = FALSE]
    expect_identical(nrow(par), 1L)
    expect_equal(g$p, par$p, tolerance = 1e-12, info = g$codigo)
    expect_equal(g$p_ajustado, par$p_ajustado, tolerance = 1e-12, info = g$codigo)
    expect_identical(g$veredicto, par$veredicto, info = g$codigo)
  }
  mk <- lam$evaluacion$marcas
  marcados <- Filter(function(g) !is.na(g$marca), r$grupos)
  expect_setequal(vapply(marcados, `[[`, "", "codigo"), as.character(mk$grupo))
  list(r = r, sc = sc)
}

test_that("la prueba es la de las láminas con Top Two Box, y no cambia el p de las opciones (acnur_acg)", {
  sid <- .tdg_abrir()
  doc <- .tdg_doc()
  sin <- doc; sin$agrupaciones <- list()
  .tdg_guardar(sid, sin)
  antes <- .tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")
  .tdg_guardar(sid, doc)
  x <- .tdg_paridad(sid)
  expect_identical(.tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")$grupos, antes$grupos)
  # Con marcas: la paridad no es por ausencia.
  marcada <- .tdg_paridad(sid, "M4_employment", "ocupado", c("1", "2"), "E2_sex")$r
  expect_identical(vapply(marcada$grupos[1:2], `[[`, "", "marca"), c("▲", "▼"))
  expect_identical(marcada$estado, "con_marcas")
  # Discriminante: la agrupación no repite la prueba de una de sus opciones.
  expect_false(isTRUE(all.equal(vapply(x$r$grupos, `[[`, 0, "p"), vapply(antes$grupos, `[[`, 0, "p"))))
})

test_that("con BH del estudio, el p de la agrupación se ajusta contra la familia sin entrar en ella (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  cfg <- .graficos_config_get(sid)
  cfg$significancia <- list(correccion = "bh_informe")
  .graficos_config_set(sid, cfg)
  x <- .tdg_paridad(sid)
  expect_identical(x$r$regla$correccion, "bh_informe")
  expect_gt(x$sc$ctx$m, 0L)
  for (g in x$r$grupos) expect_equal(g$p_ajustado, .sig_bh_q(g$p, x$sc$ctx$familia), tolerance = 1e-12, info = g$codigo)
  expect_identical(.sig_contexto_sesion(sid)$ctx$m, x$sc$ctx$m)
})

# --- 3. Una agrupación que no cuadra ------------------------------------------------------------------

# El cruce de las agrupaciones con la base de una columna corrida en un caso (en memoria).
.tdg_descuadrar <- function(segmento, envir = parent.frame()) {
  original <- .tablero_grupos_cruce
  local_mocked_bindings(.tablero_grupos_cruce = function(...) {
    out <- original(...)
    for (i in seq_along(out$grupos)) {
      if (out$grupos[[i]]$segmento_codigo %in% segmento) out$grupos[[i]]$denominador <- out$grupos[[i]]$denominador - 1L
    }
    out
  }, .package = "prosecnurapp", .env = envir)
}

# El grupo que no cuadra va sin cifra ni base y dice por qué; los demás conservan las del cruce. Nadie lleva nada de la prueba.
.tdg_sin_cifra <- function(r, segmento) {
  vistos <- 0L
  for (g in r$grupos) {
    expect_true(is.na(g$marca) && is.na(g$p) && is.na(g$p_ajustado) && is.na(g$veredicto) && is.na(g$resto) && is.na(g$diferencia),
                info = g$codigo)
    if (g$codigo %in% segmento) {
      vistos <- vistos + 1L
      expect_true(is.na(g$valor) && is.na(g$base), info = g$codigo)
      if ("valor_otra" %in% names(g)) expect_true(is.na(g$valor_otra), info = g$codigo)
      expect_identical(g$motivo, "no_cuadra", info = g$codigo)
      expect_identical(g$motivo_texto, "Sin cifra: la prueba y el cruce no cuentan los mismos casos en este grupo.", info = g$codigo)
    } else {
      expect_true(is.finite(g$valor) && is.finite(g$base), info = g$codigo)
      expect_false(identical(g$motivo, "no_cuadra"), info = g$codigo)
    }
  }
  expect_identical(vistos, length(segmento))
}

test_that("un grupo que no cuadra va sin cifra ni base y la tarjeta se abstiene, también con otra respuesta y sin prueba (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  bien <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "M5_district")
  expect_false(identical(bien$estado, "abstencion"))
  expect_true(all(vapply(bien$grupos, function(g) is.finite(g$valor), logical(1))))
  .tdg_descuadrar("smp")
  for (pedido in list(list(variable = "A1_leg", codigo = "favorable"),
                      list(variable = "A1_leg", codigo = "favorable", otra = "desfavorable"),
                      list(variable = "A1_leg", codigo = "favorable", otra = "3"),
                      list(variable = "A1_leg", codigo = "3", otra = "favorable"),       # la agrupación, en la otra respuesta
                      list(variable = "M4_employment", codigo = "_otros"))) {             # sin prueba por diseño
    r <- do.call(.tdg_pedir, c(list(sid, por = "M5_district"), pedido))
    expect_identical(c(r$estado, r$motivo), c("abstencion", "no_cuadra"), info = paste(unlist(pedido), collapse = " "))
    expect_length(r$nota, 1L)
    expect_match(r$nota[[1]], "^No se marcan diferencias: la base o la proporción de \"")
    expect_identical(sum(.tdg_avisos(r) == "no_cuadra"), 1L)
    .tdg_sin_cifra(r, "smp")
  }
  # Con una opción, el cruce de las opciones cuadra: la tarjeta no cambia.
  expect_identical(.tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "M5_district")$estado, "con_marcas")
})

test_that("un grupo del cruce con casos que la prueba no cuenta tampoco cuadra: no se esconde como grupo sin casos (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  original <- .tarjetas_evaluar_cruce
  local_mocked_bindings(.tarjetas_evaluar_cruce = function(...) {
    out <- original(...)
    out$evaluacion$celdas <- out$evaluacion$celdas[out$evaluacion$celdas$grupo != "smp", , drop = FALSE]
    out
  })
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "M5_district")
  expect_identical(c(r$estado, r$motivo), c("abstencion", "no_cuadra"))
  .tdg_sin_cifra(r, "smp")
})

test_that("con el total, una parte que se abstiene se dice arriba con su causa y la cabecera no dice que no hay diferencias (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  sana <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "total")
  expect_identical(sana$estado, "ninguna")
  expect_match(sana$nota[[1]], "^Sin diferencias por ")
  expect_false("parte_abstenida" %in% .tdg_avisos(sana))
  .tdg_descuadrar("smp")
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "total")
  expect_identical(vapply(r$partes, `[[`, "", "estado"), c("abstencion", "ninguna", "ninguna"))
  expect_identical(c(r$estado, r$motivo), c("abstencion", "no_cuadra"))
  expect_identical(r$nota[[1]], "Por distrito no se marcan diferencias: la base o la proporción de \"De acuerdo\" en la prueba no son las de sus opciones en el cruce.")
  expect_identical(r$nota[[2]], "Por sexo y nivel educativo, la prueba no marca ningún grupo.")
  expect_false(any(grepl("Sin diferencias|Ninguna diferencia", unlist(r$nota))))
  aviso <- Filter(function(a) identical(a$codigo, "parte_abstenida"), r$avisos)
  expect_length(aviso, 1L)
  expect_identical(aviso[[1]]$mensaje, r$nota[[1]])
  expect_identical(aviso[[1]]$por, list("M5_district"))
  expect_true(is.finite(r$total$valor))
  # Con marcas en otra parte, las marcas siguen y la parte abstenida se dice igual.
  m <- .tdg_pedir(sid, variable = "M4_employment", codigo = "ocupado", por = "total")
  expect_identical(m$estado, "con_marcas")
  expect_true(is.na(m$motivo))
  expect_match(m$nota[[1]], "^▲▼")
  expect_match(m$nota[[2]], "^Por distrito no se marcan diferencias: ")
  # Las partes que la regla no compara también se dicen: ninguna causa desaparece de la cabecera.
  o <- .tdg_pedir(sid, variable = "M4_employment", codigo = "_otros", por = "total")
  expect_identical(c(o$estado, o$motivo), c("abstencion", "no_cuadra"))
  expect_match(o$nota[[1]], "^Por distrito no se marcan diferencias: ")
  expect_identical(o$nota[[2]], .sig_texto_abstencion("fuera_de_prueba"))
  # Todas las partes por la misma causa: una sola línea, sin nombrar cada filtro.
  .tdg_descuadrar(c("smp", "1"))
  todas <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "total")
  expect_identical(c(todas$estado, todas$motivo), c("abstencion", "no_cuadra"))
  expect_length(todas$nota, 1L)
  expect_match(todas$nota[[1]], "^No se marcan diferencias: ")
})

test_that("una tarjeta que no cuadra no se publica: la proyección la rechaza con su motivo, también por una parte (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  .tdg_descuadrar("smp")
  for (pedido in list(list(codigo = "favorable", por = "M5_district"), list(codigo = "favorable", por = "total"),
                      list(codigo = "3", por = "M5_district", otra = "favorable"))) {
    e <- .tdg_error(.tablero_dif_publicable(do.call(.tdg_pedir, c(list(sid, variable = "A1_leg"), pedido))))
    expect_identical(e$code, "E_TABLERO_DIFERENCIAS"); expect_equal(e$status, 409)
    expect_identical(e$details$motivo, "no_cuadra")
    expect_identical(e$message, "La tarjeta no se publica: la base o la proporción de \"De acuerdo\" en la prueba no son las de sus opciones en el cruce por distrito.")
    .tdg_sin_internos(e$message)
  }
  # Una abstención que sí es un resultado viaja.
  sana <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex")
  expect_identical(.tablero_dif_publicable(sana)$estado, "ninguna")
  expect_identical(.tablero_dif_publicable(.tdg_pedir(sid, variable = "D1_information", codigo = "suma", por = "E2_sex"))$motivo, "agrupacion")
})

test_that("al armar el paquete, la tarjeta que no cuadra es un recorrido roto con su causa (acnur_acg)", {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  sid <- .tdg_abrir()
  doc <- .tdg_doc()
  doc$identidad <- list(titulo = "Resultados")
  doc$recorridos <- list(list(id = "r1", nombre = "Gerencia", pasos = list(list(
    id = "e1", composicion = "uno-ancho", encuadre = list(pagina = "p1", bloques = list(list(bloque = "leg", lado = NULL, filtro = list()))),
    estado = list(filtro = list(), diferencias = list(bloque = "leg", lado = NULL, variable = "A1_leg", codigo = "favorable",
                                                      por = "M5_district", otra = NULL))))))
  .tdg_guardar(sid, doc)
  ctx <- .tablero_ctx(sid)
  armar <- function() .tablero_paquete_diferencias_calcular(ctx, .tablero_leer(session_get(sid)))
  expect_length(armar(), 1L)   # sana, se arma
  .tdg_descuadrar("smp")
  e <- .tdg_error(armar())
  expect_identical(e$code, "E_TABLERO_RECORRIDO")
  a <- e$details$recorridos[[1]]$pasos[[1]]$avisos[[1]]
  expect_identical(c(a$codigo, a$motivo), c("diferencias_no_calcula", "E_TABLERO_DIFERENCIAS"))
  expect_match(a$mensaje, "la base o la proporción de \"De acuerdo\"", fixed = TRUE)
})

# --- 4. Abstenciones -------------------------------------------------------------------------------

.tdg_es_abstencion <- function(r, patron) {
  expect_identical(c(r$estado, r$motivo), c("abstencion", "agrupacion"))
  expect_match(r$nota[[1]], patron)
  expect_length(r$nota, 1L)
  .tdg_sin_internos(r$nota[[1]])
  expect_identical(r$grupos, list())
  expect_true(is.na(r$total$valor))
}

test_that("una agrupación que no aplica se abstiene con su motivo, sin error y sin nombres internos (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  .tdg_es_abstencion(.tdg_pedir(sid, variable = "D1_information", codigo = "suma", por = "E2_sex"), "respuesta múltiple")
  .tdg_es_abstencion(.tdg_pedir(sid, variable = "A7_trust", codigo = "favorable", por = "E2_sex"), "no declara esta agrupación")
  # La escala sale de Analítica: sin la lista entre sus ordinales, el extremo se abstiene.
  local({
    original <- .tablero_escala_confirmada
    local_mocked_bindings(.tablero_escala_confirmada = function(fuente, lista) FALSE)
    .tdg_es_abstencion(.tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex"), "Analítica no tiene las opciones de la pregunta como escala")
  })
  doc <- .tdg_doc(); doc$agrupaciones$A1_leg[[1]]$codigos <- list("4", "77")
  .tdg_guardar(sid, doc)
  .tdg_es_abstencion(.tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex"), "suma una respuesta que la pregunta no tiene")
  .tdg_es_abstencion(.tdg_pedir(sid, variable = "A1_leg", codigo = "desfavorable", por = "E2_sex"), "las agrupaciones de la pregunta")
})

test_that("filas que no se separan por código: el error del cruce o de la frecuencia es abstención, no E_TABLERO_CONSULTA (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  falla <- function(...) stop_api(400, "E_TABLERO_CONSULTA", "La agrupación 'favorable' de 'A1_leg' suma el código '4'.",
                                  details = list(variable = "A1_leg", agrupacion = "favorable", codigo = "4"))
  original <- .tablero_grupos_resolver
  local({
    local_mocked_bindings(.tablero_grupos_cruce = falla)
    .tdg_es_abstencion(.tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex"), "no se puede contar por separado")
    # Una opción de la misma pregunta falla como su bloque: no se convierte en abstención.
    expect_identical(.tdg_error(.tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex"))$code, "E_TABLERO_CONSULTA")
  })
  # La frecuencia no la calcula y el cruce sí: el total va sin cifra y se dice.
  local_mocked_bindings(.tablero_grupos_resolver = function(fuente, medida, ...) {
    if (identical(medida, "frecuencia") && !is.null(list(...)[[4]])) falla()
    original(fuente, medida, ...)
  })
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "M5_district")
  expect_true(is.na(r$total$valor))
  expect_true(is.finite(r$total$base))
  expect_true("total_sin_opcion" %in% .tdg_avisos(r))
  expect_true(all(vapply(r$grupos, function(g) is.finite(g$p), logical(1))))
})

test_that("sin casos en las respuestas que suma, la agrupación se abstiene (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  original <- .sig_indicadores
  local_mocked_bindings(.sig_indicadores = function(...) {
    ind <- original(...)
    quedan <- names(ind$codigos)[!vapply(ind$codigos, function(cs) any(cs %in% c("4", "5")), logical(1))]
    ind$Y <- ind$Y[, quedan, drop = FALSE]; ind$codigos <- ind$codigos[quedan]
    ind
  })
  .tdg_es_abstencion(.tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex"), "con este filtro nadie dio")
})

# Antes: una agrupación que mezclaba se probaba y solo lo avisaba. La revisión metodológica del 2026-11-24 pidió lo contrario:
# sumar "No sabe" a una respuesta cambia sus marcas (medido en M4_employment), y la regla del estudio no compara "No sabe".
test_that("una agrupación que declara respuestas fuera de la prueba se abstiene con su motivo y las nombra (acnur_acg)", {
  sid <- .tdg_abrir()
  doc <- .tdg_doc()
  mezcla <- function(codigos, etiqueta = "Con empleo o no sabe") {
    doc$agrupaciones$M4_employment <- list(.tdg_g("mezcla", codigos, etiqueta)); .tdg_guardar(sid, doc)
  }
  mezcla(c("1", "2", "98"))
  r <- .tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "M3_edu")
  expect_identical(c(r$estado, r$motivo), c("abstencion", "agrupacion_fuera_de_prueba"))
  expect_length(r$nota, 1L)
  expect_match(r$nota[[1]], "^La agrupación incluye una respuesta que no entra en la prueba: \"[^\"]+\"\\.$")
  for (g in r$grupos) {
    expect_true(is.finite(g$valor) && is.finite(g$base), info = g$codigo)                  # la cifra del cruce sigue
    expect_true(is.na(g$p) && is.na(g$marca) && is.na(g$veredicto) && is.na(g$resto), info = g$codigo)
  }
  expect_false("agrupacion_con_no_comparables" %in% .tdg_avisos(r))
  mezcla(c("1", "98", "99"))
  dos <- .tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "E2_sex")
  expect_match(dos$nota[[1]], "^La agrupación incluye respuestas que no entran en la prueba: \"[^\"]+\" y \"[^\"]+\"\\.$")
  # Con el total: todas las partes se abstienen por lo mismo y arriba se dice una vez.
  t <- .tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "total")
  expect_identical(c(t$estado, t$motivo), c("abstencion", "agrupacion_fuera_de_prueba"))
  expect_identical(t$nota, dos$nota)
  # Con otra respuesta no hay prueba: las cifras lado a lado siguen como siempre.
  expect_identical(.tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "E2_sex", otra = "3")$motivo, "misma_pregunta")
  # Discriminante: sin declararlas, se prueba; y con "incluir no sabe" en la regla del estudio, también.
  .tdg_guardar(sid)
  expect_true(all(vapply(.tdg_pedir(sid, variable = "M4_employment", codigo = "ocupado", por = "M3_edu")$grupos,
                         function(g) is.finite(g$p), logical(1))))
  mezcla(c("1", "2", "98"))
  cfg <- .graficos_config_get(sid)
  cfg$significancia <- list(incluir_ns = TRUE)
  .graficos_config_set(sid, cfg)
  con <- .tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "M3_edu")
  expect_true(con$regla$incluir_ns)
  expect_true(all(vapply(con$grupos, function(g) is.finite(g$p), logical(1))))
})

test_that("si una agrupación se prueba no depende de las opciones con casos en el filtro ni de su nombre; `_otros` no se compara (acnur_acg)", {
  sid <- .tdg_abrir()
  doc <- .tdg_doc()
  con <- function(id, codigos, etiqueta) { doc$agrupaciones$M4_employment <- list(.tdg_g(id, codigos, etiqueta)); .tdg_guardar(sid, doc) }
  # Un filtro donde nadie dio "98" y otro donde sí: la misma respuesta.
  con("mezcla", c("3", "98"), "Tres y otra")
  d <- .tablero_ctx_fuente(.tablero_ctx(sid))$data
  con_98 <- function(s) any(as.character(d$M4_employment) == "98" & as.character(d$M5_district) == s, na.rm = TRUE)
  expect_identical(vapply(c("smp", "sjl"), con_98, NA, USE.NAMES = FALSE), c(FALSE, TRUE))   # el caso es real, no simulado
  for (s in c("smp", "sjl")) {
    r <- .tdg_pedir(sid, variable = "M4_employment", codigo = "mezcla", por = "E2_sex", corte = list(list(variable = "M5_district", codigo = s)))
    expect_identical(c(r$estado, r$motivo), c("abstencion", "agrupacion_fuera_de_prueba"), info = s)
  }
  # El nombre no decide: "Otras formas de empleo" con dos respuestas comparables se prueba igual que con otro nombre.
  con("u", c("1", "2"), "Otras formas de empleo")
  otras <- .tdg_pedir(sid, variable = "M4_employment", codigo = "u", por = "M3_edu")
  con("u", c("1", "2"), "Con empleo")
  empleo <- .tdg_pedir(sid, variable = "M4_employment", codigo = "u", por = "M3_edu")
  expect_identical(otras$grupos, empleo$grupos)
  expect_true(all(vapply(otras$grupos, function(g) is.finite(g$p), logical(1))))
  # El id reservado `_otros` es la respuesta "Otros" de la pregunta: no se compara, se llame como se llame.
  for (nombre in c("Otros", "Estudia y demás")) {
    con("_otros", c("3", "4"), nombre)
    o <- .tdg_pedir(sid, variable = "M4_employment", codigo = "_otros", por = "M3_edu")
    expect_identical(c(o$estado, o$motivo), c("sin_prueba", "fuera_de_prueba"), info = nombre)
    expect_true(all(vapply(o$grupos, function(g) is.finite(g$valor) && is.na(g$p), logical(1))), info = nombre)
  }
})

# --- 5. Con otra respuesta ---------------------------------------------------------------------------

test_that("con otra respuesta: opción o agrupación, valores del cruce y sin prueba; si una contiene a la otra, un texto (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  cruce <- .tdg_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"))
  frec <- .tdg_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")))
  de <- function(id, s) .tdg_celda(if (id %in% c("favorable", "desfavorable")) cruce$grupos else cruce$celdas, id, s)$valor
  for (par in list(c("favorable", "desfavorable"), c("favorable", "3"), c("3", "favorable"))) {
    r <- .tdg_pedir(sid, variable = "A1_leg", codigo = par[[1]], por = "E2_sex", otra = par[[2]])
    expect_identical(c(r$modo, r$estado, r$motivo), c("otra", "sin_prueba", "misma_pregunta"))
    for (g in r$grupos) {
      expect_identical(g$valor, de(par[[1]], g$codigo)); expect_identical(g$valor_otra, de(par[[2]], g$codigo))
      expect_true(is.na(g$p) && is.na(g$marca) && is.na(g$veredicto))
    }
    expect_identical(r$total$valor_otra, .tdg_celda(if (par[[2]] == "3") frec$celdas else frec$grupos, par[[2]])$valor)
  }
  expect_identical(r$agrupacion, list(codigo = NA_character_, otra = "De acuerdo"))
  for (par in list(c("4", "favorable"), c("favorable", "4"))) {
    s <- .tdg_pedir(sid, variable = "A1_leg", codigo = par[[1]], por = "E2_sex", otra = par[[2]])
    expect_identical(c(s$estado, s$motivo), c("abstencion", "agrupacion"))
    expect_identical(s$nota[[1]], "Las dos respuestas no se ponen lado a lado: \"De acuerdo\" suma la otra.")
    expect_true(is.na(s$total$valor_otra))
  }
  # La otra respuesta, una agrupación de otra pregunta: un texto, no un error.
  expect_identical(.tdg_pedir(sid, variable = "A1_leg", codigo = "4", por = "E2_sex", otra = "ocupado")$motivo, "agrupacion")
})

# --- 6. Códigos inválidos, grupo y filtro -----------------------------------------------------------------

test_that("un código inválido da E_TABLERO_DIFERENCIAS en llano, en codigo y en otra (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  for (pedido in list(list(codigo = "77"), list(codigo = "no_existe"), list(codigo = "4", otra = "77"),
                      list(codigo = "favorable", otra = "no_existe"))) {
    for (var in c("A1_leg", "M4_employment")) {
      if (var == "M4_employment" && "favorable" %in% unlist(pedido)) next
      e <- .tdg_error(do.call(.tdg_pedir, c(list(sid, variable = var, por = "E2_sex"), pedido)))
      expect_identical(e$code, "E_TABLERO_DIFERENCIAS"); expect_equal(e$status, 400)
      .tdg_sin_internos(e$message)
      expect_false(grepl("77|no_existe", e$message))
    }
  }
  e <- .tdg_error(.tdg_pedir(sid, variable = "A1_leg", codigo = "77", por = "E2_sex"))
  expect_identical(e$message, "La respuesta elegida no está entre las de \"Acuerdo con la ley\" con los filtros de esta tarjeta.")
})

test_that("una agrupación no sirve como grupo ni como filtro (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  expect_identical(.tdg_error(.tdg_pedir(sid, variable = "M4_employment", codigo = "1", por = "favorable"))$code, "E_TABLERO_VARIABLE")
  expect_identical(.tdg_error(.tdg_pedir(sid, variable = "M4_employment", codigo = "ocupado", por = "favorable"))$code, "E_TABLERO_VARIABLE")
  expect_identical(.tdg_error(.tdg_pedir(sid, variable = "M4_employment", codigo = "ocupado", por = "E2_sex",
                                         corte = list(list(variable = "A1_leg", codigo = "favorable"))))$code, "E_TABLERO_CORTE")
})

test_that("un id igual al código de una opción: el documento se guarda y se lee, y la tarjeta de ese código se abstiene (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  opcion <- .tdg_pedir(sid, variable = "A1_leg", codigo = "5", por = "E2_sex")
  doc <- .tdg_doc(); doc$agrupaciones$A1_leg <- list(.tdg_g("4", c("1", "2"), "Suma de desacuerdo"))
  .tdg_guardar(sid, doc)                                   # un documento así no se rompe: se guarda,
  expect_identical(.tablero_leer(session_get(sid))$agrupaciones[[1]]$A1_leg[[1]]$id, "4")   # se lee
  .tdg_guardar(sid, doc)                                   # y se vuelve a guardar
  texto <- "La agrupación \"Suma de desacuerdo\" y una respuesta de la pregunta usan el mismo código, y la tarjeta no puede saber cuál comparar. Vuelve a crear la agrupación en Datos."
  for (pedido in list(list(codigo = "4", por = "E2_sex"), list(codigo = "4", por = "total"), list(codigo = "5", por = "E2_sex", otra = "4"))) {
    r <- do.call(.tdg_pedir, c(list(sid, variable = "A1_leg"), pedido))
    expect_identical(c(r$estado, r$motivo), c("abstencion", "agrupacion_ambigua"))
    expect_identical(r$nota, list(texto))
    expect_identical(r$grupos, list())
    expect_true(is.na(r$total$valor) && is.na(r$total$base))
  }
  # Las demás respuestas de la pregunta no cambian, y en otra pregunta ese id no choca con nada.
  expect_identical(.tdg_pedir(sid, variable = "A1_leg", codigo = "5", por = "E2_sex")$grupos, opcion$grupos)
  doc$agrupaciones <- list(M4_employment = list(.tdg_g("de_4", c("1", "2"), "Con empleo")))
  .tdg_guardar(sid, doc)
  expect_true(all(vapply(.tdg_pedir(sid, variable = "M4_employment", codigo = "de_4", por = "M3_edu")$grupos, function(g) is.finite(g$p), logical(1))))
})

# --- 7. Con el total, modo estricto y publicación -------------------------------------------------------------

test_that("con el total: cada parte es la tarjeta de la agrupación por ese filtro; si no se calcula, una abstención (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "total")
  expect_identical(vapply(r$partes, `[[`, "", "por"), c("M5_district", "E2_sex", "M3_edu"))
  for (p in r$partes) {
    expect_identical(p$grupos, .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = p$por)$grupos, info = p$por)
  }
  frec <- .tdg_resolver(sid, list(medida = "frecuencia", variables = list("A1_leg")))
  expect_identical(r$total$valor, .tdg_celda(frec$grupos, "favorable")$valor)
  expect_identical(r$agrupacion$codigo, "De acuerdo")
  expect_identical(sum(.tdg_avisos(r) == "agrupacion_homonima"), 1L)   # arriba, una vez: las partes no muestran sus avisos
  m <- .tdg_pedir(sid, variable = "D1_information", codigo = "suma", por = "total")
  expect_identical(c(m$modo, m$estado, m$motivo), c("total", "abstencion", "agrupacion"))
  expect_match(m$nota[[1]], "respuesta múltiple")
})

test_that("modo estricto: ninguna cifra que el cruce estricto no publique para la agrupación (acnur_acg)", {
  sid <- .tdg_abrir()
  doc <- .tdg_doc(); doc$proteccion <- "estricta"
  .tdg_guardar(sid, doc)
  r <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex")
  cruce <- .tdg_resolver(sid, list(medida = "cruce", variables = list("A1_leg"), cruce = "E2_sex"))
  protegidos <- 0L
  for (g in r$grupos) {
    c <- .tdg_celda(cruce$grupos, "favorable", g$codigo)
    expect_identical(g$estado_celda, c$estado)
    if (identical(c$estado, "publicable")) { expect_identical(g$valor, c$valor); next }
    protegidos <- protegidos + 1L
    expect_true(is.na(g$valor))
  }
  expect_gt(protegidos, 0L)   # "Otro", 2 casos
  for (g in r$grupos) expect_true(is.na(g$resto) && is.na(g$diferencia) && is.na(g$p) && is.na(g$p_ajustado))
  expect_true("resto_protegido" %in% .tdg_avisos(r))
  .tdg_guardar(sid)
  a <- .tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex")
  expect_true(is.finite(a$grupos[[1]]$resto))
})

test_that("publicada, la tarjeta de una agrupación conserva su nombre, usa solo claves admitidas y pasa por el detector (acnur_acg)", {
  sid <- .tdg_abrir()
  .tdg_guardar(sid)
  dir <- withr::local_tempdir()
  for (pedido in list(list(codigo = "favorable", por = "M5_district"), list(codigo = "favorable", por = "total"),
                      list(codigo = "favorable", por = "E2_sex", otra = "desfavorable"), list(codigo = "4", por = "E2_sex", otra = "favorable"))) {
    r <- do.call(.tdg_pedir, c(list(sid, variable = "A1_leg"), pedido))
    x <- .tablero_dif_publicable(r)
    expect_identical(x$etiqueta, r$etiqueta)
    expect_identical(x$codigo, pedido$codigo)
    if (!is.null(pedido$otra)) expect_identical(x$etiqueta_otra, r$etiqueta_otra)
    expect_identical(names(x), intersect(.TABLERO_DIF_PUBLICABLE_ARRIBA, names(x)))
    expect_false("agrupacion" %in% names(x))
    expect_true(all(vapply(x$partes, function(p) identical(p$etiqueta, "De acuerdo") && !"agrupacion" %in% names(p), logical(1))))
    ruta <- "diferencias~e1.json"
    .tablero_paquete_json(list(recorrido = "r1", escena = "e1", diferencias = x), file.path(dir, ruta))
    leido <- .tablero_paquete_leer(file.path(dir, ruta))
    expect_silent(.tablero_paquete_claves_json(leido, ruta))
    expect_identical(nrow(.tablero_paquete_detectar_pii(dir)), 0L)
  }
  # El detector mira el nombre de la agrupación como cualquier otro texto.
  doc <- .tdg_doc(); doc$agrupaciones$A1_leg[[1]]$etiqueta <- "Grupo 12345678"
  .tdg_guardar(sid, doc)
  x <- .tablero_dif_publicable(.tdg_pedir(sid, variable = "A1_leg", codigo = "favorable", por = "E2_sex"))
  .tablero_paquete_json(list(recorrido = "r1", escena = "e1", diferencias = x), file.path(dir, ruta))
  expect_gt(nrow(.tablero_paquete_detectar_pii(dir)), 0L)
})

# --- 8. Sin marcas: solo lo que la prueba dice -------------------------------------------------------------------

test_that("sin marcas, la nota nombra el rango y no afirma que el par extremo no difiere (acnur_acg)", {
  sid <- .tdg_abrir()
  doc <- .tdg_doc(); doc$agrupaciones <- list(A6_sec_inv = list(.tdg_g("x", c("3", "5"), "Tres y cinco")))
  .tdg_guardar(sid, doc)
  r <- .tdg_pedir(sid, variable = "A6_sec_inv", codigo = "x", por = "M5_district")
  expect_identical(r$estado, "ninguna")
  expect_identical(r$nota[[1]], "Ningún grupo se distingue del resto con esta muestra: van del 42 % (Los Olivos) al 58 % (Chorrillos).")
  expect_identical(r$nota[[2]], .sig_texto_metodo(r$regla))
  # El caso por el que cambió: el par extremo sí difiere entre sí con la prueba z por pares y Bonferroni.
  g <- function(s) Filter(function(x) identical(x$codigo, s), r$grupos)[[1]]
  a <- g("olivos"); b <- g("chorrillos")
  pz <- suppressWarnings(stats::prop.test(round(c(a$valor * a$base, b$valor * b$base)), c(a$base, b$base), correct = FALSE)$p.value)
  expect_lt(pz * choose(6, 2), 0.05)
  # El texto compartido con las láminas no cambió.
  expect_match(.sig_texto_ninguna(r$regla, 0.5, "A", 0.4, "B"), "no se distinguen con esta muestra", fixed = TRUE)
})
