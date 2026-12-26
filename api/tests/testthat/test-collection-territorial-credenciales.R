# Credenciales del equipo y carta de presentación de la campaña territorial (checklist campañas territorial y aulas
# 2026-12-09, tanda 2): ocho credenciales por hoja, una carta por persona, nunca un DNI y nada inventado.

.mtc_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  sid <- .hre_session()
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  sid
}

.mtc_texto <- function(path) paste(pdftools::pdf_text(path), collapse = "\n")

test_that("parrafos: el nombre, el código y lo que declara la Ficha; sin Ficha, en blanco y sin inventar", {
  ctx <- list(estudio = "Encuesta Lima 2026", cliente = "Cliente Demo", objetivo = "Medir la opinión", equipo = list())
  p <- .mtc_parrafos(ctx, list(codigo = "P101", nombre = "Ana Ruiz"))
  expect_match(p[[1]], "Ana Ruiz, encuestador o encuestadora del estudio \"Encuesta Lima 2026\", que lleva la credencial con el código P101.", fixed = TRUE)
  expect_true(any(p == "El estudio se realiza por encargo de Cliente Demo."))
  expect_true(any(p == "Objetivo del estudio: Medir la opinión."))
  vacio <- .mtc_parrafos(list(estudio = "", cliente = "", objetivo = "", equipo = list()), NULL)
  expect_match(vacio[[1]], "de este estudio", fixed = TRUE)
  expect_false(any(grepl("por encargo|Objetivo", vacio)))
})

test_that("credenciales: ocho por hoja, con el equipo de Monitoreo; sin equipo, una hoja en blanco", {
  ctx <- list(estudio = "Encuesta Lima 2026", cliente = "", objetivo = "",
              equipo = lapply(1:9, function(i) list(codigo = sprintf("P1%02d", i), nombre = sprintf("Persona %d", i))))
  f <- .mtc_credenciales_pdf(ctx, tempfile(fileext = ".pdf"))
  expect_identical(attr(f, "paginas"), 2L)
  txt <- pdftools::pdf_text(f)
  expect_length(txt, 2L)
  expect_match(txt[[1]], "Persona 8")
  expect_match(txt[[2]], "Persona 9")
  expect_false(grepl("DNI", paste(txt, collapse = " ")))
  ctx$equipo <- list()
  g <- .mtc_credenciales_pdf(ctx, tempfile(fileext = ".pdf"))
  expect_identical(attr(g, "paginas"), 1L)
  expect_identical(lengths(regmatches(pdftools::pdf_text(g), gregexpr("CREDENCIAL DE ENCUESTADOR", pdftools::pdf_text(g)))), 8L)
})

test_that("con la campaña: descarga registrada, vista impresa por persona y código ajeno 404", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_credenciales(sid, pieza = "credenciales")
  expect_identical(r$pieza, "credenciales")
  expect_true(file.exists(session_get(sid)$files[[r$file_id]]$path))
  c1 <- collection_territorial_credenciales(sid, pieza = "carta")
  expect_identical(c1$paginas, max(1L, c1$personas))
  v <- collection_territorial_vista_impresa(sid, pieza = "carta")
  expect_match(v$imagen, "^data:image/png;base64,")
  expect_lt(v$ancho_pt, v$alto_pt)
  code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code(collection_territorial_vista_impresa(sid, pieza = "carta", unidad = "NO-EXISTE")), "E_COLLECTION_TERRITORIAL_PAPEL_UNIDAD")
  expect_identical(code(collection_territorial_credenciales(sid, pieza = "otra")), "E_COLLECTION_TERRITORIAL_PAPEL_PIEZA")
})

test_that("el contacto de confirmación sale en la carta y su teléfono en la credencial; sin él, igual que antes", {
  sid <- .mtc_sesion(); on.exit(session_delete(sid), add = TRUE)
  C <- "territorial.principal"
  expect_identical(collection_territorial_contacto_get(sid, C)$contacto, list(nombre = "", telefono = "", correo = ""))
  antes <- .mtvi_huella(sid, C)
  r <- collection_territorial_contacto_put(sid, C, " Persona Uno ", "900 000 000", "")
  expect_identical(r$contacto, list(nombre = "Persona Uno", telefono = "900 000 000", correo = ""))
  # La vista impresa guardada no se reutiliza con otro contacto.
  expect_false(identical(.mtvi_huella(sid, C), antes))
  carta <- .mtc_texto(.mtc_escribir(sid, C, "carta", tempfile(fileext = ".pdf"))$path)
  expect_match(carta, "Persona Uno"); expect_match(carta, "900 000 000")
  cred <- .mtc_texto(.mtc_escribir(sid, C, "credenciales", tempfile(fileext = ".pdf"))$path)
  expect_match(cred, "Confirmar identidad"); expect_match(cred, "900 000 000")
  collection_territorial_contacto_put(sid, C, "", "", "")
  expect_false(grepl("Confirmar identidad", .mtc_texto(.mtc_escribir(sid, C, "credenciales", tempfile(fileext = ".pdf"))$path)))
  code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
  expect_identical(code(collection_territorial_contacto_put(sid, C, "Persona", "llamar", "")), "E_COLLECTION_TERRITORIAL_CONTACTO_INVALIDO")
  expect_identical(code(collection_territorial_contacto_put(sid, C, "Persona", "", "persona arroba")), "E_COLLECTION_TERRITORIAL_CONTACTO_INVALIDO")
})
