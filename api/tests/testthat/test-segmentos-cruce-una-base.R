# Enmienda 2026-12-08 al ADR 0107: en un estudio de una base no hay matriz de
# equivalencias, y el segmento de cruce sólo materializa su calculada
# `cruce_<clave>`. Caso tipo: el distrito repartido en dos preguntas
# (`distrito_lima` y `distrito_otro`) se une en una sola variable.

.sub_opciones <- function(...) {
  x <- c(...)
  lapply(seq_along(x), function(i) list(codigo = names(x)[[i]], etiqueta = x[[i]]))
}

# Caso a caso: 1 Ate, 2 SJL, 3 "Otro distrito" en Lima; 10 Cayma, 11 Yanahuara fuera.
.sub_lima <- c("1", "2", "3", "3", "1", NA)
.sub_otro <- c(NA, NA, "10", "11", "10", NA)
.sub_esperado <- c("ate", "sjl", "cayma", "yanahuara", "ate", NA)

.sub_estudio <- function() {
  sid <- session_create()
  inst <- list(
    survey = data.frame(type = c("select_one lima", "select_one otro"),
                        name = c("distrito_lima", "distrito_otro"),
                        label = c("Distrito (Lima)", "Distrito (otro)"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("lima", "lima", "lima", "otro", "otro"),
                         name = c("1", "2", "3", "10", "11"),
                         label = c("Ate", "San Juan de Lurigancho", "Otro distrito", "Cayma", "Yanahuara"),
                         stringsAsFactors = FALSE)
  )
  data <- data.frame(`_uuid` = sprintf("u%02d", seq_along(.sub_lima)), distrito_lima = .sub_lima,
                     distrito_otro = .sub_otro, check.names = FALSE, stringsAsFactors = FALSE)
  .bv_add_base(sid, "default", inst, .bv_xlsx_bytes(list(data = data)), "data.xlsx", "xlsx")
  sid
}

.sub_distrito <- function() list(
  clave = "distrito", etiqueta = "Distrito",
  escala = .sub_opciones(ate = "Ate", sjl = "San Juan de Lurigancho", cayma = "Cayma",
                         yanahuara = "Yanahuara"),
  por_base = list(default = list(
    origen = "distrito_lima", mapa = list(`1` = "ate", `2` = "sjl", `3` = ""),
    adicionales = list(list(origen = "distrito_otro", mapa = list(`10` = "cayma", `11` = "yanahuara")))
  ))
)

test_that("en un estudio de una base el segmento se declara sin matriz", {
  sid <- .sub_estudio()
  on.exit(session_delete(sid), add = TRUE)
  g0 <- segmentos_consultar(sid)
  expect_true(isTRUE(g0$disponible))
  expect_false(isTRUE(g0$matriz))
  expect_identical(unlist(g0$bases), "default")

  out <- segmentos_guardar(sid, .sub_distrito())
  seg <- out$segmentos[[1]]
  expect_identical(seg$nombre, "cruce_distrito")
  expect_identical(seg$por_base$default$estado, "definido")
  expect_identical(seg$por_base$default$adicionales[[1]]$origen, "distrito_otro")
  # Sin matriz no hay fila que referenciar ni declaración de equivalencias escrita.
  expect_identical(seg$fila_ref, "")
  expect_null(session_get(sid)$equivalencias_publicos)

  s <- session_get(sid)
  cv <- s$estudio$bases$default$variables_calculadas[[1]]
  expect_identical(cv$nombre, "cruce_distrito")
  expect_identical(cv$segmento, "distrito")
  expect_identical(unlist(cv$variables), c("distrito_lima", "distrito_otro"))
  expect_identical(as.character(s$rp_data_sources$default$cruce_distrito), .sub_esperado)
})

test_that("quitar el segmento de una base quita la calculada y no crea matriz", {
  sid <- .sub_estudio()
  on.exit(session_delete(sid), add = TRUE)
  segmentos_guardar(sid, .sub_distrito())
  out <- segmentos_quitar(sid, "distrito")
  expect_length(out$segmentos, 0L)
  s <- session_get(sid)
  expect_length(s$estudio$bases$default$variables_calculadas %||% list(), 0L)
  expect_false("cruce_distrito" %in% names(s$rp_data_sources$default))
  expect_null(s$equivalencias_publicos)
})

test_that("el segmento de una base viaja en el .pulso y reabrir da lo mismo", {
  sid <- .sub_estudio()
  segmentos_guardar(sid, .sub_distrito())
  antes <- segmentos_consultar(sid)
  tmp <- tempfile(fileext = ".pulso")
  on.exit({ unlink(tmp, force = TRUE); session_delete(sid) }, add = TRUE)
  expect_true(build_pulso(sid, tmp, project_name = "Distrito")$ok)
  sid2 <- load_pulso(tmp)$session_id
  on.exit(session_delete(sid2), add = TRUE)
  .pulso_rebuild_estudio_runtime_sources(sid2)
  despues <- segmentos_consultar(sid2)
  expect_identical(despues$segmentos, antes$segmentos)
  expect_false(isTRUE(despues$matriz))
  expect_identical(as.character(estudio_data_sources(sid2)$default$cruce_distrito), .sub_esperado)
})

test_that("el catálogo de preguntas por base se lee sin matriz, para el editor del segmento", {
  sid <- .sub_estudio()
  on.exit(session_delete(sid), add = TRUE)
  cat <- .bv_call(mount_equivalencias, "GET", "/api/carga/equivalencias/variables", sid)
  expect_true(isTRUE(cat$ok))
  nombres <- vapply(cat$variables$default, function(v) v$name, character(1))
  expect_true(all(c("distrito_lima", "distrito_otro") %in% nombres))
})
