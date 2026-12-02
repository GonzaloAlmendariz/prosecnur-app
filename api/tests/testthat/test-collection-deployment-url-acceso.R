# Cada acceso del estado de aulas publica `url` (la de .collection_access_url) o, sin ella, `url_causa`.

.ua_binding <- function(ref = "https://kf.kobotoolbox.org/x/form", prefill = list(), kind = "manual_handoff") {
  list(access_id = "a1", unit_id = "u1", access_kind = kind, access_ref = ref, prefill = prefill, status = "ready")
}
.ua_dep <- function(b, sens = "operational") list(sensitivity = list(access_urls = sens), target = list(provider = "kobo"), bindings = list(b))

test_that("el acceso con enlace publica url y sin url_causa", {
  b <- .collection_deployment_urls_de_acceso(.ua_dep(.ua_binding(kind = "parameterized_link", prefill = list(collectorID = "AULA-01"))))$bindings[[1]]
  expect_match(b$url, "^https://kf.kobotoolbox.org/x/form\\?")
  expect_match(b$url, "AULA-01")
  expect_null(b$url_causa)
  expect_true("url_causa" %in% names(b))
})

test_that("sin enlace, url es null y url_causa dice la causa", {
  causa <- function(d) .collection_deployment_urls_de_acceso(d)$bindings[[1]]
  sin_ref <- causa(.ua_dep(.ua_binding(ref = "")))
  expect_null(sin_ref$url)
  expect_identical(sin_ref$url_causa, "El acceso no trae la dirección del formulario.")
  res <- causa(.ua_dep(.ua_binding(), sens = "restricted"))
  expect_identical(res$url_causa, "Los accesos están marcados como reservados y su enlace no se muestra.")
  sin_cod <- causa(.ua_dep(.ua_binding(kind = "parameterized_link", prefill = list(collectorID = ""))))
  expect_identical(sin_cod$url_causa, "Falta el código del aula en el enlace.")
  # En JSON: url null, no {} ni ausente.
  j <- jsonlite::fromJSON(as.character(jsonlite::toJSON(sin_cod, auto_unbox = TRUE, null = "null")), simplifyVector = FALSE)
  expect_null(j$url)
  expect_true("url" %in% names(sin_cod))
})

test_that("el estado leído publica url por acceso y la huella no cambia por ello", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "monitoreo_aulas_plan", list(list(
    selection_run_id = "legacy-1", operational_code = "MAT-01", label = "Aula 1", wave = "M1", faculty = "Ingenieria",
    course_id = "Calculo", sample_role = "titular", schedule = "08:00", venue = "A-201", teacher = "Docente 1", eligible_n = 30,
    link = "https://kf.kobotoolbox.org/x/form?d%5BcollectorID%5D=MAT-01")))
  collection_state_seed(sid)
  d <- collection_state_get(sid)$state$deployment
  expect_true(all(vapply(d$bindings, function(b) "url" %in% names(b) && "url_causa" %in% names(b), TRUE)))
  limpio <- d; limpio$bindings <- lapply(d$bindings, function(b) { b[c("url", "url_causa")] <- NULL; b })
  expect_identical(.collection_deployment_fingerprint(d), .collection_deployment_fingerprint(limpio))
})
