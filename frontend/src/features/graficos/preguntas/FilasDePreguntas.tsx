// La lista de preguntas de un gráfico, la misma en todos los tipos: la tabla de variables con una fila por pregunta (su
// enunciado, su público, su código y sus casos), en el orden de la lámina, y al pie el selector para agregar otra. La
// usan la brecha y los gráficos de varias preguntas (ListaPreguntas).

import type { ComponentProps, ReactNode } from "react";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AccionesDeFila, CeldaDeBarra, TablaVariables } from "../laminas/editorGrafico/TablaVariables";
import { textoPlano } from "../textoPlano";
import { parseVarRef, type VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";
import { nombrePublico } from "../multiapiladas/temasPublicos";
import "./preguntas.css";

export type FilaDePregunta = {
  ref: string;
  texto: string;
  codigo?: string;
  publico?: string;
  casos?: string;
  /** No existe en el instrumento cargado. */
  ausente?: boolean;
  /** Lo que impide que salga bien (otra escala, otra base). */
  aviso?: string;
};

/** La fila de una pregunta de la base: enunciado, código, público (si el estudio tiene varios) y casos. */
export function filaDeVariable(ref: string, v: VarWithSource | undefined, conPublico: boolean): FilaDePregunta {
  const { source, name } = parseVarRef(ref);
  const n = v?.n_non_empty;
  return {
    ref,
    texto: v ? textoPlano(v.label || name) : name,
    ausente: !v,
    codigo: name,
    publico: conPublico && source ? nombrePublico(source) : undefined,
    casos: typeof n === "number" ? `${formatoConteo(n)} ${n === 1 ? "caso" : "casos"}` : undefined,
  };
}

type Props = {
  filas: readonly FilaDePregunta[];
  onChange: (refs: string[]) => void;
  etiqueta: string;
  /** Lo que va entre una fila y la siguiente (el separador de la brecha). */
  entre?: (i: number) => ReactNode;
  /** Con esto, el código de cada fila abre el selector y cambia esa pregunta: qué preguntas ofrece. */
  selector?: Partial<ComponentProps<typeof VariablePicker>>;
  /** Cómo las ordena la lámina, si no es en el orden de la lista. */
  ordenLamina?: string | null;
  /** El selector que agrega una pregunta. */
  children?: ReactNode;
};

export function FilasDePreguntas({ filas, onChange, etiqueta, entre, selector, ordenLamina, children }: Props) {
  const refs = filas.map((f) => f.ref);
  const mover = (i: number, d: -1 | 1) => {
    const siguiente = [...refs];
    [siguiente[i], siguiente[i + d]] = [siguiente[i + d], siguiente[i]];
    onChange(siguiente);
  };
  const conPublico = filas.some((f) => f.publico);
  const conPregunta = filas.some((f) => f.codigo);
  return (
    <div className="pulso-lpreg">
      {filas.length > 0 && (
        <TablaVariables ordenLamina={ordenLamina} etiqueta={etiqueta} cabecera={conPregunta ? "Enunciado" : "Nombre"}
          columnas={[
            ...(conPublico ? [{ id: "publico", titulo: "Público", ancho: "corta" as const }] : []),
            ...(conPregunta ? [{ id: "pregunta", titulo: "Pregunta" }] : []),
          ]}
          filas={filas.map((f, i) => {
            const contenido = (
              <span className={`pulso-tv-pregunta${selector ? "" : " is-lectura"}`}>
                <span className="pulso-tv-linea"><strong>{f.codigo}</strong>{f.casos && <span className="pulso-tv-casos">{f.casos}</span>}</span>
                {f.ausente && <span className="is-aviso">No está en el instrumento cargado</span>}
                {f.aviso && <span className="is-aviso">{f.aviso}</span>}
              </span>
            );
            return {
              id: `${f.ref}-${i}`,
              enunciado: <span className="pulso-tv-texto">{f.texto}</span>,
              celdas: [
                ...(conPublico ? [<span key="p" className="pulso-tv-publico">{f.publico}</span>] : []),
                ...(conPregunta ? [f.codigo ? (
                  <CeldaDeBarra key="q" clave={null} aviso={!!f.aviso || f.ausente}>
                    {selector
                      ? <VariablePicker {...selector} value={f.ref} ocultarBase excluir={new Set(refs.filter((r) => r !== f.ref))} etiquetaCelda={`Cambiar la pregunta ${f.codigo}`} celda={contenido}
                          onChange={(r) => { if (r) onChange(refs.map((x, j) => (j === i ? r : x))); }} />
                      : contenido}
                  </CeldaDeBarra>
                ) : null] : []),
              ],
              acciones: <AccionesDeFila nombre={f.texto} i={i} total={filas.length} onMover={ordenLamina ? undefined : (d) => mover(i, d)} onQuitar={() => onChange(refs.filter((_, j) => j !== i))} />,
              debajo: entre && i < filas.length - 1 ? entre(i) : undefined,
            };
          })} />
      )}
      {children}
    </div>
  );
}
