source("setup-load-all.R")

# F6.0b.5: la biblioteca completa del recetario viaja en el paquete y el editor puede ver qué ícono elige el motor y por qué.

test_that("viajan los 124 íconos en navy y blanco, 21 en coral y 1 en verde", {
  cat <- .lam_iconos_catalogo()
  expect_length(cat$colores$navy, 124L); expect_length(cat$colores$blanco, 124L)
  expect_length(cat$colores$coral, 21L); expect_length(cat$colores$verde, 1L)
  usados <- unique(unlist(lapply(.LAM_ICONOS_REGLAS, function(d) c(d$defecto, vapply(d$reglas, `[`, "", 2)))))
  expect_length(setdiff(usados, cat$colores$navy), 0L)          # todo ícono que el motor elige existe en el paquete
})

test_that("la elección dice el ícono, la palabra que casó y el motivo; sin palabra va el de por defecto", {
  e <- .lam_icono_elegir("Perfil del encuestado", "capitulo")
  expect_identical(e$icono, "users"); expect_identical(e$palabra, "perfil")
  expect_match(e$motivo, "«perfil» en «Perfil del encuestado»", fixed = TRUE)
  expect_identical(.lam_icono_elegir("Investigación, desarrollo e innovación (I+D+i)", "capitulo")$icono, "flask-conical")
  expect_identical(.lam_icono_elegir("Docentes", "actor")$icono, "presentation")
  expect_identical(.lam_icono_elegir("Margen de error", "ficha")$icono, "gauge")
  d <- .lam_icono_elegir("Otra cosa", "capitulo")
  expect_identical(d$icono, "list-checks"); expect_true(is.na(d$palabra))
})

test_that("las funciones de siempre siguen devolviendo lo mismo (delegan en la elección con motivo)", {
  expect_identical(.lam_icono_capitulo("Cuerpo académico"), "presentation")
  expect_identical(.lam_icono_actor("Egresados"), "briefcase")
  expect_identical(.lam_icono_ficha("Fecha de aplicación"), "calendar-days")
})

test_that("el catálogo entrega las imágenes pedidas como data URI y rechaza un color desconocido", {
  u <- .lam_iconos_data_uri("coral", c("diana-flecha", "no-existe"))
  expect_named(u, "diana-flecha")
  expect_match(u[["diana-flecha"]], "^data:image/png;base64,")
  expect_error(.lam_iconos_data_uri("rojo"))
})

test_that("los capítulos de un índice no repiten ícono y los temas de una encuesta de estudiantes tienen el suyo", {
  # CCSS Perfil 2026, v7.39: "cada capítulo debe tener un ícono diferente"; en la v7.38 cinco de siete salían con list-checks.
  caps <- c("Información general", "Personas responsables de la crianza", "Vida universitaria", "Experiencia laboral",
            "Gobierno y gestión de la universidad", "Percepciones sobre la educación", "Perspectivas de futuro")
  ic <- .lam_iconos_capitulos(caps)
  expect_identical(ic, c("info", "house", "backpack", "briefcase", "landmark", "graduation-cap", "route"))
  expect_false(anyDuplicated(ic) > 0)
  # Sin palabra clave: el defecto y, después, la reserva, sin repetir.
  sin <- .lam_iconos_capitulos(c("Uno", "Dos", "Tres"))
  expect_identical(sin[1], "list-checks"); expect_false(anyDuplicated(sin) > 0)
  # Dos capítulos que casan con la misma regla: el segundo toma su siguiente candidato.
  dos <- .lam_iconos_capitulos(c("Experiencia laboral", "Inserción laboral"))
  expect_false(anyDuplicated(dos) > 0)
  expect_true(all(vapply(c(ic, sin, dos), function(n) !is.null(.lam_icono_ruta(n, "navy")), TRUE)))
})
