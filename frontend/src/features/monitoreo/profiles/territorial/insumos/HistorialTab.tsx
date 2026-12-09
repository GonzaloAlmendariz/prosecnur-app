import { memo, useMemo, type CSSProperties } from "react";
import { History } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { fechaYHoraDeLima, fmt, fmtConSigno } from "../rotulos";
import { construirHistorial } from "./historialModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import "./insumos.css";

/**
 * Insumos › Historial (territorial.md §3.4): cada lectura con lo que trajo y lo
 * nuevo respecto de la anterior de la misma fuente; al costado, la serie de la
 * fuente activa y las otras acciones registradas. Horas en Lima.
 */
function HistorialTabImpl({
  reports,
  state,
  fuenteActiva,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  fuenteActiva: string;
}) {
  const modelo = useMemo(() => construirHistorial(state, reports, fuenteActiva), [fuenteActiva, reports, state]);
  // N43: Conexiones muestra la última lectura de la fuente aunque no haya entradas anotadas (un proyecto que llegó
  // con su corte pero sin el historial). El vacío lo dice en vez de negar que hubo lecturas.
  const ultimaLectura = useMemo(() => {
    const fechas = [...(state?.sources ?? []).map((fuente) => String(fuente.last_sync_at ?? "")), String(state?.synced_at ?? "")].filter(Boolean).sort();
    return fechas.length ? fechaYHoraDeLima(fechas[fechas.length - 1]) : "";
  }, [state]);

  return (
    <section
      className="mon-ins mon-ins-historial"
      aria-label="Historial"
      data-audit-ready={modelo.lecturas.length ? "monitoreo-territorial-insumos-historial" : "vacio:sin-lecturas"}
      data-qa-geometry-group="territorial-insumos-historial"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className={`mon-ins-panel${modelo.lecturas.length ? "" : " is-vacio"}`}
        aria-labelledby="mon-ins-lecturas"
        data-qa-geometry-member="lecturas"
        antetitulo={<RotuloDePestana />}
        titulo={<>Lecturas de las fuentes <span className="mon-ter-cuenta">{fmt(modelo.lecturas.length)}</span></>}
        tituloId="mon-ins-lecturas"
      >
        {modelo.lecturas.length ? (
          <div className="mon-ins-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Lecturas, con desplazamiento">
            <table className="mon-ins-tabla">
              <thead>
                <tr>
                  <th scope="col">Cuándo</th>
                  <th scope="col">Acción</th>
                  <th scope="col">Fuente</th>
                  <th scope="col" className="is-num">Respuestas</th>
                  <th scope="col" className="is-num">Nuevas</th>
                  <th scope="col">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {modelo.lecturas.map((lectura) => (
                  <tr key={lectura.id} className={`is-${lectura.tono}`}>
                    <th scope="row">{lectura.cuando || "—"}</th>
                    <td>{lectura.accion}</td>
                    <td>{lectura.fuente}</td>
                    <td className="is-num">{lectura.accion === "Traer" ? fmt(lectura.respuestas) : "—"}</td>
                    <td className="is-num">{lectura.nuevas == null ? "—" : fmtConSigno(lectura.nuevas)}</td>
                    <td>{lectura.resultado}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EstadoVacio
            tamano="normal"
            icono={<History size={20} />}
            titulo={ultimaLectura ? "Sin lecturas anotadas" : "Todavía no hay lecturas registradas"}
            descripcion={ultimaLectura
              ? `La última lectura de las fuentes es del ${ultimaLectura} y llegó con el proyecto, sin su historial. Cada lectura que traiga "Actualizar" desde aquí queda anotada en esta tabla.`
              : "Cada vez que Conexiones trae respuestas de una fuente, la lectura queda anotada aquí."}
          />
        )}
      </BloqueDeMonitoreo>

      <div className="mon-ins-derecha is-historial" data-qa-geometry-member="lateral" data-qa-geometry-group="territorial-insumos-historial-lateral" data-qa-geometry-contract="intrinsic">
        {modelo.serie.length > 1 ? (
          <BloqueDeMonitoreo marco="kit" className="mon-ins-panel is-serie" aria-labelledby="mon-ins-serie" titulo="Respuestas en cada lectura" tituloId="mon-ins-serie">
            <SerieDeLecturas serie={modelo.serie} />
          </BloqueDeMonitoreo>
        ) : null}
        <BloqueDeMonitoreo marco="kit" className="mon-ins-panel" aria-labelledby="mon-ins-otras" titulo="Otras acciones registradas" tituloId="mon-ins-otras">
          {modelo.otras.length ? (
            <ul className="mon-ins-lista">
              {modelo.otras.map((accion) => <li key={accion.id}><small className="mon-ins-fecha">{accion.cuando}</small><span>{accion.texto}</span></li>)}
            </ul>
          ) : (
            <p className="mon-ins-base">Sin subsanaciones ni anulaciones.</p>
          )}
        </BloqueDeMonitoreo>
      </div>
    </section>
  );
}

/**
 * Las respuestas que trajo cada lectura, en columnas sobre un eje mínimo (el
 * máximo, la mitad y el cero, con sus guías) y la primera y la última fecha
 * debajo. Las columnas crecen desde la base en un barrido de izquierda a
 * derecha (`--t`, de 0 a 1 según su lugar); con movimiento reducido aparecen
 * enteras.
 */
function SerieDeLecturas({ serie }: { serie: ReadonlyArray<{ cuando: string; respuestas: number }> }) {
  const maximo = Math.max(1, ...serie.map((punto) => punto.respuestas));
  const ancho = serie.length * 10;
  const ultimo = serie.at(-1);
  return (
    <figure className="mon-ins-serie">
      <span className="mon-ins-serie-eje" aria-hidden="true">
        <b>{fmt(maximo)}</b>
        <b>{fmt(Math.round(maximo / 2))}</b>
        <b>0</b>
      </span>
      <svg
        className="mon-ins-serie-grande"
        viewBox={`0 0 ${ancho} 60`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`De ${fmt(serie[0]?.respuestas)} a ${fmt(ultimo?.respuestas)} respuestas en ${fmt(serie.length)} lecturas`}
      >
        <g className="mon-ins-serie-guias" aria-hidden="true">
          <line x1={0} x2={ancho} y1={0.5} y2={0.5} />
          <line x1={0} x2={ancho} y1={30} y2={30} />
          <line x1={0} x2={ancho} y1={59.5} y2={59.5} className="is-base" />
        </g>
        {serie.map((punto, indice) => (
          <rect
            key={`${punto.cuando}-${indice}`}
            x={indice * 10 + 1}
            width={8}
            y={60 - (punto.respuestas / maximo) * 60}
            height={(punto.respuestas / maximo) * 60}
            style={{ "--t": serie.length > 1 ? indice / (serie.length - 1) : 0 } as CSSProperties}
          />
        ))}
      </svg>
      <figcaption className="mon-ins-serie-fechas">
        <span>{serie[0]?.cuando}</span>
        <span>{ultimo?.cuando}</span>
      </figcaption>
    </figure>
  );
}

export const HistorialTab = memo(HistorialTabImpl);
