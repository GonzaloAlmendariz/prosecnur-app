import { memo, useEffect, useMemo } from "react";
import { ClipboardList, TriangleAlert } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { useFocoMonitoreo } from "../../../useMonitoreoDireccion";
import { fmt } from "../rotulos";
import { construirReportes, textoDeDiferencia, type BaldosaDeUmp } from "./reportesModel";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { ReservaDeSiluetas, SiluetaDeDistrito } from "../avance/SiluetaDeDistrito";
import "./ocurrencias.css";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { SinParteLateral } from "./SinParteLateral";

/**
 * Control › Reportes UMP (territorial.md §3.10): una retícula de baldosas por
 * distrito (sin parte, un parte, dos o más; borde ámbar si lo declarado no
 * cuadra con lo recibido en Kobo) y un lateral con la UMP elegida
 * (`foco=<UMP>`), la lista de las que no tienen parte y los partes de UMP que
 * no están en la ruta.
 */
function ReportesTabImpl({
  ocurrencias,
  validacion,
}: {
  ocurrencias: MonitoreoTerritorialDashboard | null;
  validacion: MonitoreoTerritorialDashboard | null;
}) {
  const modelo = useMemo(() => construirReportes(ocurrencias, validacion), [ocurrencias, validacion]);
  const totalSinParte = modelo.sinParte.length;
  const [foco, escribirFoco] = useFocoMonitoreo();
  const todas = useMemo(() => modelo.distritos.flatMap((bloque) => bloque.baldosas), [modelo.distritos]);
  const elegida = todas.find((baldosa) => baldosa.ump === String(foco ?? "").replace(/^UMP\s*/i, "")) ?? null;
  // Elegida desde el lateral (buscador o Sin parte), la baldosa puede estar fuera de la vista de la retícula.
  useEffect(() => {
    if (!elegida) return;
    document.querySelector(".mon-rep-baldosa.is-elegida")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [elegida?.ump]);

  if (!modelo.disponible) {
    return (
      <section className="mon-rep mon-rep--vacio" data-audit-ready="vacio:sin-partes" aria-label="Reportes UMP">
        <div className="mon-ocu-panel">
          <RotuloDePestana />
          <EstadoVacio
            tamano="normal"
            icono={<ClipboardList size={18} />}
            titulo="Sin partes por UMP en el corte"
            descripcion={<span title="Los partes llegan del formulario de ocurrencias de campo">"Actualizar" trae los partes nuevos</span>}
          />
        </div>
      </section>
    );
  }

  return (
    <section
      className="mon-rep"
      aria-label="Reportes UMP"
      data-audit-ready="monitoreo-territorial-control-reportes"
      data-qa-geometry-group="territorial-reportes"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-ocu-panel mon-rep-reticula-panel"
        aria-labelledby="mon-rep-titulo"
        data-qa-geometry-member="reticula"
        antetitulo={<RotuloDePestana />}
        titulo="Partes por UMP"
        tituloId="mon-rep-titulo"
        bajada={<>{fmt(modelo.conUnParte)} con un parte, {fmt(modelo.conDosOMas)} con dos o más y {fmt(modelo.sinParte.length)} sin parte
          {modelo.noCuadran ? (
            <span className="mon-ter-cuenta" title={`${fmt(modelo.noCuadran.conMenos)} con menos y ${fmt(modelo.noCuadran.conMas)} con más de lo recibido`}>
              {fmt(modelo.noCuadran.total)} no cuadran
            </span>
          ) : null}</>}
      >
        <div className={`mon-rep-reticula${modelo.distritos.length > 12 ? " is-escala" : ""}`} data-qa-geometry-capacity="owned" data-qa-geometry-group="territorial-reportes-distritos" data-qa-geometry-contract="intrinsic">
          <ReservaDeSiluetas distritos={modelo.distritos.map((b) => b.distrito)}>{modelo.distritos.map((bloque) => (
            <section key={bloque.distrito} className="mon-rep-distrito" aria-label={bloque.distrito}>
              <h4 className="mon-ocu-subtitulo mon-ter-con-silueta"><SiluetaDeDistrito distrito={bloque.distrito} lado={22} />{bloque.distrito}</h4>
              <ul className="mon-rep-baldosas">
                {bloque.baldosas.map((baldosa) => (
                  <li key={baldosa.ump}>
                    <button data-estilo-propio
                      type="button"
                      className={claseDeBaldosa(baldosa, elegida?.ump === baldosa.ump)}
                      aria-pressed={elegida?.ump === baldosa.ump}
                      aria-label={`UMP ${baldosa.ump}: ${rotuloDePartes(baldosa.partes)}${baldosa.diferencia ? `, ${textoDeDiferencia(baldosa.diferencia).toLowerCase()}` : ""}`}
                      onClick={() => escribirFoco(elegida?.ump === baldosa.ump ? null : baldosa.ump)}
                    >
                      {baldosa.ump}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}</ReservaDeSiluetas>
        </div>
        <span className="mon-ocu-leyenda">
          <span className="is-sin-parte">Sin parte</span>
          <span className="is-un-parte">Un parte</span>
          <span className="is-dos-partes">Dos o más</span>
          <span className="is-no-cuadra">No cuadra con lo recibido</span>
        </span>
      </BloqueDeMonitoreo>

      <aside className="mon-ocu-panel mon-rep-lateral" aria-label="UMP elegida y avisos" data-qa-geometry-member="lateral">
        {elegida ? (
          // Al cambiar de UMP el detalle se funde (M4, 160 ms); la `key` reinicia la entrada.
          <section key={elegida.ump} className="mon-rep-elegida" aria-labelledby="mon-rep-elegida" data-entra="aparece">
            <h3 id="mon-rep-elegida" className="mon-ocu-titulo">UMP {elegida.ump}</h3>
            <dl className="mon-rep-cifras">
              <div><dt>Partes</dt><dd>{fmt(elegida.partes)}</dd></div>
              <div><dt>Efectivas en partes</dt><dd>{fmt(elegida.efectivasDeclaradas)}</dd></div>
              <div><dt>Recibidas en la plataforma</dt><dd>{elegida.recibidas == null ? "—" : fmt(elegida.recibidas)}</dd></div>
              <div><dt>Intentos</dt><dd>{fmt(elegida.intentos)}</dd></div>
            </dl>
            {elegida.partes ? <p className={`mon-rep-cuadre${elegida.diferencia ? " is-no-cuadra" : ""}`}>{textoDeDiferencia(elegida.diferencia)}</p> : null}
          </section>
        ) : (
          <p className="mon-ocu-base" title="Su parte frente a lo recibido">Elige una UMP</p>
        )}
        <SinParteLateral distritos={modelo.distritos} totalSinParte={totalSinParte} onElegir={(ump) => escribirFoco(ump)} />
        {modelo.fueraDeRuta.length ? (
          <p className="mon-rep-aviso" title="Tiene parte de ocurrencias pero su UMP no está en la ruta de Hojas de ruta">
            <TriangleAlert size={14} aria-hidden="true" />
            {`Parte fuera de la ruta: UMP ${modelo.fueraDeRuta.join(", ")}`}
          </p>
        ) : null}
      </aside>
    </section>
  );
}

function rotuloDePartes(partes: number): string {
  if (!partes) return "sin parte";
  return partes === 1 ? "un parte" : `${fmt(partes)} partes`;
}

function claseDeBaldosa(baldosa: BaldosaDeUmp, elegida: boolean): string {
  const base = baldosa.partes === 0 ? "is-sin-parte" : baldosa.partes === 1 ? "is-un-parte" : "is-dos-partes";
  return `mon-rep-baldosa ${base}${baldosa.diferencia ? " is-no-cuadra" : ""}${elegida ? " is-elegida" : ""}`;
}

export const ReportesTab = memo(ReportesTabImpl);
