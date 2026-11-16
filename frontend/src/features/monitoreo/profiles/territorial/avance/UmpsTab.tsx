import { memo, useMemo, useState } from "react";
import { Download, Search, Target } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { ExploracionUmp } from "./ExploracionUmp";
import { construirFichaDeUmp } from "./fichaUmpModel";
import { construirHistoriaDeUmp } from "./historiaUmpModel";
import { construirUmps, csvDeUmps, filtrarUmps, type FiltroDeUmps } from "./umpsModel";
import { columnaPlanificada, type CeldaPlanificada } from "./asignacionPlanificadaModelo";
import { useAsignacionPlanificada } from "./useAsignacionPlanificada";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { avancePorZona } from "./porZonaModelo";
import { ZonasConEquipo } from "./ZonasConEquipo";
import { archivoCsv } from "../../../../../components/entregables/archivoLocal";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";
import { usePanelDireccionable } from "../../../../../lib/navegacion/paneles";
import { DialogoDeManzanaEnUso, PANEL_MANZANA } from "./DialogoDeManzanaEnUso";
import { focoDeAccion, leerFocoDeAccion, type ClaveDeAccion } from "./manzanaEnUsoModelo";
import type { FilaDeUmpAvance, ManzanaEnUsoDeFila } from "./umpsModel";
import "./umps.css";
import "./manzanaEnUso.css";

const ROTULO_DE_FILTRO: Record<FiltroDeUmps, string> = {
  todas: "Todas",
  pendientes: "Pendientes",
  subsanadas: "Subsanadas",
  completas: "Completas",
  "sin-parte": "Sin parte",
  "por-decidir": "Por decidir",
};

/**
 * Avance › UMP (territorial.md §3.16 y §3.16b). La tabla de las UMP con las
 * pendientes primero; al elegir una (`panel=ump&foco=<UMP>`) la pestaña pasa a
 * su exploración (`ExploracionUmp.tsx`) y «Todas las UMP» vuelve a la tabla.
 *
 * `avance` trae la cuota y las subsanaciones; `validacion`, los casos uno a
 * uno; el GPS y la hora de cada formulario, anulados incluidos, llegan de
 * `GET /api/monitoreo/territorial/casos-ump`.
 */
function UmpsTabImpl({
  avance,
  validacion,
  onRecargar,
}: {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  onRecargar?: () => Promise<void> | void;
}) {
  const modelo = useMemo(() => construirUmps(avance, validacion), [avance, validacion]);
  const [foco, escribirFoco] = useFocoMonitoreo();
  const [filtro, setFiltro] = useState<FiltroDeUmps>("todas");
  const [busqueda, setBusqueda] = useState("");
  const filas = useMemo(() => filtrarUmps(modelo.filas, filtro, busqueda), [busqueda, filtro, modelo.filas]);
  // ADR 0149: `panel=manzana&foco=<acción>:<ump_id>` abre el diálogo de coordinación, no la exploración.
  const panelManzana = usePanelDireccionable(PANEL_MANZANA);
  const accionPedida = panelManzana.abierto ? leerFocoDeAccion(foco) : null;
  const ficha = useMemo(
    () => (panelManzana.abierto ? null : construirFichaDeUmp(avance, validacion, foco)),
    [avance, foco, panelManzana.abierto, validacion],
  );
  const historia = useMemo(() => (ficha ? construirHistoriaDeUmp(avance, validacion, ficha.ump) : null), [avance, ficha, validacion]);
  // B3: lo que Material asignó a cada UMP, contra quién respondió.
  const asignacion = useAsignacionPlanificada(avance?.generated_at ?? "");
  const planificado = useMemo(() => columnaPlanificada(asignacion), [asignacion]);
  const csv = useEntrega("UMP del corte", { formato: "csv", articulo: "las" });

  if (!modelo.filas.length) {
    return (
      <section className="mon-umps mon-umps--vacio" data-audit-ready="vacio:sin-cuota" aria-label="UMP">
        <div className="mon-umps-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Target size={18} />}
            titulo="Sin UMP en la cuota del corte"
            descripcion="Las UMP salen de la muestra de Hojas de ruta declarada en Modelo › Cuotas."
            accion={
              <button type="button" className="mon-umps-boton" onClick={() => escribirFoco(null, { seccion: "modelo", pestana: "cuotas", panel: null })}>
                Abrir Modelo › Cuotas
              </button>
            }
          />
        </div>
      </section>
    );
  }

  if (ficha) {
    // §3.16b: con una UMP elegida, la pestaña es su exploración (mapa con un
    // punto por formulario, tarjeta del caso, ficha e historia).
    return (
      <section className="mon-umps con-exploracion" aria-label={`UMP ${ficha.ump}`} data-audit-ready="monitoreo-territorial-avance-umps-detalle">
        <ExploracionUmp
          ficha={ficha}
          historia={historia}
          avance={avance}
          version={avance?.generated_at ?? ""}
          onCerrar={() => escribirFoco(null, { panel: null })}
          onSugerencia={() => escribirFoco(ficha.ump, { seccion: "control", pestana: "subsanaciones", panel: null })}
        />
      </section>
    );
  }

  const filtros: FiltroDeUmps[] = [
    "todas", "pendientes", "subsanadas", "completas",
    ...(modelo.conOcurrencias ? ["sin-parte" as const] : []),
    ...(modelo.conteos["por-decidir"] ? ["por-decidir" as const] : []),
  ];
  const conPlanificado = planificado.tipo === "columna";
  const conDeclarado = planificado.tipo === "columna" && planificado.conDeclarado;
  const conCoordinacion = Boolean(modelo.manzanaEnUso);
  const columnas = 9 + (modelo.conOcurrencias ? 2 : 0) + (conPlanificado ? 1 : 0) + (conDeclarado ? 1 : 0) + (conCoordinacion ? 1 : 0);
  const filaDelDialogo = accionPedida ? modelo.filas.find((fila) => fila.manzanaEnUso?.umpId === accionPedida.umpId) ?? null : null;
  const abrirAccion = (clave: ClaveDeAccion, umpId: string) => escribirFoco(focoDeAccion(clave, umpId), { panel: PANEL_MANZANA.id });
  const cerrarAccion = () => escribirFoco(null, { panel: null });

  return (
    <section
      className="mon-umps"
      aria-label="UMP"
      data-audit-ready="monitoreo-territorial-avance-umps"
      data-qa-geometry-group="territorial-umps"
      data-qa-geometry-contract="intrinsic"
    >
      <section className="mon-umps-panel mon-umps-tabla-panel" aria-labelledby="mon-umps-titulo" data-qa-geometry-member="tabla">
        <header className="mon-umps-cabecera">
          <RotuloDePestana />
          <h3 id="mon-umps-titulo" className="pulso-sr-only">UMP del corte</h3>
          <span className="mon-umps-segmentado" role="group" aria-label="Qué UMP mostrar">
            {filtros.map((clave) => (
              <button key={clave} type="button" aria-pressed={filtro === clave} className={filtro === clave ? "is-active" : ""} onClick={() => setFiltro(clave)}>
                {ROTULO_DE_FILTRO[clave]}
                <b>{fmt(modelo.conteos[clave])}</b>
              </button>
            ))}
          </span>
          <label className="mon-umps-buscar">
            <Search size={14} aria-hidden="true" />
            <span className="pulso-sr-only">Buscar UMP, distrito, manzana o aplicador</span>
            <input type="search" value={busqueda} placeholder="Buscar UMP" onChange={(event) => setBusqueda(event.currentTarget.value)} />
          </label>
          <button
            type="button"
            className="mon-umps-boton"
            disabled={csv.enCurso}
            onClick={() => { void csv.ejecutar(async () => archivoCsv(csvDeUmps(filas, modelo.conOcurrencias), "ump-del-corte.csv")); }}
          >
            <Download size={14} aria-hidden="true" />
            CSV
          </button>
        </header>
        <EntregaEnBloque entrega={csv} />
        {planificado.tipo === "aviso" ? <p className="mon-umps-planificado-aviso" role="status">{planificado.texto}</p> : null}
        {planificado.tipo === "columna" ? <p className="mon-umps-planificado-aviso">{planificado.resumen}</p> : null}
        {modelo.manzanaEnUso && (modelo.manzanaEnUso.lineas.length || modelo.manzanaEnUso.avisos.length) ? (
          <ul className="mon-mzu-resumen" aria-label="Manzana en uso">
            {modelo.manzanaEnUso.lineas.map((linea) => <li key={linea}>{linea}</li>)}
            {modelo.manzanaEnUso.avisos.map((aviso) => <li key={aviso} className="is-alerta">{aviso}</li>)}
          </ul>
        ) : null}
        <div className="mon-umps-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="UMP del corte, con desplazamiento">
          <table className="mon-umps-tabla">
            <thead>
              <tr>
                <th scope="col">UMP</th>
                <th scope="col">Distrito</th>
                <th scope="col">Manzana</th>
                <th scope="col">Tipo</th>
                <th scope="col">Aplicador</th>
                {conPlanificado ? <th scope="col">Planificado</th> : null}
                {conDeclarado ? <th scope="col" title="Lo que declara campo en el Excel de asignación; no entra al avance">Declarado por campo</th> : null}
                <th scope="col">Cuentan</th>
                <th scope="col" className="is-num">En observación</th>
                <th scope="col">Cuota</th>
                {modelo.conOcurrencias ? <th scope="col" className="is-num">Efectivas / intentos</th> : null}
                {modelo.conOcurrencias ? <th scope="col" className="is-num">Tasa efectiva</th> : null}
                {conCoordinacion ? <th scope="col">Coordinación</th> : null}
              </tr>
            </thead>
            <tbody>
              {filas.length ? filas.map((fila) => {
                return (
                  <tr key={fila.ump} className={`is-${fila.estado}`}>
                    <th scope="row">
                      <button
                        type="button"
                        aria-label={`UMP ${fila.ump}: explorar sus formularios`}
                        onClick={() => escribirFoco(fila.ump, { panel: "ump" })}
                      >
                        {fila.ump}
                      </button>
                    </th>
                    <td>{fila.distrito}</td>
                    <td>{fila.manzana}</td>
                    <CeldaDeTipo fila={fila} />
                    <CeldaDeEncuestador fila={fila} />
                    {conPlanificado ? <CeldaDePlanificado celda={planificado.porManzana.get(fila.idManzana)} /> : null}
                    {conDeclarado ? <CeldaDeclarada celda={planificado.porManzana.get(fila.idManzana)} /> : null}
                    <td>
                      <span className="mon-umps-avance">
                        <span className="mon-umps-avance-barra" aria-hidden="true">
                          <i style={{ width: `${fila.meta > 0 ? Math.min(100, (fila.cuentan / fila.meta) * 100) : 0}%` }} />
                        </span>
                        {fmt(fila.cuentan)} / {fmt(fila.meta)}
                      </span>
                    </td>
                    <td className="is-num">{fmt(fila.observacion)}</td>
                    <td><EstadoChip label={fila.cuota} tone={fila.estado === "pendiente" ? "warn" : fila.estado === "subsanada" ? "info" : "success"} /></td>
                    {modelo.conOcurrencias ? <td className="is-num">{fila.parte ? `${fmt(fila.parte.efectivas)} / ${fmt(fila.parte.intentos)}` : "Sin parte"}</td> : null}
                    {modelo.conOcurrencias ? <td className="is-num">{fila.parte?.tasa ?? "—"}</td> : null}
                    {conCoordinacion ? <CeldaDeCoordinacion fila={fila} onAccion={abrirAccion} /> : null}
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={columnas} className="mon-umps-sin-filas">Ninguna UMP con ese filtro o búsqueda.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {panelManzana.abierto && accionPedida ? (
        <DialogoDeManzanaEnUso
          clave={accionPedida.clave}
          umpId={accionPedida.umpId}
          rotulo={filaDelDialogo ? `UMP ${filaDelDialogo.ump}, ${filaDelDialogo.distrito}, manzana ${filaDelDialogo.tipo.toLowerCase()} ${filaDelDialogo.manzana}` : `UMP de la titular ${accionPedida.umpId}`}
          uso={filaDelDialogo?.base.uso ?? null}
          opciones={filaDelDialogo?.base.uso?.consulta?.opciones ?? []}
          fase={avance?.active_route_phase === "pilot" ? "pilot" : "field"}
          panel={panelManzana.props}
          onCerrar={cerrarAccion}
          onHecho={async () => { await onRecargar?.(); }}
        />
      ) : null}
    </section>
  );
}

/** ADR 0149: titular o reemplazo, con el porqué cuando hubo sustitución que explicar. */
function CeldaDeTipo({ fila }: { fila: FilaDeUmpAvance }) {
  const uso = fila.manzanaEnUso;
  if (!uso || (!uso.origen && !uso.discrepancia)) return <td>{fila.tipo}</td>;
  return (
    <td>
      <span className="mon-mzu-celda">
        <span>{fila.tipo}</span>
        {uso.origen ? <span className={`mon-mzu-detalle${uso.tonoDeOrigen === "warn" ? " is-alerta" : ""}`}>{uso.origen}</span> : null}
        {uso.discrepancia ? <span className="mon-mzu-detalle is-alerta">{uso.discrepancia}</span> : null}
      </span>
    </td>
  );
}

/** El encuestador asignado es el responsable; quienes llenaron casos van aparte. */
function CeldaDeEncuestador({ fila }: { fila: FilaDeUmpAvance }) {
  const uso = fila.manzanaEnUso;
  if (!uso || (!uso.llegaron && !uso.otroEncuestador)) return <td>{fila.aplicador}</td>;
  return (
    <td>
      <span className="mon-mzu-celda">
        <span>{fila.aplicador}</span>
        {uso.llegaron ? <span className="mon-mzu-detalle">{uso.llegaron}</span> : null}
        {uso.otroEncuestador ? <span className="mon-mzu-detalle is-alerta">{uso.otroEncuestador}</span> : null}
      </span>
    </td>
  );
}

function CeldaDeCoordinacion({ fila, onAccion }: { fila: FilaDeUmpAvance; onAccion: (clave: ClaveDeAccion, umpId: string) => void }) {
  const uso: ManzanaEnUsoDeFila | null = fila.manzanaEnUso;
  if (!uso) return <td />;
  return (
    <td title={uso.avisos.join(" ") || undefined}>
      <span className="mon-mzu-celda">
        {uso.consulta ? <span className="mon-mzu-detalle is-alerta">{uso.consulta}</span> : null}
        {uso.decision ? <span className="mon-mzu-detalle">{uso.decision}</span> : null}
        {uso.acciones.length ? (
          <span className="mon-mzu-acciones">
            {uso.acciones.map((accion) => (
              <button
                key={accion.clave}
                type="button"
                data-estilo-propio
                className={`mon-mzu-accion${accion.clave === "decidir" ? " is-pendiente" : ""}`}
                aria-label={`${accion.rotulo}, UMP ${fila.ump}`}
                onClick={() => onAccion(accion.clave, uso.umpId)}
              >
                {accion.rotulo}
              </button>
            ))}
          </span>
        ) : null}
      </span>
    </td>
  );
}

/** B3: a quién le asignó Material la UMP y si coincide con quien respondió. */
function CeldaDePlanificado({ celda }: { celda: CeldaPlanificada | undefined }) {
  if (!celda) return <td className="mon-umps-planificado"><span className="mon-umps-planificado--vacio">Sin asignar</span></td>;
  const tono = celda.tono === "falta" ? "warn" : celda.tono === "ok" ? "success" : "info";
  return (
    <td className="mon-umps-planificado" title={celda.detalle}>
      <span className="mon-umps-planificado-codigo">{celda.rotulo}</span>
      <EstadoChip label={celda.texto} tone={tono} />
    </td>
  );
}

/** C7: el Estado que declara campo; si contradice a Kobo, en ámbar con la causa. */
function CeldaDeclarada({ celda }: { celda: CeldaPlanificada | undefined }) {
  const d = celda?.declarado;
  if (!d) return <td className="mon-umps-planificado"><span className="mon-umps-planificado--vacio">Sin declarar</span></td>;
  return (
    <td className="mon-umps-planificado" title={[d.fechas, d.contraste].filter(Boolean).join(". ") || undefined}>
      {d.estado ? <EstadoChip label={d.estado} tone={d.contraste ? "warn" : "info"} /> : null}
      {d.conteo ? (
        <span className={`mon-umps-conteo${d.conteo.distinto ? " is-distinto" : ""}`} title="Efectivas que campo transcribe del consolidado, contra las válidas que llegaron a Kobo">
          {d.conteo.texto}
        </span>
      ) : null}
      {d.coordinacion ? (
        <span className={`mon-umps-conteo${d.coordinacion.distinto ? " is-distinto" : ""}`} title="Efectivas que declara coordinación en su registro, contra las válidas de Kobo. No se suman.">
          {d.coordinacion.texto}
        </span>
      ) : null}
    </td>
  );
}

type PropsDeUmps = {
  avance: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
  onRecargar?: () => Promise<void> | void;
};

/** ADR 0125 A1: con envío por cuotas cada zona hace de UMP. */
function UmpsSegunEnvio({ avance, validacion, onRecargar }: PropsDeUmps) {
  const cuotas = useMemo(() => avancePorZona(avance?.cuotas), [avance]);
  return cuotas ? <ZonasConEquipo cuotas={cuotas} /> : <UmpsTabImpl avance={avance} validacion={validacion} onRecargar={onRecargar} />;
}

export const UmpsTab = memo(UmpsSegunEnvio);
