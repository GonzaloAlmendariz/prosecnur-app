import { memo, useMemo } from "react";
import { Target } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../../../components/ModuleCommandBar";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { construirCuotas } from "./cuotasModel";
import { normalizarCuotasDeclaradas } from "../../../../../api/monitoreoTerritorialCuotas";
import { CuotasDeModeloDeclaradas } from "./ModeloCuotasDeclaradas";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import "./modelo.css";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";

function textoDeRegla(valor: boolean | null): string {
  if (valor == null) return "Sin dato en este corte";
  return valor ? "Sí" : "No";
}

function tonoDeRegla(valor: boolean | null): ChromeStatusTone {
  if (valor == null) return "neutral";
  return valor ? "success" : "warn";
}

/**
 * Modelo › Cuotas (territorial.md §3.5b): las variables de cuota, la plantilla
 * por UMP, la cuota por distrito y las reglas con que el motor cubre una
 * celda. La contradicción entre celdas cruzadas y marginales (pregunta 6) no
 * se resuelve aquí.
 */
function CuotasTabImpl({
  reports,
  state,
  avance,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  state: MonitoreoState | null;
  avance: MonitoreoTerritorialDashboard | null;
}) {
  const modelo = useMemo(() => construirCuotas(reports, state, avance), [avance, reports, state]);
  const declaradas = useMemo(() => normalizarCuotasDeclaradas(avance?.cuotas ?? reports?.cuotas), [avance, reports]);
  const [, escribirFoco] = useFocoMonitoreo();

  // Envío por cuotas declaradas (N29): sin plantilla por UMP; las celdas y su meta salen del corte de avance.
  if (!modelo.disponible && declaradas) return <CuotasDeModeloDeclaradas modelo={declaradas} />;

  if (!modelo.disponible) {
    return (
      <section className="mon-mod mon-mod--vacio" data-audit-ready="vacio:sin-cuota" aria-label="Cuotas">
        <div className="mon-mod-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<Target size={18} />}
            titulo="Sin cuota territorial configurada"
            descripcion="La cuota por UMP sale de la muestra de Hojas de ruta."
            accion={
              <button type="button" className="mon-mod-boton" onClick={() => escribirFoco(null, { seccion: "insumos", pestana: "mapeo", panel: null })}>Revisar el mapeo de variables</button>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-mod mon-mod-cuotas"
      aria-label="Cuotas"
      data-audit-ready="monitoreo-territorial-modelo-cuotas"
      data-qa-geometry-group="territorial-modelo-cuotas"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-mod-izquierda" data-qa-geometry-member="definicion" data-qa-geometry-group="territorial-modelo-definicion" data-qa-geometry-contract="intrinsic">
        <BloqueDeMonitoreo
          marco="kit"
          className="mon-mod-panel"
          aria-labelledby="mon-mod-variables"
          antetitulo={<RotuloDePestana />}
          titulo="Variables de cuota"
          tituloId="mon-mod-variables"
        >
          <dl className="mon-mod-variables">
            {modelo.variables.map((variable) => (
              <div key={variable.rotulo}>
                {/* La columna de la base (p. ej. "Core/E2_sex") es un nombre del motor:
                    no se muestra; sólo se avisa cuando falta (M12). */}
                <dt>{variable.rotulo}{variable.columna ? null : <> <span className="mon-mod-columna">sin columna</span></>}</dt>
                <dd>{variable.categorias.map((categoria) => <span key={categoria} className="mon-ter-chip">{categoria}</span>)}</dd>
              </div>
            ))}
          </dl>
          <h4 className="mon-mod-subtitulo">Plantilla por UMP de {fmt(modelo.entrevistasPorUmp)} entrevistas</h4>
          <ul className="mon-mod-plantilla" data-qa-geometry-group="territorial-modelo-plantilla" data-qa-geometry-contract="equal">
            {modelo.plantilla.map((celda) => (
              <li key={`${celda.eje}-${celda.clave}`} className={`is-${celda.eje}`}>
                <span>{celda.rotulo}</span>
                <b>{fmt(celda.meta)}</b>
              </li>
            ))}
          </ul>
          <p className="mon-mod-base">
            {fmt(modelo.conPlantilla)} manzanas con esta plantilla{modelo.conOtra ? <span className="mon-ter-cuenta">{fmt(modelo.conOtra)} con otra</span> : null}
          </p>
        </BloqueDeMonitoreo>

        <BloqueDeMonitoreo
          marco="kit"
          className="mon-mod-panel"
          aria-labelledby="mon-mod-reglas"
          titulo="Reglas para cubrir una celda"
          tituloId="mon-mod-reglas"
        >
          <dl className="mon-mod-reglas">
            <div><dt>El sexo puede cambiar al subsanar</dt><dd><EstadoChip label={textoDeRegla(modelo.reglas.sexoFlexible)} tone={tonoDeRegla(modelo.reglas.sexoFlexible)} /></dd></div>
            <div><dt>La edad puede cambiar al subsanar</dt><dd><EstadoChip label={textoDeRegla(modelo.reglas.edadFlexible)} tone={tonoDeRegla(modelo.reglas.edadFlexible)} /></dd></div>
          </dl>
        </BloqueDeMonitoreo>
      </div>

      <BloqueDeMonitoreo
        marco="kit"
        className="mon-mod-panel"
        aria-labelledby="mon-mod-distrito"
        data-qa-geometry-member="distritos"
        titulo="Cuota por distrito"
        tituloId="mon-mod-distrito"
      >
        <div className="mon-mod-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-mod-tabla">
            <thead>
              <tr>
                <th scope="col">Distrito</th>
                {modelo.plantilla.map((celda) => <th key={`${celda.eje}-${celda.clave}`} scope="col" className="is-num">{celda.rotulo}</th>)}
                <th scope="col" className="is-num">Total</th>
              </tr>
            </thead>
            <tbody>
              <ReservaDeSiluetas distritos={modelo.distritos.map((f) => f.distrito)}>{modelo.distritos.map((fila) => (
                <tr key={fila.distrito}>
                  <th scope="row"><span className="mon-ter-con-silueta"><SiluetaDeDistrito distrito={fila.distrito} lado={30} />{fila.distrito}</span></th>
                  {fila.metas.map((meta, indice) => <td key={modelo.plantilla[indice]?.clave ?? indice} className="is-num">{fmt(meta)}</td>)}
                  <td className="is-num">{fmt(fila.total)}</td>
                </tr>
              ))}</ReservaDeSiluetas>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                {modelo.total.metas.map((meta, indice) => <td key={modelo.plantilla[indice]?.clave ?? indice} className="is-num">{fmt(meta)}</td>)}
                <td className="is-num">{fmt(modelo.total.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        {modelo.metaDelEstudio != null && modelo.metaDelEstudio !== modelo.total.total ? (
          <p className="mon-mod-aviso" role="status">
            La suma de los distritos ({fmt(modelo.total.total)}) no cuadra con la meta del estudio ({fmt(modelo.metaDelEstudio)}).
          </p>
        ) : null}
        <p className="mon-mod-base" title="Cada uno suma la meta del distrito por separado">Sexo y edad, marginales</p>
      </BloqueDeMonitoreo>
    </section>
  );
}

export const CuotasTab = memo(CuotasTabImpl);
