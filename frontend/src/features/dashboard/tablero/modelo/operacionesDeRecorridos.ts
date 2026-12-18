/**
 * Operaciones sobre la capa `recorridos` del documento (ADR 0151, etapa E7).
 *
 * Funciones puras: reciben el tablero y devuelven otro, o el mismo si nada cambió
 * (así `useTableroStore.editar` no deja un paso de deshacer vacío). Las aplica el
 * editor de Recorridos con el historial y el guardado por lotes del tablero; no
 * llevan historial propio.
 *
 * Los ids siguen el patrón que R acepta (`^[A-Za-z0-9_-]{1,64}$`), sin guion bajo ni
 * mayúsculas: el id de un recorrido viaja en `pestana` y el de una lámina en `foco`,
 * y la dirección los normaliza.
 */

import { MAQUETAS_DE_LAMINA } from "./maquetas";
import { FORMA_DE_PARTIDA, PALETA_DE_PARTIDA, type FormaRecorrido, type Anotacion, type Escena, type EstiloRecorrido, type GraficoPropio, type Maqueta, type PaletaRecorrido, type Paso, type PatronDeLamina, type Recorrido, type Tablero } from "./tipos";

/** Fuente de azar para los ids nuevos; los tests pasan una fija. */
export type Azar = () => number;

/** Patrón de lámina de partida, el mismo que pone el normalizador (`PATRON_DEFECTO`). */
export const PATRON_DE_PARTIDA: PatronDeLamina = { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" };

/** Ids de recorridos, pasos y anotaciones del tablero: uno nuevo no repite ninguno. */
export function idsDeRecorridos(t: Pick<Tablero, "recorridos">): Set<string> {
  const ids = new Set<string>();
  for (const r of t.recorridos) {
    ids.add(r.id);
    for (const g of r.graficos) ids.add(g.id);
    for (const p of r.pasos) {
      ids.add(p.id);
      for (const a of p.anotaciones) ids.add(a.id);
    }
  }
  return ids;
}

export function idDeRecorrido(prefijo: "r" | "s" | "a" | "g", usados: ReadonlySet<string>, azar: Azar = Math.random): string {
  for (let intento = 0; intento < 20; intento += 1) {
    const id = `${prefijo}-${Math.floor(azar() * 36 ** 6).toString(36).padStart(6, "0")}`;
    if (!usados.has(id)) return id;
  }
  let n = usados.size + 1;
  while (usados.has(`${prefijo}-${n}`)) n += 1;
  return `${prefijo}-${n}`;
}

/** Una lámina con todas sus claves (las exige `.tablero_norm_paso`). */
export function pasoNuevo(id: string, maqueta: Maqueta, base: Partial<Omit<Paso, "id" | "maqueta">> = {}): Paso {
  return {
    id,
    maqueta,
    pagina: null,
    foco: null,
    foco_b: null,
    item: null,
    filtro: [],
    filtro_a: [],
    filtro_b: [],
    comparar: null,
    titular: "",
    apoyo: "",
    nota: "",
    puntos: [],
    alinear: null,
    enfasis: null,
    anotaciones: [],
    construir: MAQUETAS_DE_LAMINA[maqueta].construye,
    transicion: "transformar",
    duracion: null,
    tramo: null,
    imagen: null,
    imagen_alt: "",
    division: null,
    mapa_modo: null,
    saltar_sin_cifra: false,
    ...base,
  };
}

/** "Recorrido 3": el primer número libre. */
export function nombreDeRecorridoNuevo(t: Pick<Tablero, "recorridos">): string {
  const usados = new Set(t.recorridos.map((r) => r.nombre.trim()));
  let n = t.recorridos.length + 1;
  while (usados.has(`Recorrido ${n}`)) n += 1;
  return `Recorrido ${n}`;
}

/** Copia una lámina con ids nuevos (también los de sus anotaciones). */
function copiarPaso(p: Paso, usados: Set<string>, azar: Azar): Paso {
  const id = idDeRecorrido("s", usados, azar);
  usados.add(id);
  const anotaciones = p.anotaciones.map((a): Anotacion => {
    const aid = idDeRecorrido("a", usados, azar);
    usados.add(aid);
    return { ...a, id: aid };
  });
  return { ...JSON.parse(JSON.stringify(p)) as Paso, id, anotaciones };
}

/** La escena con los ids de bloque cambiados (los gráficos propios de una copia del recorrido). */
function escenaConBloques(e: Escena, nuevos: ReadonlyMap<string, string>): Escena {
  const cambiar = (id: string): string => nuevos.get(id) ?? id;
  return {
    ...e,
    encuadre: {
      ...e.encuadre,
      principal: e.encuadre.principal === null ? null : cambiar(e.encuadre.principal),
      bloques: e.encuadre.bloques.map((x) => ({ ...x, bloque: cambiar(x.bloque) })),
    },
    elementos: e.elementos.map((el) => (el.tipo === "cifra" || el.tipo === "anotacion" ? { ...el, bloque: cambiar(el.bloque) } : el)),
  };
}

function conRecorrido(t: Tablero, id: string, cambiar: (r: Recorrido) => Recorrido): Tablero {
  let cambio = false;
  const recorridos = t.recorridos.map((r) => {
    if (r.id !== id) return r;
    const s = cambiar(r);
    if (s !== r) cambio = true;
    return s;
  });
  return cambio ? { ...t, recorridos } : t;
}

// --- Recorridos ---------------------------------------------------------------------------

/**
 * Agrega un recorrido al final. Los pasos que trae (un recorrido listo) reciben ids
 * nuevos. Devuelve el documento y el id del recorrido.
 */
export function crearRecorrido(
  t: Tablero,
  opciones: { nombre?: string; estilo?: EstiloRecorrido; pasos?: readonly Paso[] } = {},
  azar: Azar = Math.random,
): { documento: Tablero; id: string } {
  const usados = idsDeRecorridos(t);
  const id = idDeRecorrido("r", usados, azar);
  usados.add(id);
  const recorrido: Recorrido = {
    id,
    nombre: (opciones.nombre ?? "").trim() || nombreDeRecorridoNuevo(t),
    estilo: opciones.estilo ?? "editorial",
    patron: { ...PATRON_DE_PARTIDA },
    publicar: true,
    graficos: [],
    pasos: (opciones.pasos ?? []).map((p) => copiarPaso(p, usados, azar)),
  };
  return { documento: { ...t, recorridos: [...t.recorridos, recorrido] }, id };
}

export function renombrarRecorrido(t: Tablero, id: string, nombre: string): Tablero {
  const limpio = nombre.trim().slice(0, 120);
  if (!limpio) return t;
  return conRecorrido(t, id, (r) => (r.nombre === limpio ? r : { ...r, nombre: limpio }));
}

/** Copia del recorrido, a continuación del original, con ids nuevos y "(copia)" en el nombre. */
export function duplicarRecorrido(t: Tablero, id: string, azar: Azar = Math.random): { documento: Tablero; id: string } {
  const i = t.recorridos.findIndex((r) => r.id === id);
  if (i < 0) return { documento: t, id };
  const original = t.recorridos[i];
  const usados = idsDeRecorridos(t);
  const nuevoId = idDeRecorrido("r", usados, azar);
  usados.add(nuevoId);
  // El id de un gráfico propio es único en todo el documento: la copia lleva ids nuevos y sus escenas los nombran.
  for (const b of t.paginas?.flatMap((pg) => pg.bloques) ?? []) usados.add(b.id);
  const nuevos = new Map<string, string>();
  const graficos = original.graficos.map((g): GraficoPropio => {
    const gid = idDeRecorrido("g", usados, azar);
    usados.add(gid);
    nuevos.set(g.id, gid);
    return { ...(JSON.parse(JSON.stringify(g)) as GraficoPropio), id: gid };
  });
  const copia: Recorrido = {
    ...original,
    id: nuevoId,
    nombre: `${original.nombre} (copia)`.slice(0, 120),
    patron: { ...original.patron },
    graficos,
    pasos: original.pasos.map((p) => {
      const c = copiarPaso(p, usados, azar);
      return c.escena ? { ...c, escena: escenaConBloques(c.escena, nuevos) } : c;
    }),
  };
  const recorridos = [...t.recorridos.slice(0, i + 1), copia, ...t.recorridos.slice(i + 1)];
  return { documento: { ...t, recorridos }, id: nuevoId };
}

/** Quita el recorrido. Devuelve el documento y el recorrido que queda abierto (el vecino), o `null`. */
export function borrarRecorrido(t: Tablero, id: string): { documento: Tablero; abierto: string | null } {
  const i = t.recorridos.findIndex((r) => r.id === id);
  if (i < 0) return { documento: t, abierto: t.recorridos[0]?.id ?? null };
  const recorridos = t.recorridos.filter((r) => r.id !== id);
  return { documento: { ...t, recorridos }, abierto: recorridos[Math.min(i, recorridos.length - 1)]?.id ?? null };
}

export function cambiarEstilo(t: Tablero, id: string, estilo: EstiloRecorrido): Tablero {
  return conRecorrido(t, id, (r) => (r.estilo === estilo ? r : { ...r, estilo }));
}

/** Otra paleta para las láminas del recorrido. La de partida no se escribe: quitarla es volver a ella. */
export function cambiarPaleta(t: Tablero, id: string, paleta: PaletaRecorrido): Tablero {
  return conRecorrido(t, id, (r) => {
    if ((r.paleta ?? PALETA_DE_PARTIDA) === paleta) return r;
    const { paleta: _anterior, ...resto } = r;
    return paleta === PALETA_DE_PARTIDA ? resto : { ...resto, paleta };
  });
}

/** Otra forma para la portada, los separadores y el cierre. La de partida no se escribe. */
export function cambiarForma(t: Tablero, id: string, forma: FormaRecorrido): Tablero {
  return conRecorrido(t, id, (r) => {
    if ((r.forma ?? FORMA_DE_PARTIDA) === forma) return r;
    const { forma: _anterior, ...resto } = r;
    return forma === FORMA_DE_PARTIDA ? resto : { ...resto, forma };
  });
}

/** "Elaborado por" y "Por encargo de" de la portada. Un texto vacío quita el campo. */
/**
 * Cambia los créditos de la portada. `null` borra la clave y el recorrido vuelve a heredar (del tablero, luego
 * "PULSO PUCP" y el cliente de la Ficha); "" oculta el crédito; un texto lo fija. Una clave ausente no se toca.
 */
export function cambiarCreditos(
  t: Tablero,
  id: string,
  cambios: { elaborado_por?: string | null; por_encargo_de?: string | null },
): Tablero {
  return conRecorrido(t, id, (r) => {
    const siguiente: Recorrido = { ...r };
    for (const clave of ["elaborado_por", "por_encargo_de"] as const) {
      if (!(clave in cambios)) continue;
      const v = cambios[clave];
      if (v === null || v === undefined) delete siguiente[clave];
      else siguiente[clave] = v.trim();
    }
    return siguiente.elaborado_por === r.elaborado_por && siguiente.por_encargo_de === r.por_encargo_de ? r : siguiente;
  });
}

export function cambiarPatron(t: Tablero, id: string, cambios: Partial<PatronDeLamina>): Tablero {
  return conRecorrido(t, id, (r) => {
    const patron = { ...r.patron, ...cambios };
    const igual = (Object.keys(patron) as (keyof PatronDeLamina)[]).every((k) => patron[k] === r.patron[k]);
    return igual ? r : { ...r, patron };
  });
}

// --- Láminas ------------------------------------------------------------------------------

/**
 * Inserta una lámina después de `despuesDe` (o al final). El id que trae se respeta si
 * está libre; si no, recibe uno nuevo. Devuelve el documento y el id de la lámina.
 */
export function insertarLamina(
  t: Tablero,
  recorrido: string,
  paso: Paso,
  despuesDe: string | null = null,
  azar: Azar = Math.random,
): { documento: Tablero; id: string } {
  const usados = idsDeRecorridos(t);
  const id = paso.id && !usados.has(paso.id) ? paso.id : idDeRecorrido("s", usados, azar);
  const nuevo = { ...paso, id };
  const documento = conRecorrido(t, recorrido, (r) => {
    const i = despuesDe ? r.pasos.findIndex((p) => p.id === despuesDe) : -1;
    const pasos = i < 0 ? [...r.pasos, nuevo] : [...r.pasos.slice(0, i + 1), nuevo, ...r.pasos.slice(i + 1)];
    return { ...r, pasos };
  });
  return { documento, id };
}

/** Copia de la lámina justo después de ella. */
export function duplicarLamina(t: Tablero, recorrido: string, id: string, azar: Azar = Math.random): { documento: Tablero; id: string } {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const p = r?.pasos.find((x) => x.id === id);
  if (!r || !p) return { documento: t, id };
  const copia = copiarPaso(p, idsDeRecorridos(t), azar);
  return insertarLamina(t, recorrido, copia, id, azar);
}

/** Quita la lámina. Devuelve el documento y la lámina que queda elegida (la siguiente o la anterior). */
export function borrarLamina(t: Tablero, recorrido: string, id: string): { documento: Tablero; elegida: string | null } {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const i = r ? r.pasos.findIndex((p) => p.id === id) : -1;
  if (!r || i < 0) return { documento: t, elegida: r?.pasos[0]?.id ?? null };
  const pasos = r.pasos.filter((p) => p.id !== id);
  const documento = conRecorrido(t, recorrido, (x) => ({ ...x, pasos }));
  return { documento, elegida: pasos[Math.min(i, pasos.length - 1)]?.id ?? null };
}

/** Mueve la lámina `id` a la posición de `hacia` (el orden que deja el arrastre). */
export function moverLamina(t: Tablero, recorrido: string, id: string, hacia: number): Tablero {
  return conRecorrido(t, recorrido, (r) => {
    const desde = r.pasos.findIndex((p) => p.id === id);
    const destino = Math.max(0, Math.min(r.pasos.length - 1, hacia));
    if (desde < 0 || desde === destino) return r;
    const pasos = [...r.pasos];
    const [movida] = pasos.splice(desde, 1);
    pasos.splice(destino, 0, movida);
    return { ...r, pasos };
  });
}

const igualJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export type CambiosDeLamina = Partial<Omit<Paso, "id">>;

/** Cambia campos de una lámina. Sin cambios reales devuelve el mismo documento. */
export function editarLamina(t: Tablero, recorrido: string, id: string, cambios: CambiosDeLamina): Tablero {
  return conRecorrido(t, recorrido, (r) => {
    const i = r.pasos.findIndex((p) => p.id === id);
    if (i < 0) return r;
    const actual = r.pasos[i];
    const claves = Object.keys(cambios) as (keyof CambiosDeLamina)[];
    if (claves.every((k) => igualJson(actual[k], cambios[k]))) return r;
    const pasos = [...r.pasos];
    pasos[i] = { ...actual, ...cambios };
    return { ...r, pasos };
  });
}

/**
 * Cambia la maqueta de una lámina. La construcción por partes toma la de partida de la
 * maqueta nueva; la comparación arranca comparando filtros. `completar` (del editor)
 * elige la fuente que la maqueta nueva necesita sin pisar lo que ya calza.
 */
export function cambiarMaqueta(
  t: Tablero,
  recorrido: string,
  id: string,
  maqueta: Maqueta,
  completar: (p: Paso) => Paso = (p) => p,
): Tablero {
  const r = t.recorridos.find((x) => x.id === recorrido);
  const p = r?.pasos.find((x) => x.id === id);
  if (!p || p.maqueta === maqueta) return t;
  const base: Paso = {
    ...p,
    maqueta,
    construir: MAQUETAS_DE_LAMINA[maqueta].construye,
    comparar: maqueta === "comparacion" ? (p.comparar ?? "filtros") : null,
    // Lo que solo vale con un gráfico grande no sigue a otra maqueta: el motor lo marcaría huérfano.
    enfasis: maqueta === "grafico" || maqueta === "grafico-texto" || maqueta === "comparacion" || maqueta === "mapa" ? p.enfasis : null,
    anotaciones: maqueta === "grafico" || maqueta === "grafico-texto" || maqueta === "comparacion" || maqueta === "mapa" ? p.anotaciones : [],
    filtro: MAQUETAS_DE_LAMINA[maqueta].conFiltro ? p.filtro : [],
    filtro_a: maqueta === "comparacion" ? p.filtro_a : [],
    filtro_b: maqueta === "comparacion" ? p.filtro_b : [],
  };
  return editarLamina(t, recorrido, id, completar(base));
}
