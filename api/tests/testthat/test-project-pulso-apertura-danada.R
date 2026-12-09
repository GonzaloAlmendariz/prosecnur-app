# Abrir un .pulso dañado o incompleto: 400 con la causa, nunca "error interno",
# y los archivos que faltan se dicen en el estado del proyecto (2026-12-09).
# Las copias rotas se arman del .pulso sintético canónico.

.pad_ref <- function() {
  ruta <- test_path("..", "..", "inst", "audit_reference", "prosecnur_audit_reference.pulso")
  if (!file.exists(ruta)) ruta <- system.file("audit_reference", "prosecnur_audit_reference.pulso", package = "prosecnurapp")
  if (!nzchar(ruta) || !file.exists(ruta)) skip("Falta el .pulso de auditoría canónico.")
  ruta
}

.pad_error <- function(ruta) tryCatch({ suppressMessages(load_pulso(ruta)); NULL }, error = function(e) e)

.pad_rearmar <- function(sin = character(0), cambiar = list(), envir = parent.frame()) {
  dir <- withr::local_tempdir(.local_envir = envir)
  zip::unzip(.pad_ref(), exdir = dir)
  for (x in sin) unlink(file.path(dir, x), recursive = TRUE)
  for (nm in names(cambiar)) writeBin(cambiar[[nm]], file.path(dir, nm))
  destino <- withr::local_tempfile(fileext = ".pulso", .local_envir = envir)
  withr::with_dir(dir, zip::zip(destino, list.files(dir, recursive = TRUE, include.dirs = FALSE)))
  destino
}

test_that("un archivo vacío, cortado o que no es zip se rechaza con 400 y la causa", {
  vacio <- withr::local_tempfile(fileext = ".pulso"); writeBin(raw(0), vacio)
  no_zip <- withr::local_tempfile(fileext = ".pulso"); writeLines("hola", no_zip)
  ref <- .pad_ref()
  cortado <- withr::local_tempfile(fileext = ".pulso")
  writeBin(readBin(ref, "raw", file.size(ref))[seq_len(file.size(ref) %/% 2)], cortado)
  for (ruta in c(vacio, no_zip, cortado)) {
    e <- .pad_error(ruta)
    expect_s3_class(e, "api_error")
    expect_identical(e$status, 400)
    expect_identical(e$code, "E_PULSO_CORRUPT")
    expect_false(grepl("Error interno|zip file|cannot be opened", conditionMessage(e)))
  }
  expect_match(conditionMessage(.pad_error(vacio)), "0 bytes")
})

test_that("un estado ilegible o sin forma de proyecto dice que el proyecto está dañado", {
  cortado <- .pad_rearmar(cambiar = list("state.rds" = as.raw(1:200)))
  e <- .pad_error(cortado)
  expect_identical(e$code, "E_PULSO_READ_FAILED")
  expect_false(grepl("connection|state.rds", conditionMessage(e)))

  rds_texto <- withr::local_tempfile(fileext = ".rds"); saveRDS("hola", rds_texto)
  no_lista <- .pad_rearmar(cambiar = list("state.rds" = readBin(rds_texto, "raw", file.size(rds_texto))))
  e2 <- .pad_error(no_lista)
  expect_identical(e2$status, 400)
  expect_identical(e2$code, "E_PULSO_CORRUPT")
})

test_that("sin estado guardado se dice que el proyecto está incompleto", {
  e <- .pad_error(.pad_rearmar(sin = "state.rds"))
  expect_identical(e$code, "E_PULSO_CORRUPT")
  expect_match(conditionMessage(e), "incompleto")
})

test_that("un .pulso sin sus archivos abre y el estado dice cuáles faltan", {
  r <- suppressMessages(load_pulso(.pad_rearmar(sin = "files")))
  st <- project_status(r$session_id)
  faltan <- unlist(st$archivos_faltantes)
  expect_gt(length(faltan), 0L)
  expect_true(all(nzchar(faltan)))

  completo <- suppressMessages(load_pulso(.pad_ref()))
  expect_length(project_status(completo$session_id)$archivos_faltantes, 0L)
})

test_that("el proyecto abierto sin archivos de antes sigue sin avisos", {
  s <- list(files = list())
  expect_identical(.pulso_archivos_faltantes(s), character(0))
  s2 <- list(files = list(a = list(path = tempfile(), original_name = "datos.xlsx", kind = "data"),
                          b = list(path = NULL, kind = "xlsform")))
  expect_identical(.pulso_archivos_faltantes(s2), c("datos.xlsx", "xlsform"))
})
