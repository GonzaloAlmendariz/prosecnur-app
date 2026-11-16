import { useRef, useState, type ReactNode } from "react";
import type { SelectedBlock } from "../../../../api/hojasRuta";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ChevronRight } from "../../../../vendor/lucide-react";
import { rotuloManzana, rotuloZona } from "../territorio/resumenDistrito";
import "./rutaDeslizable.css";

/**
 * Fila de ruta que se desliza hacia un lado para mostrar sus reemplazos (Gonzalo, 2026-11-16: "deslizamos y se abren
 * los R1, R2, R3 en función de los que haya"). Es un desplazamiento horizontal nativo con imán (scroll-snap): con el
 * trackpad se desliza como en el sistema. Un solo control al borde hace lo mismo con un clic: en la titular dice
 * cuántos reemplazos esperan ("R1", "2 R") y en los reemplazos gira su flecha para volver ("no se ven muy
 * sofisticados" eran dos flechas sueltas y un círculo rosado). Un reemplazo no complementa a su titular, la sustituye:
 * por eso vive detrás de la fila y no junto a ella.
 */
export function RutaDeslizable({ titular, reemplazos, onReemplazo }: {
  /** El botón de la titular, tal como lo arma la lista. */
  titular: ReactNode;
  reemplazos: readonly SelectedBlock[];
  onReemplazo: (r: SelectedBlock) => void;
}) {
  const carril = useRef<HTMLDivElement | null>(null);
  const [enReemplazos, setEnReemplazos] = useState(false);
  if (!reemplazos.length) return <>{titular}</>;
  const alternar = () => {
    const c = carril.current;
    if (!c) return;
    c.scrollTo({ left: enReemplazos ? 0 : c.scrollWidth, behavior: "smooth" });
  };
  const n = reemplazos.length;
  return (
    <div className="hr-ruta-desliza" data-lado={enReemplazos ? "reemplazos" : "titular"}>
      {/* La pastilla va primero en el orden del teclado (dice que hay reemplazos detrás); el CSS la deja a la derecha. */}
      <button
        type="button"
        className="hr-ruta-alternar"
        aria-label={enReemplazos ? "Volver a la titular" : `Ver ${n === 1 ? "su reemplazo" : `sus ${n} reemplazos`}`}
        title={enReemplazos ? "Volver a la titular" : n === 1 ? "Ver su reemplazo" : `Ver sus ${n} reemplazos`}
        onClick={alternar}
      >
        <span className="hr-ruta-alternar-cuenta">{n === 1 ? "R1" : `${n} R`}</span>
        <ChevronRight size={12} aria-hidden="true" />
      </button>
      <div
        className="hr-ruta-carril"
        ref={carril}
        tabIndex={-1}
        onScroll={(e) => {
          const c = e.currentTarget;
          setEnReemplazos(c.scrollLeft > c.clientWidth / 2);
        }}
      >
        <div className="hr-ruta-pagina">{titular}</div>
        <div className="hr-ruta-pagina hr-ruta-reemplazos" role="group" aria-label="Reemplazos en orden">
          {/* Con dos o más, cada tarjeta se compacta (número de manzana y viviendas) para que quepan en la fila; la zona
              sigue en el title y en el nombre accesible. */}
          <ol data-varios={n > 1 || undefined}>
            {reemplazos.map((r, i) => {
              const mz = rotuloManzana(String(r.id_manzana), String(r.zona));
              const zona = rotuloZona(String(r.zona));
              return (
                <li key={r.id_manzana}>
                  <button
                    type="button"
                    className="hr-ruta-r"
                    title={`Reemplazo ${i + 1}: manzana ${mz}, zona ${zona}, ${formatoConteo(r.viviendas)} viviendas. Abrir su ficha`}
                    aria-label={`Reemplazo ${i + 1}, manzana ${mz}, zona ${zona}, ${formatoConteo(r.viviendas)} viviendas`}
                    onClick={() => onReemplazo(r)}
                  >
                    <b>R{i + 1}</b>
                    <span>{n > 1 ? `Mz ${mz}` : `Manzana ${mz}, zona ${zona}`}</span>
                    <small>{formatoConteo(r.viviendas)} {n > 1 ? "viv." : "viviendas"}</small>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
