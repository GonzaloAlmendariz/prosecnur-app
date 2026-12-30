// P21 (enmienda al ADR 0103, «la matriz sugiere, la lámina decide»): el radar entre públicos, la brecha entre dos
// bases y la serie temporal se arman en la tarjeta del gráfico con el editor tema × público de las multiapiladas
// (TemasPorPublico), con las sugerencias de la matriz. Cambia qué es un «público» según el gráfico: las bases del
// estudio (radar), las de dos a seis bases elegidas en orden (brecha) o las mediciones en el orden de Carga (serie).

import { useId, useState } from "react";
import { RespuestasQueSuman } from "../preguntas/RespuestasQueSuman";
import { ordenEfectivo } from "../../carga/armonizacionModel";
import { nombrePublico, type TemaPublicos } from "../multiapiladas/temasPublicos";
import { TemasPorPublico } from "../multiapiladas/TemasPorPublico";
import { useVariables } from "../useVariables";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { AyudaGlobo } from "../laminas/AyudaGlobo";
import { LECTURA_TEMAS, type TipoTemas } from "./lecturaTemas";
import {
  argsATemas, basesAGuardar, basesDeBrecha, basesDeclaradas, basesDelPar, casillasDePublicos, codigosComunes, conBases, conCodigo, elegirEnPar, corteGuardado, avisoCriteriosRadar, faltaEnBrechaBases, faltaEnRadarPublicos, REGLA_CRITERIOS_RADAR,
  faltaEnSerie, esSelectOne, medicionesDeSerie, temasAArgs,
} from "./temasEquivalentesModel";
import { useEquivalenciasDeTemas } from "./useEquivalenciasDeTemas";
import { SeparadorEntreFilas } from "../laminas/brecha/SeparadorEntreFilas";
import { conSeparador, separadoresDe } from "../laminas/brecha/separadoresFilas";
import "../multiapiladas/multiapiladas.css";
import "./temasEquivalentes.css";

type Props = {
  tipo: TipoTemas;
  args: Readonly<Record<string, unknown>>;
  onCambio: (patch: Record<string, unknown>) => void;
  /** Cómo ordena la lámina los temas, si no es en el orden de la tabla. */
  ordenLamina?: string | null;
};

const ORDINAL_PUBLICO: readonly string[] = ["Primero", "Segundo", "Tercero", "Cuarto", "Quinto", "Sexto"];
/** Valor del select para vaciar una casilla opcional (Radix reserva la cadena vacía). */
const SIN_PUBLICO = "__ninguno";

const nuevoTema = (n: number): TemaPublicos => ({ key: `tema_${n}`, title: "", vars: [] });

export function EditorTemasEquivalentes({ tipo, args, onCambio, ordenLamina }: Props) {
  const id = useId();
  const { variables, sources } = useVariables();
  const eq = useEquivalenciasDeTemas(true);
  const temas = argsATemas(args);
  const basesEstudio = sources.map((s) => s.name);
  const guardadas = basesDeBrecha(temas);
  // El contraste entre públicos (estilo resumen) guarda sus bases (de dos a seis) en `bases` (graficos_dumbbell_auto.R):
  // las leen el emparejado, el conteo de la regla y el motor. En el recetario `bases` sin preguntas implicaría una regla
  // que ese estilo rechaza, así que ahí la brecha guarda sus bases en el orden de las preguntas.
  const resumen = tipo === "brecha" && args.estilo === "resumen";
  const [elegidas, setElegidas] = useState<string[]>(guardadas);
  // En el recetario la elección vive aquí mientras las preguntas no la alcanzan (una tercera base recién elegida aún no
  // tiene preguntas): manda si incluye las bases de las preguntas; si no (deshacer, otro cambio), mandan las preguntas.
  const delRecetario = elegidas.some(Boolean) && guardadas.every((b) => elegidas.includes(b)) ? elegidas : guardadas;
  const basesBrecha = resumen ? basesDeclaradas(args) ?? basesDelPar(args, basesEstudio) : delRecetario;
  const casillas = casillasDePublicos(basesEstudio.length, basesBrecha.length);
  const elegidasBrecha = basesBrecha.filter(Boolean);
  const separadores = separadoresDe(args);
  const disponibles = ordenEfectivo(eq.periodos, eq.bases.length ? eq.bases : basesEstudio);
  const periodos = medicionesDeSerie(args, temas, disponibles);

  const publicos = tipo === "radar" ? basesEstudio : tipo === "brecha" ? basesBrecha.filter(Boolean) : [...periodos, ...disponibles.filter((p) => !periodos.includes(p))];

  const conTemas = (next: readonly TemaPublicos[]) => {
    const extra: Record<string, unknown> =
      tipo === "brecha" ? { cruce: null, grupos: null } : tipo === "serie" ? { orden_periodos: medicionesDeSerie(args, next, disponibles) } : {};
    onCambio({ ...temasAArgs(next), ...extra });
  };

  const elegirBase = (k: number, base: string) => {
    const next = elegirEnPar(basesBrecha, k, base, casillas);
    const preguntas = temas.length ? { ...temasAArgs(conBases(temas, next.filter(Boolean))), cruce: null, grupos: null } : {};
    if (resumen) { onCambio({ ...preguntas, bases: basesAGuardar(next) }); return; }
    setElegidas(next);
    if (temas.length) onCambio(preguntas);
  };

  const problemas =
    tipo === "radar" ? faltaEnRadarPublicos(temas, variables)
      : tipo === "brecha" ? faltaEnBrechaBases(temas, elegidasBrecha, variables, resumen)
        : faltaEnSerie(temas, periodos, variables);
  const escala = codigosComunes(temas, variables);
  const corte = corteGuardado(args.corte);
  const conPreguntas = temas.some((t) => t.vars.length > 0);
  if (conPreguntas && !escala.length) problemas.push("Las preguntas no comparten respuestas: no hay un indicador que sirva para todas.");
  else if (escala.length && !corte.length) problemas.push("Faltan las respuestas que suman el indicador.");
  const fueraDeEscala = escala.length ? corte.filter((c) => !escala.some((o) => o.codigo === c)) : [];
  if (fueraDeEscala.length) problemas.push(`El indicador marca códigos que no están en todas las preguntas: ${fueraDeEscala.join(", ")}.`);

  const [p1, p2] = [basesBrecha[0] ?? "", basesBrecha[1] ?? ""];
  const ayudaBases = elegidasBrecha.length > 2
    ? "Con más de dos públicos, la diferencia es el mayor menos el menor, sin signo."
    : p1 && p2
      ? `La brecha es ${nombrePublico(p1)} menos ${nombrePublico(p2)}: si ${nombrePublico(p1)} está arriba, sale con signo +.`
      : "Con dos públicos, la brecha es el primero menos el segundo. Con más, el mayor menos el menor.";
  const faltanBases = tipo === "radar" ? basesEstudio.length < 2 : tipo === "serie" ? disponibles.length < 2 : false;

  const avisoCriterios = tipo === "radar" ? avisoCriteriosRadar(temas.length) : null;
  return (
    <div className="pulso-teq" data-qa-geometry-group={`graficos/temas-equivalentes-${tipo}`} data-qa-geometry-contract="intrinsic">
      {tipo === "brecha" && (
        <div className="pulso-f6-dato is-apilado">
          <span className="pulso-f6-dato-rotulo" id={`${id}-bases`}>
            Públicos que se comparan
            <AyudaGlobo
              rotulo="Públicos que se comparan"
              detalle={`${ayudaBases}${resumen ? " Sin temas elegidos, entran las preguntas con el mismo nombre y la misma escala en todos." : ""}`}
            />
          </span>
          <div className="pulso-teq-bases" role="group" aria-labelledby={`${id}-bases`} data-casillas={casillas}
            data-qa-geometry-group="graficos/temas-equivalentes-bases" data-qa-geometry-contract="equal">
            {Array.from({ length: casillas }, (_, k) => (
              <label key={k} data-qa-geometry-member>
                {ORDINAL_PUBLICO[k]}
                {/* G4 (hallazgo 18): el select del kit; desde la tercera, la casilla se vacía con "Ninguno". */}
                <PulsoSelect size="sm" className="pulso-f6-dato-select" value={basesBrecha[k] ?? ""}
                  placeholder={k < 2 ? "Sin público" : "Opcional"}
                  onValueChange={(v) => elegirBase(k, v === SIN_PUBLICO ? "" : v)}
                  options={[
                    ...(k >= 2 && basesBrecha[k] ? [{ value: SIN_PUBLICO, label: "Ninguno" }] : []),
                    ...basesEstudio.map((b) => ({ value: b, label: nombrePublico(b) })),
                  ]} />
              </label>
            ))}
          </div>
        </div>
      )}

      {tipo === "serie" && periodos.length > 0 && (
        <div className="pulso-f6-dato is-apilado">
          <span className="pulso-f6-dato-rotulo">Mediciones, en orden<AyudaGlobo rotulo="Mediciones" detalle="El orden se declara en Carga, sección Equivalencias." /></span>
          <p className="pulso-teq-orden">{periodos.map(nombrePublico).join(", ")}</p>
        </div>
      )}

      {avisoCriterios && <p className="pulso-f6-dato-ayuda" role="status" data-testid="regla-criterios-radar">{avisoCriterios}</p>}

      {faltanBases ? (
        <p className="pulso-teq-problemas" role="status">
          {tipo === "radar" ? "El radar entre públicos necesita bases separadas: una por público." : "La serie necesita una base por medición, al menos dos."}
        </p>
      ) : publicos.length > 0 ? (
        <>
        <span className="pulso-f6-dato-rotulo">Temas <AyudaGlobo rotulo="Temas" detalle={tipo === "radar" ? `${LECTURA_TEMAS.radar} ${REGLA_CRITERIOS_RADAR}` : LECTURA_TEMAS[tipo]} /></span>
        <TemasPorPublico ordenLamina={ordenLamina} temas={temas} publicos={publicos} variables={variables} matriz={eq.matriz} filtroTipo={esSelectOne} nuevoTema={nuevoTema} onChange={conTemas}
          // D4: un separador entre dos temas con un clic (el motor nunca lo pone solo). Ronda 20: en todo dumbbell, también
          // la versión base, que lo dibuja desde d2fb002ab.
          entreTemas={tipo === "brecha" ? (i) => (
            <SeparadorEntreFilas posicion={i + 1} activo={separadores.includes(i + 1)} onCambiar={(on) => onCambio(conSeparador(args, i + 1, on))} />
          ) : undefined} />
        </>
      ) : null}

      {tipo === "brecha" && separadores.length > 0 && temas.length > 1 && (
        <span className="pulso-f6-dato-ayuda">Con separador, las filas salen en el orden de los temas.</span>
      )}

      {escala.length > 0 && (
        <RespuestasQueSuman rotulo="Respuestas que suman el indicador" escala={escala} marcadas={new Set(corte)}
          onAlternar={(codigo, on) => onCambio({ corte: conCodigo(corte, codigo, on, escala) })} />
      )}

      {problemas.length > 0 && (
        <ul className="pulso-teq-problemas" role="status" aria-label="Requisitos del gráfico">
          {problemas.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
    </div>
  );
}
