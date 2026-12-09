# Llave de caso del script de réplica (analitica_script_replica.R).
#
# Una base cargada por archivo con su código de caso en `id` (o `respondent_id`, como
# exporta SurveyMonkey) tiene llave; antes `.script_replica_key_col` devolvía NA y el
# script de réplica fallaba con E_SCRIPT_REPLICA_SIN_LLAVE. Las llaves de plataforma
# siguen teniendo preferencia.

source("setup-load-all.R")

test_that("una base de archivo con el código de caso en id tiene llave", {
  expect_identical(.script_replica_key_col(data.frame(id = c("A-1", "A-2"), sexo = c(1, 2))), "id")
  expect_identical(.script_replica_key_col(data.frame(respondent_id = c(11, 12), q1 = c(1, 2))), "respondent_id")
})

test_that("las llaves de plataforma siguen primero y sin llave reconocible no hay llave", {
  expect_identical(.script_replica_key_col(data.frame(`_uuid` = c("u1", "u2"), id = c(1, 2), check.names = FALSE)), "_uuid")
  expect_identical(.script_replica_key_col(data.frame(`_id` = c(1, 2), id = c(3, 4), check.names = FALSE)), "_id")
  expect_true(is.na(.script_replica_key_col(data.frame(codigo = c("A", "B"), sexo = c(1, 2)))))
})

test_that("una llave con vacíos frena el script en vez de repetir la primera fila vacía", {
  raw <- data.frame(id = c("A-1", NA, NA, "A-4"), sexo = c(1, 2, 1, 2), stringsAsFactors = FALSE)
  err <- tryCatch(.script_replica_build_plan(raw, raw, raw$id, NULL, list(), "id"), error = function(e) e)
  expect_s3_class(err, "error")
  expect_match(conditionMessage(err), "vac", fixed = TRUE)
  expect_identical(err$code, "E_SCRIPT_REPLICA_LLAVE_INCOMPLETA")
})
