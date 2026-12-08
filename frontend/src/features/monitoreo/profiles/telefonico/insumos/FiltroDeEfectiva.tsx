// Filtro de efectiva del telefónico (Insumos › Llave y filtros). Cada condición se lee como una frase,
// "Cuenta si [pregunta] es [valor]", con lo que queda a su derecha; el total va una vez al pie. Misma
// gramática que el armador de condiciones del editor de formularios: las condiciones se unen con "y".
// Salió de `TelefonicoMonitoreoPage.tsx` (8 dic 2026) sin cambiar el filtro ni su contrato con el backend.

import { useEffect, useId, useMemo, useState } from "react";
import { Filter, Loader2, Plus, Save, X } from "../../../../../vendor/lucide-react";
import { apiMonitoreoConfig } from "../../../../../api/monitoreo";
import type { MonitoreoSource, MonitoreoState, MonitoreoVariable } from "../../../../../api/client";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { criteriosDesdeFiltro, filtroDesdeCriterios } from "../../../filtroEfectiva/criterios";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { SelectorDePreguntaFiltro } from "./SelectorDePreguntaFiltro";
import { useConteoDeEfectiva, type EstadoConteoDeEfectiva } from "./useConteoDeEfectiva";
import {
  condicionCompleta,
  conteoDeFila,
  etiquetaDePregunta,
  hayCambios,
  indiceEnElConteo,
  preguntaDe,
  preguntasCandidatas,
  preguntasDelFiltro,
  rotuloDeCondiciones,
  totalDelFiltro,
  valorPreferido,
  valoresDePregunta,
  type CondicionEnBorrador,
} from "./filtroDeEfectivaModel";
import "../control/controlTelefonico.css";
import "./insumosTelefonico.css";
import "./filtroDeEfectiva.css";

function CifraDeCondicion({ condicion, indice, estado }: { condicion: CondicionEnBorrador; indice: number; estado: EstadoConteoDeEfectiva }) {
  const conteo = estado.estado === "listo" ? estado.conteo : estado.estado === "cargando" ? estado.previo : null;
  const fila = conteoDeFila(condicion, indice, conteo, estado.estado === "cargando");
  if (fila.estado !== "listo") {
    const texto = fila.estado === "contando" ? "Contando" : "Sin contar";
    return <span className="mon-fe-cifra is-pendiente">{texto}</span>;
  }
  return (
    <span
      className={`mon-fe-cifra${fila.quedan === 0 ? " is-cero" : ""}`}
      title={`${formatoConteo(fila.cumplen)} de ${formatoConteo(fila.base)} respuestas cumplen esta condición por sí sola`}
    >
      <small>quedan</small>
      <strong>{formatoConteo(fila.quedan)}</strong>
      {fila.porcentaje ? <em>({fila.porcentaje})</em> : null}
    </span>
  );
}

function TotalDelFiltro({ estado, preguntas }: { estado: EstadoConteoDeEfectiva; preguntas: number }) {
  if (estado.estado === "error") return <span className="is-error">No se pudo contar: {estado.mensaje}</span>;
  const conteo = estado.estado === "listo" ? estado.conteo : estado.estado === "cargando" ? estado.previo : null;
  if (!conteo) return <span>{preguntas === 1 ? "1 pregunta con valores" : `${formatoConteo(preguntas)} preguntas con valores`}</span>;
  return <strong>{totalDelFiltro(conteo)}</strong>;
}

export function FiltroDeEfectiva({
  state,
  variables,
  platformSources,
  onStateChange,
}: {
  state?: MonitoreoState | null;
  variables: MonitoreoVariable[];
  platformSources: MonitoreoSource[];
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const tituloId = useId();
  const filtroGuardado = state?.config?.monitoreo_profile?.platform_effective_filter;
  const criteriosGuardados = useMemo(() => criteriosDesdeFiltro(filtroGuardado), [filtroGuardado]);
  const guardado = useMemo<CondicionEnBorrador[]>(
    () => criteriosGuardados.map((criterio) => ({ variable: criterio.variable, value: criterio.values[0] ?? "" })),
    [criteriosGuardados],
  );
  const claveGuardada = JSON.stringify(guardado);
  const preguntas = useMemo(
    () => preguntasDelFiltro(variables, state?.source_metadata, platformSources),
    [variables, state?.source_metadata, platformSources],
  );
  const [borrador, setBorrador] = useState<CondicionEnBorrador[]>(guardado);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setBorrador(JSON.parse(claveGuardada) as CondicionEnBorrador[]);
  }, [claveGuardada]);

  const criterios = borrador.filter(condicionCompleta).map((condicion) => {
    const pregunta = preguntaDe(preguntas, condicion.variable);
    return {
      variable: condicion.variable.trim(),
      values: [condicion.value.trim()],
      label: pregunta ? etiquetaDePregunta(pregunta) : condicion.variable.trim(),
      value_label: condicion.value.trim(),
    };
  });
  const conteo = useConteoDeEfectiva(
    criterios.map(({ variable, values }) => ({ variable, values })),
    platformSources.length > 0,
    String(state?.synced_at ?? ""),
  );
  const candidatas = preguntasCandidatas(preguntas, borrador.length > 0);
  const cambios = hayCambios(borrador, guardado);
  const cuantasPreguntas = preguntas.length;

  const cambiar = (indice: number, cambio: Partial<CondicionEnBorrador>) => {
    setBorrador((actual) => actual.map((condicion, i) => (i === indice ? { ...condicion, ...cambio } : condicion)));
  };
  const quitar = (indice: number) => setBorrador((actual) => actual.filter((_, i) => i !== indice));
  const agregar = () => setBorrador((actual) => [...actual, { variable: "", value: "" }]);

  const guardar = async () => {
    if (!state?.config) return;
    setGuardando(true);
    setError("");
    try {
      const result = await apiMonitoreoConfig({
        ...state.config,
        monitoreo_profile: {
          ...state.config.monitoreo_profile,
          platform_effective_filter: filtroDesdeCriterios(criterios),
        },
      });
      onStateChange?.(result.state);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="mon-fe" aria-labelledby={tituloId}>
      <header className="mon-insumos-cabecera mon-fe-cabecera">
        <strong id={tituloId}>Filtro de efectiva</strong>
        <span>{rotuloDeCondiciones(criterios.length)}</span>
        <button
          type="button"
          className="mon-insumos-boton is-primario"
          onClick={() => void guardar()}
          disabled={guardando || !cambios || !state?.config}
        >
          {guardando ? <Loader2 size={14} className="pulso-spin" /> : <Save size={14} />}
          <span>{guardando ? "Guardando" : "Guardar filtro"}</span>
        </button>
      </header>
      {error ? <NotaDelModo tono="error" estado className="mon-fe-nota">{error}</NotaDelModo> : null}

      <div className="mon-fe-cuerpo">
        {candidatas.length ? (
          <div className="mon-fe-candidatas" role="group" aria-label="Preguntas candidatas">
            <span className="mon-ctl-antetitulo">Preguntas candidatas</span>
            {candidatas.map((pregunta) => {
              const valor = valorPreferido(pregunta.choices);
              return (
                <button key={pregunta.value} type="button" onClick={() => setBorrador([{ variable: pregunta.value, value: valor }])} disabled={guardando}>
                  <strong>{etiquetaDePregunta(pregunta)}</strong>
                  <em>{valor ? `es ${valor}` : `${formatoConteo(pregunta.choices.length)} valores`}</em>
                </button>
              );
            })}
          </div>
        ) : null}

        {borrador.length ? (
          <ol className="mon-fe-condiciones" aria-label="Condiciones" data-qa-geometry-group="telefonico-filtro-condiciones" data-qa-geometry-contract="equal">
            {borrador.map((condicion, indice) => {
              const pregunta = preguntaDe(preguntas, condicion.variable);
              const valores = valoresDePregunta(preguntas, condicion.variable, condicion.value);
              const nombre = pregunta ? etiquetaDePregunta(pregunta) : condicion.variable || `${indice + 1}`;
              return (
                <li key={indice} className="mon-fe-condicion">
                  <span className="mon-fe-nexo">{indice === 0 ? "Cuenta si" : "y"}</span>
                  <div className="mon-fe-pregunta">
                    <SelectorDePreguntaFiltro
                      opciones={preguntas}
                      valor={condicion.variable}
                      disabled={guardando}
                      ariaLabel={`Pregunta de la condición ${indice + 1}`}
                      onElegir={(variable) => {
                        const elegida = preguntaDe(preguntas, variable);
                        const sigue = elegida?.choices.includes(condicion.value);
                        cambiar(indice, { variable, value: sigue ? condicion.value : valorPreferido(elegida?.choices ?? []) });
                      }}
                    />
                  </div>
                  <span className="mon-fe-nexo is-es">es</span>
                  {condicion.variable ? (
                    <select
                      className="mon-fe-valor"
                      aria-label={`Valor de la condición ${indice + 1}`}
                      value={condicion.value}
                      onChange={(event) => cambiar(indice, { value: event.target.value })}
                      disabled={guardando || !valores.length}
                    >
                      {valores.length ? valores.map((valor) => <option key={valor} value={valor}>{valor}</option>) : <option value="">Sin valores</option>}
                    </select>
                  ) : (
                    <span className="mon-fe-valor is-espera">Primero elige la pregunta</span>
                  )}
                  <CifraDeCondicion condicion={condicion} indice={indiceEnElConteo(borrador, indice)} estado={conteo} />
                  <button
                    type="button"
                    className="mon-fe-quitar"
                    onClick={() => quitar(indice)}
                    disabled={guardando}
                    aria-label={`Quitar la condición ${nombre}`}
                    title="Quitar la condición"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <EstadoVacio icono={<Filter size={15} />} titulo="Sin condiciones: cuentan todas las respuestas sin prueba." />
        )}

        <button type="button" className="mon-insumos-boton mon-fe-agregar" onClick={agregar} disabled={guardando}>
          <Plus size={14} aria-hidden="true" />
          <span>Agregar condición</span>
        </button>
      </div>

      <footer className="mon-fe-pie">
        <TotalDelFiltro estado={conteo} preguntas={cuantasPreguntas} />
        <span>{platformSources.length ? `${formatoConteo(platformSources.length)} ${platformSources.length === 1 ? "fuente" : "fuentes"} de la plataforma` : "Sin plataforma"}</span>
      </footer>
    </section>
  );
}
