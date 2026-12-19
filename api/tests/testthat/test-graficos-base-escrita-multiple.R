# Base escrita con el total de la muestra en una lámina de opción múltiple (graficos_base_escrita_multiple.R).

lamina_sm <- function(base, args = list(var = "estudiantes$p2")) {
  list(id = "s1", tipo = "p_slide_1_grafico", payload = list(base = base, grafico = list(graficador = "p_barras", args = args)))
}

con_semantica <- function(n_base, menciones, total, code) {
  sem_falsa <- function(sid, ref, base_activa = "default", cache = new.env(parent = emptyenv())) {
    cache[["ctx:estudiantes"]] <- list(ctx = list(data = data.frame(id = seq_len(total))), vars = list())
    list(note = "", n_base = n_base, n_menciones = menciones)
  }
  testthat::with_mocked_bindings(code, .graficos_formato_base_semantica = sem_falsa)
}

test_that("la base escrita con el total pasa a quienes marcaron alguna opción", {
  con_semantica(2599L, 6000L, 2614L, {
    s <- .graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 2,614 encuestas"))
    expect_identical(s$payload$base, "Base: 2,599 encuestas")
    s <- .graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 2614"))
    expect_identical(s$payload$base, "Base: 2599")
  })
})

test_that("una base escrita con otra cifra, una pregunta de respuesta única o un cruce no se tocan", {
  con_semantica(2599L, 6000L, 2614L, {
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 1,814 docentes"))$payload$base, "Base: 1,814 docentes")
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 12,614 encuestas"))$payload$base, "Base: 12,614 encuestas")
    cruce <- lamina_sm("Base: 2,614 encuestas", list(var = "estudiantes$p2", cruces = list("estudiantes$sexo")))
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", cruce)$payload$base, "Base: 2,614 encuestas")
  })
  con_semantica(3L, 4L, 4L, {
    nota <- "Base: 3; 4 menciones. Los porcentajes no suman 100%."
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", lamina_sm(nota))$payload$base, nota)
  })
  con_semantica(2599L, NA_integer_, 2614L, {
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 2,614 encuestas"))$payload$base, "Base: 2,614 encuestas")
  })
  con_semantica(2614L, 6000L, 2614L, {
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", lamina_sm("Base: 2,614 encuestas"))$payload$base, "Base: 2,614 encuestas")
  })
})

test_that("sin base escrita la lámina queda igual", {
  con_semantica(2599L, 6000L, 2614L, {
    s <- lamina_sm(NULL)
    expect_identical(.graficos_base_escrita_multiple_lamina("sid", s), s)
  })
})
