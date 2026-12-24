// G16: la tarjeta de la matriz de cuadrantes. Los temas y sus dos preguntas, qué respuestas suman cada eje y los nombres
// de los cuadrantes. Nombres de ejes, cortes y cuadrante destacado van como campos de la tarjeta (argsDatosGrafico).

import { useId, useState } from "react";
import { ChevronDown, X } from "../../../../vendor/lucide-react";
import { AyudaGlobo } from "../AyudaGlobo";
import VariablePicker from "../../VariablePicker";
import { useVariables } from "../../useVariables";
import {
  CUADRANTES, NOMBRE_NEUTRO, ROTULO_CUADRANTE, conCorte, conNombre, conTemas, corteDe, escalaDe, faltaEnMatriz, nombreDePartida,
  nombresDe, temasDe, type Tema,
} from "./modeloMatrizCuadrantes";
import { RespuestasQueSuman } from "../../preguntas/RespuestasQueSuman";
import "../brecha/brechaEntreGrupos.css";
import "../../multiapiladas/multiapiladas.css";
import { PulsoButton } from "../../../../components/PulsoButton";

type Props = { args: Readonly<Record<string, unknown>>; onCambio: (patch: Record<string, unknown>) => void };

const esSelectOne = (tipo: string) => /^select_one/.test(tipo) || tipo === "so";

const EJES = [
  { eje: "x", rotulo: "Horizontal", suma: "Respuestas que suman el eje horizontal" },
  { eje: "y", rotulo: "Vertical", suma: "Respuestas que suman el eje vertical" },
] as const;

export function MatrizCuadrantes({ args, onCambio }: Props) {
  const { variables } = useVariables();
  const temas = temasDe(args);
  const nombres = nombresDe(args);
  const falta = faltaEnMatriz(args);
  const cambiar = (t: Tema[]) => onCambio(conTemas(variables, t));
  // Con varios temas la lista se lee contraída; el incompleto queda abierto. Lo que se abre a mano manda.
  const [aMano, setAMano] = useState<Readonly<Record<number, boolean>>>({});
  const cambiarTema = (i: number, patch: Partial<Tema>) => cambiar(temas.map((u, j) => (j === i ? { ...u, ...patch } : u)));
  const idAyuda = `${useId()}-temas-ayuda`;

  return (
    <div className="pulso-f6-brecha" data-qa-geometry-group="graficos/f6-matriz" data-qa-geometry-contract="intrinsic">
      <div className="pulso-f6-dato is-apilado">
        <span className="pulso-f6-dato-rotulo">
          Temas
          <AyudaGlobo id={idAyuda} rotulo="Temas" detalle="Cada tema es un punto: una pregunta por eje. El nombre parte del enunciado y conviene acortarlo." />
        </span>
        <div className="pulso-mapi-temas" role="list" aria-describedby={idAyuda} data-qa-geometry-group="graficos/f6-matriz-preguntas" data-qa-geometry-contract="intrinsic">
          {temas.map((t, i) => {
            const abierto = aMano[i] ?? (temas.length === 1 || !t.x || !t.y);
            return (
            <div key={i} role="listitem" className="pulso-mapi-tarjeta" data-qa-geometry-member>
              <div className="pulso-mapi-tema is-contraible">
                <PulsoButton variant="icon" tone="quiet" size="sm" className="pulso-mapi-tema-alternar" aria-expanded={abierto}
                  aria-label={`${abierto ? "Contraer" : "Expandir"} ${t.nombre || `el tema ${i + 1}`}`} onClick={() => setAMano((m) => ({ ...m, [i]: !abierto }))}>
                  <ChevronDown aria-hidden="true" />
                </PulsoButton>
                <input className="pulso-f6-input" aria-label="Nombre del tema" value={t.nombre} onChange={(e) => cambiarTema(i, { nombre: e.target.value })} />
                <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar ${t.nombre || `el tema ${i + 1}`}`} onClick={() => { setAMano({}); cambiar(temas.filter((_, j) => j !== i)); }}>
                  <X aria-hidden="true" />
                </PulsoButton>
              </div>
              {abierto && EJES.map(({ eje, rotulo }) => (
                <div key={eje} className="pulso-mapi-linea">
                  <span className="pulso-mapi-pub">{rotulo}</span>
                  <div className="pulso-mapi-pregunta">
                    <VariablePicker value={t[eje] || null} allowEmpty filter={esSelectOne} placeholder="Elegir pregunta" onChange={(v) => cambiarTema(i, { [eje]: v ?? "" })} />
                  </div>
                </div>
              ))}
            </div>
            );
          })}
          <VariablePicker agrega value={null} filter={esSelectOne} placeholder="Agregar tema"
                          onChange={(v) => v && cambiar([...temas, { nombre: nombreDePartida(variables, v), x: v, y: "" }])} />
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
