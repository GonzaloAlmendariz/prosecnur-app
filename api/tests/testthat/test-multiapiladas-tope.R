# M1 (checklist-histograma-serie-antetitulo-2026-10-14.md): una multiapilada lleva a lo más seis barras.

test_that("el tope es seis y el techo del plan es el mismo", {
  expect_identical(.MULTIAPILADAS_MAX_BARRAS, 6L)
  expect_identical(.PARTICION_MAX_BARRAS, .MULTIAPILADAS_MAX_BARRAS)
})

test_that("una multiapilada de siete barras avisa con la cifra y lo que hay que hacer; una de seis no", {
  avisos <- character()
  withCallingHandlers(.multiapiladas_aviso_tope(18L),
                      message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  expect_length(avisos, 1L)
  expect_match(avisos, "18 barras y el máximo es 6: divídela en láminas de hasta 6 barras", fixed = TRUE)
  expect_silent(expect_false(.multiapiladas_aviso_tope(6L)))
})

test_that("seis barras que se pasan por poco del alto útil no se parten en «(cont.)»", {
  withr::local_options(prosecnur.grosor_piso_cm = 0)   # la tolerancia 1,15 es del camino sin piso (con piso, E3: se parte)
  premisas <- lapply(1:3, function(k) list(texto = paste("Tema", k), filas = list(list(i = 1L), list(i = 2L))))
  alto <- function(ps) 1.6 * length(ps)                                  # 4.8 in para seis barras: 6 % más que 4.52
  expect_length(.lam_escala_partir(premisas, disponible = 4.52, alto_fn = alto), 1L)
  # Siete barras sí se parten.
  premisas7 <- c(premisas, list(list(texto = "Tema 4", filas = list(list(i = 1L)))))
  expect_gt(length(.lam_escala_partir(premisas7, disponible = 4.52, alto_fn = alto)), 1L)
})

test_that("una sola premisa admite hasta nueve públicos; con dos premisas el tope sigue en seis (2026-12-20)", {
  expect_identical(.multiapiladas_tope_de(1L), 9L)
  expect_identical(.multiapiladas_tope_de(2L), 6L)
  expect_identical(.multiapiladas_tope_de(NA), 6L)
  expect_silent(expect_false(.multiapiladas_aviso_tope(9L, 1L)))
  avisos <- character()
  withCallingHandlers(.multiapiladas_aviso_tope(10L, 1L),
                      message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  expect_match(avisos, "10 barras y el máximo es 9", fixed = TRUE)
})

test_that("con siete a nueve públicos en una premisa la letra baja lo justo y, desde ocho, barra gruesa, leyenda más abajo y cifra chica junto a su barra", {
  prem <- function(n) list(list(texto = "Tema", filas = lapply(seq_len(n), function(i) list(i = i, actor = paste("Público", i)))))
  withr::local_options(prosecnur.letra_desplazo = NULL, prosecnur.grosor_piso_cm = NULL)
  expect_identical(.lam_escala_muchos_publicos(prem(6)), list())
  expect_identical(.lam_escala_muchos_publicos(c(prem(4), prem(4))), list())
  for (n in 7:9) {
    previo <- .lam_escala_muchos_publicos(prem(n))
    cifra <- .std_pt("cifra"); fuera <- .std_pt("cifra_fuera"); piso <- getOption("prosecnur.grosor_piso_cm")
    acercar <- .lam_cifra_chica_acercar(); piso_ley <- .lam_piso_leyenda()
    options(previo)
    expect_lt(cifra, 14); expect_gte(cifra, .std_valor("ppt", "tipografia", "cifra_minimo")); expect_lte(fuera, 12)
    if (n >= 8L) {
      expect_equal(piso, if (n == 8L) 1.0 else 0.95)   # Gonzalo: con 0.66 quedaban demasiado finas (2026-12-20)
      expect_gt(piso_ley, .lam_piso_leyenda())         # la leyenda puede bajar para darles alto
      expect_equal(acercar, 0.04)                                         # la cifra chica se acerca a su barra
    } else { expect_null(piso); expect_equal(acercar, 0) }
    if (n == 9L) expect_equal(cifra, .std_valor("ppt", "tipografia", "cifra_minimo") + 1)
  }
  expect_null(getOption("prosecnur.letra_desplazo"))
})
