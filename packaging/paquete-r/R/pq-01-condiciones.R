# Condiciones escritas como en R (`edad < 18 & ciclo >= 4`) y su paso a las
# condiciones del motor, que son las que evalúa la aplicación.

# Guarda lo que se escribió, sin evaluarlo. También admite la condición entre
# comillas, para armarla desde una tabla o un bucle.
.pq_captura <- function(expr, env) {
  if (is.null(expr)) return(NULL)
  if (is.name(expr) && exists(as.character(expr), envir = env, inherits = TRUE)) {
    v <- tryCatch(get(as.character(expr), envir = env), error = function(e) NULL)
    if (inherits(v, "pq_condicion")) return(v)
    if (is.null(v)) return(NULL)
    if (is.character(v) && length(v) == 1L) expr <- v
  }
  if (is.character(expr)) {
    expr <- tryCatch(str2lang(expr), error = function(e) .pq_error("No pude leer la condición \"", expr, "\"."))
  }
  structure(list(expr = expr, env = env), class = "pq_condicion")
}

.pq_condicion_texto <- function(cond) paste(deparse(cond$expr, width.cutoff = 500L), collapse = " ")

.pq_condicion_error <- function(cond, detalle) {
  .pq_error("No pude usar la condición `", .pq_condicion_texto(cond), "`: ", detalle)
}

# Árbol del motor. Una variable se reconoce por estar en la base; lo demás se
# evalúa en el código de quien llama.
.pq_ast <- function(estudio, cond) {
  if (is.null(cond)) return(NULL)
  nombres <- names(estudio$datos)
  es_var <- function(x) is.name(x) && as.character(x) %in% nombres
  valor <- function(x) {
    tryCatch(eval(x, cond$env), error = function(e) {
      n <- setdiff(all.vars(x), nombres)
      p <- if (length(n)) utils::head(.pq_parecidas(n[1], nombres), 3L)
      .pq_condicion_error(cond, paste0(
        if (length(n)) paste0("la base no tiene la variable ", n[1], ".") else conditionMessage(e),
        if (length(p)) paste0(" Parecidas: ", .pq_lista(p), ".")))
    })
  }
  multiple <- function(v) grepl("^select_multiple", .pq_tipo(estudio, v))
  traducir <- function(v, x) if (is.character(x)) .pq_codigos(estudio, v, x, libres = TRUE) else x
  giro <- c("<" = ">", ">" = "<", "<=" = ">=", ">=" = "<=", "==" = "==", "!=" = "!=")
  rec <- function(x) {
    if (is.call(x)) {
      f <- as.character(x[[1]])[1]
      if (f == "(") return(rec(x[[2]]))
      if (f %in% c("&", "&&")) return(ast_and(rec(x[[2]]), rec(x[[3]])))
      if (f %in% c("|", "||")) return(ast_or(rec(x[[2]]), rec(x[[3]])))
      if (f == "!") return(ast_not(rec(x[[2]])))
      if (f == "is.na" && es_var(x[[2]])) return(ast_is_missing(as.character(x[[2]])))
      if (f %in% names(giro)) {
        a <- x[[2]]; b <- x[[3]]
        if (!es_var(a) && es_var(b)) { t <- a; a <- b; b <- t; f <- giro[[f]] }
        if (es_var(a)) {
          v <- as.character(a)
          if (es_var(b)) return(ast_compare_vars(v, f, as.character(b)))
          k <- traducir(v, valor(b))
          if (length(k) != 1L || is.na(k)) .pq_condicion_error(cond, "cada comparación lleva un solo valor. Para varios usa %in%, y para vacíos is.na().")
          if (inherits(k, c("Date", "POSIXt"))) k <- format(k, "%Y-%m-%d")
          if (multiple(v)) {
            if (f == "==") return(ast_selected(v, as.character(k)))
            if (f == "!=") return(ast_not(ast_selected(v, as.character(k))))
            .pq_condicion_error(cond, paste0(v, " admite varias respuestas: usa == o %in%."))
          }
          return(ast_compare_const(v, f, k))
        }
      }
      if (f == "%in%" && es_var(x[[2]])) {
        v <- as.character(x[[2]])
        k <- as.character(traducir(v, valor(x[[3]])))
        return(if (multiple(v)) ast_any_selected(v, k) else ast_in_set(v, k))
      }
      if (f %in% c("==", "!=", "<", ">", "<=", ">=")) {
        n <- setdiff(all.vars(x), nombres)
        p <- if (length(n)) utils::head(.pq_parecidas(n[1], nombres), 3L)
        .pq_condicion_error(cond, paste0(if (length(n)) paste0("la base no tiene la variable ", n[1], ".") else "falta una variable de la base.",
                                         if (length(p)) paste0(" Parecidas: ", .pq_lista(p), ".")))
      }
    }
    .pq_condicion_error(cond, paste0("`", deparse1(x), "` no se puede leer. Admite comparaciones (==, !=, <, <=, >, >=), %in%, is.na(), &, | y !."))
  }
  rec(cond$expr)
}

# TRUE en los casos que cumplen. Un dato vacío no cumple.
.pq_mascara <- function(estudio, cond) {
  if (is.null(cond)) return(rep(TRUE, nrow(estudio$datos)))
  # La evalúa el mismo motor que evalúa las reglas.
  r <- .pq_motor(make_rule("condicion", "coherence", "custom", predicate = .pq_ast(estudio, cond)))
  m <- .pq_motor(evaluate_rules(list(r), estudio$datos))$data[[r$flag_name]]
  if (is.null(m)) .pq_condicion_error(cond, "no se pudo evaluar en la base.")
  m <- as.logical(m)
  m[is.na(m)] <- FALSE
  if (length(m) == 1L) m <- rep(m, nrow(estudio$datos))
  m
}
