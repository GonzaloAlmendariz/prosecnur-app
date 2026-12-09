// Las dos confirmaciones del editor que pasaron de window.confirm al kit (ítem 120 del checklist de Formularios en
// profundidad). Sin cambios que perder no se pregunta; con cambios, se sigue solo si la persona elige la acción.

import { pedirConfirmacion, type ConfirmacionDeAccion } from "../../../components/ConfirmarAccion";

export const CONFIRMAR_FORMULARIO_NUEVO: ConfirmacionDeAccion = {
  titulo: "Empezar un formulario nuevo",
  causa: "Los cambios de este formulario que no exportaste no quedan en el archivo .xlsx.",
  accion: "Empezar uno nuevo",
  tono: "aviso",
};

export const CONFIRMAR_CERRAR_IMPORTACION: ConfirmacionDeAccion = {
  titulo: "Cerrar la importación",
  causa: "Se descarta lo que configuraste de la encuesta de SurveyMonkey.",
  accion: "Cerrar y descartar",
  icono: "descartar",
};

export async function seguirSiConfirma(
  hayCambios: boolean,
  confirmacion: ConfirmacionDeAccion,
  pedir: (c: ConfirmacionDeAccion) => Promise<boolean> = pedirConfirmacion,
): Promise<boolean> {
  if (!hayCambios) return true;
  return pedir(confirmacion);
}
