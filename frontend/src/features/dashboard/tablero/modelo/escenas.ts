/**
 * Puente entre la escena que guarda el motor y la lámina que dibujan las vistas de hoy
 * (contrato de escenas, 1.6 y plan de oleadas, sección 6). Temporal: se retira cuando el
 * escenario y el editor nuevos lean escenas directamente.
 *
 * - `laminaAEscena`: la migración de R (`.tablero_lamina_a_escena`), campo por campo. Un paso
 *   nuevo o editado se escribe así.
 * - `laminaDeEscena`: lo que la vista de láminas sabe dibujar de una escena. Una escena que la
 *   lámina no alcanza (más de un bloque, gráfico propio, comparar, otros elementos) se dibuja
 *   con su bloque principal.
 * - `escenaDePaso`: la escena que se guarda. Parte de la escena leída y solo cambia lo que el
 *   editor de láminas tocó; sin cambios, devuelve la escena tal cual.
 * - `tableroParaR`: el documento como lo guarda el motor, con escenas.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import {
  TIPOS_CIFRA_PRINCIPAL,
  TIPOS_MAPA,
  TIPOS_POR_FORMA_DE_CIFRA,
  esComposicionConDivision,
  type Composicion,
  type FormaDeEntrada,
  type Llegada,
} from "./composiciones";
import type { BloqueNombrable } from "./normalizarEscena";
import type {
  Anotacion,
  DiferenciasDeEscena,
  ElementoAnotacion,
  ElementoDeEscena,
  EntradaDeEncuadre,
  Escena,
  Maqueta,
  Pagina,
  Paso,
  Recorrido,
  Tablero,
  Transicion,
} from "./tipos";

/** Bloques que una escena puede nombrar, por id: los de las páginas y los gráficos propios. */
export type IndiceDeEscenas = ReadonlyMap<string, BloqueNombrable>;

export function indiceDeEscenas(paginas: readonly Pagina[], recorridos: readonly Pick<Recorrido, "id" | "graficos">[] = []): IndiceDeEscenas {
  const out = new Map<string, BloqueNombrable>();
  for (const p of paginas) for (const b of p.bloques) out.set(b.id, { tipo: b.tipo, consulta: b.consulta, pagina: p.id, recorrido: null });
  for (const r of recorridos) for (const g of r.graficos) out.set(g.id, { tipo: g.tipo, consulta: g.consulta, pagina: null, recorrido: r.id });
  return out;
}

const COMPOSICION_DE_MAQUETA: Partial<Record<Maqueta, Composicion>> = {
  cifra: "uno-ancho",
  "tres-cifras": "uno-ancho",
  cita: "uno-ancho",
  grafico: "uno-ancho",
  "grafico-texto": "uno-texto",
  mapa: "uno-texto",
  comparacion: "comparacion",
};
const CLASES: readonly Maqueta[] = ["portada", "separador", "cierre", "metodologia", "texto", "imagen"];
const LLEGADA_DE_TRANSICION: Record<Transicion, Llegada> = { transformar: "viaje", desplazar: "viaje", fundido: "fundido" };

const incluye = (lista: readonly string[], v: string | undefined): boolean => v !== undefined && lista.includes(v);

function tieneCifraPrincipal(b: BloqueNombrable | undefined): boolean {
  return b !== undefined && incluye(TIPOS_CIFRA_PRINCIPAL, b.tipo) && (b.consulta?.variables.length ?? 0) === 1 && (b.consulta?.cruce ?? null) === null;
}

function idLibre(base: string, usados: ReadonlySet<string>): string {
  let id = base;
  let k = 1;
  while (usados.has(id)) {
    k += 1;
    id = `${base}${k}`;
  }
  return id;
}

type Lamina = Omit<Paso, "escena">;

/** Escena que corresponde a una lámina, como la migración de R (`.tablero_lamina_a_escena`). */
export function laminaAEscena(x: Lamina, indice: IndiceDeEscenas): Escena {
  const foco = x.foco;
  const b = foco === null ? undefined : indice.get(foco);
  const pagina = x.pagina ?? (b?.pagina ?? null);
  const esClase = CLASES.includes(x.maqueta);
  let clase: Escena["clase"] = esClase ? (x.maqueta as Escena["clase"]) : null;
  let composicion: Composicion | null = esClase ? null : (COMPOSICION_DE_MAQUETA[x.maqueta] ?? null);
  let entradas: EntradaDeEncuadre[] = [];
  if (!esClase && foco === null) {
    if (pagina === null) {
      clase = "texto";
      composicion = null;
    } else composicion = "pagina";
  } else if (!esClase && foco !== null) {
    let forma: FormaDeEntrada | null =
      x.maqueta === "cifra" ? (incluye(TIPOS_POR_FORMA_DE_CIFRA, b?.tipo) ? "cifra" : null) : x.maqueta === "tres-cifras" ? (b?.tipo === "fila_cifras" ? "cifras" : null) : null;
    if (x.mapa_modo === "burbujas" && incluye(TIPOS_MAPA, b?.tipo)) forma = "burbujas";
    const item = forma === "cifra" && b?.tipo === "fila_cifras" ? x.item : null;
    const tramo = b?.tipo === "escala" ? x.tramo : null;
    if (composicion === "comparacion") {
      entradas = [
        { bloque: foco, lado: "a", filtro: x.filtro_a, forma, item, tramo, comparar_forma: null, comparar_grupos: null },
        { bloque: x.foco_b ?? foco, lado: "b", filtro: x.filtro_b, forma: null, item: null, tramo: null, comparar_forma: null, comparar_grupos: null },
      ];
    } else {
      entradas = [{ bloque: foco, lado: null, filtro: [], forma, item, tramo, comparar_forma: null, comparar_grupos: null }];
    }
  }
  const comparacion = composicion === "comparacion";
  const elementos: ElementoDeEscena[] = [];
  if (entradas.length) {
    for (const a of x.anotaciones) {
      const l = comparacion ? (a.lado ?? "a") : null;
      elementos.push({
        id: a.id,
        tipo: "anotacion",
        bloque: l === "b" ? entradas[1].bloque : (foco as string),
        lado: l,
        estilo: a.tipo,
        ancla: a.ancla,
        ancla_fin: a.ancla_fin,
        texto: a.nota,
        dx: a.dx,
        dy: a.dy,
      });
    }
  }
  const usados = new Set(elementos.map((e) => e.id));
  if (x.maqueta === "grafico-texto" && entradas.length && tieneCifraPrincipal(b)) {
    const nuevo = idLibre("x_cifra", usados);
    usados.add(nuevo);
    elementos.push({ id: nuevo, tipo: "cifra", bloque: foco as string, lado: null, codigo: null, item: null, vista: "numero", texto: "", lugar: null });
  }
  if (x.imagen !== null) elementos.push({ id: idLibre("x_imagen", usados), tipo: "imagen", imagen: x.imagen, alt: x.imagen_alt, caja: null });
  return {
    id: x.id,
    clase,
    encuadre: { pagina, bloques: entradas, principal: null },
    composicion,
    division: esComposicionConDivision(composicion) ? x.division : null,
    antetitulo: "",
    titular: x.titular,
    subtitulo: "",
    apoyo: x.apoyo,
    puntos: [...x.puntos],
    alinear: x.alinear,
    lectura: "",
    elementos,
    estado: { filtro: [...x.filtro], resaltada: x.enfasis, comparar: null, diferencias: null },
    movimiento: { llegada: x.transicion === null ? null : LLEGADA_DE_TRANSICION[x.transicion], por_partes: x.construir, segundos: x.duracion },
    saltar_sin_cifra: x.saltar_sin_cifra,
    nota: x.nota,
  };
}

// --- Escena a lámina ---------------------------------------------------------------------

const esDePagina = (indice: IndiceDeEscenas, e: EntradaDeEncuadre): boolean => {
  const info = indice.get(e.bloque);
  return info !== undefined && info.recorrido === null;
};

function laminaVacia(e: Escena): Lamina {
  return {
    id: e.id,
    maqueta: "grafico",
    pagina: e.encuadre.pagina,
    foco: null,
    foco_b: null,
    item: null,
    filtro: [...e.estado.filtro],
    filtro_a: [],
    filtro_b: [],
    comparar: null,
    titular: e.titular,
    apoyo: e.apoyo,
    nota: e.nota,
    puntos: [...e.puntos],
    alinear: e.alinear,
    enfasis: e.estado.resaltada,
    anotaciones: [],
    construir: e.movimiento.por_partes,
    transicion: e.movimiento.llegada === "viaje" ? "transformar" : e.movimiento.llegada === "fundido" ? "fundido" : null,
    duracion: e.movimiento.segundos,
    tramo: null,
    imagen: null,
    imagen_alt: "",
    division: null,
    mapa_modo: null,
    saltar_sin_cifra: e.saltar_sin_cifra,
  };
}

function anotacionDeLamina(el: ElementoAnotacion, conLado: boolean): Anotacion {
  return { id: el.id, tipo: el.estilo, ancla: el.ancla, ancla_fin: el.ancla_fin, lado: conLado ? el.lado : null, nota: el.texto, dx: el.dx, dy: el.dy };
}

/** La entrada que la lámina muestra: la principal si es de una página; si no, la primera de una página. */
function entradaMostrada(e: Escena, indice: IndiceDeEscenas): EntradaDeEncuadre | null {
  const dePagina = e.encuadre.bloques.filter((x) => esDePagina(indice, x));
  return dePagina.find((x) => x.bloque === e.encuadre.principal) ?? dePagina[0] ?? null;
}

/**
 * Lo que la vista de láminas sabe dibujar de una escena. Una escena de clase es su maqueta;
 * una de un bloque, la maqueta equivalente; una comparación de dos bloques de página, la
 * comparación. El resto (varios bloques, la vista de página, un gráfico propio) se dibuja como
 * "Gráfico a toda lámina" con el bloque principal; si ningún bloque es de una página, sin bloque.
 */
export function laminaDeEscena(e: Escena, indice: IndiceDeEscenas): Lamina {
  const l = laminaVacia(e);
  const imagen = e.elementos.find((el) => el.tipo === "imagen");
  if (imagen && imagen.tipo === "imagen") {
    l.imagen = imagen.imagen;
    l.imagen_alt = imagen.alt;
  }
  if (e.clase !== null) return { ...l, maqueta: e.clase };
  const anotaciones = (pred: (el: ElementoAnotacion) => boolean, conLado: boolean): Anotacion[] =>
    e.elementos.flatMap((el) => (el.tipo === "anotacion" && pred(el) ? [anotacionDeLamina(el, conLado)] : []));
  if (e.composicion === "comparacion") {
    const a = e.encuadre.bloques.find((x) => x.lado === "a");
    const b = e.encuadre.bloques.find((x) => x.lado === "b");
    if (a && b && esDePagina(indice, a) && esDePagina(indice, b)) {
      const mismo = a.bloque === b.bloque;
      return {
        ...l,
        maqueta: "comparacion",
        foco: a.bloque,
        foco_b: mismo ? null : b.bloque,
        comparar: mismo ? "filtros" : "graficos",
        filtro_a: [...a.filtro],
        filtro_b: [...b.filtro],
        item: a.forma === "cifra" ? a.item : null,
        tramo: a.tramo,
        mapa_modo: a.forma === "burbujas" ? "burbujas" : null,
        anotaciones: anotaciones((el) => (el.lado === "a" && el.bloque === a.bloque) || (el.lado === "b" && el.bloque === b.bloque), true),
      };
    }
  }
  const entrada = entradaMostrada(e, indice);
  if (entrada === null) return l;
  const tipo = indice.get(entrada.bloque)?.tipo;
  const esMapa = incluye(TIPOS_MAPA, tipo);
  const deUno = e.encuadre.bloques.length === 1 && e.composicion !== "pagina";
  let maqueta: Maqueta = "grafico";
  if (deUno && e.composicion === "uno-ancho") {
    maqueta = entrada.forma === "cifra" ? "cifra" : entrada.forma === "cifras" ? "tres-cifras" : tipo === "hallazgo" || tipo === "cifra" ? "cita" : esMapa ? "mapa" : "grafico";
  } else if (deUno && e.composicion === "uno-texto") {
    maqueta = esMapa ? "mapa" : "grafico-texto";
  }
  return {
    ...l,
    maqueta,
    foco: entrada.bloque,
    item: maqueta === "cifra" ? entrada.item : null,
    tramo: entrada.tramo,
    mapa_modo: entrada.forma === "burbujas" ? "burbujas" : null,
    division: e.composicion === "uno-texto" && deUno ? e.division : null,
    anotaciones: anotaciones((el) => el.bloque === entrada.bloque && el.lado === null, false),
  };
}

// --- Lámina editada a escena ---------------------------------------------------------------

const ESTRUCTURA = ["maqueta", "pagina", "foco", "foco_b", "item", "filtro_a", "filtro_b", "comparar", "tramo", "mapa_modo"] as const;

function igual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** ¿Cada bloque del encuadre sigue en su página o entre los gráficos propios del recorrido? */
function escenaVigente(e: Escena, indice: IndiceDeEscenas, paginas: ReadonlySet<string>, recorrido: string | null): boolean {
  if (e.encuadre.pagina !== null && !paginas.has(e.encuadre.pagina)) return false;
  return e.encuadre.bloques.every((x) => {
    const info = indice.get(x.bloque);
    if (!info) return false;
    return info.recorrido !== null ? info.recorrido === recorrido : info.pagina === e.encuadre.pagina;
  });
}

/**
 * La tarjeta de diferencias si su bloque y su lado siguen en el encuadre; si no, `null` (contrato E3, 21.5: una
 * operación que cambia el encuadre suelta la tarjeta en vez de dejar una referencia que el motor rechaza). Fuera de
 * una comparación la tarjeta no lleva lado, y en una comparación lo lleva: cambiar entre las dos cambia el corte de la
 * cifra, así que también la suelta.
 */
export function diferenciasVigentes(e: Pick<Escena, "clase" | "composicion" | "encuadre" | "estado">): DiferenciasDeEscena | null {
  const d = e.estado.diferencias;
  if (d === null || e.clase !== null) return null;
  const comparacion = e.composicion === "comparacion";
  if (comparacion !== (d.lado !== null)) return null;
  return e.encuadre.bloques.some((x) => x.bloque === d.bloque && (!comparacion || x.lado === d.lado)) ? d : null;
}

function anclaVigente(el: ElementoDeEscena, e: Escena): boolean {
  if (el.tipo !== "cifra" && el.tipo !== "anotacion") return true;
  const comparacion = e.composicion === "comparacion";
  return e.encuadre.bloques.some((x) => x.bloque === el.bloque && (comparacion ? x.lado === el.lado : el.lado === null));
}

function conIdsLibres(base: readonly ElementoDeEscena[], nuevos: readonly ElementoDeEscena[]): ElementoDeEscena[] {
  const usados = new Set(base.map((el) => el.id));
  const out = [...base];
  for (const el of nuevos) {
    const id = idLibre(el.id, usados);
    usados.add(id);
    out.push({ ...el, id });
  }
  return out;
}

export type ContextoDeEscenas = { indice: IndiceDeEscenas; paginas: ReadonlySet<string>; recorrido: string | null };

/**
 * La escena que se guarda para un paso. Sin escena leída (paso nuevo), la migración de la
 * lámina. Con escena, solo cambia lo que el editor de láminas tocó: textos, filtro, opción
 * destacada y movimiento en su campo; un cambio de maqueta, bloque, ítem, tramo o filtros por
 * lado reemplaza el encuadre y la composición, y conserva los elementos que siguen anclados.
 * Lo que la lámina no muestra (otros bloques, citas, formas, comparar, lectura) no se pierde.
 * Si la escena leída nombra un bloque que ya no existe, se guarda lo que la lámina muestra.
 */
export function escenaDePaso(p: Paso, ctx: ContextoDeEscenas): Escena {
  const { escena: e, ...lam } = p;
  const cand = laminaAEscena(lam, ctx.indice);
  if (!e) return cand;
  if (!escenaVigente(e, ctx.indice, ctx.paginas, ctx.recorrido)) {
    return {
      ...cand,
      antetitulo: e.antetitulo,
      subtitulo: e.subtitulo,
      lectura: e.lectura,
      elementos: conIdsLibres(cand.elementos, e.elementos.filter((el) => el.tipo === "cita" || el.tipo === "forma")).slice(0, 12),
    };
  }
  const vista = laminaDeEscena(e, ctx.indice);
  const cambio = (k: keyof Lamina): boolean => k !== "id" && !igual(lam[k], vista[k]);
  const r: Escena = { ...e, id: p.id, encuadre: e.encuadre, estado: { ...e.estado }, movimiento: { ...e.movimiento } };
  if (cambio("titular")) r.titular = lam.titular;
  if (cambio("apoyo")) r.apoyo = lam.apoyo;
  if (cambio("puntos")) r.puntos = [...lam.puntos];
  if (cambio("alinear")) r.alinear = lam.alinear;
  if (cambio("nota")) r.nota = lam.nota;
  if (cambio("saltar_sin_cifra")) r.saltar_sin_cifra = lam.saltar_sin_cifra;
  if (cambio("filtro")) r.estado.filtro = [...lam.filtro];
  if (cambio("enfasis")) r.estado.resaltada = lam.enfasis;
  if (cambio("construir")) r.movimiento.por_partes = cand.movimiento.por_partes;
  if (cambio("transicion")) r.movimiento.llegada = cand.movimiento.llegada;
  if (cambio("duracion")) r.movimiento.segundos = cand.movimiento.segundos;
  const estructural = ESTRUCTURA.some((k) => cambio(k));
  if (estructural) {
    r.clase = cand.clase;
    r.composicion = cand.composicion;
    r.encuadre = cand.encuadre;
    r.division = cand.division;
  } else if (cambio("division") && esComposicionConDivision(r.composicion)) {
    r.division = lam.division;
  }
  if (!esComposicionConDivision(r.composicion)) r.division = null;

  let elementos = [...e.elementos];
  const mostradas = new Set(vista.anotaciones.map((a) => a.id));
  const nuevos: ElementoDeEscena[] = [];
  if (estructural || cambio("anotaciones")) {
    elementos = elementos.filter((el) => !(el.tipo === "anotacion" && mostradas.has(el.id)));
    nuevos.push(...cand.elementos.filter((el) => el.tipo === "anotacion"));
  }
  if (cambio("imagen") || cambio("imagen_alt")) {
    const i = elementos.findIndex((el) => el.tipo === "imagen");
    if (i >= 0 && lam.imagen === null) elementos.splice(i, 1);
    else if (i >= 0 && lam.imagen !== null) elementos[i] = { ...(elementos[i] as Extract<ElementoDeEscena, { tipo: "imagen" }>), imagen: lam.imagen, alt: lam.imagen_alt };
    else nuevos.push(...cand.elementos.filter((el) => el.tipo === "imagen"));
  }
  elementos = elementos.filter((el) => anclaVigente(el, r));
  r.estado.diferencias = diferenciasVigentes(r);
  if (estructural) {
    const cifra = cand.elementos.find((el) => el.tipo === "cifra");
    if (cifra && cifra.tipo === "cifra" && !elementos.some((el) => el.tipo === "cifra" && el.bloque === cifra.bloque)) nuevos.push(cifra);
  }
  r.elementos = conIdsLibres(elementos, nuevos).slice(0, 12);
  return r;
}

/** El paso tal como lo dibuja la vista de láminas, con la escena leída para no perderla al guardar. */
export function pasoDeEscena(e: Escena, indice: IndiceDeEscenas): Paso {
  return { ...laminaDeEscena(e, indice), escena: e };
}

/** El documento como lo guarda el motor: cada paso es una escena. */
export function tableroParaR(t: Tablero): Omit<Tablero, "recorridos"> & { recorridos: (Omit<Recorrido, "pasos"> & { pasos: Escena[] })[] } {
  const indice = indiceDeEscenas(t.paginas, t.recorridos);
  const paginas = new Set(t.paginas.map((p) => p.id));
  return {
    ...t,
    recorridos: t.recorridos.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      estilo: r.estilo,
      // La paleta y la forma de partida no se escriben (igual que en `normalizar.ts`).
      ...(r.paleta ? { paleta: r.paleta } : {}),
      ...(r.forma ? { forma: r.forma } : {}),
      ...(r.elaborado_por !== undefined ? { elaborado_por: r.elaborado_por } : {}),
      ...(r.por_encargo_de !== undefined ? { por_encargo_de: r.por_encargo_de } : {}),
      patron: r.patron,
      publicar: r.publicar,
      graficos: r.graficos,
      pasos: r.pasos.map((p) => escenaDePaso(p, { indice, paginas, recorrido: r.id })),
    })),
  };
}
