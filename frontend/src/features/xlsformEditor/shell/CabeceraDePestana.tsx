// La cabecera de las pestañas de página completa del editor de formularios (2026-12-09, revisión transversal):
// Mapa de lógica, Probar formulario, Vista del cuestionario, Resumen y Filtros de opciones. Es `TabHeading` del kit, la misma que
// Material de campo y Monitoreo: antetítulo con el módulo, el nombre de la pestaña como `h2`, el ícono de su
// pestaña en el riel y una línea con las cifras de la vista. El rótulo y el ícono salen del catálogo
// (`lib/navegacion/catalogos/editorFormularios.ts`), nunca de una copia.
//
// Las pestañas de lista y detalle (Restricciones, Cálculos, Listas) no la llevan: su columna de lista ya
// se titula con el nombre de la pestaña.

import type { ReactNode } from "react";

import { TabHeading } from "../../../components/TabHeading";
import {
  EDITOR_FORMULARIOS_PESTANAS,
  type EditorFormulariosPestanaId,
} from "../../../lib/navegacion/catalogos/editorFormularios";

type Props = {
  pestana: EditorFormulariosPestanaId;
  /** Las cifras de la vista ("31 preguntas, 10 secciones"). */
  detalle?: string;
  /** Los controles propios de la pestaña (Expandir todo, Reiniciar). */
  control?: ReactNode;
};

export const EYEBROW_FORMULARIOS = "Formularios";

export function CabeceraDePestana({ pestana, detalle, control }: Props) {
  const def = EDITOR_FORMULARIOS_PESTANAS.find((p) => p.id === pestana);
  if (!def) return null;
  return (
    <TabHeading
      className="pulso-xf-cabecera-pestana"
      eyebrow={EYEBROW_FORMULARIOS}
      titulo={def.label}
      icono={def.icon}
      detalle={detalle}
      control={control}
    />
  );
}
