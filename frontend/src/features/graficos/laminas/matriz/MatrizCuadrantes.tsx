// G16: la tarjeta de la matriz de cuadrantes. Los temas y sus dos preguntas, qué respuestas suman cada eje y los nombres
// de los cuadrantes. Nombres de ejes, cortes y cuadrante destacado van como campos de la tarjeta (argsDatosGrafico).

import { useId } from "react";
import { AyudaGlobo } from "../AyudaGlobo";
import VariablePicker from "../../VariablePicker";
import { parseVarRef, useVariables } from "../../useVariables";
import {
  CUADRANTES, NOMBRE_NEUTRO, ROTULO_CUADRANTE, conCorte, conNombre, conTemas, corteDe, escalaDe, faltaEnMatriz, nombreDePartida,
  nombresDe, temasDe, type Tema,
} from "./modeloMatrizCuadrantes";
import { RespuestasQueSuman } from "../../preguntas/RespuestasQueSuman";
import "../brecha/brechaEntreGrupos.css";
import "../../multiapiladas/multiapiladas.css";
import { buscar, nombrePublico } from "../../multiapiladas/temasPublicos";
import { CeldaDeBarra } from "../editorGrafico/CeldaDeBarra";
import { AccionesDeFila, CeldaVacia, ContenidoDePregunta, TablaVariables } from "../editorGrafico/TablaVariables";

type Props = { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void };

const esSelectOne = (tipo: string) => /^select_one/.test(tipo) || tipo === "so";

const EJES = [
  { eje: "x", rotulo: "Eje horizontal", suma: "Respuestas que suman el eje horizontal" },
  { eje: "y", rotulo: "Eje vertical", suma: "Respuestas que suman el eje vertical" },
] as const;

/** "Eje horizontal, Estudiantes" cuando todo el eje sale de un mismo público. */
function conPublico(rotulo: string, refs: readonly string[]): string {
  const publicos = new Set(refs.filter(Boolean).map((r) => parseVarRef(r).source ?? ""));
  const [uno] = publicos;
  return publicos.size === 1 && uno ? `${rotulo}, ${nombrePublico(uno)}` : rotulo;
}

export function MatrizCuadrantes({ args, onCambio }: Props) {
  const { variables } = useVariables();
  const temas = temasDe(args);
  const nombres = nombresDe(args);
  const falta = faltaEnMatriz(args);
  const cambiar = (t: Tema[]) => onCambio(conTemas(variables, t));
  const mover = (i: number, d: -1 | 1) => {
    const s = [...temas];
    [s[i], s[i + d]] = [s[i + d], s[i]];
    cambiar(s);
  };
  const cambiarTema = (i: number, patch: Partial<Tema>) => cambiar(temas.map((u, j) => (j === i ? { ...u, ...patch } : u)));
  const idAyuda = `${useId()}-temas-ayuda`;

  return (
    <div className="pulso-f6-brecha" data-qa-geometry-group="graficos/f6-matriz" data-qa-geometry-contract="intrinsic">
      <div className="pulso-f6-dato is-apilado">
        <span className="pulso-f6-dato-rotulo">
          Temas
          <AyudaGlobo id={idAyuda} rotulo="Temas" detalle="Cada tema es un punto: una pregunta por eje. El nombre parte del enunciado y conviene acortarlo." />
        </span>
        <div aria-describedby={idAyuda}>
          <TablaVariables etiqueta="Temas y ejes" cabecera="Tema"
            columnas={EJES.map(({ eje, rotulo }) => ({ id: eje, titulo: conPublico(rotulo, temas.map((t) => t[eje])) }))}
            filas={temas.map((t, i) => {
              const nombre = t.nombre || `el tema ${i + 1}`;
              return {
                id: String(i),
                enunciado: <input className="pulso-f6-input pulso-mapi-tema-nombre" aria-label={`Tema ${i + 1}`} value={t.nombre} placeholder="Texto del tema" onChange={(e) => cambiarTema(i, { nombre: e.target.value })} />,
                celdas: EJES.map(({ eje, rotulo }) => (
                  <CeldaDeBarra key={eje} clave={null}>
                    <VariablePicker value={t[eje] || null} allowEmpty filter={esSelectOne}
                      etiquetaCelda={`${rotulo}, ${nombre}: ${t[eje] ? parseVarRef(t[eje]).name : "elegir pregunta"}`}
                      celda={t[eje] ? <ContenidoDePregunta refPregunta={t[eje]} variable={buscar(variables, t[eje])} /> : <CeldaVacia />}
                      onChange={(v) => cambiarTema(i, { [eje]: v ?? "" })} />
                  </CeldaDeBarra>
                )),
                acciones: <AccionesDeFila nombre={nombre} i={i} total={temas.length} onMover={(d) => mover(i, d)} onQuitar={() => cambiar(temas.filter((_, j) => j !== i))} />,
              };
            })}
            pie={<VariablePicker agrega value={null} filter={esSelectOne} placeholder="Agregar tema"
              onChange={(v) => v && cambiar([...temas, { nombre: nombreDePartida(variables, v), x: v, y: "" }])} />} />
        </div>
      </div>
      {EJES.map(({ eje, suma }) => (
        <RespuestasQueSuman key={eje} rotulo={suma} escala={escalaDe(variables, temas, eje)} marcadas={new Set(corteDe(args, eje))}
          onAlternar={(codigo, on) => onCambio(conCorte(args, eje, codigo, on))} />
      ))}
      <div className="pulso-f6-dato is-apilado">
        <span className="pulso-f6-dato-rotulo">Nombres de los cuadrantes</span>
        {CUADRANTES.map((q) => (
          <label key={q} className="pulso-f6-matriz-cuadrante">
            <span className="pulso-f6-dato-ayuda">{ROTULO_CUADRANTE[q]}</span>
            <input className="pulso-f6-input" value={nombres[q] ?? ""} placeholder={NOMBRE_NEUTRO[q]}
                   onChange={(e) => onCambio(conNombre(args, q, e.target.value))} />
          </label>
        ))}
      </div>
      {falta && <p className="pulso-f6-dato-ayuda is-aviso" role="status">{falta}</p>}
    </div>
  );
}
