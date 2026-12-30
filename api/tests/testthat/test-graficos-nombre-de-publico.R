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
  # Una lámina filtrada a un grupo ya lo nombra entero: no se le agrega otro.
  el <- p_puntos_comparativos("estudiantes$q1", "estudiantes$pub", corte = "1")
  filtrada <- function(texto) .base_con_publicos_del_cruce(texto, el, "estudiantes", tab(c("Estudiantes de pregrado", "Estudiantes de posgrado")))
  expect_identical(filtrada("Base: 45 estudiantes de posgrado."), "Base: 45 estudiantes de posgrado.")
  expect_identical(filtrada("Base: 172 estudiantes"), "Base: 172 estudiantes de pregrado y posgrado")
  options(prosecnur.rotulos_base = list(docentes_adm_egresados = "Comunidad universitaria"))
  expect_identical(pie(c("Docentes", "Egresados"), "Base: 193 comunidad universitaria"), "Base: 193 comunidad universitaria")
})

test_that("una clave que enumera públicos toma su nombre del plan, del formulario o de la base", {
  k <- "docentes_adm_egresados"; completo <- "Docentes, administrativos y egresados"; pub <- c("Estudiantes de posgrado", "Egresados", "Docentes", "Administrativos")
  con <- function(...) utils::modifyList(.np_sesion(estudiantes = .np_base(.np_titulo), docentes_adm_egresados = .np_base(.np_titulo)), list(...))
  rot <- function(s, b = k) .np_rotulo(s, b)$rotulo
  lista <- function(op, b = k) stats::setNames(list(list(choices = data.frame(list_name = c("sexo", "sexo", rep("pub", length(op))), label = c("Mujer", "Hombre", op), stringsAsFactors = FALSE))), b)
  columna <- function(x) stats::setNames(list(data.frame(texto = paste("comentario", seq_along(x)), pub = x, stringsAsFactors = FALSE)), k)
  expect_identical(rot(con(rp_inst_sources = lista(pub))), completo)                       # en el orden de la clave, sin el grupo que no nombra
  expect_identical(rot(con(analitica_rp_data_sources = columna(rep(pub, 50)))), completo)
  etiqueta <- function(x) list(plan = list(slides = list(list(payload = list(grafico = list(args = list(overrides = list(etiquetas_vars = stats::setNames(list(x), paste0(k, "$p5")))))))))) 
  expect_identical(rot(con(graficos_config = etiqueta("Docentes, administrativos y egresados"))), completo)
  # Sin un grupo claro por cada parte de la clave queda la clave: falta uno, hay dos para la misma o no son personas.
  for (op in list(c("Docentes", "Egresados"), c("Docentes", "Administrativos", "Egresados de pregrado", "Egresados de posgrado"))) expect_identical(rot(con(rp_inst_sources = lista(op))), "Docentes Adm Egresados")
  expect_identical(rot(con(graficos_config = etiqueta("Información a tiempo"))), "Docentes Adm Egresados")
  s <- .np_sesion(inicial_primaria = .np_base(.np_titulo), estudiantes_pregrado = .np_base(.np_titulo))
  s$rp_inst_sources <- c(lista(c("Inicial", "Primaria"), "inicial_primaria"), lista(c("Estudiantes de pregrado", "Estudiantes de posgrado"), "estudiantes_pregrado"))
  expect_identical(rot(s, "inicial_primaria"), "Inicial Primaria")
  expect_identical(rot(s, "estudiantes_pregrado"), "Estudiantes de pregrado")
})

test_that("los públicos de una lámina van en minúscula, tengan nombre puesto o solo su clave", {
  previa <- options(prosecnur.rotulos_base = list(Estudiantes_de_pregrado = "Estudiantes de pregrado", docentes_adm_egresados = "Docentes, administrativos y egresados"), prosecnur.base_sufijos = NULL)
  on.exit(options(previa))
  # Acreditación, 2026-12-28: "Base: 24 Docentes, 91 estudiantes de pregrado y 15 Administrativos".
  esperado <- c(Docentes = "docentes", Estudiantes_de_pregrado = "estudiantes de pregrado", Egresados_de_posgrado = "egresados de posgrado", docentes_adm_egresados = "docentes, administrativos y egresados", estudiantes_2018 = "estudiantes 2018", UNSA = "UNSA",
                Docentes_CENTRUM = "docentes CENTRUM", Egresados_de_posgrado_CENTRUM = "egresados de posgrado CENTRUM", Departamento_Academico = "Departamento Academico")
  for (b in names(esperado)) {
    expect_identical(.base_sufijo_de_fuente(b), esperado[[b]])
    expect_identical(.lam_base_visible(list(var = paste0(b, "$p1"))), esperado[[b]])   # la nota "Sólo los 93 docentes que respondieron"
  }
  expect_identical(.lam_base_visible(list(var = "default$p1")), "")
  for (f in list(.base_rotulo_minuscula, .base_rotulo)) {
    expect_identical(vapply(c("Docentes de la PUCP", "PUCP", "Docentes Adm", "Estudiantes (CENTRUM)", "Mujer"), f, "", USE.NAMES = FALSE)[-4], c("docentes de la PUCP", "PUCP", "Docentes Adm", "mujer"))
  }
  expect_identical(.base_rotulo_minuscula("Estudiantes (CENTRUM)"), "estudiantes (CENTRUM)")
  word <- function(b) .word_publico_una_barra(list(var = paste0(b, "$p1")))
  expect_identical(word("docentes_adm_egresados"), "Docentes, administrativos y egresados")
  expect_identical(word("Docentes"), "Docentes")
})

test_that("el pie del contraste no repite el público que sus grupos ya nombran", {
  N <- rbind(c(9, 23), c(27, 83))
  expect_identical(.base_frase(c("Estudiantes de posgrado", "Estudiantes de pregrado"), N, "estudiantes"), "Base: 9 a 27 estudiantes de posgrado y 23 a 83 estudiantes de pregrado")
  expect_identical(.base_frase(c("Tiempo completo (TC)", "Tiempo parcial (TPA)"), N, "docentes"), "Base: 9 a 27 docentes de TC y 23 a 83 de TPA")
})

test_that("un corte sin nombre se llama Top Two Box solo si son dos respuestas de una escala con lado favorable", {
  inst <- function(op) list(survey = data.frame(name = "q", type = "select_one l", list_name = "l", stringsAsFactors = FALSE),
                            choices = data.frame(list_name = "l", name = as.character(seq_along(op)), label = op, stringsAsFactors = FALSE))
  ind <- function(op, corte, etiqueta = NULL) .corte_indicador(list(vars = "b$q", corte = corte, corte_etiqueta = etiqueta), list(b = inst(op)))
  frecuencia <- c("Diariamente", "Varias veces por semana", "Una vez al mes", "Ocasionalmente"); acuerdo <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo")
  expect_identical(ind(frecuencia, "1,2"), "Diariamente o varias veces por semana")
  expect_identical(ind(frecuencia, "4"), "Ocasionalmente")
  expect_identical(ind(acuerdo, c("3", "4")), "Top Two Box")
  expect_identical(ind(c("Muy bueno", "Bueno", "Regular", "Malo", "No sabe"), "1,2"), "Top Two Box")
  expect_identical(ind(acuerdo, "1,2"), "Totalmente en desacuerdo o en desacuerdo")   # el extremo desfavorable
  expect_identical(ind(acuerdo, "2,3"), "En desacuerdo o de acuerdo")
  expect_identical(ind(acuerdo, "2,3,4"), "En desacuerdo, de acuerdo o totalmente de acuerdo")
  expect_identical(ind(frecuencia, "1,2", "Uso semanal"), "Uso semanal")
  expect_identical(.corte_indicador(list(vars = "b$otra", corte = "1,2"), list(b = inst(acuerdo))), "Top Two Box")   # sin lista que leer, como antes
  varias <- function(otra) .corte_indicador(list(vars = c("b$q", "c$q"), corte = "1,2"), list(b = inst(frecuencia), c = inst(otra)))
  expect_identical(varias(frecuencia), "Diariamente o varias veces por semana")
  expect_identical(varias(c("Muy satisfecho", "Satisfecho", "Insatisfecho")), "Top Two Box")   # las respuestas de una no nombran las de la otra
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

test_that("el mapa de calor de la síntesis empieza en el inicio común y sus celdas llegan al margen derecho", {
  espec <- list(tipo = "sintesis_calor", publicos = c("Estudiantes", "Docentes"), items = letters[1:4], rotulos = c("Redes sociales", "Correo", "Radio", "Afiches"))
  g <- .lam_sint_geom(espec)
  expect_equal(g$ini$x, .lam_inicio_corto())   # con rótulos cortos; el común, con uno que no entra en una línea
  largo <- espec; largo$rotulos[2] <- "Correo electrónico de la oficina de comunicaciones de la facultad"
  expect_equal(.lam_sint_geom(largo)$ini$x, .lam_inicio_x())
  expect_equal(g$ini$x + 2 * g$wc, .std_geom("ancho") - .std_geom("margen_der"))
})
