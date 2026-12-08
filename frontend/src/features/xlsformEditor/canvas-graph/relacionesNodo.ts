// =============================================================================
// canvas-graph/relacionesNodo.ts — qué condiciona a una tarjeta y a qué condiciona
// =============================================================================
// Una sección plegada absorbe las reglas de sus preguntas: la arista de "acepta"
// hacia ocho secciones sale, en el lienzo, de la tarjeta "Consentimiento". El
// chip de la tarjeta y el panel de detalle leen las dos cosas de aquí, sobre los
// extremos RESUELTOS, para decir el mismo número (hallazgo 3, 2026-12-08: el chip
// decía "8 relaciones" y el panel "Sin reglas").
// =============================================================================

/** Lo mínimo de una arista del lienzo: sus extremos originales y, si hay secciones plegadas, los resueltos. */
export type AristaDelLienzo = {
  edge: { source: string; target: string };
  resolvedSourceId?: string;
  resolvedTargetId?: string;
};

export type RelacionesDeNodo = {
  /** Tarjetas de las que depende, sin repetir, en el orden en que aparecen. */
  entran: string[];
  /** Tarjetas a las que condiciona, sin repetir. */
  salen: string[];
};

const origen = (a: AristaDelLienzo) => a.resolvedSourceId ?? a.edge.source;
const destino = (a: AristaDelLienzo) => a.resolvedTargetId ?? a.edge.target;

export function relacionesDelNodo(id: string, aristas: readonly AristaDelLienzo[]): RelacionesDeNodo {
  const entran: string[] = [];
  const salen: string[] = [];
  for (const a of aristas) {
    const s = origen(a);
    const t = destino(a);
    // Una regla entre dos preguntas de la misma sección plegada no entra ni sale de ella.
    if (s === t) continue;
    if (t === id && !entran.includes(s)) entran.push(s);
    if (s === id && !salen.includes(t)) salen.push(t);
  }
  return { entran, salen };
}

/** Número del chip "N relaciones": las tarjetas distintas con que se conecta, como las lista el panel. */
export function conteoDeRelaciones(aristas: readonly AristaDelLienzo[]): Map<string, number> {
  const vecinos = new Map<string, { entran: Set<string>; salen: Set<string> }>();
  const de = (id: string) => {
    let v = vecinos.get(id);
    if (!v) vecinos.set(id, (v = { entran: new Set(), salen: new Set() }));
    return v;
  };
  for (const a of aristas) {
    const s = origen(a);
    const t = destino(a);
    if (s === t) continue;
    de(s).salen.add(t);
    de(t).entran.add(s);
  }
  return new Map([...vecinos].map(([id, v]) => [id, v.entran.size + v.salen.size]));
}
