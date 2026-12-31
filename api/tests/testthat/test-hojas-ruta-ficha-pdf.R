# Ficha de trabajo de campo de una UMP (hojas_ruta_ficha_pdf.R): modelo, esquema
# de recorrido y texto del PDF. Sin red: marco INEI empaquetado.

hfp_muestra <- local({
  cache <- NULL
  function() {
    if (is.null(cache)) {
      cfg <- list(
        n_objetivo = 24, territorios = "070106", sampling_method = "pps", seed = 99,
        entrevistas_por_manzana = 6, replacements_per_titular = 1, route_jump_mode = "auto",
        sample_size = list(response_rate = 0.6)
      )
      sm <- hojas_ruta_sample_preview_integrado(cfg)
      cache <<- hojas_ruta_tamano_extras_salto_muestra(sm, cfg)
    }
    cache
  }
})

hfp_bloque <- function(sm, tipo = "titular", i = 1L) {
  lista <- if (identical(tipo, "titular")) sm$blocks else sm$replacement_blocks
  hojas_ruta_vp_buscar_bloque(sm, lista[[i]]$id_manzana)$block
}

test_that("el modelo lleva la cuota de la hoja: marginales que suman lo mismo que las entrevistas", {
  sm <- hfp_muestra()
  b <- hfp_bloque(sm)
  m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
  ref <- .hojas_ruta_reference_quota_marginals(b, sm$config)
  expect_identical(unname(m$cuota$sexo), c(ref$hombre_total, ref$mujer_total))
  expect_identical(unname(m$cuota$edad), ref$age_totals)
  expect_identical(sum(m$cuota$sexo), m$cuota$total)
  expect_identical(sum(m$cuota$edad), m$cuota$total)
  expect_identical(m$cuota$total, as.integer(b$entrevistas))
  expect_identical(names(m$cuota$edad)[[1]], "18 a 24")
  expect_match(utils::tail(names(m$cuota$edad), 1), "a más$")

  # La cuota de sexo guardada por distrito manda (hojas_ruta_cuotas_por_ficha.R).
  b2 <- b; b2$cuota_sexo_totals <- "5,1"
  m2 <- hojas_ruta_ficha_modelo(b2, NULL, sm$config)
  expect_identical(unname(m2$cuota$sexo), c(5L, 1L))
})

test_that("el modelo de la selección sale de los valores operativos con el salto sobre visitas", {
  sm <- hfp_muestra()
  for (i in seq_along(sm$blocks)) {
    b <- hfp_bloque(sm, "titular", i)
    m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
    ops <- .hojas_ruta_vp_ops_sobre_visitas(.hojas_ruta_route_operational_values(b, sm$config), b)
    expect_identical(m$seleccion$esquina, as.character(ops$esquina_inicio))
    expect_identical(m$seleccion$esquina_nombre,
                     c("noreste", "sureste", "suroeste", "noroeste")[as.integer(ops$esquina_inicio)])
    expect_identical(m$seleccion$sentido_nombre,
                     c("horario", "antihorario")[as.integer(ops$sentido_recorrido)])
    expect_identical(m$seleccion$inicio, as.integer(ops$domicilio_inicio))
    if (!m$seleccion$barrido) expect_identical(m$seleccion$salto, as.integer(ops$constante_salto))
  }
  expect_false(hojas_ruta_ficha_modelo(hfp_bloque(sm), NULL, sm$config)$encabezado$es_reemplazo)
  r <- hojas_ruta_ficha_modelo(hfp_bloque(sm, "reemplazo"), NULL, sm$config)
  expect_true(r$encabezado$es_reemplazo)
  expect_identical(r$encabezado$titulo, "Ficha de reemplazo")
  expect_true(nzchar(r$encabezado$reemplaza))
})

test_that("el recorrido del esquema arranca en la esquina de inicio y gira en el sentido pedido", {
  # Cuadrado unidad con esquina superior izquierda (0, 1).
  primer_paso <- function(esquina, horario) {
    p <- .hfp_perimetro(c(0, 0.05), esquina, horario, 0, 1, 1, 1)
    list(inicio = p[1, ], paso = p[2, ] - p[1, ])
  }
  # 4 = noroeste: horario va al este; antihorario, al sur.
  expect_equal(primer_paso("4", TRUE)$inicio, c(0, 1))
  expect_gt(primer_paso("4", TRUE)$paso[[1]], 0)
  expect_lt(primer_paso("4", FALSE)$paso[[2]], 0)
  # 2 = sureste: horario va al oeste; antihorario, al norte.
  expect_equal(primer_paso("2", TRUE)$inicio, c(1, 0))
  expect_lt(primer_paso("2", TRUE)$paso[[1]], 0)
  expect_gt(primer_paso("2", FALSE)$paso[[2]], 0)
})

test_that("la ficha no dibuja «Reemplazo N» alrededor de la manzana ni usa el asset viejo", {
  skip_if_not_installed("pdftools")
  sm <- hfp_muestra()
  for (tipo in c("titular", "reemplazo")) {
    pdf <- tempfile(fileext = ".pdf")
    .hojas_ruta_draw_integrated_pdf_page1(hfp_bloque(sm, tipo), data.frame(), list(), sm$config, pdf)
    txt <- paste(pdftools::pdf_text(pdf), collapse = "\n")
    expect_false(grepl("Manzana\\s+inicial", txt, ignore.case = TRUE), info = tipo)
    expect_match(txt, "Cuota de esta hoja: total por sexo y por edad", fixed = TRUE)
    expect_match(txt, "Esquina de inicio", fixed = TRUE)
    expect_match(txt, "Recorrido (horario|antihorario)")
    expect_false(grepl("Recorrido\\s+[12]\\b", txt), info = tipo)
    expect_match(txt, "Constante de salto", fixed = TRUE)
    # Z22: rótulos en castellano normal, sin mayúsculas forzadas ni punto medio entre datos.
    for (v in c("ESQUINA DE INICIO", "CONSTANTE DE SALTO", "ESQUEMA DEL RECORRIDO", "HOGAR DE INICIO", "SEXO / EDAD", "SENTIDO", "MANZANA", "REEMPLAZO")) {
      expect_false(grepl(v, txt, fixed = TRUE), info = paste(tipo, v))
    }
    expect_false(grepl("\u00b7", txt), info = tipo)
    expect_match(txt, "Hombres", fixed = TRUE)
    expect_match(txt, "Mujeres", fixed = TRUE)
    if (identical(tipo, "reemplazo")) expect_match(txt, "Reemplaza a la UMP 1", fixed = TRUE)
  }
  # El esquema solo, en todas las esquinas y sentidos: dibuja las aledañas pero
  # nunca las llama reemplazo (el reemplazo real es otra manzana sorteada).
  for (esq in as.character(1:4)) for (sen in c("1", "2")) {
    pdf <- tempfile(fileext = ".pdf")
    grDevices::pdf(pdf, width = 8.27, height = 11.69)
    grid::grid.newpage()
    .hojas_ruta_ficha_esquema_recorrido(
      list(esquina = esq, sentido = sen, inicio = 2L, salto = 3L, barrido = FALSE),
      0.1, 0.9, 0.5, 0.4
    )
    grDevices::dev.off()
    txt <- paste(pdftools::pdf_text(pdf), collapse = "\n")
    expect_false(grepl("reemplazo", txt, ignore.case = TRUE), info = paste(esq, sen))
    # Las ocho aledañas, numeradas en el orden en que se siguen.
    for (k in 1:8) expect_match(txt, sprintf("\\b%d\\b", k), info = paste(esq, sen, k))
  }
  expect_false(file.exists(file.path(test_path("..", "..", "inst", "hojas_ruta", "assets"),
                                     "graficoMsistematico.png")))
  fuentes <- list.files(test_path("..", "..", "R"), pattern = "[.]R$", full.names = TRUE)
  expect_false(any(vapply(fuentes, function(f) any(grepl("graficoMsistematico", readLines(f, warn = FALSE),
                                                          fixed = TRUE)), logical(1))))
})

test_that("una ficha sin visitas esperadas sale sin ese dato y sin fallar", {
  skip_if_not_installed("pdftools")
  sm <- hfp_muestra()
  b <- hfp_bloque(sm); b$visitas_esperadas <- NULL; b$regla_no_respuesta <- NULL
  pdf <- tempfile(fileext = ".pdf")
  .hojas_ruta_draw_integrated_pdf_page1(b, data.frame(), list(), sm$config, pdf)
  txt <- paste(pdftools::pdf_text(pdf), collapse = "\n")
  expect_false(grepl("Visitas esperadas", txt, fixed = TRUE))
  # Sin regla en la manzana (muestra anterior a U14a), el protocolo canónico.
  expect_match(txt, "Procedimiento ante la no respuesta", fixed = TRUE)
  expect_match(txt, "segunda vuelta", fixed = TRUE)
  m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
  expect_identical(m$procedimiento$pasos, .hojas_ruta_vp_regla_pasos(HOJAS_RUTA_REGLA_NO_RESPUESTA))
  expect_match(txt, "Ficha de trabajo de campo", fixed = TRUE)
})

test_that("F38: con el salto deshabilitado la regla de no respuesta no nombra un salto", {
  expect_identical(hojas_ruta_regla_no_respuesta(FALSE), HOJAS_RUTA_REGLA_NO_RESPUESTA)
  sin <- hojas_ruta_regla_no_respuesta(TRUE)
  expect_false(grepl("salto", sin))
  expect_match(sin, "pase a la vivienda siguiente")
  sm <- hfp_muestra()
  cfg_off <- sm$config; cfg_off$route_jump_mode <- "off"
  b <- hfp_bloque(sm)
  m_off <- hojas_ruta_ficha_modelo(b, NULL, cfg_off)
  expect_true(m_off$seleccion$sin_salto)
  expect_false(any(grepl("salto", m_off$procedimiento$pasos)))
  # Con salto, la regla de siempre.
  m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
  if (!isTRUE(m$seleccion$sin_salto)) expect_true(any(grepl("salto", m$procedimiento$pasos)))
  # Una muestra nueva con el salto en «off» guarda la versión sin salto en cada manzana.
  sm_off <- hojas_ruta_tamano_extras_salto_muestra(list(blocks = sm$blocks[1]), cfg_off)
  expect_identical(sm_off$blocks[[1]]$regla_no_respuesta, sin)
})

test_that("F31: la ficha de una manzana sin viviendas en el censo lo avisa en el procedimiento", {
  sm <- hfp_muestra()
  b <- hfp_bloque(sm)
  expect_identical(hojas_ruta_ficha_modelo(b, NULL, sm$config)$procedimiento$aviso, if (as.integer(b$viviendas) == 0L) HOJAS_RUTA_AVISO_SIN_VIVIENDAS else "")
  b0 <- b; b0$viviendas <- 0L
  m0 <- hojas_ruta_ficha_modelo(b0, NULL, sm$config)
  expect_identical(m0$procedimiento$aviso, HOJAS_RUTA_AVISO_SIN_VIVIENDAS)
  b5 <- b; b5$viviendas <- 5L
  expect_identical(hojas_ruta_ficha_modelo(b5, NULL, sm$config)$procedimiento$aviso, "")
  skip_if_not_installed("pdftools")
  out <- tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_dibujar(m0, out)
  txt <- paste(pdftools::pdf_text(out), collapse = " ")
  expect_match(gsub("\\s+", " ", txt), "El censo no registra viviendas en esta manzana", fixed = TRUE)
})

test_that("Z22: el reemplazo de una manzana sin viviendas deja aire entre el procedimiento y la regla del pie", {
  skip_if_not_installed("pdftools")
  sm <- hfp_muestra()
  b <- hfp_bloque(sm, "reemplazo"); b$viviendas <- 0L
  m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
  expect_true(m$encabezado$es_reemplazo)
  expect_identical(m$procedimiento$aviso, HOJAS_RUTA_AVISO_SIN_VIVIENDAS)
  out <- tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_dibujar(m, out)
  pag <- pdftools::pdf_data(out)[[1]]
  alto <- pdftools::pdf_pagesize(out)$height[[1]]
  regla <- alto * (1 - 0.058)  # la regla del pie de la ficha
  # La línea más baja sobre el pie es la última del procedimiento; su recuadro cierra ~0.01 de página más abajo.
  sobre <- pag[pag$y + pag$height < regla - 1, ]
  ultima <- max(sobre$y + sobre$height)
  expect_gte(regla - ultima, alto * (0.016 + 0.006))
  # Nada se corta: el aviso y el último paso siguen en la página.
  txt <- gsub("\\s+", " ", paste(pdftools::pdf_text(out), collapse = " "))
  expect_match(txt, "El censo no registra viviendas en esta manzana", fixed = TRUE)
  expect_match(txt, "mismo salto", fixed = TRUE)
})

test_that("ADR 0155: la sección A lleva los campos de la ficha de ACNUR Acogida y no inventa responsables", {
  skip_if_not_installed("pdftools")
  sm <- hfp_muestra()
  b <- hfp_bloque(sm)
  m <- hojas_ruta_ficha_modelo(b, NULL, sm$config)
  # Sin Plan de campo, encuestador y supervisores quedan en blanco para llenar a mano.
  expect_identical(c(m$datos$encuestador, m$datos$supervisor_mesa, m$datos$supervisor_campo), c("", "", ""))
  expect_null(m$datos$codigo_estudio)  # ya no se imprime un "001" inventado
  rotulos <- unlist(lapply(.hfp_datos_pares(m$datos), function(f) vapply(f, `[[`, "", 1L)))
  expect_setequal(rotulos, c("Tipo de ruta", "Fecha inicio / fin", "Encuestador", "Supervisor de mesa", "Supervisor de campo",
                             "Código de zona", "Código de manzana", "Total de viviendas"))
  out <- tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_dibujar(m, out)
  txt <- gsub("\\s+", " ", paste(pdftools::pdf_text(out), collapse = " "))
  for (r in c(rotulos, "Indique líneas de transporte, rutas y paraderos de referencia para llegar a la zona:")) {
    expect_match(txt, r, fixed = TRUE)
  }
  # Bajo el rótulo del transporte quedan dos renglones para escribir a mano antes de la sección B.
  pag <- pdftools::pdf_data(out)[[1]]
  rotulo <- pag[pag$text == "Indique", ]; seccion <- pag[pag$text == "Cuota" & pag$y > rotulo$y, ]
  expect_gte(min(seccion$y) - (rotulo$y + rotulo$height), 55)
  # Con los responsables en el bloque, salen impresos.
  b$encuestador <- "Encuestador Ejemplo Uno (P844)"; b$supervisor_campo <- "Supervisora Ejemplo Dos"
  out2 <- tempfile(fileext = ".pdf")
  .hojas_ruta_ficha_dibujar(hojas_ruta_ficha_modelo(b, NULL, sm$config), out2)
  txt2 <- gsub("\\s+", " ", paste(pdftools::pdf_text(out2), collapse = " "))
  expect_match(txt2, "Encuestador Ejemplo Uno (P844)", fixed = TRUE)
  expect_match(txt2, "Supervisora Ejemplo Dos", fixed = TRUE)
})

test_that("la ficha nombra la zona como la app y deja el código INEI en su casilla", {
  expect_identical(.hojas_ruta_rotulo_zona("00100"), "001")
  expect_identical(.hojas_ruta_rotulo_zona("04101"), "041-01")
  expect_identical(.hojas_ruta_rotulo_zona("A12"), "A12")
  expect_match(.hojas_ruta_ficha_reemplaza(list(titular_hoja_num = 1L, titular_zona = "00100",
                                                titular_id_manzana = "150101001000050"), 1L, 8L),
               "zona 001,", fixed = TRUE)
})
