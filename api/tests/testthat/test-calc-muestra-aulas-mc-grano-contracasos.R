# Contra-casos del grano de la pi por Monte Carlo: sin olas de reemplazo, con un
# estrato saturado y en censo. El invariante que comprueban y la tolerancia están
# explicados en test-calc-muestra-aulas-mc-grano-titular.R.

test_that("sin olas de reemplazo el MC ya estima bien la pi del titular (contra-caso)", {
  # Este es el regimen donde "aparecer en el plan" y "salir titular" coinciden,
  # y donde la suite historica vive. Debe quedar verde ANTES y DESPUES del fix:
  # lo que se corrige es el DOMINIO del conteo, no el estimador. El invariante de
  # suma es el MISMO -no se relaja por ser contra-caso-: 55.000000 medido.
  ctx <- .mc_grano_ctx_sin_olas()
  df <- .mc_grano_seleccion("sel_sin_olas", ctx)
  tit <- df[df$sample_role == "titular", , drop = FALSE]
  d <- .mc_grano_desvios(ctx)

  expect_equal(nrow(tit), 55L)
  expect_false("chain_reserve" %in% df$sample_role) # sin olas: solo titulares

  expect_true(d$cuota_alcanzable)
  expect_lt(abs(d$global), .MC_GRANO_TOL)
  expect_lt(max(abs(d$estratos)), .MC_GRANO_TOL)
  expect_equal(sum(ctx$pi_marco >= .MC_GRANO_UNO), 0L)
  expect_true(all(is.finite(tit$pi_mc) & tit$pi_mc > 0))

  # Y el peso que sale de ahi discrimina entre aulas, que es para lo que existe.
  expect_true(all(is.finite(tit$weight_classroom) & tit$weight_classroom > 1))
  expect_gt(stats::sd(tit$weight_classroom), 0)
})

test_that("con un estrato saturado pi = 1 es LEGITIMO y el invariante de suma se cumple igual", {
  # El caso que impide que un fix futuro degenere en "prohibir pi = 1". FAC1 tiene
  # 3 aulas de 20 alumnos y FAC2 doce de 5: la cuota, proporcional a la masa de
  # elegibles, reparte 3 y 3 sobre n = 6. FAC1 queda SATURADA (cuota_h = N_h = 3)
  # y sus 3 aulas entran con certeza en toda corrida -> pi = 1 correcta. La suma
  # sigue valiendo: 3 unos suman 3 = cuota_h. En el marco real medido hay 20 de
  # 119 aulas en esta situacion, asi que no es un caso de laboratorio.
  # 15 aulas bastan para demostrarlo: no hace falta pagar el marco de 119.
  ctx <- .mc_grano_ctx("saturado", .mc_grano_base_mixta(list(
    list(facultad = "FAC1", aulas = 3L, por_aula = 20L),
    list(facultad = "FAC2", aulas = 12L, por_aula = 5L)
  )), .mc_grano_cfg(6L, 5L))
  af <- ctx$aula_frame
  d <- .mc_grano_desvios(ctx)

  # Precondiciones del escenario: un estrato saturado y otro lejos de saturar.
  expect_equal(nrow(af), 15L)
  expect_equal(ctx$n, 6L)
  expect_equal(as.integer(ctx$cuotas[["FAC1"]]), 3L)
  expect_equal(sum(af$stratum == "FAC1"), 3L)    # cuota_h = N_h -> saturado
  expect_equal(as.integer(ctx$cuotas[["FAC2"]]), 3L)
  expect_equal(sum(af$stratum == "FAC2"), 12L)   # 3 de 12 -> pi muy lejos de 1

  # La certeza es exactamente la que el diseno concede: ni una aula mas.
  expect_equal(sum(ctx$pi_marco >= .MC_GRANO_UNO), 3L)
  expect_true(all(ctx$pi_marco[af$stratum == "FAC1"] >= .MC_GRANO_UNO))
  expect_true(all(ctx$pi_marco[af$stratum == "FAC2"] < .MC_GRANO_UNO))

  # Y el invariante se cumple con las certezas dentro (6.0000 medido). Con el
  # dominio viejo esta misma suma daba 15.0000, el marco entero.
  expect_true(d$cuota_alcanzable)
  expect_lt(abs(d$global), .MC_GRANO_TOL)
  expect_lt(max(abs(d$estratos)), .MC_GRANO_TOL)

  # El consumidor: un titular de estrato saturado pesa 1 con todo derecho, y los
  # demas pesan mas. Prohibir el peso 1 romperia esta certeza legitima.
  df <- .mc_grano_seleccion("sel_saturado", ctx)
  tit <- df[df$sample_role == "titular", , drop = FALSE]
  expect_equal(nrow(tit), 6L)
  expect_lt(max(abs(tit$weight_classroom - 1 / tit$pi_final)), 1e-6)
  expect_true(all(tit$weight_classroom[tit$stratum == "FAC1"] == 1))
  expect_true(all(tit$weight_classroom[tit$stratum == "FAC2"] > 1))
})

test_that("en censo (n >= N) toda pi vale 1, suma N y sigue siendo legitimo", {
  # Caso limite del anterior: el marco entero es la muestra. n_aulas = 20 pedido
  # sobre N = 12 -> el sorteo capa n a 12 y cada estrato queda saturado, asi que
  # las 12 pi valen 1 y suman 12 = N = n. Aqui el dominio viejo NO discrimina
  # (sin aulas fuera de la muestra, "titular" y "no es extra_reserve_pool" son el
  # mismo conjunto: 12 y 12): el test no esta para atrapar ESE bug sino para que
  # un fix que "arregle" pi = 1 prohibiendola no pase por aqui.
  ctx <- .mc_grano_ctx("censo", .mc_grano_base_mixta(list(
    list(facultad = "FAC1", aulas = 4L, por_aula = 4L),
    list(facultad = "FAC2", aulas = 4L, por_aula = 4L),
    list(facultad = "FAC3", aulas = 4L, por_aula = 4L)
  )), .mc_grano_cfg(20L, 5L))
  af <- ctx$aula_frame
  d <- .mc_grano_desvios(ctx)

  expect_equal(nrow(af), 12L)
  expect_equal(ctx$n, 12L)                       # n_aulas = 20 capado al marco
  expect_equal(sum(ctx$cuotas), 12L)
  expect_true(all(as.integer(ctx$cuotas) == 4L)) # los 3 estratos saturados

  expect_equal(sum(ctx$pi_marco >= .MC_GRANO_UNO), 12L)
  expect_true(all(ctx$pi_marco == 1))
  expect_lt(abs(d$global), .MC_GRANO_TOL)
  expect_lt(max(abs(d$estratos)), .MC_GRANO_TOL)
  expect_equal(ctx$mc$error, 0)                  # sin varianza: no hay azar que simular

  # Sin aulas fuera de la muestra no queda nada que reservar: el plan de olas es
  # solo M1 aunque se pidieran 5 olas. Es la precondicion que explica por que
  # este caso no separa los dos dominios de conteo.
  df <- .mc_grano_seleccion("sel_censo", ctx)
  expect_false("chain_reserve" %in% df$sample_role)
  tit <- df[df$sample_role == "titular", , drop = FALSE]
  expect_equal(nrow(tit), 12L)
  expect_true(all(tit$pi_final == 1))
  expect_true(all(tit$weight_classroom == 1))    # peso 1 legitimo: nadie representa a nadie mas
})
