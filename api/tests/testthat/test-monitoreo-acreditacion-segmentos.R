# Avance › Por segmento (acreditación): estado por persona del marco, tablas
# por columna con agrupación de las categorías chicas, y sus salidas.

.seg_fixture <- function() {
  codigos <- sprintf("2020%04d", 1:13)
  unidad <- c(rep("DTI", 6), rep("DAF", 2), rep("DECANATO", 3), "BIBLIOTECA", "")
  universo <- data.frame(
    `Código PUCP` = codigos,
    Nombre = paste("Persona", 1:13),
    Unidad = unidad,
    Cohorte = rep(c("2022", "2023"), length.out = 13),
    dim_actor = "Administrativos",
    dim_canal = "",
    response_id = "",
    response_status = "",
    date_modified = "",
    `.source_id` = "universo-adm",
    `.source_label` = "Universo · Administrativos",
    `.source_role` = "universo",
    check.names = FALSE, stringsAsFactors = FALSE
  )
  # Completas: 3 de DTI, 1 de DAF, 1 de BIBLIOTECA; parcial: 1 de DECANATO.
  responden <- c(1, 2, 3, 7, 12, 9)
  respuestas <- data.frame(
    `Código PUCP` = codigos[responden],
    Nombre = "",
    Unidad = "",
    Cohorte = "",
    dim_actor = "Administrativos",
    dim_canal = "Enlace personalizado",
    response_id = paste0("r", seq_along(responden)),
    response_status = c(rep("completed", 5), "partial"),
    date_modified = "2026-11-20T15:20:15Z",
    `.source_id` = "respuestas-adm",
    `.source_label` = "Acreditación - Administrativos",
    `.source_role` = "respuestas",
    check.names = FALSE, stringsAsFactors = FALSE
  )
  list(data = rbind(universo, respuestas), cfg = list(monitoreo_profile = list(family = "acreditacion")))
}

test_that("el estado por persona del marco cuadra con el avance por público", {
  fx <- .seg_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  modelo <- monitoreo_acreditacion_client_report_model(fx$data, cfg)
  em <- modelo$estado_marco
  expect_s3_class(em, "data.frame")
  expect_equal(nrow(em), 13L)
  actores <- .monitoreo_workbook_df(modelo$actors)
  fila <- actores[actores$Actor == "Administrativos", , drop = FALSE]
  expect_equal(sum(em$estado == "completa"), as.integer(fila$Efectivas))
  expect_equal(sum(em$estado == "parcial"), as.integer(fila$Parciales))
  expect_equal(sum(em$estado == "completa"), 5L)
  expect_equal(sum(em$estado == "parcial"), 1L)
  expect_true(all(em$fuente == "universo-adm"))
})

test_that("el estado por persona no sale al navegador", {
  fx <- .seg_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  modelo <- monitoreo_acreditacion_client_report_model(fx$data, cfg)
  tablero <- list(acreditacion_reports = list(client_report = modelo, internal_queries = list()))
  expect_null(.monitoreo_acreditacion_dashboard_para_cliente(tablero, "acreditacion")$acreditacion_reports$client_report$estado_marco)
  expect_null(.monitoreo_reports_para_cliente(list(client_report = modelo), "acreditacion")$client_report$estado_marco)
  expect_null(.monitoreo_public_dashboard(tablero)$acreditacion_reports$client_report$estado_marco)
})

test_that("un corte agrupa las categorías chicas y no pierde a nadie", {
  fx <- .seg_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  em <- monitoreo_acreditacion_client_report_model(fx$data, cfg)$estado_marco
  marco <- monitoreo_segmentos_marco(fx$data, em)
  expect_equal(nrow(marco), 13L)
  corte <- monitoreo_segmentos_cortes(marco, list(list(id = "u", actor = "Administrativos", variable = "Unidad")))[[1]]
  f <- corte$filas
  # DTI (6) se publica; DECANATO (3), DAF (2), BIBLIOTECA (1) y "Sin dato" (1)
  # tienen menos de 5 y van juntas.
  expect_equal(f$segmento, c("DTI", "Otras unidades (4 con menos de 5 personas cada una)"))
  expect_equal(f$marco, c(6L, 7L))
  expect_equal(f$agrupa, c(1L, 4L))
  expect_equal(corte$agrupadas, 4L)
  expect_equal(corte$chicas, 4L)
  expect_equal(sum(f$marco), corte$total$marco)
  expect_equal(sum(f$completas), corte$total$completas)
  expect_equal(sum(f$parciales), corte$total$parciales)
  expect_equal(f$sin_respuesta, f$marco - f$completas - f$parciales)
  expect_true(all(f$marco >= 5L))
  expect_equal(f$completas[[1]], 3L)
})

test_that("la tabla de un corte ordena años por valor y el resto por tamaño", {
  t <- monitoreo_segmentos_tabla(c(rep("2023", 6), rep("2022", 9)), c(rep("completa", 3), rep("sin_respuesta", 12)))
  expect_equal(t$filas$segmento, c("2022", "2023"))
  t2 <- monitoreo_segmentos_tabla(c(rep("B", 6), rep("A", 9)), rep("sin_respuesta", 15))
  expect_equal(t2$filas$segmento, c("A", "B"))
  # La única chica (C, 2) no llega a 5 sola: se le suma B (5), la publicable
  # más chica, y A queda sola.
  t4 <- monitoreo_segmentos_tabla(c(rep("A", 6), rep("B", 5), rep("C", 2)), rep("sin_respuesta", 13), rotulo_otras = "Otras unidades")
  expect_equal(t4$filas$segmento, c("A", "Otras unidades (2 unidades; 1 con menos de 5 personas)"))
  expect_equal(t4$filas$marco, c(6L, 7L))
  expect_equal(c(t4$agrupadas, t4$chicas), c(2L, 1L))
  # Todo chico: una sola fila agrupada, con el rótulo genérico.
  t3 <- monitoreo_segmentos_tabla(c("A", "B", "C"), c("completa", "parcial", "sin_respuesta"))
  expect_equal(t3$filas$segmento, "Otras categorías (3 con menos de 5 personas cada una)")
  expect_equal(t3$total$completas, 1L)
})

test_that("un estado de otro snapshot no se mezcla con el marco", {
  fx <- .seg_fixture()
  em <- data.frame(actor = "Administrativos", fuente = "otra-fuente", orden = 1L, estado = "completa", stringsAsFactors = FALSE)
  expect_null(monitoreo_segmentos_marco(fx$data, em))
  corte <- monitoreo_segmentos_cortes(data.frame(.mpseg_actor = character()), list(list(id = "x", actor = "Docentes", variable = "Unidad")))[[1]]
  expect_match(corte$aviso, "no tiene marco")
})

test_that("el PDF suma la sección por segmento y el Excel lleva una hoja por corte sin detalle por persona", {
  fx <- .seg_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  modelo <- monitoreo_acreditacion_client_report_model(fx$data, cfg)
  marco <- monitoreo_segmentos_marco(fx$data, modelo$estado_marco)
  cortes <- monitoreo_segmentos_cortes(marco, list(
    list(id = "u", actor = "Administrativos", variable = "Unidad"),
    list(id = "c", actor = "Administrativos", variable = "Cohorte")
  ))
  informe <- list(cortes = cortes, publicos = monitoreo_segmentos_publicos(marco), min_celda = 5L)

  sin <- tempfile(fileext = ".pdf"); con <- tempfile(fileext = ".pdf")
  monitoreo_acreditacion_client_report_pdf(modelo, sin)
  modelo$segmentos <- informe
  monitoreo_acreditacion_client_report_pdf(modelo, con)
  paginas <- function(p) length(pdftools::pdf_text(p))
  skip_if_not_installed("pdftools")
  expect_equal(paginas(con), paginas(sin) + 2L)
  texto <- paste(pdftools::pdf_text(con), collapse = "\n")
  expect_match(texto, "Administrativos por unidad")
  expect_match(texto, "Otras unidades \\(4 con menos de 5 personas cada una\\)")
  expect_false(grepl("reúne|personas en el marco \\(", texto))
  expect_false(grepl("Persona 1|20200001", texto))

  xlsx <- tempfile(fileext = ".xlsx")
  monitoreo_segmentos_xlsx(informe, xlsx, corte = "2026-11-24T14:08:00Z", hoja_larga = TRUE)
  hojas <- openxlsx::getSheetNames(xlsx)
  expect_equal(hojas, c("Avance por público", "Administrativos por unidad", "Administrativos por cohorte", "Todos los cortes"))
  wb <- openxlsx::loadWorkbook(xlsx)
  for (h in hojas) expect_length(openxlsx::getTables(wb, h), 1L)
  todos <- openxlsx::read.xlsx(xlsx, "Todos los cortes", startRow = 4, sep.names = " ")
  expect_equal(names(todos), c("Público", "Corte", "Segmento", "Marco", "Completas", "Parciales", "Sin respuesta", "% de completas"))
  expect_equal(nrow(todos), 2L + 2L)
  celdas <- unlist(lapply(hojas, function(h) unlist(openxlsx::read.xlsx(xlsx, h, colNames = FALSE))))
  expect_false(any(grepl("Persona |2020000", celdas)))
})

test_that("los nombres de hoja se acortan por palabras enteras y no se repiten", {
  n <- .mpseg_nombres_hoja(list(
    list(actor = "Docentes Campus", variable = "Departamento académico"),
    list(actor = "Egresados de posgrado Campus", variable = "Ciclo de egreso"),
    list(actor = "Egresados de posgrado Campus", variable = "Ciclo de egreso del programa")
  ), reservados = "Todos los cortes")
  expect_equal(n[[1]], "Docentes Campus, Departamento")
  expect_true(all(nchar(n) <= 31L))
  expect_equal(length(unique(tolower(n))), 3L)
})

test_that("los cortes se guardan sin duplicados y con id estable", {
  out <- .mpseg_cortes_entrada(list(
    list(actor = "Administrativos", variable = "Unidad"),
    list(actor = "administrativos", variable = "unidad"),
    list(id = "seg-1", actor = "Docentes Campus", variable = "Departamento académico")
  ))
  expect_length(out, 2L)
  expect_match(out[[1]]$id, "^seg-")
  expect_equal(out[[2]]$id, "seg-1")
  expect_error(.mpseg_cortes_entrada(list(list(actor = "", variable = "Unidad"))), class = "api_error")
})

test_that("el corte sale con el nombre que le da el estudio", {
  fx <- .seg_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  modelo <- monitoreo_acreditacion_client_report_model(fx$data, cfg)
  marco <- monitoreo_segmentos_marco(fx$data, modelo$estado_marco)
  entrada <- .mpseg_cortes_entrada(list(
    list(actor = "Administrativos", variable = "Cohorte", rotulo = "  Año de egreso  "),
    list(actor = "Administrativos", variable = "Unidad", rotulo = "Unidad")
  ))
  expect_equal(entrada[[1]]$rotulo, "Año de egreso")
  expect_null(entrada[[2]]$rotulo)
  cortes <- monitoreo_segmentos_cortes(marco, entrada)
  expect_equal(vapply(cortes, function(q) q$rotulo, ""), c("Año de egreso", "Unidad"))
  expect_equal(.mpseg_titulo_corte(cortes[[1]]), "Administrativos por año de egreso")
  expect_equal(.mpseg_titulo_corte(list(actor = "Docentes", rotulo = "DNI")), "Docentes por DNI")
  informe <- list(cortes = cortes, publicos = monitoreo_segmentos_publicos(marco), min_celda = 5L)
  xlsx <- tempfile(fileext = ".xlsx")
  monitoreo_segmentos_xlsx(informe, xlsx, corte = "2026-11-24T14:08:00Z")
  expect_true("Administrativos, Año de egreso" %in% openxlsx::getSheetNames(xlsx))
  hoja <- openxlsx::read.xlsx(xlsx, 2, startRow = 4, sep.names = " ")
  expect_equal(names(hoja)[[1]], "Año de egreso")
  expect_false("Todos los cortes" %in% openxlsx::getSheetNames(xlsx))
  pdf <- tempfile(fileext = ".pdf")
  modelo$segmentos <- informe
  monitoreo_acreditacion_client_report_pdf(modelo, pdf)
  skip_if_not_installed("pdftools")
  texto <- paste(pdftools::pdf_text(pdf), collapse = "\n")
  expect_match(texto, "Administrativos por año de egreso")
  expect_match(texto, "AÑO DE EGRESO")
})

test_that("con min_celda 0 cada categoría se publica tal cual", {
  t <- monitoreo_segmentos_tabla(c(rep("A", 6), "B", "C"), c("completa", rep("sin_respuesta", 7)), min_celda = 0L)
  expect_equal(t$filas$segmento, c("A", "B", "C"))
  expect_equal(t$agrupadas, 0L)
  expect_equal(.mpseg_min_celda(list(min_celda = 0L)), 0L)
  expect_equal(.mpseg_min_celda(list()), 5L)
})

test_that("un corte cuya columna no llegó al marco dice la causa y cómo se resuelve", {
  marco <- data.frame(.mpseg_actor = "Administrativos", .mpseg_estado = "completa", Familia = "A", stringsAsFactors = FALSE)
  corte <- monitoreo_segmentos_cortes(marco, list(list(id = "d", actor = "Administrativos", variable = "Dependencia")))[[1]]
  expect_null(corte$filas)
  expect_match(corte$aviso, "La columna Dependencia no está en el marco de Administrativos", fixed = TRUE)
  expect_match(corte$aviso, "no se ha vuelto a leer", fixed = TRUE)
})
