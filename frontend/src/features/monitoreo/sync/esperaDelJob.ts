// Ritmo y tope de la espera de un job de sincronización (19 nov 2026).
//
// El sondeo se rendía a los 90 intentos de 1 s y lanzaba "La sincronización sigue en ejecución" como un
// error: la barra pintaba "Falló" en rojo mientras el job seguía corriendo. Con la máquina cargada una
// sincronización pasa fácil del minuto y medio. Ahora se espera mientras el job siga en curso: cada 1 s
// el primer minuto y medio, cada 3 s después, hasta 20 minutos.

const INTENTOS_RAPIDOS = 90;
const INTERVALO_RAPIDO_MS = 1000;
const INTERVALO_LENTO_MS = 3000;
const PRIMER_INTERVALO_MS = 350;
/** Tope total de la espera: 20 minutos. */
export const TOPE_DE_ESPERA_MS = 20 * 60 * 1000;

/** Milisegundos antes del intento `intento` (desde 0). */
export function intervaloDeEspera(intento: number): number {
  if (intento === 0) return PRIMER_INTERVALO_MS;
  return intento < INTENTOS_RAPIDOS ? INTERVALO_RAPIDO_MS : INTERVALO_LENTO_MS;
}

/** Cuántos intentos caben en el tope con ese ritmo. */
export function intentosDeEspera(): number {
  const rapidos = PRIMER_INTERVALO_MS + (INTENTOS_RAPIDOS - 1) * INTERVALO_RAPIDO_MS;
  return INTENTOS_RAPIDOS + Math.ceil((TOPE_DE_ESPERA_MS - rapidos) / INTERVALO_LENTO_MS);
}

export const MENSAJE_SIGUE_EN_CURSO = "La sincronización lleva más de 20 minutos y sigue en curso. Vuelve a actualizar la vista más tarde.";
