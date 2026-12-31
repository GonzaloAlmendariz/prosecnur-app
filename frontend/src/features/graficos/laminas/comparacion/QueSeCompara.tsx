// "Comparar" en Variables: bases distintas o grupos de una base, los grupos con su orden, las preguntas y las respuestas que
// suman la cifra. Las mismas piezas y nombres que la brecha entre grupos (brecha/BrechaEntreGrupos.tsx).

import { useId, useRef } from "react";
import { useLocation } from "react-router-dom";
import { AlertTriangle } from "../../../../vendor/lucide-react";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { useGraficosReportScope } from "../../reportScope";
import { RespuestasQueSuman } from "../../preguntas/RespuestasQueSuman";
import { RadioSegmentado } from "../../subpestanas/RadioSegmentado";
import { useVariables, type VarWithSource } from "../../useVariables";
import VariablePicker from "../../VariablePicker";
import { AyudaGlobo } from "../AyudaGlobo";
import { corteDe, opcionesDe, refCompleta } from "../brecha/modeloBrechaGrupos";
import { POCOS_CASOS } from "../cruce/modeloGrupos";
import { casosDe } from "../editorGrafico/CeldaDeBarra";
import { OrdenGrupo } from "../gruposPadron/OrdenGrupo";
import { InterruptorDeFila } from "../InterruptorDeFila";
import { ListaPreguntas } from "../ListaPreguntas";
import { usaPublicos } from "../publicosGrafico/modeloPublicos";
import { PublicosGrafico } from "../publicosGrafico/PublicosGrafico";
import { cargarCategorias, useCategoriasGrafico } from "../useCategoriasGrafico";
import {
  aBases, aGrupos, alternarGrupo, conRespuesta, conVariableDeGrupo, EN_COLUMNAS, escalaDelGrafico, gruposComparados, moverGrupo, porGrupos,
  refsDe, topeDeGrupos, type GrupoComparado,
} from "./modeloQueSeCompara";
import "../cruce/gruposDelCruce.css";
import "./comparacion.css";

type Props = { graficador: string; args: Readonly<Record<string, unknown>>; ordenLamina?: string | null; onCambio: (patch: Record<string, unknown>) => void };
const esSelectOne = (tipo: string) => /^select_one/.test(tipo) || tipo === "so";

export function QueSeCompara({ graficador, args, ordenLamina, onCambio }: Props) {
  const id = useId();
  const { variables, sources } = useVariables();
  const scope = useGraficosReportScope(useLocation().search);
  const grupos = porGrupos(args);
  const cruce = grupos ? String(args.cruce) : "";
  const publicos = !grupos && usaPublicos(args.vars);
  const unaPregunta = grupos && graficador === EN_COLUMNAS;
  const corte = corteDe(args);
  const escala = escalaDelGrafico(variables, args, corte);
  const pedido = useRef(0);
  const elegirVariable = (v: string | null) => {
    const turno = ++pedido.current;
    const ref = v ? refCompleta(variables, v) : null;
    const tope = topeDeGrupos(graficador);
    if (!ref || opcionesDe(variables, ref).length <= tope) { onCambio(conVariableDeGrupo(graficador, args, ref)); return; }
    // Con más grupos de los que caben arrancan los primeros que tienen casos.
    cargarCategorias(ref, scope).catch(() => null).then((d) => {
      if (turno !== pedido.current) return;
      const con = (d?.categorias ?? []).filter((c) => (c.n ?? 0) > 0).map((c) => c.codigo);
      onCambio(conVariableDeGrupo(graficador, args, ref, (con.length ? con : opcionesDe(variables, ref).map((o) => o.codigo)).slice(0, tope)));
    });
  };
  return (
    <div className="pulso-f6-que-compara" data-qa="que-se-compara" data-qa-geometry-group="graficos/f6-comparar" data-qa-geometry-contract="intrinsic">
      <div className="pulso-f6-dato is-apilado">
        <span className="pulso-f6-dato-rotulo" aria-hidden="true">Comparar</span>
        <RadioSegmentado etiqueta="Comparar" ancho multilinea qaGrupo="graficos/f6-comparar-modo" valor={grupos ? "grupos" : "bases"}
          onCambiar={(k) => onCambio(k === "grupos" ? aGrupos(graficador, args) : aBases())}
          opciones={[{ clave: "bases", rotulo: "Bases distintas" }, { clave: "grupos", rotulo: "Grupos de una base" }]} />
      </div>
      {grupos && (
        <div className="pulso-f6-dato is-apilado" data-campo="cruce">
          <span className="pulso-f6-dato-rotulo">Variable de grupo</span>
          <div className="pulso-f6-dato-control">
            <VariablePicker value={cruce || null} allowEmpty filter={esSelectOne} placeholder="Elegir variable" onChange={elegirVariable} />
          </div>
        </div>
      )}
      {cruce && <Grupos key={cruce} graficador={graficador} cruce={cruce} args={args} variables={variables} scope={scope} onCambio={onCambio} />}
      <div className="pulso-f6-dato is-apilado" data-campo="vars">
        <span className="pulso-f6-dato-rotulo" id={`${id}-vars`}>
          {publicos ? "Públicos" : unaPregunta ? "Pregunta" : "Preguntas"}
          {publicos && <AyudaGlobo rotulo="Públicos" detalle="Todas las preguntas de escala de cada público, en el orden de la lista." />}
        </span>
        <div className="pulso-f6-dato-control">
          {publicos ? (
            <PublicosGrafico id={`${id}-publicos`} graficador={graficador} valor={args.vars} describe={`${id}-vars`} onCambio={(v) => onCambio({ vars: v })} />
          ) : unaPregunta ? (
            <VariablePicker value={refsDe(args.vars)[0] ?? null} filter={esSelectOne} placeholder="Elegir pregunta" soloBase={cruce ? cruce.split("$")[0] : null}
              onChange={(v) => onCambio({ vars: v ? [refCompleta(variables, v)] : [] })} />
          ) : (
            <ListaPreguntas ordenLamina={ordenLamina} valor={args.vars} describe={`${id}-vars`} onCambio={(v) => onCambio({ vars: v })} />
          )}
        </div>
        {grupos && !cruce && sources.length > 1 && <span className="pulso-f6-dato-ayuda">Las preguntas son de la misma base que la variable de grupo.</span>}
      </div>
      <RespuestasQueSuman rotulo="Respuestas que suman el indicador" escala={escala} marcadas={new Set(corte)}
        onAlternar={(codigo, on) => onCambio(conRespuesta(args, escala, codigo, on))} />
      {corte.length > 0 && (
        <label className="pulso-f6-dato is-apilado">
          <span className="pulso-f6-dato-rotulo">Nombre del indicador</span>
          <input className="pulso-f6-input" value={typeof args.corte_etiqueta === "string" ? args.corte_etiqueta : ""} placeholder="Automático" maxLength={80}
            onChange={(e) => onCambio({ corte_etiqueta: e.target.value || null })} />
        </label>
      )}
    </div>
  );
}

function Grupos({ graficador, cruce, args, variables, scope, onCambio }: {
  graficador: string; cruce: string; args: Readonly<Record<string, unknown>>; variables: readonly VarWithSource[]; scope: "active" | "consolidated";
  onCambio: (patch: Record<string, unknown>) => void;
}) {
  const id = useId();
  const estado = useCategoriasGrafico(cruce, scope);
  const casos = estado.fase === "lista" ? new Map(estado.datos.categorias.map((c) => [c.codigo, c.n ?? 0])) : null;
  const grupos = gruposComparados(args, opcionesDe(variables, cruce), casos);
  const van = grupos.filter((g) => g.incluido).length;
  const tope = topeDeGrupos(graficador);
  if (!grupos.length) return <p className="pulso-f6-dato-ayuda is-aviso" role="status">La variable no tiene una lista de respuestas.</p>;
  const motivo = (g: GrupoComparado) => (g.incluido ? (van < 2 ? "El gráfico necesita al menos un grupo" : null) : van >= tope ? `Caben hasta ${tope} grupos` : null);
  return (
    <div className="pulso-lg" role="group" aria-labelledby={`${id}-t`} data-campo="grupos">
      <p className="pulso-lg-titulo"><span id={`${id}-t`}>Grupos</span><span>{`${formatoConteo(van)} de ${formatoConteo(grupos.length)}`}</span></p>
      <ul className="pulso-lg-lista">
        {grupos.map((g, i) => (
          <li key={g.codigo} className="pulso-f6-que-compara-grupo">
            <button type="button" className="pulso-lg-fila" role="switch" aria-checked={g.incluido} disabled={!!motivo(g)} title={motivo(g) ?? undefined}
              onClick={() => onCambio({ grupos: alternarGrupo(grupos, g.codigo) })}>
              <InterruptorDeFila />
              <span className="pulso-lg-rotulo">{g.nombre}</span>
              {g.n !== null && g.n < POCOS_CASOS && <span className="pulso-f6-grupos-pocos" title={`Menos de ${POCOS_CASOS} casos`}><AlertTriangle size={12} aria-hidden="true" />Pocos casos</span>}
              {g.n !== null && <span className="pulso-lb-casos">{casosDe(g.n)}</span>}
            </button>
            {g.incluido && <OrdenGrupo etiqueta={g.nombre} posicion={i + 1} total={van} onMover={(d) => onCambio({ grupos: moverGrupo(grupos, g.codigo, d) })} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
