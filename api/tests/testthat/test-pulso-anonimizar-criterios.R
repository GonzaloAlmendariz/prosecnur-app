# Un .pulso anonimizado sigue pudiendo reproducir su propio marco.
#
# El anonimizador reescribe los VALORES de las tablas, pero el estado guarda
# además DECISIONES que nombran esos valores. Si los valores cambian y las
# decisiones no, el fixture queda inconsistente consigo mismo: el criterio pide
# categorías que su propia base ya no tiene.
#
# Medido en `hsvg2026`: el criterio `faculty` pedía 15 facultades reales, la
# base traía nombres de persona, y reconstruir el marco daba 0 elegibles de
# 136.284 filas. Se diagnosticó DOS VECES como bug del motor —una sesión lo
# anotó como «limpiar criterios antes de construir», que es un workaround sobre
# el síntoma— antes de que alguien llegara hasta la anonimización.

test_that("el mapa de categorías traduce por text_key y descarta lo que no cambia", {
  dicc <- c(
    "CIENCIAS E INGENIERIA" = "Ricardo Ricardo Karina",
    "DERECHO" = "Andres",
    # Clave y valor colapsan al mismo text_key: no aporta traducción.
    "Educacion" = "educación"
  )
  mapa <- .pulso_anon_mapa_categorias(dicc)

  expect_identical(mapa[["ciencias_e_ingenieria"]], "ricardo_ricardo_karina")
  expect_identical(mapa[["derecho"]], "andres")
  expect_false("educacion" %in% names(mapa))
})

test_that("las categorías de la suite se reescriben al vocabulario nuevo", {
  seleccion <- list(byVariable = list(
    faculty = list(scope = "alumno", layer = "marco",
                   categories = list("ciencias_e_ingenieria", "derecho")),
    formation = list(scope = "alumno", layer = "marco",
                     categories = list("pregrado"))
  ))
  mapa <- c(ciencias_e_ingenieria = "ricardo_ricardo_karina", derecho = "andres")

  res <- .pulso_anon_traducir_seleccion(seleccion, mapa)

  expect_identical(res$n, 2L)
  expect_identical(
    unlist(res$seleccion$byVariable$faculty$categories),
    c("ricardo_ricardo_karina", "andres")
  )
  # `pregrado` no está en el mapa: se deja intacta. Sustituirla por nada
  # convertiría el criterio en uno que no filtra, que cambia el marco en
  # silencio — peor que dejarla.
  expect_identical(unlist(res$seleccion$byVariable$formation$categories), "pregrado")
})

test_that("la suite se encuentra por forma, esté donde esté en el estado", {
  # El estado guarda la suite en más de un sitio —el marco construido y la
  # config del workspace—, así que la búsqueda es por forma y no por ruta.
  estado <- list(
    calc_muestra_aulas_frame = list(
      aula_frame = data.frame(x = 1:2),
      criterios_seleccion = list(byVariable = list(
        faculty = list(categories = list("derecho"))
      ))
    ),
    calc_muestra_estudio = list(workspace = list(aulas_config = list(
      criterios_seleccion = list(byVariable = list(
        faculty = list(categories = list("derecho"))
      ))
    )))
  )
  dicc <- c("DERECHO" = "Andres")

  res <- .pulso_anon_traducir_criterios(estado, dicc)

  expect_identical(res$traducidas, 2L)
  expect_identical(
    unlist(res$estado$calc_muestra_aulas_frame$criterios_seleccion$byVariable$faculty$categories),
    "andres"
  )
  expect_identical(
    unlist(res$estado$calc_muestra_estudio$workspace$aulas_config$criterios_seleccion$byVariable$faculty$categories),
    "andres"
  )
  # Los data.frames no son suites: el recorrido no debe entrar a modificarlos.
  expect_identical(res$estado$calc_muestra_aulas_frame$aula_frame, data.frame(x = 1:2))
})

test_that("sin diccionario o sin suite no se toca nada", {
  estado <- list(a = list(byVariable = list(f = list(categories = list("derecho")))))

  expect_identical(.pulso_anon_traducir_criterios(estado, character(0))$traducidas, 0L)
  expect_identical(.pulso_anon_traducir_criterios(list(x = 1), c("A" = "B"))$traducidas, 0L)

  # Y una suite cuyas categorías no están en el diccionario queda igual.
  res <- .pulso_anon_traducir_criterios(estado, c("OTRA COSA" = "Andres"))
  expect_identical(res$traducidas, 0L)
  expect_identical(unlist(res$estado$a$byVariable$f$categories), "derecho")
})

test_that("un criterio sobrevive a la anonimización de su propia dimensión", {
  # La prueba de la clase entera de defecto, end-to-end: se anonimiza un .pulso
  # cuya base trae una columna de nombres y cuya suite de criterios nombra esos
  # mismos valores. Antes del arreglo, el criterio quedaba apuntando a
  # categorías inexistentes.
  skip_if_not_installed("zip")

  origen <- tempfile(fileext = ".pulso")
  stage <- tempfile("anon-crit-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)

  base <- data.frame(
    nombre_completo = c("Maria Torres Vega", "Jose Ruiz Campos"),
    stringsAsFactors = FALSE
  )
  estado <- list(
    monitoreo_snapshot = list(data = base),
    calc_muestra_aulas_frame = list(criterios_seleccion = list(byVariable = list(
      responsable = list(scope = "alumno", layer = "marco",
                         categories = list("maria_torres_vega"))
    )))
  )
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(
    jsonlite::toJSON(list(format_version = 1, project_name = "crit"), auto_unbox = TRUE),
    file.path(stage, "manifest.json")
  )
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)

  destino <- tempfile(fileext = ".pulso")
  rep <- pulso_anonimizar_archivo(origen, destino, sal = "sal-de-prueba", slug = "crit")

  leer <- tempfile("anon-out-"); dir.create(leer, recursive = TRUE)
  on.exit(unlink(leer, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(destino, exdir = leer)
  out <- readRDS(file.path(leer, "state.rds"))

  cat_final <- unlist(
    out$calc_muestra_aulas_frame$criterios_seleccion$byVariable$responsable$categories
  )
  valores <- .pulso_anon_text_key(out$monitoreo_snapshot$data$nombre_completo)

  # El criterio ya no nombra al original...
  expect_false(identical(cat_final, "maria_torres_vega"))
  # ...y sí nombra a alguien que EXISTE en la base anonimizada, que es la
  # propiedad que hace al fixture capaz de reproducir su marco.
  expect_true(cat_final %in% valores)
  expect_gt(rep$n_criterios_traducidos, 0L)
})

# -----------------------------------------------------------------------------
# Excepciones por facultad y demás mapas con clave de facultad
# -----------------------------------------------------------------------------
#
# Ítem 15 del QA de aulas (2026-11-15): en `hsvg2026` anonimizado, las
# excepciones de `teacher_type` y `session_type` seguían colgando de
# `ciencias_e_ingenieria` (nombre real) con categorías de valores reales, y la
# base ya traía "Ricardo Ricardo Karina". La traducción sólo miraba
# `byVariable[[id]]$categories`; la clave de la excepción, sus categorías, los
# rangos de nivel y los mínimos por facultad quedaban con el vocabulario real.

.dicc_hsvg_like <- function() c(
  "CIENCIAS E INGENIERIA" = "Ricardo Ricardo Karina",
  "ARTE Y DISEÑO" = "Elena Diego",
  "DOCENTE CONTRATADO - CONTRATADO" = "Norma CONTRATADO - CONTRATADO",
  "TEORICO(TEORICO-PRACTICO,TEORICO-LABORATORIO)" = "TEORICO(TEORICO-PRACTICO,TEORICO-Karina)"
)

.seleccion_con_excepciones <- function() list(
  byVariable = list(
    faculty = list(scope = "alumno", kind = "flat",
                   categories = c("ciencias_e_ingenieria", "arte_y_diseno")),
    teacher_type = list(scope = "aula", kind = "hierarchical", categories = character(0),
      exceptions = list(ciencias_e_ingenieria = list(
        categories = c("docente_contratado_contratado", "docente_contratado"), op = "replace"))),
    session_type = list(scope = "aula", kind = "flat", categories = character(0),
      exceptions = list(ciencias_e_ingenieria = list(
        categories = "teorico_teorico_practico_teorico_laboratorio", op = "replace")))
  ),
  # Clave guardada antes del arreglo de la eñe: también se traduce.
  courseLevelRanges = list(arte_y_dise_no = list(min = 1, max = 5)),
  minEligible = list(threshold = 15, byFaculty = list(ciencias_e_ingenieria = 20)),
  manualExcludedClassrooms = c("1ind43_0831")
)

test_that("las excepciones por facultad se traducen en su clave y en sus categorías", {
  estado <- list(calc_muestra_aulas_config = list(
    criterios_seleccion = .seleccion_con_excepciones()
  ))
  res <- .pulso_anon_traducir_criterios(estado, .dicc_hsvg_like())
  by <- res$estado$calc_muestra_aulas_config$criterios_seleccion$byVariable

  # La clave es la que el motor calcula para la facultad de la base anonimizada.
  fac_nueva <- .cm_criterios_fac_key("Ricardo Ricardo Karina")
  expect_identical(names(by$teacher_type$exceptions), fac_nueva)
  expect_identical(names(by$session_type$exceptions), fac_nueva)

  # Las categorías, igual que las de byVariable: la clave del valor anonimizado.
  expect_identical(
    unlist(by$teacher_type$exceptions[[fac_nueva]]$categories),
    c(.cm_aulas_text_key("Norma CONTRATADO - CONTRATADO"),
      .cm_criterios_teacher_group("Norma CONTRATADO - CONTRATADO"))
  )
  expect_identical(
    unlist(by$session_type$exceptions[[fac_nueva]]$categories),
    .cm_aulas_text_key("TEORICO(TEORICO-PRACTICO,TEORICO-Karina)")
  )
  expect_identical(by$teacher_type$exceptions[[fac_nueva]]$op, "replace")
  expect_identical(unlist(by$faculty$categories), c("ricardo_ricardo_karina", "elena_diego"))
})

test_that("los rangos de nivel y los mínimos por facultad cambian de clave", {
  estado <- list(s = .seleccion_con_excepciones())
  res <- .pulso_anon_traducir_criterios(estado, .dicc_hsvg_like())
  sel <- res$estado$s

  expect_identical(names(sel$courseLevelRanges), "elena_diego")
  expect_identical(sel$courseLevelRanges$elena_diego, list(min = 1, max = 5))
  expect_identical(names(sel$minEligible$byFaculty), "ricardo_ricardo_karina")
  expect_identical(sel$minEligible$byFaculty$ricardo_ricardo_karina, 20)
  # Los códigos de curso-horario no son nombres: no cambian.
  expect_identical(sel$manualExcludedClassrooms, "1ind43_0831")
})

test_that("ningún valor original sobrevive en la selección anonimizada", {
  dicc <- .dicc_hsvg_like()
  estado <- list(calc_muestra_aulas_config = list(
    criterios_seleccion = .seleccion_con_excepciones()
  ))

  # Control rojo: sin traducir, el barrido encuentra los originales. Si no los
  # encontrara, el verde de abajo no probaría nada.
  antes <- .pulso_anon_valores_sin_traducir(estado, dicc)
  expect_true(nrow(antes) > 0L)
  expect_true(any(antes$valor == "ciencias_e_ingenieria" & antes$donde == "clave"))

  res <- .pulso_anon_traducir_criterios(estado, dicc)
  despues <- .pulso_anon_valores_sin_traducir(res$estado, dicc)
  expect_identical(nrow(despues), 0L, info = paste(despues$ruta, despues$valor))
})

test_that("una clave ambigua del diccionario se avisa, no se elige en silencio", {
  # Dos facultades reales con la misma clave y seudónimos distintos: no hay una
  # traducción correcta para la clave guardada.
  dicc <- c("CIENCIAS E INGENIERIA" = "Ricardo Ricardo Karina",
            "Ciencias e Ingeniería" = "Hugo")
  estado <- list(s = list(byVariable = list(
    faculty = list(categories = "ciencias_e_ingenieria")
  )))
  expect_warning(
    res <- .pulso_anon_traducir_criterios(estado, dicc),
    "más de un seudónimo posible"
  )
  expect_identical(res$ambiguas, 1L)
})

# -----------------------------------------------------------------------------
# Listas derivadas de Cálculo de muestra fuera de la suite
# -----------------------------------------------------------------------------
#
# Medido sobre el `hsvg2026` versionado: además de la suite, el marco guardado
# trae las facultades reales en `criterios_catalogo` (key, label, variants,
# por_facultad), `particularidades$multi_facultad`, `exploracion$por_facultad`,
# `perfil$facultades$id`, `perfil$opcionales$*$unidades_rotas` y en las etiquetas
# de los estratos de `calc_muestra_estudio$componentes`. Ninguna es data.frame
# de la base, así que el recorrido de tablas no las veía.

test_that("las listas derivadas de Cálculo de muestra se traducen y el instrumento no", {
  estado <- list(
    calc_muestra_aulas_frame = list(
      criterios_catalogo = list(variables = list(list(id = "faculty", categories = list(
        list(key = "ciencias_e_ingenieria", label = "CIENCIAS E INGENIERIA",
             variants = list("CIENCIAS E INGENIERIA"), n = 10L)
      )))),
      particularidades = list(multi_facultad = list(
        list(facultades = list("CIENCIAS E INGENIERIA", "CONSORCIO DE UNIVERSIDADES"))
      )),
      perfil = list(facultades = data.frame(
        id = c("ciencias_e_ingenieria", "otra"), nombre = c("Karina", "Otra"),
        stringsAsFactors = FALSE
      ))
    ),
    calc_muestra_estudio = list(componentes = list(list(marco = list(
      estratos = list(list(label = "CIENCIAS E INGENIERIA", n = 3L))
    )))),
    # Los códigos del instrumento no se tocan: cambiarlos rompería la relación
    # con la data. Si el instrumento nombra un original, lo dice el barrido.
    xlsform_forms = list(f1 = list(choices = list(
      list(list_name = "facultad", name = "ciencias_e_ingenieria", label = "Ciencias")
    )))
  )
  dicc <- .dicc_hsvg_like()

  res <- .pulso_anon_traducir_criterios(estado, dicc)
  out <- res$estado
  cat1 <- out$calc_muestra_aulas_frame$criterios_catalogo$variables[[1]]$categories[[1]]

  expect_identical(cat1$key, "ricardo_ricardo_karina")
  expect_identical(cat1$label, "Ricardo Ricardo Karina")
  expect_identical(cat1$variants, list("Ricardo Ricardo Karina"))
  expect_identical(cat1$n, 10L)
  expect_identical(
    out$calc_muestra_aulas_frame$particularidades$multi_facultad[[1]]$facultades,
    # Un valor que el anonimizador no cambió en la base se deja: el fixture
    # sigue diciendo lo mismo que su base.
    list("Ricardo Ricardo Karina", "CONSORCIO DE UNIVERSIDADES")
  )
  expect_identical(out$calc_muestra_aulas_frame$perfil$facultades$id,
                   c("ricardo_ricardo_karina", "otra"))
  expect_identical(
    out$calc_muestra_estudio$componentes[[1]]$marco$estratos[[1]]$label,
    "Ricardo Ricardo Karina"
  )
  expect_identical(out$xlsform_forms, estado$xlsform_forms)
  expect_gt(res$valores_estado, 0L)

  # El barrido no da verde por no mirar: fuera de Cálculo de muestra encuentra
  # el original que quedó en el instrumento y dice dónde.
  sobrevivientes <- .pulso_anon_valores_sin_traducir(out, dicc)
  expect_identical(unique(sobrevivientes$rama), "xlsform_forms")
})

test_that("los pares observados en las tablas traducen lo que el diccionario no trae", {
  # El barrido de prosa cambia palabras sueltas: "DOCENTE ORDINARIO - PRINCIPAL"
  # pasa a "Norma ORDINARIO - PRINCIPAL" sin que el valor entero esté en el
  # diccionario. El par se toma de la tabla, antes y después.
  antes <- data.frame(
    teacher_type = c("DOCENTE ORDINARIO - PRINCIPAL", "DOCENTE ORDINARIO - PRINCIPAL", "X"),
    n = 1:3, stringsAsFactors = FALSE
  )
  despues <- antes
  despues$teacher_type[1:2] <- "Norma ORDINARIO - PRINCIPAL"
  pares <- .pulso_anon_pares_cambiados(antes, despues)
  expect_identical(pares, c("DOCENTE ORDINARIO - PRINCIPAL" = "Norma ORDINARIO - PRINCIPAL"))

  estado <- list(s = list(byVariable = list(teacher_type = list(
    categories = character(0),
    exceptions = list(otra = list(categories = c("docente_ordinario_principal", "docente_ordinario")))
  ))))
  res <- .pulso_anon_traducir_criterios(estado, character(0), pares = pares)
  expect_identical(
    unlist(res$estado$s$byVariable$teacher_type$exceptions$otra$categories),
    c("norma_ordinario_principal", "norma_ordinario")
  )
})

test_that("las tablas con forma distinta no aportan pares", {
  antes <- data.frame(a = c("x", "y"), stringsAsFactors = FALSE)
  expect_identical(.pulso_anon_pares_cambiados(antes, antes[1, , drop = FALSE]), character(0))
  expect_identical(.pulso_anon_pares_cambiados(antes, antes), character(0))
})

test_that("una excepción por facultad sobrevive a la anonimización de punta a punta", {
  skip_if_not_installed("zip")

  origen <- tempfile(fileext = ".pulso")
  stage <- tempfile("anon-exc-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)

  base <- data.frame(
    nombre_completo = c("Maria Torres Vega", "Jose Ruiz Campos"),
    stringsAsFactors = FALSE
  )
  estado <- list(
    monitoreo_snapshot = list(data = base),
    calc_muestra_aulas_config = list(criterios_seleccion = list(byVariable = list(
      session_type = list(scope = "aula", kind = "flat", categories = character(0),
        exceptions = list(maria_torres_vega = list(categories = "taller", op = "add")))
    )))
  )
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(
    jsonlite::toJSON(list(format_version = 1, project_name = "exc"), auto_unbox = TRUE),
    file.path(stage, "manifest.json")
  )
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)

  destino <- tempfile(fileext = ".pulso")
  rep <- pulso_anonimizar_archivo(origen, destino, sal = "sal-de-prueba", slug = "exc")

  leer <- tempfile("anon-exc-out-"); dir.create(leer, recursive = TRUE)
  on.exit(unlink(leer, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(destino, exdir = leer)
  out <- readRDS(file.path(leer, "state.rds"))

  clave <- names(out$calc_muestra_aulas_config$criterios_seleccion$byVariable$session_type$exceptions)
  valores <- .cm_criterios_fac_key(out$monitoreo_snapshot$data$nombre_completo)
  expect_false(identical(clave, "maria_torres_vega"))
  expect_true(clave %in% valores)
  expect_gt(rep$n_criterios_traducidos, 0L)
  expect_identical(rep$n_valores_originales_en_estado, 0L)
})

# -----------------------------------------------------------------------------
# Privacidad de los avisos, pares cortos y ambigüedad cruda (ronda 2)
# -----------------------------------------------------------------------------

# Todo lo que una pasada escribe en la consola: avisos, mensajes y salida.
.capturar_consola <- function(expr) {
  avisos <- character(0); mensajes <- character(0)
  salida <- utils::capture.output(withCallingHandlers(
    expr,
    warning = function(w) { avisos <<- c(avisos, conditionMessage(w)); invokeRestart("muffleWarning") },
    message = function(m) { mensajes <<- c(mensajes, conditionMessage(m)); invokeRestart("muffleMessage") }
  ))
  c(avisos, mensajes, salida)
}

.sin_originales <- function(textos, originales) {
  todos <- unique(c(originales, .cm_aulas_text_key(originales), tolower(originales)))
  hallados <- todos[vapply(todos, function(o) any(grepl(o, textos, fixed = TRUE)), logical(1))]
  expect_identical(hallados, character(0), info = paste(textos, collapse = " | "))
}

test_that("los avisos de ambigüedad y de colisión dicen el conteo, nunca el valor", {
  # Ambigua por clave: dos originales con la misma clave y seudónimos distintos.
  dicc_amb <- c("CIENCIAS E INGENIERIA" = "Ricardo Ricardo Karina",
                "Ciencias e Ingeniería" = "Hugo")
  estado_amb <- list(s = list(byVariable = list(faculty = list(categories = "ciencias_e_ingenieria"))))
  consola <- .capturar_consola(.pulso_anon_traducir_criterios(estado_amb, dicc_amb))
  expect_true(any(grepl("1 valor", consola)))
  .sin_originales(consola, names(dicc_amb))

  # Colisión: dos facultades reales caen en el mismo seudónimo.
  dicc_col <- c("CIENCIAS E INGENIERIA" = "Hugo", "DERECHO" = "Hugo")
  estado_col <- list(s = list(byVariable = list(session_type = list(
    categories = character(0),
    exceptions = list(ciencias_e_ingenieria = list(categories = "taller"),
                      derecho = list(categories = "taller"))
  ))))
  consola <- .capturar_consola(.pulso_anon_traducir_criterios(estado_col, dicc_col))
  expect_true(any(grepl("misma clave", consola)))
  .sin_originales(consola, names(dicc_col))
})

test_that("un mismo original con seudónimo del diccionario y otro de una tabla cuenta como ambiguo", {
  dicc <- c("MARIA TORRES VEGA" = "Ana Ruiz Campos")
  pares <- c("MARIA TORRES VEGA" = "Luz Paz Rojas")
  estado <- list(calc_muestra_aulas_frame = list(
    particularidades = list(list(responsable = "MARIA TORRES VEGA"))
  ))
  consola <- .capturar_consola(res <- .pulso_anon_traducir_criterios(estado, dicc, pares = pares))
  expect_identical(res$ambiguas, 1L)
  # El diccionario manda; el otro destino no se elige en silencio: se cuenta.
  expect_identical(res$estado$calc_muestra_aulas_frame$particularidades[[1]]$responsable,
                   "Ana Ruiz Campos")
  expect_true(any(grepl("más de un seudónimo", consola)))
  .sin_originales(consola, names(dicc))
})

test_that("los pares cortos o numéricos no traducen nada en Cálculo de muestra", {
  # El patrón de documento produce pares como "1" -> "48213456". Traducir por
  # coincidencia exacta cambiaría cualquier "1", "A" o "SI" del estado.
  pares <- c("1" = "48213456", "SI" = "Karina", "A" = "Bruno", "2024" = "77777777",
             "MARIA TORRES VEGA" = "Ana Ruiz Campos")
  estado <- list(calc_muestra_aulas_frame = list(
    perfil = list(nivel = "1", respuesta = "SI", grupo = list("A"), anio = "2024",
                  tabla = data.frame(n = c("1", "2"), stringsAsFactors = FALSE)),
    particularidades = list(list(responsable = "MARIA TORRES VEGA"))
  ))
  res <- .pulso_anon_traducir_criterios(estado, character(0), pares = pares)
  perfil <- res$estado$calc_muestra_aulas_frame$perfil

  expect_identical(perfil$nivel, "1")
  expect_identical(perfil$respuesta, "SI")
  expect_identical(perfil$grupo, list("A"))
  expect_identical(perfil$anio, "2024")
  expect_identical(perfil$tabla$n, c("1", "2"))
  # Lo largo sí se traduce: el filtro no apaga la pasada.
  expect_identical(res$estado$calc_muestra_aulas_frame$particularidades[[1]]$responsable,
                   "Ana Ruiz Campos")
  expect_false(any(c("1", "si", "a", "2024") %in% names(.pulso_anon_mapa_categorias(character(0), pares))))
})

test_that("el resumen del script da conteo y ramas, y falla si quedan originales", {
  rep_ok <- list(n_valores_traducidos_estado = 3L, n_valores_originales_en_estado = 0L,
                 ramas_con_valores_originales = character(0))
  expect_identical(.pulso_anon_resumen_originales(rep_ok)$estado, 0L)

  rep_mal <- list(n_valores_traducidos_estado = 3L, n_valores_originales_en_estado = 2L,
                  ramas_con_valores_originales = c("xlsform_forms"))
  r <- .pulso_anon_resumen_originales(rep_mal)
  expect_identical(r$estado, 1L)
  expect_true(any(grepl("valores originales en el estado: 2", r$lineas)))
  expect_true(any(grepl("FALLA.*xlsform_forms", r$lineas)))

  r_ok <- .pulso_anon_resumen_originales(rep_mal, aceptar = TRUE)
  expect_identical(r_ok$estado, 0L)
  expect_true(any(grepl("AVISO.*xlsform_forms", r_ok$lineas)))
})

test_that("el script sale con 1 y nombra la rama cuando deja un original fuera", {
  skip_if_not_installed("zip")
  script <- normalizePath(testthat::test_path("..", "..", "scripts", "pulso_anonimizar.R"), mustWork = FALSE)
  skip_if_not(file.exists(script), "sin el script del repo")

  stage <- tempfile("anon-script-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  estado <- list(
    monitoreo_snapshot = list(data = data.frame(
      nombre_completo = c("Maria Torres Vega", "Jose Ruiz Campos"), stringsAsFactors = FALSE
    )),
    # El instrumento no se traduce a propósito: el original queda ahí.
    xlsform_forms = list(f1 = list(choices = list(list(name = "x", label = "Maria Torres Vega"))))
  )
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(jsonlite::toJSON(list(format_version = 1, project_name = "s"), auto_unbox = TRUE),
             file.path(stage, "manifest.json"))
  origen <- tempfile(fileext = ".pulso")
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)
  destino <- tempfile(fileext = ".pulso")

  correr <- function(...) {
    salida <- suppressWarnings(system2(
      file.path(R.home("bin"), "Rscript"),
      c(shQuote(script), "--origen", shQuote(origen), "--destino", shQuote(destino), "--slug", "s", ...),
      stdout = TRUE, stderr = TRUE, env = "PROSECNUR_ANON_SALT=sal-de-prueba"
    ))
    list(salida = salida, estado = attr(salida, "status") %||% 0L)
  }

  r <- correr()
  expect_identical(as.integer(r$estado), 1L, info = paste(r$salida, collapse = "\n"))
  expect_true(any(grepl("valores originales en el estado: 1", r$salida)))
  expect_true(any(grepl("FALLA.*xlsform_forms", r$salida)))
  expect_false(file.exists(destino))
  .sin_originales(r$salida, c("Maria Torres Vega", "Jose Ruiz Campos"))

  r2 <- correr("--aceptar-originales")
  expect_true(any(grepl("AVISO: se aceptan 1 valor\\(es\\) originales en xlsform_forms", r2$salida)),
              info = paste(r2$salida, collapse = "\n"))
  expect_false(any(grepl("FALLA: quedan", r2$salida)))
  # Aceptar los originales no autoriza a imprimirlos.
  .sin_originales(r2$salida, c("Maria Torres Vega", "Jose Ruiz Campos"))
  # Ni la ruta completa: sólo el nombre del archivo.
  expect_false(any(grepl(dirname(origen), r2$salida, fixed = TRUE)))
})

test_that("los hallazgos del detector salen sin el valor encontrado", {
  h <- data.frame(ruta = "state$x", columna = "comentario", tipo = "correo", n = 1L,
                  ejemplo = "persona.sintetica@ejemplo.org", stringsAsFactors = FALSE)
  out <- .pulso_pii_hallazgos_para_consola(h)
  expect_identical(names(out), c("ruta", "columna", "tipo", "n"))
  expect_false(any(grepl("ejemplo.org", utils::capture.output(print(out)), fixed = TRUE)))
})

test_that("el script con --verificar falla por un correo y no lo imprime", {
  skip_if_not_installed("zip")
  script <- normalizePath(testthat::test_path("..", "..", "scripts", "pulso_anonimizar.R"), mustWork = FALSE)
  skip_if_not(file.exists(script), "sin el script del repo")

  correo <- "persona.sintetica@ejemplo.org"
  stage <- tempfile("pii-script-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  estado <- list(monitoreo_snapshot = list(data = data.frame(
    comentario = c(paste("escribir a", correo), "sin novedad"), stringsAsFactors = FALSE
  )))
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(jsonlite::toJSON(list(format_version = 1, project_name = "pii"), auto_unbox = TRUE),
             file.path(stage, "manifest.json"))
  fixture <- tempfile(fileext = ".pulso")
  zip::zip(zipfile = fixture, files = list.files(stage), root = stage)

  salida <- suppressWarnings(system2(
    file.path(R.home("bin"), "Rscript"), c(shQuote(script), "--verificar", shQuote(fixture)),
    stdout = TRUE, stderr = TRUE
  ))
  todo <- paste(salida, collapse = "\n")
  expect_identical(as.integer(attr(salida, "status") %||% 0L), 1L, info = todo)
  expect_true(grepl("FALLA", todo), info = todo)
  expect_true(grepl("correo", todo), info = todo)
  expect_true(grepl("comentario", todo), info = todo)
  expect_false(grepl(correo, todo, fixed = TRUE), info = todo)
  expect_false(grepl("ejemplo.org", todo, fixed = TRUE), info = todo)
})

# -----------------------------------------------------------------------------
# El destino nunca es el origen
# -----------------------------------------------------------------------------
#
# Con `--destino` igual a `--origen`, un fallo borraba el .pulso del cliente:
# el script borra el destino cuando el fixture no pasa sus controles, y las
# funciones lo borran antes de escribirlo.

.pulso_de_prueba <- function() {
  stage <- tempfile("anon-mismo-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  saveRDS(list(monitoreo_snapshot = list(data = data.frame(
    nombre_completo = c("Maria Torres Vega", "Jose Ruiz Campos"), stringsAsFactors = FALSE
  ))), file.path(stage, "state.rds"))
  writeLines(jsonlite::toJSON(list(format_version = 1, project_name = "m"), auto_unbox = TRUE),
             file.path(stage, "manifest.json"))
  dir_out <- tempfile("anon-mismo-out-"); dir.create(dir_out)
  origen <- file.path(normalizePath(dir_out), "cliente.pulso")
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)
  origen
}

.md5 <- function(p) unname(tools::md5sum(p))

.en_carpeta <- function(dir, expr) {
  viejo <- setwd(dir)
  on.exit(setwd(viejo), add = TRUE)
  force(expr)
}

test_that("las dos funciones se niegan a escribir sobre el origen", {
  skip_if_not_installed("zip")
  origen <- .pulso_de_prueba()
  antes <- .md5(origen)

  expect_error(pulso_anonimizar_archivo(origen, origen, sal = "s"), "mismo archivo")
  expect_error(pulso_anonimizar_encuestadores_archivo(origen, origen, sal = "s"), "mismo archivo")
  # Ruta relativa contra absoluta del mismo archivo.
  .en_carpeta(dirname(origen), {
    expect_error(pulso_anonimizar_archivo(basename(origen), origen, sal = "s"), "mismo archivo")
    expect_error(pulso_anonimizar_archivo(origen, file.path(".", basename(origen)), sal = "s"), "mismo archivo")
  })
  # Por un enlace simbólico.
  enlace <- file.path(tempdir(), paste0("enlace-", basename(tempfile()), ".pulso"))
  if (isTRUE(file.symlink(origen, enlace))) {
    on.exit(unlink(enlace), add = TRUE)
    expect_error(pulso_anonimizar_archivo(origen, enlace, sal = "s"), "mismo archivo")
  }
  expect_true(file.exists(origen))
  expect_identical(.md5(origen), antes)

  # Y un destino distinto sigue funcionando.
  otro <- file.path(dirname(origen), "anonimizado.pulso")
  expect_no_error(pulso_anonimizar_archivo(origen, otro, sal = "s"))
  expect_identical(.md5(origen), antes)
})

test_that("el script no borra el origen con --destino igual a --origen, ni con la ruta relativa", {
  skip_if_not_installed("zip")
  script <- normalizePath(testthat::test_path("..", "..", "scripts", "pulso_anonimizar.R"), mustWork = FALSE)
  skip_if_not(file.exists(script), "sin el script del repo")
  origen <- .pulso_de_prueba()
  antes <- .md5(origen)

  correr <- function(o, d) {
    salida <- suppressWarnings(system2(
      file.path(R.home("bin"), "Rscript"),
      c(shQuote(script), "--origen", shQuote(o), "--destino", shQuote(d)),
      stdout = TRUE, stderr = TRUE, env = "PROSECNUR_ANON_SALT=sal-de-prueba"
    ))
    list(salida = salida, estado = as.integer(attr(salida, "status") %||% 0L))
  }

  r <- correr(origen, origen)
  expect_false(r$estado == 0L, info = paste(r$salida, collapse = "\n"))
  expect_true(any(grepl("mismo archivo", r$salida)), info = paste(r$salida, collapse = "\n"))
  expect_true(file.exists(origen))
  expect_identical(.md5(origen), antes)

  r2 <- .en_carpeta(dirname(origen), correr(basename(origen), origen))
  expect_false(r2$estado == 0L, info = paste(r2$salida, collapse = "\n"))
  expect_true(any(grepl("mismo archivo", r2$salida)), info = paste(r2$salida, collapse = "\n"))
  expect_true(file.exists(origen))
  expect_identical(.md5(origen), antes)
})
