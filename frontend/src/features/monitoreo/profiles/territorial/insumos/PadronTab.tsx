import { memo, useMemo } from "react";
import { Users } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { construirPadron, estadoDeExcepcion, ROTULO_DE_ESTADO } from "./padronModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import "./insumos.css";
import { useEnvioPorCuotas } from "../navegacion/envioPorCuotas";
import { Fecha } from "../../../../../components/Fecha";
import { SIN_CIFRA } from "../../../../../lib/formatoNumero";

/**
 * Insumos › Padrón (territorial.md §3.3): quién está en el padrón y cuánto
 * trajo cada código, y los códigos de la base que no están (con enlace a
 * Conciliación). El DNI del archivo nunca se muestra. Reemplazar el padrón
 * sigue en su sub-vista (`panel=archivo`).
 */
function PadronTabImpl({
  reports,
  state,
  onReemplazar,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  onReemplazar: () => void;
}) {
  const porCuotas = useEnvioPorCuotas();
  const modelo = useMemo(() => construirPadron(state, reports), [reports, state]);
  const [, escribirFoco] = useFocoMonitoreo();
  // Estado solo dice la excepción (sin casos, fuera de la base): si ningún código la tiene, la columna entera quedaba vacía.
  const conExcepcion = modelo.conCasos && modelo.filas.some((fila) => estadoDeExcepcion(fila.estado) != null);

  return (
    <section
      className={`mon-ins mon-ins-padron${modelo.disponible ? "" : " mon-ins--vacio"}`}
      aria-label="Padrón"
      data-audit-ready={modelo.disponible ? "monitoreo-territorial-insumos-padron" : "vacio:sin-padron"}
      data-qa-geometry-group="territorial-insumos-padron"
      data-qa-geometry-contract="intrinsic"
    >
      {modelo.disponible ? (
        <BloqueDeMonitoreo
          marco="kit"
          className="mon-ins-panel"
          aria-labelledby="mon-ins-padron"
          data-qa-geometry-member="padron"
          antetitulo={<RotuloDePestana />}
          titulo={modelo.archivo.nombre || "Padrón de aplicadores"}
          tituloId="mon-ins-padron"
          bajada={[
            `${fmt(modelo.archivo.personas)} personas`,
            modelo.archivo.formato ? `códigos ${modelo.archivo.formato}` : "",
            modelo.archivo.subido ? `subido el ${modelo.archivo.subido}` : "",
          ].filter(Boolean).join(", ")}
          acciones={<button data-estilo-propio type="button" className="mon-ins-boton" onClick={onReemplazar}>Reemplazar padrón</button>}
        >
          <div className="mon-ins-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Padrón, con desplazamiento">
            <table className="mon-ins-tabla">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Nombre</th>
                  <th scope="col" className="is-num">Casos</th>
                  {porCuotas ? null : <th scope="col" className="is-num">UMP con casos</th>}
                  <th scope="col">Último</th>
                  {conExcepcion ? <th scope="col">Estado</th> : null}
                </tr>
              </thead>
              <tbody>
                {modelo.filas.map((fila) => (
                  <tr key={fila.codigo} className={`is-${fila.estado}`}>
                    <th scope="row">{fila.codigo}</th>
                    <td>{fila.nombre}</td>
                    <td className="is-num">{modelo.conCasos ? fmt(fila.casos) : "—"}</td>
                    {porCuotas ? null : <td className="is-num">{modelo.conCasos ? fmt(fila.umps) : "—"}</td>}
                    <td><Fecha valor={fila.ultimoIso}>{fila.ultimo || SIN_CIFRA}</Fecha></td>
                    {conExcepcion ? <td><EstadoDelCodigo estado={estadoDeExcepcion(fila.estado)} /></td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </BloqueDeMonitoreo>
      ) : (
        <section className="mon-ins-panel" aria-label="Sin padrón">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Users size={18} />}
            titulo="Sin padrón de aplicadores"
            descripcion="Con el padrón, cada código de la base se lee con su nombre."
            accion={
              <button data-estilo-propio type="button" className="mon-ins-boton is-primario" onClick={onReemplazar}>Subir padrón</button>
            }
          />
        </section>
      )}

      <BloqueDeMonitoreo
        marco="kit"
        className="mon-ins-panel mon-ins-lateral"
        aria-labelledby="mon-ins-fuera"
        data-qa-geometry-member="fuera"
        titulo={<>Códigos fuera del padrón <span className="mon-ter-cuenta">{fmt(modelo.fueraDelPadron.length)}</span></>}
        tituloId="mon-ins-fuera"
      >
        {modelo.fueraDelPadron.length ? (
          <ul className="mon-ins-lista">
            {modelo.fueraDelPadron.map((item) => <li key={item.codigo}><span className="mon-ins-clave">{item.codigo}</span><span className="mon-ins-lista-cifra">{fmt(item.casos)} {item.casos === 1 ? "caso" : "casos"}</span></li>)}
          </ul>
        ) : (
          <p className="mon-ins-base">Todos los códigos de la base están en el padrón.</p>
        )}
        {modelo.fueraDelPadron.length ? (
          <button data-estilo-propio type="button" className="mon-ins-boton" onClick={() => escribirFoco(null, { seccion: "control", pestana: "conciliacion", panel: null })}>Conciliar en Control › Conciliación</button>
        ) : null}
      </BloqueDeMonitoreo>
    </section>
  );
}

function EstadoDelCodigo({ estado }: { estado: ReturnType<typeof estadoDeExcepcion> }) {
  if (!estado) return null;
  return <EstadoChip label={ROTULO_DE_ESTADO[estado]} tone={estado === "anulado" ? "danger" : "neutral"} />;
}

export const PadronTab = memo(PadronTabImpl);
