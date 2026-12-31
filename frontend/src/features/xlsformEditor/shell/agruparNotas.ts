// Las notas iguales se leen en una línea con su conteo. En un cuestionario de 400 preguntas, la revisión repetía 80
// veces "Obligatoria solo cuando se muestra" sin decir de qué pregunta hablaba.

type Nota = { id: string; title: string; detail?: string; rowIndex?: number };
export type GrupoDeNotas<T extends Nota> = { clave: string; titulo: string; detalle: string; notas: T[] };

const VARIAS: Record<string, (n: number) => string> = {
  "Obligatoria solo cuando se muestra": (n) => `${n} preguntas son obligatorias solo cuando se muestran`,
};

export function agruparNotas<T extends Nota>(notas: readonly T[]): GrupoDeNotas<T>[] {
  const grupos = new Map<string, T[]>();
  for (const n of notas) {
    const clave = `${n.title}\u0000${n.detail ?? ""}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), n]);
  }
  return [...grupos].map(([clave, items]) => {
    const { title, detail } = items[0]!;
    const titulo = items.length === 1 ? title : VARIAS[title]?.(items.length) ?? `${title} (${items.length})`;
    return { clave, titulo, detalle: detail ?? "", notas: items };
  });
}
