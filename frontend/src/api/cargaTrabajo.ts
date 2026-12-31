// Qué pasa con el trabajo de Validación cuando cambian los archivos o el universo de una base
// (`api/R/carga_conservar_trabajo.R`). `null`: la base no tenía trabajo que conservar.

export type TrabajoConservado = {
  reglas_propias: number;
  /** Decisiones de limpieza que tenía la base antes del cambio. */
  decisiones: number;
  decisiones_en_lista: number;
  /** Vuelven a la lista al auditar, si su regla y su variable siguen en el formulario. */
  decisiones_al_auditar: number;
  decisiones_retiradas: number;
};

export type EfectoDelUniverso = TrabajoConservado & { base_cerrada: boolean; codificacion_aplicada: boolean };
