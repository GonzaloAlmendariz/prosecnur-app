import { useMemo, useState } from "react";
import { Termino } from "../../../../../components/Termino";
import { Download, Map as MapaIcono, Search } from "../../../../../vendor/lucide-react";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoInput } from "../../../../../components/PulsoInput";
import type { PanelDeclarado } from "../../../../../lib/navegacion/paneles";
import { archivoCsv } from "../../../../../components/entregables/archivoLocal";
import { EntregaEnBloque } from "../../../entregas/EntregaEnBloque";
import { useEntrega } from "../../../entregas/useEntrega";
import { fmt } from "../rotulos";
import { columnaPlanificada, type CeldaPlanificada } from "../avance/asignacionPlanificadaModelo";
import { useAsignacionPlanificada } from "../avance/useAsignacionPlanificada";
import type { ClaveDeAccion } from "../avance/manzanaEnUsoModelo";
import { csvDeUmps, filtrarUmps, type FilaDeUmpAvance, type FiltroDeUmps, type ManzanaEnUsoDeFila, type ModeloUmps } from "../avance/umpsModel";
import "../avance/umps.css";
import "../avance/manzanaEnUso.css";
import { alClicDeFilaQueReenvia } from "../../../../../components/filaQueReenvia";

/** `panel=tabla`: la tabla completa de UMP, sobre el área del mapa. */
export const PANEL_TABLA_DE_UMP: PanelDeclarado = { id: "tabla", label: "Tabla de UMP", clase: "inspector" };

const ROTULO_DE_FILTRO: Record<FiltroDeUmps, string> = {
  todas: "Todas",
  pendientes: "Pendientes",
  subsanadas: "Subsanadas",
  completas: "Completas",
  "sin-parte": "Sin parte",
  "por-decidir": "Por decidir",
};

/**
 * La tabla de UMP que era Avance › UMP (territorial.md §3.16): filtros,
 * búsqueda, Planificado, Declarado por campo, Coordinación y la descarga en
 * CSV. Se abre sobre el mapa del recorrido y "Volver al mapa" la cierra; una
 * fila lleva a su UMP.
 */
export function TablaDeUmp({
  modelo,
  version,
  panel,
  onUmp,
  onCerrar,
  onAccion,
}: {
  modelo: ModeloUmps;
  version: string;
  panel: { "data-pulso-panel": string };
  onUmp: (ump: string) => void;
  onCerrar: () => void;
  onAccion: (clave: ClaveDeAccion, umpId: string) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroDeUmps>("todas");
  const [busqueda, setBusqueda] = useState("");
  const filas = useMemo(() => filtrarUmps(modelo.filas, filtro, busqueda), [busqueda, filtro, modelo.filas]);
  // B3: lo que Material asignó a cada UMP, contra quién respondió.
  const asignacion = useAsignacionPlanificada(version);
  const planificado = useMemo(() => columnaPlanificada(asignacion), [asignacion]);
  const csv = useEntrega("UMP del corte", { formato: "csv", articulo: "las" });

  const filtros: FiltroDeUmps[] = [
    "todas", "pendientes", "subsanadas", "completas",
    ...(modelo.conOcurrencias ? ["sin-parte" as const] : []),
    ...(modelo.conteos["por-decidir"] ? ["por-decidir" as const] : []),
  ];
  const conPlanificado = planificado.tipo === "columna";
  const conDeclarado = planificado.tipo === "columna" && planificado.conDeclarado;
  const conCoordinacion = Boolean(modelo.manzanaEnUso);
  const columnas = 9 + (modelo.conOcurrencias ? 2 : 0) + (conPlanificado ? 1 : 0) + (conDeclarado ? 1 : 0) + (conCoordinacion ? 1 : 0);

  return (
    <section className="mon-rgps-tabla" aria-label="Tabla de UMP" {...panel}>
      <header className="mon-rgps-tabla-cabecera">
        <span className="mon-umps-segmentado" role="group" aria-label="Qué UMP mostrar">
          {filtros.map((clave) => (
            <button data-estilo-propio key={clave} type="button" aria-pressed={filtro === clave} className={filtro === clave ? "is-active" : ""} onClick={() => setFiltro(clave)}>
              {ROTULO_DE_FILTRO[clave]}
              <b>{fmt(modelo.conteos[clave])}</b>
            </button>
          ))}
        </span>
        <label className="mon-rgps-buscar">
          <Search size={14} aria-hidden="true" />
          <span className="pulso-sr-only">Buscar UMP, distrito, manzana o encuestador</span>
          <PulsoInput type="search" size="sm" value={busqueda} placeholder="Buscar UMP" onChange={(event) => setBusqueda(event.currentTarget.value)} />
        </label>
        <span className="mon-rgps-esp" />
        <button
          type="button" data-estilo-propio
          className="mon-rgps-boton"
          disabled={csv.enCurso}
          onClick={() => { void csv.ejecutar(async () => archivoCsv(csvDeUmps(filas, modelo.conOcurrencias), "ump-del-corte.csv")); }}
        >
          <Download size={14} aria-hidden="true" />
          Descargar CSV
        </button>
        <button type="button" data-estilo-propio className="mon-rgps-boton is-primario" onClick={onCerrar}>
          <MapaIcono size={14} aria-hidden="true" />
          Volver al mapa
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
      <div className="mon-rgps-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="UMP del corte, con desplazamiento">
        <table className="mon-umps-tabla">
          <thead>
            <tr>
              <th scope="col"><Termino>UMP</Termino></th>
              <th scope="col">Distrito</th>
              <th scope="col">Manzana</th>
              <th scope="col" className="is-tipo">Tipo</th>
              <th scope="col" className="is-encuestador">Encuestador</th>
              {conPlanificado ? <th scope="col">Planificado</th> : null}
              {conDeclarado ? <th scope="col" title="Lo que declara campo en el Excel de asignación; no entra al avance">Declarado por campo</th> : null}
              <th scope="col"><Termino>Efectivas</Termino></th>
              <th scope="col" className="is-num"><Termino>En observación</Termino></th>
              <th scope="col" className="is-cuota"><Termino>Cuota</Termino></th>
              {modelo.conOcurrencias ? <th scope="col" className="is-num" title="Lo que declara el parte de campo">Efectivas del parte / intentos</th> : null}
              {modelo.conOcurrencias ? <th scope="col" className="is-num">Tasa del parte</th> : null}
              {conCoordinacion ? <th scope="col" className="is-coordinacion">Coordinación</th> : null}
            </tr>
          </thead>
          <tbody data-filas-reenvian="" data-clic-delegado="la fila entera reenvía al botón de su primera celda; el teclado entra por ese botón" onClick={alClicDeFilaQueReenvia}>
            {filas.length ? filas.map((fila) => (
              <tr key={fila.ump} className={`is-${fila.estado}`}>
                <th scope="row">
                  <button type="button" data-estilo-propio aria-label={`UMP ${fila.ump}: ver su recorrido`} onClick={() => onUmp(fila.ump)}>
                    {fila.ump}
                  </button>
                </th>
                <td className="is-distrito">{fila.distrito}</td>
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
                <td className="is-cuota"><span className="mon-rgps-tabla-tope"><EstadoChip label={fila.cuota} tone={fila.estado === "pendiente" ? "warn" : fila.estado === "subsanada" ? "info" : "success"} /></span></td>
                {modelo.conOcurrencias ? <td className="is-num">{fila.parte ? `${fmt(fila.parte.efectivas)} / ${fmt(fila.parte.intentos)}` : "Sin parte"}</td> : null}
                {modelo.conOcurrencias ? <td className="is-num">{fila.parte?.tasa ?? "Sin parte"}</td> : null}
                {conCoordinacion ? <CeldaDeCoordinacion fila={fila} onAccion={onAccion} /> : null}
              </tr>
            )) : (
              <tr>
                <td colSpan={columnas} className="mon-umps-sin-filas">Ninguna UMP con ese filtro o búsqueda.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** ADR 0149: titular o reemplazo, con el porqué cuando hubo sustitución que explicar. */
function CeldaDeTipo({ fila }: { fila: FilaDeUmpAvance }) {
  const uso = fila.manzanaEnUso;
  if (!uso || (!uso.origen && !uso.discrepancia)) return <td className="is-tipo">{fila.tipo}</td>;
  return (
    <td className="is-tipo">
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
  if (!uso || (!uso.llegaron && !uso.otroEncuestador)) {
    return <td className="is-encuestador"><span className="mon-rgps-tabla-tope is-una-linea" title={fila.aplicador}>{fila.aplicador}</span></td>;
  }
  return (
    <td className="is-encuestador">
      <span className="mon-mzu-celda mon-rgps-tabla-tope">
        <span className="is-una-linea" title={fila.aplicador}>{fila.aplicador}</span>
        {uso.llegaron ? <span className="mon-mzu-detalle is-recortado" title={uso.llegaron}>{uso.llegaron}</span> : null}
        {uso.otroEncuestador ? <span className="mon-mzu-detalle is-alerta is-recortado" title={uso.otroEncuestador}>{uso.otroEncuestador}</span> : null}
      </span>
    </td>
  );
}

/**
 * La coordinación de la manzana en uso: la consulta o la decisión en dos
 * líneas como máximo (el texto entero en el `title`), la acción principal
 * como botón y las otras, más chicas, en la línea siguiente. Con todas como
 * botones de una línea la columna medía 1,270 px y "Sustituir por el
 * reemplazo" quedaba cortado.
 */
function CeldaDeCoordinacion({ fila, onAccion }: { fila: FilaDeUmpAvance; onAccion: (clave: ClaveDeAccion, umpId: string) => void }) {
  const uso: ManzanaEnUsoDeFila | null = fila.manzanaEnUso;
  if (!uso) return <td className="is-coordinacion" />;
  const acciones = uso.acciones ?? [];
  const [principal, ...otras] = acciones;
  const detalle = [uso.consulta, uso.decision, ...(uso.avisos ?? [])].filter(Boolean).join(" ");
  return (
    <td className="is-coordinacion">
      <span className="mon-mzu-celda">
        {uso.consulta ? <span className="mon-mzu-detalle is-alerta is-recortado" title={detalle}>{uso.consulta}</span> : null}
        {uso.decision ? <span className="mon-mzu-detalle is-recortado" title={detalle}>{uso.decision}</span> : null}
        {principal ? (
          <span className="mon-mzu-acciones">
            <button
              type="button"
              data-estilo-propio
              className={`mon-mzu-accion${principal.clave === "decidir" ? " is-pendiente" : ""}`}
              aria-label={`${principal.rotulo}, UMP ${fila.ump}`}
              onClick={() => onAccion(principal.clave, uso.umpId)}
            >
              {principal.rotulo}
            </button>
            {otras.map((accion) => (
              <button
                key={accion.clave}
                type="button"
                data-estilo-propio
                className="mon-rgps-enlace mon-rgps-tabla-enlace"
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

/** C7: el Estado que declara campo; si contradice a la plataforma, en ámbar con la causa. */
function CeldaDeclarada({ celda }: { celda: CeldaPlanificada | undefined }) {
  const d = celda?.declarado;
  if (!d) return <td className="mon-umps-planificado"><span className="mon-umps-planificado--vacio">Sin declarar</span></td>;
  return (
    <td className="mon-umps-planificado" title={[d.fechas, d.contraste].filter(Boolean).join(". ") || undefined}>
      {d.estado ? <EstadoChip label={d.estado} tone={d.contraste ? "warn" : "info"} /> : null}
      {d.conteo ? (
        <span className={`mon-umps-conteo${d.conteo.distinto ? " is-distinto" : ""}`} title="Efectivas que campo transcribe del consolidado, contra las de la plataforma">
          {d.conteo.texto}
        </span>
      ) : null}
      {d.coordinacion ? (
        <span className={`mon-umps-conteo${d.coordinacion.distinto ? " is-distinto" : ""}`} title="Efectivas que declara coordinación en su registro, contra las de la plataforma. No se suman.">
          {d.coordinacion.texto}
        </span>
      ) : null}
    </td>
  );
}
