import type { Pregunta, Seccion } from "../../../api/client";
import type { ContextoDeCarga } from "./contextoDeCarga";
import { MesaDeFormulario } from "./formulario/MesaDeFormulario";

export type PestanaFormularioProps = {
  contexto: ContextoDeCarga;
  hayEstructura: boolean;
  estructura: { secciones: Seccion[]; preguntas: Pregunta[] } | null;
  /** La estructura de la base elegida todavía se lee: va la silueta, no el vacío. */
  leyendo: boolean;
  /** Etiquetas de los grupos repetidos del estudio, las mismas que usa Bases. */
  grupos?: Readonly<Record<string, string>>;
  baseDelEsquema: string;
  onCambiarBaseDelEsquema: (nombre: string) => void;
};

/**
 * Formulario (ADR 0142, P4b R6): secciones, preguntas y lógica de la base
 * elegida, con la mesa del prototipo "carga-formulario" (`MesaDeFormulario`).
 */
export function PestanaFormulario({ contexto, hayEstructura, estructura, leyendo, grupos, baseDelEsquema, onCambiarBaseDelEsquema }: PestanaFormularioProps) {
  return (
    <MesaDeFormulario
      estructura={hayEstructura ? estructura : null}
      leyendo={leyendo}
      varias={contexto.esVarias}
      bases={contexto.estudio?.bases ?? null}
      grupos={grupos}
      baseDelEsquema={baseDelEsquema}
      onCambiarBaseDelEsquema={onCambiarBaseDelEsquema}
    />
  );
}
