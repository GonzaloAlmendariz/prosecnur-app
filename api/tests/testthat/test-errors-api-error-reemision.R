# `tryCatch(expr, api_error = function(e) stop(e), error = h)` NO deja pasar el
# api_error: tryCatch anida sus manejadores (el último queda por fuera), así que
# el `stop(e)` del primero lo atrapa el de `error` y el código E_* se pierde.
# Pasaba en nueve lugares (Google Sheets, SurveyMonkey, reglas propias, .sav de
# acreditación): un token vencido salía como "Google Sheets no respondió como se
# esperaba" con otro código y otro estado (medido 2026-12-09). La forma correcta
# es un solo manejador `error` que re-emite si `inherits(e, "api_error")`.

test_that("el patrón que pierde el api_error se demuestra a sí mismo", {
  e <- structure(list(message = "propio", call = NULL, status = 401, code = "E_X"),
                 class = c("api_error", "error", "condition"))
  roto <- tryCatch(tryCatch(stop(e), api_error = function(e) stop(e), error = function(e) "genérico"),
                   error = function(e) e$code)
  expect_identical(roto, "genérico")
  bien <- tryCatch(tryCatch(stop(e), error = function(e) {
    if (inherits(e, "api_error")) stop(e)
    "genérico"
  }), error = function(e) e$code)
  expect_identical(bien, "E_X")
})

.tc_fuentes <- function() {
  dir_r <- test_path("..", "..", "R")
  if (!dir.exists(dir_r)) skip("Fuentes api/R no disponibles (paquete instalado).")
  .fuentes_r_con(dir_r, "api_error")
}

# TRUE si el cuerpo de un manejador vuelve a señalar (stop/stop_api/signalCondition).
.tc_reemite <- function(f) {
  if (!is.call(f) && !is.function(f)) return(FALSE)
  nombres <- all.names(f)
  any(nombres %in% c("stop", "stop_api", "signalCondition", "abort"))
}

test_that("ningún tryCatch combina un api_error que re-emite con un manejador error", {
  hallazgos <- character(0)
  fuentes <- .tc_fuentes()
  expect_gt(length(fuentes), 0L)
  for (archivo in fuentes) {
    exprs <- tryCatch(parse(archivo, keep.source = FALSE), error = function(e) NULL)
    if (is.null(exprs)) next
    recorrer <- function(x) {
      if (is.call(x)) {
        cabeza <- x[[1]]
        if (identical(cabeza, as.name("tryCatch"))) {
          argumentos <- as.list(x)[-1]
          nm <- names(argumentos) %||% rep("", length(argumentos))
          if ("api_error" %in% nm && "error" %in% nm && .tc_reemite(argumentos[[which(nm == "api_error")[1]]])) {
            hallazgos <<- c(hallazgos, basename(archivo))
          }
        }
        for (parte in as.list(x)) if (!missing(parte)) recorrer(parte)
      }
    }
    for (e in exprs) recorrer(e)
  }
  expect_identical(unique(hallazgos), character(0))
})

test_that(".monitoreo_sheets_stop deja pasar el api_error con su código", {
  propio <- tryCatch(stop_api(401, "E_GOOGLE_TOKEN", "Vuelve a conectar Google."), error = function(e) e)
  r <- tryCatch(.monitoreo_sheets_stop(propio), error = function(e) e)
  expect_identical(r$code, "E_GOOGLE_TOKEN")
  expect_identical(r$status, 401)
  crudo <- tryCatch(.monitoreo_sheets_stop(simpleError("HTTP 500")), error = function(e) e)
  expect_identical(crudo$code, "E_GOOGLE_SHEETS")
})
