# La clase de diseño del estudio para la regla de diferencias (revamp de Gráficos, decisión G4, D1 a D4)
# =====================================================================================================
#
# La prueba que se propone sale del tipo de estudio y de la técnica de Cálculo de muestra, no del nombre de una
# columna. La columna de aula solo nombra el conglomerado cuando el diseño lo tiene.
#
#   conglomerados      aulas, territorial aleatorio por manzanas o técnica multietápica de Cálculo:
#                      Rao-Scott por el conglomerado y Benjamini-Hochberg del informe.
#   probabilistico     aleatorio simple, sistemático o estratificado: prueba con la varianza del diseño (cada caso su
#                      conglomerado) y Benjamini-Hochberg del informe.
#   no_probabilistico  censo, barrido, cuotas, conveniencia o lista que entrega el cliente: sin prueba, al menos
#                      10 puntos y 50 casos por grupo.
#   sin_declarar       ni la Ficha del estudio ni Cálculo dicen el diseño: se propone como antes, por la base.
#
# Cálculo manda sobre la Ficha porque nombra la técnica de cada componente. Si los componentes mezclan técnicas
# probabilísticas y no probabilísticas, el informe se lee con la regla sin prueba: una sola regla para todo el informe
# (ADR 0128) no puede afirmar significancia sobre una parte que no es una muestra aleatoria.

.SIG_TECNICAS_CONGLOMERADO <- c("prob_conglomerado_multietapico")
.SIG_TECNICAS_PROBABILISTICAS <- c("prob_aleatorio_simple", "sistematico", "prob_estratificado",
                                   "prob_estratificado_independiente")
.SIG_TECNICAS_NO_PROBABILISTICAS <- c("intencion_censal", "barrido", "no_prob_cuotas", "no_prob_conveniencia",
                                      "listado_externo_meta_fija")
.SIG_CLASES_DISENO <- c("conglomerados", "probabilistico", "no_probabilistico", "sin_declarar")

#' Clase de diseño desde las técnicas de los componentes de Cálculo de muestra, o NULL si no hay ninguna conocida
#' @keywords internal
.sig_diseno_desde_tecnicas <- function(tecnicas) {
  t <- unique(tolower(trimws(as.character(unlist(tecnicas %||% character(0))))))
  t <- t[!is.na(t) & nzchar(t)]
  conocidas <- t[t %in% c(.SIG_TECNICAS_CONGLOMERADO, .SIG_TECNICAS_PROBABILISTICAS, .SIG_TECNICAS_NO_PROBABILISTICAS)]
  if (!length(conocidas)) return(NULL)
  if (any(conocidas %in% .SIG_TECNICAS_NO_PROBABILISTICAS)) return("no_probabilistico")
  if (any(conocidas %in% .SIG_TECNICAS_CONGLOMERADO)) return("conglomerados")
  "probabilistico"
}

#' Clase de diseño desde el perfil de la Ficha del estudio (`tipo`, `seleccion`, `diseno`), o NULL
#' @keywords internal
.sig_diseno_desde_perfil <- function(perfil) {
  if (!is.list(perfil)) return(NULL)
  tipo <- as.character(perfil$tipo %||% "")[1]
  seleccion <- as.character(perfil$seleccion %||% "")[1]
  diseno <- as.character(perfil$diseno %||% "")[1]
  if (identical(tipo, "aulas")) return("conglomerados")
  if (identical(tipo, "territorial")) return(if (identical(seleccion, "conveniencia")) "no_probabilistico" else "conglomerados")
  if (tipo %in% c("telefonico", "acreditacion")) return(if (identical(diseno, "calc-muestra")) NULL else "no_probabilistico")
  NULL
}

#' Técnicas declaradas en Cálculo de muestra (una por componente)
#' @keywords internal
.sig_tecnicas_de_calculo <- function(s) {
  est <- (s %||% list())$calc_muestra_estudio
  comps <- if (is.list(est)) est$componentes %||% list() else list()
  vapply(comps, function(c) {
    c <- c %||% list()
    as.character(((c$resultado %||% list())$tecnica %||% c$tecnica %||% NA_character_))[1]
  }, character(1))
}

#' Clase de diseño del estudio de la sesión
#'
#' @param s Estado de la sesión (`session_get(sid)`).
#' @return `list(clase, origen)`; `origen` es `"calculo"`, `"ficha_estudio"` o `"ninguno"`.
#' @keywords internal
.sig_diseno_del_estudio <- function(s) {
  if (!is.list(s)) return(list(clase = "sin_declarar", origen = "ninguno"))
  por_tecnica <- tryCatch(.sig_diseno_desde_tecnicas(.sig_tecnicas_de_calculo(s)), error = function(e) NULL)
  if (!is.null(por_tecnica)) return(list(clase = por_tecnica, origen = "calculo"))
  perfiles <- tryCatch(.planner_payload_perfiles(s), error = function(e) list())
  por_perfil <- if (length(perfiles)) .sig_diseno_desde_perfil(perfiles[[1]]) else NULL
  if (!is.null(por_perfil)) return(list(clase = por_perfil, origen = "ficha_estudio"))
  list(clase = "sin_declarar", origen = "ninguno")
}

#' Clase de diseño que viaja en una config de Gráficos (`graficos_config$diseno_muestral`), o `sin_declarar`
#' @keywords internal
.sig_diseno_de_config <- function(graficos_config) {
  d <- if (is.list(graficos_config)) graficos_config$diseno_muestral else NULL
  clase <- as.character((if (is.list(d)) d$clase else d) %||% "")[1]
  if (is.na(clase) || !clase %in% .SIG_CLASES_DISENO) "sin_declarar" else clase
}

#' La config de Gráficos con la clase de diseño del estudio en `diseno_muestral`
#'
#' La pone `.graficos_config_get` al leer y `.graficos_config_set` la quita al guardar: es un dato deducido de la Ficha
#' y de Cálculo, no una decisión de Gráficos.
#' @keywords internal
.sig_diseno_en_config <- function(s, cfg) {
  if (!is.list(cfg)) return(cfg)
  cfg$diseno_muestral <- tryCatch(.sig_diseno_del_estudio(s), error = function(e) list(clase = "sin_declarar", origen = "ninguno"))
  cfg
}
