# Contrato transversal: los nombres que se escapan para una expresión regular usan
# PCRE. Recorre todo api/R, así que un archivo de cualquier módulo puede romperlo.

source("setup-load-all.R")

test_that("ningún escape de nombres para expresiones regulares omite perl = TRUE", {
  # Sin PCRE, "[\\W]" es la barra o la letra W: escapa la W como "\W" y no escapa el punto.
  archivos <- list.files(test_path("..", "..", "R"), pattern = "[.]R$", full.names = TRUE)
  skip_if(!length(archivos))
  malos <- unlist(lapply(archivos, function(f) {
    l <- readLines(f, warn = FALSE, encoding = "UTF-8")
    i <- grep('gsub("([\\\\W])"', l, fixed = TRUE)
    i <- i[!grepl("perl = TRUE", l[i], fixed = TRUE)]
    if (length(i)) paste0(basename(f), ":", i)
  }))
  expect_identical(malos, NULL)
})
