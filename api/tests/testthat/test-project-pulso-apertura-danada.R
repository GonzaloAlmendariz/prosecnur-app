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

# --- Guardar cuando el destino no deja escribir -------------------------------

.pad_sesion_abierta <- function(envir = parent.frame()) {
  r <- suppressMessages(load_pulso(.pad_ref()))
  withr::defer(session_delete(r$session_id), envir = envir)
  r$session_id
}

test_that("un archivo bloqueado no se da por guardado: 409, sigue sin guardar y el anterior no cambia", {
  sid <- .pad_sesion_abierta()
  destino <- withr::local_tempfile(fileext = ".pulso")
  build_pulso(sid, destino)
  antes <- unname(tools::md5sum(destino))
  session_set(sid, "extra_key", "cambio sin guardar")
  expect_true(isTRUE(session_get(sid)$project_dirty))

  local_mocked_bindings(.pulso_renombrar = function(de, a) FALSE, .pulso_copiar_encima = function(de, a) FALSE)
  e <- tryCatch({ build_pulso(sid, destino); NULL }, error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$status, 409)
  expect_identical(e$code, "E_PULSO_WRITE_FAILED")
  expect_true(isTRUE(session_get(sid)$project_dirty))
  expect_identical(unname(tools::md5sum(destino)), antes)
  expect_false(file.exists(paste0(destino, ".tmp")))
})

test_that("si el rename falla pero se puede copiar encima, se guarda", {
  sid <- .pad_sesion_abierta()
  destino <- withr::local_tempfile(fileext = ".pulso")
  local_mocked_bindings(.pulso_renombrar = function(de, a) FALSE)
  expect_true(isTRUE(build_pulso(sid, destino)$ok))
  expect_true(file.exists(destino))
  expect_false(file.exists(paste0(destino, ".tmp")))
  expect_false(isTRUE(session_get(sid)$project_dirty))
})

test_that("una carpeta donde no se puede escribir da la causa en llano", {
  skip_on_os("windows")
  sid <- .pad_sesion_abierta()
  e <- tryCatch({ suppressMessages(build_pulso(sid, "/proc/no_se_puede.pulso")); NULL }, error = function(e) e)
  expect_identical(e$code, "E_PULSO_ZIP_FAILED")
  expect_false(grepl("zip.c|Cannot open", conditionMessage(e)))
  expect_match(conditionMessage(e), "sigue sin guardar")
})

# --- Nombres de archivo largos dentro del .pulso ------------------------------

test_that("el nombre dentro del paquete se acorta a 80 bytes y conserva la extensión", {
  fid <- "abc"
  expect_identical(.pulso_nombre_en_paquete(fid, "datos.xlsx"), "abc__datos.xlsx")
  expect_identical(.pulso_nombre_en_paquete(fid, "a/b\\c.csv"), "abc__a_b_c.csv")
  expect_identical(.pulso_nombre_en_paquete(fid, NULL), "abc__file")
  largo <- .pulso_nombre_en_paquete(fid, paste0(strrep("ñ", 200), ".xlsx"))
  expect_true(endsWith(largo, ".xlsx"))
  expect_lte(nchar(sub("^abc__", "", largo), type = "bytes"), 80L + 5L)
  expect_true(validUTF8(largo))
})

test_that("un formulario subido con un nombre de 300 caracteres viaja en el .pulso", {
  sid <- session_create()
  withr::defer(session_delete(sid))
  form <- withr::local_tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c("integer", "text"), name = c("edad", "obs"), label = c("Edad", "Obs")),
    choices = data.frame(list_name = "x", name = "1", label = "Uno")
  ), form)
  meta <- save_upload(sid, "xlsform", paste0(strrep("n", 300), ".xlsx"), readBin(form, "raw", file.size(form)))
  datos <- withr::local_tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(data.frame(edad = 30, obs = "ok"), datos)
  suppressMessages(.carga_procesar_instrumento(sid, meta))
  d <- save_upload(sid, "data", "datos.xlsx", readBin(datos, "raw", file.size(datos)))
  suppressMessages(.carga_sin_rastro_si_falla(sid, d$file_id, .carga_procesar_data(sid, d)))

  destino <- withr::local_tempfile(fileext = ".pulso")
  r <- build_pulso(sid, destino)
  expect_length(unlist(r$refs_perdidas), 0L)
  expect_true(any(startsWith(basename(zip::zip_list(destino)$filename), paste0(meta$file_id, "__"))))

  abierto <- suppressMessages(load_pulso(destino))
  withr::defer(session_delete(abierto$session_id))
  reabierto <- session_get(abierto$session_id)$files[[meta$file_id]]
  expect_true(file.exists(reabierto$path))
  expect_identical(reabierto$original_name, meta$original_name)
})
