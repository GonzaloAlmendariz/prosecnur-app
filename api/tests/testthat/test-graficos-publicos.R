# Gráficos por público y por opción (graficos_nuevos_plan.R): cifras, plan guardado, paneles, Word y premisas de Sí o No.
source("setup-load-all.R")

.pub_leer <- function() {
  d <- .pub_datos(); i <- .pub_insts()
  lapply(names(d), function(b) {
    x <- .gn_leer(d[[b]], list(var = "medios", instrumento = i[[b]]))
    list(clave = b, nombre = b, mat = x$mat, valido = x$valido, peso = rep(1, nrow(d[[b]])), niveles = x$niveles)
  })
}

test_that("el porcentaje de cada opción es el de la tabla de frecuencias, con los casos de su público", {
  V <- .gn_porcentajes(.pub_leer(), c("correo", "web", "redes")); d <- .pub_datos(); i <- .pub_insts()
  for (b in names(d)) {
    t <- freq_table_spss(d[[b]], "medios", survey = i[[b]]$survey, orders_list = i[[b]]$orders_list)
    esperado <- t$n[match(c("Correo", "Página web", "Redes sociales"), t$Opciones)] / nrow(d[[b]])
    expect_equal(unname(V[, b]), esperado)
  }
  expect_equal(unname(V["correo", ]), c(0.6, 0.75))   # 120 de 200 y 60 de 80
})

test_that("un grupo cuenta una vez a quien marcó dos de sus opciones", {
  p <- .gn_agrupar(.pub_leer(), .gn_grupos(.pub_grupos())); d <- .pub_datos()$Estudiantes
  suma <- mean(d$medios.web) + mean(d$medios.redes); al_menos <- mean(d$medios.web == 1 | d$medios.redes == 1)
  expect_lt(al_menos, suma)
  expect_equal(unname(.gn_porcentajes(p, "grupo_1")[1, 1]), al_menos)
})

test_that("una opción en dos grupos se avisa y cuenta solo en el primero", {
  g <- .pub_grupos(); g[[2]]$codigos <- c("correo", "web")
  expect_message(r <- .gn_grupos(g), "ya está en otro grupo")
  expect_identical(r[[2]]$codigos, "correo")
})

test_that("los ocho gráficos salen del plan guardado, en PowerPoint y sin quedar en blanco", {
  ocho <- .pub_ocho()
  plan <- Map(function(g, a) {
    el <- .rebuild_graf(jsonlite::fromJSON(jsonlite::toJSON(list(graficador = g, args = a), auto_unbox = TRUE), simplifyVector = FALSE))
    expect_null(el[[".en_blanco"]], info = g)
    p_slide_1_grafico(el, titulo = g)
  }, names(ocho), ocho)
  s <- .pub_ppt(unname(plan)); cifras <- tapply(s$text, s$slide_id, function(x) sum(grepl("[0-9]+.?%|^[+-][0-9]+$", x)))
  expect_length(cifras, 8L)
  expect_true(all(cifras >= 3L), info = paste(cifras, collapse = " "))
})

test_that("las preguntas de frecuencia cuentan como usadas en el informe", {
  expect_setequal(.graficos_collect_refs_from_args(list(var = "E$medios", frecuencias = list("E$frec_correo"))), c("E$medios", "E$frec_correo"))
})

test_that("a todo el ancho empiezan en los inicios de todas las láminas: el corto si los rótulos lo permiten, si no el común", {
  x <- function(filas, w) {
    n <- length(filas); e <- list(tipo = "gn_barras", filas = data.frame(rotulo = filas, n = NA_real_, seccion = 1L, separada = FALSE), secciones = NULL,
      paneles = data.frame(rotulo = "A", n = NA_real_, color = "#0A1F5C"), tramos = list(matrix(0.5, n, 1)), colores = list(matrix("#0A1F5C", n, 1)), cifra = "dentro")
    .gn_barras_geo(e, w, 4)$x0
  }
  ancho <- .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der"); m <- .std_geom("margen_izq")
  expect_equal(m + x(c("Sí", "No"), ancho), .lam_inicio_corto())
  expect_equal(m + x(c("Correo institucional", "Página web de la institución y sus facultades"), ancho), .lam_inicio_x())
  largo <- strrep("Reuniones informativas con las autoridades ", 3)
  expect_true(any(abs(m + x(c(largo, "No"), ancho) - .lam_inicio_pasos()) < 1e-6))
  expect_lt(x(c("Sí", "No"), 5), 2)   # en media lámina la columna es una fracción de su ancho
})

test_that("dentro de una lámina con otros gráficos se dibujan todos", {
  E <- "Estudiantes$"
  s <- .pub_ppt(list(p_slide_2_graficos(p_opciones_tipo(paste0(E, "medios"), .pub_grupos()), p_barras_categoricas(paste0(E, "sede")), titulo = "Dos")))
  expect_true(all(c("Mediosdigitales", "60%", "Norte", "Sur") %in% s$text))
})

test_that("las preguntas de Sí o No se reúnen con la respuesta Sí", {
  s <- .pub_ppt(list(p_slide_1_grafico(p_sintesis_premisas(paste0("Estudiantes$", c("beca", "trabaja")), corte = "1", corte_etiqueta = "Sí"), titulo = "Situación")))
  expect_true(all(c("25%", "50%") %in% s$text))
  expect_false(any(grepl("Sin datos", s$text)))
  expect_false(.panorama_es_si_no(.pub_inst(), "frec_correo", "1"))   # tres respuestas: no es de Sí o No
})

test_that("en el Word sale cada uno con su dibujo propio", {
  out <- tempfile(fileext = ".docx"); ocho <- .pub_ocho()
  plan <- unname(Map(function(g, a) p_slide_1_grafico(.rebuild_graf(list(graficador = g, args = a)), titulo = g), names(ocho), ocho))
  avisos <- capture.output(suppressWarnings(reporte_word_plan(data = .pub_datos(), instrumento = .pub_insts(), plan = plan, path_docx = out)), type = "message")
  expect_false(any(grepl("falló", avisos)), info = paste(avisos, collapse = "\n"))
  f <- utils::unzip(out, list = TRUE)$Name
  expect_gte(sum(grepl("^word/media/", f)), 8L)
})

test_that("lo opcional viene apagado", {
  apagado <- list(p_opciones_publico = "resaltar_mayor", p_opciones_tipo = "total_grupo", p_tipos_respuesta = "combinaciones",
                  p_opciones_juntas = "ocultar_pocos", p_diferencias_total = "ocultar_pocos")
  for (g in names(apagado)) expect_false(formals(get(g))[[apagado[[g]]]], info = g)
  expect_identical(formals(p_opciones_juntas)$color, "porcentaje")   # las diferencias de 10 puntos no se marcan solas
})

test_that("cada gráfico nuevo y su lámina dicen qué responden, qué comparan, con qué medida y cuándo no convienen", {
  r <- .graficos_registry_payload(); con <- c(r$graficadores, r$slides)
  g <- stats::setNames(lapply(con, `[[`, "guia"), vapply(con, `[[`, "", "name"))
  for (n in c(names(.pub_ocho()), "p_slide_resumen_publico")) {
    expect_named(g[[n]], c("responde", "compara", "medida", "no_conviene"), info = n)
    expect_true(all(nzchar(unlist(g[[n]]))), info = n)
  }
  textos <- tolower(unlist(.GRAFICOS_GUIA_USO))   # valen para cualquier estudio: sin temas ni públicos de uno
  expect_false(any(grepl("\\bmedios?\\b|canal|estudiant|docent|egresad|facultad|universi", textos)))
})

test_that("los textos de la tabla se cambian y la leyenda y la nota se quitan", {
  E <- "Estudiantes$medios"
  j <- function(...) .pub_ppt(list(p_slide_1_grafico(p_opciones_juntas(E, maximo = 2, ...), titulo = "Juntas")))$text
  a <- j(); b <- j(rotulo_total = "Todos", encabezado_casos = "Personas", leyenda = FALSE, nota_opciones = FALSE)
  expect_true(all(c("Total", "N", "Porcentaje") %in% a)); expect_true(any(grepl("Se muestran", a)))
  expect_true(all(c("Todos", "Personas") %in% b)); expect_false("Porcentaje" %in% b); expect_false(any(grepl("Se muestran", b)))
})

.pub_fabrica <- function(datos = .pub_datos(), insts = .pub_insts()) list(
  resolver = function(ref, source = NULL, arg_name = NULL) {
    pt <- .graficos_ref_parts(ref); b <- if (nzchar(pt$source)) pt$source else source
    list(var = pt$name, var_requested = pt$name, data = datos[[b]], instrumento = insts[[b]], survey = insts[[b]]$survey,
         orders_list = insts[[b]]$orders_list, source = b)
  },
  filtrar = function(filtros, source = NULL) datos[[source]])

test_that("los puntos y los casos mínimos salen de la regla de diferencias del estudio, y el analista puede escribir otros", {
  regla <- .sig_regla_fabrica(); regla$umbral_puntos <- 15; regla$base_minima <- 20
  previa <- options(prosecnur.sig_informe = list(regla = regla)); on.exit(options(previa))
  f <- .pub_fabrica()
  e <- .gn_con_regla(p_diferencias_total("Estudiantes$medios", "Estudiantes$sede"), f, "Estudiantes")
  expect_identical(c(e$umbral, e$minimo_casos), c(15L, 20L))
  e <- .gn_con_regla(p_diferencias_total("Estudiantes$medios", "Estudiantes$sede", umbral = 5, minimo_casos = 80), f, "Estudiantes")
  expect_identical(c(e$umbral, e$minimo_casos), c(5L, 80L))
  t <- .gn_espec_diferencias_total(p_diferencias_total("Estudiantes$medios", "Estudiantes$sede"), f)
  expect_identical(t$leyenda$cortes, c("", "-30", "-15", "0", "+15", "+30", ""))
  # Sin mínimo de puntos en la regla, el color conserva el paso de fábrica.
  regla$umbral_puntos <- 0; options(prosecnur.sig_informe = list(regla = regla))
  expect_identical(.gn_con_regla(p_opciones_juntas("Estudiantes$medios"), f, "Estudiantes")$umbral, 10L)
})

test_that("el color de una diferencia cambia en los puntos de la regla y en su doble", {
  x <- .gn_color_diferencia(c(-20, -19, -10, -9, 0, 9, 10, 19, 20, NA), 10L)
  expect_identical(x, c(.GN_DIVERGENTE[c(1, 2, 2, 3)], .gn_color_celda(), .GN_DIVERGENTE[c(4, 5, 5, 6)], NA))
  expect_identical(.gn_color_diferencia(c(5, 10), 5L), .GN_DIVERGENTE[5:6])
})

test_that("una base ponderada da el porcentaje ponderado de la tabla de frecuencias", {
  d <- .pub_datos()$Estudiantes; d$peso <- rep_len(c(0.4, 1, 2.5), nrow(d)); i <- .pub_inst(); f <- .pub_fabrica(list(Estudiantes = d), list(Estudiantes = i))
  t <- freq_table_spss(d, "medios", survey = i$survey, orders_list = i$orders_list)
  p <- .gn_leer_publicos(p_opciones_publico("Estudiantes$medios"), f)$publicos
  V <- .gn_porcentajes(p, c("correo", "web", "redes"))[, 1]
  expect_equal(unname(V), t$n[match(c("Correo", "Página web", "Redes sociales"), t$Opciones)] / sum(d$peso))
  expect_gt(max(abs(V - c(0.6, 0.3, 0.25))), 0.001)
})

test_that("la nota de base suma los grupos de una misma base", {
  f <- .pub_fabrica()
  p <- .gn_leer_publicos(p_opciones_publico(list("Estudiantes$medios", "Docentes$medios"), cruce = list("Estudiantes$sede")), f)$publicos
  expect_length(p, 3L)
  expect_identical(.gn_nota_base(p), "Base: 200 estudiantes y 80 docentes")
})

test_that("la maqueta de Láminas dibuja los ocho con las cifras de su especificación", {
  ocho <- .pub_ocho()
  for (g in names(ocho)) {
    a <- ocho[[g]]
    ctx <- list(slide = list(id = "s1", tipo = "p_slide_1_grafico", payload = list(titulo = "T", grafico = list(graficador = g, args = a))), icon_registry = NULL,
                data_sources = .pub_datos(), inst_sources = .pub_insts(), presets_json = NULL, paletas = list(), template_pptx = NULL,
                template_id = NULL, opciones_motor = list(), auto_otros_slides = FALSE, folio = 1L)
    d <- suppressMessages(.maqueta_cifras_lamina(ctx))$graficos$grafico
    expect_true(d$forma %in% c("calor", "paneles", "barras", "escala"), info = paste(g, d$forma))
    expect_gte(length(d$filas), 2L)
    # Una barra que no llega al 100 % deja a la vista lo que falta: su largo es el porcentaje de la opción.
    if (identical(d$forma, "escala")) for (x in d$filas) expect_equal(sum(unlist(x$u)), 1, tolerance = 0.011, info = g)
    if (identical(g, "p_opciones_tipo")) expect_identical(unique(vapply(d$filas, `[[`, "", "tema"))[1:2], c("Medios digitales", "Correo"))
  }
})

test_that("en una columna angosta la palabra más larga baja de letra y no se corta", {
  for (w in c(4.2, 5, 6.2)) {
    ini <- .gn_inicio(c("Inseguridad", "Falta de áreas verdes"), w, reserva = 0.62, max_x = 0.24 * w)
    expect_lte(max(.lam_ancho_tinta(unlist(strsplit(ini$txt, "\n", fixed = TRUE)), ini$pt)), ini$w + 0.02)
  }
})

test_that("en el Word cada figura lleva su pregunta de título", {
  expect_identical(.gn_pregunta_titulo(p_opciones_tipo("Estudiantes$medios")), "Estudiantes$medios")
  expect_identical(.gn_pregunta_titulo(p_puestos(list("Estudiantes$medios", "Docentes$medios"))), "Estudiantes$medios")
  expect_null(.gn_pregunta_titulo(p_casos_publico())); expect_null(.gn_pregunta_titulo(p_pie("sexo")))
})

test_that("la leyenda de opciones juntas y el pie de los tipos nombran solo lo que la lámina muestra", {
  E <- "Estudiantes$medios"
  j <- .pub_ppt(list(p_slide_1_grafico(p_opciones_juntas(E, color = "diferencia", umbral = 90), titulo = "Juntas")))$text
  expect_true("Menos de 90 puntos" %in% j); expect_false(any(grepl("90 puntos o más", j)))
  pie <- "al menos una de sus opciones"
  t <- function(x) .pub_ppt(list(p_slide_1_grafico(p_opciones_tipo(E, .pub_grupos(), total_grupo = x), titulo = "Tipos")))$text
  expect_true(any(grepl(pie, t(TRUE)))); expect_false(any(grepl(pie, t(FALSE))))
})

test_that("una escala lleva sus colores, su orden y la suma de sus cifras rotuladas", {
  sat <- c("Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho")
  col <- .gn_colores_detalle(sat)
  expect_length(unique(col), 5L); expect_false(col[2] == col[4])
  expect_null(.gn_colores_detalle(c("Diario", "Semanal", "Mensual"))); expect_null(.gn_colores_detalle(c("Nunca", "A veces", "Siempre")))
  propia <- function(l, opciones) structure(stats::setNames(c("#111111", "#222222"), opciones[1:2]), paleta_usuario = TRUE)
  expect_identical(.gn_colores_detalle(c("Diario", "Semanal"), "fre", propia), c("#111111", "#222222"))
  # 10 % y 21 % se leen como 31 % aunque la suma exacta sea 30.
  expect_identical(.gn_pct(.pct_del_corte(c(0.095, 0.205), 1, 0) / 100), "31%")
  d <- .pub_datos()$Estudiantes; i <- .pub_inst()
  d$sat <- rep(1:5, c(10, 20, 100, 60, 10)); i$survey <- rbind(i$survey, data.frame(name = "sat", type = "select_one sat", list_name = "sat", label = "Satisfacción", relevant = ""))
  i$choices <- rbind(i$choices, data.frame(list_name = "sat", name = as.character(1:5), label = sat))
  i$orders_list$sat <- list(names = as.character(1:5), labels = sat, label = "Satisfacción")
  f <- .gn_fuentes(function(ref, ...) list(var = "sat", source = "Base", instrumento = i, survey = i$survey), function(filtros, source, ...) d)
  filas <- function(orden) .gn_espec_opciones_publico(p_opciones_publico("sat", orden = orden), f)$filas$rotulo
  expect_identical(filas("automatico"), sat); expect_identical(filas("promedio")[1], sat[3])
})

test_that("con menos casos que el mínimo del estudio una diferencia no lleva color y el pie lo dice", {
  t <- function(m) .pub_ppt(list(p_slide_1_grafico(p_diferencias_total("Estudiantes$medios", "sede", minimo_casos = m), titulo = "Dif")))$text
  expect_true(any(grepl("Sin color las filas con menos de 150 casos", t(150)))); expect_false(any(grepl("Sin color", t(30))))
})

test_that("la guía de uso trae sus líneas completas y no nombra un estudio", {
  expect_true(all(names(.GRAFICOS_GUIA_USO) %in% c(names(.GRAFICADORES_META), "p_slide_resumen_publico")))
  for (g in .GRAFICOS_GUIA_USO) { expect_match(g[["responde"]], "^¿.*\\?$"); expect_true(all(grepl("[^.]\\.$", g[setdiff(names(g), "responde")]))) }
  expect_false(any(grepl("docente|estudiante|egresado|carrera|acreditaci", unlist(.GRAFICOS_GUIA_USO), ignore.case = TRUE)))
})

test_that("la cifra que no cabe en su tramo sube con una guía, dentro del ancho y sin pisar a otra", {
  trazos <- list(texto = list(), linea = 0L)
  d <- list(texto = function(s, l, t, w, h, ...) trazos$texto[[length(trazos$texto) + 1L]] <<- c(l, t, w, h), linea = function(...) trazos$linea <<- trazos$linea + 1L)
  .gn_cifras_chicas(d, stats::setNames(c(1.02, 1.05, 1.98), c("1%", "2%", "3%")), 1, 2, yb = 3, alto = 0.2)
  M <- do.call(rbind, trazos$texto)
  expect_equal(trazos$linea, 3L)
  expect_true(all(M[-1, 1] >= M[-3, 1] + M[-3, 3]))
  expect_true(all(M[, 1] + M[, 3] <= 2 + 1e-9) && all(M[, 2] + M[, 4] <= 3))
  uno <- list(tramos = list(matrix(c(0.5, 0.01), 1)))
  expect_true(.gn_hay_chicas(uno, 6, 12)); expect_false(.gn_hay_chicas(list(tramos = list(matrix(c(0.5, 0.4), 1))), 6, 12))
})

test_that("las cifras chicas suben solo si la fila tiene lugar, y las columnas de la derecha no se achican con la barra", {
  uno <- list(tramos = list(matrix(c(0.5, 0.01), 1)))
  alta <- .gn_grosor(uno, 0.6, 6); baja <- .gn_grosor(uno, 0.4, 6)
  expect_gt(alta$sube, 0); expect_gte(alta$b, 0.24)
  # Entre la cifra que sube y la fila de arriba queda aire.
  expect_gte(0.6 - alta$b - alta$sube, 0.1 - 1e-9)
  expect_identical(baja$sube, 0); expect_true(baja$omite)
  expect_identical(baja$pt_columna, 13)
})

test_that("los encabezados de una tabla con muchas columnas se leen: 10 puntos o más, o más láminas", {
  nom <- c("Correo electrónico institucional", "Página web de la institución", "Afiches y pantallas en el campus", "WhatsApp de la facultad",
           "Instagram", "Facebook", "TikTok", "Boletín semanal")
  tabla <- function(col, fil = nom) list(tipo = "gn_tabla", filas = data.frame(rotulo = c("Total", fil), n = 100, total = c(TRUE, rep(FALSE, length(fil)))),
    columnas = list(rotulo = col, n = rep(NA_real_, length(col)), color = rep(NA_character_, length(col))), con_n = TRUE,
    texto = matrix("50%", length(fil) + 1L, length(col)), fondo = matrix("#FFFFFF", length(fil) + 1L, length(col)), negrita = matrix(FALSE, length(fil) + 1L, length(col)))
  ancho <- .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")
  expect_gte(.gn_tabla_geo(tabla(nom), ancho, 5)$pt_enc, 11)
  for (p in .gn_paginas(tabla(rep(c("Comunicaciones institucionales", "Responsabilidad"), 6), nom[1:4]), ancho, 5)) expect_gte(.gn_tabla_geo(p, ancho, 5)$pt_enc, 10)
  expect_match(.gn_partir_encabezado("Comunicaciones/Institucionales", 1.2, 11), "/\n")
  expect_identical(.gn_partir_encabezado("Radio/TV", 3, 11), "Radio/TV")
  # Una palabra de más de 12 letras que no entra se divide entre sílabas; las demás quedan enteras.
  expect_identical(.gn_dividir_palabra("institucionalizados", 1, 11), "institucionali- zados")
  expect_identical(.gn_dividir_palabra("institucionalizados", 3, 11), "institucionalizados")
  expect_identical(.gn_dividir_palabra("Universidad", 0.5, 11), "Universidad")
  largos <- c("Correos institucionalizados", "Internacionalización académica", nom[3:8])
  expect_length(.gn_paginas(tabla(largos, largos), ancho, 5), 1L)
})

test_that("con rótulos cortos el gráfico toma el espacio de la izquierda y ninguno se parte para lograrlo", {
  ancho <- .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")
  corto <- .lam_inicio_corto(); normal <- .lam_inicio_x()
  inicio <- function(...) { m <- .gn_inicio(..., ancho = ancho); .std_geom("margen_izq") + m$w + 0.15 }
  expect_equal(inicio(c("Grupos de mensajería", "TikTok")), corto, tolerance = 1e-6)
  largo <- c("Estudios generales de ciencias e ingeniería", "TikTok")
  expect_equal(inicio(largo), normal, tolerance = 1e-6)
  # Si el informe elige dónde empiezan sus gráficos, vale para todos.
  op <- options(prosecnur.inicio_grafico_in = 5); on.exit(options(op))
  expect_equal(inicio(c("Agua", "Luz")), .lam_inicio_x(), tolerance = 1e-6)
  options(op)
  # Con dos columnas de rótulos, la del grupo mide lo que pide su nombre y no una parte fija del ancho.
  espec <- function(grupo, filas = c("Pregrado", "Posgrado")) list(filas = data.frame(rotulo = filas, n = NA_real_, seccion = 1L, separada = FALSE),
    secciones = data.frame(titulo = grupo, detalle = ""), tramos = list(matrix(c(0.6, 0.4), 2)), cifra = "dentro")
  expect_equal(.std_geom("margen_izq") + .gn_barras_geo(espec("Docentes"), ancho, 4)$x0, corto, tolerance = 1e-6)
  expect_equal(.std_geom("margen_izq") + .gn_barras_geo(espec("Correo electrónico", c("Instagram del campus", "TikTok")), ancho, 4)$x0, normal, tolerance = 1e-6)
})

test_that("en el Word la fila crece para que las cifras chicas entren sobre su barra", {
  B <- .gn_grosor(list(tramos = list(matrix(c(0.5, 0.01), 1))), .GN_FILA_CON_CIFRA_ENCIMA, 2)
  expect_false(B$omite); expect_gt(B$sube, 0)
})
