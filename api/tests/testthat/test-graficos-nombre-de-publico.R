# El nombre de un público cuando la base solo tiene el título de su encuesta (mazo de propuestas de Acreditación y DCI,
# 2026-12-28): dos públicos con la misma encuesta se llamaban igual, y los gráficos mostraban la clave con guiones bajos.

.np_titulo <- "Encuesta de comunicación interna de la Universidad"
.np_sesion <- function(...) list(estudio = list(bases = list(...)))
.np_base <- function(alias, titulo = alias) list(source_alias = alias, source_title = titulo)
.np_rotulo <- function(s, b) .tablero_rotulo_base(s, list(), b)[c("rotulo", "origen")]

test_that("el título de la encuesta no es el nombre del público", {
  s <- .np_sesion(estudiantes = .np_base(.np_titulo), docentes_adm_egresados = .np_base(.np_titulo))
  expect_identical(.np_rotulo(s, "estudiantes"), list(rotulo = "Estudiantes", origen = "nombre"))
  expect_identical(.np_rotulo(s, "docentes_adm_egresados")$rotulo, "Docentes Adm Egresados")
  expect_identical(.np_rotulo(.np_sesion(estudiantes = .np_base(.np_titulo)), "estudiantes")$rotulo, "Estudiantes")   # también con una sola base
})

test_that("un nombre puesto, o la única pista que hay, se conserva", {
  nombre <- "Docentes, administrativos y egresados"
  s <- .np_sesion(docentes_adm_egresados = .np_base(nombre), estudiantes = .np_base("Estudiantes de la PUCP", .np_titulo))
  expect_identical(.np_rotulo(s, "docentes_adm_egresados"), list(rotulo = nombre, origen = "carga"))
  expect_identical(.np_rotulo(s, "estudiantes")$rotulo, "Estudiantes de la PUCP")
  # Una clave que no dice nada, o que salió del propio título, deja el alias como estaba.
  s <- .np_sesion(base_2 = .np_base(.np_titulo), encuesta_de_comunicacion = .np_base(.np_titulo))
  expect_identical(.np_rotulo(s, "base_2")$rotulo, .np_titulo)
  expect_identical(.np_rotulo(s, "encuesta_de_comunicacion")$rotulo, .np_titulo)
})

test_that("dos bases con el mismo nombre no se funden en una fila de las síntesis", {
  previa <- options(prosecnur.rotulos_base = list(base_1 = .np_titulo, base_2 = .np_titulo)); on.exit(options(previa))
  expect_identical(.panorama_rotulo_publico(c("base_1", "base_2", "base_1"), c("base_1", "base_2")), c("Base 1", "Base 2", "Base 1"))
  expect_identical(.panorama_rotulo_publico(c("base_1", "base_1"), "base_1"), rep(.np_titulo, 2))
})

test_that("la brecha entre dos públicos los nombra en la leyenda y en la diferencia, y sus colores los siguen", {
  d <- data.frame(eje = "A", grupo = factor(c("docentes", "estudiantes_de_pregrado"), levels = c("docentes", "estudiantes_de_pregrado")), valor = c(80, 70))
  r <- .dumbbell_nombrar_publicos(list(data = d, colores_grupos = c(estudiantes_de_pregrado = "#112233", otro = "#445566")))
  expect_identical(levels(r$data$grupo), c("Docentes", "Estudiantes de pregrado"))
  expect_identical(names(r$colores_grupos), c("Estudiantes de pregrado", "otro"))
  expect_identical(.dumbbell_nombrar_publicos(list(data = d))$colores_grupos, NULL)
})

test_that("las divergentes abrevian el nombre del público y no la clave", {
  previa <- options(prosecnur.rotulos_base = list(doc_adm = "Personal docente")); on.exit(options(previa))
  expect_identical(.divergentes_abreviaturas(c("doc_adm", "estudiantes")), c(doc_adm = "Per.", estudiantes = "Est."))
})

test_that("el pie escribe completos los públicos que el gráfico compara cuando la base solo tiene su clave", {
  previa <- options(prosecnur.rotulos_base = NULL, prosecnur.base_sufijos = list()); on.exit(options(previa))
  tab <- function(op) function(cref, filtros, source) data.frame(Opciones = op, n = seq_along(op), stringsAsFactors = FALSE)
  el <- p_puntos_comparativos("docentes_adm_egresados$q1", "docentes_adm_egresados$pub", corte = "1")
  pie <- function(op, texto = "Base: 193 docentes adm egresados.") .base_con_publicos_del_cruce(texto, el, "docentes_adm_egresados", tab(op))
  expect_identical(pie(c("Docentes", "Administrativos", "Egresados")), "Base: 193 docentes, administrativos y egresados.")
  expect_identical(pie(c("Mujer", "Hombre")), "Base: 193 docentes adm egresados.")
  expect_identical(pie(c("Docentes", "Egresados"), "Base: 193"), "Base: 193")
  options(prosecnur.rotulos_base = list(docentes_adm_egresados = "Comunidad universitaria"))
  expect_identical(pie(c("Docentes", "Egresados"), "Base: 193 comunidad universitaria"), "Base: 193 comunidad universitaria")
})

test_that("una opción marcada va entre paréntesis en el pie y no ocupa el lugar del público", {
  inst <- list(survey = data.frame(name = c("pA", "pub"), type = c("select_multiple med", "select_one pb"), list_name = c("med", "pb"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c("med", "pb"), name = c("3", "1"), label = c("Redes sociales", "Estudiantes de pregrado"), stringsAsFactors = FALSE))
  expect_identical(.base_parte_filtrada("93", "estudiantes", list(pA = "3"), inst), "93 estudiantes (redes sociales)")
  expect_identical(.base_parte_filtrada("118", "estudiantes", list(pub = "1"), inst), "118 estudiantes de pregrado")
})

test_that("la enumeración del pie usa \"e\" delante de i", {
  expect_identical(.base_lista(c("pregrado", "posgrado", "intercambio")), "pregrado, posgrado e intercambio")
  expect_identical(.base_lista(c("docentes", "hijos")), "docentes e hijos")
  expect_identical(.base_lista(c("agua", "hielo")), "agua y hielo")
})

test_that("el mapa de calor de la síntesis queda centrado y sus celdas toman el ancho que los rótulos no usan", {
  espec <- list(tipo = "sintesis_calor", publicos = c("Estudiantes", "Docentes"), items = letters[1:4], rotulos = c("Redes sociales", "Correo", "Radio", "Afiches"))
  g <- .lam_sint_geom(espec); z <- .lam_sint_zona(); ancho <- g$wr + 0.15 + 2 * g$wc
  expect_lt(g$wr, 1.8); expect_gt(g$wc, 1.5)
  expect_equal(g$z$x0 + ancho / 2, (z$x0 + z$x1) / 2, tolerance = 0.01)
})
