import { memo, useMemo, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import {
  apiMonitoreoTerritorialReconciliationBatch,
  type MonitoreoState,
  type MonitoreoTerritorialDashboard,
  type MonitoreoTerritorialPhase,
  type MonitoreoTerritorialReconciliationBatchChange,
} from "../../../../../api/client";
import { fmt } from "../rotulos";
import {
  cambioDeUmp,
  cambiosDeCodigo,
  construirConciliacion,
  type Conciliacion,
  type ConciliacionDeCodigo,
} from "./conciliacionModel";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import "./conciliacion.css";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";

type Aviso = { tono: "ok" | "error"; texto: string } | null;

/**
 * Control › Conciliación (territorial.md §3.13): dos paneles iguales, Códigos
 * y UMP declarada, cada uno con sus cifras, lo que falta conciliar con su
 * selector y las conciliaciones hechas. Al pie, las sospechas espaciales en
 * cola, que siguen en su sub-vista.
 */
function ConciliacionTabImpl({
  reports,
  state,
  phase,
  onStateChange,
  onEspacial,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  phase: MonitoreoTerritorialPhase;
  onStateChange?: (state: MonitoreoState) => void;
  onEspacial: () => void;
}) {
  const modelo = useMemo(() => construirConciliacion(reports, state), [reports, state]);
  const porCuotas = useEnvioPorCuotas();
  const [elecciones, setElecciones] = useState<Record<string, string>>({});
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const espaciales = reports?.spatial_reconciliation?.metrics?.in_queue ?? reports?.spatial_reconciliation?.metrics?.candidates ?? null;

  const enviar = async (clave: string, cambios: MonitoreoTerritorialReconciliationBatchChange[], exito: string) => {
    if (!cambios.length) return;
    setEnCurso(clave);
    setAviso(null);
    try {
      const resultado = await apiMonitoreoTerritorialReconciliationBatch(cambios);
      const fallidos = resultado.failed?.length ?? 0;
      if (resultado.state) onStateChange?.(resultado.state);
      setAviso(fallidos ? { tono: "error", texto: `${fmt(fallidos)} de ${fmt(cambios.length)} cambios no se aplicaron.` } : { tono: "ok", texto: exito });
      const aplicados = new Set((resultado.applied ?? []).map((item) => item.client_id));
      const quitar = cambios.filter((cambio) => aplicados.has(cambio.client_id)).map((cambio) => ({ ...cambio, quitar: true }));
      if (quitar.length) {
        avisarConDeshacer(exito.replace(/\.$/, ""), async () => {
          const vuelta = await apiMonitoreoTerritorialReconciliationBatch(quitar);
          if (vuelta.state) onStateChange?.(vuelta.state);
          setAviso(null);
          if (vuelta.failed?.length) throw new Error(vuelta.failed[0].message);
        });
      }
    } catch (error) {
      setAviso({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setEnCurso(null);
    }
  };

  return (
    <section
      className="mon-con"
      aria-label="Conciliación"
      data-audit-ready="monitoreo-territorial-control-conciliacion"
    >
      {aviso ? <p className={`mon-con-aviso is-${aviso.tono}`} role={aviso.tono === "error" ? "alert" : "status"}>{aviso.texto}</p> : null}

      <div className={porCuotas ? "mon-con-paneles is-uno" : "mon-con-paneles"} data-qa-geometry-group="territorial-conciliacion" data-qa-geometry-contract="equal">

      <BloqueDeMonitoreo
        marco="kit"
        className="mon-con-panel"
        aria-labelledby="mon-con-codigos"
        data-qa-geometry-member="codigos"
        data-qa-geometry-group="territorial-conciliacion-codigos"
        data-qa-geometry-contract="intrinsic"
        antetitulo={<RotuloDePestana />}
        titulo="Códigos"
        tituloId="mon-con-codigos"
      >
        {!modelo.codigos.disponible ? (
          <p className="mon-con-base">El corte no trae el cruce de códigos con el padrón.</p>
        ) : (
          <>
            {/* Las cifras van al cuerpo, a todo el ancho del panel, en los dos
                paneles: en la ranura de acciones quedaban arriba a la derecha en
                UMP y partidas en dos filas angostas bajo el título en Códigos. */}
            <Cifras
              items={[
                ["En la base", modelo.codigos.enBase],
                ["Reconocidos", modelo.codigos.reconocidos],
                ["Sin reconocer", modelo.codigos.sinReconocerTotal],
                ["Códigos conciliados", modelo.codigos.conciliados],
                ["Casos conciliados", modelo.codigos.casosConciliados],
              ]}
            />
            <h4 className="mon-con-subtitulo">
              Sin reconocer
              {modelo.codigos.sinReconocerTotal > modelo.codigos.sinReconocer.length ? (
                <span className="mon-ter-cuenta">los {fmt(modelo.codigos.sinReconocer.length)} más frecuentes de {fmt(modelo.codigos.sinReconocerTotal)}</span>
              ) : null}
            </h4>
            {modelo.codigos.sinReconocer.length ? (
              <ul className="mon-con-pendientes">
                {modelo.codigos.sinReconocer.map((codigo) => {
                  const clave = `codigo:${codigo.normalizado}`;
                  const elegido = modelo.padron.find((opcion) => opcion.codigo === elecciones[clave]) ?? null;
                  return (
                    <li key={clave}>
                      <span className="mon-con-escrito">"{codigo.codigo}" <small>{fmt(codigo.casos)} {codigo.casos === 1 ? "caso" : "casos"}</small></span>
                      <label>
                        <span className="pulso-sr-only">Código del padrón para "{codigo.codigo}"</span>
                        <select value={elecciones[clave] ?? ""} onChange={(event) => { const valor = event.currentTarget.value; setElecciones((previas) => ({ ...previas, [clave]: valor })); }}>
                          <option value="">Elegir del padrón</option>
                          {modelo.padron.map((opcion) => <option key={opcion.codigo} value={opcion.codigo}>{opcion.codigo}, {opcion.nombre}</option>)}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="mon-con-boton"
                        disabled={!elegido || !codigo.responseIds.length || enCurso != null}
                        title={!codigo.responseIds.length ? "El corte no trae las respuestas de este código" : undefined}
                        onClick={() => {
                          if (elegido) void enviar(clave, cambiosDeCodigo(codigo, elegido, phase), `"${codigo.codigo}" quedó conciliado con ${elegido.codigo}.`);
                        }}
                      >
                        {enCurso === clave ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                        Conciliar
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mon-con-base">Todos los códigos de la base están en el padrón.</p>
            )}
            <ListaDeCodigosConciliados conciliaciones={modelo.codigos.conciliaciones} />
          </>
        )}
      </BloqueDeMonitoreo>

      {/* N30: en un envío por cuotas no hay UMP que conciliar; los códigos toman el ancho. */}
      {porCuotas ? null : (
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-con-panel"
        aria-labelledby="mon-con-umps"
        data-qa-geometry-member="umps"
        data-qa-geometry-group="territorial-conciliacion-umps"
        data-qa-geometry-contract="intrinsic"
        titulo="UMP declarada"
        tituloId="mon-con-umps"
      >
        {!modelo.umps.disponible ? (
          <p className="mon-con-base">El corte no trae la UMP declarada por las respuestas.</p>
        ) : (
          <>
            <Cifras
              items={[
                ["Valores", modelo.umps.valores],
                ["Cruzan", modelo.umps.cruzan],
                ["Conciliados", modelo.umps.conciliados],
                ["Sin cruce", modelo.umps.sinCruce.length],
              ]}
            />
            <h4 className="mon-con-subtitulo">Sin cruce con la ruta</h4>
            {modelo.umps.sinCruce.length ? (
              <ul className="mon-con-pendientes">
                {modelo.umps.sinCruce.map((valor) => {
                  const clave = `ump:${valor.normalizado || valor.valor}`;
                  const destino = modelo.ruta.find((opcion) => opcion.idManzana === elecciones[clave]) ?? null;
                  return (
                    <li key={clave}>
                      <span className="mon-con-escrito">"{valor.valor}" <small>{fmt(valor.casos)} {valor.casos === 1 ? "caso" : "casos"}</small></span>
                      <label>
                        <span className="pulso-sr-only">UMP de la ruta para "{valor.valor}"</span>
                        <select value={elecciones[clave] ?? ""} onChange={(event) => { const v = event.currentTarget.value; setElecciones((previas) => ({ ...previas, [clave]: v })); }}>
                          <option value="">Elegir de la ruta</option>
                          {modelo.ruta.map((opcion) => <option key={opcion.idManzana} value={opcion.idManzana}>{opcion.rotulo}</option>)}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="mon-con-boton"
                        disabled={!destino || enCurso != null}
                        onClick={() => {
                          if (destino) void enviar(clave, [cambioDeUmp(valor, destino, phase)], `"${valor.valor}" quedó conciliado con la UMP ${destino.ump}.`);
                        }}
                      >
                        {enCurso === clave ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                        Conciliar
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mon-con-base">Todas las UMP declaradas cruzan con la ruta.</p>
            )}
            <ListaDeConciliaciones titulo="Conciliados" conciliaciones={modelo.umps.conciliaciones} />
          </>
        )}
      </BloqueDeMonitoreo>
      )}
      </div>

      <footer className="mon-con-pie">
        <span>
          {espaciales == null
            ? "El corte no trae las sospechas espaciales."
            : espaciales === 1
              ? "1 sospecha espacial en cola."
              : `${fmt(espaciales)} sospechas espaciales en cola.`}
        </span>
        <button type="button" className="mon-con-enlace" onClick={onEspacial}>Revisar sospechas espaciales</button>
      </footer>
    </section>
  );
}

/** Las cifras del panel, cada una con su rótulo, en vez de una cadena con "·". */
function Cifras({ items }: { items: ReadonlyArray<readonly [string, number]> }) {
  return (
    <dl className={`mon-con-cifras${items.length === 5 ? " is-cinco" : ""}`}>
      {items.map(([rotulo, valor]) => (
        <div key={rotulo}>
          <dt>{rotulo}</dt>
          <dd>{fmt(valor)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** El título de una lista con su conteo al lado. */
function TituloDeLista({ titulo, items }: { titulo: string; items: readonly unknown[] }) {
  return <h4 className="mon-con-subtitulo">{titulo} <span className="mon-ter-cuenta">{fmt(items.length)}</span></h4>;
}

function ListaDeConciliaciones({ titulo, conciliaciones }: { titulo: string; conciliaciones: readonly Conciliacion[] }) {
  if (!conciliaciones.length) return null;
  return (
    <>
      <TituloDeLista titulo={titulo} items={conciliaciones} />
      <ul className="mon-con-hechas" data-qa-geometry-capacity="owned">
        {conciliaciones.map((item, indice) => (
          <li key={`${item.escrito}-${indice}`}>
            <span>"{item.escrito}"</span>
            <ArrowRight size={13} aria-label="asignado a" />
            <span>{item.asignado}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function textoDeCasos(casos: number): string {
  return `${fmt(casos)} ${casos === 1 ? "caso" : "casos"}`;
}

/**
 * Una fila por código escrito, aunque tenga varias entradas, con los casos que
 * concilia en el corte. Una asignación guardada que no toca ninguna respuesta
 * del corte lo dice al lado.
 */
function ListaDeCodigosConciliados({ conciliaciones }: { conciliaciones: readonly ConciliacionDeCodigo[] }) {
  if (!conciliaciones.length) return null;
  return (
    <>
      <TituloDeLista titulo="Códigos conciliados" items={conciliaciones} />
      <ul className="mon-con-hechas" data-qa-geometry-capacity="owned">
        {conciliaciones.map((item, indice) => (
          <li key={`${item.escrito}-${indice}`}>
            <span className="mon-con-escrito">"{item.escrito}" {item.casos != null ? <small>{textoDeCasos(item.casos)}</small> : null}</span>
            <ArrowRight size={13} aria-label="asignado a" />
            <span>
              {item.asignaciones.map((asignacion) => (
                <span key={asignacion.asignado} className={`mon-con-asignado${asignacion.enCorte ? "" : " is-fuera-del-corte"}`}>
                  {asignacion.asignado}
                  {asignacion.enCorte ? null : <small> sin casos en el corte</small>}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export const ConciliacionTab = memo(ConciliacionTabImpl);
