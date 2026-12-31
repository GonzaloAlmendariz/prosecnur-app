# La base de barrido llena con la selección de Cálculo de muestra (collection_barrido_base.R): una fila por
# titular y por caso de respaldo, el encabezado de la plantilla, responsables del reparto por cuota y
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
                        seleccionar = TRUE, reservas = 10L, base = .mbb_marco_prueba(), componentes = 1L) {
  sid <- session_create()
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(list(Contactos = base), path)
  meta <- save_upload(sid, "data", "contactos.xlsx", readBin(path, "raw", file.size(path)))
  datos <- .cm_general_leer_marco(sid, meta$file_id, "")
  comp <- function(i) calc_muestra_normalize_componente(list(
    actor = sprintf("Usuarios %d", i), actor_id = sprintf("usuarios_%d", i), actor_categoria = "otros", canal_recojo = "telefonico",
    tecnica = "prob_estratificado", origen_tamano = "meta_contractual",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L, estado = "no_definido"),
    meta = list(tipo = "contractual", valor = 60L),
    parametros = list(z = 1.96, p = 0.5, e = 0.05, deff = 1, oversample_pct = 0, tasa_respuesta = 0.5,
                      tasa_contacto = 1, tasa_elegibilidad = 1, n_minimo_estrato = 10L, asignacion = "proporcional")))
  estudio <- calc_muestra_normalize_estudio(list(modo_trabajo = "diseno_validado", macro_familia = "estudio_propio",
                                                 componentes = lapply(seq_len(componentes), comp),
                                                 workspace = .cm_workspace_para_familia("estudio_propio")))
  estado <- NULL
  for (k in seq_along(estudio$componentes)) {
    cid <- estudio$componentes[[k]]$id
    dec <- calc_muestra_general_declarar_marco(estudio, estado, cid, datos, file_id = meta$file_id, hoja = "",
                                              columnas = list(id = "Código de usuario", estrato = "Región"))
    estudio <- dec$estudio
    estudio$componentes[[k]]$resultado <- calc_muestra_calcular_componente(estudio$componentes[[k]])
    estado <- dec$estado
    if (seleccionar) {
      estado <- calc_muestra_general_seleccionar(estudio, estado, cid, datos, metodo = "mas", semilla = 10L + k,
                                                 reservas_por_estrato = reservas)$estado
    }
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
  expect_identical(b$Origen, ifelse(estado == "titular", "Muestra", "Respaldo"))
  expect_true(all(diff(b$Origen == "Respaldo") >= 0))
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

test_that("sin asignación guardada, todos los responsables atienden la única cuota y el reparto es estable", {
  sid <- .mbb_sesion(responsables = sprintf("Operador %d", 1:7)); on.exit(session_delete(sid), add = TRUE)
  r <- collection_telefonica_base_barrido(sid)
  b <- .mbb_leer(sid, r)
  m <- b[b$Origen == "Muestra", ]
  tabla <- table(factor(m$Responsable, levels = sprintf("Operador %d", 1:7)))
  expect_lte(diff(range(tabla)), 1L)
  expect_identical(r$reparto$cuotas, list(list(valor = "Todos los casos", casos = nrow(m))))
  # La misma selección y la misma semilla (la de la selección, sin asignación guardada) dan el mismo reparto.
  b2 <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b2$Responsable, b$Responsable)
  control <- .mbb_leer(sid, r, "Control", colNames = FALSE)
  control <- stats::setNames(control[[2]], control[[1]])
  expect_identical(unname(control[["reparto_semilla"]]), "11")
  expect_true(unname(control[["reparto_variable_cuota"]]) %in% c(NA_character_, ""))  # sin variable de cuota
})

# Cuenta Responsable por cuota en la hoja Barrido, leída con openxlsx, en la forma de `reparto$por_operador`.
.mbb_conteo_hoja <- function(b, variable) {
  m <- b[b$Origen == "Muestra" & !is.na(b$Responsable), ]
  lapply(split(m[[variable]], m$Responsable), function(v) as.list(table(v)))
}

test_that("Responsable sale del reparto por cuota: cargas, cuota sin operadores, semilla y respaldo sin Responsable", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, asignacion = list(
    variable_cuota = "Región", semilla = 20261201,
    operadores_por_cuota = list(Lima = list("Operador 1", "Operador 2", "Operador 3"), Norte = list("Operador 3", "Operador 4")),
    carga = list(`Operador 2` = 0.5, `Operador 4` = 2)))
  g <- collection_telefonica_config_get(sid)
  expect_true(g$reparto$disponible)
  expect_identical(g$reparto$sin_operadores, list("Sur"))
  r <- collection_telefonica_base_barrido(sid)
  expect_identical(r$reparto, g$reparto)
  b <- .mbb_leer(sid, r)
  # Lo que dice el GET es lo que trae la hoja, operador por operador y cuota por cuota.
  hoja <- .mbb_conteo_hoja(b, "Región")
  for (o in g$reparto$por_operador) {
    if (!o$total) { expect_null(hoja[[o$operador]], info = o$operador); next }
    expect_identical(lapply(hoja[[o$operador]], as.integer)[names(o$casos)], o$casos, info = o$operador)
  }
  # La cuota del GET es la de la hoja: los casos de muestra por región del marco.
  m <- b[b$Origen == "Muestra", ]
  por_region <- table(m$Región)
  expect_identical(vapply(g$reparto$cuotas, function(q) q$casos, 1L), as.integer(por_region[vapply(g$reparto$cuotas, function(q) q$valor, "")]))
  # Sur no tiene operadores: sus casos de muestra quedan sin Responsable y se cuentan.
  expect_true(all(is.na(m$Responsable[m$Región == "Sur"])))
  expect_identical(g$reparto$sin_asignar, sum(m$Región == "Sur"))
  # Carga 2.0 contra 1.0 en Norte, y 0.5 contra 1.0 en Lima.
  n_norte <- sum(m$Región == "Norte")
  norte <- table(m$Responsable[m$Región == "Norte"])
  expect_identical(as.integer(norte[["Operador 4"]]), as.integer(round(n_norte * 2 / 3)))
  # El respaldo va sin Responsable.
  expect_true(all(is.na(b$Responsable[b$Origen == "Respaldo"])))
  control <- .mbb_leer(sid, r, "Control", colNames = FALSE)
  control <- stats::setNames(control[[2]], control[[1]])
  expect_identical(unname(control[["reparto_variable_cuota"]]), "Región")
  expect_identical(unname(control[["reparto_semilla"]]), "20261201")
  # Otra semilla: mismas cantidades, otros casos.
  collection_telefonica_config_put(sid, asignacion = list(
    variable_cuota = "Región", semilla = 20261202,
    operadores_por_cuota = list(Lima = list("Operador 1", "Operador 2", "Operador 3"), Norte = list("Operador 3", "Operador 4")),
    carga = list(`Operador 2` = 0.5, `Operador 4` = 2)))
  r2 <- collection_telefonica_base_barrido(sid)
  expect_identical(r2$reparto$por_operador, r$reparto$por_operador)
  b2 <- .mbb_leer(sid, r2)
  expect_false(identical(b2$Responsable[match(b$`Código de usuario`, b2$`Código de usuario`)], b$Responsable))
})

test_that("una variable de cuota que el marco no tiene se dice en el reparto y frena la base", {
  sid <- .mbb_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, estratos = list("Región", "Sexo", "Distrito"))
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Distrito"))
  g <- collection_telefonica_config_get(sid)
  expect_false(g$reparto$disponible)
  expect_match(g$reparto$causa, "Falta la columna \"Distrito\"")
  expect_identical(.mbb_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE")
})

test_that("un valor de cuota con espacios en el marco cae en la cuota recortada", {
  base <- .mbb_marco_prueba()
  base$Región[base$Región == "Lima"][c(TRUE, FALSE)] <- "Lima "
  base$Sexo[base$Sexo == "Mujer"][c(TRUE, FALSE)] <- " Mujer  "
  sid <- .mbb_sesion(base = base); on.exit(session_delete(sid), add = TRUE)
  for (v in c("Región", "Sexo")) {
    valor <- if (identical(v, "Región")) "Lima" else "Mujer"
    ops <- stats::setNames(list(list("Operador 1", "Operador 2")), valor)
    collection_telefonica_config_put(sid, asignacion = list(variable_cuota = v, operadores_por_cuota = ops))
    g <- collection_telefonica_config_get(sid)
    valores <- vapply(g$reparto$cuotas, function(q) q$valor, "")
    expect_false(any(valores != trimws(valores)), info = v)
    expect_identical(sum(valores == valor), 1L, info = v)
    m <- .mbb_leer(sid, collection_telefonica_base_barrido(sid))
    m <- m[m$Origen == "Muestra", ]
    asignados <- m[[v]][!is.na(m$Responsable)]
    expect_true(length(asignados) > 0L, info = v)
    expect_true(all(trimws(asignados) == valor), info = v)
    expect_identical(sum(trimws(m[[v]]) == valor), length(asignados), info = v)
  }
})

test_that("con dos selecciones telefónicas, el reparto dice la causa y con el componente coincide con la base", {
  sid <- .mbb_sesion(componentes = 2L); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.mbb_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_SELECCION_AMBIGUA")
  g <- collection_telefonica_config_get(sid)
  expect_false(g$reparto$disponible)
  expect_match(g$reparto$causa, "más de una selección")
  cid <- session_get(sid)$calc_muestra_estudio$componentes[[2]]$id
  g2 <- collection_telefonica_config_get(sid, componente_id = cid)
  expect_true(g2$reparto$disponible)
  r <- collection_telefonica_base_barrido(sid, componente_id = cid)
  expect_identical(r$componente_id, cid)
  expect_identical(r$reparto, g2$reparto)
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
  expect_match(res$motivo, "sube la base del cliente en Preparación › Casos o corre la selección de Cálculo de muestra")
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
