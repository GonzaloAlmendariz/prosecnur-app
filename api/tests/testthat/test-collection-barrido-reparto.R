# El reparto de los casos de muestra por cuota (collection_barrido_reparto.R, ADR 0155 §4, etapa 5): cantidades
# por mayor resto con la carga de cada operador, selección aleatoria con semilla dentro de la cuota, cuotas sin
# operadores a la vista y la configuración `asignacion` de la campaña telefónica con sus validaciones.

.mbr_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

# El caso del prototipo aprobado (v42): Lima 576 entre los operadores 1 a 6; Norte, Sur y Centro entre el 7 y el
# 10, con el 9 y el 10 en 0.5.
.mbr_prototipo <- function() {
  ops <- sprintf("Operador %d", 1:10)
  n <- c(Lima = 576L, Norte = 150L, Sur = 140L, Centro = 135L)
  casos <- data.frame(id = sprintf("U-%04d", seq_len(sum(n))), cuota = rep(names(n), n), stringsAsFactors = FALSE)
  # El orden de entrada no importa: el reparto ordena por id.
  casos <- casos[c(seq(2L, nrow(casos), 2L), seq(1L, nrow(casos), 2L)), ]
  list(casos = casos, ops = ops,
       por_cuota = list(Lima = ops[1:6], Norte = ops[7:10], Sur = ops[7:10], Centro = ops[7:10]),
       carga = stats::setNames(as.list(ifelse(seq_along(ops) >= 9L, 0.5, 1)), ops))
}

test_that("las cantidades salen por mayor resto con la carga de cada operador (caso del prototipo)", {
  x <- .mbr_prototipo()
  r <- .mbr_repartir(x$casos, x$por_cuota, x$carga, 20261201L)
  expect_identical(unname(r$cantidades$Lima), rep(96L, 6))
  expect_identical(unname(r$cantidades$Norte), c(50L, 50L, 25L, 25L))
  expect_identical(unname(r$cantidades$Sur), c(47L, 47L, 23L, 23L))
  expect_identical(unname(r$cantidades$Centro), c(45L, 45L, 23L, 22L))
  # La asignación caso a caso cumple esas cantidades, cuota por cuota.
  cuota <- x$casos$cuota[match(r$ids, x$casos$id)]
  for (q in names(r$cantidades)) {
    t <- table(factor(r$responsable[cuota == q], levels = names(r$cantidades[[q]])))
    expect_identical(as.integer(t), unname(r$cantidades[[q]]), info = q)
  }
  expect_identical(r$sin_asignar, 0L)
  expect_identical(r$cuotas$valor, c("Centro", "Lima", "Norte", "Sur"))
  expect_identical(r$cuotas$casos, c(135L, 576L, 150L, 140L))
})

test_that("con 2.0 un operador recibe el doble que uno con 1.0", {
  casos <- data.frame(id = sprintf("C%03d", 1:90), cuota = "Todos los casos", stringsAsFactors = FALSE)
  r <- .mbr_repartir(casos, list(`Todos los casos` = c("A", "B")), list(A = 2, B = 1), 7L)
  expect_identical(unname(r$cantidades[["Todos los casos"]]), c(60L, 30L))
})

test_that("un operador puede atender dos cuotas y recibe casos de las dos", {
  casos <- data.frame(id = sprintf("C%03d", 1:30), cuota = rep(c("Lima", "Norte"), c(20L, 10L)), stringsAsFactors = FALSE)
  r <- .mbr_repartir(casos, list(Lima = c("Ana", "Luis"), Norte = c("Luis", "Rosa")), list(), 3L)
  expect_identical(r$cantidades$Lima, c(Ana = 10L, Luis = 10L))
  expect_identical(r$cantidades$Norte, c(Luis = 5L, Rosa = 5L))
  expect_identical(sum(r$responsable == "Luis"), 15L)
  # Los casos de una cuota van sólo a los operadores de esa cuota.
  expect_false(any(r$responsable[casos$cuota[match(r$ids, casos$id)] == "Norte"] == "Ana"))
  p <- .mbr_publico(r, list(carga = list(Ana = 1, Luis = 1, Rosa = 1), operadores_por_cuota = list()), c("Ana", "Luis", "Rosa"))
  luis <- Find(function(o) identical(o$operador, "Luis"), p$por_operador)
  expect_identical(luis$casos, list(Lima = 10L, Norte = 5L))
  expect_identical(luis$total, 15L)
})

test_that("el caso extra del mayor resto va a quien lleva menos casos: con los mismos operadores en varias cuotas, el total queda parejo", {
  ops <- sprintf("Operador %d", 1:7)
  cuotas <- c("A", "B", "C", "D", "E")
  casos <- data.frame(id = sprintf("C%04d", seq_len(5L * 101L)), cuota = rep(cuotas, each = 101L), stringsAsFactors = FALSE)
  r <- .mbr_repartir(casos, stats::setNames(rep(list(ops), 5L), cuotas), list(), 11L)
  # Cada cuota sigue saliendo de la carga: 101 entre 7 es 14 para cada uno y 3 casos extra.
  for (q in cuotas) expect_identical(sort(unname(r$cantidades[[q]])), c(rep(14L, 4), rep(15L, 3)), info = q)
  total <- table(factor(r$responsable, levels = ops))
  expect_lte(diff(range(total)), 1L)
  expect_identical(sum(total), 505L)
  # Con cargas distintas, el desempate sólo actúa entre restos iguales: 2.0 sigue recibiendo el doble.
  r2 <- .mbr_repartir(casos[casos$cuota == "A", ], list(A = c("X", "Y")), list(X = 2, Y = 1), 11L)
  expect_identical(r2$cantidades$A, c(X = 67L, Y = 34L))
})

test_that("una cuota sin operadores deja sus casos sin Responsable y se nombra en sin_operadores", {
  casos <- data.frame(id = sprintf("C%03d", 1:30), cuota = rep(c("Lima", "Sur"), c(20L, 10L)), stringsAsFactors = FALSE)
  r <- .mbr_repartir(casos, list(Lima = c("Ana", "Luis")), list(), 3L)
  expect_identical(r$sin_operadores, "Sur")
  expect_identical(r$sin_asignar, 10L)
  expect_true(all(is.na(r$responsable[casos$cuota[match(r$ids, casos$id)] == "Sur"])))
  p <- .mbr_publico(r, list(carga = list(Ana = 1, Luis = 1, Rosa = 1), operadores_por_cuota = list(Lima = list("Ana"), Este = list("Rosa"))),
                    c("Ana", "Luis", "Rosa"))
  expect_identical(p$sin_operadores, list("Sur"))
  expect_identical(p$sin_asignar, 10L)
  # Una cuota marcada que la selección no tiene se dice, no se traga.
  expect_identical(p$cuotas_sin_casos, list("Este"))
  rosa <- Find(function(o) identical(o$operador, "Rosa"), p$por_operador)
  expect_identical(rosa$total, 0L)
  expect_identical(jsonlite::toJSON(rosa$casos, auto_unbox = TRUE), structure("{}", class = "json"))
})

test_that("misma semilla, misma asignación; otra semilla, mismas cantidades y otros casos", {
  x <- .mbr_prototipo()
  a <- .mbr_repartir(x$casos, x$por_cuota, x$carga, 20261201L)
  b <- .mbr_repartir(x$casos[rev(seq_len(nrow(x$casos))), ], x$por_cuota, x$carga, 20261201L)
  expect_identical(b$responsable[match(a$ids, b$ids)], a$responsable)
  c <- .mbr_repartir(x$casos, x$por_cuota, x$carga, 20261202L)
  expect_identical(c$cantidades, a$cantidades)
  expect_false(identical(c$responsable[match(a$ids, c$ids)], a$responsable))
  # Dentro de una cuota los casos no van en bloques por id: la selección es aleatoria.
  lima <- sort(a$ids[x$casos$cuota[match(a$ids, x$casos$id)] == "Lima"], method = "radix")
  primeros <- a$responsable[match(lima[1:96], a$ids)]
  expect_gt(length(unique(primeros)), 1L)
})

test_that("la carga va de 0.1 a 2.0 en pasos de 0.1", {
  expect_identical(.mbr_decimos(0.1), 1L)
  expect_identical(.mbr_decimos(2), 20L)
  expect_identical(.mbr_decimos(0.3), 3L)
  for (malo in list(0.05, 2.1, 1.25, 0, "uno", NULL, c(1, 2))) expect_true(is.na(.mbr_decimos(malo)), info = format(malo))
})

# ---- Configuración de la campaña ---------------------------------------------------------------------------

.mbr_sesion_campana <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, estratos = list("Región", "Sexo"), responsables = list("Ana Flores", "Luis Paz", "Rosa Quispe"),
                                   expected_revision = 0L)
  sid
}

test_that("la asignación se guarda entera y vuelve en el GET con la carga de cada responsable", {
  sid <- .mbr_sesion_campana(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_telefonica_config_put(sid, asignacion = list(
    variable_cuota = "Región", semilla = 42,
    operadores_por_cuota = list(Lima = list("Ana Flores", "Luis Paz"), Norte = list("Rosa Quispe")),
    carga = list(`Rosa Quispe` = 0.5)))
  a <- r$asignacion
  expect_identical(a$variable_cuota, "Región")
  expect_identical(a$semilla, 42L)
  expect_identical(a$operadores_por_cuota, list(Lima = list("Ana Flores", "Luis Paz"), Norte = list("Rosa Quispe")))
  expect_identical(a$carga, list(`Ana Flores` = 1, `Luis Paz` = 1, `Rosa Quispe` = 0.5))
  # Sin semilla en el PUT, la asignación se reemplaza y la semilla se conserva.
  r2 <- collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Sexo"))
  expect_identical(r2$asignacion$semilla, 42L)
  expect_identical(r2$asignacion$operadores_por_cuota, stats::setNames(list(), character(0)))
  expect_identical(r2$asignacion$carga$`Rosa Quispe`, 1)
  # Sin `asignacion`, el PUT no la toca.
  r3 <- collection_telefonica_config_put(sid, muestra = 10)
  expect_identical(r3$asignacion, r2$asignacion)
})

test_that("asignación inválida: variable que no es estrato, carga fuera de rango, operador ajeno o semilla no entera", {
  sid <- .mbr_sesion_campana(); on.exit(session_delete(sid), add = TRUE)
  invalida <- function(asig) .mbr_code(collection_telefonica_config_put(sid, asignacion = asig))
  expect_identical(invalida(list(variable_cuota = "Distrito")), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  for (malo in c(0.05, 2.1, 1.25)) {
    expect_identical(invalida(list(carga = list(`Ana Flores` = malo))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA", info = malo)
  }
  expect_identical(invalida(list(operadores_por_cuota = list(Lima = list("Pedro Ruiz")))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(invalida(list(carga = list(`Pedro Ruiz` = 1))), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(invalida(list(semilla = 1.5)), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_identical(invalida(list(cuota = "Región")), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  e <- tryCatch(collection_telefonica_config_put(sid, asignacion = list(carga = list(`Ana Flores` = 2.1))), api_error = function(e) e)
  expect_equal(e$status, 422)
  expect_match(conditionMessage(e), "La carga de \"Ana Flores\" va de 0.1 a 2.0", fixed = TRUE)
  # Nada se guardó.
  expect_identical(collection_telefonica_config_get(sid)$revision, 1L)
  # Un operador nuevo en el mismo PUT ya vale para la asignación.
  ok <- collection_telefonica_config_put(sid, responsables = list("Ana Flores", "Pedro Ruiz"),
                                         asignacion = list(operadores_por_cuota = list(`Todos los casos` = list("Pedro Ruiz"))))
  expect_identical(ok$asignacion$operadores_por_cuota[["Todos los casos"]], list("Pedro Ruiz"))
})

test_that("una configuración anterior sin asignación se lee con los defectos y lo que ya no existe se descarta al leer", {
  sid <- .mbr_sesion_campana(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_config_get(sid)
  expect_identical(g$asignacion$variable_cuota, "")
  expect_identical(g$asignacion$semilla, as.integer(format(Sys.Date(), "%Y%m%d")))  # sin selección de Cálculo
  expect_identical(g$asignacion$operadores_por_cuota, stats::setNames(list(), character(0)))
  expect_identical(g$asignacion$carga, list(`Ana Flores` = 1, `Luis Paz` = 1, `Rosa Quispe` = 1))
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Región",
                                                          operadores_por_cuota = list(Lima = list("Ana Flores", "Luis Paz")),
                                                          carga = list(`Luis Paz` = 2)))
  # Quitar a un responsable y el estrato de la cuota: se descarta al leer, sin error.
  g2 <- collection_telefonica_config_put(sid, responsables = list("Ana Flores", "Rosa Quispe"))
  expect_identical(g2$asignacion$operadores_por_cuota, list(Lima = list("Ana Flores")))
  expect_null(g2$asignacion$carga$`Luis Paz`)
  g3 <- collection_telefonica_config_put(sid, estratos = list("Sexo"))
  expect_identical(g3$asignacion$variable_cuota, "")
  expect_identical(g3$asignacion$operadores_por_cuota, stats::setNames(list(), character(0)))
})

test_that("sin selección de Cálculo, el reparto no está disponible y dice la causa", {
  sid <- .mbr_sesion_campana(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_config_get(sid)
  expect_false(g$reparto$disponible)
  expect_match(g$reparto$causa, "sube la base del cliente en Preparación › Casos o corre la selección de Cálculo de muestra")
  expect_identical(g$reparto$cuotas, list())
  expect_identical(g$reparto$sin_asignar, 0L)
})
