// Los tres pasos de "Actualizar". Solo indican dónde se está; desde el 9 dic 2026 los dibuja el indicador de
// pasos del kit (PasosDeDialogo), el mismo de todos los diálogos de varios pasos.

import { PasosDeDialogo } from "../../../components/PasosDeDialogo";

export type PasoDeActualizacion = "elegir" | "que-cambia" | "hecho";

const PASOS = [
  { id: "elegir", rotulo: "Elegir el archivo" },
  { id: "que-cambia", rotulo: "Cambios" },
  { id: "aplicar", rotulo: "Aplicar" },
] as const;

export function estadoDelPaso(indice: number, paso: PasoDeActualizacion): "hecho" | "actual" | "pendiente" {
  const actual = paso === "elegir" ? 0 : paso === "que-cambia" ? 1 : 3;
  return indice < actual ? "hecho" : indice === actual ? "actual" : "pendiente";
}

export function PasosDeActualizacion({ paso }: { paso: PasoDeActualizacion }) {
  const estados = Object.fromEntries(PASOS.map((p, i) => [p.id, estadoDelPaso(i, paso)])) as Record<
    (typeof PASOS)[number]["id"],
    ReturnType<typeof estadoDelPaso>
  >;
  return <PasosDeDialogo pasos={PASOS} estados={estados} etiqueta="Pasos de la actualización" />;
}
