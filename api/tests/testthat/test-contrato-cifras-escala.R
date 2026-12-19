# Contrato de cifras de escala compartido con el frontend (fixtures/contrato/cifras-escala.json): el PPT, el tablero y
# los recorridos escriben el mismo Top Two Box (R3, D6) y el mismo promedio (D7). El espejo en TypeScript es
# frontend/src/features/dashboard/tablero/bloques/contratoCifrasEscala.test.ts.

.cce <- jsonlite::fromJSON(testthat::test_path("fixtures", "contrato", "cifras-escala.json"), simplifyVector = FALSE)$casos

for (caso in .cce) local({
  caso <- caso
  test_that(paste("contrato de cifras de escala:", caso$id), {
    op <- caso$opciones
    cols <- paste0("t", seq_along(op))
    et <- stats::setNames(vapply(op, `[[`, "", "etiqueta"), cols)
    d <- data.frame(item = "A", N = 1000)
    for (k in seq_along(op)) d[[cols[k]]] <- op[[k]]$proporcion
    s <- preparar_escala(d, "item", "N", cols, et, barra_extra_preset = "top2box", top2box_labels = unlist(caso$suman))
    expect_identical(s$box$rotulo, caso$columna)
    expect_equal(unname(s$box$unidades), caso$top_box)

    ch <- data.frame(list_name = "e", name = vapply(op, `[[`, "", "codigo"), label = unname(et), stringsAsFactors = FALSE)
    n <- 1000 * vapply(op, `[[`, 0, "proporcion")
    expect_equal(.graficos_promedio_escala(unname(et), n, "e", ch), caso$promedio, tolerance = 1e-9)
    entran <- ch$name[ch$name != "99"]
    tab <- .tablero_promedio_celda(cod = ch$name, n = n, pct = n / 1000, estado = rep("publicable", length(n)), entran = entran,
                                   minimo = list(suprimir = 1L, insuficiente = 1L), var = "p")$valor
    expect_equal(tab, caso$promedio, tolerance = 1e-9)
  })
})
