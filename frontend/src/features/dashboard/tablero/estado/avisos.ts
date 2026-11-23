/**
 * Cuánto dura un aviso del tablero que trae una acción ("Deshacer", "Ver recorrido"): lo bastante para leerlo y
 * pulsarla. Los de sin acción usan la duración del kit. El kit ya pausa el cierre mientras el puntero o el foco
 * están encima (`components/Toaster.tsx`), así que aquí solo se fija el tiempo.
 *
 * Lo prueba `recorridos/avisosConAccion.test.ts`.
 */
export const DURACION_CON_ACCION = 9000;
