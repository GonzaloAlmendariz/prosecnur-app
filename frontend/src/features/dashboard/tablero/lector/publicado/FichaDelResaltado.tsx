/**
 * Ficha de lo que el lector fijó con un clic, junto a la barra de filtros
 * (prototipo `22-v18-lec-hab-resaltado`): "Resaltado: Distrito, Ate (Vitarte)" o,
 * si el clic filtra a otros bloques, "Filtro por clic: ...". La cruz lo suelta.
 * Debajo, en una línea, los bloques que el clic debía filtrar y no pudo, con su causa.
 *
 * Sin dependencias de la app: el visor publicado la usa igual.
 */

import { Filter, Sparkles, X } from "../../../../../vendor/lucide-react";

export type FichaDelResaltadoProps = {
  texto: string;
  accion: "resalta" | "filtra";
  alQuitar: () => void;
  /** Por qué un bloque que el clic debía filtrar no se filtró, en llano. */
  notas?: readonly string[];
};

export function FichaDelResaltado({ texto, accion, alQuitar, notas = [] }: FichaDelResaltadoProps) {
  const Icono = accion === "filtra" ? Filter : Sparkles;
  return (
    <div className="tb-resaltado" data-exportar="no">
      <span className="tb-resaltado-ficha">
        <Icono size={14} aria-hidden="true" />
        <span>{texto}</span>
        <button type="button" className="tb-resaltado-quitar" aria-label={`Quitar ${texto}`} onClick={alQuitar}>
          <X size={13} aria-hidden="true" />
        </button>
      </span>
      {notas.length ? (
        <ul className="tb-resaltado-notas">
          {notas.map((n) => <li key={n}>{n}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
