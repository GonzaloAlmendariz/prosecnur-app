test_that("un corte que coincide con una cuota con metas se lee contra la meta", {
  tabla <- monitoreo_segmentos_tabla(
    c(rep("Tiempo completo", 10), rep("Tiempo parcial", 30), rep("Sin dato", 6)),
    c(rep("completa", 6), rep("sin_respuesta", 4), rep("completa", 20), rep("sin_respuesta", 10), rep("completa", 2), rep("sin_respuesta", 4))
  )
  corte <- c(list(id = "seg-1", actor = "Docentes", variable = "Dedicación docente", rotulo = "Dedicación docente"), tabla)
  cuotas <- list(list(actor = "Docentes", variable = "Dedicación docente", caracter = "meta",
                      metas = list(`Tiempo completo` = 5L, `Tiempo parcial` = 25L)))
  out <- monitoreo_segmentos_con_metas(list(corte), cuotas)[[1]]
  f <- out$filas
  expect_equal(f$meta[f$segmento == "Tiempo completo"], 5L)
  expect_equal(f$meta[f$segmento == "Tiempo parcial"], 25L)
  expect_equal(f$meta[f$segmento == "Sin dato"], 0L)
  expect_equal(f$faltan[f$segmento == "Tiempo parcial"], 5L)
  expect_true(is.na(f$faltan[f$segmento == "Sin dato"]))
  expect_equal(out$total$meta, 30L)
  expect_equal(out$total$faltan, 5L)
  # Las completas de Sin dato no cuentan para el avance de la cuota.
  expect_equal(out$total$pct_meta, (6 + 20) / 30)
})

test_that("la fila que agrupa categorías chicas suma las metas de las que no se publican solas", {
  valores <- c(rep("A", 20), rep("B", 3), rep("C", 3))
  tabla <- monitoreo_segmentos_tabla(valores, rep("completa", length(valores)), min_celda = 5L)
  corte <- c(list(actor = "Docentes", variable = "X"), tabla)
  cuotas <- list(list(actor = "Docentes", variable = "X", metas = list(A = 10L, B = 2L, C = 1L)))
  f <- monitoreo_segmentos_con_metas(list(corte), cuotas)[[1]]$filas
  expect_equal(f$meta[f$agrupa > 1L], 3L)
  expect_equal(sum(f$meta), 13L)
})

test_that("sin cuota, o con cuota referencial, el corte vuelve tal cual", {
  tabla <- monitoreo_segmentos_tabla(c("A", "A", "B"), c("completa", "sin_respuesta", "completa"), min_celda = 0L)
  corte <- c(list(actor = "Docentes", variable = "X"), tabla)
  expect_identical(monitoreo_segmentos_con_metas(list(corte), list())[[1]], corte)
  ref <- list(list(actor = "Docentes", variable = "X", caracter = "referencial", metas = list(A = 1L, B = 1L)))
  expect_identical(monitoreo_segmentos_con_metas(list(corte), ref)[[1]], corte)
  otra <- list(list(actor = "Administrativos", variable = "X", metas = list(A = 1L)))
  expect_identical(monitoreo_segmentos_con_metas(list(corte), otra)[[1]], corte)
})

test_that("la tabla de metas muestra personas por cobertura redondeado hacia arriba", {
  cuota <- list(actor = "Docentes", variable = "Dedicación docente", cobertura = 350 / 2599,
                categorias = list(list(categoria = "Tiempo parcial", universo = 1968L, meta = 266L),
                                  list(categoria = "Tiempo completo", universo = 631L, meta = 85L)))
  t <- monitoreo_cuotas_tabla_metas(cuota, meta_publico = 350L)
  expect_equal(t$titulo, "Docentes por dedicación docente")
  expect_equal(t$filas$Meta, ceiling(t$filas$`Meta sin redondear`))
  expect_equal(round(t$filas$`% del universo`, 4), round(c(1968, 631) / 2599, 4))
  expect_equal(t$pie$Categoría, c("Total", "Meta del público"))
  expect_equal(t$pie$Meta, c(351L, 350L))
  expect_equal(t$pie$`Personas en el universo`[[1]], 2599L)
  expect_equal(t$pie$`Meta sin redondear`[[1]], 350)
})

test_that("el Excel suma la hoja Metas por cuota y el corte con cuota lleva Meta, Faltan y % de la meta", {
  tabla <- monitoreo_segmentos_tabla(c(rep("A", 8), rep("B", 12)), c(rep("completa", 4), rep("sin_respuesta", 4), rep("completa", 12)), min_celda = 0L)
  corte <- c(list(id = "s1", actor = "Docentes", variable = "X", rotulo = "X"), tabla)
  corte <- monitoreo_segmentos_con_metas(list(corte), list(list(actor = "Docentes", variable = "X", metas = list(A = 5L, B = 10L))))[[1]]
  informe <- list(cortes = list(corte), publicos = list(list(actor = "Docentes", marco = 20L, completas = 16L, parciales = 0L, sin_respuesta = 4L, pct_completas = 0.8)))
  metas <- list(monitoreo_cuotas_tabla_metas(list(actor = "Docentes", variable = "X", cobertura = 0.6,
                                                  categorias = list(list(categoria = "B", universo = 12L, meta = 8L),
                                                                    list(categoria = "A", universo = 8L, meta = 5L))), 12L))
  path <- tempfile(fileext = ".xlsx")
  monitoreo_segmentos_xlsx(informe, path, metas = metas)
  hojas <- openxlsx::getSheetNames(path)
  expect_true("Metas por cuota" %in% hojas)
  corte_hoja <- openxlsx::read.xlsx(path, sheet = setdiff(hojas, c("Avance por público", "Metas por cuota"))[[1]], startRow = 4, check.names = FALSE, sep.names = " ")
  expect_equal(names(corte_hoja), c("X", "Marco", "Completas", "Meta", "Faltan", "% de la meta"))
  expect_equal(corte_hoja$Faltan[corte_hoja$X == "A"], 1)
  metas_hoja <- openxlsx::read.xlsx(path, sheet = "Metas por cuota", startRow = 5, check.names = FALSE, sep.names = " ")
  expect_equal(names(metas_hoja), c("Categoría", "Personas en el universo", "% del universo", "Cobertura", "Meta sin redondear", "Meta"))
  expect_true(all(c("Total", "Meta del público") %in% metas_hoja$Categoría))
})

# Mismo marco que test-monitoreo-acreditacion-segmentos.R: 13 administrativos,
# 5 completas (3 de DTI).
.segm_fixture <- function() {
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

test_that("la pestaña Por segmento recibe la meta del corte que coincide con una cuota", {
  fx <- .segm_fixture()
  cfg <- monitoreo_normalize_config(fx$cfg, fx$data)
  modelo <- monitoreo_acreditacion_client_report_model(fx$data, cfg)
  marco <- monitoreo_segmentos_marco(fx$data, modelo$estado_marco)
  cortes <- .mpseg_cortes_entrada(list(list(actor = "Administrativos", variable = "Unidad"),
                                       list(actor = "Administrativos", variable = "Cohorte")))
  cuotas <- list(list(actor = "Administrativos", variable = "Unidad", caracter = "meta", metas = list(DTI = 4L, DECANATO = 2L, DAF = 1L, BIBLIOTECA = 1L)))
  local_mocked_bindings(
    session_get = function(sid, ...) list(monitoreo_snapshot = list(synced_at = "2026-12-11T17:41:45Z")),
    .mpseg_config = function(sid) list(cortes = cortes, min_celda = 0L),
    .mpseg_marco_sesion = function(sid) list(estado = "listo", marco = marco),
    .mcu_config = function(sid) list(cuotas = cuotas)
  )
  estado <- monitoreo_segmentos_estado("sid-prueba")
  unidad <- estado$cortes[[1]]
  expect_equal(unidad$total$meta, 8L)
  dti <- unidad$filas[[which(vapply(unidad$filas, function(f) f$segmento, "") == "DTI")]]
  expect_equal(c(dti$meta, dti$faltan), c(4L, 1L))
  expect_equal(dti$pct_meta, 0.75)
  # La cohorte no tiene cuota: sale como antes, sin meta.
  expect_null(estado$cortes[[2]]$total$meta)
  expect_false("meta" %in% names(estado$cortes[[2]]$filas[[1]]))
})
