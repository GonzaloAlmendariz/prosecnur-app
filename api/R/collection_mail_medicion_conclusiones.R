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

# "rango probable de +0.22 a +0.84" / "su rango probable incluye el cero (−0.09 a +0.25)"
.mmed_rango_txt <- function(li, ls) {
  if (is.na(li %||% NA) || is.na(ls %||% NA)) return("")
  r <- sprintf("%s a %s", .mmed_signo(li), .mmed_signo(ls))
  if (li <= 0 && ls >= 0) sprintf("Su rango probable incluye el cero (%s)", r) else sprintf("rango probable de %s", r)
}

#' Conclusiones de la medición: una línea corta por análisis, con la cifra y su rango probable (IC 95 %).
#' @param analisis lo que devuelve `.mmed_analisis`; sin él, se calculan los efectos de `recordatorios`.
#' @keywords internal
.mmed_conclusiones <- function(recordatorios, canal = NULL, series = list(), hora_del_dia = NULL, analisis = NULL) {
  out <- character(0)
  ef <- analisis$efectos %||% .mmed_efectos(recordatorios, "h24")
  if (length(ef)) {
    ok <- Filter(function(e) !is.na(e$p_holm %||% NA) && e$p_holm < 0.05, ef)
    detalle <- vapply(ok, function(e) {
      alta <- if (e$dif >= 0) e$tarde else e$temprana
      baja <- if (e$dif >= 0) e$temprana else e$tarde
      li <- if (e$dif >= 0) e$li else -e$ls; ls <- if (e$dif >= 0) e$ls else -e$li
      sprintf("En el %s, %s supera a %s por %s puntos (%s)", e$etiqueta, alta, baja, .mmed_num(abs(e$dif)), .mmed_rango_txt(li, ls))
    }, "")
    out <- c(out, if (length(ok)) {
      sprintf("Hora: en %d de %d recordatorios la diferencia se mantiene al corregir por hacer varias pruebas. %s.",
              length(ok), length(ef), paste(detalle, collapse = ". "))
    } else {
      sprintf("Hora: en ninguno de los %d recordatorios la diferencia se mantiene al corregir por hacer varias pruebas.", length(ef))
    })
  }
  for (f in analisis$franjas %||% list()) {
    if (length(f$recordatorios) < 2L) next
    out <- c(out, sprintf("Franjas: sumando %s, la %s frente a la %s da %s puntos. %s.", .mmed_lista(f$recordatorios),
                          f$franja_tarde, f$franja_temprana, .mmed_signo(f$dif), .mmed_rango_txt(f$li, f$ls)))
  }
  ren <- Filter(function(r) isTRUE(r$completa_24), analisis$rendimiento %||% list())
  if (length(ren) >= 2L) {
    a <- ren[[1]]; z <- ren[[length(ren)]]
    cam <- vapply(ren, function(r) r$cambio_relativo %||% NA_real_, 0)
    k <- if (any(!is.na(cam))) which.min(cam) else NA_integer_
    inv <- function(r) identical(r$etiqueta, "Invitación")
    nom <- function(r) if (inv(r)) "la invitación" else sprintf("el %s", r$etiqueta)
    desde_ <- function(r) if (inv(r)) "de la invitación" else sprintf("del %s", r$etiqueta)
    hasta_ <- function(r) if (inv(r)) "a la invitación" else sprintf("al %s", r$etiqueta)
    out <- c(out, sprintf("Rendimiento: la tasa a 24 horas va de %s en %s a %s en %s.%s",
                          .mmed_pct_txt(a$tasa_24), nom(a), .mmed_pct_txt(z$tasa_24), nom(z),
                          if (is.na(k)) "" else sprintf(" La mayor caída es %s %s (%s\u00a0%%).", desde_(ren[[k - 1L]]), hasta_(ren[[k]]), .mmed_signo(cam[k], 0))))
  }
  pd <- analisis$por_dia %||% list()
  if (length(pd)) {
    n <- vapply(pd, function(d) as.numeric(d$completas), 0)
    k <- which.max(n); env <- unlist(pd[[k]]$envios)
    out <- c(out, sprintf("Completas por día: el día con más completas fue el %s, con %s%s.",
                          { d <- as.Date(pd[[k]]$dia); sprintf("%d/%d", as.integer(format(d, "%d")), as.integer(format(d, "%m"))) }, .mmed_n_txt(n[k]),
                          if (length(env)) sprintf(", cuando salió %s", if (identical(env[1], "Invitación")) "la invitación" else sprintf("el %s", .mmed_lista(env))) else ""))
  }
  if (!is.null(canal) && isTRUE(canal$hay)) {
    t <- canal$total
    vp <- canal$via_personal
    out <- c(out, sprintf("Correo personal: %s frente a %s en el control, %s puntos. %s.%s",
                          .mmed_pct_txt(t$pctA), .mmed_pct_txt(t$pctB), .mmed_signo(t$dif_pp), .mmed_rango_txt(t$dif_li, t$dif_ls),
                          if (isTRUE(vp$total > 0)) sprintf(" De quienes lo recibieron y completaron, el %s lo hizo desde el correo institucional.",
                                                            .mmed_pct_txt(vp$pct_institucional, 0)) else ""))
  }
  s <- Filter(function(x) x$n > 0, series)
  if (length(s) >= 2L) {
    alta <- s[[which.max(vapply(s, function(x) x$pct24 %||% -Inf, 0))]]
    out <- c(out, sprintf("Flujo: %s tiene la tasa más alta a 24 horas (%s).", alta$nombre, .mmed_pct_txt(alta$pct24)))
  }
  out
}
