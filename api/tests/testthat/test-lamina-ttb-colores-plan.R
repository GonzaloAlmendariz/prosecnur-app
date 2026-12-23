test_that("la lámina del Top Two Box usa los colores que declara el plan, no los del estándar", {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  cols <- c("#70AD47", "#ADD493", "#FFD965", "#F8CBAD", "#F4B183")
  slots <- list(valores = c(40, 30, 15, 10, 5), etiquetas = c("Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho"),
                top_two_indices = c(1, 2), colores = cols)
  o <- .lam_laminas_top_two_box(doc, slots, folio = 1)
  xml <- as.character(o$doc$slide$get_slide(o$doc$cursor)$get())
  expect_match(xml, "FFD965", fixed = TRUE)
  expect_false(grepl("D9D9D9", xml, fixed = TRUE))   # sin el neutro gris del estándar
  expect_match(xml, "Los dos valores superiores", fixed = TRUE)
})
