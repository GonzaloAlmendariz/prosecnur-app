# =============================================================================
# Material de campo › Correo › Seguimiento: conclusiones de la medición.
#
# Reglas fijas sobre el análisis (collection_mail_medicion_analisis.R). Cada
# frase dice la diferencia en puntos, su intervalo del 95 % y el valor p; en
# las comparaciones múltiples, también el valor p ajustado por Holm. No hay
# rótulos verbales del tipo "diferencia clara": la lectura la hace quien lee,
# con el Método del informe. Sirven para cualquier campaña.
# =============================================================================

.mmed_num <- function(x, d = 2) if (is.null(x) || is.na(x)) "" else formatC(x, format = "f", digits = d)
.mmed_signo <- function(x, d = 2) if (is.null(x) || is.na(x)) "" else sprintf("%s%s", if (x < 0) "−" else "+", formatC(abs(x), format = "f", digits = d))

# "IC 95 %: +0.22 a +0.84"
.mmed_ic_txt <- function(li, ls) sprintf("IC 95 %%: %s a %s", .mmed_signo(li), .mmed_signo(ls))

.mmed_p_corto <- function(p) {
  if (is.null(p) || is.na(p)) return("")
  if (p < 0.001) "< 0.001" else formatC(p, format = "f", digits = if (p < 0.1) 3 else 2)
}

# Un efecto orientado dicho a favor de la hora que respondió más.
.mmed_efecto_txt <- function(e, con_holm = TRUE) {
  alta <- if ((e$dif %||% 0) >= 0) e$tarde else e$temprana
  baja <- if ((e$dif %||% 0) >= 0) e$temprana else e$tarde
  pa <- if ((e$dif %||% 0) >= 0) e$pct_tarde else e$pct_temprana
  pb <- if ((e$dif %||% 0) >= 0) e$pct_temprana else e$pct_tarde
  li <- if ((e$dif %||% 0) >= 0) e$li else -e$ls
  ls <- if ((e$dif %||% 0) >= 0) e$ls else -e$li
  sprintf("%s %s contra %s %s, %s puntos a favor de %s (%s; p %s%s)",
          alta, .mmed_pct_txt(pa), baja, .mmed_pct_txt(pb), .mmed_num(abs(e$dif)), alta, .mmed_ic_txt(li, ls),
          if (e$p < 0.001) "< 0.001" else sprintf("= %s", .mmed_p_corto(e$p)),
          if (con_holm && !is.na(e$p_holm %||% NA)) sprintf("; p ajustado %s", if (e$p_holm < 0.001) "< 0.001" else sprintf("= %s", .mmed_p_corto(e$p_holm))) else "")
}

.mmed_franja_par_txt <- function(f) sprintf("%s frente a %s", f$franja_tarde, f$franja_temprana)

#' Conclusiones de la medición.
#' @param analisis lo que devuelve `.mmed_analisis`; sin él, se calculan los efectos de `recordatorios`.
#' @keywords internal
.mmed_conclusiones <- function(recordatorios, canal = NULL, series = list(), hora_del_dia = NULL, analisis = NULL) {
  out <- character(0)
  ef <- analisis$efectos %||% .mmed_efectos(recordatorios, "h24")
  if (length(ef)) {
    ok <- Filter(function(e) !is.na(e$p_holm %||% NA) && e$p_holm < 0.05, ef)
    sin_ajuste <- Filter(function(e) !is.na(e$p %||% NA) && e$p < 0.05 && !(e$p_holm < 0.05), ef)
    n <- length(ef)
    out <- c(out, if (length(ok)) {
      sprintf("De %d %s comparados a las 24 horas, %d %s p ajustado por Holm menor que 0.05: %s.",
              n, if (n == 1L) "recordatorio" else "recordatorios", length(ok), if (length(ok) == 1L) "tiene" else "tienen",
              paste(vapply(ok, function(e) sprintf("en el %s (%s), %s", e$etiqueta, e$dia, .mmed_efecto_txt(e)), ""), collapse = "; "))
    } else {
      sprintf("De %d %s comparados a las 24 horas, ninguno tiene p ajustado por Holm menor que 0.05.",
              n, if (n == 1L) "recordatorio" else "recordatorios")
    })
    if (length(sin_ajuste)) {
      out <- c(out, sprintf("Sin ajustar, también %s p menor que 0.05: %s.",
                            if (length(sin_ajuste) == 1L) "tiene" else "tienen",
                            paste(vapply(sin_ajuste, function(e) sprintf("el %s, %s", e$etiqueta, .mmed_efecto_txt(e)), ""), collapse = "; ")))
    }
    # Cambio relativo de las comparaciones con p ajustado menor que 0.05.
    for (e in ok) {
      if (!is.na(e$relativo %||% NA)) {
        alta <- if (e$dif >= 0) e$tarde else e$temprana
        rel <- if (e$dif >= 0) e$relativo else 100 * (1 / (1 + e$relativo / 100) - 1)
        out <- c(out, sprintf("En el %s, %s dio %s %% más completas que la otra hora.", e$etiqueta, alta, .mmed_num(rel, 0)))
      }
    }
    cruz <- Filter(function(e) isTRUE(e$cruce), ef)
    for (e in cruz) {
      out <- c(out, sprintf("En el %s los grupos cambiaron de hora respecto del recordatorio anterior (grupos cruzados): %s.",
                            e$etiqueta, .mmed_efecto_txt(e, con_holm = FALSE)))
    }
    dmd <- vapply(ef, function(e) e$dmd %||% NA_real_, 0)
    if (any(!is.na(dmd))) {
      out <- c(out, sprintf("Con sus tamaños, cada recordatorio podía detectar diferencias de %s a %s puntos con 80 %% de potencia; diferencias menores pueden existir sin que la prueba las distinga.",
                            .mmed_num(min(dmd, na.rm = TRUE)), .mmed_num(max(dmd, na.rm = TRUE))))
    }
  }
  # Ventaja temprana: p < 0.05 a 2 horas y no a 24.
  ef2 <- analisis$efectos_2h %||% list()
  for (e2 in ef2) {
    e24 <- Filter(function(e) identical(e$etiqueta, e2$etiqueta), ef)
    if (!is.na(e2$p %||% NA) && e2$p < 0.05 && length(e24) && !(e24[[1]]$p < 0.05)) {
      out <- c(out, sprintf("En el %s, a las 2 horas: %s; a las 24 horas la diferencia es de %s puntos (p = %s).",
                            e2$etiqueta, .mmed_efecto_txt(e2, con_holm = FALSE), .mmed_num(abs(e24[[1]]$dif)), .mmed_p_corto(e24[[1]]$p)))
    }
  }
  for (f in analisis$franjas %||% list()) {
    if (length(f$recordatorios) < 2L) next
    out <- c(out, sprintf("Combinando %s, %s: %s contra %s, diferencia de %s puntos (%s; p ajustado = %s).",
                          .mmed_lista(f$recordatorios), .mmed_franja_par_txt(f), .mmed_pct_txt(f$pct_tarde), .mmed_pct_txt(f$pct_temprana),
                          .mmed_signo(f$dif), .mmed_ic_txt(f$li, f$ls), .mmed_p_corto(f$p_holm)))
  }
  ren <- analisis$rendimiento %||% list()
  if (length(ren) >= 2L) {
    a <- ren[[1]]; z <- ren[[length(ren)]]
    out <- c(out, sprintf("La tasa de completas a 24 horas pasó de %s en el %s a %s en el %s; el %s aportó %s de las completas atribuidas a recordatorios.",
                          .mmed_pct_txt(a$tasa_24), a$etiqueta, .mmed_pct_txt(z$tasa_24), z$etiqueta,
                          a$etiqueta, .mmed_pct_txt(a$parte_atribuidas, 0)))
  }
  if (!is.null(canal) && isTRUE(canal$hay)) {
    t <- canal$total
    out <- c(out, sprintf("Prueba de canal: con correo personal completó el %s (%s) y en el control el %s (%s); diferencia de %s puntos (%s; p %s).",
                          .mmed_pct_txt(t$pctA), .mmed_k_de_n(t$xA, t$nA), .mmed_pct_txt(t$pctB), .mmed_k_de_n(t$xB, t$nB),
                          .mmed_signo(t$dif_pp), .mmed_ic_txt(t$dif_li, t$dif_ls),
                          if (!is.na(canal$p) && canal$p < 0.001) "< 0.001" else sprintf("= %s", .mmed_p_corto(canal$p))))
    vp <- canal$via_personal
    if (vp$total > 0) {
      out <- c(out, sprintf("De las %s completas del grupo con correo personal, el %s llegó por el correo institucional y el %s por el personal (dirección del último clic).",
                            .mmed_n_txt(vp$total), .mmed_pct_txt(vp$pct_institucional, 0), .mmed_pct_txt(vp$pct_personal, 0)))
    }
  }
  if (length(series) >= 2L) {
    s <- Filter(function(x) x$n > 0, series)
    if (length(s) >= 2L) {
      rap <- s[[which.min(vapply(s, function(x) x$mediana_h %||% Inf, 0))]]
      alta <- s[[which.max(vapply(s, function(x) x$pct24 %||% -Inf, 0))]]
      out <- c(out, sprintf("En el flujo de respuesta, %s tiene la tasa más alta a 24 horas (%s) y %s la mediana más corta hasta completar (%s horas).",
                            alta$nombre, .mmed_pct_txt(alta$pct24), rap$nombre, formatC(rap$mediana_h, format = "fg")))
    }
  }
  if (!is.null(hora_del_dia) && hora_del_dia$total > 0) {
    ph <- hora_del_dia$por_hora
    pico <- which.max(ph) - 1L
    out <- c(out, sprintf("La hora del día con más completas es de %s a %s: %s de %s (%s).",
                          .mmed_hora_entera(pico), .mmed_hora_entera((pico + 1L) %% 24L),
                          .mmed_n_txt(ph[pico + 1L]), .mmed_n_txt(hora_del_dia$total),
                          .mmed_pct_txt(100 * ph[pico + 1L] / hora_del_dia$total, 1)))
  }
  out
}
