/**
 * El buscador de "Tipo de regla" (segunda pasada, V-11): filtra los tipos al
 * teclear por su nombre, su ejemplo y lo que revisan, sin distinguir tildes ni
 * mayúsculas. Cada palabra de la consulta tiene que aparecer en alguno de esos
 * textos.
 */
import { normalizarBusqueda } from "../campos/modeloPregunta";
import type { TipoMeta } from "../tiposDeRegla";

function palabras(consulta: string): string[] {
  return normalizarBusqueda(consulta).split(/\s+/).filter(Boolean);
}

/** Los tipos que calzan con la consulta, en su orden; todos con la consulta vacía. */
export function tiposQueCalzan(tipos: readonly TipoMeta[], consulta: string): TipoMeta[] {
  const buscadas = palabras(consulta);
  if (!buscadas.length) return [...tipos];
  return tipos.filter((t) => {
    const texto = normalizarBusqueda([t.rotulo, t.ejemploCorto, t.descripcion, t.label].join(" "));
    return buscadas.every((p) => texto.includes(p));
  });
}
