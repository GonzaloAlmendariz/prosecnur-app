// Las preguntas de un bloque, una por fila: su enunciado y, debajo, código, público y casos. Dividido por una variable,
// cada pregunta lleva las barras de los grupos, que se eligen aparte (GruposDelBloque.tsx).

import type { ReactNode } from "react";
import { claveDePregunta } from "../laminas/editorGrafico/clavesDeBarra";
import { casosDe } from "../laminas/editorGrafico/CeldaDeBarra";
import { useBarrasDibujadas } from "../laminas/editorGrafico/graficoEnEdicion";
import { accionesDeOrden, BarraDePregunta, FilaDeBarra, ListaDeBarras, MenuDeFila } from "../laminas/editorGrafico/ListaDeBarras";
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
  return (
    <>
    {porGrupos && refs.length > 0 && <span className="pulso-mapi-rotulo pulso-f6-dato-rotulo">{refs.length === 1 ? "Pregunta" : "Preguntas"}</span>}
    <ListaDeBarras etiqueta={etiqueta} pie={<>{agregar}{pie}</>}>
      {refs.map((ref, i) => {
        const v = resolver(ref);
        const codigo = parseVarRef(ref).name;
        const enunciado = textoPlano(v?.label || codigo);
        const clave = porGrupos ? null : claveDePregunta(bloque, ref);
        const ajena = otraEscala.includes(ref);
        const fuente = parseVarRef(ref).source ?? v?.source ?? "";
        const n = (clave ? barras.get(clave)?.fila.n : undefined) ?? v?.n_non_empty;
        return (
          <FilaDeBarra key={`${ref}-${i}`} sola clave={clave} aviso={ajena || !v}
            acciones={<MenuDeFila nombre={enunciado} acciones={accionesDeOrden({ i, total: refs.length, onMover: (d) => mover(i, d), onQuitar: () => onChange(refs.filter((_, j) => j !== i)) })} />}>
            <VariablePicker value={ref} ocultarBase fuenteInicial={fuente || undefined} excluir={new Set(refs.filter((r) => r !== ref))}
              escalaAncla={refs.length > 1 ? resolver(refs[i === 0 ? 1 : 0]) : undefined}
              etiquetaCelda={`Cambiar la pregunta ${codigo}`}
              celda={<BarraDePregunta texto={enunciado} codigo={codigo} publico={conPublico ? nombrePublico(fuente) : undefined} casos={typeof n === "number" ? casosDe(n) : undefined} barra={clave ? barras.get(clave) : undefined}
                nota={!v ? <span className="pulso-tv-nota">No está en la base</span> : ajena ? <span className="pulso-tv-nota">Otra escala: {describeScale(v)}</span> : undefined} />}
              onChange={(r) => { if (r) onChange(refs.map((x, j) => (j === i ? r : x))); }} />
          </FilaDeBarra>
        );
      })}
    </ListaDeBarras>
    </>
  );
}
