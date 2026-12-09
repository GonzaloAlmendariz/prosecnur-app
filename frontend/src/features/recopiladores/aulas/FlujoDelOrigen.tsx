// Origen › Origen de la lista: el flujo de tres nodos del prototipo v42 (`aulas.origen.fuente`). De dónde sale la
// lista (la selección con su huella), qué guardó esta campaña y qué recibió Monitoreo. Todo sale del `GET /origen`
// y del estado de la campaña; con la fuente cambiada, la franja Entran, Salen y Cambian resume la diferencia que
// detalla la lista de abajo.
//
// Contrato de Superficie: los tres nodos son un grupo `equal` (mismo marco en la fila; las flechas no son miembros);
// el panel es miembro de la pestaña.

import type { ReactNode } from "react";

import type { CollectionOrigen, CollectionStatePayload } from "../../../api/recopiladores";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { Panel } from "../../../components/Panel";
import { AlertTriangle, CheckCircle2, Database } from "../../../vendor/lucide-react";
import { fechaDelSorteo, huellaCorta, nombreDelModulo, vigenciaDelOrigen } from "../origen";
import "./piezasDeAulas.css";
import { unidadesConAcceso } from "./coberturaDeAccesos";

const miles = (n: number) => n.toLocaleString("es-PE");

type Tono = "aviso" | "listo" | undefined;
type Linea = { rotulo: string; valor: ReactNode };

function Nodo({ modulo, nombre, titulo, lineas, pie, tono }: {
  modulo: string;
  nombre: string;
  titulo: string;
  lineas: readonly Linea[];
  pie?: string;
  tono?: Tono;
}) {
  return (
    <li className="rec-aul-nodo" data-modulo={modulo} data-qa-geometry-member>
      <span className="rec-aul-nodo-modulo">{nombre}</span>
      <h3>
        {titulo}
        {/* Sin pie, el aviso queda en una marca junto al título: la causa la dice el panel Conexión (M44). */}
        {tono === "aviso" && !pie ? <AlertTriangle size={14} className="rec-aul-nodo-marca" aria-label="Desfasada respecto de la fuente" /> : null}
      </h3>
      <dl className="rec-aul-kv">
        {lineas.map((l) => <div key={l.rotulo}><dt>{l.rotulo}</dt><dd>{l.valor}</dd></div>)}
      </dl>
      {pie ? (
        <p className="rec-aul-nodo-pie" data-tono={tono}>
          {tono === "aviso" ? <AlertTriangle size={13} aria-hidden /> : null}
          {tono === "listo" ? <CheckCircle2 size={13} aria-hidden /> : null}
          {pie}
        </p>
      ) : null}
    </li>
  );
}

function Arco({ texto, tono }: { texto: string; tono?: Tono }) {
  return (
    <li className="rec-aul-arco" data-tono={tono} aria-hidden>
      <span>{texto}</span>
      <svg width="60" height="12" viewBox="0 0 60 12"><path d="M0 6h54M48 1l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
    </li>
  );
}

const Huella = ({ valor }: { valor: string | null | undefined }) => {
  const corta = huellaCorta(valor);
  return corta ? <span className="rec-aul-etiqueta" title={valor ?? undefined}>{corta}</span> : <>Sin huella</>;
};

export function FlujoDelOrigen({ origen, payload }: { origen: CollectionOrigen; payload: CollectionStatePayload | null }) {
  const vigencia = vigenciaDelOrigen(origen);
  const deployment = payload?.state.deployment ?? null;
  const recibo = payload?.handoff ?? deployment?.handoff ?? null;
  const modulo = origen.fuente.modulo || "calc-muestra";
  const fechaFuente = fechaDelSorteo(origen.fuente.fecha || origen.fuente.run_id);
  const resorteo = origen.sorteo_vigente?.desfasado
    ? fechaDelSorteo(origen.sorteo_vigente.generado_at || origen.sorteo_vigente.fecha || origen.sorteo_vigente.run_id)
    : "";
  const fechaPlan = fechaDelSorteo(origen.plan.fecha || origen.plan.run_id);
  const cobertura = origen.resumen.fichas_cobertura;
  const cambio = origen.estado === "cambio";

  // La causa y su acción se dicen una vez, en el panel Conexión (auditoría M44): la cadena sólo marca dónde está el
  // desfase. Rehacer la selección aleatoria sí se nombra aquí, porque es un hecho de la fuente con fecha.
  const pieFuente = origen.sorteo_vigente?.desfasado
    ? (resorteo ? `Se rehízo la selección aleatoria el ${resorteo}` : "Se rehízo la selección aleatoria")
    : undefined;

  const estadoRecibo = !recibo
    ? "Sin entregar"
    : deployment?.status === "stale" ? "Desactualizado: la campaña cambió después de entregar" : "Al día";

  return (
    <Panel
      className="rec-aul-origen-flujo"
      data-qa-geometry-member
      title={<><Database size={16} aria-hidden /> Cadena de entrega</>}
    >
      <ol
        className="rec-aul-flujo"
        aria-label="De dónde sale la lista y a quién se entrega"
        data-qa-geometry-group="material-campo/aulas/origen/fuente/flujo"
        data-qa-geometry-contract="equal"
      >
        <Nodo
          modulo={modulo}
          nombre={origen.fuente.modulo ? nombreDelModulo(origen.fuente.modulo) : "Sin fuente"}
          titulo={fechaFuente ? `Selección del ${fechaFuente}` : origen.fuente.disponible ? "Selección vigente" : "Sin selección"}
          lineas={[
            { rotulo: "Unidades", valor: origen.fuente.unidades === null ? "Sin dato" : miles(origen.fuente.unidades) },
            { rotulo: "Huella", valor: <Huella valor={origen.fingerprint_actual} /> },
          ]}
          pie={pieFuente}
          tono={pieFuente || cambio ? "aviso" : undefined}
        />
        <Arco texto="siembra" tono={cambio ? "aviso" : undefined} />
        <Nodo
          modulo="material-campo"
          nombre="Material de campo"
          titulo="Esta campaña"
          lineas={[
            { rotulo: "Lista", valor: origen.plan.existe ? `${miles(origen.plan.unidades)} ${origen.plan.unidades === 1 ? "unidad" : "unidades"}` : "Sin plan" },
            { rotulo: "Selección del plan", valor: fechaPlan || "Sin fecha" },
            { rotulo: "Huella guardada", valor: <Huella valor={origen.fingerprint_plan ?? origen.plan.huella_registrada} /> },
            {
              rotulo: "Accesos",
              // Con la comprobación de la fila de Vinculación (M43), no con la cobertura guardada.
              valor: deployment ? `${miles(Math.min(unidadesConAcceso(deployment).size, deployment.coverage.units_total))} de ${miles(deployment.coverage.units_total)}` : "Sin preparar",
            },
            { rotulo: "Fichas", valor: origen.plan.existe ? `${miles(cobertura.unidades_cubiertas)} de ${miles(origen.plan.unidades)}` : "Sin plan" },
          ]}
          pie={vigencia.tono === "al-dia" ? "Al día con la fuente" : vigencia.tono === "cambio" ? undefined : vigencia.titulo}
          tono={vigencia.tono === "al-dia" ? "listo" : vigencia.tono === "cambio" ? "aviso" : undefined}
        />
        <Arco texto="entrega con recibo" />
        <Nodo
          modulo="monitoreo"
          nombre="Monitoreo"
          titulo="Insumos › Fuentes"
          lineas={[
            { rotulo: "Recibo", valor: recibo ? fechaDelSorteo(recibo.handed_off_at) || recibo.handed_off_at : "Sin recibo" },
            { rotulo: "Plan", valor: recibo ? <Huella valor={recibo.plan_fingerprint} /> : "Sin entregar" },
            { rotulo: "Estado", valor: estadoRecibo },
          ]}
        />
      </ol>
      {cambio ? (
        <CifrasEnTarjeta
          grupo="material-campo/aulas/origen/fuente/diferencias"
          cifras={[
            { id: "entran", rotulo: "Entran", valor: miles(origen.resumen.altas) },
            { id: "salen", rotulo: "Salen", valor: miles(origen.resumen.bajas) },
            { id: "cambian", rotulo: "Cambian", valor: miles(origen.resumen.campos), nota: origen.resumen.roles ? `y ${miles(origen.resumen.roles)} de rol` : undefined },
          ]}
        />
      ) : null}
    </Panel>
  );
}
