# Archivo HTML único del tablero (ADR 0151, enmienda del 2026-11-24, segunda; contrato
# del HTML único, 4.3).
#
# Lo que fija este archivo: el HTML sale solo de la carpeta ya verificada; desarmado,
# es idéntico a ella archivo por archivo; la verificación corre por su cuenta sobre
# lo que el HTML trae (cada sabotaje se hace sobre un HTML ya armado) con las mismas
# funciones del armado; ningún texto corta un bloque; sin visor incrustable no se arma.
#
# El CI de R no tiene `api/inst/visor`: el visor se simula con un index.html que trae
# las dos etiquetas, un visor.js, una hoja y una letra citada con url() relativo.

source("setup-load-all.R")

.th_ruta_pulso <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.th_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .th_ruta_pulso("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

.th_error <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.th_int32 <- function(x) writeBin(as.integer(x), raw(), size = 4L, endian = "big")
# PNG que se recorre trozo por trozo (IHDR, IDAT, IEND). Con `texto`, lleva además un trozo tEXt con un autor,
# que el paquete quita (dashboard_tablero_imagenes_metadatos.R).
.th_trozo <- function(tipo, datos = raw(0)) {
  crc <- digest::digest(c(charToRaw(tipo), datos), algo = "crc32", serialize = FALSE)
  c(.th_int32(length(datos)), charToRaw(tipo), datos, as.raw(strtoi(substring(crc, c(1, 3, 5, 7), c(2, 4, 6, 8)), 16L)))
}
.TH_AUTOR <- c(charToRaw("Author"), as.raw(0), charToRaw("Ana Quispe, Lima"))
.th_png <- function(ancho = 120L, alto = 40L, relleno = 64L, texto = FALSE) {
  c(as.raw(c(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)),
    .th_trozo("IHDR", c(.th_int32(ancho), .th_int32(alto), as.raw(c(8, 6, 0, 0, 0)))),
    if (texto) .th_trozo("tEXt", .TH_AUTOR),
    .th_trozo("IDAT", as.raw(seq_len(relleno) %% 251L)), .th_trozo("IEND"))
}

.TH <- new.env(parent = emptyenv())

# Visor simulado, con la forma del compilado: las dos etiquetas una vez y una letra
# citada por la hoja con url() relativo.
.th_visor_escribir <- function(js = "(function(){var a=1,b=2;if(a<b){window.__visor='listo';}})();",
                               css = c(".visor{color:#222}", ".letra{background:url(./recursos-visor/letra.png) no-repeat}"),
                               etiquetas = c('    <script defer src="./visor.js"></script>',
                                             '    <link rel="stylesheet" href="./visor.css">')) {
  d <- tempfile("th_visor_")
  dir.create(file.path(d, "recursos-visor"), recursive = TRUE)
  html <- c("<!doctype html>", '<html lang="es">', "  <head>", '    <meta charset="UTF-8" />',
            '    <meta name="robots" content="noindex" />', "    <title>Tablero</title>",
            "    <style>", "      body { margin: 0; }", "    </style>", etiquetas, "  </head>", "  <body>",
            '    <div id="visor"></div>',
            "    <noscript>Este tablero necesita JavaScript, que esta vista previa no permite. Guarda el archivo y ábrelo con un navegador.</noscript>",
            "  </body>", "</html>")
  writeLines(enc2utf8(html), file.path(d, "index.html"), useBytes = TRUE)
  writeLines(js, file.path(d, "visor.js"))
  writeLines(css, file.path(d, "visor.css"))
  writeBin(.th_png(16L, 16L), file.path(d, "recursos-visor", "letra.png"))
  list(dir = d, archivos = sort(list.files(d, recursive = TRUE)))
}

.th_visor <- function() {
  if (is.null(.TH$visor)) .TH$visor <- .th_visor_escribir()
  .TH$visor
}

.th_bloque <- function(id, col, consulta) {
  list(id = id, tipo = "barras", posicion = list(col = col, fila = 0L, ancho = 6L, alto = 2L), consulta = consulta)
}

.th_escena <- function(bloque, nota = "Interno del expositor", comparar = NULL) {
  list(id = "e1", encuadre = list(pagina = "p1", bloques = list(list(bloque = bloque, lado = NULL, filtro = list())),
                                   principal = NULL),
       composicion = "uno-ancho", elementos = list(), estado = list(comparar = comparar), nota = nota)
}

.th_doc <- function(identidad) list(
  identidad = identidad,
  cortes = list(variables = list("M5_district"), cruzar_dos = FALSE),
  paginas = list(list(id = "p1", nombre = "Resumen", bloques = list(
    .th_bloque("edu", 0L, list(medida = "frecuencia", variables = list("M3_edu"))),
    .th_bloque("info", 6L, list(medida = "multiple", variables = list("D1_information")))))),
  # La escena compara por distrito: su escena~e1.json (partes, vía y grupos enumerados) también hace la ida y vuelta.
  recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(.th_escena("edu", comparar = "M5_district")))))

# Arma una vez por archivo de test la carpeta verificada y su HTML. `recorrido = NULL` arma el dashboard, que no
# lleva recorridos; con el id de un recorrido arma la entrega de ese recorrido solo.
.th_fixture <- function(clave, slug, documento, recorrido = NULL) {
  if (!is.null(.TH[[clave]])) return(.TH[[clave]])
  sid <- .th_abrir(slug, envir = testthat::teardown_env())
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  doc <- documento(sid)
  .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  dir <- tempfile("th_")
  dir.create(dir)
  withr::defer(unlink(dir, recursive = TRUE), envir = testthat::teardown_env())
  carpeta <- file.path(dir, "paquete")
  .tablero_paquete_armar(sid, carpeta, recorrido = recorrido)
  html <- file.path(dir, "tablero.html")
  info <- .tablero_html_unico_escribir(carpeta, html, .th_visor())
  .TH[[clave]] <- list(sid = sid, carpeta = carpeta, html = html, info = info, doc = doc)
  .TH[[clave]]
}

.th_doc_base <- function(sid) {
  logo <- .tablero_imagen_registrar(sid, "logo.png",
                                    paste0("data:image/png;base64,", jsonlite::base64_enc(.th_png(texto = TRUE))))$id
  .th_doc(list(titulo = "Resultados", logos = list(list(id = logo, alt = "Logo del estudio"))))
}
.th_base <- function() .th_fixture("base", "acnur_acg", .th_doc_base)
# El mismo documento publicado como entrega del recorrido r1: trae su escena y su comparación.
.th_recorrido <- function() .th_fixture("recorrido", "acnur_acg", .th_doc_base, recorrido = "r1")

.TH_CORTA <- "</script><script>window.__x=1</script><!--"
.TH_LITERAL <- "Para menor que escribe \\u003c en el campo"
.th_especial <- function() .th_fixture("especial", "acnur_acg", function(sid) {
  .th_doc(list(titulo = .TH_CORTA, subtitulo = .TH_LITERAL))
})

.th_texto <- function(path) .tablero_html_texto(.tablero_html_bytes(path))

.th_reemplazar <- function(txt, viejo, nuevo) {
  i <- regexpr(viejo, txt, fixed = TRUE)[[1]]
  stopifnot(i > 0L)
  paste0(substr(txt, 1L, i - 1L), nuevo, substr(txt, i + nchar(viejo), nchar(txt)))
}

# Copia del HTML ya armado con `f` aplicado a su texto.
.th_sabotear <- function(fx, f, env = parent.frame()) {
  copia <- file.path(withr::local_tempdir(.local_envir = env), "tablero.html")
  .tablero_html_escribir_texto(f(.th_texto(fx$html)), copia)
  copia
}

.th_cambiar_bloque <- function(txt, ruta, f, re = .TABLERO_HTML_RE_DATO, atributo = "data-ruta") {
  d <- .tablero_html_capturas(txt, re)
  k <- which(d$ruta == ruta)
  stopifnot(length(k) == 1L)
  nuevo <- sprintf('    <script type="application/json" %s="%s">%s</script>\n', atributo, ruta, f(d$contenido[[k]]))
  .th_reemplazar(txt, d$bloque[[k]], nuevo)
}

# Edita el JSON de un bloque como lo haría alguien que abre el archivo.
.th_json <- function(f) function(contenido) {
  x <- f(jsonlite::fromJSON(.tablero_html_unico_desescapar(contenido), simplifyVector = FALSE))
  .tablero_html_unico_escapar(paste0(as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null",
                                                                  digits = NA)), "\n"))
}

.th_verificar <- function(fx, html) {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  .th_error(.tablero_html_unico_verificar(html, fx$carpeta))
}

.th_listar <- function(d) sort(list.files(d, recursive = TRUE, all.files = TRUE, no.. = TRUE))

.th_identicas <- function(a, b) {
  expect_identical(.th_listar(a), .th_listar(b))
  for (f in .th_listar(b)) {
    expect_identical(.tablero_html_bytes(file.path(a, f)), .tablero_html_bytes(file.path(b, f)), info = f)
  }
}

.th_desarmar <- function(fx, env = parent.frame()) {
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  destino <- file.path(withr::local_tempdir(.local_envir = env), "desarmada")
  .tablero_html_unico_desarmar(fx$html, destino)
  destino
}

# --- Ida y vuelta -----------------------------------------------------------------------------

test_that("ida y vuelta: la carpeta desarmada es idéntica a la verificada y el HTML no cita ningún archivo (acnur_acg)", {
  fx <- .th_base()
  expect_null(.th_verificar(fx, fx$html))
  .th_identicas(.th_desarmar(fx), fx$carpeta)

  txt <- .th_texto(fx$html)
  expect_identical(.tablero_html_contar(txt, '<meta name="tablero-paquete" content="html-unico/v1" />'), 1L)
  expect_false(grepl("(?i)(src|href)\\s*=", txt, perl = TRUE))
  expect_false(grepl("url\\((?!\"data:)", txt, perl = TRUE))
  # La letra citada por la hoja va incrustada como data URI.
  expect_true(grepl('url("data:image/png;base64,', txt, fixed = TRUE))
  d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
  ix <- .tablero_paquete_leer(file.path(fx$carpeta, "indice.json"))
  json <- Filter(function(a) !identical(a$clase, "visor") && grepl("\\.json$", a$ruta), ix$archivos)
  expect_identical(d$ruta, c("indice.json", vapply(json, `[[`, "", "ruta")))
  expect_false(any(grepl("\\.js$", d$ruta)))
  # El dashboard no lleva recorridos: ni su entrada en tablero.json ni sus archivos de datos.
  expect_false(any(startsWith(d$ruta, "datos/_recorridos/")))
  expect_length(.tablero_paquete_leer(file.path(fx$carpeta, "tablero.json"))$recorridos, 0L)
  # La entrega del recorrido r1 también hace la ida y vuelta, y la comparación de su escena viaja en su bloque,
  # con las claves nuevas de la lista cerrada.
  fr <- .th_recorrido()
  expect_null(.th_verificar(fr, fr$html))
  .th_identicas(.th_desarmar(fr), fr$carpeta)
  dr <- .tablero_html_capturas(.th_texto(fr$html), .TABLERO_HTML_RE_DATO)
  expect_true("datos/_recorridos/r1/escena~e1.json" %in% dr$ruta)
  expect_identical(.tablero_paquete_leer(file.path(fr$carpeta, "indice.json"))$entrega,
                   list(tipo = "recorrido", recorrido = "r1"))
  esc <- .tablero_paquete_leer(file.path(fr$carpeta, "datos", "_recorridos", "r1", "escena~e1.json"))
  expect_true(all(c("categorias_de_comparar", "resultados") %in% names(esc)))
  expect_identical(esc$resultados[[1]][c("via", "parte")], list(via = "cruce", parte = NULL))
  # Cada imagen del índice en su bloque, con su data URI.
  r <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_RECURSO)
  expect_identical(r$ruta, vapply(Filter(function(x) identical(x$tipo, "png"), ix$recursos), `[[`, "", "archivo"))
  expect_true(all(startsWith(r$contenido, '"data:image/png;base64,')))
  # Nada del tablero fuera de los bloques: el <title> es el del visor.
  expect_identical(.tablero_html_contar(txt, "<title>Tablero</title>"), 1L)
  expect_identical(.tablero_html_contar(txt, "Resultados"), 1L)   # solo dentro del bloque tablero.json
  # Mismo contenido, mismo HTML.
  otra <- tempfile(fileext = ".html")
  .tablero_html_unico_escribir(fx$carpeta, otra, .th_visor())
  expect_identical(.tablero_html_bytes(otra), .tablero_html_bytes(fx$html))
  # El peso y las partes salen del archivo escrito.
  expect_identical(fx$info$peso_bytes, as.numeric(file.size(fx$html)))
  expect_equal(sum(unlist(fx$info$partes)), fx$info$peso_bytes)
  expect_identical(fx$info$imagenes, 1L)
  expect_identical(fx$info$nivel, "normal")
  # El logo se subió con un trozo tEXt (un autor): en la carpeta y en el HTML va sin él, con los mismos píxeles.
  logo <- vapply(Filter(function(x) identical(x$tipo, "png"), ix$recursos), `[[`, "", "archivo")
  expect_identical(.tablero_html_bytes(file.path(fx$carpeta, logo)), .th_png())
  expect_identical(jsonlite::base64_dec(sub('^"data:image/png;base64,(.*)"$', "\\1", r$contenido[[1]])), .th_png())
})

# --- Sabotajes sobre un HTML ya armado ----------------------------------------------------------

test_that("un byte cambiado en una cifra: E_TABLERO_PAQUETE_LISTA con el archivo del bloque", {
  fx <- .th_base()
  html <- .th_sabotear(fx, function(txt) .th_cambiar_bloque(txt, "datos/p1/todos.json", function(x) {
    m <- regexpr('"(n|valor|casos)":-?[0-9]', x, perl = TRUE)
    stopifnot(m > 0L)
    viejo <- regmatches(x, m)
    ultimo <- substr(viejo, nchar(viejo), nchar(viejo))
    regmatches(x, m) <- paste0(substr(viejo, 1L, nchar(viejo) - 1L), if (ultimo == "1") "2" else "1")
    x
  }))
  e <- .th_verificar(fx, html)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, "datos/p1/todos.json")
  expect_identical(e$details$formato, "html")
})

test_that("un correo y un DNI en el título del bloque tablero.json: E_TABLERO_PAQUETE_PII", {
  fx <- .th_base()
  html <- .th_sabotear(fx, function(txt) .th_cambiar_bloque(txt, "tablero.json", .th_json(function(x) {
    x$identidad$titulo <- "Escribe a analista@estudio.pe o al 41234567"
    x
  })))
  e <- .th_verificar(fx, html)
  expect_identical(e$code, "E_TABLERO_PAQUETE_PII")
  expect_identical(e$details$archivo, "tablero.json")
  expect_identical(e$details$formato, "html")
  expect_setequal(vapply(e$details$hallazgos, `[[`, "", "tipo"), c("correo", "dni_pe"))
})

test_that("la nota del expositor dentro del bloque tablero.json: E_TABLERO_PAQUETE_LISTA con clave nota", {
  # La escena solo viaja en la entrega de su recorrido.
  fx <- .th_recorrido()
  html <- .th_sabotear(fx, function(txt) .th_cambiar_bloque(txt, "tablero.json", .th_json(function(x) {
    x$recorridos[[1]]$pasos[[1]]$nota <- "Interno"
    x
  })))
  e <- .th_verificar(fx, html)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$clave, "nota")
  expect_identical(e$details$archivo, "tablero.json")
})

test_that("el nombre interno de la base en un bloque: E_TABLERO_PAQUETE_LISTA (bases por código)", {
  fx <- .th_base()
  base <- estudio_active_base(fx$sid)
  expect_true(is.character(base) && nzchar(base))
  html <- .th_sabotear(fx, function(txt) .th_cambiar_bloque(txt, "tablero.json", .th_json(function(x) {
    x$paginas[[1]]$base_datos <- base
    x
  })))
  e <- .th_verificar(fx, html)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$clave, "base_datos")
  expect_identical(e$details$archivo, "tablero.json")
})

test_that("un bloque de más o uno de menos: E_TABLERO_PAQUETE_LISTA", {
  fx <- .th_base()
  de_mas <- .th_sabotear(fx, function(txt) {
    d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
    .th_reemplazar(txt, d$bloque[[1]], paste0(d$bloque[[1]],
      '    <script type="application/json" data-ruta="datos/p1/base.json">{"pagina":"p1"}\n</script>\n'))
  })
  e <- .th_verificar(fx, de_mas)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  # La lista cerrada nombra el primero de los dos archivos que no declara el índice: el .json o su copia .js.
  expect_match(e$details$archivo, "^datos/p1/base\\.js(on)?$")

  quitado <- grep("^datos/p1/M5_district=", .tablero_html_capturas(.th_texto(fx$html), .TABLERO_HTML_RE_DATO)$ruta,
                  value = TRUE)[[1]]
  de_menos <- .th_sabotear(fx, function(txt) {
    d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
    .th_reemplazar(txt, d$bloque[[which(d$ruta == quitado)]], "")
  })
  e <- .th_verificar(fx, de_menos)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, quitado)
})

test_that("un byte cambiado en el data URI de un logo: E_TABLERO_PAQUETE_LISTA", {
  fx <- .th_base()
  ruta <- .tablero_html_capturas(.th_texto(fx$html), .TABLERO_HTML_RE_RECURSO)$ruta[[1]]
  html <- .th_sabotear(fx, function(txt) .th_cambiar_bloque(txt, ruta, function(x) {
    i <- 40L
    ch <- substr(x, i, i)
    paste0(substr(x, 1L, i - 1L), if (ch == "A") "B" else "A", substr(x, i + 1L, nchar(x)))
  }, re = .TABLERO_HTML_RE_RECURSO, atributo = "data-recurso"))
  e <- .th_verificar(fx, html)
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, ruta)
})

test_that("marcado ajeno o texto fuera de los bloques: E_TABLERO_PAQUETE_LISTA en el esqueleto del HTML", {
  fx <- .th_base()
  sabotajes <- list(
    script = function(txt) .th_reemplazar(txt, "  </head>", '    <script src="https://ejemplo.org/x.js"></script>\n  </head>'),
    img = function(txt) .th_reemplazar(txt, '<div id="visor"></div>', '<div id="visor"></div><img src="logo.png">'),
    texto = function(txt) .th_reemplazar(txt, "  <body>\n", "  <body>\n    Resultados del estudio\n"),
    # Un bloque fuera de su lugar, en la cabecera.
    lugar = function(txt) {
      d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
      .th_reemplazar(.th_reemplazar(txt, d$bloque[[2]], ""), "  </head>", paste0(d$bloque[[2]], "  </head>"))
    })
  for (k in names(sabotajes)) {
    e <- .th_verificar(fx, .th_sabotear(fx, sabotajes[[k]]))
    expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA", info = k)
    expect_identical(e$details$archivo, "tablero.html", info = k)
    expect_identical(e$details$parte, "esqueleto", info = k)
  }
})

# --- Textos del analista -----------------------------------------------------------------------

test_that("un título que cierra el bloque: el HTML se arma, ningún bloque trae </script ni <!-- y la ida y vuelta es idéntica", {
  fx <- .th_especial()
  txt <- .th_texto(fx$html)
  d <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_DATO)
  expect_false(any(grepl("<", d$contenido, fixed = TRUE)))
  expect_false(grepl("<!--", txt, fixed = TRUE))
  # Cada </script> del archivo cierra uno de sus bloques o el visor: nada más se ejecuta.
  r <- .tablero_html_capturas(txt, .TABLERO_HTML_RE_RECURSO)
  expect_identical(.tablero_html_contar(txt, "</script>"), length(d$ruta) + length(r$ruta) + 1L)
  expect_false(grepl("<script>window.__x", txt, fixed = TRUE))
  expect_null(.th_verificar(fx, fx$html))
  destino <- .th_desarmar(fx)
  .th_identicas(destino, fx$carpeta)
  expect_identical(.tablero_paquete_leer(file.path(destino, "tablero.json"))$identidad$titulo, .TH_CORTA)
})

test_that("la secuencia \\u003c escrita por el analista vuelve tal cual en la ida y vuelta", {
  fx <- .th_especial()
  enCarpeta <- rawToChar(.tablero_html_bytes(file.path(fx$carpeta, "tablero.json")))
  expect_true(grepl("\\\\u003c", enCarpeta, fixed = TRUE))
  destino <- .th_desarmar(fx)
  .th_identicas(destino, fx$carpeta)
  expect_identical(.tablero_paquete_leer(file.path(destino, "tablero.json"))$identidad$subtitulo, .TH_LITERAL)
})

# --- De punta a punta ---------------------------------------------------------------------------

test_that("de punta a punta: el HTML no trae la nota, la excluida, el nombre interno de las bases, el sid ni la carpeta de la sesión (acrconta_mazo)", {
  nota <- "Nota interna para el expositor"
  excluida <- NULL
  fx <- .th_fixture("bases", "acrconta_mazo", function(sid) {
    sv <- .tablero_fuente(sid, "docentes")$survey
    excluida <<- setdiff(as.character(sv$name[sv$type %in% c("integer", "decimal")]), c("p15_1", "p13_1"))[1]
    list(identidad = list(titulo = "Públicos"),
         bases = list(predeterminada = "estudiantes"),
         excluidas = stats::setNames(list(list(excluida)), "docentes"),
         cortes = list(variables = list("p5"), origen = list(p5 = "estudiantes")),
         paginas = list(
           list(id = "p1", bloques = list(.th_bloque("b_est", 0L, list(medida = "frecuencia", variables = list("p13_1"))))),
           list(id = "p_doc", base_datos = "docentes",
                bloques = list(.th_bloque("b_doc", 0L, list(medida = "frecuencia", variables = list("p15_1")))))),
         recorridos = list(list(id = "r1", nombre = "Gerencia", pasos = list(.th_escena("b_est", nota = nota)))))
  }, recorrido = "r1")   # la escena con la nota viaja en la entrega de su recorrido
  skip_if(is.null(excluida) || is.na(excluida), "acrconta_mazo sin una pregunta numérica para excluir")
  guardado <- .tablero_leer(session_get(fx$sid))
  expect_identical(guardado$recorridos[[1]]$pasos[[1]]$nota, nota)
  expect_true(length(unlist(guardado$excluidas)) > 0L)
  txt <- .th_texto(fx$html)
  # El recorrido viaja (su nombre está), su nota no.
  expect_true(grepl('"Gerencia"', txt, fixed = TRUE))
  expect_false(grepl(nota, txt, fixed = TRUE))
  expect_false(grepl(sprintf('"%s"', excluida), txt, fixed = TRUE))
  expect_false(grepl('"excluidas"', txt, fixed = TRUE))
  for (b in c("docentes", "estudiantes", "egresados", "administrativos")) {
    expect_false(grepl(sprintf('"%s"', b), txt, fixed = TRUE), info = b)
  }
  s <- session_get(fx$sid)
  expect_false(grepl(fx$sid, txt, fixed = TRUE))
  expect_false(grepl(s$dir, txt, fixed = TRUE))
  expect_false(grepl(dirname(fx$carpeta), txt, fixed = TRUE))
  expect_false(grepl(tempdir(), txt, fixed = TRUE))
  expect_null(.th_verificar(fx, fx$html))
})

# --- Visor ---------------------------------------------------------------------------------------

test_that("sin visor instalado: E_TABLERO_HTML_SIN_VISOR y no queda archivo", {
  fx <- .th_base()
  html <- tempfile(fileext = ".html")
  e <- .th_error(.tablero_html_unico_escribir(fx$carpeta, html, NULL))
  expect_identical(e$code, "E_TABLERO_HTML_SIN_VISOR")
  expect_identical(as.integer(e$status), 409L)
  expect_false(file.exists(html))
})

test_that("un visor que no se puede incrustar: E_TABLERO_HTML_VISOR y no queda archivo", {
  fx <- .th_base()
  casos <- list(
    cierre = .th_visor_escribir(js = "var x = '</script>';"),
    url_absoluta = .th_visor_escribir(css = ".x{background:url(https://ejemplo.org/f.png)}"),
    etiqueta = .th_visor_escribir(etiquetas = '    <script defer src="./visor.js"></script>'),
    archivo_sin_cita = .th_visor_escribir(css = ".visor{color:#222}"))
  for (k in names(casos)) {
    html <- tempfile(fileext = ".html")
    e <- .th_error(.tablero_html_unico_escribir(fx$carpeta, html, casos[[k]]))
    expect_identical(e$code, "E_TABLERO_HTML_VISOR", info = k)
    expect_identical(as.integer(e$status), 409L, info = k)
    expect_identical(e$details$motivo, k, info = k)
    expect_false(file.exists(html), info = k)
  }
})

# --- Limpieza en el job ----------------------------------------------------------------------------

.th_correr_job <- function(sid, formato = "html", env = parent.frame()) {
  s <- session_get(sid)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  result_path <- file.path(withr::local_tempdir(.local_envir = env), "job__tablero.html")
  state_path <- job_save_rds(sid, "tablero_paquete_estado", s)
  withr::defer(job_unlink_inputs(state_path), envir = env)
  datos <- tablero_paquete_job_runner(sid, state_path, carpeta, result_path, NULL, formato = formato)
  list(datos = datos, carpeta = carpeta, result_path = result_path)
}

test_that("limpieza: un fallo del HTML en el job no deja ni el HTML ni la carpeta; sin visor, tampoco", {
  fx <- .th_base()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  local_mocked_bindings(.tablero_html_unico_verificar = function(html_path, carpeta) {
    expect_true(file.exists(html_path))
    expect_true(dir.exists(carpeta))
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA", "sabotaje", archivo = "tablero.json", clave = NA_character_)
  })
  out <- .th_correr_job(fx$sid)
  expect_false(out$datos$ok)
  expect_identical(out$datos$error$code, "E_TABLERO_PAQUETE_LISTA")
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))

  local_mocked_bindings(.tablero_paquete_visor_origen = function() NULL)
  out <- .th_correr_job(fx$sid)
  expect_identical(out$datos$error$code, "E_TABLERO_HTML_SIN_VISOR")
  expect_false(dir.exists(out$carpeta))
  expect_false(file.exists(out$result_path))
})

# --- Estimación --------------------------------------------------------------------------------------

test_that("la estimación separa visor, cifras, imágenes y mapas, y su nivel cambia con el umbral", {
  visor <- .th_visor()
  tam <- file.size(file.path(visor$dir, visor$archivos))
  citado <- visor$archivos == "recursos-visor/letra.png"
  r <- .tablero_html_unico_estimar(visor, resultados = 10, escenas = 2, documento_bytes = 1000, archivos_indice = 20,
                                   imagenes_bytes = c(3000, 600), mapas_bytes = 102400)
  expect_identical(r$partes$visor, round(sum(tam[!citado]) + tam[citado] * 4 / 3))
  expect_identical(r$partes$cifras, round(10 * 1536 + 2 * 2560 + 1000 + 20 * 250))
  expect_identical(r$partes$imagenes, round(3600 * 4 / 3))
  expect_identical(r$partes$mapas, 102400)
  expect_identical(r$peso_estimado_bytes, sum(unlist(r$partes)))
  expect_identical(r$imagenes, 2L)
  expect_true(r$disponible)
  expect_identical(r$umbral_aviso_bytes, 10485760L)
  expect_identical(r$nivel, "normal")
  expect_null(r$umbral_alto_bytes)
  local_mocked_bindings(TABLERO_HTML_UMBRAL_AVISO_BYTES = 100000L)
  expect_identical(.tablero_html_unico_estimar(visor, 10, 2, 1000, 20, c(3000, 600), 102400)$nivel, "aviso")
  expect_identical(.tablero_html_unico_estimar(visor, 10, 2, 1000, 20, c(3000, 600), 0)$nivel, "normal")
  expect_false(.tablero_html_unico_estimar(NULL, 10, 2, 1000, 20, numeric(0), 0)$disponible)
})

test_that("resumen: el campo html estima dentro de 30 % del peso real, y es null cuando el HTML no se podría armar (acnur_acg)", {
  fx <- .th_base()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  r <- .tablero_publicar_resumen(fx$sid)
  h <- r$html
  expect_identical(names(h), c("disponible", "peso_estimado_bytes", "partes", "imagenes", "umbral_aviso_bytes", "nivel",
                               "imagenes_sin_archivo"))
  expect_identical(names(h$partes), c("visor", "cifras", "imagenes", "mapas"))
  expect_identical(h$imagenes, 1L)
  expect_identical(h$imagenes_sin_archivo, 0L)
  real <- fx$info$peso_bytes
  desvio <- (h$peso_estimado_bytes - real) / real
  message(sprintf("[html-unico] estimado %d, real %d, desvío %+.1f %%; cifras %d frente a %d",
                  as.integer(h$peso_estimado_bytes), as.integer(real), 100 * desvio,
                  as.integer(h$partes$cifras), as.integer(fx$info$partes$cifras)))
  expect_lte(abs(desvio), 0.30)
  # La estimación avisa antes y no después: nunca por debajo del real (con 1.5 kB fijos por
  # resultado quedaba 26.7 % por debajo en este tablero).
  expect_gte(h$peso_estimado_bytes, real)
  # Por la ruta, con el serializador del tablero.
  cuerpo <- jsonlite::fromJSON(.tablero_cuerpo_json(c(list(ok = TRUE), r)), simplifyVector = FALSE)
  expect_identical(cuerpo$html$nivel, "normal")
  expect_identical(cuerpo$html$umbral_aviso_bytes, 10485760L)

  local_mocked_bindings(TABLERO_PAQUETE_MAX_ESTADOS = 2L)
  sobre <- .tablero_publicar_resumen(fx$sid)
  expect_true(sobre$pasa_tope)
  expect_true("html" %in% names(sobre))
  expect_null(sobre$html)
  vacia <- session_create()
  withr::defer(session_delete(vacia))
  sin <- .tablero_publicar_resumen(vacia)
  expect_true("html" %in% names(sin))
  expect_null(sin$html)
})

# --- Índice del HTML publicado -------------------------------------------------------------------------

test_that("el índice se lee del bloque indice.json del HTML; un archivo que no está o sin índice da NULL", {
  fx <- .th_base()
  expect_identical(.tablero_html_unico_indice(fx$html), .tablero_paquete_leer(file.path(fx$carpeta, "indice.json")))
  expect_null(.tablero_html_unico_indice(tempfile(fileext = ".html")))
  roto <- tempfile(fileext = ".html")
  writeLines("<html></html>", roto)
  expect_null(.tablero_html_unico_indice(roto))
})

# --- Copias .js de las imágenes (dashboard_tablero_paquete_recursos_js.R; defecto D2) ------------------

test_that("cada imagen del zip lleva su copia .js con el data URI; el HTML no la trae y la ida y vuelta la regenera (acnur_acg)", {
  fx <- .th_base()
  ix <- .tablero_paquete_leer(file.path(fx$carpeta, "indice.json"))
  img <- vapply(Filter(function(x) identical(x$tipo, "png"), ix$recursos), `[[`, "", "archivo")
  expect_length(img, 1L)
  js <- paste0(img, ".js")
  expect_true(file.exists(file.path(fx$carpeta, js)))
  reg <- Filter(function(a) identical(a$ruta, js), ix$archivos)
  expect_length(reg, 1L)
  expect_identical(reg[[1]]$clase, "js")
  txt <- .th_texto(file.path(fx$carpeta, js))
  m <- regmatches(txt, regexec('^window\\.__TABLERO_RECURSOS=window\\.__TABLERO_RECURSOS\\|\\|\\{\\};window\\.__TABLERO_RECURSOS\\["([^"]+)"\\]="data:image/png;base64,([A-Za-z0-9+/=]+)";\n$', txt))[[1]]
  expect_length(m, 3L)
  expect_identical(m[[2]], img)
  expect_identical(jsonlite::base64_dec(m[[3]]), .tablero_html_bytes(file.path(fx$carpeta, img)))
  # El mismo data URI que el bloque data-recurso del HTML; la copia no viaja como bloque.
  r <- .tablero_html_capturas(.th_texto(fx$html), .TABLERO_HTML_RE_RECURSO)
  expect_identical(r$contenido[[1]], paste0('"data:image/png;base64,', m[[3]], '"'))
  d <- .tablero_html_capturas(.th_texto(fx$html), .TABLERO_HTML_RE_DATO)
  expect_false(any(grepl("\\.js$", c(d$ruta, r$ruta))))
  expect_true(file.exists(file.path(.th_desarmar(fx), js)))
})

test_that("una copia .js de imagen cambiada o sin su imagen: E_TABLERO_PAQUETE_LISTA (acnur_acg)", {
  fx <- .th_base()
  copia <- file.path(withr::local_tempdir(), "paquete")
  dir.create(copia)
  file.copy(list.files(fx$carpeta, full.names = TRUE, all.files = TRUE, no.. = TRUE), copia, recursive = TRUE)
  ix <- .tablero_paquete_leer(file.path(copia, "indice.json"))
  img <- vapply(Filter(function(x) identical(x$tipo, "png"), ix$recursos), `[[`, "", "archivo")[[1]]
  js <- file.path(copia, paste0(img, ".js"))
  original <- .tablero_html_bytes(js)
  writeBin(sub("base64,", "base64,AAAA", rawToChar(original), fixed = TRUE) |> charToRaw(), js)
  e <- .th_error(.tablero_paquete_verificar_lista(copia))
  expect_identical(e$code, "E_TABLERO_PAQUETE_LISTA")
  expect_identical(e$details$archivo, paste0(img, ".js"))
  writeBin(original, js)
  expect_true(.tablero_paquete_verificar_lista(copia))
  # Una copia de imagen que no tiene imagen al lado.
  extra <- sub("\\.png$", "x.png.js", img)
  writeBin(original, file.path(copia, extra))
  expect_identical(.th_error(.tablero_paquete_verificar_lista(copia))$code, "E_TABLERO_PAQUETE_LISTA")
})

test_that("indice.json viaja en el HTML con los casos de cada estado (acnur_acg)", {
  fx <- .th_base()
  ix <- .tablero_html_unico_indice(fx$html)
  expect_length(ix$resumen$casos_por_estado, ix$resumen$estados)
  expect_identical(ix$resumen$casos_por_estado[[1]]$estado, "todos.json")
  expect_identical(ix$resumen$casos_por_estado[[1]]$casos, ix$resumen$casos)
})

# --- Estimación con mapas (dashboard_tablero_html_unico_mapas.R; defecto R19) ---------------------------

.TH_AMBITOS <- list(list(codigo = "ate", ubigeo = "150103"), list(codigo = "chorrillos", ubigeo = "150108"),
                    list(codigo = "olivos", ubigeo = "150117"), list(codigo = "sjl", ubigeo = "150132"),
                    list(codigo = "sjm", ubigeo = "150133"), list(codigo = "smp", ubigeo = "150135"))

.th_mapas <- function() .th_fixture("mapas", "acnur_acg", function(sid) {
  mapa <- function(id, tipo, var, fila, codigo = NULL) {
    b <- list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L),
              consulta = list(medida = "frecuencia", variables = list(var)))
    if (!is.null(codigo)) b$aspecto <- list(codigo = codigo)
    b
  }
  list(cortes = list(variables = list("E2_sex", "M3_edu"), cruzar_dos = TRUE),
       territorio = list(variable = "M5_district", nivel = "distrito", ambitos = .TH_AMBITOS),
       paginas = list(list(id = "p1", nombre = "Mapas", bloques = list(
         mapa("cob", "mapa_cobertura", "M5_district", 0L),
         mapa("trust", "mapa_resultado", "A7_trust", 4L, "1"),
         mapa("info", "mapa_resultado", "D1_information", 8L, "1"),
         mapa("lista", "areas", "A7_trust", 12L, "1"),
         list(id = "edu", tipo = "barras", posicion = list(col = 0L, fila = 16L, ancho = 6L, alto = 2L),
              consulta = list(medida = "frecuencia", variables = list("M5_district")))))))
})

test_that("con mapas, la estimación de cifras queda entre el peso real y 30 % por encima (acnur_acg)", {
  fx <- .th_mapas()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  h <- .tablero_publicar_resumen(fx$sid)$html
  real <- fx$info$partes$cifras
  est <- h$partes$cifras
  message(sprintf("[html-unico mapas] cifras estimadas %d, reales %d (%+.1f %%); total estimado %d, real %d",
                  as.integer(est), as.integer(real), 100 * (est - real) / real,
                  as.integer(h$peso_estimado_bytes), as.integer(fx$info$peso_bytes)))
  expect_gte(est, real)
  expect_lte(est, 1.3 * real)
  # Los resultados de mapa son la mayor parte de las cifras de este tablero.
  ix <- .tablero_paquete_leer(file.path(fx$carpeta, "indice.json"))
  datos <- Filter(function(a) identical(a$clase, "datos"), ix$archivos)
  expect_gt(length(datos), 5L)
})

# --- Estimación con baterías, cruces y "Comparar por" (dashboard_tablero_html_unico_resultados.R) ----------

.th_baterias <- function() .th_fixture("baterias", "acnur_acg", function(sid) {
  bloque <- function(id, tipo, consulta, fila) {
    list(id = id, tipo = tipo, posicion = list(col = 0L, fila = fila, ancho = 12L, alto = 4L), consulta = consulta)
  }
  likert <- list("A1_leg", "A2_leg_inv", "A3_int", "A4_eco", "A5_soc", "A6_sec_inv", "A7_trust")
  list(cortes = list(variables = list("E2_sex", "M3_edu", "M5_district"), cruzar_dos = FALSE),
       paginas = list(
         list(id = "p1", nombre = "Escalas", bloques = list(
           bloque("esc", "escala", list(medida = "frecuencia", variables = likert), 0L),
           bloque("calor", "mapa_calor", list(medida = "cruce", variables = likert, cruce = "M5_district"), 4L),
           bloque("cru", "cruce", list(medida = "cruce", variables = list("M4_employment"), cruce = "M3_edu"), 8L))),
         list(id = "p2", nombre = "Barras", bloques = list(
           bloque("sexo", "barras", list(medida = "frecuencia", variables = list("E7_foreigners")), 0L),
           bloque("info", "multiple", list(medida = "multiple", variables = list("D1_information")), 4L)))))
})

test_that("con baterías, cruces y comparar por página, la estimación de cifras queda entre el real y 30 % por encima (acnur_acg)", {
  fx <- .th_baterias()
  local_mocked_bindings(.tablero_paquete_visor_origen = function() .th_visor())
  h <- .tablero_publicar_resumen(fx$sid)$html
  real <- fx$info$partes$cifras
  est <- h$partes$cifras
  message(sprintf("[html-unico baterías] cifras estimadas %d, reales %d (%+.1f %%); total estimado %d, real %d",
                  as.integer(est), as.integer(real), 100 * (est - real) / real,
                  as.integer(h$peso_estimado_bytes), as.integer(fx$info$peso_bytes)))
  expect_gte(est, real)
  expect_lte(est, 1.3 * real)
  expect_gte(h$peso_estimado_bytes, fx$info$peso_bytes)
  # El paquete trae archivos de "Comparar por" de página: la estimación los cuenta.
  ix <- .tablero_paquete_leer(file.path(fx$carpeta, "indice.json"))
  expect_true(any(vapply(ix$archivos, function(a) identical(a$clase, "comparar"), logical(1))))
})

test_that("un resultado pesa por sus preguntas, opciones y grupos; sin consulta, 1.5 kB", {
  inst <- list(survey = data.frame(type = c("select_one l5", "select_one l5", "select_one l3", "integer"),
                                   name = c("a", "b", "g", "edad"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("l5", 5), rep("l3", 3)), name = c(1:5, 1:3), stringsAsFactors = FALSE))
  b <- function(consulta) list(id = "x", tipo = "barras", consulta = consulta)
  por_p <- TABLERO_HTML_BYTES_POR_PREGUNTA_RESULTADO; por_c <- TABLERO_HTML_BYTES_POR_CELDA_RESULTADO
  expect_identical(.tablero_html_bytes_resultado(b(list(medida = "frecuencia", variables = list("a"))), inst), por_p + 5 * por_c)
  expect_identical(.tablero_html_bytes_resultado(b(list(medida = "frecuencia", variables = list("a", "b"))), inst), 3 * por_p + 10 * por_c)
  expect_identical(.tablero_html_bytes_resultado(b(list(medida = "cruce", variables = list("a"), cruce = "g")), inst), por_p + 15 * por_c)
  expect_identical(.tablero_html_bytes_resultado(b(list(medida = "promedio", variables = list("a"))), inst), por_p + por_c)
  # Sin opciones en el instrumento, el tope de 12.
  expect_identical(.tablero_html_bytes_resultado(b(list(medida = "tramos", variables = list("edad"))), inst),
                   por_p + TABLERO_HTML_OPCIONES_SIN_INSTRUMENTO * por_c)
  expect_identical(.tablero_html_bytes_resultado(list(id = "f", tipo = "ficha_tecnica", consulta = NULL), inst),
                   TABLERO_HTML_BYTES_POR_RESULTADO)
})
