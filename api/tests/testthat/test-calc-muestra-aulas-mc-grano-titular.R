# Grano del conteo Monte Carlo del sorteo final: pi_mc es la probabilidad de
# salir TITULAR, no la de aparecer en algun lugar del plan.
#
# El defecto: dentro de `.cm_aulas_mc_probabilities` cada corrida simula el plan
# COMPLETO de olas (M1 titulares + M2..Mk reemplazos encadenados) y contaba como
# "aula incluida" a todo lo que sobrevive a un unico filtro: descartar
# `extra_reserve_pool`. Es decir, contaba "el aula salio titular O quedo en una
# cadena de reemplazo". Pero el consumidor de ese numero es el peso del titular:
# `pi_final <- pi_mc` y acto seguido `weight_classroom <- 1 / pi_final`. Los dos
# granos no son el mismo numero y solo uno pondera.
#
# Como muerde: con `replacement_waves >= 2` las cadenas consumen el marco entero,
# `extra_reserve_pool` queda vacio y el filtro no descarta nada -> toda aula
# aparece en toda corrida -> pi_mc = 1.000 para TODAS, weight_classroom = 1 y la
# ponderacion queda anulada en silencio (max_se=0 lo presenta ademas como una
# estimacion perfecta). El default de la casa es `replacement_waves = 5L`
# (calc_muestra_aulas.R:427), asi que el regimen por defecto era el roto.
#
# Por que la suite estaba verde: los e2e de `pool_controlado` corren todos con
# `replacement_waves = 0L`, el UNICO valor donde el bug es invisible (sin olas de
# reemplazo, "aparecer en el plan" y "salir titular" son el mismo evento). Y los
# asserts historicos sobre pi_final son de piso (`> 0`, finito), nunca de techo:
# `1 > 0` pasa. De ahi el contra-caso de abajo, que fija que el estimador MC
# funciona y que lo unico mal era QUE contaba.
#
# ---------------------------------------------------------------------------
# EL INVARIANTE QUE GOBIERNA ESTE ARCHIVO: la pi SUMA el tamano del sorteo.
#
#     suma_{i en el MARCO} pi_i = n          y por estrato      suma_{i en h} pi_i = cuota_h
#
# Es la identidad de todo diseno de tamano fijo, y aqui es exacta: cada corrida
# MC sortea exactamente n titulares, asi que suma_i pi_i = (1/R) * suma_r T_r con
# T_r = titulares de la corrida r; si T_r = n en toda corrida, el promedio es n
# SIN ruido Monte Carlo. El ruido vive en el REPARTO de esa masa entre aulas (SE
# por aula medido: 0.158), no en el total. Medido en el marco de 119 aulas con
# n = 55: suma = 55.0000 con el conteo arreglado y 119.0000 con el dominio viejo
# (`!= "extra_reserve_pool"`), un exceso de 64 aulas que ningun diseno que sortee
# 55 puede producir. Desviacion por estrato: 0.0000 en los 6 estratos.
#
# Por que reemplazo a los asserts que habia aqui:
#   - `any(pi_mc < 0.99)` y `any(weight > 1.05)` eran EXISTENCIALES: pasaban con
#     54 de 55 titulares todavia en pi = 1. Es el mismo defecto de "assert de
#     piso" que denuncia el parrafo de arriba, solo que en la otra direccion. El
#     reemplazo universal esta abajo: se cuenta CUANTAS aulas quedan en pi = 1 y
#     se exige el numero exacto que el diseno permite (0 aqui, 3 en el marco
#     saturado, 12 en el censo).
#   - `mean(pi_mc) < 1.5 * mean(pi_design)` comparaba medias CONDICIONADAS a
#     haber sido seleccionado, sesgadas al alza respecto del marco. Queda
#     subsumida por `suma(pi_mc) = suma(pi_design)` sobre el marco entero, que es
#     la misma comparacion sin condicionar y es exacta (55.000000 vs 55.000000).
#
# GRANO DE LA SUMA: es sobre `aula_frame` (el marco), NO sobre las filas de
# `selection_df`. Sumar solo los titulares mide otra cosa (daria n por
# construccion trivial y no vigilaria nada). El vector pi del marco se obtiene
# llamando a `.cm_aulas_mc_probabilities` directo sobre el aula_frame preparado
# igual que el caller (filtro `included` + `eligible_n` saneado + `stratum`), que
# ademas es MAS BARATO que un sorteo completo: 22 s contra 63 s. Y es el MISMO
# vector que pondera: el amarre `max|pi_mc(sorteo) - pi_marco(directo)| = 0` esta
# asertado abajo, porque el MC es determinista en la semilla.
#
# TOLERANCIA: 0.5 aulas, absoluta. NO se usa 3*SE_MC: esa cota (~1.65 aulas aqui)
# trataria las pi como Bernoulli independientes, cuando por corrida estan atadas
# a sumar T_r; admitiria un deficit de 1.6 aulas que ningun diseno de tamano fijo
# puede producir, y seria otra vez fijar el contrato por el lado debil. El unico
# desvio legitimo es un ajuste de tamano (un estrato que no llena su cuota):
# 0.5 absorbe hasta 5 corridas de 10 cortas en un aula, y sigue a 128 tolerancias
# del valor del bug. Medido: desvio 0.0000.
#
# Costo: lo caro son los dos regimenes sobre el marco de 119 aulas con
# `pool_controlado`, un sorteo real (63 s) mas una estimacion MC directa (22 s)
# cada uno. Por eso van en dos archivos, que el CI corre a la vez: aqui el
# regimen con olas; en test-calc-muestra-aulas-mc-grano-contracasos.R el
# contra-caso sin olas, el estrato saturado y el censo. Los dos comparten
# helper-mc-grano.R. El contra-caso sin olas conserva el marco de 119 A PROPOSITO
# aunque uno chico seria mas barato: solo aislando `replacement_waves` como UNICA
# variable sirve de contra-caso. El defecto es determinista, no estadistico, asi
# que 10 corridas MC bastan; subir la precision solo compraria tiempo de CPU. Los
# contextos se memoizan para no pagar dos veces el mismo marco (el sorteo y el
# invariante de suma comparten el suyo).

test_that("pi_mc del titular no colapsa a 1 cuando las cadenas de reemplazo cubren el marco", {
  ctx <- .mc_grano_ctx_olas()
  df <- .mc_grano_seleccion("sel_olas", ctx)
  tit <- df[df$sample_role == "titular", , drop = FALSE]

  # Precondiciones del regimen que dispara el defecto. No son el contrato: estan
  # para que este test no pueda quedar verde POR AUSENCIA (si manana el sorteo
  # dejara aulas fuera del plan, los asserts de abajo pasarian sin que el conteo
  # se haya arreglado, y eso seria un falso verde).
  expect_equal(nrow(tit), 55L)
  expect_true("chain_reserve" %in% df$sample_role)     # hay olas de reemplazo
  expect_false("extra_reserve_pool" %in% df$sample_role) # el plan consume el marco
  expect_equal(unique(df$probability_source)[[1]], "monte_carlo_after_optimization")

  # El contrato, en universal y no en existencial: 55 de 119 aulas salen
  # titulares por corrida, asi que NINGUNA aula puede tener certeza de salir.
  # Con el bug vivo eran 55 de 55 en pi = 1; el `any(pi < 0.99)` que habia aqui
  # se conformaba con que UNA bajara. El numero exacto que el diseno permite es
  # cero, y es lo que se exige.
  expect_equal(sum(tit$pi_final >= .MC_GRANO_UNO), 0L)
  expect_equal(sum(tit$pi_mc >= .MC_GRANO_UNO), 0L)

  # El peso es el consumidor del numero: identidad exacta con 1/pi y, sobre todo,
  # DISCRIMINA entre aulas (con el bug era 1 para las 55, sd = 0).
  # El motor redondea el peso a 6 decimales (calc_muestra_aulas.R:4489), asi que
  # la identidad se afirma con esa cota y no con igualdad exacta.
  expect_lt(max(abs(tit$weight_classroom - 1 / tit$pi_final)), 1e-6)
  expect_true(all(is.finite(tit$weight_classroom) & tit$weight_classroom > 1))
  expect_gt(stats::sd(tit$weight_classroom), 0)

  # Amarre con el invariante de suma del test siguiente: la pi que mide sobre el
  # MARCO es, byte a byte, la que pondera a estos titulares (el MC es
  # determinista en la semilla). Sin esto, el invariante podria estar vigilando
  # un numero distinto del que llega al peso.
  pi_marco_tit <- ctx$pi_marco[match(tit$classroom_id, ctx$aula_frame$classroom_id)]
  expect_equal(max(abs(tit$pi_mc - pi_marco_tit)), 0)
})

test_that("la pi del titular suma el tamano del sorteo sobre el MARCO, global y por estrato", {
  ctx <- .mc_grano_ctx_olas()
  d <- .mc_grano_desvios(ctx)

  # Precondiciones: el grano de la suma es el marco entero, no la seleccion.
  expect_equal(nrow(ctx$aula_frame), 119L)
  expect_equal(ctx$n, 55L)
  expect_equal(sum(ctx$cuotas), 55L)
  expect_true(d$cuota_alcanzable)

  # Invariante de tamano fijo. Con el conteo arreglado da 55.0000; con el dominio
  # viejo (`!= "extra_reserve_pool"`) daba 119.0000 sobre el mismo marco y las
  # mismas semillas: 64 aulas de exceso, 128 veces la tolerancia.
  expect_lt(abs(d$global), .MC_GRANO_TOL)
  # Por estrato es estrictamente mas fuerte: atrapa un fix que conserve el total
  # pero mueva masa entre estratos. Medido: 0.0000 en los 6.
  expect_lt(max(abs(d$estratos)), .MC_GRANO_TOL)
  # pi_mc y pi_design estiman LO MISMO (la probabilidad de salir titular) por
  # vias distintas -simulacion vs formula-, y sobre el marco ambas suman n. Esta
  # es la comparacion sin condicionar que reemplaza a la de medias entre
  # seleccionados, que estaban sesgadas al alza respecto del marco.
  expect_lt(abs(d$contra_design), .MC_GRANO_TOL)
  expect_lt(abs(sum(ctx$pi_design) - 55), 1e-6) # la pi de diseno ya renormaliza a n

  expect_true(all(is.finite(ctx$pi_marco) & ctx$pi_marco >= 0 & ctx$pi_marco <= 1))
})
