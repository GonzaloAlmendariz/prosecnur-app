import { useState } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { ORDEN_DE_AREAS, type AreaDeNota, type CambioDeVersion, type ReleaseNote } from "../releaseNotes";

/** Versiones que se muestran abiertas; las anteriores quedan detrás de "Ver versiones anteriores". */
const VISIBLES = 3;

const TONO_DE_AREA: Record<AreaDeNota, string> = {
  Inicio: "var(--pulso-primary)",
  Formularios: "var(--pulso-module-editor)",
  "Material de campo": "var(--pulso-module-fieldkit)",
  Monitoreo: "var(--pulso-module-monitoring)",
  Procesamiento: "var(--pulso-module-processing)",
  Gráficos: "var(--pulso-module-processing)",
  Dashboard: "var(--pulso-module-dashboard)",
  "Hojas de ruta": "var(--pulso-module-routes)",
  "Cálculo de muestra": "var(--pulso-module-sample)",
  Instalación: "var(--pulso-text-muted)",
};

export function fechaLarga(iso: string): string {
  const fecha = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}

/** Los cambios de una versión agrupados por área, en el orden del recorrido de un estudio. */
export function cambiosPorArea(cambios: CambioDeVersion[]): Array<{ area: AreaDeNota; nuevos: string[]; arreglos: string[] }> {
  return ORDEN_DE_AREAS.map((area) => ({
    area,
    nuevos: cambios.filter((cambio) => cambio.area === area && cambio.tipo !== "arreglo").map((cambio) => cambio.texto),
    arreglos: cambios.filter((cambio) => cambio.area === area && cambio.tipo === "arreglo").map((cambio) => cambio.texto),
  })).filter((grupo) => grupo.nuevos.length + grupo.arreglos.length > 0);
}

function Version({ nota, actual }: { nota: ReleaseNote; actual: boolean }) {
  return (
    <section className={`ajustes-version${actual ? " is-actual" : ""}`} aria-labelledby={`ajustes-version-${nota.version}`}>
      <header className="ajustes-version-cabecera">
        <h4 id={`ajustes-version-${nota.version}`}>Versión {nota.version}</h4>
        <span className="ajustes-version-fecha">{fechaLarga(nota.date)}</span>
        {actual ? <span className="ajustes-version-actual">La que usas</span> : null}
      </header>
      <p className="ajustes-version-resumen">{nota.resumen}</p>
      <div className="ajustes-version-areas">
        {cambiosPorArea(nota.cambios).map((grupo) => (
          <div key={grupo.area} className="ajustes-version-area" style={{ ["--ajustes-area-tono" as string]: TONO_DE_AREA[grupo.area] }}>
            <h5>{grupo.area}</h5>
            <ul>
              {grupo.nuevos.map((texto) => <li key={texto}>{texto}</li>)}
              {grupo.arreglos.map((texto) => (
                <li key={texto} className="is-arreglo">
                  <span className="ajustes-version-etiqueta">Arreglado</span>
                  {texto}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Ajustes, Novedades: qué cambió en cada versión, contado para quien usa la app. */
export function SeccionNovedades({ notas }: { notas: ReleaseNote[] }) {
  const [todas, setTodas] = useState(false);
  const mostradas = todas ? notas : notas.slice(0, VISIBLES);
  const ocultas = notas.length - mostradas.length;
  return (
    <div className="ajustes-seccion ajustes-novedades">
      {mostradas.map((nota, indice) => (
        <Version key={nota.version} nota={nota} actual={indice === 0} />
      ))}
      {ocultas > 0 ? (
        <div className="ajustes-novedades-mas">
          <PulsoButton variant="secondary" size="sm" onClick={() => setTodas(true)}>
            Ver {ocultas} {ocultas === 1 ? "versión anterior" : "versiones anteriores"}
          </PulsoButton>
        </div>
      ) : null}
    </div>
  );
}
