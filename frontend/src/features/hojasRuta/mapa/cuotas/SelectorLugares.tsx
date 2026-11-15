import type { Lugar } from "./modeloDimensiones";

/** Zonas o ciudades elegibles como chips con estado (aria-pressed), el mismo control de las zonas de Lima en Territorio. */
export function SelectorLugares({ etiqueta, lugares, elegidos, deshabilitado, onCambio }: { etiqueta: string; lugares: readonly Lugar[]; elegidos: readonly string[]; deshabilitado: boolean; onCambio: (ids: string[]) => void }) {
  const alternar = (id: string) => onCambio(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]);
  return (
    <div className="hr-mapa-chips hr-dim-chips" role="group" aria-label={etiqueta}>
      {lugares.map((l) => (
        <button key={l.id} type="button" className="hr-mapa-zona" aria-pressed={elegidos.includes(l.id)} disabled={deshabilitado} onClick={() => alternar(l.id)}>
          <span>{l.nombre}</span>
        </button>
      ))}
    </div>
  );
}
