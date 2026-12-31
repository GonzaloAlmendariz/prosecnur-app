# La búsqueda de personas parecidas en una sola operación no deja fuera a nadie que la revisión detallada acepte.

.persona <- function(i, correos, nombre) {
  list(actor = "Docentes", person = nombre, key = paste0("codigo:", i), row = i,
       all_keys = as.list(paste0("email:", correos)),
       key_details = lapply(correos, function(x) list(type = "email", value = x, key = paste0("email:", x))))
}

test_that("las personas con evidencia son las mismas que comparando una por una", {
  personas <- list(
    .persona(1L, "maria.quispe@uni.edu", "María Quispe Rojas"),
    .persona(2L, "mquispe@uni.edu", "Marta Quispe"),
    .persona(3L, c("jose.paredes@uni.edu", "jparedes88@correo.com"), "José Paredes León"),
    .persona(4L, "paredes@uni.edu", "Luis Paredes"),
    .persona(5L, "sincorreo", "Ana Torres Díaz"),
    .persona(6L, character(0), ""),
    .persona(7L, "ANA.TORRES@UNI.EDU", "Ana Tores Diaz"),
    .persona(8L, "torre@uni.edu", "Rosa Luna"),
    .persona(9L, "rosa.luna@otra.org", "Rosa Lunna")
  )
  casos <- expand.grid(
    correo = c("", "maria.quispe@uni.edu", "maria.quispe@uni.edu.pe", "quispe.maria@uni.edu", "jose.paredes.leon@uni.edu",
               "ana.torres.2026@uni.edu", "rosa.luna@uni.edu", "x@uni.edu", "sin arroba"),
    nombre = c("", "maria quispe rojas", "Jose Paredes Leon", "Ana Torres Diaz", "Rosa Luna", "Nadie Parecido"),
    stringsAsFactors = FALSE
  )
  ctx <- .monitoreo_revision_asistida_contexto(personas)
  con_evidencia <- 0L
  for (k in seq_len(nrow(casos))) {
    correo <- casos$correo[[k]]; nombre <- casos$nombre[[k]]
    una_por_una <- which(vapply(personas, function(base) {
      ev <- .monitoreo_internal_assignment_evidence(base, declared_email = correo, declared_name = nombre)
      !identical(ev$evidence_level, "manual")
    }, logical(1)))
    posibles <- .monitoreo_parecidos_posibles(ctx, seq_along(personas), .monitoreo_email_key(correo), nombre)
    expect_true(all(una_por_una %in% posibles), info = paste(correo, nombre))
    con_evidencia <- con_evidencia + length(una_por_una)
  }
  expect_gt(con_evidencia, 50L)
})

test_that("la revisión detallada no se repite para toda la base", {
  personas <- lapply(1:300, function(i) .persona(i, sprintf("persona%03dx@uni%d.edu", i, i), sprintf("Nombre%d Apellido%d", i, i * 7L)))
  personas[[120]] <- .persona(120L, "lucia.campos@uni.edu", "Lucía Campos")
  veces <- 0L
  original <- .monitoreo_internal_assignment_evidence
  local_mocked_bindings(.monitoreo_internal_assignment_evidence = function(base, ...) {
    if (...length()) veces <<- veces + 1L
    original(base, ...)
  })
  revision <- .monitoreo_internal_assisted_review(
    evidence = list(declared_email = "lucia.campo@uni.edu"), response_actor = "Docentes", response_id = "r1",
    response_state = "Completa", result = "Sin cruce", base_records = personas
  )
  expect_identical(vapply(revision$assignment_candidates, `[[`, character(1), "person_label"), "Lucía Campos")
  expect_lt(veces, 10L)
})
