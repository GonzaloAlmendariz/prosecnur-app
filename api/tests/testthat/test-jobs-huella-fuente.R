# Cada trabajo callr cargaba la fuente con load_all (~10 s medidos en la nube, 2026-12-09) aunque el paquete instalado fuera
# idéntico. El launcher marca el instalado con la huella de la fuente que instaló; el worker y el arranque lo cargan con
# library() sólo si esa marca coincide con la huella actual (jobs_huella_fuente.R).

.jh_fuente_falsa <- function() {
  raiz <- withr::local_tempdir(.local_envir = parent.frame())
  dir.create(file.path(raiz, "R"))
  dir.create(file.path(raiz, "inst", "plantillas"), recursive = TRUE)
  writeLines("f <- function() 1", file.path(raiz, "R", "a.R"))
  writeLines("Package: prosecnurapp\nVersion: 9.9.9", file.path(raiz, "DESCRIPTION"))
  writeLines("export(f)", file.path(raiz, "NAMESPACE"))
  writeLines("x", file.path(raiz, "inst", "plantillas", "p.txt"))
  raiz
}

.jh_lib_falsa <- function() {
  lib <- withr::local_tempdir(.local_envir = parent.frame())
  dir.create(file.path(lib, "prosecnurapp", "Meta"), recursive = TRUE)
  writeLines("Package: prosecnurapp\nVersion: 9.9.9\nBuilt: R 4.5.0; ; 2026-12-09; unix", file.path(lib, "prosecnurapp", "DESCRIPTION"))
  saveRDS(list(DESCRIPTION = c(Package = "prosecnurapp", Version = "9.9.9")), file.path(lib, "prosecnurapp", "Meta", "package.rds"))
  lib
}

test_that("la huella cambia con el código, la metadata y los archivos de inst/", {
  fuente <- .jh_fuente_falsa()
  h0 <- .jobs_huella_fuente(fuente)
  expect_match(h0, "^[0-9a-f]{32}$")
  expect_identical(.jobs_huella_fuente(fuente), h0)
  # La misma fuente da la misma huella en cualquier orden de locale (testthat corre con LC_COLLATE=C).
  writeLines("g <- 1", file.path(fuente, "R", "B.R"))
  hc <- withr::with_collate("C", .jobs_huella_fuente(fuente))
  expect_identical(withr::with_collate("en_US.UTF-8", .jobs_huella_fuente(fuente)), hc)
  unlink(file.path(fuente, "R", "B.R"))

  writeLines("f <- function() 2", file.path(fuente, "R", "a.R"))
  h1 <- .jobs_huella_fuente(fuente)
  expect_false(identical(h1, h0))

  writeLines("Package: prosecnurapp\nVersion: 9.9.10", file.path(fuente, "DESCRIPTION"))
  h2 <- .jobs_huella_fuente(fuente)
  expect_false(identical(h2, h1))

  writeLines("xyz", file.path(fuente, "inst", "plantillas", "p.txt"))
  expect_false(identical(.jobs_huella_fuente(fuente), h2))

  expect_true(is.na(.jobs_huella_fuente(file.path(fuente, "no-existe"))))
  expect_true(is.na(.jobs_huella_fuente("")))
})

test_that("sólo el instalado marcado con la huella de la fuente actual cuenta como esa fuente", {
  fuente <- .jh_fuente_falsa()
  lib <- .jh_lib_falsa()
  # Sin marca (instalación manual, CI): se sigue cargando la fuente.
  expect_true(is.na(.jobs_huella_instalada(lib)))
  expect_false(.jobs_instalado_es_fuente(fuente, lib))

  expect_true(.jobs_marcar_instalado(fuente, lib))
  expect_identical(.jobs_huella_instalada(lib), .jobs_huella_fuente(fuente))
  expect_true(.jobs_instalado_es_fuente(fuente, lib))

  # La fuente se edita después de instalar: la marca ya no coincide.
  writeLines("f <- function() 3", file.path(fuente, "R", "a.R"))
  expect_false(.jobs_instalado_es_fuente(fuente, lib))
})

test_that("el verificador que viaja al worker no arrastra el paquete al deserializarse", {
  skip_if_not_installed("callr")
  es_fuente <- .jobs_verificador_portatil()
  expect_false(identical(environment(es_fuente), asNamespace("prosecnurapp")))
  fuente <- .jh_fuente_falsa()
  lib <- .jh_lib_falsa()
  .jobs_marcar_instalado(fuente, lib)
  res <- callr::r(function(f, fuente, lib) {
    list(es = f(fuente, lib), cargado = "prosecnurapp" %in% loadedNamespaces())
  }, args = list(f = es_fuente, fuente = fuente, lib = lib))
  expect_true(res$es)
  expect_false(res$cargado)
})

test_that("el instalado marcado se firma como la fuente que instaló", {
  marca <- .jobs_huella_instalada_cargada()
  f <- .jobs_firma_paquete()
  if (is.na(marca)) {
    expect_true(f$origen %in% c("fuente", "instalado"))
  } else if (!pkgload::is_dev_package("prosecnurapp")) {
    expect_identical(f$origen, "fuente")
    expect_identical(f$hash, marca)
  }
  # Servidor con la fuente y worker con el instalado marcado con la misma huella: mismo código, sin aviso.
  padre <- list(version = "1.0.0", origen = "fuente", hash = "abc")
  expect_silent(.jobs_verificar_firma(padre, padre))
})

test_that("con el instalado cargado por library(), lo interno queda visible desde globalenv() como con load_all", {
  skip_if_not_installed("callr")
  instalado <- tryCatch(find.package("prosecnurapp", quiet = TRUE), error = function(e) character(0))
  skip_if(!length(instalado), "prosecnurapp no está instalado")
  res <- callr::r(function() {
    suppressMessages(library(prosecnurapp))
    ns <- asNamespace("prosecnurapp")
    if (!exists(".jobs_exponer_internos", envir = ns, inherits = FALSE)) return(NULL)
    antes <- exists(".vd_cmp_const_eq", envir = globalenv())
    get(".jobs_exponer_internos", envir = ns)()
    # El código que compila el motor de reglas (validacion_ast_compiler_r.R) se evalúa así.
    f <- get(".vd_cmp_const_eq", envir = globalenv())
    list(antes = antes, despues = is.function(f), mismo = identical(f, get(".vd_cmp_const_eq", envir = ns)),
         otra_vez = get(".jobs_exponer_internos", envir = ns)())
  })
  skip_if(is.null(res), "el paquete instalado es anterior a .jobs_exponer_internos")
  expect_false(res$antes)
  expect_true(res$despues)
  expect_true(res$mismo)
  expect_false(res$otra_vez)
})

test_that("la huella se calcula con una tilde en la ruta de instalación", {
  skip_if_not(isTRUE(l10n_info()[["UTF-8"]]), "La ruta con tilde necesita un locale UTF-8")
  raiz <- withr::local_tempdir()
  huellas <- vapply(c("Maria", "Mar\u00eda P\u00e9rez"), function(cuenta) {
    api <- file.path(raiz, cuenta, "api")
    dir.create(file.path(api, "R"), recursive = TRUE)
    writeLines("a <- 1", file.path(api, "R", "a.R"))
    writeLines("b <- 2", file.path(api, "R", "b.R"))
    writeLines("Package: x", file.path(api, "DESCRIPTION"))
    .jobs_huella_fuente(api)
  }, character(1), USE.NAMES = FALSE)
  expect_false(anyNA(huellas))
  expect_identical(huellas[[1]], huellas[[2]])
})
