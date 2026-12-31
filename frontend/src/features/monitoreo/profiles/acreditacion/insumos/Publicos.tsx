import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Termino } from "../../../../../components/Termino";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { Alert } from "../../../../../components/Alert";
import type { MonitoreoActorUnit, MonitoreoSource, MonitoreoState } from "../../../../../api/client";
import type { MonitoreoCuotaPublico } from "../../../../../api/monitoreoCuotas";
import { serializarDireccion } from "../../../../../lib/navegacion/direccion";
import { usePanelDireccionable, type PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { claveDeActor } from "../../../fuentes/rosterDeActores";
import { fmt } from "../formato";
import { corteCorto } from "../../../core/barraComun";
import { useElencoDeActores } from "../fuentes/useElencoDeActores";
import { CanalesDelPublico } from "../fuentes/CanalesDelPublico";
import { canalesDeLaMatriz, celda, estadoSinPadron, fuenteRepiteAlPublico, nombreVisibleDeFuente, padronesPorPublico, servicioDe, type PadronDelPublico } from "./publicosModelo";
import { useEstadoDeCuotas } from "./useEstadoDeCuotas";
import "../avance/avance.css";
import "../control/casos/personas.css";
import "./insumos.css";
import { CabeceraDeTarjeta } from "../navegacion/rotuloDePestana";
import { MarcaDeLectura } from "../navegacion/MarcaDeLectura";

/** Insumos › Reglas, donde se declara la llave de cruce. */
const A_REGLAS = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "insumos", pestana: "reglas" });

/** El padrón de un público es un panel direccionable: `panel=publico&foco=<público>`. */
export const PANEL_PADRON: PanelDeclarado = { id: "publico", label: "Padrón del público", clase: "inspector" };

function PanelDelPadron({
  fila,
  llave,
  elegido,
  onCerrar,
  canalesPorRonda,
}: {
  fila: PadronDelPublico;
  llave: readonly string[];
  elegido: boolean;
  onCerrar: () => void;
  /** ADR 0125 §5: los canales del público por ronda; Material abre una campaña por canal. */
  canalesPorRonda?: ReactNode;
}) {
  return (
    <aside className="acr-av-panel acr-in-panel" aria-label={`Padrón de ${fila.publico}`} data-pulso-panel={elegido ? PANEL_PADRON.id : undefined}>
      <header className="acr-av-panel-cabecera">
        <h3><span className="acr-av-antetitulo">Padrón</span> {fila.publico}</h3>
        {elegido ? (
          <button type="button" className="acr-av-icono" onClick={onCerrar} aria-label="Cerrar el padrón">
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </header>
      <div className="acr-pub-panel-cuerpo">
        <section className="acr-pub-bloque" aria-label="Fuente del padrón">
          <span className="acr-av-antetitulo">Fuente del padrón</span>
          {fila.padrones.length ? fila.padrones.map((fuente) => (
            <dl key={fuente.id} className="acr-pr-datos">
              <div className="acr-pr-dato"><dt>Fuente</dt><dd>{nombreVisibleDeFuente(fuente)}</dd></div>
              <div className="acr-pr-dato"><dt>Servicio</dt><dd>{servicioDe(fuente)}</dd></div>
              <div className="acr-pr-dato"><dt>Personas</dt><dd className="acr-av-num">{fila.personas == null ? "—" : fmt(fila.personas)}</dd></div>
              <div className="acr-pr-dato"><dt>Última lectura</dt><dd>{fuente.last_sync_at ? corteCorto(fuente.last_sync_at) : "Sin leer"}</dd></div>
            </dl>
          )) : <Alert kind={estadoSinPadron(fila).tono === "info" ? "info" : "warn"}>{estadoSinPadron(fila).detalle}</Alert>}
        </section>
        {/* Mapa de Monitoreo M4: la llave se declara en un solo lugar, Insumos › Reglas; aquí solo se nombra. */}
        <p className="acr-pub-llave">
          {llave.length ? <>Se cruza con las respuestas por {llave.map((c) => `"${c}"`).join(", ")}. </> : null}
          <Link to={A_REGLAS}>{llave.length ? "Cambiar la llave en Reglas" : "Declarar la llave en Reglas"}</Link>
        </p>
        <section className="acr-pub-bloque" aria-label="Variables para cuotas">
          <span className="acr-av-antetitulo">Variables para cuotas</span>
          {fila.variables.length ? (
            <ul className="acr-in-variables">
              {fila.variables.map((item) => (
                <li key={item.variable}>
                  <span>{item.variable}</span>
                  <span className="acr-av-tenue acr-av-num">{item.categorias == null ? "—" : `${fmt(item.categorias)} ${item.categorias === 1 ? "categoría" : "categorías"}`}</span>
                </li>
              ))}
            </ul>
          ) : <Alert kind="info">El padrón no trae variables con 2 a 150 categorías.</Alert>}
        </section>
        <section className="acr-pub-bloque" aria-label="Encuestas del público">
          <span className="acr-av-antetitulo">Encuestas y barrido</span>
          {[...fila.encuestas, ...fila.barridos].length ? (
            <ul className="acr-in-variables">
              {[...fila.encuestas, ...fila.barridos].map((fuente) => (
                <li key={fuente.id}>
                  <span>{nombreVisibleDeFuente(fuente)}</span>
                  <span className="acr-av-tenue">{servicioDe(fuente)}</span>
                </li>
              ))}
            </ul>
          ) : <Alert kind="info">Sin encuestas conectadas. Se conectan en Insumos › Fuentes.</Alert>}
        </section>
        {canalesPorRonda ? (
          <section className="acr-pub-bloque" aria-label="Canales por ronda">
            <span className="acr-av-antetitulo">Canales por ronda</span>
            {canalesPorRonda}
          </section>
        ) : null}
      </div>
    </aside>
  );
}

/**
 * Insumos › Públicos (ficha I1): quiénes responden y contra qué padrón. La
 * tabla edita el elenco con los mismos llamados de siempre (renombrar
 * arrastra las fuentes del público; luego se guarda el elenco), la matriz dice
 * por dónde entra cada público y el panel muestra su padrón.
 */
export function Publicos({
  sources,
  unidades,
  llave,
  onStateChange,
  cuotasDePrueba,
}: {
  sources: MonitoreoSource[];
  unidades?: MonitoreoActorUnit[];
  llave: readonly string[];
  onStateChange?: (state: MonitoreoState) => void;
  /** Solo para pruebas de render: evita la lectura del estado de cuotas. */
  cuotasDePrueba?: MonitoreoCuotaPublico[];
}) {
  const elenco = useElencoDeActores({ sources, unidades, onStateChange });
  const { estado, error: errorDeCuotas } = useEstadoDeCuotas();
  // Personas y variables vienen del estado de cuotas: hasta que llega no se
  // publica «0 personas», que no son del estudio (C5).
  const leyendoCuotas = !cuotasDePrueba && !estado && !errorDeCuotas;
  const cuotas = cuotasDePrueba ?? estado?.publicos ?? [];
  const panel = usePanelDireccionable(PANEL_PADRON);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const filas = useMemo(
    () => padronesPorPublico(elenco.borradores.map((fila) => fila.guardadoComo || fila.actor), sources, cuotas, unidades),
    [elenco.borradores, sources, cuotas, unidades],
  );
  const canales = canalesDeLaMatriz(filas);
  const elegida = panel.abierto && foco ? filas.find((fila) => claveDeActor(fila.publico) === claveDeActor(foco)) ?? null : null;
  const enPanel = elegida ?? filas[0] ?? null;
  // Las filas salen de los borradores en el mismo orden.
  const borradorEnPanel = enPanel ? elenco.borradores[filas.indexOf(enPanel)] ?? null : null;
  const personas = filas.reduce((suma, fila) => suma + (fila.personas ?? 0), 0);
  const padrones = filas.filter((fila) => fila.padrones.length).length;
  // Los públicos que solo se llaman cuentan sus personas desde su barrido: la cabecera lo dice para que la suma cuadre.
  const porBarrido = filas.filter((fila) => !fila.padrones.length && !fila.bases.padron && fila.barridos.length).length;

  return (
    <div className="acr-ps is-publicos" data-qa-geometry-group="acreditacion-insumos-publicos" data-qa-geometry-contract="intrinsic">
      <MarcaDeLectura leyendo={leyendoCuotas || Boolean(!cuotasDePrueba && estado?.preparando)} />
      <div className="acr-in-izquierda">
        <section className="acr-av-panel acr-ps-tabla" aria-label="Públicos del estudio">
          <CabeceraDeTarjeta primera>
            <h3>
              {`${fmt(filas.length)} ${filas.length === 1 ? "público" : "públicos"}`}
              <span className="acr-av-tenue">{leyendoCuotas ? "Leyendo las personas de cada padrón" : `${fmt(personas)} personas en ${fmt(padrones)} ${padrones === 1 ? "padrón" : "padrones"}${porBarrido ? ` y ${fmt(porBarrido)} ${porBarrido === 1 ? "barrido" : "barridos"}` : ""}`}</span>
            </h3>
            <span className="acr-in-acciones">
              <button type="button" className="acr-av-boton" onClick={() => elenco.agregar()} disabled={elenco.guardando}>
                <Plus size={14} aria-hidden="true" /> Agregar público
              </button>
              <button type="button" className="acr-av-boton is-primario" onClick={() => { void elenco.guardar(); }} disabled={!elenco.puedeGuardar}>
                {elenco.guardando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />} Guardar
              </button>
            </span>
          </CabeceraDeTarjeta>
          {elenco.error ? <div className="acr-ct-cuerpo"><Alert kind="error">{elenco.error}</Alert></div> : null}
          <div className="acr-pr-cola-marco" data-qa-geometry-capacity="owned">
            <table className="acr-pub-tabla">
              <thead>
                <tr>
                  <th scope="col"><Termino>Público</Termino></th>
                  <th scope="col"><Termino>Padrón</Termino></th>
                  <th scope="col" className="is-num">Personas</th>
                  <th scope="col">Encuestas y canal</th>
                  <th scope="col">Canales por ronda</th>
                  <th scope="col" className="is-num">Variables</th>
                  <th scope="col"><span className="acr-in-oculto">Quitar</span></th>
                </tr>
              </thead>
              <tbody>
                {elenco.borradores.map((borrador, indice) => {
                  const fila = filas[indice];
                  const repetido = elenco.duplicados.has(borrador.key);
                  const renombrado = Boolean(borrador.guardadoComo) && claveDeActor(borrador.actor) !== claveDeActor(borrador.guardadoComo);
                  const fuentes = fila ? fila.padrones.length + fila.encuestas.length + fila.barridos.length : 0;
                  const activa = enPanel != null && fila === enPanel;
                  return (
                    <tr key={borrador.key} className={activa ? "is-activa" : undefined}>
                      <th scope="row">
                        <input
                          className="acr-in-nombre"
                          value={borrador.actor}
                          size={Math.max(16, borrador.actor.length + 2)}
                          onChange={(event) => elenco.editar(borrador.key, { actor: event.currentTarget.value })}
                          onFocus={() => fila && escribirFoco(fila.publico, { panel: PANEL_PADRON.id })}
                          aria-label={`Nombre del público ${indice + 1}`}
                          aria-invalid={repetido}
                          disabled={elenco.guardando}
                        />
                        {repetido ? <Alert kind="warn">Ya hay otro público con este nombre.</Alert> : null}
                        {renombrado ? <Alert kind="info">{`Al guardar, "${borrador.guardadoComo}" pasa a llamarse así en ${fuentes === 1 ? "su única fuente" : `sus ${fmt(fuentes)} fuentes`}.`}</Alert> : null}
                      </th>
                      <td>
                        {/* Cada padrón como etiqueta de su servicio; el nombre sólo si dice algo más que el público. */}
                        {fila?.padrones.length ? (
                          <span className="acr-in-padrones">
                            {fila.padrones.map((fuente) => (
                              <span key={fuente.id} className="acr-in-padron">
                                <small className="acr-in-servicio">{servicioDe(fuente)}</small>
                                {fuenteRepiteAlPublico(fuente, fila.publico) ? null : <span>{nombreVisibleDeFuente(fuente)}</span>}
                              </span>
                            ))}
                          </span>
                        ) : fila ? <EstadoChip label={estadoSinPadron(fila).texto} tone={estadoSinPadron(fila).tono} /> : <EstadoChip label="Sin padrón" tone="warn" />}
                      </td>
                      <td className="is-num">{fila?.personas == null ? "—" : fmt(fila.personas)}</td>
                      <td>
                        <span className="acr-in-canales">
                          <b className="acr-av-num">{fmt(fila?.encuestas.length ?? 0)}</b>
                          {(fila?.canales ?? []).map((canal) => <span key={canal} className="acr-av-chip">{canal}</span>)}
                          {fila?.barridos.length ? <EstadoChip label="Barrido" tone="info" /> : null}
                        </span>
                      </td>
                      <td>
                        {/* ADR 0161 §3: los canales se declaran en Material de campo; aquí se leen. */}
                        <CanalesDelPublico publico={borrador.actor} id={borrador.key} canales={borrador.canales} compacto />
                      </td>
                      <td className="is-num">{fila ? fmt(fila.variables.length) : "—"}</td>
                      <td>
                        <button
                          type="button"
                          className="acr-av-icono"
                          onClick={() => elenco.quitar(borrador.key)}
                          disabled={elenco.guardando}
                          aria-label={`Quitar ${borrador.actor || "este público"}`}
                          title={fuentes ? "Quitarlo del elenco no borra sus fuentes; vuelve a aparecer mientras las tenga." : "Quitar del elenco"}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!elenco.borradores.length ? <div className="acr-pr-cola-vacia" data-vacio><Alert kind="info">El estudio todavía no declara sus públicos. Agrega el primero.</Alert></div> : null}
          </div>
        </section>
        {/* Con un solo canal la matriz es una columna de «1 fuente»: lo dice ya la tabla (K1). */}
        {canales.length > 1 || !canales.length ? <section className="acr-av-panel acr-in-matriz-panel" aria-label="Canales de entrada por público">
          <header className="acr-av-panel-cabecera"><h3>Canales de entrada por público</h3></header>
          {canales.length ? (
            <div className="acr-in-matriz-marco">
              <table className="acr-in-matriz">
                <thead>
                  <tr>
                    <th scope="col"><span className="acr-in-oculto">Público</span></th>
                    {canales.map((canal) => <th key={canal} scope="col">{canal}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((fila) => (
                    <tr key={fila.publico}>
                      <th scope="row">{fila.publico}</th>
                      {canales.map((canal) => {
                        const valor = celda(fila, canal);
                        return (
                          <td key={canal}>
                            {valor.fuentes ? (
                              <span className="acr-in-celda" title={valor.servicios.join(", ")}>{`${fmt(valor.fuentes)} ${valor.fuentes === 1 ? "fuente" : "fuentes"}`}</span>
                            ) : <span className="acr-in-celda is-vacia" aria-label="Sin fuente" />}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <div className="acr-ct-cuerpo"><Alert kind="info">Ningún público tiene encuestas conectadas todavía.</Alert></div>}
        </section> : null}
      </div>
      {enPanel ? (
        <PanelDelPadron
          fila={enPanel}
          llave={llave}
          elegido={Boolean(elegida)}
          onCerrar={() => escribirFoco(null, { panel: null })}
          canalesPorRonda={borradorEnPanel ? (
            <CanalesDelPublico
              key={borradorEnPanel.key}
              publico={borradorEnPanel.actor}
              id={borradorEnPanel.key}
              canales={borradorEnPanel.canales}
            />
          ) : null}
        />
      ) : null}
    </div>
  );
}
