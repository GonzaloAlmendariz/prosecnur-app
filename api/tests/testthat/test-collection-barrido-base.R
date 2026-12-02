# La base de barrido llena con la selección de Cálculo de muestra (collection_barrido_base.R): una fila por
# titular y por caso de respaldo, el encabezado de la plantilla, responsables balanceados por estrato y
# errores con código cuando falta la selección o una columna del marco.

.mbb_marco_prueba <- function(n = 240L) {
  set.seed(7L)
  data.frame(
    `Código de usuario` = sprintf("U-%04d", seq_len(n)),
    Nombre = paste("Persona", seq_len(n)),
    `Teléfono 1` = sprintf("900 %03d %03d", seq_len(n) %/% 1000L, seq_len(n) %% 1000L),
    `Teléfono 2` = ifelse(seq_len(n) %% 3L == 0L, sprintf("901 000 %03d", seq_len(n) %% 1000L), ""),
    Región = rep(c("Lima", "Norte", "Sur"), c(120L, 80L, 40L))[sample.int(n)],
    Sexo = sample(c("Mujer", "Hombre"), n, replace = TRUE),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

# Sesión con la selección de Cálculo (marco disponible, estratificado por región) y la campaña telefónica.
.mbb_sesion <- function(responsables = sprintf("Operador %d", 1:4), telefonos = 2L, reemplazo = TRUE,
                        seleccionar = TRUE, reservas = 10L) {
  sid <- session_create()
  base <- .mbb_marco_prueba()
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(list(Contactos = base), path)
  meta <- save_upload(sid, "data", "contactos.xlsx", readBin(path, "raw", file.size(path)))
  datos <- .cm_general_leer_marco(sid, meta$file_id, "")
  comp <- calc_muestra_normalize_componente(list(
    actor = "Usuarios", actor_id = "usuarios", actor_categoria = "otros", canal_recojo = "telefonico",
    tecnica = "prob_estratificado", origen_tamano = "meta_contractual",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L, estado = "no_definido"),
    meta = list(tipo = "contractual", valor = 60L),
    parametros = list(z = 1.96, p = 0.5, e = 0.05, deff = 1, oversample_pct = 0, tasa_respuesta = 0.5,
                      tasa_contacto = 1, tasa_elegibilidad = 1, n_minimo_estrato = 10L, asignacion = "proporcional")))
  estudio <- calc_muestra_normalize_estudio(list(modo_trabajo = "diseno_validado", macro_familia = "estudio_propio",
                                                 componentes = list(comp), workspace = .cm_workspace_para_familia("estudio_propio")))
  cid <- estudio$componentes[[1]]$id
  dec <- calc_muestra_general_declarar_marco(estudio, NULL, cid, datos, file_id = meta$file_id, hoja = "",
                                            columnas = list(id = "Código de usuario", estrato = "Región"))
  estudio <- dec$estudio
  estudio$componentes[[1]]$resultado <- calc_muestra_calcular_componente(estudio$componentes[[1]])
  estado <- dec$estado
  if (seleccionar) {
    estado <- calc_muestra_general_seleccionar(estudio, estado, cid, datos, metodo = "mas", semilla = 11L,
                                               reservas_por_estrato = reservas)$estado
  }
  session_set(sid, "calc_muestra_estudio", estudio)
  session_set(sid, "calc_muestra_general", estado)
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código de usuario", estratos = list("Región", "Sexo"), telefonos = telefonos,
                                   reemplazo = reemplazo, responsables = as.list(responsables), expected_revision = 0L)
  sid
}

.mbb_leer <- function(sid, r, hoja = "Barrido", colNames = TRUE) {
  force(r)  # registrar antes de leer el file store
  openxlsx::read.xlsx(session_get(sid)$files[[r$file_id]]$path, sheet = hoja, colNames = colNames, check.names = FALSE, sep.names = " ")
}

.mbb_codigo <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

test_that("una fila por titular y por caso de respaldo, con llaves únicas y la identidad del marco", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  corrida <- session_get(sid)$calc_muestra_general$corridas[[1]]
  r <- collection_telefonica_base_barrido(sid)
  b <- .mbb_leer(sid, r)
  expect_identical(nrow(b), as.integer(corrida$corrida$n_titulares + corrida$corrida$n_reservas))
  expect_identical(r$casos, nrow(b))
  expect_false(anyDuplicated(b[["Código de usuario"]]) > 0L)
  expect_setequal(b[["Código de usuario"]], corrida$unidades$id)
  expect_identical(b[["Cod pulso"]], as.numeric(seq_len(nrow(b))))
  # La identidad sale del marco cruzado por id, no por posición.
  marco <- .mbb_marco_prueba()
  fila <- match(b[["Código de usuario"]], marco[["Código de usuario"]])
  expect_identical(b$Región, marco$Región[fila])
  expect_identical(b[["Teléfono 1"]], marco[["Teléfono 1"]][fila])
  expect_identical(b$Nombre, marco$Nombre[fila])
  # Origen: la muestra primero y el respaldo al final; la cola de campo vacía.
  estado <- corrida$unidades$estado[match(b[["Código de usuario"]], corrida$unidades$id)]
  expect_identical(b$Origen, ifelse(estado == "titular", "Muestra", "Backup"))
  expect_true(all(diff(b$Origen == "Backup") >= 0))
  for (c in c("Status", "Intentos", "Fecha", "Observación")) expect_true(all(is.na(b[[c]])), info = c)
  expect_false("Teléfono de la encuesta" %in% names(b))  # apagada por defecto (ADR 0155 §4)
})

test_that("cada titular lleva un responsable de la config y el respaldo va sin responsable", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  b <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  muestra <- b$Origen == "Muestra"
  expect_true(all(b$Responsable[muestra] %in% sprintf("Operador %d", 1:4)))
  expect_true(all(is.na(b$Responsable[!muestra])))
  expect_gt(sum(!muestra), 0L)
})

test_that("dentro de cada estrato la diferencia entre responsables es de a lo sumo un caso, y es estable", {
  sid <- .mbb_sesion(responsables = sprintf("Operador %d", 1:7)); on.exit(session_delete(sid), add = TRUE)
  b <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  m <- b[b$Origen == "Muestra", ]
  tabla <- table(factor(m$Responsable, levels = sprintf("Operador %d", 1:7)), m$Región)
  for (e in colnames(tabla)) expect_lte(diff(range(tabla[, e])), 1L, label = e)
  expect_lte(diff(range(rowSums(tabla))), 1L)
  # La misma selección da el mismo reparto.
  b2 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b2$Responsable, b$Responsable)
})

test_that("las columnas son las de la plantilla, en el mismo orden", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  base <- collection_telefonica_base_barrido(sid)
  plantilla <- collection_telefonica_plantilla(sid)
  expect_identical(names(.mbb_leer(sid, base)), names(.mbb_leer(sid, plantilla)))
  expect_identical(unlist(base$columnas), unlist(plantilla$columnas))
  wb <- openxlsx::loadWorkbook(session_get(sid)$files[[base$file_id]]$path)
  expect_identical(names(wb), c("Barrido", "Información", "Incidencias", "Listas", "Control"))
  expect_identical(unname(openxlsx::sheetVisibility(wb)), c("visible", "visible", "visible", "hidden", "hidden"))
  # La hoja Información de la base es la misma de la plantilla.
  expect_identical(.mbb_leer(sid, base, "Información"), .mbb_leer(sid, plantilla, "Información"))
  control <- .mbb_leer(sid, base, "Control", colNames = FALSE)
  control <- stats::setNames(control[[2]], control[[1]])
  expect_identical(unname(control[["plantilla"]]), COLLECTION_BARRIDO_PLANTILLA_VERSION)
  expect_identical(unname(control[["semilla"]]), "11")
  expect_identical(unname(control[["ordenar_por"]]), "codigo")
})

test_that("las filas salen en el orden de la campaña: por código, por responsable o por un estrato", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  b0 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b0[["Cod pulso"]], as.numeric(seq_len(nrow(b0))))
  collection_telefonica_config_put(sid, opciones = list(ordenar_por = "responsable"))
  b1 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  # Cada caso conserva su Cod pulso: ordenar no renumera.
  expect_identical(b1[["Código de usuario"]][order(b1[["Cod pulso"]])], b0[["Código de usuario"]])
  resp <- b1$Responsable
  con <- !is.na(resp)
  expect_true(all(diff(con) <= 0))  # el respaldo, sin responsable, al final
  expect_identical(resp[con], sort(resp[con], method = "radix"))
  for (r in unique(resp[con])) expect_false(is.unsorted(b1[["Cod pulso"]][con & resp == r]), info = r)
  collection_telefonica_config_put(sid, opciones = list(ordenar_por = "Sexo"))
  b2 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b2$Sexo, sort(b2$Sexo, method = "radix"))
  for (x in unique(b2$Sexo)) expect_false(is.unsorted(b2[["Cod pulso"]][b2$Sexo == x]), info = x)
  # El estrato por el que se ordena puede estar fuera de la hoja: el orden se toma igual del marco.
  g <- collection_telefonica_config_get(sid)
  collection_telefonica_config_put(sid, columnas = lapply(g$columnas, function(c) list(nombre = c$nombre, incluida = !identical(c$nombre, "Sexo"))))
  b3 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_false("Sexo" %in% names(b3))
  expect_identical(b3[["Cod pulso"]], b2[["Cod pulso"]])
})

test_that("un teléfono fuera de la hoja no se exige en el marco", {
  sid <- .mbb_sesion(telefonos = 3L); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_config_get(sid)
  collection_telefonica_config_put(sid, columnas = lapply(g$columnas, function(c) list(nombre = c$nombre, incluida = !identical(c$nombre, "Teléfono 3"))))
  b <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_false("Teléfono 3" %in% names(b))
  expect_true("Teléfono 2" %in% names(b))
})

test_that("se registra como entregable de Material de campo con el nombre del ADR 0133", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_telefonica_base_barrido(sid)
  meta <- session_get(sid)$files[[r$file_id]]
  expect_identical(meta$kind, "base_barrido")
  expect_identical(meta$modulo, "Material de campo")
  expect_match(r$filename, "_Base_de_barrido_[0-9]{2}_[0-9]{2}_[0-9]{2}\\.xlsx$")
  expect_gt(r$size, 0L)
  expect_true(all(c("modulo", "rotulo", "guardado_en", "aviso_guardado") %in% names(r)))
  expect_null(session_get(sid)$material_telefonica_base)
})

test_that("sin selección de Cálculo, error E_COLLECTION_BARRIDO_SIN_SELECCION y el resumen lo dice", {
  sid <- .mbb_sesion(seleccionar = FALSE); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mbb_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_SIN_SELECCION")
  res <- collection_telefonica_base_barrido_resumen(sid)
  expect_false(res$disponible)
  expect_match(res$motivo, "Falta la selección de Cálculo de muestra")
})

test_that("una columna de teléfono que el marco no tiene es error con la columna faltante", {
  sid <- .mbb_sesion(telefonos = 3L); on.exit(session_delete(sid), add = TRUE)
  e <- tryCatch(collection_telefonica_base_barrido(sid), api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE")
  expect_identical(unlist(e$details$faltantes), "Teléfono 3")
  expect_match(conditionMessage(e), "Teléfono 3", fixed = TRUE)
})

test_that("sin reemplazo van sólo los titulares y la respuesta cuenta el respaldo que quedó fuera", {
  sid <- .mbb_sesion(reemplazo = FALSE); on.exit(session_delete(sid), add = TRUE)
  corrida <- session_get(sid)$calc_muestra_general$corridas[[1]]
  r <- collection_telefonica_base_barrido(sid)
  b <- .mbb_leer(sid, r)
  expect_identical(nrow(b), as.integer(corrida$corrida$n_titulares))
  expect_false("Origen" %in% names(b))
  expect_identical(r$respaldo_fuera, as.integer(corrida$corrida$n_reservas))
})

test_that("HTTP: el resumen dice cuántos casos salen y el POST devuelve el archivo", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_recopiladores(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  g <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/telefonica/base-barrido")
  expect_identical(g$status, 200L)
  expect_true(isTRUE(unlist(g$body$disponible)))
  expect_identical(as.integer(unlist(g$body$responsables)), 4L)
  p <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/telefonica/base-barrido", body = .hre_json(list(id = "telefonica.principal")))
  expect_identical(p$status, 200L)
  expect_true(nzchar(unlist(p$body$file_id)))
  expect_identical(as.integer(unlist(p$body$casos)), as.integer(unlist(g$body$casos)))
})
