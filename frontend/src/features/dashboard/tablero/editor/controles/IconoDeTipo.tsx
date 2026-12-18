/**
 * Tipo de una pregunta dicho con un ícono, como en la lista de datos de una
 * herramienta de análisis: un signo por tipo, siempre del mismo tamaño y trazo,
 * con el color del tipo (tokens `--tipo-*`; una opción y escala comparten
 * familia). El nombre del tipo va en `title` y como nombre accesible.
 *
 * Lo usan la biblioteca y los desplegables de pregunta, para que el tipo se
 * lea igual en los dos sitios.
 */

import { NOMBRE_DE_PREGUNTA } from "../../modelo/catalogo";
import type { TipoPregunta } from "../../modelo/tipos";
import { CircleDot, Hash, ListChecks, ListOrdered, SlidersHorizontal, type LucideIcon } from "../../../../../vendor/lucide-react";
import "./controles.css";

const ICONO: Record<TipoPregunta, LucideIcon> = { unica: CircleDot, multiple: ListChecks, escala: SlidersHorizontal, numerica: Hash, orden: ListOrdered };
const TONO: Record<TipoPregunta, "so" | "sm" | "int"> = { unica: "so", escala: "so", multiple: "sm", numerica: "int", orden: "sm" };

export function IconoDeTipo({ tipo }: { tipo: TipoPregunta }) {
  const Icono = ICONO[tipo];
  return (
    <span className="tablero-icono-tipo" data-tono={TONO[tipo]} data-tipo={tipo} role="img" aria-label={NOMBRE_DE_PREGUNTA[tipo]} title={NOMBRE_DE_PREGUNTA[tipo]}>
      <Icono size={13} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}
