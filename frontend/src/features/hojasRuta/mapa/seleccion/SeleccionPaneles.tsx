import { RutaDeslizable } from "./RutaDeslizable";
import { MapaManzana } from "../manzanas/MapaManzana";
import "../manzanas/fichaManzana.css";
import type { PiezaManzana, PiezaVia } from "../lienzo/piezas";
import { rotuloManzana, rotuloZona } from "../territorio/resumenDistrito";
import { ResumenSeleccion } from "./ResumenSeleccion";
import { useEffect, useRef, type ReactNode } from "react";
import { CabeceraCiudad, gruposPorCiudad } from "../territorio/gruposPorCiudad";
import { AvisosDelMotor } from "../AvisosDelMotor";
import { cuotasDescuadradas } from "../filtroDeAvisos";
import { ChevronUp, ChevronDown, X, ListChecks, Inbox, Search } from "../../../../vendor/lucide-react";
import { InspectorCabecera } from "../InspectorCabecera";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { Panel } from "../../../../components/Panel";
import { ATRIBUTOS_INERTES, alTerminarLaSalida, useSalidaRetenida } from "../../../../components/salidaDeModal";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import type { QuotaPlan, SelectedBlock } from "../../../../api/hojasRuta";
import { codigoDeUmp, type RevisionMarco } from "../../seleccion/revisionMarco";
import { nombreDistrito } from "../nombres";
import { useLienzoHojasRuta } from "../store";
import { tonoCss } from "../lienzo/tonos";
import { useSeleccionDireccion, type CajonSeleccion } from "./useSeleccionDireccion";
import { Link } from "react-router-dom";
import { accionDeObservacion, accionesSinRepetir, type AccionObservacion } from "./accionesRevision";
import { HREF_CAMPANA_TERRITORIAL } from "./SalidasPanel";
import { porRevisar, reemplazosDe, type EstadoRuta, type GrupoRutas } from "./rutas";
import { ordenNse, TEXTO_MARCO_SIN_CARGAR, type NseDeBloque } from "./nseDeManzana";

type LectorNse = (bloque: SelectedBlock) => NseDeBloque;

import { EstadoVacio } from "../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../components/EstadoChip";
import "./cajonSalida.css";
/**
 * Selección en la página del lienzo (U9). La estructura son las rutas por
 * distrito con "por revisar"; el inspector es la ficha de la UMP enfocada con
 * sus reemplazos en orden o, sin foco, la revisión contra el marco; las tablas
 * completas viven en un cajón bajo el mapa.
 */

const fmt = (n: number) => new Intl.NumberFormat("es-PE").format(Math.round(Number(n) || 0));
const ETIQUETA: Record<EstadoRuta, string> = { error: "A corregir", aviso: "A revisar", info: "Para saber", ok: "Sin observaciones" };
/** Sin lector (el marco aún no se pasó) no se inventa un nivel: se dice que falta cruzarlo. */
const SIN_LECTOR: LectorNse = () => ({ nivel: null, texto: TEXTO_MARCO_SIN_CARGAR, cruce: "marco-sin-cargar" });
const rango = (b: SelectedBlock) => (Number(b.rango_inicio) > 0 && Number(b.rango_fin) >= Number(b.rango_inicio) ? `${fmt(Number(b.rango_inicio))} a ${fmt(Number(b.rango_fin))}` : `${fmt(b.entrevistas)}`);

type EstructuraProps = { grupos: readonly GrupoRutas[]; total: number; observadas: number   /** Orden de confirmación de los distritos: el punto de cada grupo lleva su tono del mapa (B57). */
  confirmados?: readonly string[];
  /** Los reemplazos de cada titular, para deslizarlos detrás de su fila. */
  reemplazos?: readonly SelectedBlock[];
};

const FILTRO_RUTAS = [["todas", "Todas"], ["revisar", "Por revisar"]] as const;

export function SeleccionEstructura({ grupos, total, observadas, confirmados = [], reemplazos = [] }: EstructuraProps) {
  const { soloPorRevisar, setSoloPorRevisar, busquedaUmp, setBusquedaUmp, setManzanaEnfocada } = useLienzoHojasRuta();
  const { umpEnfocada, setUmpEnfocada } = useSeleccionDireccion();
  const visibles = grupos.reduce((a, g) => a + g.filas.length, 0);
  // La ruta enfocada desde el mapa, un enlace o el teclado se trae a la vista en la lista: abrir la UMP 71 dejaba la
  // lista arriba, en Ate, y la fila marcada fuera de pantalla.
  const catalogo = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!umpEnfocada) return;
    const fila = catalogo.current?.querySelector<HTMLElement>(`[data-ruta="${umpEnfocada}"]`);
    fila?.scrollIntoView?.({ block: "nearest" });
  }, [umpEnfocada, grupos]);
  return (
    <>
      <div className="hr-mapa-cab hr-mapa-cab--pila">
        <div className="hr-mapa-cab-titulo">
          <h2>Rutas</h2>
          <small>{visibles === total ? `${fmt(total)} titulares` : `${fmt(visibles)} de ${fmt(total)}`}</small>
        </div>
        <input className="hr-mapa-buscar" type="search" aria-label="Buscar ruta" placeholder="UMP, zona o manzana" value={busquedaUmp} onChange={(e) => setBusquedaUmp(e.target.value)} />
        <GlidingRadioGroup value={soloPorRevisar ? "revisar" : "todas"} options={FILTRO_RUTAS} getOptionValue={(o) => o[0]} onValueChange={(v) => setSoloPorRevisar(v === "revisar")} className="hr-muestra-opciones" aria-label="Filtro de rutas">
          {(o) => <span>{o[0] === "revisar" ? `${o[1]}, ${fmt(observadas)}` : `${o[1]}, ${fmt(total)}`}</span>}
        </GlidingRadioGroup>
      </div>
      <div className="hr-mapa-catalogo" ref={catalogo} data-qa-geometry-group="hojas-ruta/rutas-por-distrito" data-qa-geometry-contract="intrinsic">
        {/* Con varias ciudades, sus distritos van bajo la cabecera de la ciudad (diseño nacional, 10 nov 2026). */}
        {gruposPorCiudad(grupos, (g) => g.ubigeo, confirmados).flatMap((c, _, todas) => [
          todas.length > 1 ? <CabeceraCiudad key={`ciudad-${c.codigo}`} como="div" nombre={c.nombre} resumen={`${fmt(c.items.reduce((a, g) => a + g.filas.length, 0))} rutas`} /> : null,
          ...c.items.map((g) => (
          <section key={g.ubigeo} aria-label={nombreDistrito(g.distrito)} data-qa-geometry-member="">
            <h3>
              <span className="hr-sel-grupo-nombre">
                <i style={{ background: tonoCss(confirmados.indexOf(g.ubigeo)) }} aria-hidden="true" />
                {nombreDistrito(g.distrito)}
              </span>
              <span>{fmt(g.filas.length)}</span>
            </h3>
            <ul className="hr-sel-rutas" data-qa-geometry-group={`hojas-ruta/rutas-${g.ubigeo}`} data-qa-geometry-contract="equal">
              {g.filas.map((f) => (
                <li key={f.id}>
                  <RutaDeslizable
                    reemplazos={reemplazosDe(f.id, reemplazos)}
                    onReemplazo={(rm) => { setUmpEnfocada(null); setManzanaEnfocada(String(rm.id_manzana)); }}
                    titular={<button
                    type="button"
                    aria-pressed={f.id === umpEnfocada}
                    data-ruta={f.id}
                    data-estado={f.estado}
                    aria-label={`${f.codigo}, zona ${rotuloZona(f.zona)}, manzana ${rotuloManzana(f.id, f.zona)}, ${fmt(f.viviendas)} viviendas${porRevisar(f.estado) ? `, ${ETIQUETA[f.estado]}` : ""}`}
                    title={porRevisar(f.estado) ? ETIQUETA[f.estado] : undefined}
                    onClick={() => setUmpEnfocada(f.id === umpEnfocada ? null : f.id)}
                  >
                    <span className="hr-sel-num" aria-hidden="true">{f.numero || "–"}</span>
                    <span className="hr-sel-copia">
                      <strong><span className="hr-sel-largo">Manzana</span><span className="hr-sel-corto" aria-hidden="true">Mz</span> {rotuloManzana(f.id, f.zona)}</strong>
                      <small>
                        <span className="hr-sel-pips" aria-hidden="true">{Array.from({ length: Math.min(f.reemplazos, 6) }, (_, i) => <i key={i} />)}</span>
                        <span className="hr-sel-zona" title={`Zona ${rotuloZona(f.zona)}, ${f.reemplazos === 1 ? "1 reemplazo" : `${f.reemplazos} reemplazos`}`}>Zona {rotuloZona(f.zona)}, {f.reemplazos === 1 ? "1 reemplazo" : `${f.reemplazos} reemplazos`}</span>
                      </small>
                    </span>
                    <span className="hr-sel-cifra"><b>{fmt(f.viviendas)}</b><small>viviendas</small></span>
                  </button>}
                  />
                </li>
              ))}
            </ul>
          </section>
          )),
        ])}
        {!grupos.length ? (
          total ? (
            <EstadoVacio icono={<Search size={16} />} titulo={soloPorRevisar ? "Ninguna ruta por revisar" : `Ninguna ruta coincide con "${busquedaUmp}"`} />
          ) : (
            <EstadoVacio icono={<Inbox size={16} />} titulo="Todavía no hay selección" descripcion="Selecciona las manzanas en la sección Manzanas." />
          )
        ) : null}
      </div>
    </>
  );
}

type InspectorProps = {
  titular: SelectedBlock | null;
  estado: EstadoRuta;
  reemplazos: readonly SelectedBlock[];
  revision: RevisionMarco;
  totales: { titulares: number; reemplazos: number; entrevistas: number };
  /** Ir a la ruta anterior (−1) o siguiente (1) de la lista visible. */
  onVecina: (paso: 1 | -1) => void;
  /** El disparador de la entrega (sideover `?panel=salidas`); va en el pie de las dos vistas. */
  salidas?: ReactNode;
  /** P5: el plan de cuotas de la muestra, para sus avisos y si no cuadra con el N. */
  cuotas?: QuotaPlan | null;
  /** ¿La muestra ya se envió a Material? Entonces la ficha enlaza su hoja allá. */
  enviada?: boolean;
  /** Rutas por revisar: el número de la barra y de la lista (F15). */
  rutasPorRevisar?: number;
  /** Mínimo de viviendas del marco elegible declarado; null sin marco (decide la acción de cada observación, F23). */
  minimoMarco?: number | null;
  /** NSE de la manzana del marco cruzada por id_manzana (Z8). */
  nseDe?: LectorNse;
  /** Las rutas por distrito, para el resumen antes de campo. */
  grupos?: readonly GrupoRutas[];
  /** Las manzanas del mapa de un distrito, para el mapa propio de la ficha de la ruta. */
  manzanasDe?: (ubigeo: string) => readonly PiezaManzana[];
  /** Las calles de un distrito, para el mapa propio de la ruta. */
  viasDe?: (ubigeo: string) => readonly PiezaVia[];
};

export function SeleccionInspector({ titular, estado, reemplazos, revision, totales, onVecina, salidas, cuotas = null, enviada = false, rutasPorRevisar, minimoMarco = null, nseDe = SIN_LECTOR, grupos = [], manzanasDe, viasDe }: InspectorProps) {
  const { setUmpEnfocada, setCajon } = useSeleccionDireccion();
  if (titular) {
    const suyos = reemplazosDe(titular.id_manzana, reemplazos);
    const observaciones = revision.grupos.filter((g) => g.umps.some((u) => u.idManzana === titular.id_manzana || suyos.some((r) => r.id_manzana === u.idManzana)));
    return (
      <>
        <InspectorCabecera
          marca={codigoDeUmp(titular).replace(/^UMP\s*/, "")}
          estado={estado === "error" ? "error" : estado === "aviso" ? "aviso" : "ok"}
          sobre={`${nombreDistrito(titular.distrito)}, zona ${rotuloZona(String(titular.zona))}`}
          titulo={`Manzana ${rotuloManzana(String(titular.id_manzana), String(titular.zona))}`}
          derecha={
            <>
              <span className="hr-ins-pasos">
                <button type="button" aria-label="Ruta anterior" onClick={() => onVecina(-1)}><ChevronUp size={14} /></button>
                <button type="button" aria-label="Ruta siguiente" onClick={() => onVecina(1)}><ChevronDown size={14} /></button>
              </span>
              <PulsoButton variant="icon" size="sm" aria-label="Cerrar la ficha" onClick={() => setUmpEnfocada(null)}><X size={14} /></PulsoButton>
            </>
          }
        />
        <div className="hr-mapa-ins-cuerpo">
          <EstadoChip label={ETIQUETA[estado]} tone={estado === "error" ? "danger" : estado === "aviso" ? "warn" : estado === "info" ? "info" : "success"} />
          <div className="hr-mapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-ruta" data-qa-geometry-contract="equal">
            <div><small>Viviendas</small><strong data-tono={titular.viviendas === 0 ? "error" : titular.viviendas <= titular.entrevistas ? "aviso" : undefined}>{fmt(titular.viviendas)}</strong></div>
            <div><small>Entrevistas</small><strong>{fmt(titular.entrevistas)}</strong></div>
            {/* F30: con salto 1 la ficha impresa dice "deshabilitada" (se visita cada vivienda); el inspector habla igual. */}
            <div><small>Salto</small><strong>{Number(titular.salto_operativo ?? titular.constante_salto ?? 0) > 1 ? `1 de ${titular.salto_operativo ?? titular.constante_salto}` : "Sin salto"}</strong></div>
          </div>
          <OcupacionRuta viviendas={titular.viviendas} visitas={titular.visitas_esperadas ?? titular.entrevistas} />
          <MapaDeLaRuta titular={titular} manzanasDe={manzanasDe} viasDe={viasDe} />
          <dl className="hr-mapa-filas">
            <div><dt>Código INEI</dt><dd>{titular.id_manzana}</dd></div>
            <div><dt>NSE</dt><dd>{nseDe(titular).texto}</dd></div>
            <div><dt>Encuestas</dt><dd>{rango(titular)}</dd></div>
            {titular.esquina_inicio ? <div><dt>Esquina inicial</dt><dd>{titular.esquina_inicio}</dd></div> : null}
          </dl>
          {observaciones.map((g) => {
            // La ficha dice qué falla y también dónde se arregla (el mismo destino que el panel general), sin repetir su texto.
            const accion = accionDeObservacion(g.tipo, minimoMarco, titular.metodo);
            return (
              <div key={g.tipo} className={g.tono === "info" ? "hr-mapa-nota" : "hr-mapa-aviso"}>
                <p><b>{g.titulo}.</b> {g.detalle}</p>
                <AccionDelGrupo accion={accion && { ...accion, texto: "" }} />
              </div>
            );
          })}
          {/* ADR 0118 F3: la hoja grande y su impresión viven en Material de campo (módulo encargado). */}
          {enviada ? (
            <Link className="hr-entrega-enlace" to={`${HREF_CAMPANA_TERRITORIAL}&panel=hoja&foco=${encodeURIComponent(titular.id_manzana)}`}>
              Ver la hoja en Material de campo
            </Link>
          ) : (
            <p className="hr-mapa-nota">La hoja de esta ruta se ve e imprime en Material de campo, después de enviar la muestra desde "Entrega".</p>
          )}
          {/* Checklist I1: el avance de campo vive en Monitoreo (D2); la UMP es la misma llave en los dos módulos. */}
          {titular.hoja_num ? (
            <Link className="hr-entrega-enlace" to={`/monitoreo?modo=territorial&seccion=avance&pestana=mapa&panel=ump&foco=${titular.hoja_num}`}>
              Ver su avance en Monitoreo
            </Link>
          ) : null}
          <section className="hr-muestra-grupo" aria-label="Reemplazos en orden">
            <h3>Reemplazos en orden</h3>
            {suyos.length ? (
              <>
                <p className="hr-mapa-nota">Si la titular no completa su ruta, se pasa a la primera; si tampoco, a la siguiente, en este orden.</p>
                <ol className="hr-sel-reemplazos">
                  {suyos.map((r) => (
                    <li key={r.id_manzana}>
                      <strong>{codigoDeUmp(r)}, manzana {rotuloManzana(String(r.id_manzana), String(r.zona))}</strong>
                      <span>Zona {rotuloZona(String(r.zona))}, {fmt(r.viviendas)} viviendas, NSE {nseDe(r).texto}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="hr-mapa-nota">Esta ruta no tiene reemplazos seleccionados.</p>
            )}
          </section>
          {/* B45 + ADR 0118 F3: el reemplazo puntual se genera en Material › Paquetes, con esta titular marcada. */}
          {!enviada && estado !== "ok" ? <p className="hr-mapa-nota">Para pedirle reemplazos nuevos sin tocar la selección, envía la muestra: el reemplazo puntual se genera en Material de campo.</p> : null}
          <div className="hr-mapa-acciones">
            {enviada ? (
              <Link className="hr-entrega-enlace" title="Pedir reemplazos nuevos para esta titular sin tocar la selección" to={`${HREF_CAMPANA_TERRITORIAL.replace("seccion=preparacion&pestana=manzanas", "seccion=seguimiento&pestana=reemplazos")}&foco=${encodeURIComponent(titular.id_manzana)}`}>
                Reemplazo puntual
              </Link>
            ) : null}
            <PulsoButton variant="secondary" size="sm" onClick={() => setCajon("titulares")}>
              Tablas
            </PulsoButton>
          </div>
        </div>
        {/* `salidas` va PRIMERO en el pie de las dos vistas: misma posición en el árbol, así React no
            lo vuelve a montar al abrir o cerrar la ficha y no se pierde un ZIP en curso. El CSS lo
            lleva a la derecha. */}
        <footer className="hr-mapa-pie hr-sel-pie">
          {salidas}
        </footer>
      </>
    );
  }
  // Todos los bloques de una muestra salen con el mismo método: decide si una manzana sin viviendas es de un sorteo viejo.
  const metodoMuestra = reemplazos[0]?.metodo;
  const acciones = accionesSinRepetir(revision.grupos.map((g) => g.tipo), minimoMarco, metodoMuestra);
  return (
    <>
      <InspectorCabecera icono={ListChecks} sobre="Selección, antes de campo" titulo="Rutas seleccionadas" />
      <div className="hr-mapa-ins-cuerpo">
        <div className="hr-mapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-revision" data-qa-geometry-contract="equal">
          <div><small>Rutas</small><strong>{fmt(totales.titulares)}</strong></div>
          <div><small>Reemplazos</small><strong>{fmt(totales.reemplazos)}</strong></div>
          <div><small>Entrevistas</small><strong>{fmt(totales.entrevistas)}</strong></div>
        </div>
        {/* P5: los avisos de las cuotas y las que no cuadran con el N (eran chips de la clásica). */}
        <AvisosDelMotor avisos={cuotas?.alerts} extra={[cuotasDescuadradas(cuotas)].filter((t): t is string => Boolean(t))} />
        {rutasPorRevisar !== undefined && revision.porRevisar !== rutasPorRevisar ? (
          <p className="hr-mapa-nota">{rutasPorRevisar === 1 ? "1 ruta por revisar" : `${fmt(rutasPorRevisar)} rutas por revisar`}: {revision.porRevisar === 1 ? "1 UMP observada" : `${fmt(revision.porRevisar)} UMP observadas`} entre titulares y reemplazos.</p>
        ) : null}
        {revision.grupos.length ? (
          <div className="hr-sel-grupos" data-qa-geometry-group="hojas-ruta/revision-avisos" data-qa-geometry-contract="intrinsic">
          {revision.grupos.map((g, i) => (
            <article key={g.tipo} className="hr-sel-grupo" data-estado={g.tono}>
              <strong>{g.titulo}</strong>
              <small>{g.detalle}</small>
              <AccionDelGrupo accion={acciones[i]} />
              <div className="hr-mapa-chips">
                {g.umps.slice(0, 12).map((u) => (
                  <button key={u.idManzana} type="button" className="hr-mapa-zona" onClick={() => setUmpEnfocada(reemplazos.find((r) => r.id_manzana === u.idManzana)?.titular_id_manzana ?? u.idManzana)} title={u.titular ? `Abre la ficha de ${u.titular}` : undefined}>
                    {/* "R 13" ya dice de qué UMP es: "R 13 de UMP 13" repetía el número en cada chip. */}
                    <span>{u.codigo}</span>
                  </button>
                ))}
                {g.umps.length > 12 ? <span className="hr-mapa-nota">y {g.umps.length - 12} más</span> : null}
              </div>
            </article>
          ))}
          </div>
        ) : null}
        {/* Ítem 13 del checklist del panel por capa: la selección se comprueba antes de campo, ruta por ruta. */}
        {totales.titulares ? (
          <ResumenSeleccion grupos={grupos} revision={revision} porRevisar={rutasPorRevisar ?? revision.porRevisar} onRuta={(id) => setUmpEnfocada(id)} />
        ) : <p className="hr-mapa-aviso">Sin selección: selecciona las manzanas en la sección Manzanas para ver las rutas.</p>}
      </div>
      <footer className="hr-mapa-pie hr-sel-pie">
        {salidas}
        <PulsoButton variant="secondary" disabled={!totales.titulares} onClick={() => setCajon("titulares")}>
          Ver las tablas
        </PulsoButton>
      </footer>
    </>
  );
}

/** F23: dónde se arregla lo que la observación describe. */
function AccionDelGrupo({ accion }: { accion: AccionObservacion | null }) {
  if (!accion) return null;
  return (
    <p className="hr-sel-accion">
      {accion.texto ? <>{accion.texto} </> : null}
      {accion.destino === "marco" ? <Link to="/hojas-ruta?seccion=manzanas&panel=ajustes&foco=marco">Ir al marco elegible</Link> : <Link to="/hojas-ruta?seccion=manzanas">Ir a Manzanas</Link>}
    </p>
  );
}

const PESTANAS: ReadonlyArray<readonly [CajonSeleccion, string]> = [["titulares", "Titulares"], ["reemplazos", "Reemplazos"], ["cuotas", "Cuotas"]];

type Celda = Record<string, string | number | null>;
// Anchos que suman 626 px (titulares) y 618 (reemplazos): caben en el cajón a 1366, donde mide 644. A 1024 el cajón
// mide unos 440 y lo que no cabe se alcanza con el scroll horizontal de la propia tabla.
const COL_DISTRITO: PulsoTableColumna<SelectedBlock> = { id: "distrito", encabezado: "Distrito", ancho: 116, celda: (b) => nombreDistrito(b.distrito), valor: (b) => b.distrito };
const COLUMNAS_BLOQUE = (reemplazos: boolean, nseDe: LectorNse): PulsoTableColumna<SelectedBlock>[] => [
  COL_DISTRITO,
  // "R 125" cabe en 64; la pestaña de reemplazos suma una columna y a 1440 se desplazaba 88 px.
  { id: "codigo", encabezado: reemplazos ? "R" : "UMP", ancho: reemplazos ? 64 : 76, celda: (b) => codigoDeUmp(b), valor: (b) => Number(reemplazos ? b.titular_hoja_num ?? 0 : b.hoja_num ?? b.orden_seleccion ?? 0) },
  // "Reemplaza a" junto al código: es la relación que la pestaña existe para mostrar, y a 1024 quedaba cortada a la derecha.
  ...(reemplazos ? [{ id: "titular", encabezado: "Reemplaza a", ancho: 100, celda: (b: SelectedBlock) => (b.titular_hoja_num ? `UMP ${b.titular_hoja_num}` : "—"), valor: (b: SelectedBlock) => Number(b.titular_hoja_num ?? 0) }] : []),
  // El identificador va entero (15 dígitos: distrito, zona y manzana); con 132 px se cortaba con elipsis. La zona ya va
  // dentro del identificador y en la lista de rutas, por eso no lleva columna propia.
  { id: "manzana", encabezado: "Manzana", ancho: 150, celda: (b) => <span className="hr-sel-manzana">{b.id_manzana}</span>, valor: (b) => b.id_manzana },
  // 104 px: "Medio bajo" y "Medio alto" se leían "Medio" con 80. El nivel sale del marco, cruzado por id_manzana (Z8).
  { id: "nse", encabezado: "NSE", ancho: 104, celda: (b) => nseDe(b).texto, valor: (b) => ordenNse(nseDe(b)) },
  { id: "viviendas", encabezado: "Viviendas", ancho: 84, tipo: "cifra", celda: (b) => fmt(b.viviendas), valor: (b) => Number(b.viviendas || 0) },
  // Un reemplazo hace las encuestas de su titular: el rango ya lo dice "Reemplaza a", y repetirlo empujaba la tabla fuera del cajón.
  ...(reemplazos ? [] : [{ id: "encuestas", encabezado: "Encuestas", ancho: 96, tipo: "cifra" as const, celda: (b: SelectedBlock) => rango(b), valor: (b: SelectedBlock) => Number(b.rango_inicio ?? 0) }]),
];
const COLUMNAS_CUOTA: PulsoTableColumna<Celda & { _i: number }>[] = [
  { id: "distrito", encabezado: "Distrito", ancho: 170, celda: (c) => nombreDistrito(String(c.territorio ?? "")), valor: (c) => String(c.territorio ?? "") },
  { id: "edad", encabezado: "Edad", ancho: 100, celda: (c) => String(c.rango_edad ?? ""), valor: (c) => String(c.rango_edad ?? "") },
  { id: "sexo", encabezado: "Sexo", ancho: 90, celda: (c) => String(c.sexo ?? "Total"), valor: (c) => String(c.sexo ?? "Total") },
  // Una cuota en cero (distrito sin N) se atenúa: con el mismo peso que una cuota real, ocho filas de ceros encabezaban la tabla.
  { id: "cuota", encabezado: "Cuota", ancho: 80, tipo: "cifra", celda: (c) => (Number(c.cuota ?? 0) === 0 ? <span className="hr-cuota-cero">0</span> : fmt(Number(c.cuota))), valor: (c) => Number(c.cuota ?? 0) },
];

type CajonProps = { titulares: readonly SelectedBlock[]; reemplazos: readonly SelectedBlock[]; cuotas: QuotaPlan | null; nseDe?: LectorNse };

export function SeleccionCajon({ titulares, reemplazos, cuotas, nseDe = SIN_LECTOR }: CajonProps) {
  const { cajon: cajonAbierto, setCajon, umpEnfocada, setUmpEnfocada } = useSeleccionDireccion();
  // Al cerrar, el cajón sigue montado lo que dura su salida: conserva la pestaña que mostraba para no vaciarse al irse.
  const { montado, saliendo, terminar } = useSalidaRetenida(cajonAbierto !== null);
  const ultimaPestana = useRef(cajonAbierto);
  if (cajonAbierto) ultimaPestana.current = cajonAbierto;
  const cajon = cajonAbierto ?? ultimaPestana.current;
  if (!montado || !cajon) return null;
  const titularDe = new Map(reemplazos.map((r) => [r.id_manzana, r.titular_id_manzana ?? null]));
  return (
    <Panel
      className="hr-sel-cajon"
      data-entra="sube"
      data-saliendo={saliendo ? "" : undefined}
      aria-hidden={saliendo ? true : undefined}
      onAnimationEnd={saliendo ? alTerminarLaSalida(terminar) : undefined}
      {...(saliendo ? ATRIBUTOS_INERTES : {})}
      aria-label="Tablas de la selección"
      title="Tablas de la selección"
      actions={
        <>
          <GlidingRadioGroup value={cajon} options={PESTANAS} getOptionValue={(o) => o[0]} onValueChange={setCajon} className="hr-muestra-opciones" aria-label="Tabla">
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
          <PulsoButton variant="icon" size="sm" aria-label="Cerrar las tablas" onClick={() => setCajon(null)}>
            <X size={14} aria-hidden />
          </PulsoButton>
        </>
      }
    >
      {cajon === "cuotas" ? (
        <PulsoTable ariaLabel="Cuotas" densidad="compacta" altoMaximo={280} columnas={COLUMNAS_CUOTA} filas={(cuotas?.cells ?? []).map((c, _i) => ({ ...c, _i }))} idDeFila={(c) => String(c._i)} vacio="Sin cuotas calculadas." />
      ) : (
        <PulsoTable
          ariaLabel={cajon === "titulares" ? "Titulares" : "Reemplazos"}
          densidad="compacta"
          altoMaximo={280}
          columnas={COLUMNAS_BLOQUE(cajon === "reemplazos", nseDe)}
          filas={cajon === "titulares" ? titulares : reemplazos}
          idDeFila={(b) => b.id_manzana}
          seleccionada={cajon === "titulares" ? umpEnfocada : null}
          onSeleccionar={(id) => setUmpEnfocada(cajon === "titulares" ? id : titularDe.get(id) ?? null)}
          vacio={cajon === "reemplazos" && titulares.length ? "Esta selección no tiene reemplazos: se hizo con 0 por titular." : "Todavía no hay selección."}
        />
      )}
    </Panel>
  );
}

/**
 * Cuánto de la manzana visita la ruta (brecha B44, artefacto .hm-ocupa): visitas
 * esperadas sobre viviendas. Sin viviendas, en rojo: no hay a quién visitar.
 */
function OcupacionRuta({ viviendas, visitas }: { viviendas: number; visitas: number }) {
  const ocupa = viviendas > 0 ? Math.min(1, visitas / viviendas) : 1;
  const tono = viviendas === 0 ? "error" : visitas >= viviendas ? "aviso" : undefined;
  return (
    <div className="hr-ocupa">
      <div className="hr-ocupa-barra"><i data-tono={tono} style={{ width: `${Math.max(2, ocupa * 100)}%` }} /></div>
      <small data-tono={tono}>
        {viviendas === 0 ? "Sin viviendas que visitar" : visitas >= viviendas ? `La ruta pide ${visitas} visitas y la manzana tiene ${viviendas} viviendas: se barre entera` : `La ruta visita ${ocupa > 0 && ocupa < 0.005 ? "menos de 1" : Math.round(ocupa * 100)} % de las viviendas`}
      </small>
    </div>
  );
}

/**
 * Mapa propio de la ruta: la manzana titular como protagonista, con sus calles (Gonzalo, 2026-11-16). Antes el mapa
 * abarcaba su zona y el reemplazo, que podía estar en otra zona y alejaba tanto el encuadre que la titular era un punto.
 */
function MapaDeLaRuta({ titular, manzanasDe, viasDe }: { titular: SelectedBlock; manzanasDe?: (ubigeo: string) => readonly PiezaManzana[]; viasDe?: (ubigeo: string) => readonly PiezaVia[] }) {
  const vecinas = manzanasDe?.(String(titular.ubigeo ?? "")) ?? [];
  const pieza = vecinas.find((m) => m.id === String(titular.id_manzana));
  if (!pieza) return null;
  return <MapaManzana manzana={pieza} vecinas={vecinas} vias={viasDe?.(String(titular.ubigeo ?? "")) ?? []} />;
}
