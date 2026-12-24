// Las preguntas de un bloque: la lista de toda la app, con el aviso de las que no comparten la escala de la primera.

import { describeScale } from "../multiApiladasScale";
import { FilasDePreguntas, filaDeVariable } from "../preguntas/FilasDePreguntas";
import type { VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";

type Props = {
  refs: readonly string[];
  onChange: (refs: string[]) => void;
  resolver: (ref: string) => VarWithSource | undefined;
  conPublico: boolean;
  /** Las que no comparten la escala de la primera. */
  otraEscala: readonly string[];
  bloqueo?: string;
  etiqueta: string;
};

export function ListaDelBloque({ refs, onChange, resolver, conPublico, otraEscala, bloqueo, etiqueta }: Props) {
  const filas = refs.map((ref) => {
    const v = resolver(ref);
    return { ...filaDeVariable(ref, v, conPublico), aviso: otraEscala.includes(ref) ? `Otra escala: ${describeScale(v)}` : undefined };
  });
  return (
    <FilasDePreguntas filas={filas} onChange={onChange} etiqueta={etiqueta}>
      <VariablePicker agrega value={null} placeholder="Agregar pregunta" excluir={new Set(refs)} escalaAncla={resolver(refs[0] ?? "")} bloqueo={bloqueo}
        onChange={(ref) => { if (ref) onChange([...refs, ref]); }} />
    </FilasDePreguntas>
  );
}
