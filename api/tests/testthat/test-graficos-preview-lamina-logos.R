source("setup-load-all.R")

# Checklist graficos-acnur-lamina-a-lamina-2026-12-02, ítem 1. Con el perfil ACNUR el gráfico de una lámina armada a mano
# sale dibujado con formas (DrawingML de rvg) dentro de la ranura `prosecnur:slide_1:plot`, y la única imagen de la
# lámina es el logo de Pulso en el pie. El clasificador lo llamaba "ruta_anterior" y la app decía "Sale como imagen".
# Un logo del pie, de la portada o del cliente no es un gráfico; un dibujo de formas no es una imagen.

.pll_logo <- function(nombre = "PULSO PUCP footer logo") {
  sprintf('<p:pic><p:nvPicPr><p:cNvPr id="24" name="%s" descr="PULSO PUCP"/><p:cNvPicPr/><p:nvPr><p:ph/></p:nvPr></p:nvPicPr><p:blipFill/></p:pic>', nombre)
}
.pll_sp <- function(nombre) sprintf('<p:sp><p:nvSpPr><p:cNvPr id="3" name="%s"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr></p:sp>', nombre)
.pll_dibujo <- function(nombre = "prosecnur:slide_1:plot") {
  sprintf(paste0('<p:grpSp xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:nvGrpSpPr><p:cNvPr id="5" name="%s"/>',
                 '<p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>%s%s</p:grpSp>'), nombre, .pll_sp("rc3"), .pll_sp("tx12"))
}
.pll_ruta_anterior <- function() paste0(.pll_sp("prosecnur:slide_1:title"), .pll_dibujo(), .pll_sp("prosecnur:slide_1:base"),
                                        .pll_sp("prosecnur:slide_1:right"))

test_that("un gráfico dibujado con formas en su ranura y un logo en el pie no sale como imagen", {
  expect_identical(.pptx_lamina_estado(paste0(.pll_ruta_anterior(), .pll_logo())), "marco")
  expect_identical(.pptx_lamina_estado(.pll_ruta_anterior()), "marco")
  expect_identical(.pptx_lamina_estado(paste0(.pll_ruta_anterior(), .pll_logo("logo_cliente:pie"))), "marco")
})

test_that("una imagen en la ranura del gráfico, o un gráfico pegado como imagen, sigue siendo ruta anterior", {
  en_ranura <- '<p:pic><p:nvPicPr><p:cNvPr id="4" name="prosecnur:slide_1:plot"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/></p:pic>'
  expect_identical(.pptx_lamina_estado(paste0(.pll_sp("prosecnur:slide_1:title"), en_ranura, .pll_logo())), "ruta_anterior")
  suelta <- '<p:pic><p:nvPicPr><p:cNvPr id="6" name="Imagen 3"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/></p:pic>'
  expect_identical(.pptx_lamina_estado(paste0(suelta, .pll_logo())), "ruta_anterior")
  expect_identical(.pptx_lamina_estado(paste0(.pll_sp("prosecnur:slide_1:title"), suelta, .pll_logo())), "ruta_anterior")
  # El ícono de una lámina de estructura tampoco es el gráfico.
  icono <- '<p:pic><p:nvPicPr><p:cNvPr id="7" name="objetivo:icono"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill/></p:pic>'
  expect_identical(.pptx_lamina_estado(paste0(.pll_sp("prosecnur:objetivo"), icono, .pll_logo())), "estructura")
})

test_that("portada y ficha con sólo el logo no se leen como un gráfico pegado como imagen", {
  portada <- paste0(.pll_sp("prosecnur:title_slide:title"), .pll_sp("prosecnur:title_slide:subtitle"), .pll_logo("PULSO PUCP cover logo"))
  expect_identical(.pptx_lamina_estado(portada), "estructura")
  ficha <- paste0('<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="2" name=""/></p:nvGraphicFramePr></p:graphicFrame>', .pll_logo())
  expect_identical(.pptx_lamina_estado(ficha), "sin_grafico")
  expect_identical(.pptx_lamina_estado(.pll_logo("PULSO PUCP section logo")), "sin_grafico")
})
