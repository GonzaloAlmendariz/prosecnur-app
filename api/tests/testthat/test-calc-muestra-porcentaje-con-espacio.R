# Porcentaje con espacio antes del signo, la regla de la casa: "52.6 %".
#
# El motor de aulas armaba rótulos y avisos con el signo pegado
# ("Prevalencia ≥ 80%", "ofrecen 62% de mujeres"). Estos rótulos llegan tal
# cual a Cálculo de muestra, así que el formato se fija aquí y no en el front.

.pce_archivos <- c(
  "../../R/calc_muestra_perfil.R",
  "../../R/calc_muestra_aulas.R",
  "../../R/calc_muestra_aulas_sexo_por_facultad.R"
)

test_that("los formatos de sprintf del motor de aulas separan el signo", {
  for (archivo in .pce_archivos) {
    fuente <- readLines(archivo, warn = FALSE, encoding = "UTF-8")
    codigo <- sub("^\\s*#.*$", "", fuente)
    pegados <- grep("%[0-9.]*[dfs]%%", codigo, value = TRUE)
    expect_identical(pegados, character(0), info = archivo)
  }
})

test_that("el aviso de sexo por facultad separa el signo y no usa raya", {
  a <- .cm_aulas_aviso_sexo_facultad("ARTE Y DISEÑO", 0.76, 0.62, 2)
  expect_true(grepl("ofrecen 62 % de mujeres", a, fixed = TRUE))
  expect_true(grepl("pide 76 %", a, fixed = TRUE))
  expect_false(grepl("—", a, fixed = TRUE))
})
