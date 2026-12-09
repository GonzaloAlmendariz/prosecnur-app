test_that("clasifica columnas PII por nombre y descarta enunciados de pregunta", {
  expect_equal(.pulso_pii_clasificar_columna("Apellidos y nombres"), "nombre")
  expect_equal(.pulso_pii_clasificar_columna("CORREO PUCP"), "correo")
  expect_equal(.pulso_pii_clasificar_columna("celular"), "telefono")
  expect_equal(.pulso_pii_clasificar_columna("Telefono de reemplazo (Celular)"), "telefono")
  expect_equal(.pulso_pii_clasificar_columna("Código PUCP"), "documento")
  expect_equal(.pulso_pii_clasificar_columna("_geolocation"), "gps")
  expect_equal(.pulso_pii_clasificar_columna("gps_inicio"), "gps")

  # El instrumento de acreditación tiene ítems cuyo ENUNCIADO menciona "correo
  # electrónico". Son respuestas de escala, no campos de contacto: si el
  # anonimizador los pisara, destruiría la data analítica del fixture.
  enunciado <- paste0(
    "q0030__la_informaci_on_sobre_la_formaci_on_que_brinda_la_facultad_est_a_",
    "disponible_v_ia_web_p_agina_oficial_correo_electr_onico_redes_sociales"
  )
  expect_true(is.na(.pulso_pii_clasificar_columna(enunciado)))

  expect_true(is.na(.pulso_pii_clasificar_columna("edad")))
  expect_true(is.na(.pulso_pii_clasificar_columna("distrito")))
})

test_that("los seudonimos son estables y preservan la forma del original", {
  df <- data.frame(
    `Apellidos y nombres` = c("Rojas Vargas, Maria", "Quispe Huaman, Jose", NA),
    correo = c("mrojas@pucp.edu.pe", "jquispe@gmail.com", ""),
    celular = c("987654321", "912345678", NA),
    dni = c("40123456", "07654321", NA),
    check.names = FALSE, stringsAsFactors = FALSE
  )

  a <- pulso_anonimizar_data(df, sal = "sal-de-prueba")
  b <- pulso_anonimizar_data(df, sal = "sal-de-prueba")
  expect_identical(a$data, b$data)

  # Sal distinta -> resultado distinto (los fixtures no son correlacionables).
  c <- pulso_anonimizar_data(df, sal = "otra-sal")
  expect_false(identical(a$data$correo[[1]], c$data$correo[[1]]))

  # Forma preservada.
  expect_true(all(grepl("@", a$data$correo[1:2])))
  expect_equal(nchar(a$data$celular[1:2]), c(9L, 9L))
  expect_true(all(substr(a$data$celular[1:2], 1, 1) == "9"))
  expect_equal(nchar(a$data$dni[1:2]), c(8L, 8L))

  # El dominio institucional pasa a una etiqueta neutra y estable bajo el TLD
  # reservado `example.test` (decisión del 9 dic 2026): ni el dominio real ni
  # su nombre como prefijo sobreviven, porque en un repo público decían de qué
  # institución eran las personas. El mismo dominio da la misma etiqueta.
  expect_true(grepl("@dominio-[0-9a-f]{4}\\.example\\.test$", a$data$correo[[1]]))
  expect_false(grepl("pucp", a$data$correo[[1]]))
  expect_identical(
    .pulso_pii_dominio_neutro("pucp.edu.pe"),
    .pulso_pii_dominio_neutro("PUCP.edu.pe")
  )
  expect_identical(sub(".*@", "", a$data$correo[[1]]), .pulso_pii_dominio_neutro("pucp.edu.pe"))
  expect_identical(.pulso_pii_dominio_neutro("gmail.com"), "gmail.com.example.test")

  # Nada del original sobrevive.
  expect_false(any(grepl("Rojas|Vargas|Maria", a$data$`Apellidos y nombres`, ignore.case = TRUE)))
  expect_false(any(grepl("mrojas", a$data$correo, ignore.case = TRUE)))

  # Los vacíos siguen vacíos: el patrón de faltantes es dato metodológico.
  expect_true(is.na(a$data$celular[[3]]) || !nzchar(a$data$celular[[3]]))
})

test_that("valores repetidos reciben el mismo seudonimo (las uniones siguen cerrando)", {
  df <- data.frame(
    responsable = c("Ana Torres", "Ana Torres", "Luis Prado"),
    stringsAsFactors = FALSE
  )
  a <- pulso_anonimizar_data(df, sal = "s")
  expect_equal(a$data$responsable[[1]], a$data$responsable[[2]])
  expect_false(a$data$responsable[[1]] == a$data$responsable[[3]])
})

test_that("sobrevive a nombres de columna duplicados y vacios", {
  # Caso real: el .pulso de ACNUR ACG trae una base cuyos nombres de columna se
  # repiten y alguno viene vacío. Recorrer el data.frame por nombre reventaba
  # con "subindice fuera de los limites"; el recorrido va por posicion.
  df <- data.frame(
    a = c("Rojas Vargas, Maria", "Quispe Huaman, Jose"),
    b = c("otro texto cualquiera", "mas texto sin interes"),
    c = c("dato", "dato"),
    stringsAsFactors = FALSE
  )
  names(df) <- c("Nombres", "", "Nombres")

  expect_no_error(res <- pulso_anonimizar_data(df, sal = "dup"))
  expect_equal(ncol(res$data), 3L)
  # Las dos columnas llamadas "Nombres" se anonimizaron; la vacía quedó fuera
  # de la clasificacion por nombre y se trata como texto comun.
  expect_false(any(grepl("Rojas|Vargas", res$data[[1]], ignore.case = TRUE)))
  expect_no_error(pulso_anonimizar_abiertas(res$data, res$diccionario, sal = "dup"))
})

test_that("los inputs duplicados por contenido se colapsan a uno solo", {
  # Caso real: el marco muestral de HSVG viajaba dos veces, 11.5 MB cada copia,
  # bajo dos file_id distintos. Como los ids difieren, `build_pulso` los trata
  # como inputs separados y ambos entran al .pulso.
  stage <- tempfile("dup-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  dir.create(file.path(stage, "files"))

  fid_a <- "11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
  fid_b <- "22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
  contenido <- "col1,col2\n1,2\n"
  writeLines(contenido, file.path(stage, "files", paste0(fid_a, "__marco.csv")))
  writeLines(contenido, file.path(stage, "files", paste0(fid_b, "__marco.csv")))

  estado <- list(
    files = stats::setNames(
      list(list(original_name = "marco.csv"), list(original_name = "marco.csv")),
      c(fid_a, fid_b)
    ),
    estudio = list(bases = list(
      base_1 = list(data_file_id = fid_a),
      base_2 = list(data_file_id = fid_b)
    ))
  )

  res <- .pulso_anon_deduplicar_files(estado, file.path(stage, "files"))

  expect_equal(res$eliminados, fid_b)
  expect_equal(length(list.files(file.path(stage, "files"))), 1L)
  # La referencia de la base 2 se reapunta al canónico: no queda colgando.
  expect_equal(res$estado$estudio$bases$base_2$data_file_id, fid_a)
  expect_equal(names(res$estado$files), fid_a)
})

test_that("no se deduplican archivos de contenido distinto", {
  stage <- tempfile("nodup-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  dir.create(file.path(stage, "files"))
  writeLines("uno", file.path(stage, "files", "aaa__x.csv"))
  writeLines("dos", file.path(stage, "files", "bbb__y.csv"))

  res <- .pulso_anon_deduplicar_files(list(files = list(aaa = 1, bbb = 2)),
                                      file.path(stage, "files"))
  expect_equal(length(res$eliminados), 0L)
  expect_equal(length(list.files(file.path(stage, "files"))), 2L)
})

test_that("el GPS se desplaza en bloque y preserva la geometria relativa", {
  df <- data.frame(
    `_geolocation` = c("-12.046374 -77.042793 150 5", "-12.056374 -77.052793 152 4", NA),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  a <- pulso_anonimizar_data(df, sal = "geo")

  parse_pt <- function(x) as.numeric(strsplit(x, " ")[[1]][1:2])
  o1 <- parse_pt(df$`_geolocation`[[1]]); o2 <- parse_pt(df$`_geolocation`[[2]])
  n1 <- parse_pt(a$data$`_geolocation`[[1]]); n2 <- parse_pt(a$data$`_geolocation`[[2]])

  # Los puntos se movieron...
  expect_false(isTRUE(all.equal(o1, n1)))
  # ...pero la distancia entre ellos es la misma (desplazamiento rígido).
  expect_equal(o1 - o2, n1 - n2, tolerance = 1e-9)

  # Altitud y precisión intactas: alimentan filtros de calidad de captura.
  expect_equal(strsplit(a$data$`_geolocation`[[1]], " ")[[1]][3:4], c("150", "5"))
})

test_that("el barrido de abiertas reemplaza nombres sueltos dentro del texto", {
  df <- data.frame(
    entrevistado = c("Rojas Vargas, Maria", "Quispe Huaman, Jose"),
    comentario_open = c(
      "La senora Rojas me atendio muy bien en el modulo",
      "Converse con Jose sobre el tramite pendiente y quedo claro"
    ),
    stringsAsFactors = FALSE
  )
  a <- pulso_anonimizar_data(df, sal = "abiertas")
  b <- pulso_anonimizar_abiertas(a$data, a$diccionario)

  expect_gt(b$reemplazos, 0L)
  expect_false(any(grepl("\\bRojas\\b", b$data$comentario_open, ignore.case = TRUE)))
  expect_false(any(grepl("\\bJose\\b", b$data$comentario_open, ignore.case = TRUE)))
  # El resto del texto sobrevive: la abierta sigue siendo codificable.
  expect_true(grepl("me atendio muy bien", b$data$comentario_open[[1]]))
})

test_that("el barrido de abiertas redacta contactos sueltos con marcador explicito", {
  # Estos contactos NO pasan por ninguna columna clasificada: están escritos
  # dentro del texto. Es el hueco que deja la clasificación por nombre.
  df <- data.frame(
    observacion = c(
      "Pidio que le escriban a jperez@pucp.edu.pe para coordinar la visita",
      "Dejo su celular 987654321 y su documento 40123456 para el seguimiento"
    ),
    stringsAsFactors = FALSE
  )
  b <- pulso_anonimizar_abiertas(df, diccionario = character(), sal = "s")

  expect_false(any(grepl("jperez@pucp\\.edu\\.pe", b$data$observacion)))
  expect_false(any(grepl("987654321", b$data$observacion)))
  expect_false(any(grepl("40123456", b$data$observacion)))

  # Marcador explícito, no un seudónimo con forma de dato real: un revisor debe
  # poder distinguir "esto fue redactado" de "esto se filtró".
  expect_true(grepl("[correo]", b$data$observacion[[1]], fixed = TRUE))
  expect_true(grepl("[celular]", b$data$observacion[[2]], fixed = TRUE))
  expect_true(grepl("[documento]", b$data$observacion[[2]], fixed = TRUE))

  # El tema de la abierta sobrevive: sigue siendo codificable.
  expect_true(grepl("para coordinar la visita", b$data$observacion[[1]]))
  expect_true(grepl("para el seguimiento", b$data$observacion[[2]]))
})

test_that("F111 · una dimension categorica de etiqueta larga no entra al barrido", {
  # El caso real: `Facultad` tiene 18 niveles en 136,284 filas pero promedia 20
  # caracteres, y el test de prosa la ascendia por el largo. Un apellido del
  # estudio que coincide con una palabra del dominio ("COMUN") la destruia, y
  # como las categorias de la suite de criterios NO se anonimizan, el fixture
  # quedaba sin poder casar sus criterios contra sus datos.
  facultades <- c(
    "CIENCIAS Y ARTES DE LA COMUN.", "ESTUDIOS GENERALES LETRAS",
    "GASTRONOMIA, HOTELERIA Y TURISMO", "ARQUITECTURA Y URBANISMO",
    "LETRAS Y CIENCIAS HUMANAS", "GESTION Y ALTA DIRECCION"
  )
  df <- data.frame(
    entrevistado = rep(c("Comun Bustamante", "Aire Gabriela"), length.out = 300),
    facultad = rep(facultades, length.out = 300),
    stringsAsFactors = FALSE
  )
  # Precondiciones del caso: pocos niveles, etiqueta larga. Si cambian, el test
  # deja de vigilar lo que dice vigilar.
  expect_lt(length(unique(df$facultad)) / nrow(df), 0.05)
  expect_gt(mean(nchar(df$facultad)), 15)

  a <- pulso_anonimizar_data(df, sal = "f111")
  b <- pulso_anonimizar_abiertas(a$data, a$diccionario)

  expect_identical(b$data$facultad, df$facultad)
  expect_false("facultad" %in% b$columnas)
  # Y el nombre de persona sigue seudonimizado: el veto no relaja la PII real.
  expect_false(any(grepl("Comun|Bustamante", a$data$entrevistado)))
})

test_that("F111 · el veto categorico no apaga la redaccion de contactos", {
  # El veto solo apaga el barrido de NOMBRES. Correos, celulares y documentos
  # se redactan en toda columna de texto, vetada o no: es la garantia dura.
  df <- data.frame(
    canal_de_contacto = rep(
      c("Coordinar por jperez@pucp.edu.pe", "Coordinar por el 987654321"),
      length.out = 240
    ),
    stringsAsFactors = FALSE
  )
  expect_lt(length(unique(df$canal_de_contacto)) / nrow(df), 0.05)

  b <- pulso_anonimizar_abiertas(df, diccionario = character(), sal = "f111")

  expect_false(any(grepl("jperez@pucp\\.edu\\.pe", b$data$canal_de_contacto)))
  expect_false(any(grepl("987654321", b$data$canal_de_contacto)))
  expect_true(any(grepl("[correo]", b$data$canal_de_contacto, fixed = TRUE)))
  expect_true(any(grepl("[celular]", b$data$canal_de_contacto, fixed = TRUE)))
})

test_that("F111 · una letra fuera del alfabeto no parte la palabra en dos", {
  # `Ü` no estaba en la clase enumerada, asi que «LINGUISTICA» con dieresis se
  # partia en `LING` + `ISTICA` y un apellido `Ling` entraba DENTRO de la
  # palabra: «LoayzaÜÍSTICA». Le pasa a la prosa, que el veto no cubre.
  df <- data.frame(
    entrevistado = c("Ling Rojas", "Ling Rojas", "Ling Rojas", "Ling Rojas"),
    comentario = c(
      "Estudia LINGÜÍSTICA CON MENCIÓN EN ESTUDIOS ANDINOS desde el ciclo pasado",
      "Pregunto por la mencion en LINGÜÍSTICA y quedo conforme con la respuesta",
      "El curso de LINGÜÍSTICA aplicada le resulto util para su investigacion",
      "Converse con Ling sobre el tramite pendiente y quedo todo claro"
    ),
    stringsAsFactors = FALSE
  )
  a <- pulso_anonimizar_data(df, sal = "f111")
  b <- pulso_anonimizar_abiertas(a$data, a$diccionario)

  # La palabra sobrevive entera: ningun reemplazo por dentro.
  expect_true(all(grepl("LINGÜÍSTICA", b$data$comentario[1:3], fixed = TRUE)))
  # Y el apellido suelto SI se reemplaza: el barrido sigue haciendo su trabajo.
  expect_false(grepl("\\bLing\\b", b$data$comentario[[4]]))
})

test_that("pulso_detectar_pii encuentra PII residual y acepta un fixture limpio", {
  crear_pulso <- function(path, data) {
    stage <- tempfile("mk-pulso-"); dir.create(stage, recursive = TRUE)
    on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
    saveRDS(list(monitoreo_snapshot = list(data = data)), file.path(stage, "state.rds"))
    writeLines(
      jsonlite::toJSON(list(format_version = 1, project_name = "test"), auto_unbox = TRUE),
      file.path(stage, "manifest.json")
    )
    zip::zip(zipfile = path, files = list.files(stage), root = stage)
    path
  }

  sucio <- crear_pulso(
    tempfile(fileext = ".pulso"),
    data.frame(
      nota = c("escribir a mrojas@pucp.edu.pe", "llamar al 987654321"),
      stringsAsFactors = FALSE
    )
  )
  hallazgos <- pulso_detectar_pii(sucio)
  expect_gt(nrow(hallazgos), 0L)
  expect_true(all(c("correo", "celular_pe") %in% hallazgos$tipo))

  limpio <- crear_pulso(
    tempfile(fileext = ".pulso"),
    data.frame(
      nota = c("sin datos de contacto", "todo en orden"),
      distrito = c("Villa Sur", "Villa Norte"),
      stringsAsFactors = FALSE
    )
  )
  expect_equal(nrow(pulso_detectar_pii(limpio)), 0L)
})

test_that("anonimizar un .pulso completo deja el archivo sin PII detectable", {
  origen <- tempfile(fileext = ".pulso")
  stage <- tempfile("src-pulso-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)

  estado <- list(
    monitoreo_snapshot = list(
      data = data.frame(
        `Apellidos y nombres` = c("Rojas Vargas, Maria", "Quispe Huaman, Jose"),
        email = c("mrojas@pucp.edu.pe", "jquispe@pucp.edu.pe"),
        celular = c("987654321", "912345678"),
        `_geolocation` = c("-12.046374 -77.042793 150 5", "-12.056374 -77.052793 152 4"),
        comentario = c(
          "hable con Maria Rojas, dejo el correo mrojas@pucp.edu.pe",
          "sin novedad, su celular es 912345678"
        ),
        check.names = FALSE, stringsAsFactors = FALSE
      )
    ),
    estudio = list(bases = list(base_1 = list(nombre = "base_1", n_filas = 2)))
  )
  saveRDS(estado, file.path(stage, "state.rds"))
  writeLines(
    jsonlite::toJSON(list(format_version = 1, project_name = "origen"), auto_unbox = TRUE),
    file.path(stage, "manifest.json")
  )
  zip::zip(zipfile = origen, files = list.files(stage), root = stage)

  destino <- tempfile(fileext = ".pulso")
  reporte <- pulso_anonimizar_archivo(origen, destino, sal = "sal-fixture", slug = "prueba")

  expect_true(file.exists(destino))
  expect_equal(reporte$schema, PULSO_ANONIMIZACION_SCHEMA)
  expect_gt(reporte$n_nombres_seudonimizados, 0L)

  # El gate: cero PII detectable en las columnas que el anonimizador no
  # garantiza por construcción (incluida `comentario`, que traía un correo y un
  # celular escritos dentro del texto).
  expect_equal(nrow(pulso_detectar_pii(destino)), 0L)

  # Contraprueba de que el gate no pasa por estar mirando a otro lado: con
  # `incluir_columnas_pii` sí ve las columnas estructuradas, y ahí los
  # seudónimos legítimos aparecen justamente porque conservan la forma.
  expect_gt(nrow(pulso_detectar_pii(destino, incluir_columnas_pii = TRUE)), 0L)

  # La estructura sobrevive: mismas filas, mismas columnas, base intacta.
  stage2 <- tempfile("dst-"); dir.create(stage2)
  zip::unzip(destino, exdir = stage2)
  s2 <- readRDS(file.path(stage2, "state.rds"))
  expect_equal(nrow(s2$monitoreo_snapshot$data), 2L)
  expect_equal(names(s2$monitoreo_snapshot$data), names(estado$monitoreo_snapshot$data))
  expect_equal(s2$estudio$bases$base_1$n_filas, 2)

  # El manifest declara la procedencia.
  manifest <- jsonlite::fromJSON(file.path(stage2, "manifest.json"), simplifyVector = FALSE)
  expect_true(isTRUE(manifest$anonimizacion$aplicada))
  expect_equal(manifest$anonimizacion$slug, "prueba")
})

# ---------------------------------------------------------------------------
# F110 · "Nombre de X" cuando X no es una persona
#
# El patrón `nombre` casa por subcadena, así que "Nombre del curso" caía en el
# cajón de las personas y sus valores se sustituían por nombres inventados.
# Medido en la app sobre un proyecto de referencia: la superficie de Cálculo de
# muestra mostraba nombres de personas donde van cursos y facultades. Un fixture
# así fabrica bugs fantasma — se diagnostica el motor por un defecto que puso la
# anonimización.
#
# Aquí no hay red debajo: `pulso_detectar_pii` busca correos, celulares y DNIs
# por valor, NO nombres, y además salta las columnas que este clasificador
# marca. Por eso los verdaderos positivos se fijan uno a uno.
# ---------------------------------------------------------------------------

test_that("nombre de una COSA no se clasifica como persona", {
  for (col in c(
    "Nombre del curso", "nombre de curso", "Nombres del curso",
    "Nombre de la asignatura", "Nombre de la materia",
    "Nombre del programa", "Nombre del proyecto",
    "Nombre de archivo", "Nombre de la hoja", "Nombre de columna",
    "Nombre del campo", "Nombre de la variable", "Nombre de la base",
    "Nombre del formulario", "Nombre del módulo"
  )) {
    expect_true(
      is.na(.pulso_pii_clasificar_columna(col)),
      info = sprintf("'%s' no designa a una persona", col)
    )
  }
})

test_that("nombre de una PERSONA sigue siendo PII", {
  # Los verdaderos positivos se fijan uno a uno porque un falso negativo aquí
  # no lo caza ningún gate posterior: es una fuga.
  for (col in c(
    "Nombre Completo", "Nombre de docente", "Nombre del docente",
    "Nombre del responsable", "Nombre del entrevistado", "Nombre del encuestado",
    "Nombres", "Nombre", "Apellidos", "Apellido paterno",
    "nombre del estudiante", "Nombre del alumno", "Nombre del contacto",
    "Nombre del titular", "Docente", "Responsable"
  )) {
    expect_identical(
      .pulso_pii_clasificar_columna(col), "nombre",
      info = sprintf("'%s' designa a una persona", col)
    )
  }
})

test_that("la excepcion solo desactiva el cajon nombre, no los demas", {
  # Un rótulo puede nombrar una cosa Y traer contacto. Gana el contacto.
  expect_identical(.pulso_pii_clasificar_columna("Nombre del curso y correo"), "correo")
  expect_identical(.pulso_pii_clasificar_columna("Nombre de archivo / celular"), "telefono")
})

test_that("las columnas reales del catalogo de curso-horario se clasifican bien", {
  # Las 19 columnas medidas en la hoja de curso-horario de un proyecto real.
  cols <- c(
    "Curso-Horario", "Curso", "Nombre del curso", "Nivel del curso", "Horario",
    "Sesiones y aula", "Facultad", "Carrera", "Modalidad", "Tipo de curso",
    "Condición", "Matriculados", "Docente", "Nombre de docente", "Correo PUCP",
    "Correo alternativo", "Celular", "Correo Agora", "Tipo de docente"
  )
  tipos <- vapply(cols, .pulso_pii_clasificar_columna, character(1))
  esperado_pii <- c("Docente", "Nombre de docente", "Correo PUCP",
                    "Correo alternativo", "Celular", "Correo Agora")
  expect_setequal(names(tipos)[!is.na(tipos)], esperado_pii)
  # La del curso deja de ser PII; las de personas y contacto siguen siéndolo.
  expect_true(is.na(tipos[["Nombre del curso"]]))
  expect_identical(unname(tipos[["Nombre de docente"]]), "nombre")
  expect_identical(unname(tipos[["Celular"]]), "telefono")
})

# ---------------------------------------------------------------------------
# El detector reconoce los seudónimos de correo emitidos ANTES de que el
# anonimizador marcara el dominio con `.example.test`.
#
# Los fixtures de esa época llevan correos con forma real
# (`carla.valdiviaf4f@pucp.edu.pe`) y el gate los reportaba todos: 5 hallazgos
# en `hsvg2026`, 6 en `acrconta`, ninguno accionable. Un gate que lleva meses
# rojo deja de leerse, y entonces no protege de nada.
#
# La firma que los distingue es el LOCAL-PART, que no cambió entre versiones:
# `nombre.apellido` + 3 hex, con nombre y apellido de dos catálogos cerrados.
# Lo que estos tests fijan es la FRONTERA: qué se reconoce y qué no, porque una
# regla demasiado laxa aquí apaga el detector para correos reales.
.pii_pulso_con <- function(valores, columna = "correo_contacto") {
  path <- tempfile(fileext = ".pulso")
  stage <- tempfile("mk-legacy-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  df <- data.frame(x = valores, stringsAsFactors = FALSE)
  names(df) <- columna
  saveRDS(list(monitoreo_snapshot = list(data = df)), file.path(stage, "state.rds"))
  writeLines(
    jsonlite::toJSON(list(format_version = 1, project_name = "test"), auto_unbox = TRUE),
    file.path(stage, "manifest.json")
  )
  zip::zip(zipfile = path, files = list.files(stage), root = stage)
  path
}

test_that("los seudónimos de correo sin `.example.test` dejan de ser hallazgos", {
  # Muestra real de `hsvg2026`: nombre y apellido de los catálogos, 3 hex y el
  # dominio institucional intacto.
  legacy <- c(
    "carla.valdiviaf4f@pucp.edu.pe",
    "julia.ochoa57e@pucp.edu.pe",
    "gabriela.palacios725@pucp.edu.pe",
    "bruno.mendoza5d9@pucp.edu.pe"
  )
  expect_equal(nrow(pulso_detectar_pii(.pii_pulso_con(legacy))), 0L)

  # Y los de la versión actual siguen reconociéndose por el TLD reservado.
  expect_equal(
    nrow(pulso_detectar_pii(.pii_pulso_con("carla.valdiviaf4f@pucp.edu.pe.example.test"))),
    0L
  )
})

test_that("un correo real sobreviviente entre seudónimos se sigue marcando", {
  # EL test de la afinación. La comprobación es por VALOR y no por columna, así
  # que un correo auténtico mezclado con seudónimos no se cuela: es exactamente
  # el caso que el detector existe para atrapar, y el que una regla por columna
  # habría dejado pasar.
  mezcla <- c(
    "carla.valdiviaf4f@pucp.edu.pe",   # seudónimo
    "g.almendariz@pucp.edu.pe",        # REAL
    "julia.ochoa57e@pucp.edu.pe"       # seudónimo
  )
  h <- pulso_detectar_pii(.pii_pulso_con(mezcla))
  expect_equal(nrow(h), 1L)
  expect_identical(h$tipo, "correo")
  expect_identical(h$n, 1L)
  expect_true(grepl("g.almendariz", h$ejemplo, fixed = TRUE))
})

test_that("la firma del anonimizador no se confunde con un correo cualquiera", {
  # Cada caso rompe UNA de las tres condiciones de la firma. Si alguno dejara de
  # marcarse, la regla se habría vuelto una heurística de forma —«algo.algo123»—
  # y apagaría el detector para media libreta de direcciones.
  fuera_de_catalogo <- c(
    "zoraida.valdiviaf4f@pucp.edu.pe",  # nombre que no está en el catálogo
    "carla.mercadof4f@pucp.edu.pe",     # apellido que no está en el catálogo
    "carla.valdiviaxyz@pucp.edu.pe",    # sufijo no hexadecimal
    "carla.valdiviaf4@pucp.edu.pe",     # sufijo de 2, no de 3
    "carla.valdiviaf4f2@pucp.edu.pe",   # sufijo de 4
    "prefijo.carla.valdiviaf4f@pucp.edu.pe"  # la firma no ancla al inicio
  )
  h <- pulso_detectar_pii(.pii_pulso_con(fuera_de_catalogo))
  expect_equal(nrow(h), 1L)
  expect_identical(h$n, length(fuera_de_catalogo))
})
