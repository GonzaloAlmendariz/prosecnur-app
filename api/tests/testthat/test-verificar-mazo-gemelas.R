.gem <- function(lamina, firma, grosor) {
  list(lamina = as.integer(lamina), firma = firma, grosor = grosor)
}


test_that("dos laminas de la misma firma con distinto grosor se marcan", {
  # Es el eje de P16 —«dos laminas del mismo tipo no salen iguales»— y ninguna
  # regla lo medía: B3 mira DENTRO de una lamina y no ve que la de al lado saque
  # otro grosor.
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "6", 1.057),
    .gem(2, "6", 1.354)
  ))
  expect_equal(nrow(out), 1L)
  expect_equal(out$dif, 0.297, tolerance = 1e-6)
  expect_equal(out$laminas, "1, 2")
})


test_that("una lamina sin gemela no se compara con nadie", {
  # Sin otra de su firma no hay nada que decir: marcarla seria inventarse un
  # patron a partir de un solo caso.
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "6", 1.05),
    .gem(2, "3", 2.49)
  ))
  expect_equal(nrow(out), 0L)
})


test_that("la firma distingue el reparto, no solo el total", {
  # Una lamina con un grafico de cinco barras y otra con dos graficos de dos y
  # tres NO son gemelas aunque sumen parecido: el reparto de alto es otro.
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "5", 1.00),
    .gem(2, "2-3", 1.90)
  ))
  expect_equal(nrow(out), 0L)
})


test_that("la firma sale ordenada para que dos laminas iguales coincidan", {
  # `.verif_grosores_de_lamina()` ordena las barras antes de pegar la firma: sin
  # eso, «2-3» y «3-2» serian grupos distintos y dos laminas gemelas no se
  # encontrarian nunca.
  formas <- list()
  g1 <- list(list(n = 3L, grosor = 0.5), list(n = 2L, grosor = 0.5))
  g2 <- list(list(n = 2L, grosor = 0.5), list(n = 3L, grosor = 0.5))
  firma <- function(gr) paste(sort(vapply(gr, function(g) g$n, integer(1))),
                              collapse = "-")
  expect_equal(firma(g1), firma(g2))
})


test_that("una lamina sin barras no entra en ningun grupo", {
  # Portadas, indices y fichas tecnicas no tienen grosor del que hablar.
  expect_equal(nrow(.verif_gemelas_desiguales(list(NULL, NULL))), 0L)
  expect_equal(nrow(.verif_gemelas_desiguales(list())), 0L)
})


test_that("tres gemelas se juzgan por el rango, no por pares", {
  # Lo que importa es cuanto se separan la mayor y la menor del grupo entero.
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "3", 1.654),
    .gem(2, "3", 2.017),
    .gem(3, "3", 2.492)
  ))
  expect_equal(nrow(out), 1L)
  expect_equal(out$dif, 0.838, tolerance = 1e-6)
})


test_that("la firma separa paletas: un radar no es gemelo de una apilada", {
  # Cada familia declara su propio alto de fila —el preset da 0.54 in a
  # apiladas, 0.58 a multi-apiladas y 0.64 a agrupadas— y la barra es una
  # fraccion de ese alto, asi que dos familias tienen distinto grosor POR
  # DISENO. La primera version de la firma contaba solo barras y metia cinco
  # multi-apiladas junto a un radar en el grupo de «6», marcando como defecto
  # esa diferencia.
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "rampa:6", 1.057),
    .gem(2, "azul:6",  1.354)
  ))
  expect_equal(nrow(out), 0L)
})


test_that("dentro de la misma paleta si se comparan", {
  out <- .verif_gemelas_desiguales(list(
    .gem(1, "rampa:4", 1.05),
    .gem(2, "rampa:4", 1.90)
  ))
  expect_equal(nrow(out), 1L)
})


test_that("la caja de la base no cuenta como una barra mas", {
  # Acreditacion (22-12): con barras de 1.04 cm, la caja de "Base:" (0.40 in de alto y del mismo azul) sumaba una fila y
  # una lamina de 7 opciones quedaba en la firma de las de 8.
  forma <- function(y, w, h, texto = "") list(x = 3, y = y, w = w, h = h, col = "081F5C", texto = texto)
  barras <- lapply(1:7, function(i) forma(1 + i * 0.6, 6 - i * 0.7, 0.409))
  base <- forma(7.06, 10.5, 0.4, "Base: 172 docentes")
  expect_identical(.verif_grosores_de_lamina(c(barras, list(base)), 1L)$firma, "azul:7")
  expect_identical(.verif_grosores_de_lamina(barras, 1L)$firma, "azul:7")
})


test_that("la barra de ejemplo de la lamina Top Two Box no se mide como un resultado", {
  # Contabilidad (23-12): el ejemplo de "Como leer este informe" (1.83 cm) quedaba en la firma de una escala de dos barras: la guia de su cifra chica cuenta como otra.
  e <- preparar_escala(data.frame(item = c("a", "b"), N = 90, t1 = 0.1, t2 = 0.2, t3 = 0.3, t4 = 0.4, rotulo = c("Docentes", "Estudiantes")), "item", "N",
                       paste0("t", 1:4), c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo"),
                       var_etiqueta_categoria = "rotulo", colores_grupos = as.list(setNames(.std_paleta("likert")[1:4], c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"))))
  # El caso se da cuando la llave lleva el verde de la escala (editable; el de fábrica es más oscuro desde el 2026-12-29).
  withr::local_options(prosecnur.color_top_two_box = "#70AD47")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  doc <- .lam_laminas_top_two_box(doc, list(valores = c(5, 5, 35, 55)))$doc
  doc <- suppressMessages(.lam_laminas_escala(doc, e, "Gestión", folio = 2))$doc
  f <- withr::local_tempfile(fileext = ".pptx"); print(doc, target = f)
  firma <- lapply(.verif_laminas_xml(f), function(x) .verif_grosores_de_lamina(.verif_formas(x), 1L)$firma)
  expect_identical(firma[[1]], firma[[2]])   # el caso es real: por sus colores comparten firma
  expect_false(any(grepl("^(R1|B4) ", verificar_mazo(f)$hallazgos$regla)))
})
