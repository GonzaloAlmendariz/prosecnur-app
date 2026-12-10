/**
 * Pedir el "Actualizar" de la barra del modo desde fuera de ella.
 *
 * El panel "Conectar fuente" termina con las fuentes conectadas y sin ninguna lectura: lo siguiente es Actualizar,
 * que vive en la barra del modo con su progreso y su recibo. En vez de lanzar el job por su cuenta (y perder ese
 * progreso), el panel pide la acción principal del modo con este evento y `useActualizarDelModo` la ejecuta igual que
 * si se hubiera pulsado el botón.
 */
export const PEDIR_ACTUALIZAR = "pulso:monitoreo-pedir-actualizar";

export function pedirActualizar() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PEDIR_ACTUALIZAR));
}
