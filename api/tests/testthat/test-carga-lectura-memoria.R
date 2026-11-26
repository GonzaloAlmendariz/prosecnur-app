# Memoria de lecturas de Carga: cuándo reutiliza, cuándo recalcula y qué retiene.

.clm_archivo <- function(df, carpeta = tempfile("clm"), nombre = "d.csv") {
  dir.create(carpeta, showWarnings = FALSE, recursive = TRUE)
  p <- file.path(carpeta, nombre)
  utils::write.csv(df, p, row.names = FALSE)
  p
}

.clm_inst <- function(label2 = "No", tipo = "select_one sn") list(
  survey = data.frame(type = c(tipo, "text"), name = c("p1", "t"), label = c("P1", "T"),
                      list_name = c("sn", NA), stringsAsFactors = FALSE),
  choices = data.frame(list_name = "sn", name = c("1", "2"), label = c("Si", label2),
                       stringsAsFactors = FALSE)
)

.clm_mapa <- function(a = "1", b = "2") list(list(
  variable = "p1", type = "select_one", list_name = "sn", confirmed = TRUE,
  mappings = list(list(source_code = "1", xls_code = a), list(source_code = "2", xls_code = b))
))

# Cuenta cuántas veces se normaliza de verdad.
.clm_contar <- function(env = parent.frame()) {
  original <- normalize_data_for_xlsform
  n <- new.env()
  n$n <- 0L
  local_mocked_bindings(
    normalize_data_for_xlsform = function(...) {
      n$n <- n$n + 1L
      original(...)
    },
    .package = "prosecnurapp", .env = env
  )
  n
}

test_that("el mismo archivo, formulario y mapas se normalizan una sola vez", {
  .carga_memo_vaciar()
  p <- .clm_archivo(data.frame(p1 = c(1, 2), t = c("a", "b")))
  n <- .clm_contar()
  a <- .carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "alta")
  b <- .carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "alta")
  expect_identical(n$n, 1L)
  expect_identical(a, b)
  # Modificar lo devuelto no toca lo guardado.
  b$p1[1] <- 99
  expect_identical(.carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "alta"), a)
  expect_identical(n$n, 1L)
  # El lector de la vista previa del csv no es el del alta.
  .carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "vista_previa")
  expect_identical(n$n, 2L)
})

test_that("cambiar el archivo, survey, choices o los mapas recalcula", {
  .carga_memo_vaciar()
  p <- .clm_archivo(data.frame(p1 = c(1, 2), t = c("a", "b")))
  n <- .clm_contar()
  base <- .carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "alta")

  # Mismo nombre y mismo tamaño, otro contenido.
  hora <- file.info(p)$mtime
  tam <- file.info(p)$size
  .clm_archivo(data.frame(p1 = c(2, 1), t = c("a", "b")), dirname(p))
  Sys.setFileTime(p, hora)
  expect_identical(file.info(p)$size, tam)
  otro <- .carga_normalizar_respuestas(p, "csv", .clm_inst(), NULL, "alta")
  expect_identical(n$n, 2L)
  expect_identical(as.character(otro$p1), rev(as.character(base$p1)))

  # survey: `t` pasa a pregunta cerrada y deja de forzarse a texto, etc.
  .carga_normalizar_respuestas(p, "csv", .clm_inst(tipo = "text"), NULL, "alta")
  expect_identical(n$n, 3L)
  .carga_normalizar_respuestas(p, "csv", .clm_inst(label2 = "Nunca"), NULL, "alta")
  expect_identical(n$n, 4L)

  cruzado <- .carga_normalizar_respuestas(p, "csv", .clm_inst(), .clm_mapa("2", "1"), "alta")
  expect_identical(n$n, 5L)
  expect_identical(as.character(cruzado$p1), rev(as.character(otro$p1)))
  .carga_normalizar_respuestas(p, "csv", .clm_inst(), .clm_mapa("1", "2"), "alta")
  expect_identical(n$n, 6L)
})

test_that("el formulario subido otra vez conserva su propia ruta y uno editado se relee", {
  .carga_memo_vaciar()
  origen <- system.file("samples", "demo_instrumento.xlsx", package = "prosecnurapp")
  d <- tempfile("clm"); dir.create(d)
  a <- file.path(d, "a.xlsx"); b <- file.path(d, "b.xlsx")
  file.copy(origen, a); file.copy(origen, b)
  expect_identical(.carga_reporte_instrumento(a), reporte_instrumento(path = a))
  expect_identical(.carga_reporte_instrumento(b), reporte_instrumento(path = b))
  otro <- system.file("samples", "acreditacion", "docentes_inst.xlsx", package = "prosecnurapp")
  file.copy(otro, a, overwrite = TRUE)
  expect_identical(.carga_reporte_instrumento(a), reporte_instrumento(path = a))
})

test_that("un cálculo que falla no se guarda", {
  .carga_memo_vaciar()
  p <- .clm_archivo(data.frame(p1 = 1))
  expect_error(.carga_leer_respuestas(p, "pdf", "vista_previa"), class = "api_error")
  expect_error(.carga_leer_respuestas(p, "pdf", "alta"), class = "api_error")
  expect_length(.carga_memo_env$entradas, 0L)
})

test_that("la memoria se acota por tamaño y cantidad, y es de una sola sesión", {
  .carga_memo_vaciar()
  on.exit(.carga_memo_vaciar(), add = TRUE)
  raiz <- tempfile("clm")
  p1 <- .clm_archivo(data.frame(x = 1), file.path(raiz, "prosecnur", "s1", "uploads"))
  p1b <- .clm_archivo(data.frame(x = 1), file.path(raiz, "prosecnur", "s1", "otros"))
  p2 <- .clm_archivo(data.frame(x = 1), file.path(raiz, "prosecnur", "s2", "uploads"))
  veces <- 0L
  valor <- function() { veces <<- veces + 1L; numeric(1000) }

  local_mocked_bindings(.CARGA_MEMO_BYTES_VALOR = 100, .package = "prosecnurapp")
  .carga_memo_obtener("enorme", p1, valor)
  expect_length(.carga_memo_env$entradas, 0L)

  local_mocked_bindings(.CARGA_MEMO_BYTES_VALOR = 1e6, .CARGA_MEMO_BYTES_TOTAL = 20000, .package = "prosecnurapp")
  for (k in c("a", "b")) .carga_memo_obtener(k, p1, valor)
  .carga_memo_obtener("a", p1b, valor)                       # "a" queda como la más reciente
  .carga_memo_obtener("c", p1, valor)                        # no caben tres: sale "b"
  expect_identical(names(.carga_memo_env$entradas), c("a", "c"))

  local_mocked_bindings(.CARGA_MEMO_BYTES_TOTAL = 1e9, .package = "prosecnurapp")
  for (k in letters[1:10]) .carga_memo_obtener(k, p1, valor)
  expect_length(.carga_memo_env$entradas, .CARGA_MEMO_MAX)

  .carga_memo_obtener("z", p2, valor)                        # otra sesión: sale la anterior
  expect_identical(names(.carga_memo_env$entradas), "z")
  unlink(dirname(p2), recursive = TRUE)                      # session_delete borra la carpeta
  .carga_memo_obtener("z2", .clm_archivo(data.frame(x = 1), file.path(raiz, "prosecnur", "s2", "x")), valor)
  expect_identical(names(.carga_memo_env$entradas), "z2")
})

# ---- La clave cubre todo lo que la normalización lee ---------------------------

# Funciones del paquete alcanzables desde `raiz` y sus símbolos globales.
.clm_alcance <- function(raiz, ns = asNamespace("prosecnurapp"), extra = list()) {
  vistas <- character(); pend <- raiz; globales <- character()
  while (length(pend)) {
    f <- pend[[1]]; pend <- pend[-1]
    if (f %in% vistas) next
    vistas <- c(vistas, f)
    obj <- if (!is.null(extra[[f]])) extra[[f]] else get(f, envir = ns, inherits = FALSE)
    g <- if (is.function(obj)) all.names(body(obj), unique = TRUE) else character()
    globales <- union(globales, g)
    pend <- c(pend, g[vapply(g, exists, logical(1), envir = ns, inherits = FALSE)])
  }
  list(funciones = vistas, globales = globales)
}

.clm_prohibidos <- c("getOption", "options", "Sys.getenv", "session_get", "session_set", ".session_env",
                     "globalenv", "parent.frame", "sys.function", "sys.call", "eval", "assign", "<<-",
                     "readRDS", "read_excel", "readLines", "file", "tempfile", "runif", "sample", "rnorm", "do.call")

test_that("normalize_data_for_xlsform no consulta opciones, sesión, disco ni azar", {
  a <- .clm_alcance("normalize_data_for_xlsform")
  expect_true(all(c(".dn_match_sm_dummy_columns", ".dn_texto_declarado") %in% a$funciones))
  expect_identical(intersect(a$globales, .clm_prohibidos), character(0))
  # El reloj solo sella `normalized_at`.
  con_reloj <- Filter(function(f) {
    o <- get(f, envir = asNamespace("prosecnurapp"))
    is.function(o) && "Sys.time" %in% all.names(body(o))
  }, a$funciones)
  expect_identical(con_reloj, "normalize_data_for_xlsform")
  # El detector ve una lectura escondida un nivel más abajo.
  trampa <- .clm_alcance("raiz_falsa", extra = list(
    raiz_falsa = function(x) .dn_norm_text(getOption("algo"))
  ))
  expect_identical(intersect(trampa$globales, .clm_prohibidos), "getOption")
  expect_true(".dn_norm_text" %in% trampa$funciones)
})

test_that("la normalización solo depende de survey, choices y mapas del formulario", {
  for (caso in list(c("acreditacion/docentes_inst.xlsx", "acreditacion/docentes_data.sav", "sav"),
                    c("demo_instrumento.xlsx", "demo_data.xlsx", "xlsx"))) {
    ruta <- function(x) system.file("samples", x, package = "prosecnurapp")
    inst <- reporte_instrumento(path = ruta(caso[1]))
    datos <- .read_data_any_path(ruta(caso[2]), caso[3])
    sin_hora <- function(x) {
      n <- attr(x, "xlsform_normalized")
      if (!is.null(n)) { n$normalized_at <- NULL; attr(x, "xlsform_normalized") <- n }
      x
    }
    completo <- sin_hora(normalize_data_for_xlsform(datos, inst))
    minimo <- sin_hora(normalize_data_for_xlsform(datos, list(survey = inst$survey, choices = inst$choices)))
    # El resto del formulario y sus atributos, alterados a propósito.
    roto <- lapply(inst, function(x) "otro valor")
    roto$survey <- inst$survey; roto$choices <- inst$choices
    attr(roto, "lo_que_sea") <- 1
    expect_gt(ncol(completo), 5L)
    expect_identical(minimo, completo)
    expect_identical(sin_hora(normalize_data_for_xlsform(datos, roto)), completo)
  }
})
