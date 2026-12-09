// La cabecera de cada pestaña del editor de formularios (2026-12-09, auditoría estética F1 y transversal T1). Es
// `TabHeading` del kit en su variante compacta, la de las vistas densas: el ícono de la pestaña en el riel, su nombre
// como `h2` y las cifras como chips en la misma línea, con los controles de la pestaña a la derecha. Las doce pestañas
// abren igual; el rótulo y el ícono salen del catálogo (`lib/navegacion/catalogos/editorFormularios.ts`), nunca de una
// copia. Con ella la barra del módulo ya no lleva la pastilla de la pestaña activa (F3).

import type { ReactNode } from "react";

import { TabHeading, type TabHeadingChip } from "../../../components/TabHeading";
import {
  EDITOR_FORMULARIOS_PESTANAS,
  type EditorFormulariosPestanaId,
} from "../../../lib/navegacion/catalogos/editorFormularios";

type Props = {
  pestana: EditorFormulariosPestanaId;
  /** Las cifras de la vista ("31 preguntas", "2 por revisar"). */
  chips?: readonly TabHeadingChip[];
  /** Los controles propios de la pestaña (Expandir todo, Reiniciar, Nuevo filtro). */
  control?: ReactNode;
};

export const EYEBROW_FORMULARIOS = "Formularios";

export function CabeceraDePestana({ pestana, chips, control }: Props) {
  const def = EDITOR_FORMULARIOS_PESTANAS.find((p) => p.id === pestana);
  if (!def) return null;
  return (
    <TabHeading
      className="pulso-xf-cabecera-pestana"
      compacta
      eyebrow={EYEBROW_FORMULARIOS}
      titulo={def.label}
      icono={def.icon}
      chips={chips}
      control={control}
    />
  );
}

/** Chip de conteo con su sustantivo en singular o plural. */
export function chipConteo(id: string, n: number, singular: string, plural: string, extra: Partial<TabHeadingChip> = {}): TabHeadingChip {
  return { id, valor: n, label: n === 1 ? singular : plural, ...extra };
}
