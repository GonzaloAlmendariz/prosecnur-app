/**
 * Confirmación de una acción de Carga que vacía o reemplaza datos (quitar el
 * formulario o las respuestas, traer el trabajo de campo sobre una base,
 * descartar el plan de asignaciones). Es la confirmación del kit
 * (`components/ConfirmarAccion.tsx`) con la clase `pulso-confirmar-carga`, que
 * usan las pruebas de Carga.
 */
import { pedirConfirmacion, type ConfirmacionDeAccion } from "../../../components/ConfirmarAccion";

export { ConfirmarAccion as ConfirmarAccionDeCarga, type IconoDeConfirmacion } from "../../../components/ConfirmarAccion";

export type ConfirmacionDeCarga = Omit<ConfirmacionDeAccion, "className">;

export function pedirConfirmacionDeCarga(confirmacion: ConfirmacionDeCarga): Promise<boolean> {
  return pedirConfirmacion({ ...confirmacion, className: "pulso-confirmar-carga" });
}
