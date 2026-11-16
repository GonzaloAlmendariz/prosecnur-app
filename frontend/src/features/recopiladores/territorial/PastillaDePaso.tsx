// Catálogo territorial: la pastilla para pasar de una pieza a la siguiente (anterior, "2 de 300", siguiente). Un
// solo control, no dos flechas sueltas (criterio de Hojas de ruta). La usan la ficha por UMP, la hoja de zona y
// las hojas de ruteo y de consolidados. Estilos en ficha.css (`.rec-terr-ficha-paso`).

import { formatoConteo } from "../../../lib/formatoNumero";
import { ChevronLeft, ChevronRight } from "../../../vendor/lucide-react";

type Props = {
  /** Posición de la pieza elegida (0 la primera); -1 si no hay ninguna. */
  indice: number;
  total: number;
  onIr: (paso: -1 | 1) => void;
  /** Qué se recorre, en singular: "UMP", "zona". */
  cosa: string;
};

export function PastillaDePaso({ indice, total, onIr, cosa }: Props) {
  const Cosa = cosa.charAt(0).toLocaleUpperCase("es-PE") + cosa.slice(1);
  return (
    <span className="rec-terr-ficha-paso" role="group" aria-label={`Pasar de ${cosa}`}>
      <button type="button" onClick={() => onIr(-1)} disabled={indice <= 0} aria-label={`${Cosa} anterior`}>
        <ChevronLeft size={15} aria-hidden />
      </button>
      <span>{indice >= 0 ? `${formatoConteo(indice + 1)} de ${formatoConteo(total)}` : ""}</span>
      <button type="button" onClick={() => onIr(1)} disabled={indice < 0 || indice >= total - 1} aria-label={`${Cosa} siguiente`}>
        <ChevronRight size={15} aria-hidden />
      </button>
    </span>
  );
}
