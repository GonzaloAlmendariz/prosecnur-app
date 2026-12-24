// Las preguntas de un bloque, una por fila. Si el bloque se divide por una variable, cada grupo es una columna con su
// barra, para ver qué se cruza con qué.

import type { ReactNode } from "react";
import { claveDePregunta } from "../laminas/editorGrafico/clavesDeBarra";
import { gruposDibujados, useBarrasDibujadas } from "../laminas/editorGrafico/graficoEnEdicion";
import { AccionesDeFila, CeldaDeBarra, CeldaDeGrupo, ContenidoDePregunta, TablaVariables } from "../laminas/editorGrafico/TablaVariables";
import { describeScale } from "../multiApiladasScale";
import { textoPlano } from "../textoPlano";
import { parseVarRef, type VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";
import { nombrePublico } from "./temasPublicos";

type Props = {
  refs: readonly string[];
  onChange: (refs: string[]) => void;
  resolver: (ref: string) => VarWithSource | undefined;
  conPublico: boolean;
  /** Las que no comparten la escala de la primera. */
  otraEscala: readonly string[];
  bloqueo?: string;
  etiqueta: string;
  bloque: number;
  /** El bloque se divide por una variable de grupo. */
  porGrupos: boolean;
  /** Lo que va al lado de "Agregar pregunta". */
  pie?: ReactNode;
};

export function ListaDelBloque({ refs, onChange, resolver, conPublico, otraEscala, bloqueo, etiqueta, bloque, porGrupos, pie }: Props) {
  const barras = useBarrasDibujadas();
  const grupos = porGrupos ? gruposDibujados(barras, bloque, refs) : null;
  const mover = (i: number, d: -1 | 1) => {
    const s = [...refs];
    [s[i], s[i + d]] = [s[i + d], s[i]];
    onChange(s);
  };
  const baseDe = (ref: string | undefined) => (ref ? parseVarRef(ref).source ?? resolver(ref)?.source ?? undefined : undefined);
  const agregar = (
    <VariablePicker agrega value={null} placeholder="Agregar pregunta" excluir={new Set(refs)} escalaAncla={resolver(refs[0] ?? "")} fuenteInicial={baseDe(refs[refs.length - 1])} bloqueo={bloqueo}
      onChange={(ref) => { if (ref) onChange([...refs, ref]); }} />
  );
  if (!refs.length) return <div className="pulso-tv-pie">{agregar}{pie}</div>;
  return (
    <TablaVariables etiqueta={etiqueta} cabecera="Enunciado"
      columnas={[
        ...(conPublico ? [{ id: "publico", titulo: "Público", ancho: "corta" as const }] : []),
        { id: "pregunta", titulo: "Pregunta" },
        ...(grupos?.columnas.map((c) => ({ id: `g-${c.id}`, titulo: c.rotulo, ancho: "grupo" as const })) ?? []),
      ]}
      filas={refs.map((ref, i) => {
        const v = resolver(ref);
        const enunciado = textoPlano(v?.label || parseVarRef(ref).name);
        const clave = porGrupos ? null : claveDePregunta(bloque, ref);
        const ajena = otraEscala.includes(ref);
        const fuente = parseVarRef(ref).source ?? v?.source ?? "";
        return {
          id: `${ref}-${i}`,
          enunciado: <span className="pulso-tv-texto">{enunciado}</span>,
          celdas: [
            ...(conPublico ? [<span key="p" className="pulso-tv-publico">{nombrePublico(fuente)}</span>] : []),
            <CeldaDeBarra key="q" clave={clave} aviso={ajena}>
              <VariablePicker value={ref} ocultarBase fuenteInicial={fuente || undefined} excluir={new Set(refs.filter((r) => r !== ref))}
                escalaAncla={refs.length > 1 ? resolver(refs[i === 0 ? 1 : 0]) : undefined}
                etiquetaCelda={`Cambiar la pregunta ${parseVarRef(ref).name}`}
                celda={<ContenidoDePregunta refPregunta={ref} variable={v} barra={clave ? barras.get(clave) : undefined} />}
                onChange={(r) => { if (r) onChange(refs.map((x, j) => (j === i ? r : x))); }} />
              {ajena && <span className="pulso-tv-nota">Otra escala: {describeScale(v)}</span>}
            </CeldaDeBarra>,
            ...(grupos?.columnas.map((c) => <CeldaDeGrupo key={c.id} clave={grupos.clave(ref, c.id)} barra={barras.get(grupos.clave(ref, c.id))} />) ?? []),
          ],
          acciones: <AccionesDeFila nombre={enunciado} i={i} total={refs.length} onMover={(d) => mover(i, d)} onQuitar={() => onChange(refs.filter((_, j) => j !== i))} />,
        };
      })}
      pie={<>{agregar}{pie}</>} />
  );
}
