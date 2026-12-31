// Los temas con sus preguntas por base (`vars` con nombre, la tabla de resultados), en la tabla de variables: se cambia la
// pregunta de una celda, el nombre, el orden, o se quita el tema. Las columnas son las bases que el gráfico ya usa.

import { CeldaDeBarra } from "./editorGrafico/CeldaDeBarra";
import { AccionesDeFila, ContenidoDePregunta, TablaVariables } from "./editorGrafico/TablaVariables";
import { buscar, nombrePublico } from "../multiapiladas/temasPublicos";
import { parseVarRef, type VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";

export type TemaDeLista = readonly [nombre: string, refs: readonly string[]];

const baseDe = (ref: string, variables: readonly VarWithSource[]): string => parseVarRef(ref).source ?? buscar(variables, ref)?.source ?? "";

/** El tema con otro nombre. Dos temas no se llaman igual: el nombre es su clave y el segundo borraría al primero. */
export function conNombre(temas: readonly TemaDeLista[], i: number, nombre: string): readonly TemaDeLista[] {
  const limpio = nombre.trim();
  return !limpio || temas.some(([t], j) => j !== i && t === limpio) ? temas : temas.map((t, j) => (j === i ? [limpio, t[1]] : t));
}

type Props = { temas: readonly TemaDeLista[]; variables: readonly VarWithSource[]; onChange: (temas: readonly TemaDeLista[]) => void };

export function TemasDeLista({ temas, variables, onChange }: Props) {
  const bases = [...new Set(temas.flatMap(([, refs]) => refs.map((r) => baseDe(r, variables))))];
  const mover = (i: number, d: -1 | 1) => {
    const s = [...temas];
    [s[i], s[i + d]] = [s[i + d], s[i]];
    onChange(s);
  };
  return (
    <TablaVariables etiqueta="Temas y públicos" cabecera="Tema"
      columnas={bases.map((b) => ({ id: b || "pregunta", titulo: b ? nombrePublico(b) : "Pregunta" }))}
      filas={temas.map(([tema, refs], i) => ({
        id: tema,
        enunciado: (
          <textarea rows={1} className="pulso-f6-input pulso-mapi-tema-nombre" aria-label={`Tema ${i + 1}`} defaultValue={tema}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
            onBlur={(e) => {
              const s = conNombre(temas, i, e.currentTarget.value);
              if (s === temas) e.currentTarget.value = tema;
              else if (s[i][0] !== tema) onChange(s);
            }} />
        ),
        celdas: bases.map((b) => refs.map((ref, j) => ({ ref, j })).filter(({ ref }) => baseDe(ref, variables) === b).map(({ ref, j }) => (
          <CeldaDeBarra key={`${ref}-${j}`} clave={null}>
            <VariablePicker value={ref} ocultarBase fuenteInicial={b || undefined} etiquetaCelda={`Cambiar la pregunta de ${tema}`}
              celda={<ContenidoDePregunta refPregunta={ref} variable={buscar(variables, ref)} />}
              onChange={(r) => { if (r) onChange(temas.map((t, k) => (k === i ? [tema, refs.map((x, m) => (m === j ? r : x))] : t))); }} />
          </CeldaDeBarra>
        ))),
        acciones: <AccionesDeFila nombre={tema} i={i} total={temas.length} onMover={(d) => mover(i, d)} onQuitar={() => onChange(temas.filter((_, j) => j !== i))} />,
      }))} />
  );
}
