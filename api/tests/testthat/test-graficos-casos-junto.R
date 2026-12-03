test_that("casos junto al porcentaje: el ajuste del informe decide cuándo se escriben", {
  espec_grande <- list(filas = data.frame(n = c(120, 98), n_casos = c(120, 98)))
  espec_chica <- list(filas = data.frame(n = c(120, 14), n_casos = c(120, 14)))
  # Defecto: sólo con base chica (< 30), como el estándar.
  expect_false(.lam_base_chica(espec_grande))
  expect_true(.lam_base_chica(espec_chica))
  withr::local_options(prosecnur.casos_junto = list(cuando = "siempre"))
  expect_true(.lam_base_chica(espec_grande))
  withr::local_options(prosecnur.casos_junto = list(cuando = "nunca"))
  expect_false(.lam_base_chica(espec_chica))
  withr::local_options(prosecnur.casos_junto = list(cuando = "menos", umbral = 150))
  expect_true(.lam_base_chica(espec_grande))
})

test_that("el ajuste se lee de los presets y lo raro vuelve al defecto", {
  expect_identical(.casos_junto_de_presets(list()), list(cuando = "menos", umbral = 30))
  expect_identical(.casos_junto_de_presets(list(base = list(args = list(casos_junto = list(cuando = "Siempre", umbral = "20"))))),
                   list(cuando = "siempre", umbral = 20))
  expect_identical(.casos_junto_normalizar(list(cuando = "a veces", umbral = -3)), list(cuando = "menos", umbral = 30))
  # Un gráfico puede pedir otra cosa que el informe.
  withr::local_options(prosecnur.casos_junto = list(cuando = "nunca"))
  expect_true(.casos_junto_muestra(c(50, 60), propio = "siempre"))
})

test_that("barras por categoría: «43% (12)» cuando el grupo es chico; nada con base grande; el ajuste manda", {
  chica <- preparar_categorica(c("De 1 a 10", "De 11 a 20", "De 21 a más"), c(.27, .53, .2), c("27%", "53%", "20%"),
                               n = c(4, 8, 3), n_base_casos = 15)
  expect_identical(chica$cifras, c("27% (4)", "53% (8)", "20% (3)"))
  grande <- preparar_categorica(c("A", "B"), c(.6, .4), c("60%", "40%"), n = c(60, 40), n_base_casos = 100)
  expect_identical(grande$cifras, c("60%", "40%"))
  withr::local_options(prosecnur.casos_junto = list(cuando = "siempre"))
  expect_identical(preparar_categorica(c("A", "B"), c(.6, .4), c("60%", "40%"), n = c(60, 40), n_base_casos = 100)$cifras,
                   c("60% (60)", "40% (40)"))
  # Una cifra que ya trae su «(n)» no se duplica.
  expect_identical(preparar_categorica(c("A", "B"), c(.6, .4), c("60% (60)", "40% (40)"), n = c(60, 40))$cifras,
                   c("60% (60)", "40% (40)"))
})

test_that("dicotomía: el «(n)» del rótulo obedece el ajuste (antes iba siempre)", {
  e <- preparar_categorica(c("Sí", "No"), c(.31, .69), c("31%", "69%"), n = c(56, 122), n_base_casos = 178)
  expect_null(.lam_dicotomia_datos(e)$n)
  withr::local_options(prosecnur.casos_junto = list(cuando = "siempre"))
  expect_equal(.lam_dicotomia_datos(e)$n, c(56, 122))
})

test_that("tortas: el «(n)» sigue el ajuste salvo que el gráfico lo pida o lo quite", {
  expect_false(.casos_junto_decidir(NA, 178))
  expect_true(.casos_junto_decidir(NA, 15))
  expect_true(.casos_junto_decidir(TRUE, 178))
  withr::local_options(prosecnur.casos_junto = list(cuando = "siempre"))
  expect_true(.casos_junto_decidir(NULL, 178))
  expect_false(.casos_junto_decidir(FALSE, 15))
  # El preset de la casa ya no fuerza «(n)» en tortas.
  expect_true(is.na(.PRESETS_DEFAULT_PULSO$pie$mostrar_n_en_etiquetas %||% NA))
})

test_that("Word: la dicotomía Sí/No no repite el «(n)» y la nominal de 2 categorías sale como barras con su «(n)»", {
  # N20/N5 (2026-10-22): sólo Sí/No es dicotomía y el Word la dibuja como barra apilada (cifras en el dato del ggplot);
  # Masculino/Femenino ya es una variable nominal más y va por `.word_categorica()` a barras, con «27% (4)» si la base es chica.
  cif <- function(g) as.character(g$data$cif)
  etq <- function(g) as.character(g$data$et)
  grande <- preparar_categorica(c("Sí", "No"), c(.44, .56), c("44%", "56%"), n = c(79, 99), n_base_casos = 178)
  expect_false(any(grepl("\\(", cif(.word_g_sino(grande)))))
  nom_grande <- preparar_categorica(c("Masculino", "Femenino"), c(.44, .56), c("44%", "56%"), n = c(79, 99), n_base_casos = 178)
  expect_false(.lam_es_dicotomia(nom_grande))
  expect_false(any(grepl("\\(", etq(.word_categorica(nom_grande)))))
  nom_chica <- preparar_categorica(c("Masculino", "Femenino"), c(.27, .73), c("27%", "73%"), n = c(4, 11), n_base_casos = 15)
  expect_false(.lam_es_dicotomia(nom_chica))
  expect_identical(etq(.word_categorica(nom_chica)), c("27% (4)", "73% (11)"))
})

test_that("el «Cómo leer» del Word dice el umbral elegido, o nada con «nunca»", {
  expect_match(.casos_junto_frase_corta(), "menos de 30 casos")
  withr::local_options(prosecnur.casos_junto = list(cuando = "menos", umbral = 20))
  expect_match(.casos_junto_frase_larga(), "menos de 20 personas")
  withr::local_options(prosecnur.casos_junto = list(cuando = "siempre"))
  expect_match(.casos_junto_frase_corta(), "Junto a cada porcentaje")
  withr::local_options(prosecnur.casos_junto = list(cuando = "nunca"))
  expect_null(.casos_junto_frase_larga()); expect_null(.casos_junto_frase_corta())
})

test_that("el preset guardado de un tipo no decide los casos: lo hace el ajuste del informe", {
  expect_null(.casos_junto_sin_preset(list(mostrar_n_en_etiquetas = FALSE, x = 1))$mostrar_n_en_etiquetas)
  expect_identical(.casos_junto_sin_preset(list(x = 1)), list(x = 1))
})

# Ítem 26 del checklist de Gráficos ACNUR (2026-12-03): con la plantilla de cliente las barras categóricas las dibuja el
# graficador, que no pasaba por el ajuste; CEM con 1 registro salía "100.0%" sin "(1)" mientras la torta lo llevaba.
test_that("barras categóricas de la plantilla: el rótulo lleva los casos con base chica, como la torta", {
  rotulos <- function(n, ...) {
    d <- data.frame(cat = c("Satisfecho", "Muy satisfecho"), n = n, stringsAsFactors = FALSE)
    g <- graficar_barras_categoricas(d, "cat", var_n = "n", ...)
    sort(as.character(g$data$label))
  }
  expect_identical(rotulos(c(4, 7)), c("36% (4)", "64% (7)"))
  expect_identical(rotulos(c(40, 70)), c("36%", "64%"))
  expect_identical(rotulos(c(40, 70), mostrar_frecuencia = TRUE), c("36% (40)", "64% (70)"))
  withr::local_options(prosecnur.casos_junto = list(cuando = "nunca"))
  expect_identical(rotulos(c(4, 7)), c("36%", "64%"))
})
