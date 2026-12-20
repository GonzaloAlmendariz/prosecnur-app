test_that("los rótulos pierden el HTML de Kobo y conservan el texto", {
  x <- c(
    '<span style="color: #1f4e79">¿Con qué frecuencia lee el diario?</span>',
    "Primera línea<br>segunda línea",
    "<b>Muy</b>&nbsp;de acuerdo",
    "**Nada** satisfecho",
    "Menos de 18 años (< 18)",
    "Tom &amp; Jerry &#233;xito",
    NA_character_,
    "Sin marcado"
  )
  expect_equal(
    .rotulo_sin_html(x),
    c("¿Con qué frecuencia lee el diario?", "Primera línea segunda línea", "Muy de acuerdo", "Nada satisfecho",
      "Menos de 18 años (< 18)", "Tom & Jerry éxito", NA_character_, "Sin marcado")
  )
  nombrado <- c(p1 = "<i>Uno</i>", p2 = "Dos")
  expect_equal(.rotulo_sin_html(nombrado), c(p1 = "Uno", p2 = "Dos"))
})

test_that("el instrumento de los entregables llega sin HTML en preguntas, opciones y órdenes", {
  inst <- structure(list(
    survey = data.frame(type = "select_one frec", name = "p1",
                        label = '<span style="font-weight:bold">Frecuencia</span>', stringsAsFactors = FALSE),
    choices = data.frame(list_name = "frec", name = c("1", "2"),
                         label = c("<b>Diariamente</b>", "Ocasionalmente"), stringsAsFactors = FALSE),
    var_labels = c(p1 = "<span>Frecuencia</span>"),
    dicc_code_to_label = list(frec = c(`1` = "<b>Diariamente</b>", `2` = "Ocasionalmente")),
    orders_list = list(p1 = list(names = c("1", "2"), labels = c("<b>Diariamente</b>", "Ocasionalmente")))
  ), class = c("prosecnur_instrumento", "list"))
  out <- .inst_rotulos_sin_html(inst)
  expect_s3_class(out, "prosecnur_instrumento")
  expect_equal(out$survey$label, "Frecuencia")
  expect_equal(out$choices$label, c("Diariamente", "Ocasionalmente"))
  expect_equal(out$choices$name, c("1", "2"))
  expect_equal(unname(out$var_labels), "Frecuencia")
  expect_equal(unname(out$dicc_code_to_label$frec), c("Diariamente", "Ocasionalmente"))
  expect_equal(out$orders_list$p1$labels, c("Diariamente", "Ocasionalmente"))

  limpio <- .bases_clean_report_instrument(inst)
  expect_equal(limpio$survey$label, "Frecuencia")

  vars <- .graficos_extract_vars_from_inst(inst)
  expect_equal(vars[[1]]$label, "Frecuencia")
})

test_that("el título de una escala sin tema dice sus extremos sin comillas", {
  v <- list(choices = list(
    list(name = "1", label = "Diariamente"), list(name = "2", label = "Varias veces por semana"),
    list(name = "3", label = "Una vez por semana"), list(name = "4", label = "Ocasionalmente")
  ))
  expect_equal(.graficos_plan_titulo_de_escala(v), "De diariamente a ocasionalmente")
})
