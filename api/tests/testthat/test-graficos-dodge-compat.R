test_that("position_dodge con y sin invertir no falla con la versión instalada de ggplot2", {
  expect_s3_class(.pos_dodge(0.8, FALSE), "Position")
  expect_s3_class(.pos_dodge(0.8, TRUE), "Position")
  expect_s3_class(.pos_dodge(0.8, NULL), "Position")
  df <- data.frame(x = c("a", "a", "b", "b"), g = c("u", "v", "u", "v"), y = c(1, 2, 3, 4))
  p <- ggplot2::ggplot(df, ggplot2::aes(x, y, fill = g)) + ggplot2::geom_col(position = .pos_dodge(0.8, TRUE))
  expect_no_error(ggplot2::ggplot_build(p))
})
