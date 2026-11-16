import { useRef, type ReactNode } from "react";
import type { SelectedBlock } from "../../../../api/hojasRuta";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ChevronLeft, ChevronRight } from "../../../../vendor/lucide-react";
import { rotuloManzana, rotuloZona } from "../territorio/resumenDistrito";
import "./rutaDeslizable.css";

/**
 * Fila de ruta que se desliza hacia un lado para mostrar sus reemplazos (Gonzalo, 2026-11-16: "deslizamos y se abren
 * los R1, R2, R3 en función de los que haya"). Es un desplazamiento horizontal nativo con imán (scroll-snap): con el
 * trackpad se desliza como en el sistema, y el botón de la derecha hace lo mismo con un clic. Un reemplazo no
 * complementa a su titular, la sustituye: por eso vive aparte, detrás de la fila, y no junto a ella.
 */
export function RutaDeslizable({ titular, reemplazos, onReemplazo }: {
  /** El botón de la titular, tal como lo arma la lista. */
  titular: ReactNode;
  reemplazos: readonly SelectedBlock[];
  onReemplazo: (r: SelectedBlock) => void;
}) {
  const carril = useRef<HTMLDivElement | null>(null);
  if (!reemplazos.length) return <>{titular}</>;
  const ir = (lado: "titular" | "reemplazos") => {
    const c = carril.current;
    if (!c) return;
    c.scrollTo({ left: lado === "reemplazos" ? c.scrollWidth : 0, behavior: "smooth" });
  };
  return (
    <div className="hr-ruta-desliza">
      <div className="hr-ruta-carril" ref={carril} tabIndex={-1}>
        <div className="hr-ruta-pagina">{titular}</div>
        <div className="hr-ruta-pagina hr-ruta-reemplazos" aria-label="Reemplazos en orden">
          <button type="button" className="hr-ruta-volver" aria-label="Volver a la titular" onClick={() => ir("titular")}><ChevronLeft size={14} /></button>
          <ol>
            {reemplazos.map((r, i) => (
              <li key={r.id_manzana}>
                <button
                  type="button"
                  className="hr-ruta-r"
                  title={`Abrir la ficha de la manzana de reemplazo ${i + 1}`}
                  onClick={() => onReemplazo(r)}
                >
                  <b>R{i + 1}</b>
                  <span>Manzana {rotuloManzana(String(r.id_manzana), String(r.zona))}, zona {rotuloZona(String(r.zona))}</span>
                  <small>{formatoConteo(r.viviendas)} viviendas</small>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <button type="button" className="hr-ruta-abrir" aria-label={`Ver ${reemplazos.length === 1 ? "su reemplazo" : `sus ${reemplazos.length} reemplazos`}`} title="Deslizar a los reemplazos" onClick={() => ir("reemplazos")}>
        <ChevronRight size={14} />
      </button>
    </div>
  );
}
