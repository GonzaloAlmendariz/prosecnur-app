# Hojas de conteo con cuotas por completar (`alcance = "pendientes"`): solo las unidades sin cerrar en el corte de
# Monitoreo, con lo logrado y lo que falta por celda. Las cifras son las del avance por cuotas. Sin red.

.mtppt_sesion <- function(env = parent.frame()) {
  cond <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
               niveles = list(list(codigo = "cursa", etiqueta = "Cursa"), list(codigo = "no_cursa", etiqueta = "No cursa")))
  cfg <- list(territorios = list("150128", "150132"), sample_size_mode = "external_district", n_por_distrito = list(`150128` = 8L, `150132` = 8L),
              dimensiones_cuota = list(dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), cond)))
  sid <- session_create(); withr::defer(session_delete(sid), env)
  s <- session_get(sid)
  s$project_path <- tempfile(fileext = ".pulso")
  s$hojas_ruta_runs <- list(field = .hojas_ruta_run_normalize(list(config = hojas_ruta_integrada_normalize_config(cfg)), "field"))
  s$monitoreo_snapshot <- list(synced_at = "2026-10-25T12:00:00Z")
  .session_env[[sid]] <- s
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  hojas_ruta_enviar_cuotas(sid, "field")
  collection_campaign_create(sid, "territorial", "Cuotas", fase = "field")
  sid
}

# El avance de Monitoreo: la primera zona completa; en la segunda, una celda completa y las demás en curso.
.mtppt_avance <- function(sid, ef = c(2L, 1L, 0L, 1L)) {
  canon <- hojas_ruta_cuotas_canonicas(.mcamp_territorial_envio(session_get(sid), "field"))
  zona <- function(u, logradas) {
    celdas <- Map(function(q, e) list(celda = q$celda, meta = q$n, efectivas = e, falta = max(0L, q$n - e)), u$cuotas, logradas)
    falta <- sum(vapply(celdas, `[[`, 0L, "falta"))
    list(id_zona = u$id, celdas = rev(celdas), falta = falta, unidades = 4L, unidades_completas = sum(vapply(celdas, function(c) c$falta == 0L, TRUE)))
  }
  list(declarado = TRUE, zonas = list(zona(canon$unidades[[1]], c(2L, 2L, 2L, 3L)), zona(canon$unidades[[2]], ef)))
}

.mtppt_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

test_that("solo salen las unidades sin completar, con lo logrado cruzado por celda", {
  sid <- .mtppt_sesion()
  cuotas <- .mtppt_avance(sid)
  local_mocked_bindings(.mtpp_cuotas = function(sid, fase) cuotas)
  r <- collection_territorial_conteo_pendientes(sid)
  expect_true(r$disponible)
  expect_identical(r$total, 2L)
  expect_identical(r$pendientes, list("150132"))
  expect_identical(r$falta, 4L)
  # Las celdas del avance llegan en otro orden: se cruzan por código.
  ctx <- .mtpp_contexto(.mtp_contexto(sid, NULL, NULL, "pendientes"), sid, NULL)
  expect_length(ctx$cabeceras, 1L)
  expect_identical(ctx$cabeceras[[1]]$logradas, c(2L, 1L, 0L, 1L))
  expect_identical(ctx$corte, "25/10 07:00")

  skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  papel <- collection_territorial_papel(sid, pieza = "conteo", alcance = "pendientes")
  expect_identical(papel$umps, 1L)
  t <- gsub("\\s+", " ", paste(system2("pdftotext", c("-layout", shQuote(session_get(sid)$files[[papel$file_id]]$path), "-"), stdout = TRUE), collapse = " "))
  expect_match(t, "corte del 25/10 07:00", fixed = TRUE)
  expect_match(t, "4 entrevistas pendientes de 8,", fixed = TRUE)
  expect_match(t, "Completa", fixed = TRUE)
  expect_match(t, "Total 4 [0-9] [0-9] 4 [0-9] [0-9] 4")
})

test_that("sin corte, con una columna sin relacionar o con todo completo no hay hojas pendientes y se dice por qué", {
  sid <- .mtppt_sesion()
  expect_identical(collection_territorial_conteo_pendientes(sid)$motivo, "sin_corte")
  expect_identical(.mtppt_code(collection_territorial_papel(sid, pieza = "conteo", alcance = "pendientes")), "E_COLLECTION_TERRITORIAL_CONTEO_SIN_AVANCE")
  sin <- .mtppt_avance(sid)
  sin$zonas[[2]]$celdas[[1]]$efectivas <- NA_integer_; sin$zonas[[2]]$falta <- NA_integer_
  local({
    local_mocked_bindings(.mtpp_cuotas = function(sid, fase) sin)
    expect_identical(collection_territorial_conteo_pendientes(sid)$motivo, "sin_variable")
  })
  todo <- .mtppt_avance(sid, c(2L, 2L, 2L, 2L))
  local_mocked_bindings(.mtpp_cuotas = function(sid, fase) todo)
  expect_length(collection_territorial_conteo_pendientes(sid)$pendientes, 0L)
  expect_identical(.mtppt_code(collection_territorial_papel(sid, pieza = "conteo", alcance = "pendientes")), "E_COLLECTION_TERRITORIAL_CONTEO_COMPLETO")
  expect_identical(.mtppt_code(collection_territorial_papel(sid, pieza = "ruteo", alcance = "pendientes")), "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA")
  # La hoja de siempre no cambia.
  expect_identical(collection_territorial_papel(sid, pieza = "conteo", alcance = "todas")$umps, 2L)
})

test_that("las fichas mandan sobre las zonas y el envío heredado se cruza por sexo y rango", {
  fichas <- list(declarado = TRUE, zonas = list(), fichas = list(items = list(
    list(id = "F001", completa = TRUE, falta = 0L, metas = list(list(celda = list(sexo = "h", c = "1"), efectivas = 2L))),
    list(id = "F002", completa = FALSE, falta = 1L, metas = list(list(celda = list(sexo = "h", c = "1"), efectivas = 1L))))))
  u <- .mtpp_unidades(fichas, list())
  expect_identical(names(u), c("F001", "F002"))
  expect_identical(vapply(u, `[[`, TRUE, "completa"), c(F001 = TRUE, F002 = FALSE))
  expect_identical(u$F002$logradas[[.mtpp_clave(list(c = "1", sexo = "h"))]], 1L)

  envio <- list(zonas = list(list(id_zona = "Z1", cuotas = list(
    list(sexo = "Hombre", rango_id = "18_29", rango_edad = "18 a 29", n = 3L), list(sexo = "Mujer", rango_id = "18_29", rango_edad = "18 a 29", n = 3L)))))
  heredado <- list(zonas = list(list(id_zona = "Z1", unidades = 2L, unidades_completas = 1L, celdas = list(
    list(sexo = "Mujer", rango_edad = "18 a 29", efectivas = 3L, falta = 0L), list(sexo = "Hombre", rango_edad = "18 a 29", efectivas = 1L, falta = 2L)))))
  z <- .mtpp_unidades(heredado, envio)$Z1
  expect_identical(z$logradas[[.mtpp_clave(list(sexo = "hombre", edad = "18_29"))]], 1L)
  expect_identical(z$falta, 2L)
  expect_false(z$completa)
})
