// "Recorrido en el tiempo": la duración estimada partida en un tramo por sección, proporcional a sus minutos, con
// marcas de minuto debajo. Las secciones pesadas resaltan; el resto alterna dos tonos para que los tramos vecinos se
// distingan. Cada tramo dice su sección y sus minutos al pasar el puntero o al enfocarlo; el clic resalta su fila en
// la tabla de secciones y la trae a la vista, sin salir de "Resumen" (ítem 50). Auditoría estética F7 (2026-12-09):
// seis de diez tramos quedaban mudos. El que no puede llevar su nombre lleva su número, y una leyenda numerada
// debajo dice la sección y sus minutos.

import { useEffect, useRef, useState } from "react";
import { Tooltip } from "../../../components/Tooltip";
import { duracion, marcasDeMinutos, rotuloMinutos, type FilaSeccion } from "./modeloResumen";

/**
 * ¿Entra el rótulo completo en el tramo? Un rótulo cortado («A1_b…», «Sección …») no se lee (2026-11-06): se muestra solo
 * si cabe entero, medido contra el ancho real de la barra; si no, queda en el título emergente. ~6,6 px por carácter
 * del rótulo a 11,5 px y 14 px de relleno.
 */
export function rotuloCabe(fraccion: number, anchoBarra: number, rotulo: string): boolean {
  return anchoBarra > 0 && fraccion * anchoBarra >= anchoTexto(rotulo) + 14;
}

/** Ancho estimado del rótulo: una mayúscula mide más que una minúscula (los títulos de sección en mayúsculas se
 *  cortaban con puntos suspensivos aunque el cálculo decía que cabían). */
function anchoTexto(rotulo: string): number {
  let w = 0;
  for (const c of rotulo) w += c !== c.toLowerCase() ? 8.6 : 6.6;
  return w;
}

export function LineaTiempo({ filas, segundos, resaltada, onResaltar }: {
  filas: readonly FilaSeccion[];
  segundos: number;
  /** Id de la sección cuyo tramo está resaltado, o null. */
  resaltada: string | null;
  onResaltar: (fila: FilaSeccion) => void;
}) {
  const tramos = filas.filter((f) => f.segundos > 0);
  const barra = useRef<HTMLOListElement | null>(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = barra.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setAncho(e?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, [tramos.length > 0]); // la barra no existe mientras no hay tramos
  const marcas = marcasDeMinutos(segundos);
  if (tramos.length === 0 || segundos <= 0) return null;
  const mudos = tramos.map((f, i) => ({ f, n: i + 1 })).filter(({ f }) => !rotuloCabe(f.segundos / segundos, ancho, f.rotulo));
  return (
    <section className="pulso-xf-res-tiempo" aria-labelledby="xf-res-tiempo-titulo" data-qa-geometry-member="">
      <header className="pulso-xf-res-tiempo-cabeza">
        <h3 id="xf-res-tiempo-titulo" className="pulso-panel-title">Duración por sección</h3>
      </header>
      <ol ref={barra} className="pulso-xf-res-tiempo-barra" data-qa-geometry-group="xlsform/resumen-recorrido" data-qa-geometry-contract="intrinsic">
        {tramos.map((f, i) => {
          const texto = `${f.rotulo}, ${duracion(f.segundos)}`;
          const cabe = rotuloCabe(f.segundos / segundos, ancho, f.rotulo);
          // Un tramo chico donde el nombre no entra muestra su número; el nombre va en el globo y en la leyenda.
          const numero = String(i + 1);
          const cabeNumero = !cabe && rotuloCabe(f.segundos / segundos, ancho, numero);
          const tramo = (
            <button
              type="button"
              className={`pulso-xf-res-tramo${f.pesada ? " is-pesada" : i % 2 ? " is-par" : ""}${resaltada === f.id ? " is-resaltado" : ""}`}
              title={cabe ? texto : undefined}
              aria-label={`${texto}. Ver su fila en la tabla de secciones`}
              aria-pressed={resaltada === f.id}
              onClick={() => onResaltar(f)}
            >
              {cabe ? <span>{f.rotulo}</span> : cabeNumero ? <span className="is-numero">{numero}</span> : null}
            </button>
          );
          return (
            <li key={f.id} style={{ flexGrow: f.segundos }} data-qa-geometry-member="">
              {cabe ? tramo : <Tooltip texto={texto} lado="top">{tramo}</Tooltip>}
            </li>
          );
        })}
      </ol>
      <div className="pulso-xf-res-tiempo-marcas" aria-hidden="true" data-qa-geometry-group="xlsform/resumen-eje" data-qa-geometry-contract="intrinsic">
        {marcas.map((m) => {
          const pos = Math.min(100, (m * 60 * 100) / segundos);
          return <span key={m} className={pos > 94 ? "is-final" : undefined} style={{ left: `${pos}%` }} data-qa-geometry-member="">{rotuloMinutos(m)}</span>;
        })}
      </div>
      {ancho > 0 && mudos.length ? (
        <ol className="pulso-xf-res-tiempo-leyenda" aria-label="Secciones sin nombre en la barra">
          {mudos.map(({ f, n }) => (
            <li key={f.id}>
              <button type="button" className={resaltada === f.id ? "is-resaltado" : undefined} onClick={() => onResaltar(f)}>
                <span className="pulso-xf-res-tiempo-leyenda-n">{n}</span>
                <span className="pulso-xf-res-tiempo-leyenda-rotulo">{f.rotulo}</span>
                <span className="pulso-xf-res-tiempo-leyenda-min">{duracion(f.segundos)}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
