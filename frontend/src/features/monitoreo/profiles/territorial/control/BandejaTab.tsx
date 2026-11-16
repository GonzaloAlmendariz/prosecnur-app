import { memo, useMemo, useState } from "react";
import { Ban, Inbox, X } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialPhase } from "../../../../../api/client";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import {
  casoEnFoco,
  claveDeCaso,
  construirBandeja,
  filtrarBandeja,
  focoDeBandeja,
  leerFocoDeBandeja,
  type AnulacionesDeBandeja,
  type CasoDeBandeja,
  type ModeloBandeja,
  type MotivoDeBandeja,
  type UmpIncompleta,
  CAUSA_SIN_MEDIR,
  SIN_MEDIR,
} from "./bandejaModel";
import { DialogoDeAnulacion, PANEL_ANULAR } from "./DialogoDeAnulacion";
import { DistanciaDelCaso } from "./DistanciaDelCaso";
import { PANEL_CASO, useFichaDelCaso } from "./useFichaDelCaso";
import { indiceDeManzanas, type IndiceDeManzanas } from "./gpsJornadaModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { DialogoDeManzanaEnUso, PANEL_MANZANA } from "../avance/DialogoDeManzanaEnUso";
import { focoDeAccion, fraseDeConsulta, leerFocoDeAccion } from "../avance/manzanaEnUsoModelo";
import "./bandeja.css";
import "../avance/manzanaEnUso.css";
import { PulsoButton } from "../../../../../components/PulsoButton";

type Vista = "bandeja" | "umps" | "manzanas" | "anulados";

/** El nombre entero de la columna, el mismo del inspector; el encabezado dice "Distancia". */
const COLUMNA_DISTANCIA = "Distancia a la manzana de su UMP";

/**
 * Control › Bandeja (territorial.md §3.6): filtros por motivo y distrito a la
 * izquierda (el motivo viaja en `foco`: `…&pestana=bandeja&foco=gps-lejos`),
 * la tabla de casos al centro y el inspector del caso a la derecha, que sigue
 * al caso de `foco` con el panel de la ficha (`panel=caso&foco=55d44a44`, o
 * `foco=gps-lejos:55d44a44` con el filtro puesto: `leerFocoDeBandeja`), con el
 * esquema de distancia a su manzana y "Anular caso" (P2, `panel=anular`). Un
 * enlace viejo sin panel (`foco=55d44a44`) abre la ficha y se reescribe.
 *
 * «Aprobar observación» no se dibuja: la config guarda las aprobaciones, pero
 * el motor no las aplica (ver el plan, T4).
 */
function BandejaTabImpl({
  consultas,
  avance = null,
  phase,
  onStateChange,
  onRecargar,
}: {
  consultas: MonitoreoTerritorialDashboard | null;
  /** Solo para nombrar la manzana más cercana por su UMP: el corte de Avance trae todas las manzanas de la muestra. */
  avance?: MonitoreoTerritorialDashboard | null;
  phase: MonitoreoTerritorialPhase;
  onStateChange?: (state: MonitoreoState) => void;
  onRecargar?: () => Promise<void> | void;
}) {
  const modelo = useMemo(() => construirBandeja(consultas), [consultas]);
  const indice = useMemo(() => new Map([...indiceDeManzanas(consultas), ...indiceDeManzanas(avance)]), [avance, consultas]);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const enFoco = leerFocoDeBandeja(foco);
  const motivo = enFoco.motivo;
  const [distrito, setDistrito] = useState<string | null>(null);
  const [vista, setVista] = useState<Vista>("bandeja");
  const anular = usePanelDireccionable(PANEL_ANULAR);
  const panelManzana = usePanelDireccionable(PANEL_MANZANA);
  const accionDeManzana = panelManzana.abierto ? leerFocoDeAccion(foco) : null;
  const consultaElegida = accionDeManzana ? modelo.consultasDeManzana.find((item) => item.umpId === accionDeManzana.umpId) ?? null : null;
  const filas = useMemo(() => filtrarBandeja(modelo.casos, motivo, distrito), [distrito, modelo.casos, motivo]);
  // La ficha sigue al caso de la dirección: abre con `foco=55d44a44` y cambia con él.
  const elegido = casoEnFoco(filas, enFoco.caso);
  // La ficha es el panel `caso` (`panel=caso&foco=55d44a44`): al salir de la pestaña se cierra con su foco.
  const ficha = useFichaDelCaso({ foco, hayCaso: elegido != null, otroPanelAbierto: anular.abierto || panelManzana.abierto, escribirFoco });
  const elegir = (caso: CasoDeBandeja | null) => escribirFoco(focoDeBandeja(motivo, caso ? claveDeCaso(caso) : null), { panel: caso ? PANEL_CASO.id : null });
  // Otro filtro conserva la ficha si su caso sigue en la lista; si no, la cierra también en la dirección.
  const filtrar = (nuevoMotivo: MotivoDeBandeja | null, nuevoDistrito: string | null) => {
    const sigue = elegido && filtrarBandeja([elegido], nuevoMotivo, nuevoDistrito).length ? claveDeCaso(elegido) : null;
    setDistrito(nuevoDistrito);
    escribirFoco(focoDeBandeja(nuevoMotivo, sigue), { panel: sigue ? PANEL_CASO.id : null });
  };
  const pedido = useMemo(
    () => (elegido?.responseId ? { alcance: "caso" as const, responseId: elegido.responseId, rotulo: `Caso ${elegido.responseId.slice(0, 8)}, UMP ${elegido.ump}` } : null),
    [elegido],
  );

  if (!modelo.disponible) {
    return (
      <section className="mon-ban mon-ban--vacio" data-audit-ready="vacio:sin-bandeja" aria-label="Bandeja">
        <div className="mon-ban-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Inbox size={18} />}
            titulo="La bandeja se está preparando"
            descripcion="Los casos por revisar llegan con el corte de Consultas."
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className={`mon-ban${elegido ? " con-inspector" : ""}`}
      aria-label="Bandeja"
      data-audit-ready="monitoreo-territorial-control-bandeja"
      data-qa-geometry-group="territorial-bandeja"
      data-qa-geometry-contract="intrinsic"
    >
      <aside className="mon-ban-panel mon-ban-filtros" aria-label="Filtros de la bandeja" data-qa-geometry-member="filtros" data-qa-geometry-group="territorial-bandeja-filtros" data-qa-geometry-contract="intrinsic">
        <h3 className="mon-ban-subtitulo">Motivo principal</h3>
        <ul className="mon-ban-lista-filtros">
          <li>
            <button type="button" aria-pressed={!motivo} onClick={() => filtrar(null, distrito)}>
              <span>Todos</span><b>{fmt(modelo.casos.length)}</b>
            </button>
          </li>
          {modelo.filtros.map((filtro) => (
            <li key={filtro.clave}>
              <button type="button" aria-pressed={motivo === filtro.clave} onClick={() => filtrar(motivo === filtro.clave ? null : filtro.clave, distrito)}>
                <span>{filtro.rotulo}</span><b>{fmt(filtro.casos)}</b>
              </button>
            </li>
          ))}
        </ul>
        <h3 className="mon-ban-subtitulo">Distrito</h3>
        <ul className="mon-ban-lista-filtros">
          <li>
            <button type="button" aria-pressed={!distrito} onClick={() => filtrar(motivo, null)}>
              <span>Todos</span><b>{fmt(modelo.casos.length)}</b>
            </button>
          </li>
          {modelo.distritos.map((item) => (
            <li key={item.distrito}>
              <button type="button" aria-pressed={distrito === item.distrito} onClick={() => filtrar(motivo, distrito === item.distrito ? null : item.distrito)}>
                <span>{item.distrito}</span><b>{fmt(item.casos)}</b>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="mon-ban-panel mon-ban-tabla-panel" aria-labelledby="mon-ban-titulo" data-qa-geometry-member="tabla">
        <header className="mon-ban-cabecera">
          <RotuloDePestana />
          <h3 id="mon-ban-titulo" className="pulso-sr-only">Casos de la bandeja</h3>
          <span className="mon-ban-segmentado" role="group" aria-label="Qué casos ver">
            <button type="button" aria-pressed={vista === "bandeja"} className={vista === "bandeja" ? "is-active" : ""} onClick={() => setVista("bandeja")}>
              Casos en observación <b>{fmt(modelo.casosEnObservacion)}</b>
            </button>
            <button type="button" aria-pressed={vista === "umps"} className={vista === "umps" ? "is-active" : ""} onClick={() => setVista("umps")}>
              UMP iniciadas incompletas <b>{fmt(modelo.umpsIncompletas.length)}</b>
            </button>
            {modelo.consultasDeManzana.length ? (
              <button type="button" aria-pressed={vista === "manzanas"} className={vista === "manzanas" ? "is-active" : ""} onClick={() => setVista("manzanas")}>
                Manzana por decidir <b>{fmt(modelo.consultasDeManzana.length)}</b>
              </button>
            ) : null}
            <button type="button" aria-pressed={vista === "anulados"} className={vista === "anulados" ? "is-active" : ""} onClick={() => setVista("anulados")}>
              Anulados <b>{fmt(modelo.anulaciones.respuestas)}</b>
            </button>
          </span>
          {vista === "bandeja" && (motivo || distrito) ? (
            <span className="mon-ban-base">{fmt(filas.length)} de {fmt(modelo.casos.length)} con el filtro</span>
          ) : vista === "bandeja" && modelo.casos.length < modelo.casosEnObservacion ? (
            <span className="mon-ban-base">Se listan {fmt(modelo.casos.length)} de {fmt(modelo.casosEnObservacion)}</span>
          ) : null}
        </header>
        <div className="mon-ban-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Casos, con desplazamiento">
          {vista === "anulados" ? (
            <TablaDeAnulados anulaciones={modelo.anulaciones} />
          ) : vista === "umps" ? (
            <TablaDeUmps umps={modelo.umpsIncompletas} />
          ) : vista === "manzanas" ? (
            <TablaDeConsultasDeManzana
              consultas={modelo.consultasDeManzana}
              onDecidir={(umpId) => escribirFoco(focoDeAccion("decidir", umpId), { panel: PANEL_MANZANA.id })}
            />
          ) : filas.length ? (
            <table className="mon-ban-tabla is-casos">
              <colgroup>
                <col className="is-caso" />
                <col className="is-dia" />
                <col className="is-distrito" />
                <col className="is-ump" />
                <col className="is-aplicador" />
                <col className="is-motivo" />
                <col className="is-distancia" />
                <col className="is-duracion" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Caso</th>
                  <th scope="col">Día</th>
                  <th scope="col" className="is-distrito">Distrito</th>
                  <th scope="col">UMP</th>
                  <th scope="col">Encuestador</th>
                  <th scope="col">Motivo</th>
                  <th scope="col" className="is-num" title={COLUMNA_DISTANCIA} aria-label={COLUMNA_DISTANCIA}>Distancia</th>
                  <th scope="col" className="is-num">Duración</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((caso) => (
                  <tr key={caso.id} className={elegido?.id === caso.id ? "is-elegido" : ""} title={caso.distrito}>
                    <th scope="row">
                      <button type="button" aria-pressed={elegido?.id === caso.id} aria-label={`Caso ${caso.etiqueta}: ${caso.rotuloDeMotivo}`} onClick={() => elegir(elegido?.id === caso.id ? null : caso)}>
                        {caso.etiqueta}
                      </button>
                    </th>
                    <td className="is-dia"><span>{caso.dia}</span>{caso.hora ? <> <span>{caso.hora}</span></> : null}</td>
                    <td className="is-distrito" title={caso.distrito}><span className="mon-ban-recorte">{caso.distrito}</span></td>
                    <td>{caso.ump || "—"}</td>
                    <td className="is-aplicador" title={caso.aplicador}>{caso.aplicador}</td>
                    <td title={caso.rotuloDeMotivo}><span className="mon-ban-recorte">{caso.rotuloDeMotivo}</span></td>
                    <td className="is-num" title={caso.distancia === SIN_MEDIR ? CAUSA_SIN_MEDIR : undefined}>{caso.distancia}</td>
                    <td className="is-num">{caso.duracion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mon-ban-sin-casos">Sin casos en esta cola.</p>
          )}
        </div>
      </section>

      {elegido && vista === "bandeja" ? (
        <InspectorDeCaso caso={elegido} version={consultas?.generated_at ?? ""} indice={indice} panel={ficha.props} onCerrar={() => elegir(null)} onAnular={pedido ? anular.abrir : null} />
      ) : null}

      {panelManzana.abierto && accionDeManzana && consultaElegida ? (
        <DialogoDeManzanaEnUso
          clave={accionDeManzana.clave}
          umpId={accionDeManzana.umpId}
          rotulo={`UMP ${consultaElegida.umpRotulo}, ${consultaElegida.distritoRotulo}`}
          uso={null}
          opciones={consultaElegida.opciones}
          detalle={fraseDeConsulta(consultaElegida.enUsoTipo, consultaElegida.casosFueraDeUso)}
          fase={phase}
          panel={panelManzana.props}
          onCerrar={() => escribirFoco(null, { panel: null })}
          onHecho={async () => { await onRecargar?.(); }}
        />
      ) : null}

      {anular.abierto && pedido ? (
        <DialogoDeAnulacion pedido={pedido} phase={phase} panel={anular.props} onCerrar={anular.cerrar} onAplicada={(state) => onStateChange?.(state)} />
      ) : null}
    </section>
  );
}

function casos(n: number): string {
  return `${fmt(n)} ${n === 1 ? "caso" : "casos"}`;
}

/** Las respuestas anuladas por alcance: la producción entera de un encuestador y los casos uno a uno. */
function TablaDeAnulados({ anulaciones }: { anulaciones: AnulacionesDeBandeja }) {
  const aplicadores = anulaciones.produccion.length;
  return (
    <div data-qa-geometry-group="territorial-bandeja-anulados" data-qa-geometry-contract="intrinsic">
      {aplicadores || anulaciones.casosPorProduccion ? (
        <section aria-labelledby="mon-ban-anulados-produccion" data-qa-geometry-member="produccion">
          <p className="mon-ban-sin-casos" id="mon-ban-anulados-produccion">
            {fmt(aplicadores)} {aplicadores === 1 ? "encuestador con la producción anulada" : "encuestadores con la producción anulada"} ({casos(anulaciones.casosPorProduccion)})
          </p>
          {aplicadores ? (
            <table className="mon-ban-tabla" aria-labelledby="mon-ban-anulados-produccion">
              <thead>
                <tr>
                  <th scope="col">Encuestador</th>
                  <th scope="col">Anulado el</th>
                  <th scope="col">Motivo</th>
                  <th scope="col" className="is-num">Casos</th>
                </tr>
              </thead>
              <tbody>
                {anulaciones.produccion.map((item) => (
                  <tr key={item.id}>
                    <th scope="row">{item.aplicador || "Sin encuestador"}</th>
                    <td>{item.dia || "—"}</td>
                    <td>{item.motivo || "—"}</td>
                    <td className="is-num">{item.casos == null ? "—" : fmt(item.casos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>
      ) : null}
      <section aria-labelledby="mon-ban-anulados-casos" data-qa-geometry-member="uno-a-uno">
      <p className="mon-ban-sin-casos" id="mon-ban-anulados-casos">{casos(anulaciones.casosUnoAUno)} {anulaciones.casosUnoAUno === 1 ? "anulado uno a uno" : "anulados uno a uno"}</p>
      {anulaciones.casos.length ? (
        <table className="mon-ban-tabla" aria-labelledby="mon-ban-anulados-casos">
          <thead>
            <tr>
              <th scope="col">Caso</th>
              <th scope="col">Anulado el</th>
              <th scope="col">Motivo</th>
            </tr>
          </thead>
          <tbody>
            {anulaciones.casos.map((item) => (
              <tr key={item.id}>
                <th scope="row">{item.rotulo}</th>
                <td>{item.dia || "—"}</td>
                <td>{item.motivo || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      </section>
    </div>
  );
}

/** ADR 0149 §4: UMP con casos en la titular y en su reemplazo; coordinación decide qué hacer con los de la otra. */
function TablaDeConsultasDeManzana({
  consultas,
  onDecidir,
}: {
  consultas: ModeloBandeja["consultasDeManzana"];
  onDecidir: (umpId: string) => void;
}) {
  return (
    <table className="mon-ban-tabla">
      <thead>
        <tr>
          <th scope="col">UMP</th>
          <th scope="col">Distrito</th>
          <th scope="col">En uso</th>
          <th scope="col" className="is-num">Casos en uso</th>
          <th scope="col" className="is-num">Casos en la otra</th>
          <th scope="col">Coordinación</th>
        </tr>
      </thead>
      <tbody>
        {consultas.map((item) => (
          <tr key={item.id}>
            <th scope="row">{item.umpRotulo || "Sin UMP"}</th>
            <td>{item.distritoRotulo}</td>
            <td>{item.enUsoTipo === "reemplazo" ? "Reemplazo" : "Titular"}</td>
            <td className="is-num">{fmt(item.casosEnUso)}</td>
            <td className="is-num">{fmt(item.casosFueraDeUso)}</td>
            <td>
              <button type="button" data-estilo-propio className="mon-mzu-accion is-pendiente" aria-label={`Decidir los casos de la otra manzana, UMP ${item.umpRotulo}`} onClick={() => onDecidir(item.umpId)}>
                Decidir los casos de la otra manzana
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Las UMP que empezaron y siguen bajo su meta: no son casos, van aparte. */
function TablaDeUmps({ umps }: { umps: readonly UmpIncompleta[] }) {
  if (!umps.length) return <p className="mon-ban-sin-casos">Ninguna UMP iniciada quedó incompleta.</p>;
  return (
    <table className="mon-ban-tabla">
      <thead>
        <tr>
          <th scope="col">UMP</th>
          <th scope="col">Distrito</th>
          <th scope="col">Encuestador</th>
          <th scope="col" className="is-num">Cuentan</th>
          <th scope="col" className="is-num">Meta</th>
        </tr>
      </thead>
      <tbody>
        {umps.map((item) => (
          <tr key={item.id}>
            <th scope="row">{item.ump || "—"}</th>
            <td>{item.distrito}</td>
            <td>{item.aplicador || "—"}</td>
            <td className="is-num">{fmt(item.validas)}</td>
            <td className="is-num">{item.meta == null ? "—" : fmt(item.meta)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function InspectorDeCaso({
  caso,
  version,
  indice,
  panel,
  onCerrar,
  onAnular,
}: {
  caso: CasoDeBandeja;
  version: string;
  indice: IndiceDeManzanas;
  panel: { "data-pulso-panel": string };
  onCerrar: () => void;
  onAnular: (() => void) | null;
}) {
  return (
    <aside className="mon-ban-panel mon-ban-inspector" aria-labelledby="mon-ban-inspector-titulo" data-qa-geometry-member="inspector" {...panel}>
      <header className="mon-ban-inspector-cabecera">
        <div>
          <h3 id="mon-ban-inspector-titulo">Caso {caso.etiqueta}</h3>
          <span className="mon-ban-base">{caso.distrito}, UMP {caso.ump || "—"}{caso.manzana ? `, manzana ${caso.manzana}` : ""}</span>
          <span className="mon-ban-base">{caso.aplicador}, {caso.dia} a las {caso.hora}</span>
        </div>
        <button type="button" className="mon-ban-cerrar" aria-label="Cerrar el caso" onClick={onCerrar}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      {caso.responseId ? (
        <section aria-labelledby="mon-ban-inspector-gps">
          <h4 id="mon-ban-inspector-gps" className="mon-ban-subtitulo">GPS del caso</h4>
          {!caso.conGps ? (
            <p className="mon-ban-base">El caso no trae GPS.</p>
          ) : (
            <DistanciaDelCaso ump={caso.ump} responseId={caso.responseId} version={version} metrosDeLaBandeja={caso.distanciaM} indice={indice} />
          )}
        </section>
      ) : null}
      <section aria-label="Señales del caso">
        <h4 className="mon-ban-subtitulo">{caso.senales.length > 1 ? "Señales" : "Señal"}</h4>
        {caso.senales.map((senal) => <p key={senal} className="mon-ban-senal">{senal}</p>)}
        {caso.duracion !== "—" ? <p className="mon-ban-base">Duración {caso.duracion}</p> : null}
      </section>
      <footer className="mon-ban-pie">
        {onAnular ? (
          <PulsoButton variant="danger" size="sm" onClick={onAnular}><Ban size={14} aria-hidden="true" />Anular caso</PulsoButton>
        ) : (
          <p className="mon-ban-base" title="Sin identificador de respuesta no se puede anular desde aquí">Sin identificador de respuesta</p>
        )}
      </footer>
    </aside>
  );
}

export const BandejaTab = memo(BandejaTabImpl);
