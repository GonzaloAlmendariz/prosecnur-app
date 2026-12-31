# El reparto en uso de la campaña telefónica (collection_telefonica_reparto_vigente.R): un cambio mueve lo necesario, los
# casos con llamadas conservan a su operador y se puede volver al anterior hasta descargar la base.

.trv_ops <- c("Ana", "Bruno", "Carla", "Diego")
.trv_casos <- function(n = 358L) data.frame(id = sprintf("L-%03d", seq_len(n)), cuota = "Lima", stringsAsFactors = FALSE)
.trv_cfg <- function(ops = .trv_ops, carga = list(), semilla = 7L) {
  list(responsables = as.list(ops),
       asignacion = list(variable_cuota = "Región", semilla = semilla, operadores_por_cuota = list(Lima = as.list(ops)), carga = carga))
}
.trv_uso <- function(casos = .trv_casos(), cfg = .trv_cfg(), llamados = character(0)) {
  r <- .mbr_repartir(casos, cfg$asignacion$operadores_por_cuota, cfg$asignacion$carga, cfg$asignacion$semilla)
  cfg$reparto_vigente <- data.frame(id = r$ids, responsable = r$responsable, stringsAsFactors = FALSE)
  cfg$llamadas <- data.frame(id = llamados, stringsAsFactors = FALSE)
  cfg
}
.trv_cambian <- function(antes, r) sum(antes$reparto_vigente$responsable != r$responsable)

test_that("si sale un operador solo cambian sus casos", {
  antes <- .trv_uso()
  suyos <- sum(antes$reparto_vigente$responsable == "Carla")
  r <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(setdiff(.trv_ops, "Carla")))
  expect_identical(.trv_cambian(antes, r), suyos)
  expect_lte(diff(range(r$cantidades$Lima)), 1L)
  expect_identical(r$sin_asignar, 0L)
})

test_that("si entra un operador cambian solo los casos que recibe", {
  antes <- .trv_uso()
  r <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(c(.trv_ops, "Elena")))
  expect_identical(.trv_cambian(antes, r), r$cantidades$Lima[["Elena"]])
  expect_true(r$cantidades$Lima[["Elena"]] %in% 71:72)
})

test_that("un caso con llamadas no deja a un operador que sigue, aunque la carga no se iguale", {
  uso <- .trv_uso()
  de_ana <- uso$reparto_vigente$id[uso$reparto_vigente$responsable == "Ana"]
  antes <- .trv_uso(llamados = de_ana)
  r <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(c(.trv_ops, "Elena")))
  expect_identical(r$cantidades$Lima[["Ana"]], length(de_ana))
  # Lo que Ana conserva de más lo reparten los otros cuatro por igual.
  expect_lte(diff(range(r$cantidades$Lima[c("Bruno", "Carla", "Diego", "Elena")])), 1L)
  expect_identical(sum(r$cantidades$Lima), 358L)
  # Quien sale de la campaña sí entrega los suyos, con llamadas o sin ellas.
  sale <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(setdiff(.trv_ops, "Ana")))
  expect_false("Ana" %in% sale$responsable)
  # Y si solo deja de atender la cuota, conserva los que ya llamó.
  otra <- .trv_cfg(); otra$asignacion$operadores_por_cuota$Lima <- list("Bruno", "Carla", "Diego")
  expect_identical(.mtrv_siguiente(.trv_casos(), antes, otra)$cantidades$Lima[["Ana"]], length(de_ana))
})

test_that("un caso retirado de la base no mueve a los demás y uno nuevo va a quien tiene menos", {
  antes <- .trv_uso()
  menos <- .trv_casos()[-10, ]
  cfg <- .trv_cfg(); cfg$reparto_vigente <- antes$reparto_vigente
  r <- .mbb_repartir(menos, cfg)
  expect_identical(r$responsable, antes$reparto_vigente$responsable[-10])
  mas <- rbind(menos, data.frame(id = "L-999", cuota = "Lima"))
  dueno <- antes$reparto_vigente$responsable[[10]]
  r <- .mbb_repartir(mas, cfg)
  expect_lte(diff(range(r$cantidades$Lima)), 1L)
  expect_identical(r$responsable[seq_len(357)], antes$reparto_vigente$responsable[-10])
})

test_that("con otra semilla se reparten al azar solo los casos sin llamadas", {
  llamados <- sprintf("L-%03d", 1:200)
  antes <- .trv_uso(llamados = llamados)
  r <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(semilla = 8L))
  mismos <- antes$reparto_vigente$responsable == r$responsable
  expect_true(all(mismos[1:200]))
  expect_gt(sum(!mismos), 60L)
})

test_that("cambiar una carga mueve solo la diferencia", {
  antes <- .trv_uso()
  r <- .mtrv_siguiente(.trv_casos(), antes, .trv_cfg(carga = list(Ana = 0.5)))
  expect_identical(unname(r$cantidades$Lima[["Ana"]]), 51L)
  expect_identical(.trv_cambian(antes, r), sum(antes$reparto_vigente$responsable == "Ana") - 51L)
})

.trv_sesion <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código", estratos = list("Región"), telefonos = 1L,
                                   responsables = as.list(.trv_ops), expected_revision = 0L)
  df <- data.frame(Código = sprintf("C-%03d", 1:40), Nombre = "Sintético", `Teléfono 1` = sprintf("987%06d", 1:40),
                   Región = "Lima", check.names = FALSE, stringsAsFactors = FALSE)
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(df, path)
  collection_telefonica_base_cliente_subir(sid, file_id = save_upload(sid, "telefonica_base_cliente", "b.xlsx", readBin(path, "raw", file.size(path)))$file_id)
  sid
}
.trv_totales <- function(g) vapply(g$reparto$por_operador, `[[`, 0L, "total")

test_that("descargar la base deja el reparto en uso; el cambio se ve antes, se guarda y se puede deshacer", {
  sid <- .trv_sesion(); on.exit(session_delete(sid), add = TRUE)
  tres <- as.list(setdiff(.trv_ops, "Carla"))
  codigo <- function(e) tryCatch({ force(e); NA_character_ }, api_error = function(x) x$code)
  expect_identical(collection_telefonica_config_get(sid)$reparto_en_uso, list(desde = "", se_puede_volver = FALSE))
  expect_identical(codigo(collection_telefonica_reparto_previa(sid, responsables = tres)), "E_COLLECTION_TELEFONICA_SIN_REPARTO")

  collection_telefonica_base_barrido(sid)
  antes <- collection_telefonica_config_get(sid)
  expect_true(nzchar(antes$reparto_en_uso$desde))
  p <- collection_telefonica_reparto_previa(sid, responsables = tres)
  expect_identical(p$cambian, 10L)
  carla <- Find(function(o) o$operador == "Carla", p$por_operador)
  expect_identical(carla[c("sigue", "actuales", "entrega", "recibe", "nuevos")],
                   list(sigue = FALSE, actuales = 10L, entrega = 10L, recibe = 0L, nuevos = 0L))
  expect_true(all(vapply(p$casos, function(x) x$de == "Carla", NA)))
  # La vista previa no guarda nada.
  expect_identical(collection_telefonica_config_get(sid), antes)

  vigente <- function() session_get(sid)$material_telefonica_reparto[["telefonica.principal"]]
  d <- collection_telefonica_config_put(sid, responsables = tres, expected_revision = antes$revision)
  expect_true(d$reparto_en_uso$se_puede_volver)
  a <- stats::setNames(vigente()$responsable, vigente()$ids)
  for (x in p$casos) expect_identical(a[[x$caso]], x$a)
  v <- collection_telefonica_reparto_volver(sid, expected_revision = d$revision)
  expect_identical(.trv_totales(v), .trv_totales(antes))
  expect_identical(unlist(v$responsables), .trv_ops)
  expect_false(v$reparto_en_uso$se_puede_volver)

  # Descargada la base con el reparto nuevo, ya no se vuelve al anterior.
  collection_telefonica_config_put(sid, responsables = tres, expected_revision = v$revision)
  collection_telefonica_base_barrido(sid)
  expect_identical(codigo(collection_telefonica_reparto_volver(sid)), "E_COLLECTION_TELEFONICA_SIN_REPARTO")
})

test_that("sin base descargada, el reparto en uso es el de la hoja de llamadas con sus intentos", {
  sid <- .trv_sesion(); on.exit(session_delete(sid), add = TRUE)
  hoja <- data.frame(id = sprintf("C-%03d", 1:40), responsable = rep(c("ana", "Bruno", "Carla", "Diego"), 10),
                     llamado = rep(c(TRUE, FALSE), 20), intentos = rep(c(3L, 0L), 20), status = rep(c("No contesta", ""), 20),
                     stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_hoja = function(...) hoja)
  # Carla tiene 10 casos y todos con llamadas: al salir los entrega con su historia a la vista.
  p <- collection_telefonica_reparto_previa(sid, responsables = as.list(setdiff(.trv_ops, "Carla")))
  expect_identical(c(p$cambian, p$con_llamadas), c(10L, 10L))
  expect_identical(p$casos[[1]][c("caso", "de", "intentos", "status")], list(caso = "C-003", de = "Carla", intentos = 3L, status = "No contesta"))
  # Si entra alguien, Ana y Carla conservan los suyos porque ya los llamaron.
  asig <- collection_telefonica_config_get(sid)$asignacion
  p <- collection_telefonica_reparto_previa(sid, asignacion = asig, responsables = as.list(c(.trv_ops, "Elena")))
  por <- stats::setNames(lapply(p$por_operador, `[[`, "nuevos"), vapply(p$por_operador, `[[`, "", "operador"))
  expect_identical(por$Ana, 10L); expect_identical(por$Carla, 10L)
  expect_identical(p$con_llamadas, 0L)
  expect_true(por$Elena %in% 6:7)
})

test_that("las llamadas de la hoja salen de Intentos o del Status", {
  d <- data.frame(Código = c("A", "B", "C", "D"), Responsable = "Ana", Intentos = c("2", "", "0", NA),
                  Status = c("No contesta", "Rechazo", "No barrido", NA), check.names = FALSE, stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.monitoreo_report_role_mask = function(data, ...) rep(TRUE, nrow(data)))
  h <- .mtca_hoja(d, "", list(llave = "Código"))
  expect_identical(h$llamado, c(TRUE, TRUE, FALSE, FALSE))
  expect_identical(h$intentos, c(2L, 0L, 0L, 0L))
})

test_that("renombrar a un operador conserva sus casos, sus cuotas y su carga", {
  sid <- .trv_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Región", operadores_por_cuota = list(Lima = as.list(.trv_ops)),
                                                          carga = list(Ana = 2)))
  collection_telefonica_base_barrido(sid)
  vigente <- function() session_get(sid)$material_telefonica_reparto[["telefonica.principal"]]$responsable
  antes <- vigente()
  g <- collection_telefonica_config_put(sid, responsables = list("Ana Flores", "Bruno", "Carla", "Diego"))
  expect_identical(vigente(), ifelse(antes == "Ana", "Ana Flores", antes))
  expect_identical(g$asignacion$carga[["Ana Flores"]], 2)
  expect_identical(g$asignacion$operadores_por_cuota$Lima[[1]], "Ana Flores")
})

test_that("la diferencia con la hoja la reparte Material hasta que se toma el reparto de la hoja", {
  sid <- .trv_sesion(); on.exit(session_delete(sid), add = TRUE)
  asig <- list(variable_cuota = "Región", operadores_por_cuota = list(Lima = list("Ana", "Bruno")), carga = list())
  g <- collection_telefonica_config_put(sid, asignacion = asig)
  hoja <- data.frame(id = sprintf("C-%03d", 1:40), responsable = rep(c("Ana", "Diego"), each = 20), llamado = TRUE, intentos = 1L,
                     status = "No contesta", stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_hoja = function(...) hoja)
  # Diego no atiende la cuota en Material: Ana conserva sus 20 y los otros 20 van a Bruno.
  g <- collection_telefonica_config_get(sid)
  expect_identical(.trv_totales(g), c(20L, 20L, 0L, 0L))
  asig$operadores_por_cuota$Lima <- list("Ana", "Diego")
  d <- collection_telefonica_config_put(sid, asignacion = asig, reparto_de_la_hoja = TRUE, expected_revision = g$revision)
  v <- session_get(sid)$material_telefonica_reparto[["telefonica.principal"]]
  expect_identical(v$responsable[match(hoja$id, v$ids)], hoja$responsable)
  expect_identical(.trv_totales(collection_telefonica_reparto_volver(sid, expected_revision = d$revision)), c(20L, 20L, 0L, 0L))
})

test_that("con una diferencia pendiente frente a la hoja, retirar a alguien mueve solo sus casos", {
  sid <- .trv_sesion(); on.exit(session_delete(sid), add = TRUE)
  tres <- list("Ana", "Bruno", "Carla")
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Región", operadores_por_cuota = list(Lima = tres), carga = list()))
  hoja <- data.frame(id = sprintf("C-%03d", 1:40), responsable = rep(c("Ana", "Bruno", "Carla", "Diego"), 10), llamado = FALSE,
                     intentos = 0L, status = "", stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_hoja = function(...) hoja)
  p <- collection_telefonica_reparto_previa(sid, responsables = list("Ana", "Bruno", "Diego"))
  expect_true(all(vapply(p$casos, function(x) x$de == "Carla", NA)))
  expect_identical(p$cambian, Find(function(o) o$operador == "Carla", p$por_operador)$actuales)
})
