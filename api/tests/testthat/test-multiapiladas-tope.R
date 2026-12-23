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

test_that("con ocho o nueve públicos en una premisa la barra mide 0,95 cm y la leyenda puede bajar; la letra solo cede en la cifra chica con nueve", {
  prem <- function(n) list(list(texto = "Tema", filas = lapply(seq_len(n), function(i) list(i = i, actor = paste("Público", i)))))
  withr::local_options(prosecnur.letra_desplazo = NULL, prosecnur.grosor_piso_cm = NULL)
  for (p in list(prem(6), prem(7), c(prem(4), prem(4)))) expect_identical(.lam_escala_muchos_publicos(p), list())
  temas <- function(n) list(list(temas = list(list(hn = 0, nf = n, chica = rep(TRUE, n), lab = 0.34))))
  expect_equal(.lam_reparto_grosor_de(temas(7L)) * 2.54, 1.12)
  for (n in 8:9) {
    previo <- .lam_escala_muchos_publicos(prem(n))
    cifra <- .std_pt("cifra"); fuera <- .std_pt("cifra_fuera"); piso_ley <- .lam_piso_leyenda()
    options(previo)
    expect_equal(.lam_reparto_grosor_de(temas(n)) * 2.54, 0.95)   # Gonzalo: con 0.66 quedaban demasiado finas (2026-12-20)
    expect_gt(piso_ley, .lam_piso_leyenda())                     # la leyenda puede bajar para darles alto
    expect_equal(cifra, .std_pt("cifra"))
    expect_equal(fuera, if (n == 9L) .std_valor("ppt", "tipografia", "cifra_minimo") + 1 else .std_pt("cifra_fuera"))
  }
  expect_null(getOption("prosecnur.letra_desplazo"))
})
