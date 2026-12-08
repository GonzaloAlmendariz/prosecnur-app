// Datos automáticos en la paleta de bloques (hallazgo 27, 2026-12-08): los registra el teléfono, no se preguntan. Se
// reconocen por su tipo y se nombran por él, sin "(automático)", porque ya van bajo "Datos automáticos".
import { esMetadato, tipoPregunta } from "../../../kit/tiposPregunta";

export { esMetadato };

/** "Inicio", "Fin", "Dispositivo": el nombre del tipo sin la marca "(automático)". */
export function typeLabelAutomatico(base: string): string {
  return tipoPregunta(base).nombre.replace(/\s*\(automático\)\s*$/, "");
}
