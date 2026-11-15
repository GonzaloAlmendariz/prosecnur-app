import { claveFacultad } from "./claveFacultad";

type Facultad = { key: string; label: string };

/**
 * Las facultades que muestra "Facultades que participan".
 *
 * El filtro es por la facultad del estudiante, así que la lista son las
 * categorías declaradas del criterio Facultad del estudiante (las que el
 * estudio estratifica), no las facultades con alumnos en el marco construido:
 * esas eran 15 frente a 16 declaradas en qa_r3, y una facultad excluida
 * desaparecía de la lista al reconstruir y ya no se podía volver a encender.
 *
 * - Con categorías declaradas: esas, en el orden del catálogo.
 * - Sin ellas: todo el catálogo del criterio.
 * - Sin catálogo: las facultades del marco (respaldo).
 * - Siempre se añaden las excluidas que no estén, para poder encenderlas.
 */
export function facultadesParticipantes({
  catalogo,
  declaradas,
  excluidas,
  respaldo,
}: {
  catalogo: ReadonlyArray<Facultad>;
  declaradas: ReadonlyArray<string>;
  excluidas: ReadonlyArray<string>;
  respaldo: ReadonlyArray<Facultad>;
}): Facultad[] {
  const declaradasSet = new Set(declaradas);
  const base = catalogo.length
    ? (declaradasSet.size ? catalogo.filter((c) => declaradasSet.has(c.key)) : [...catalogo])
    : [...respaldo];
  const presentes = new Set(base.map((f) => claveFacultad(f.label)));
  for (const nombre of excluidas) {
    const c = claveFacultad(nombre);
    if (!c || presentes.has(c)) continue;
    presentes.add(c);
    const delCatalogo = catalogo.find((f) => claveFacultad(f.label) === c);
    base.push(delCatalogo ?? { key: c.toLowerCase().replace(/ /g, "_"), label: nombre });
  }
  return base;
}

export type CoberturaFacultad = { nombre: string; universo: number; elegibles: number };

/**
 * Lo que la lista de facultades no dice sola, leído de la cobertura por
 * facultad del último marco construido (`perfil.cobertura_facultades`):
 *
 * - `sinElegibles`: claves (`claveFacultad`) de las facultades de la lista que
 *   tienen estudiantes en la base y ninguno elegible. Participan, pero los
 *   criterios del estudiante no les dejan a nadie.
 * - `fueraDelCriterio`: facultades con estudiantes en la base que no están en
 *   la lista porque el criterio Facultad del estudiante no las declara. No
 *   tienen switch porque ya quedan fuera por ese criterio.
 *
 * Se cruza por la clave normalizada del nombre, la misma que usa el motor. Sin
 * cobertura publicada no se afirma nada.
 */
export function notasDeFacultades({
  lista,
  cobertura,
}: {
  lista: ReadonlyArray<Facultad>;
  cobertura: ReadonlyArray<CoberturaFacultad>;
}): { sinElegibles: Set<string>; fueraDelCriterio: string[] } {
  const enLista = new Set(lista.map((f) => claveFacultad(f.label)));
  const sinElegibles = new Set<string>();
  const fueraDelCriterio: string[] = [];
  for (const fila of cobertura) {
    const clave = claveFacultad(fila.nombre);
    if (!clave || !(fila.universo > 0)) continue;
    if (enLista.has(clave)) {
      if (fila.elegibles === 0) sinElegibles.add(clave);
    } else {
      fueraDelCriterio.push(fila.nombre);
    }
  }
  return { sinElegibles, fueraDelCriterio };
}
