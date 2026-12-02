// Variables de las composiciones dibujadas de "Tipo de lámina" (`iconos/composicionLamina.css`) con los colores del
// formato vigente (formato/modeloFormato.ts): el título de la lámina y el acento. Con Pulso no se tocan y quedan los de
// la casa. Antes este archivo resolvía el estilo con una rama fija por ACNUR; el revamp del formato (fase 1) la
// reemplazó por el modelo único. Puro, sin React.

import type { CSSProperties } from "react";
import type { AparienciaFormato } from "../formato/modeloFormato";

export function varsComposicion(f: AparienciaFormato | null): CSSProperties | undefined {
  if (!f || f.id === "pulso") return undefined;
  return {
    "--composicion-titulo-estilo": f.lamina.titulo.color,
    "--composicion-acento-estilo": f.graf.principal,
  } as CSSProperties;
}
