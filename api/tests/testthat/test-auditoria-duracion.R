# Duración activa por audit.csv (auditoria_duracion_engine.R, monitoreo_duracion_auditoria.R) y su uso en
# Control › Calidad (monitoreo_calidad_duracion.R). Sin red: la descarga se reemplaza por fixtures.

fixture_auditoria <- function(nombre) {
  paste(readLines(test_path("fixtures", "auditoria_kobo", nombre), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}

test_that("una pausa larga entre form exit y form resume no cuenta como duración activa", {
  calc <- auditoria_duracion_calcular(auditoria_duracion_leer(fixture_auditoria("con_pausa_larga.csv")))
  # Fin menos inicio daría 3 h 03 min 54 s; la encuesta se trabajó 3 min 54 s y estuvo cerrada 3 h.
  expect_equal(calc$bruta_s, 11034)
  expect_equal(calc$pausas_s, 10800)
  expect_equal(calc$pausas_n, 1L)
  expect_equal(calc$activa_s, 234)
  expect_equal(calc$activa_s + calc$pausas_s, calc$bruta_s)
  # Secciones por grupo de primer nivel; la pantalla de varias preguntas no se cuenta dos veces.
  expect_equal(calc$secciones$seccion, c("datos_generales", "opinion", "cierre"))
  expect_equal(calc$secciones$segundos, c(45, 120, 60))
  expect_equal(calc$preguntas$pregunta, c("edad", "sexo", "p1", "p2", "comentario"))
  expect_equal(calc$preguntas$segundos, c(30, 15, 120, 120, 60))
})

test_that("sin pausas la duración activa es la bruta; repeticiones y revisitas se suman por pregunta", {
  calc <- auditoria_duracion_calcular(auditoria_duracion_leer(fixture_auditoria("sin_pausa_con_cambios.csv")))
  expect_equal(calc$activa_s, 71)
  expect_equal(calc$bruta_s, 71)
  expect_equal(calc$pausas_s, 0)
  expect_equal(calc$pausas_n, 0L)
  # Una pregunta en la raíz del formulario no tiene sección ("").
  expect_equal(calc$secciones$seccion, c("", "hogar"))
  expect_equal(calc$secciones$segundos, c(10, 50))
  p <- calc$preguntas
  expect_equal(p$segundos[p$pregunta == "n_miembros"], 28)
  expect_equal(p$visitas[p$pregunta == "n_miembros"], 2L)
  # Los índices de repetición se quitan: las dos personas suman en la misma pregunta.
  expect_equal(p$segundos[p$pregunta == "edad_m"], 18)
  expect_equal(p$seccion[p$pregunta == "edad_m"], "hogar")
})

test_that("un archivo que no es audit.csv falla con E_AUDITORIA_ILEGIBLE", {
  err <- tryCatch(auditoria_duracion_leer(fixture_auditoria("ilegible.html.csv")), error = function(e) e)
  expect_s3_class(err, "api_error")
  expect_equal(err$code, "E_AUDITORIA_ILEGIBLE")
  err_vacio <- tryCatch(auditoria_duracion_leer(""), error = function(e) e)
  expect_equal(err_vacio$code, "E_AUDITORIA_ILEGIBLE")
})

# Celda `_attachments` como la deja kobo_api_flatten_results (forma de kpi, verificada 2026-12-04).
adjuntos_json <- function(id, con_audit = TRUE, borrado = FALSE) {
  foto <- list(download_url = sprintf("https://kf.kobotoolbox.org/api/v2/assets/aXk9QmPz7Lw2/data/%d/attachments/attFoto%d/", id, id),
               mimetype = "image/jpeg", filename = sprintf("enc07/attachments/x/foto_%d.jpg", id),
               media_file_basename = sprintf("foto_%d.jpg", id), uid = sprintf("attFoto%d", id), question_xpath = "foto", is_deleted = FALSE)
  audit <- list(download_url = sprintf("https://kf.kobotoolbox.org/api/v2/assets/aXk9QmPz7Lw2/data/%d/attachments/attAudit%d/", id, id),
                mimetype = "text/csv", filename = sprintf("enc07/attachments/x/audit.csv"),
                media_file_basename = "audit.csv", uid = sprintf("attAudit%d", id), question_xpath = "", is_deleted = borrado)
  as.character(jsonlite::toJSON(if (con_audit) list(foto, audit) else list(foto), auto_unbox = TRUE))
}

base_kobo_con_auditoria <- function() {
  data.frame(
    `_id` = c(101L, 102L, 103L, 104L),
    `_uuid` = c("u-101", "u-102", "u-103", "u-104"),
    `_attachments` = c(adjuntos_json(101), adjuntos_json(102), adjuntos_json(103, con_audit = FALSE), adjuntos_json(104)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

test_that("la sincronización añade la duración activa de cada respuesta con audit.csv y cachea el resumen", {
  withr::local_envvar(PROSECNUR_AUDITORIA_CACHE = withr::local_tempdir())
  pedidas <- character(0)
  descargar <- function(urls) {
    pedidas <<- c(pedidas, urls)
    lapply(urls, function(u) {
      if (grepl("attAudit101", u)) return(list(ok = TRUE, status = 200L, texto = fixture_auditoria("con_pausa_larga.csv"), causa = ""))
      if (grepl("attAudit102", u)) return(list(ok = TRUE, status = 200L, texto = fixture_auditoria("ilegible.html.csv"), causa = ""))
      list(ok = FALSE, status = 500L, texto = "", causa = "http")
    })
  }
  asset <- list(content = list(survey = list(
    list(type = "begin_group", name = "opinion", label = list("**Opinión** sobre el servicio")),
    list(type = "integer", name = "edad", label = list("Edad")),
    list(type = "begin_group", `$autoname` = "cierre", label = list("Cierre en ${sede}")))))
  out <- monitoreo_auditoria_enriquecer(base_kobo_con_auditoria(), descargar = descargar, leer_asset = function() asset)
  # Solo se piden los audit.csv, nunca la foto.
  expect_length(pedidas, 3L)
  expect_false(any(grepl("attFoto", pedidas)))
  expect_equal(out[["_pulso_auditoria_estado"]], c("calculada", "ilegible", "sin_auditoria", "no_descargada"))
  expect_equal(out[["_pulso_duracion_activa_s"]][1], 234)
  expect_equal(out[["_pulso_duracion_pausas_s"]][1], 10800)
  expect_equal(out[["_pulso_duracion_pausas_n"]][1], 1L)
  expect_match(out[["_pulso_duracion_secciones"]][1], "\"s\":\"opinion\",\"t\":120,\"l\":\"Opinión sobre el servicio\"", fixed = TRUE)
  # Un grupo sin rótulo en el asset queda con su nombre.
  expect_match(out[["_pulso_duracion_secciones"]][1], "\"s\":\"datos_generales\",\"t\":45}", fixed = TRUE)
  secciones <- .monitoreo_calidad_duracion_secciones(out[["_pulso_duracion_secciones"]][1])
  expect_equal(secciones$`Sección`, c("datos_generales", "Opinión sobre el servicio", "Cierre en [sede]"))
  # El archivo no queda en la base: solo el resumen.
  expect_false(any(grepl("form resume", unlist(out), fixed = TRUE)))

  # La segunda vez el calculado sale del caché; el ilegible (puede ser una página de error pasajera) y el que falló
  # por red se vuelven a pedir.
  pedidas <- character(0)
  out2 <- monitoreo_auditoria_enriquecer(base_kobo_con_auditoria(), descargar = descargar)
  expect_equal(pedidas, c("https://kf.kobotoolbox.org/api/v2/assets/aXk9QmPz7Lw2/data/102/attachments/attAudit102/",
                          "https://kf.kobotoolbox.org/api/v2/assets/aXk9QmPz7Lw2/data/104/attachments/attAudit104/"))
  expect_equal(out2[["_pulso_duracion_activa_s"]][1], 234)
})

test_that("sin ningún audit.csv la base queda igual y un adjunto borrado no cuenta", {
  base <- base_kobo_con_auditoria()
  base[["_attachments"]] <- c(adjuntos_json(101, con_audit = FALSE), adjuntos_json(102, borrado = TRUE), NA, "")
  llamado <- FALSE
  out <- monitoreo_auditoria_enriquecer(base, descargar = function(urls) { llamado <<- TRUE; list() })
  expect_identical(out, base)
  expect_false(llamado)
})

test_that("el token solo se manda al servidor de la conexión", {
  pedidas <- character(0)
  testthat::local_mocked_bindings(.kobo_api_http_fetch_varios = function(urls, token, concurrencia = 6L) {
    pedidas <<- c(pedidas, urls)
    lapply(urls, function(u) list(status = 200L, texto = "event,node,start,end\n"))
  })
  res <- kobo_api_fetch_adjuntos_texto(
    c("/api/v2/assets/a/data/1/attachments/x/", "https://otro.example.org/robar/", "https://kf.kobotoolbox.org/api/v2/assets/a/data/2/attachments/y/",
      "http://kf.kobotoolbox.org/api/v2/sin-cifrar/", "https://kf.kobotoolbox.org:8443/otro-puerto/"),
    token = "tok", base_url = "https://kf.kobotoolbox.org"
  )
  expect_equal(pedidas, c("https://kf.kobotoolbox.org/api/v2/assets/a/data/1/attachments/x/", "https://kf.kobotoolbox.org/api/v2/assets/a/data/2/attachments/y/"))
  expect_equal(vapply(res, function(r) r$causa, character(1)), c("", "otro_servidor", "", "otro_servidor", "otro_servidor"))
})

test_that("Calidad usa la duración activa, recupera las apartadas y dice de dónde sale cada duración", {
  data <- data.frame(`_uuid` = c("u-1", "u-2", "u-3", "u-4"), `_id` = 1:4,
    `_pulso_auditoria_estado` = c("calculada", "calculada", "sin_auditoria", "ilegible"),
    `_pulso_duracion_activa_s` = c(420, 180, NA, NA),
    `_pulso_duracion_pausas_s` = c(10800, 0, NA, NA),
    `_pulso_duracion_pausas_n` = c(1L, 0L, NA, NA),
    `_pulso_duracion_secciones` = c('[{"s":"datos","t":60},{"s":"opinion","t":150}]', '[{"s":"datos","t":30},{"s":"opinion","t":120}]', "", ""),
    check.names = FALSE, stringsAsFactors = FALSE)
  tabla <- .monitoreo_duracion_auditoria_tabla(data)
  cortes <- .monitoreo_calidad_duracion_cortes(list())
  # Fin menos inicio: la primera (7 min activos) queda en 3 h 03 min (apartada); la tercera, sin auditoría, en 9 min.
  inicio_fin <- c(11034, 200, 540, 8000)
  # Las filas de Calidad llegan en otro orden que la base: se cruza por ID, no por posición.
  orden <- c(3, 1, 4, 2)
  bloques <- .monitoreo_calidad_duracion_blocks(inicio_fin[orden], rep("enc07", 4), paste0("C", orden), rep("2026-12-04", 4),
    c("u-1", "u-2", "u-3", "u-4")[orden], cortes, auditoria = tabla)
  por_id <- setNames(bloques, vapply(bloques, function(b) b$id, character(1)))
  resumen <- por_id$calidad_duracion_resumen$rows
  resumen <- if (is.data.frame(resumen)) resumen else as.data.frame(do.call(rbind, lapply(resumen, as.data.frame, check.names = FALSE)), check.names = FALSE)
  expect_equal(resumen$`Con auditoría`, 2)
  expect_equal(resumen$`Con auditoría en escala`, 2)
  expect_equal(resumen$`Recuperadas por auditoría`, 1)
  expect_equal(resumen$`Auditoría ilegible`, 1)
  # La ilegible se queda con fin menos inicio (8000 s > 2 h): sigue apartada.
  expect_equal(resumen$Apartadas, 1)
  expect_equal(resumen$Cortas, 1) # la de 180 s activos

  filas <- function(id) { r <- por_id[[id]]$rows; if (is.data.frame(r)) r else do.call(rbind, lapply(r, as.data.frame, check.names = FALSE)) }
  cortas <- filas("calidad_duracion_cortas")
  expect_equal(cortas$Caso, "C2")
  expect_equal(cortas$Origen, "Auditoría")
  expect_equal(cortas$`Inicio y fin segundos`, 200)
  recuperadas <- filas("calidad_duracion_recuperadas")
  expect_equal(recuperadas$Caso, "C1")
  expect_equal(recuperadas$`Duración segundos`, 420)
  expect_equal(recuperadas$`Pausas segundos`, 10800)
  apartadas <- filas("calidad_duracion_apartadas")
  expect_equal(apartadas$Caso, "C4")
  expect_equal(apartadas$Origen, "Inicio y fin")
  secciones <- filas("calidad_duracion_secciones")
  expect_equal(secciones$`Sección`, c("datos", "opinion"))
  expect_equal(secciones$Encuestas, c(2L, 2L))
  expect_equal(secciones$`Mediana minutos`, c(0.75, 2.25))
  expect_equal(sum(secciones$`% del tiempo`), 100)
})

test_that("sin auditoría Calidad publica los mismos cinco bloques de siempre", {
  bloques <- .monitoreo_calidad_duracion_blocks(c(100, 400, 9000), c("a", "b", "c"), c("1", "2", "3"), rep("", 3), c("x", "y", "z"),
    .monitoreo_calidad_duracion_cortes(list()))
  expect_equal(vapply(bloques, function(b) b$id, character(1)),
    c("calidad_duracion_resumen", "calidad_duracion_distribucion", "calidad_duracion_responsable", "calidad_duracion_cortas", "calidad_duracion_apartadas"))
})
