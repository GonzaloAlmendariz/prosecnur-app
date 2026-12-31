# Marcos, contextos y desvíos de la pi por Monte Carlo del titular. Los usan
# test-calc-muestra-aulas-mc-grano-titular.R, donde está explicado el invariante,
# y test-calc-muestra-aulas-mc-grano-contracasos.R.

.MC_GRANO_TOL <- 0.5   # aulas; ver TOLERANCIA en test-calc-muestra-aulas-mc-grano-titular.R
.MC_GRANO_UNO <- 1 - 1e-9

.mc_grano_base <- function(n_aulas, per_class = 4L) {
  n <- n_aulas * per_class
  aula <- rep(seq_len(n_aulas), each = per_class)
  data.frame(
    student_id = paste0("s", seq_len(n)),
    aula_id = paste0("A", aula),
    curso_id = paste0("C", aula),
    curso = paste("Curso", aula),
    horario = rep(c("manana", "tarde", "noche"), length.out = n),
    facultad = paste0("FAC", (aula %% 6L) + 1L),
    programa = paste0("P", (aula %% 12L) + 1L),
    sexo = rep(c("F", "M"), length.out = n),
    edad = 20,
    condicion = "regular",
    nivel = as.character((aula %% 2L) + 1L),
    modalidad = "presencial",
    stringsAsFactors = FALSE
  )
}

# Marco con tamano de clase POR FACULTAD: la cuota se reparte proporcional a la
# masa de elegibles (.cm_aulas_quota_by_stratum), asi que una facultad con pocas
# aulas grandes recibe mas cuota que aulas tiene y queda SATURADA (cuota_h = N_h).
# Con clases iguales no hay forma de saturar un estrato: cuota_h/N_h = n/N.
.mc_grano_base_mixta <- function(specs) {
  filas <- list()
  sid <- 0L
  aid <- 0L
  for (sp in specs) {
    for (k in seq_len(sp$aulas)) {
      aid <- aid + 1L
      m <- sp$por_aula
      filas[[length(filas) + 1L]] <- data.frame(
        student_id = paste0("s", sid + seq_len(m)),
        aula_id = paste0("A", aid),
        curso_id = paste0("C", aid),
        curso = paste("Curso", aid),
        horario = rep(c("manana", "tarde", "noche"), length.out = m),
        facultad = sp$facultad,
        programa = paste0("P", aid),
        sexo = rep(c("F", "M"), length.out = m),
        edad = 20,
        condicion = "regular",
        nivel = as.character((aid %% 2L) + 1L),
        modalidad = "presencial",
        stringsAsFactors = FALSE
      )
      sid <- sid + m
    }
  }
  do.call(rbind, filas)
}

.mc_grano_cfg <- function(n_aulas, replacement_waves, monte_carlo_n = 10L) {
  calc_muestra_aulas_normalize_config(list(
    filters = list(min_eligible_per_class = 1L),
    selector = list(
      seed = 17L,
      n_aulas = n_aulas,
      replacement_waves = replacement_waves,
      selector_engine = "pool_controlado",
      strata_cols = list("faculty"),
      balance_vars = list("faculty", "program"),
      monte_carlo_n = monte_carlo_n
    )
  ))
}

.mc_grano_memo <- new.env(parent = emptyenv())
.mc_grano_una_vez <- function(clave, valor) {
  if (!exists(clave, envir = .mc_grano_memo, inherits = FALSE)) {
    assign(clave, valor, envir = .mc_grano_memo)  # `valor` se fuerza solo aqui
  }
  get(clave, envir = .mc_grano_memo, inherits = FALSE)
}

# Prepara el aula_frame EXACTAMENTE como lo hace calc_muestra_aulas_seleccionar
# antes del MC (filtro `included`, eligible_n numerico saneado, stratum derivado
# de strata_cols) y estima la pi del marco con la funcion REAL del path final.
# Mismo aula_frame + misma semilla => mismo vector que termina en pi_final.
.mc_grano_ctx <- function(clave, base_madre, cfg) {
  .mc_grano_una_vez(clave, {
    sel <- cfg$selector
    fr <- calc_muestra_aulas_construir(base_madre = base_madre, config = cfg)
    af <- prosecnurapp:::.cm_aulas_as_df(fr$aula_frame, "aula_frame")
    if (!"included" %in% names(af)) af$included <- TRUE
    incluidas <- prosecnurapp:::.cm_aulas_text_key(af$included) %in% c("true", "t", "1", "si", "s")
    if (is.logical(af$included)) incluidas <- af$included %in% TRUE
    af <- af[incluidas, , drop = FALSE]
    af$eligible_n <- suppressWarnings(as.numeric(af$eligible_n))
    af$eligible_n[!is.finite(af$eligible_n)] <- 0
    af$stratum <- prosecnurapp:::.cm_aulas_make_stratum(af, sel$strata_cols)
    # n efectivo: el sorteo capa n_aulas al tamano del marco (caso censo).
    n_ef <- min(nrow(af), max(1L, prosecnurapp:::.cm_aulas_int(sel$n_aulas, 1L)))
    waves <- c("M1", if (sel$replacement_waves > 0L) paste0("M", seq_len(sel$replacement_waves) + 1L) else character(0))
    mc <- prosecnurapp:::.cm_aulas_mc_probabilities(
      af, sel, "pool_controlado", waves,
      runs = prosecnurapp:::.cm_aulas_seleccionar_mc_runs(sel, "pool_controlado", FALSE),
      objective = cfg$objective
    )
    list(
      frame_result = fr,
      aula_frame = af,
      cfg = cfg,
      n = n_ef,
      waves = waves,
      cuotas = prosecnurapp:::.cm_aulas_quota_estratos(af, n_ef, sel),
      pi_marco = as.numeric(mc$pi[af$classroom_id]),
      pi_design = as.numeric(prosecnurapp:::.cm_aulas_design_probabilities(af, sel, "pool_controlado")[af$classroom_id]),
      mc = mc
    )
  })
}

.mc_grano_seleccion <- function(clave, ctx) {
  .mc_grano_una_vez(clave, calc_muestra_aulas_seleccionar(ctx$frame_result, config = ctx$cfg)$selection)
}

# Desvios del invariante de tamano fijo. Devuelve numeros, no asserts, para que
# el fallo se lea en el test que lo pide y no en este helper.
.mc_grano_desvios <- function(ctx) {
  af <- ctx$aula_frame
  estratos <- names(ctx$cuotas)
  list(
    suma = sum(ctx$pi_marco),
    global = sum(ctx$pi_marco) - ctx$n,
    estratos = vapply(estratos, function(st) sum(ctx$pi_marco[af$stratum == st]) - ctx$cuotas[[st]], numeric(1)),
    contra_design = sum(ctx$pi_marco) - sum(ctx$pi_design),
    # Precondicion del invariante por estrato: una cuota mayor que las aulas del
    # estrato se capa dentro de .cm_aulas_inclusion_probabilities y la suma seria
    # N_h, no cuota_h. En estos marcos no ocurre; si un dia ocurre, que falle
    # aqui con un mensaje claro y no en el invariante con uno confuso.
    cuota_alcanzable = all(vapply(estratos, function(st) ctx$cuotas[[st]] <= sum(af$stratum == st), logical(1)))
  )
}

.mc_grano_ctx_olas <- function() .mc_grano_ctx("olas", .mc_grano_base(119L), .mc_grano_cfg(55L, 5L))
.mc_grano_ctx_sin_olas <- function() .mc_grano_ctx("sin_olas", .mc_grano_base(119L), .mc_grano_cfg(55L, 0L))
