import { memo, useMemo, useState, type CSSProperties } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { Termino } from "../../../../../components/Termino";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import {
  apiMonitoreoTerritorialProductionAnnulmentApply, apiMonitoreoTerritorialProductionAnnulmentRevert,
  type MonitoreoState,
  type MonitoreoTerritorialDashboard,
  type MonitoreoTerritorialPhase,
} from "../../../../../api/client";
import { fmt } from "../rotulos";
import { construirAnulaciones, type TarjetaDeAnulacion, type TonoDeEstado } from "./anulacionesModel";
import { avisarConDeshacer } from "../../../../../components/avisoConDeshacer";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import "./anulaciones.css";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../../../components/ModuleCommandBar";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";

const TONO_DE_ESTADO: Record<TonoDeEstado, ChromeStatusTone> = { ok: "success", info: "info", alerta: "warn", neutro: "neutral" };

/**
 * Control › Anulaciones (territorial.md §3.12): lo que quedó fuera del conteo
 * por distrito, una tarjeta por anulación activa con «Revertir» (en dos pasos)
 * y la tabla de UMP afectadas con su estado actual.
 */
function AnulacionesTabImpl({
  reports,
  phase,
  onStateChange,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  phase: MonitoreoTerritorialPhase;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const modelo = useMemo(() => construirAnulaciones(reports), [reports]);
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [error, setError] = useState("");
  const maximo = Math.max(1, ...modelo.porDistrito.map((item) => item.casos));

  if (!modelo.activas.length && !modelo.casosFuera) {
    return (
      <section className="mon-anu mon-anu--vacio" data-audit-ready="vacio:sin-anulaciones" aria-label="Anulaciones">
        <div className="mon-anu-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<ShieldCheck size={18} />}
            titulo="Ningún caso anulado en esta fase"
            descripcion="Un caso o la producción de un encuestador se anulan desde Control › Bandeja o Control › Equipo."
          />
          {modelo.revertidas ? <p className="mon-anu-revertidas">{fmt(modelo.revertidas)} anulaciones revertidas.</p> : null}
        </div>
      </section>
    );
  }

  const revertir = async (id: string) => {
    setEnCurso(id);
    setError("");
    try {
      const resultado = await apiMonitoreoTerritorialProductionAnnulmentRevert({ id, phase, reason: "Revertida desde Control › Anulaciones" });
      onStateChange?.(resultado.state);
      const anulacion = reports?.production_annulments?.entries?.find((entrada) => entrada.id === id);
      if (anulacion) {
        const { scope, responsible_key, responsible_label, response_id, response_label, reason, note } = anulacion;
        avisarConDeshacer("Anulación revertida, los casos vuelven a contar", async () => {
          const vuelta = await apiMonitoreoTerritorialProductionAnnulmentApply({
            phase, scope, responsible_key, responsible_label, response_id, response_label, reason: reason ?? "", note,
          });
          onStateChange?.(vuelta.state);
        });
      }
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : String(fallo));
    } finally {
      setEnCurso(null);
    }
  };

  return (
    <section
      className="mon-anu"
      aria-label="Anulaciones"
      data-audit-ready="monitoreo-territorial-control-anulaciones"
      data-qa-geometry-group="territorial-anulaciones"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-anu-izquierda" data-qa-geometry-member="resumen">
        <section className="mon-anu-panel" aria-labelledby="mon-anu-fuera">
          <RotuloDePestana />
          <h3 id="mon-anu-fuera" className="mon-anu-cifra">
            <CifraQueCuenta as="b" valor={modelo.casosFuera} formato={fmt} />
            <span>{modelo.casosFuera === 1 ? "caso fuera del conteo" : "casos fuera del conteo"}</span>
          </h3>
          <p className="mon-anu-base">
            En {fmt(modelo.umpsAfectadas)} UMP, por {fmt(modelo.activas.length)} {modelo.activas.length === 1 ? "anulación activa" : "anulaciones activas"}. No cuentan para la meta mientras sigan anulados.
          </p>
          {modelo.porDistrito.length ? (
            <div className="mon-anu-distritos">
              <span className="mon-anu-subtitulo">Por distrito</span>
              <ul className="mon-anu-barras">
                {modelo.porDistrito.map((item, indice) => (
                  <li key={item.distrito}>
                    <span>{item.distrito}</span>
                    <span className="mon-anu-barra" aria-hidden="true">
                      <i data-entra="llena" style={{ width: `${(item.casos / maximo) * 100}%`, "--i": indice } as CSSProperties} />
                    </span>
                    <b>{fmt(item.casos)}</b>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
        {error ? <p className="mon-anu-error" role="alert">{error}</p> : null}
        <ul className="mon-anu-tarjetas" aria-label="Anulaciones activas" data-qa-geometry-group="territorial-anulaciones-tarjetas" data-qa-geometry-contract="equal">
          {modelo.activas.map((tarjeta) => (
            <li key={tarjeta.id} className="mon-anu-panel mon-anu-tarjeta">
              <header>
                <span className="mon-anu-quien">
                  <span className="mon-anu-alcance">{tarjeta.alcance === "caso" ? "Un caso" : "Producción completa"}</span>
                  <strong>{tarjeta.quien}</strong>
                </span>
                <small>{tarjeta.cuando}</small>
              </header>
              <ImpactoDeTarjeta tarjeta={tarjeta} />
              {tarjeta.motivo ? (
                <p className="mon-anu-motivo"><span>Motivo</span>{tarjeta.motivo}</p>
              ) : null}
              <button data-estilo-propio type="button" className="mon-anu-boton" title="Los casos vuelven a contar" disabled={enCurso != null} onClick={() => { void revertir(tarjeta.id); }}>
                {enCurso === tarjeta.id ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null}
                Revertir
              </button>
            </li>
          ))}
        </ul>
        {modelo.revertidas ? <p className="mon-anu-base">{fmt(modelo.revertidas)} anulaciones revertidas antes.</p> : null}
      </div>

      <BloqueDeMonitoreo
        marco="kit"
        className="mon-anu-panel mon-anu-tabla-panel"
        aria-labelledby="mon-anu-umps"
        data-qa-geometry-member="umps"
        titulo="UMP afectadas"
        tituloId="mon-anu-umps"
        bajada="Cuántos casos perdió cada UMP y cómo queda su cuota sin ellos"
      >
        {/* W8: la tabla no desplaza por su lado; la pestaña entera desplaza con el área de trabajo. */}
        <div className="mon-anu-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-anu-tabla">
            <thead>
              <tr>
                <th scope="col"><Termino>UMP</Termino></th>
                <th scope="col">Manzana</th>
                <th scope="col">Distrito</th>
                <th scope="col" className="is-num">Casos anulados</th>
                <th scope="col" className="is-num">Con consentimiento</th>
                <th scope="col">Cuota hoy</th>
              </tr>
            </thead>
            <tbody>
              {modelo.umps.map((item) => (
                <tr key={item.clave}>
                  <th scope="row">{item.ump || "—"}</th>
                  <td>{item.manzana || "—"}</td>
                  <td>{item.distrito}</td>
                  <td className="is-num">{fmt(item.anuladas)}</td>
                  <td className="is-num">{fmt(item.validasAnuladas)}</td>
                  <td className="mon-anu-cuota">
                    <EstadoChip label={item.estadoActual} tone={TONO_DE_ESTADO[item.tono]} />
                    {/* Con la tabla angosta (`@container mon-anu-tabla`) la cuota es un punto de color y su forma corta. */}
                    <span className="mon-anu-cuota-corta" data-tono={item.tono} title={item.estadoActual}>
                      <i aria-hidden="true" />
                      {item.estadoCorto}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </BloqueDeMonitoreo>
    </section>
  );
}

function ImpactoDeTarjeta({ tarjeta }: { tarjeta: TarjetaDeAnulacion }) {
  const cifras = [
    { rotulo: "Casos", valor: tarjeta.casos },
    { rotulo: "Con consentimiento", valor: tarjeta.validos },
    { rotulo: "UMP", valor: tarjeta.umps },
  ];
  if (cifras.every((cifra) => cifra.valor == null)) return <span className="mon-anu-base">Sin el detalle del impacto</span>;
  return (
    <dl className="mon-anu-impacto">
      {cifras.map((cifra) => (
        <div key={cifra.rotulo}>
          <dt>{cifra.rotulo}</dt>
          <dd>{cifra.valor == null ? "—" : fmt(cifra.valor)}</dd>
        </div>
      ))}
    </dl>
  );
}

export const AnulacionesTab = memo(AnulacionesTabImpl);
