import { useEffect, useState } from "react";

import { apiAnaliticaConfigPut, apiAnaliticaVariables, type VariableInstrumento } from "../../../../api/analitica";
import { apiAnaliticaDimensionesBuild } from "../../../../api/dashboard";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { enumerar } from "../../../../lib/enumerar";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { useSession } from "../../../../lib/SessionContext";
import { Layers, Network } from "../../../../vendor/lucide-react";
import { useAnaliticaStore } from "../../store";
import { PieDelAsistente } from "../PieDelAsistente";
import { DiagramaArbol } from "../shared/DiagramaArbol";
import { stripPrefijo } from "../shared/displayVar";
import { useDimensionesWizardStore, type WizardStep } from "../store";

// Paso 5, revisión. El árbol de listas, bloques e índices y, debajo, cada bloque con
// sus preguntas y cada índice con los bloques que promedia, todo a la vista. Al
// calcular: el borrador pasa al store de Analítica, se guarda la configuración, el
// motor arma las columnas y el asistente cede a la vista de índices.

function conteo(n: number, uno: string, varios: string) {
  return `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
}

export function Step5_Confirmar({ onSuccess, onAtras, onIrA }: {
  onSuccess: () => void;
  onAtras: () => void;
  onIrA: (paso: WizardStep) => void;
}) {
  const draft = useDimensionesWizardStore((s) => s.draft);
  const setDimensiones = useAnaliticaStore((s) => s.setDimensiones);
  const config = useAnaliticaStore((s) => s.config);
  const { refresh } = useSession();

  const [calculando, setCalculando] = useState(false);
  const [error, setError] = useState("");
  const sinBloques = draft.subindices.length === 0;

  async function calcular() {
    if (sinBloques) return;
    setCalculando(true);
    setError("");
    try {
      setDimensiones(draft);
      await apiAnaliticaConfigPut({ ...config, dimensiones: draft });
      await apiAnaliticaDimensionesBuild();
      await refresh();
      window.dispatchEvent(new Event("pulso:project-status-changed"));
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setCalculando(false);
    }
  }

  const preguntas = draft.subindices.reduce((n, b) => n + b.vars.length, 0);

  return (
    <>
      <div className="dimensiones-wizard-paso" data-columnas="1">
        <PanelDeMesa
          zona="asistente-revision"
          titulo="Estructura para calcular"
          icono={<Network size={16} aria-hidden="true" />}
          ocupado={calculando}
        >
          <div className="dimensiones-asistente-cuerpo">
            {sinBloques ? (
              <EstadoVacio
                tamano="normal"
                icono={<Layers size={18} />}
                titulo="Sin bloques"
                descripcion="Los puntajes salen de los bloques; arma al menos uno antes de calcular."
                accion={<PulsoButton variant="secondary" onClick={() => onIrA(3)}>Volver a Bloques</PulsoButton>}
              />
            ) : (
              <>
                <Panel className="dimensiones-arbol" aria-label="Árbol de listas, bloques e índices">
                  <DiagramaArbol listas={draft.listas_objetivo} bloques={draft.subindices} indices={draft.indices} />
                </Panel>
                <DetalleEstructura />
              </>
            )}
          </div>
        </PanelDeMesa>
      </div>
      <PieDelAsistente
        onAtras={onAtras}
        aviso={error || (sinBloques ? null : `${conteo(draft.subindices.length, "bloque", "bloques")} con ${conteo(preguntas, "pregunta", "preguntas")}`)}
        tonoAviso={error ? "error" : "neutro"}
        accion={(
          <PulsoButton variant="primary" onClick={() => void calcular()} disabled={calculando || sinBloques} aria-busy={calculando || undefined}>
            {calculando ? "Calculando" : "Calcular los puntajes"}
          </PulsoButton>
        )}
      />
    </>
  );
}

/** Cada bloque con sus preguntas y cada índice con sus bloques; las etiquetas salen del instrumento. */
function DetalleEstructura() {
  const draft = useDimensionesWizardStore((s) => s.draft);
  const [variables, setVariables] = useState<VariableInstrumento[]>([]);

  useEffect(() => {
    let cancelado = false;
    // Sin el instrumento se ven los códigos de las preguntas.
    apiAnaliticaVariables()
      .then((r) => { if (!cancelado) setVariables(r.variables); })
      .catch(() => undefined);
    return () => { cancelado = true; };
  }, []);

  const prefijo = draft.prefijo || "r100_";

  // Etiqueta corta del estudio, la del indicador combinado, el texto de la pregunta o, al final, su código.
  function etiquetaDe(v: string): string {
    const sinPrefijo = stripPrefijo(v, prefijo);
    const conPrefijo = `${prefijo}${sinPrefijo}`;
    const corta = draft.labels_indicadores[v] ?? draft.labels_indicadores[conPrefijo] ?? draft.labels_indicadores[sinPrefijo];
    if (corta) return corta;
    const combinado = draft.subcriterios.find((sc) => sc.nombre === v || stripPrefijo(sc.nombre, prefijo) === sinPrefijo);
    if (combinado?.etiqueta) return combinado.etiqueta;
    return variables.find((x) => x.name === sinPrefijo)?.label || sinPrefijo;
  }

  const nombreDeBloque = (n: string) => {
    const b = draft.subindices.find((x) => x.nombre === n);
    return b?.etiqueta || n;
  };

  return (
    <>
      <section className="dimensiones-revision-seccion" aria-labelledby="dimensiones-revision-bloques">
        <h3 id="dimensiones-revision-bloques">Bloques</h3>
        <div className="dimensiones-tabla" data-con-bloques="">
          {draft.subindices.map((b) => (
            <div key={b.nombre} className="dimensiones-bloque">
              <div className="dimensiones-fila dimensiones-fila--bloque">
                <span className="dimensiones-bloque-nombre">
                  <b>{b.etiqueta || b.nombre}</b>
                  <small>{conteo(b.vars.length, "pregunta", "preguntas")}</small>
                </span>
              </div>
              {b.vars.map((v) => (
                <div key={v} className="dimensiones-fila dimensiones-fila--pregunta">
                  <span className="dimensiones-pregunta">
                    <code>{stripPrefijo(v, prefijo)}</code>
                    <span>{etiquetaDe(v)}</span>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {draft.indices.length > 0 ? (
        <section className="dimensiones-revision-seccion" aria-labelledby="dimensiones-revision-indices">
          <h3 id="dimensiones-revision-indices">Índices</h3>
          <div className="dimensiones-tabla">
            {draft.indices.map((idx) => (
              <div key={idx.nombre} className="dimensiones-fila">
                <span className="dimensiones-bloque-nombre">
                  <b>{idx.etiqueta || idx.nombre}</b>
                  <small>
                    {idx.subindices.length === 0
                      ? "Sin bloques"
                      : `Promedio de ${enumerar(idx.subindices.map(nombreDeBloque))}`}
                  </small>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="dimensiones-revision-seccion" aria-labelledby="dimensiones-revision-semaforo">
        <h3 id="dimensiones-revision-semaforo">Semáforo</h3>
        <dl className="dimensiones-reglas dimensiones-reglas--revision">
          <dt>Cortes</dt>
          <dd>{enumerar(draft.semaforo.cortes.map((c) => formatoConteo(c)))}</dd>
          <dt>Códigos especiales</dt>
          <dd>{draft.codigos_missing.length > 0 ? enumerar(draft.codigos_missing) : "Ninguno"}</dd>
        </dl>
      </section>
    </>
  );
}
