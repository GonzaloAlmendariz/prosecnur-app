source("setup-load-all.R")

# Lectura de la configuración de Analítica en un estudio que no la guarda por
# base (api/R/analitica_config_lectura.R).
#
# Medido el 2026-11-23 sobre un estudio de una sola base: la sesión traía
# `analitica_config_por_base$default` y no traía `analitica_config`. Como `$`
# resuelve por coincidencia parcial, `s$analitica_config` devolvía el contenedor
# por base entero, `GET /api/analitica/config` lo entregaba como configuración y
# el autosave lo guardaba de vuelta anidado bajo `default`.

.acl_cfg_guardada <- function() {
  list(
    variables_excluidas = list("x"),
    codebook = list(codigos_solo_si_presentes = list(99L))
  )
}

# Sesión sintética con `bases` como bases del estudio, sin topología declarada.
.acl_sesion <- function(bases = "default", por_base = NULL, global = NULL) {
  sid <- session_create()
  estudio_ensure(sid)
  s <- session_get(sid)
  s$estudio$bases <- stats::setNames(lapply(bases, function(b) list(nombre = b)), bases)
  s$estudio$active_base <- bases[1]
  if (!is.null(por_base)) s$analitica_config_por_base <- por_base
  # Sin global, el nombre no existe en la lista: es el estado de un .pulso que
  # nunca guardó la configuración del estudio, y el que abre la coincidencia parcial.
  s[["analitica_config"]] <- global
  .session_env[[sid]] <- s
  sid
}

test_that("una base con la configuración solo por base: se lee esa, no el contenedor", {
  sid <- .acl_sesion(por_base = list(default = .acl_cfg_guardada()))
  on.exit(session_delete(sid), add = TRUE)
  expect_false("analitica_config" %in% names(.session_env[[sid]]))

  cfg <- .analitica_config_get(sid)

  expect_false("default" %in% names(cfg))
  expect_setequal(names(cfg), c("variables_excluidas", "codebook"))
  expect_identical(cfg$variables_excluidas, list("x"))
  expect_identical(cfg$codebook$codigos_solo_si_presentes, list(99L))
  # Los dos lectores del paquete resuelven lo mismo.
  expect_identical(.analitica_cfg_para_base(sid, "default"), cfg)
  expect_identical(.pond_bases_cfg_corrida(sid, session_get(sid)), cfg)

  # Lo mismo sobre la lista cruda, sin los nombres que retiene `session_get()`:
  # la lectura exacta no depende de esa red.
  crudo <- .session_env[[sid]]
  expect_identical(names(crudo$analitica_config), "default")
  expect_identical(.analitica_config_get(sid, crudo), cfg)
  expect_identical(.analitica_cfg_para_base(sid, "default", crudo), cfg)
  expect_identical(.pond_bases_cfg_corrida(sid, crudo), cfg)
  expect_null(.analitica_config_global(crudo))
})

test_that("leer y volver a guardar no anida la configuración y deja un solo lugar vivo", {
  sid <- .acl_sesion(por_base = list(default = .acl_cfg_guardada()))
  on.exit(session_delete(sid), add = TRUE)

  cfg <- .analitica_config_get(sid)
  cfg$variables_excluidas <- list("x", "y")
  .analitica_config_set(sid, cfg)

  s <- .session_env[[sid]]
  global <- s[["analitica_config", exact = TRUE]]
  expect_false("default" %in% names(global))
  expect_identical(global$variables_excluidas, list("x", "y"))
  expect_identical(global$codebook$codigos_solo_si_presentes, list(99L))
  expect_null(s[["analitica_config_por_base", exact = TRUE]][["default"]])
  expect_identical(.analitica_config_get(sid), global)
  expect_identical(.analitica_cfg_para_base(sid, "default"), global)
})

test_that("con global y entrada por base en una sola base, manda la global en los dos lectores", {
  global <- list(variables_excluidas = list("del_analista"))
  sid <- .acl_sesion(por_base = list(default = .acl_cfg_guardada()), global = global)
  on.exit(session_delete(sid), add = TRUE)

  expect_identical(.analitica_config_get(sid), global)
  expect_identical(.analitica_cfg_para_base(sid, "default"), global)
})

test_that("sin global y con varias bases, la entrada de una base no se toma por configuración del estudio", {
  sid <- .acl_sesion(bases = c("a", "b"), por_base = list(a = .acl_cfg_guardada()))
  on.exit(session_delete(sid), add = TRUE)

  cfg <- .analitica_config_get(sid)

  expect_false("a" %in% names(cfg))
  expect_identical(cfg, .analitica_default_config())
  # La entrada propia de una base sigue valiendo para esa base y solo para ella.
  expect_identical(.analitica_cfg_para_base(sid, "a"), .acl_cfg_guardada())
  expect_null(.analitica_cfg_para_base(sid, "b"))
})

test_that("los demás lectores de la global tampoco reciben el contenedor por base", {
  sid <- .acl_sesion(bases = c("a", "b"), por_base = list(a = list(fuente_preferida = "originales")))
  on.exit(session_delete(sid), add = TRUE)
  s <- .session_env[[sid]]

  expect_null(.analitica_config_global(s))
  expect_identical(.carga_review_scope_state(s, NULL),
                   list(incluidas = character(0), revisadas = character(0)))
  pin <- .processing_release_analytics_pin(s, "b")
  expect_false("a" %in% names(pin$config %||% list()))
})

# Contrato estático: ninguna lectura de `analitica_config` con `$` en el paquete.
# Una asignación (`s$analitica_config <- v`) no hace coincidencia parcial y se
# permite; `significancia$analitica_config` es otro objeto, con esa clave exacta.
.acl_lecturas_con_dolar <- function(dir_r, clave = "analitica_config", objetos_exentos = "significancia") {
  hallazgos <- character(0)
  es_asignacion <- function(e) {
    is.call(e) && is.name(e[[1]]) && as.character(e[[1]]) %in% c("<-", "=", "<<-")
  }
  es_dolar <- function(e) is.call(e) && identical(e[[1]], as.name("$")) && length(e) == 3L
  caminar <- function(e, archivo) {
    if (es_dolar(e) && identical(as.character(e[[3]]), clave)) {
      objeto <- paste(deparse(e[[2]]), collapse = "")
      if (!(objeto %in% objetos_exentos)) {
        hallazgos <<- c(hallazgos, sprintf("%s: %s$%s", basename(archivo), objeto, clave))
      }
    }
    if (es_asignacion(e) && es_dolar(e[[2]])) {
      caminar(e[[2]][[2]], archivo)
      if (length(e) >= 3L) caminar(e[[3]], archivo)
      return(invisible(NULL))
    }
    if (is.call(e) || is.pairlist(e)) {
      lst <- as.list(e)
      for (i in seq_along(lst)) {
        if (identical(unname(lst[i]), list(quote(expr = )))) next
        if (!is.null(lst[[i]])) caminar(lst[[i]], archivo)
      }
    }
    invisible(NULL)
  }
  for (archivo in list.files(dir_r, pattern = "\\.R$", full.names = TRUE)) {
    for (e in as.list(parse(archivo, keep.source = FALSE))) caminar(e, archivo)
  }
  hallazgos
}

test_that("el escáner de lecturas con $ distingue lectura de asignación", {
  dir_tmp <- file.path(tempdir(), "acl-escaner")
  dir.create(dir_tmp, showWarnings = FALSE)
  on.exit(unlink(dir_tmp, recursive = TRUE), add = TRUE)
  writeLines(c(
    "f <- function(s) { cfg <- s$analitica_config %||% list(); cfg }",
    "g <- function(s, v) { s$analitica_config <- v; s }",
    "h <- function(significancia) significancia$analitica_config",
    "k <- function(s) s[[\"analitica_config\", exact = TRUE]]"
  ), file.path(dir_tmp, "muestra.R"))

  expect_identical(.acl_lecturas_con_dolar(dir_tmp), "muestra.R: s$analitica_config")
})

test_that("ningún archivo del paquete lee analitica_config con $", {
  dir_r <- testthat::test_path("..", "..", "R")
  skip_if_not(dir.exists(dir_r))
  expect_identical(.acl_lecturas_con_dolar(dir_r), character(0))
})
