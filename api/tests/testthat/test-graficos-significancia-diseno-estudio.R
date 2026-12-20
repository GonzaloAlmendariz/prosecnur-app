source("setup-load-all.R")

# Revamp de Gráficos, G4 (D1 a D4): la regla de diferencias sale del tipo de estudio y de la técnica de Cálculo, no del
# nombre de una columna; en censos, cuotas y conveniencia se marca sin prueba (10 puntos y 50 casos por grupo).

.ind_dos_grupos <- function(p_a, p_b, n_a, n_b) {
  ya <- c(rep(1, round(p_a * n_a)), rep(0, n_a - round(p_a * n_a)))
  yb <- c(rep(1, round(p_b * n_b)), rep(0, n_b - round(p_b * n_b)))
  Y <- cbind(Si = c(ya, yb), No = 1 - c(ya, yb))
  list(ind = list(Y = Y, codigos = list(Si = "1", No = "2"), tipo = "so", w = rep(1, nrow(Y)), en_base = rep(TRUE, nrow(Y))),
       g = c(rep("A", n_a), rep("B", n_b)))
}

test_that("la clase de diseño sale de la técnica de Cálculo antes que de la Ficha", {
  expect_equal(.sig_diseno_desde_tecnicas(c("prob_conglomerado_multietapico")), "conglomerados")
  expect_equal(.sig_diseno_desde_tecnicas(c("prob_aleatorio_simple", "prob_estratificado")), "probabilistico")
  expect_equal(.sig_diseno_desde_tecnicas(c("intencion_censal")), "no_probabilistico")
  expect_equal(.sig_diseno_desde_tecnicas(c("barrido")), "no_probabilistico")
  # Una mezcla de componentes aleatorios y no aleatorios no permite afirmar significancia en el informe.
  expect_equal(.sig_diseno_desde_tecnicas(c("prob_aleatorio_simple", "no_prob_cuotas")), "no_probabilistico")
  expect_null(.sig_diseno_desde_tecnicas(c("tecnica_desconocida", NA)))

  expect_equal(.sig_diseno_desde_perfil(list(tipo = "aulas", seleccion = "conglomerados")), "conglomerados")
  expect_equal(.sig_diseno_desde_perfil(list(tipo = "territorial", seleccion = "ump_aleatoria")), "conglomerados")
  expect_equal(.sig_diseno_desde_perfil(list(tipo = "territorial", seleccion = "conveniencia")), "no_probabilistico")
  expect_equal(.sig_diseno_desde_perfil(list(tipo = "acreditacion", diseno = "cliente")), "no_probabilistico")
  expect_null(.sig_diseno_desde_perfil(list(tipo = "telefonico", diseno = "calc-muestra")))

  s <- list(calc_muestra_estudio = list(componentes = list(list(resultado = list(tecnica = "prob_aleatorio_simple")))))
  expect_equal(.sig_diseno_del_estudio(s), list(clase = "probabilistico", origen = "calculo"))
  expect_equal(.sig_diseno_del_estudio(list())$clase, "sin_declarar")
})

test_that("la propuesta sigue al diseño y la columna de aula solo nombra el conglomerado (D1)", {
  con_aula <- data.frame(aula = c("a", "b"), x = 1:2)
  # Un estudio por conveniencia con columna «aula» no se prueba por Rao-Scott: la columna no decide la prueba.
  nop <- .sig_regla_propuesta(con_aula, "no_probabilistico")
  expect_equal(nop$prueba, "umbral"); expect_equal(nop$umbral_puntos, 10); expect_equal(nop$base_minima, 50)
  cong <- .sig_regla_propuesta(con_aula, "conglomerados")
  expect_equal(cong$prueba, "rao_scott"); expect_equal(cong$correccion, "bh_informe"); expect_equal(cong$conglomerado, "aula")
  # Aleatorio sin conglomerado: varianza del diseño (cada caso su conglomerado) y BH del informe (D3, D4).
  prob <- .sig_regla_propuesta(con_aula, "probabilistico")
  expect_equal(prob$prueba, "rao_scott"); expect_equal(prob$correccion, "bh_informe"); expect_null(prob$conglomerado)
  expect_silent(.sig_regla_validar_base(prob, data.frame(x = 1)))
  # Un aleatorio estratificado sin conglomerado conserva sus estratos en la varianza.
  prob_estr <- .sig_regla_propuesta(data.frame(estrato = c("a", "b"), x = 1:2), "probabilistico")
  expect_equal(prob_estr$estrato, "estrato"); expect_null(prob_estr$conglomerado)
  # Sin diseño declarado queda la propuesta de antes, por la base.
  expect_equal(.sig_regla_propuesta(data.frame(x = 1), "sin_declarar")$prueba, "z")
  expect_equal(.sig_regla_propuesta(con_aula, "sin_declarar")$prueba, "rao_scott")

  # La regla del estudio sin guardar lee la clase que trae la config de Gráficos.
  rr <- .sig_regla_del_estudio(list(diseno_muestral = list(clase = "no_probabilistico")), con_aula)
  expect_equal(rr$origen, "propuesta"); expect_equal(rr$regla$prueba, "umbral")
  # Una regla guardada manda: el analista ya decidió.
  rr2 <- .sig_regla_del_estudio(list(diseno_muestral = list(clase = "no_probabilistico"), significancia = list(prueba = "z")), con_aula)
  expect_equal(rr2$regla$prueba, "z")
})

test_that("sin prueba se marcan 10 puntos o más entre grupos de 50 casos o más, y nunca frágiles (D2)", {
  regla <- .sig_regla_normalizar(list(prueba = "umbral", umbral_puntos = 10, base_minima = 50))
  # 12 puntos con 60 casos por grupo: se marca aunque la z no lo daría significativo.
  d <- .ind_dos_grupos(0.55, 0.43, 60, 60)
  ev <- .sig_veredictos(.sig_evaluar(d$ind, d$g, c("A", "B"), regla = regla, filas = "Si"), regla)
  expect_equal(ev$pares$veredicto, "marcada")
  expect_equal(nrow(ev$marcas), 1L); expect_false(any(ev$marcas$fragil))
  expect_length(.sig_p_para_familia(ev), 0L)
  # 8 puntos con muchos casos: no se marca aunque la z sí lo daría significativo.
  d2 <- .ind_dos_grupos(0.58, 0.50, 2000, 2000)
  ev2 <- .sig_veredictos(.sig_evaluar(d2$ind, d2$g, c("A", "B"), regla = regla, filas = "Si"), regla)
  expect_equal(ev2$pares$veredicto, "no_significativa")
  # 20 puntos con un grupo de 40 casos: no se compara.
  d3 <- .ind_dos_grupos(0.70, 0.50, 40, 300)
  ev3 <- .sig_veredictos(.sig_evaluar(d3$ind, d3$g, c("A", "B"), regla = regla, filas = "Si"), regla)
  expect_equal(ev3$pares$veredicto, "no_comparable")
})

test_that("sin prueba, un umbral de 0 no marca una diferencia de 0 y no se publica p ni intervalo", {
  regla <- .sig_regla_normalizar(list(prueba = "umbral", umbral_puntos = 0, base_minima = 50))
  d <- .ind_dos_grupos(0.50, 0.50, 200, 200)
  ev <- .sig_veredictos(.sig_evaluar(d$ind, d$g, c("A", "B"), regla = regla, filas = "Si"), regla)
  expect_equal(ev$pares$veredicto, "no_significativa")
  d2 <- .ind_dos_grupos(0.55, 0.50, 200, 200)
  ev2 <- .sig_veredictos(.sig_evaluar(d2$ind, d2$g, c("A", "B"), regla = regla, filas = "Si"), regla)
  expect_equal(ev2$pares$veredicto, "marcada")
  j <- .sig_pares_json(ev2)[[1]]
  expect_true(is.na(j$p)); expect_true(is.na(j$p_ajustado)); expect_true(all(is.na(j$ic)))
})

test_that("los textos dicen «diferencia de al menos 10 puntos» y no prometen una prueba que no se hizo", {
  regla <- .sig_regla_normalizar(list(prueba = "umbral", umbral_puntos = 10, base_minima = 50))
  metodo <- .sig_texto_metodo(regla)
  expect_match(metodo, "Sin prueba de significancia")
  expect_match(metodo, "al menos 10 puntos")
  marcas <- .sig_texto_linea_marcas(regla)
  expect_match(marcas, "diferencia de al menos 10 puntos")
  expect_false(grepl("significativa", marcas))
  expect_null(.sig_texto_bajo_umbral(regla))
  expect_false(grepl("significativa", .sig_texto_como_leer(regla)))
  expect_match(.tpub_texto_pie(regla), "sin prueba de significancia")
  expect_match(.dif_texto_metodo(regla), "sin prueba de significancia")
  # Aleatorio sin conglomerado: la frase no inventa un aula.
  prob <- .sig_regla_normalizar(list(prueba = "rao_scott", correccion = "bh_informe"))
  expect_match(.sig_texto_metodo(prob), "varianza del diseño")
  expect_false(grepl("Rao-Scott por", .sig_texto_metodo(prob)))
  expect_false(grepl("conglomerado", .sig_texto_bases_chicas(prob, "A")))
})
