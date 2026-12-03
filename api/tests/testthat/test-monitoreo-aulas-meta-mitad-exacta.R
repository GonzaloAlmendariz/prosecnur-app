# La meta de un aula que cae en una mitad exacta sube aunque la coma flotante la deje por debajo.
#
# La regla de la casa es que la meta va al entero más próximo con la mitad hacia arriba (test-monitoreo-aulas-meta-
# redondeo.R). Se escribía `floor(x + 0.5)`, que falla cuando la mitad sale de una cuenta: 0.7 * 45 es 31.5, pero en
# binario vale 31.499999999999996 y daba 31; 11.1 + 12.2 + 7.2 es 30.5 y suma 30.499999999999996. Es el mismo defecto
# que tenían los porcentajes de los gráficos (test-redondeo-mitad-exacta-coma-flotante.R) y se resuelve con el mismo
# helper, `.pulso_round_half_up()`, en los cuatro sitios que redondean esa meta: la vara del criterio de aula, la del
# control, el total del libro de avance y la tabla "Avance general".

.mme_criterio <- function(alfa) monitoreo_aulas_criterio_aula(list(aula_valida = list(modo = "esperado", alfa = alfa)))
.mme_unidad <- function(codigo, meta) list(operational_code = codigo, sample_role = "titular", faculty = "Letras",
                                           eligible_n = 30, expected_valid = meta)

test_that("el control: estas cuentas no dan la mitad exacta en binario", {
  # Si esto dejara de cumplirse, el resto del archivo no estaría probando nada.
  expect_lt(0.7 * 45, 31.5)
  expect_lt(0.7 * 85, 59.5)
  # Suma en doble precisión, como la escribe el comentario de arriba. `sum()` no sirve de control: en Linux x86_64 acumula
  # en long double (80 bits) y da 30.5 exacto, y en macOS arm64 (sin long double) da 30.499999999999996; el motor
  # redondea bien con cualquiera de las dos (`.pulso_round_half_up()`), así que el control mide la suma que sí es igual
  # en todas las plataformas.
  expect_lt(Reduce(`+`, c(11.1, 12.2, 7.2)), 30.5)
})

test_that("la vara del criterio de aula: 70 % de 45 son 32 encuestas, no 31", {
  crit <- .mme_criterio(0.7)
  expect_false(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 31), crit, 45)[["efectiva"]])
  expect_true(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 32), crit, 45)[["efectiva"]])
  # 70 % de 85 son 59.5: la vara es 60.
  expect_false(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 59), crit, 85)[["efectiva"]])
  expect_true(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 60), crit, 85)[["efectiva"]])
})

test_that("la vara del control da lo mismo que la del criterio para la misma meta", {
  # La meta llega ya multiplicada (aforo por rendimiento): 45 * 0.7.
  expect_false(monitoreo_aulas_control_meta(list(expected_valid = 0.7 * 45, efectivas_obtenidas = 31)))
  expect_true(monitoreo_aulas_control_meta(list(expected_valid = 0.7 * 45, efectivas_obtenidas = 32)))
  # Espejo: con alfa 1 el criterio juzga la misma meta y coincide con el control.
  crit <- .mme_criterio(1)
  for (logrado in c(31, 32)) {
    expect_identical(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = logrado), crit, 0.7 * 45)[["efectiva"]],
                     monitoreo_aulas_control_meta(list(expected_valid = 0.7 * 45, efectivas_obtenidas = logrado)))
  }
})

test_that("el total de la meta del libro: 11.1 + 12.2 + 7.2 son 31 encuestas, no 30", {
  ind <- aulas_libro_indicadores(list(.mme_unidad("CH 1", 11.1), .mme_unidad("CH 2", 12.2), .mme_unidad("CH 3", 7.2)))
  expect_equal(ind$meta$meta_total, 31)
})

test_that("la tabla de avance general redondea la muestra con la misma regla", {
  fac <- data.frame(Facultad = c("A", "B", "C"), Efectivas = c(5, 6, 3), Muestra = c(11.1, 12.2, 7.2), check.names = FALSE)
  tabla <- .calag_tabla_general(fac)
  expect_equal(tabla$Total[tabla$Indicadores == "Muestra"], 31)
  # La tasa sigue saliendo de los brutos: 14 de 30.5.
  expect_equal(tabla$Total[tabla$Indicadores == "Avance muestra"], 14 / sum(c(11.1, 12.2, 7.2)))
})

test_that("lo que no es una mitad se queda donde estaba", {
  crit <- .mme_criterio(0.7)
  # 70 % de 44 son 30.8: vara 31. 70 % de 46 son 32.2: vara 32.
  expect_true(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 31), crit, 44)[["efectiva"]])
  expect_false(monitoreo_aulas_veredicto_propio(list(efectivas_obtenidas = 31), crit, 46)[["efectiva"]])
  expect_true(monitoreo_aulas_control_meta(list(expected_valid = 31.49, efectivas_obtenidas = 31)))
  expect_false(monitoreo_aulas_control_meta(list(expected_valid = 31.51, efectivas_obtenidas = 31)))
  ind <- aulas_libro_indicadores(list(.mme_unidad("CH 1", 11.1), .mme_unidad("CH 2", 12.2), .mme_unidad("CH 3", 7.1)))
  expect_equal(ind$meta$meta_total, 30)   # 30.4
})
