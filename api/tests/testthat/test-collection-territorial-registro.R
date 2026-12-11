# Registro del coordinador (informe de brechas §1C): pestañas por región en el Excel de
# asignación, metas de cuota desde Hojas de ruta, y lectura de vuelta publicada por el GET.

.mtr_sesion <- function(env = parent.frame()) {
  local_mocked_bindings(.mcamp_territorial_habilitada = function() TRUE, .env = env)
  m <- .hre_sample()
  # Dos regiones y las marginales que Hojas de ruta reparte por ficha.
  m$blocks[[1]]$departamento <- "Lima"; m$blocks[[2]]$departamento <- "Cusco"
  m$replacement_blocks[[1]]$departamento <- "Lima"
  for (i in 1:2) { m$blocks[[i]]$cuota_sexo_totals <- "3,2"; m$blocks[[i]]$cuota_edad_totals <- "1,1,1,1,1,0" }
  sid <- .hre_session(field = m)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  s <- session_get(sid)
  s$monitoreo_config$territorial$enumerator_roster <- list(code_format = "PXXX", assignments = list(
    list(codigo_pulso = "P844", nombre = "Encuestador Ejemplo Uno", dni = "40000001")))
  .session_env[[sid]] <- s
  sid
}

T1 <- "150101001001"; T2 <- "150101001002"; R1 <- "150101001009"

.mtr_tabla <- function(path, hoja) openxlsx::read.xlsx(path, sheet = hoja, startRow = 4, check.names = FALSE, sep.names = " ")

test_that("generar: una pestaña por región, metas de Hojas de ruta, sin Estado ni Reporte", {
  sid <- .mtr_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_territorial_asignacion_put(sid, asignacion = list(list(id_manzana = T1, codigo = "P844")))
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  expect_identical(openxlsx::getSheetNames(path), c("Asignación", "Registro Lima", "Registro Cusco", "Encuestadores", "Control"))
  lima <- .mtr_tabla(path, "Registro Lima")
  expect_identical(as.character(lima[["Código de manzana"]]), c(T1, R1))  # el reemplazo va con su titular
  expect_identical(lima[["Meta: Hombre"]], c(3, 3))                       # el reemplazo hereda la cuota
  expect_identical(lima[["Meta: Mujer"]], c(3, 3) - 1)
  metas <- grep("^Meta: ", names(lima), value = TRUE)
  expect_length(metas, 2L + 6L)
  expect_true(all(c("Efectivas: Hombre", "No quiso participar (1)", "Fecha de visita", "¿Se reemplaza?",
                    "Supervisión: aprobadas", "Supervisión: no aprobadas") %in% names(lima)))
  expect_false(any(c("Encuesta efectiva (8)", "Estado") %in% names(lima)))  # el efectivo sale de las celdas; el Estado es de Monitoreo
  expect_false(any(grepl("Reporte", openxlsx::getSheetNames(path))))
  # La Asignación ya no trae columnas de conteo.
  expect_false(any(!is.na(.mtx_codigo_de_conteo(names(.mtr_tabla(path, "Asignación"))))))
  # El encuestador del Registro es una fórmula que lee la Asignación.
  wb <- openxlsx::loadWorkbook(path)
  hoja <- wb$worksheets[[match("Registro Lima", names(wb))]]
  expect_true(any(grepl("INDEX(", hoja$sheet_data$f, fixed = TRUE) & grepl("Asignación", hoja$sheet_data$f, fixed = TRUE)))
})

test_that("importar: lee efectivas por celda, conteos, visita, reemplazo y supervisión; el GET los publica", {
  sid <- .mtr_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  wb <- openxlsx::loadWorkbook(path)
  poner <- function(hoja, id, valores) {
    t <- .mtr_tabla(path, hoja)
    fila <- match(id, as.character(t[["Código de manzana"]]))
    for (k in names(valores)) openxlsx::writeData(wb, hoja, valores[[k]], startCol = match(k, names(t)), startRow = 4 + fila)
  }
  edades <- sub("^Meta: ", "", grep("^Meta: ", names(.mtr_tabla(path, "Registro Lima")), value = TRUE))[-(1:2)]
  poner("Registro Lima", T1, c(list(`Efectivas: Hombre` = 2, `Efectivas: Mujer` = 1, `No quiso participar (1)` = 4,
                                    `Fecha de visita` = as.Date("2026-11-04"), `¿Se reemplaza?` = "no",
                                    `Supervisión: aprobadas` = 1, `Supervisión: no aprobadas` = 0),
                               stats::setNames(list(2, 1), paste0("Efectivas: ", edades[1:2]))))
  poner("Registro Cusco", T2, c(list(`Efectivas: Hombre` = 1, `Efectivas: Mujer` = 1, `¿Se reemplaza?` = "Tal vez",
                                     `Supervisión: aprobadas` = "x"), stats::setNames(list(1), paste0("Efectivas: ", edades[1]))))
  f <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, f)
  imp <- collection_territorial_asignacion_importar(sid, file_raw = readBin(f, "raw", file.info(f)$size))
  e1 <- Filter(function(e) identical(e$id_manzana, T1), imp$estados)[[1]]
  expect_identical(e1$efectivas$sexo, list(Hombre = 2L, Mujer = 1L))
  expect_identical(unname(unlist(e1$efectivas$edad)), c(2L, 1L))
  expect_identical(e1$conteos, list(`1` = 4L, `8` = 3L))  # el código efectivo es la suma por sexo
  expect_identical(e1$fecha_visita, "2026-11-04")
  expect_identical(e1$se_reemplaza, "No")
  expect_identical(e1$supervision, list(aprobadas = 1L, no_aprobadas = 0L))
  motivos <- vapply(imp$problemas, `[[`, "", "motivo")
  expect_true(any(grepl("no es Sí ni No", motivos)))
  expect_true(any(grepl("Supervisión: aprobadas", motivos)))
  expect_true(any(grepl("por sexo y por edad no suman", motivos)))  # T2: 2 por sexo y 1 por edad; T1 cuadra
  expect_identical(imp$resumen$registro_declarado, 2L)

  collection_territorial_asignacion_put(sid, asignacion = imp$propuesta, estados = imp$estados)
  g <- collection_territorial_estado_get(sid)
  expect_false(g$es_avance)
  u1 <- Filter(function(u) identical(u$id_manzana, T1), g$unidades)[[1]]
  expect_identical(u1$efectivas$sexo, list(Hombre = 2L, Mujer = 1L))
  expect_identical(u1$supervision, list(aprobadas = 1L, no_aprobadas = 0L))
  expect_identical(u1$se_reemplaza, "No")
  sin <- Filter(function(u) identical(u$id_manzana, R1), g$unidades)[[1]]
  expect_identical(jsonlite::toJSON(sin$supervision, auto_unbox = TRUE), structure("{}", class = "json"))

  # Ida y vuelta (17/11/2026): el Excel regenerado trae lo declarado y subirlo tal cual no lo borra.
  r2 <- collection_territorial_asignacion_excel(sid)
  p2 <- session_get(sid)$files[[r2$file_id]]$path
  t2 <- .mtr_tabla(p2, "Registro Lima")
  f1 <- match(T1, as.character(t2[["Código de manzana"]]))
  expect_identical(as.integer(t2[["Efectivas: Hombre"]][[f1]]), 2L)
  expect_identical(as.integer(t2[["No quiso participar (1)"]][[f1]]), 4L)
  expect_identical(as.character(t2[["Fecha de visita"]][[f1]]), "04/11/2026")
  imp2 <- collection_territorial_asignacion_importar(sid, file_raw = readBin(p2, "raw", file.info(p2)$size))
  e2 <- Filter(function(e) identical(e$id_manzana, T1), imp2$estados)[[1]]
  expect_identical(e2$efectivas$sexo, list(Hombre = 2L, Mujer = 1L))
  expect_identical(e2$conteos, list(`1` = 4L, `8` = 3L))
  expect_identical(e2$fecha_visita, "2026-11-04")
  expect_identical(e2$se_reemplaza, "No")
  expect_identical(e2$supervision, list(aprobadas = 1L, no_aprobadas = 0L))
})

test_that("conveniencia (1A, desde el Planner): seguimiento con Estado calculado y total reportado, sin códigos ni reemplazo", {
  sid <- .mtr_sesion(); on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(.planner_payload_perfiles = function(s) list(list(tipo = "territorial", seleccion = "conveniencia")))
  r <- collection_territorial_asignacion_excel(sid)
  expect_identical(r$variante, "conveniencia")
  path <- session_get(sid)$files[[r$file_id]]$path
  lima <- .mtr_tabla(path, "Registro Lima")
  expect_true(all(c("Efectivas: Hombre", "Total efectivas", "Estado (declarado)", "Total reportado por coordinación",
                    "Supervisión: aprobadas") %in% names(lima)))
  expect_false(any(!is.na(.mtx_codigo_de_conteo(names(lima)))))
  expect_false("¿Se reemplaza?" %in% names(lima))
  wb <- openxlsx::loadWorkbook(path)
  f_est <- wb$worksheets[[match("Registro Lima", names(wb))]]$sheet_data$f
  expect_true(any(grepl("Completa", f_est, fixed = TRUE) & grepl("Sin iniciar", f_est, fixed = TRUE)))  # el Estado es fórmula
  t <- lima; fila <- match(T1, as.character(t[["Código de manzana"]]))
  openxlsx::writeData(wb, "Registro Lima", 3, startCol = match("Efectivas: Hombre", names(t)), startRow = 4 + fila)
  openxlsx::writeData(wb, "Registro Lima", 4, startCol = match("Total reportado por coordinación", names(t)), startRow = 4 + fila)
  f <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, f)
  imp <- collection_territorial_asignacion_importar(sid, file_raw = readBin(f, "raw", file.info(f)$size))
  e1 <- Filter(function(e) identical(e$id_manzana, T1), imp$estados)[[1]]
  expect_identical(e1$total_reportado, 4L)
  expect_identical(e1$efectivas$sexo, list(Hombre = 3L))
  collection_territorial_asignacion_put(sid, asignacion = imp$propuesta, estados = imp$estados)
  g <- collection_territorial_estado_get(sid)
  expect_identical(g$variante, "conveniencia")
  expect_identical(Filter(function(u) identical(u$id_manzana, T1), g$unidades)[[1]]$total_reportado, 4L)
})

test_that("Z22: los rótulos del registro van sin punto medio y el lector acepta la forma vigente y la anterior", {
  expect_identical(unname(.mtx_columnas_conteo(list(list(codigo = "1", rotulo = "No quiso participar")))), "No quiso participar (1)")
  expect_identical(.mtx_codigo_de_conteo(c("No quiso participar (1)", "1 \u00b7 No quiso participar", " 4 \u00b7 Nadie en casa",
                                           "Edad (18 a 25)", "Nombre (P844)", "Efectivas: Hombre", NA)),
                   c("1", "1", "4", NA, NA, NA, NA))
  sid <- .mtr_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  lima <- .mtr_tabla(path, "Registro Lima")
  expect_false(any(grepl("\u00b7", names(lima))))
  titulo <- openxlsx::read.xlsx(path, sheet = "Registro Lima", rows = 1, colNames = FALSE)[[1]]
  expect_false(grepl("\u00b7", titulo))
  expect_false(grepl("\u00ab|\u00bb", paste(unlist(openxlsx::read.xlsx(path, sheet = "Registro Lima", rows = 1:2, colNames = FALSE)), collapse = " ")))
  # Ida y vuelta: el mismo llenado con las cabeceras vigentes y con las de un archivo repartido antes.
  importar <- function(antes) {
    wb <- openxlsx::loadWorkbook(path)
    t <- .mtr_tabla(path, "Registro Lima")
    fila <- match(T1, as.character(t[["Código de manzana"]]))
    valores <- list(`Efectivas: Hombre` = 2, `Efectivas: Mujer` = 1, `No quiso participar (1)` = 4, `Nadie en casa (4)` = 2)
    for (k in names(valores)) openxlsx::writeData(wb, "Registro Lima", valores[[k]], startCol = match(k, names(t)), startRow = 4 + fila)
    if (antes) {
      viejo <- names(t)
      viejo <- sub("^Efectivas: ", "Efectivas \u00b7 ", sub("^Meta: ", "Meta \u00b7 ", viejo))
      cod <- .mtx_codigo_de_conteo(names(t))
      viejo[!is.na(cod)] <- sprintf("%s \u00b7 %s", cod[!is.na(cod)], sub("\\s*\\([0-9]+\\)$", "", names(t)[!is.na(cod)]))
      openxlsx::writeData(wb, "Registro Lima", as.data.frame(matrix(viejo, nrow = 1L)), startRow = 4, colNames = FALSE)
    }
    f <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, f)
    if (antes) expect_true("1 \u00b7 No quiso participar" %in% names(.mtr_tabla(f, "Registro Lima")))
    imp <- collection_territorial_asignacion_importar(sid, file_raw = readBin(f, "raw", file.info(f)$size))
    Filter(function(e) identical(e$id_manzana, T1), imp$estados)[[1]]
  }
  vigente <- importar(FALSE)
  anterior <- importar(TRUE)
  expect_identical(vigente$conteos, list(`1` = 4L, `4` = 2L, `8` = 3L))
  expect_identical(vigente$efectivas$sexo, list(Hombre = 2L, Mujer = 1L))
  expect_identical(anterior$conteos, vigente$conteos)
  expect_identical(anterior$efectivas, vigente$efectivas)
})

test_that("Total de intentos no suma la manzana no elegible (99)", {
  sid <- .mtr_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_territorial_asignacion_excel(sid)
  path <- session_get(sid)$files[[r$file_id]]$path
  t <- .mtr_tabla(path, "Registro Lima")
  col99 <- grep("\\(99\\)$", names(t))
  col1 <- match("No quiso participar (1)", names(t))
  col_int <- match("Total de intentos", names(t))
  skip_if(!length(col99), "el catálogo de este estudio no usa el 99")
  wb <- openxlsx::loadWorkbook(path)
  hoja <- wb$worksheets[[match("Registro Lima", names(wb))]]
  sd <- hoja$sheet_data
  f <- sd$f[sd$rows == 5L & sd$cols == col_int]
  # La fila vacía se detecta con todas las columnas (el 99 incluido); la suma, sin el 99.
  suma <- sub("^.*?&quot;&quot;,", "", f)
  expect_match(suma, paste0(openxlsx::int2col(col1), "5"), fixed = TRUE)
  expect_false(grepl(paste0(openxlsx::int2col(col99), "5"), suma, fixed = TRUE))
})
