source("setup-load-all.R")

# Una clave de sesión que es prefijo de otra se lee exacta con `$` porque
# `session_get()` devuelve siempre su nombre (api/R/session_claves_prefijo.R).

test_that("el censo detecta las claves que son prefijo de otra, también de una familia por patrón", {
  claves <- .session_schema_claves_prefijo()

  # Las ya medidas en producción.
  expect_true(all(c("rp_data", "rp_inst", "analitica_config", "analitica_rp_data",
                    "analitica_rp_inst", "graficos_config") %in% claves))
  # Prefijo de una familia: `monitoreo_dashboard_cache_token_<scope>`.
  expect_true("monitoreo_dashboard_cache_token" %in% claves)
  # Una clave sin hermanos con su prefijo no entra.
  expect_false("analitica_config_por_base" %in% claves)

  sintetico <- data.frame(
    clave = c("uno", "uno_dos", "tres", "^fam_[a-z]+$", "fam"),
    tipo = c("literal", "literal", "literal", "patron", "literal"),
    stringsAsFactors = FALSE
  )
  expect_identical(.session_schema_claves_prefijo(sintetico), c("fam", "uno"))
})

test_that("session_get entrega presentes todas las claves prefijo y $ no devuelve al hermano", {
  schema <- session_schema()
  literales <- schema$clave[schema$tipo == "literal"]
  claves <- .session_schema_claves_prefijo(schema)
  expect_gt(length(claves), 0L)

  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)

  for (clave in claves) {
    hermanos <- literales[literales != clave & startsWith(literales, clave)]
    hermano <- if (length(hermanos)) hermanos[[1]] else paste0(clave, "_x")
    # Estado que abre la coincidencia parcial: el hermano está y la clave no.
    crudo <- .session_env[[sid]]
    crudo[[clave]] <- NULL
    crudo[hermano] <- list(list(ajeno = TRUE))
    .session_env[[sid]] <- crudo
    expect_false(clave %in% names(.session_env[[sid]]), info = clave)
    expect_false(is.null(eval(call("$", crudo, as.name(clave)))), info = clave)

    s <- session_get(sid)
    expect_true(clave %in% names(s), info = clave)
    expect_null(eval(call("$", s, as.name(clave))), info = clave)

    crudo[[hermano]] <- NULL
    .session_env[[sid]] <- crudo
  }
})

test_that("retener los nombres no escribe en el store ni marca el proyecto como modificado", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  antes <- .session_env[[sid]]

  s <- session_get(sid)

  expect_identical(.session_env[[sid]], antes)
  expect_false(isTRUE(s$project_dirty))
  expect_null(session_get(NULL, required = FALSE))
})
