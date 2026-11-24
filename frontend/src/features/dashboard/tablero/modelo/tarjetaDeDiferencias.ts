/**
 * La tarjeta de diferencias que se dibuja (diseño del menú de una opción, "Tarjeta de diferencias"; contrato E3,
 * secciones 20 y 21): la proyección de la respuesta del motor que dibujan la app y el visor publicado, y lo que la
 * tarjeta escribe en cada fila. La tarjeta guardada en una escena (su pedido, sus fichas y lo que se lee del paquete)
 * está en `tarjetaGuardada.ts`.
 *
 * - `tarjetaDibujable(respuesta)` solo elige campos (21.3): sin `p`, `p_ajustado`, `regla` ni `base_datos`; la `nota`
 *   pasa a llamarse `lineas` y cada aviso queda en `{codigo, mensaje}`.
 * - `vistaDeLaTarjeta(tarjeta)` ordena lo dibujable en filas sin calcular nada: cada cifra viene en proporción de 0 a 1
 *   y solo se escribe con el formato del escenario (`formatoPorcentaje`, `formatoPuntos`, `formatoEntero`); el ancho de
 *   cada barra y la raya del total son geometría. La marca sale del campo `marca`, no de `veredicto`. Los textos de la
 *   nota y de cada motivo son los del motor.
 * - Un grupo sin casos no se muestra; uno bajo la base mínima sigue como referencia. En modo estricto, un grupo cuya
 *   celda no es publicable no lleva cifra (el motor no la manda). "Con el total": solo los grupos que se apartan.
 *
 * Archivo puro: lo prueba `tarjetaDeDiferencias.test.ts`.
 */

import { anchoDeDibujo, formatoEntero, formatoPorcentaje, formatoPuntos } from "./formato";
import type { CuerpoDeTarjeta, GrupoDeDiferencias, Marca, RespuestaDeDiferencias, TotalDeDiferencias } from "./respuestaDeDiferencias";

// --- Lo que viaja ---------------------------------------------------------------------------------

/** `valor_otra` solo viaja en el modo `otra`, como en R (`.tablero_dif_elegir` copia las claves que la respuesta trae). */
export type GrupoDibujable = Omit<GrupoDeDiferencias, "p" | "p_ajustado" | "valor_otra"> & { valor_otra?: number | null };

export type TotalDibujable = Omit<TotalDeDiferencias, "valor_otra"> & { valor_otra?: number | null };

export type AvisoDibujable = { codigo: string; mensaje: string };

export type CuerpoDibujable = Omit<CuerpoDeTarjeta, "nota" | "avisos" | "grupos" | "partes" | "total"> & {
  total: TotalDibujable;
  grupos: GrupoDibujable[];
  partes: CuerpoDibujable[];
  avisos: AvisoDibujable[];
  /** La `nota` de la respuesta (contrato E3, 21.3: `nota` no viaja con ese nombre). */
  lineas: string[];
};

export type TarjetaDibujable = CuerpoDibujable & Pick<RespuestaDeDiferencias, "modo" | "ponderado" | "proteccion">;

/** Un grupo con los campos de 21.3, elegidos uno por uno (sin `p` ni `p_ajustado`); `valor_otra` solo con otra respuesta. */
const grupoDibujable = (g: GrupoDeDiferencias, conOtra: boolean): GrupoDibujable => ({
  codigo: g.codigo,
  etiqueta: g.etiqueta,
  base: g.base,
  valor: g.valor,
  estado_celda: g.estado_celda,
  ...(conOtra ? { valor_otra: g.valor_otra } : {}),
  resto: g.resto,
  diferencia: g.diferencia,
  veredicto: g.veredicto,
  direccion: g.direccion,
  marca: g.marca,
  motivo: g.motivo,
  motivo_texto: g.motivo_texto,
});

/** Un cuerpo (la respuesta o una parte de "Con el total") con los campos de 21.3, elegidos uno por uno. */
function cuerpoDibujable(c: CuerpoDeTarjeta, conOtra: boolean): CuerpoDibujable {
  return {
    estado: c.estado,
    variable: c.variable,
    codigo: c.codigo,
    etiqueta: c.etiqueta,
    otra: c.otra,
    etiqueta_otra: c.etiqueta_otra,
    por: c.por,
    etiqueta_por: c.etiqueta_por,
    corte: c.corte.map((f) => ({ variable: f.variable, codigo: f.codigo })),
    total: { valor: c.total.valor, base: c.total.base, estado: c.total.estado, ...(conOtra ? { valor_otra: c.total.valor_otra } : {}) },
    grupos: c.grupos.map((g) => grupoDibujable(g, conOtra)),
    partes: c.partes.map((p) => cuerpoDibujable(p, false)),
    omitidos: c.omitidos.map((o) => ({ por: o.por, motivo: o.motivo, mensaje: o.mensaje })),
    motivo: c.motivo,
    avisos: c.avisos.map((a) => ({ codigo: a.codigo, mensaje: a.mensaje })),
    lineas: [...c.nota],
  };
}

/** La proyección de 21.3: lo que se dibuja (y lo que viajará al paquete), sin p, regla ni base. */
export function tarjetaDibujable(r: RespuestaDeDiferencias): TarjetaDibujable {
  return { ...cuerpoDibujable(r, r.modo === "otra"), modo: r.modo, ponderado: r.ponderado, proteccion: r.proteccion };
}

// --- Lo que la tarjeta recibe además ----------------------------------------------------------------

/** Cómo va la tarjeta: con sus cifras, esperándolas, con la causa de un error o sin publicar. */
export type CargaDeTarjeta =
  | { estado: "listo" }
  | { estado: "cargando" }
  | { estado: "error"; causa: string }
  /** El tablero publicado no trae su archivo o, con `causa: "filtro"`, no la trae con el filtro que se ve. */
  | { estado: "no_publicada"; causa?: "filtro" };

/** Un grupo que se puede elegir en la tarjeta (Con el total o un corte declarado). */
export type FichaDeGrupo = { por: string; texto: string; causa: string | null };

/** Las fichas de la tarjeta: los grupos, el elegido y, con un grupo, las otras respuestas de la pregunta. */
export type FichasDeTarjeta = {
  grupos: FichaDeGrupo[];
  elegida: string;
  otras: { codigo: string; etiqueta: string }[];
  otra: string | null;
};

/** La opción comparada, para el encabezado mientras llegan las cifras. */
export type OpcionDeTarjeta = { etiqueta: string; pregunta: string };

/** Todo lo que la tarjeta necesita para dibujarse: lo dibujable, cómo va, las fichas y la opción comparada. */
export type TarjetaParaDibujar = { tarjeta: TarjetaDibujable | null; carga: CargaDeTarjeta; fichas: FichasDeTarjeta; opcion: OpcionDeTarjeta };

/** `por` para comparar con cada corte declarado. */
export const POR_EL_TOTAL = "total";

// --- Lo que se escribe ---------------------------------------------------------------------------

export type MarcaDeFila = { sube: boolean; fragil: boolean; texto: string };
export type BarraDeFila = { valor: string; ancho: number };

export type FilaDeTarjeta = {
  clave: string;
  nombre: string;
  /** Base del grupo escrita ("1,283"), o vacía. */
  base: string;
  barra: BarraDeFila;
  /** Segunda barra (Con otra respuesta). */
  otra: BarraDeFila | null;
  /** Raya del total en la barra (0 a 100), o `null`. */
  total: number | null;
  diferencia: string;
  marca: MarcaDeFila | null;
  /** Grupo que se muestra como referencia y no se compara (base que no alcanza, celda protegida). */
  referencia: boolean;
  /** El texto del motor para la referencia ("n = 15, no se compara"). */
  motivo: string | null;
  esTotal: boolean;
};

export type SeccionDeTarjeta = { clave: string; titulo: string | null; filas: FilaDeTarjeta[] };

/** Una pieza de una línea de la nota: texto del motor o la clave de las marcas que el motor escribe con flechas. */
export type PiezaDeNota = { tipo: "texto"; texto: string } | { tipo: "clave"; marcas: MarcaDeFila[] };

export type VistaDeLaTarjeta = {
  modo: TarjetaDibujable["modo"];
  ceja: string;
  titulo: string;
  /** El encabezado "Frente al resto" sobre la diferencia y la marca. */
  columnas: boolean;
  /** Con otra respuesta: las dos respuestas con su color. */
  leyenda: { a: string; b: string } | null;
  total: FilaDeTarjeta;
  secciones: SeccionDeTarjeta[];
  /** Tarjeta sin ninguna cifra (una agrupación que no se calcula): la causa del motor, en lugar de las filas. */
  sinCifras: string | null;
  /** Líneas del motor y, después, sus avisos y omisiones. */
  nota: PiezaDeNota[][];
};

export const CEJA_CON_EL_TOTAL = "Diferencias con el total";

const minuscula = (t: string): string => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

/** El título de la ceja: "Diferencias por distrito" o "Diferencias con el total". */
export const cejaDeLaTarjeta = (conElTotal: boolean, nombreDelGrupo: string | null): string =>
  conElTotal ? CEJA_CON_EL_TOTAL : `Diferencias por ${minuscula(nombreDelGrupo ?? "grupo")}`;

/** El título con otra respuesta: "Empleo formal y empleo informal". */
export const tituloConOtra = (a: string, b: string | null): string => (b ? `${a} y ${minuscula(b)}` : a);

/** La tarjeta en una línea, para el panel de Armar: "De acuerdo por distrito", "De acuerdo con el total". */
export const resumenDeLaTarjeta = (titulo: string, conElTotal: boolean, nombreDelGrupo: string | null): string =>
  conElTotal ? `${titulo} con el total` : `${titulo} por ${minuscula(nombreDelGrupo ?? "grupo")}`;

const MARCAS_DE_FILA: Readonly<Record<Marca, MarcaDeFila>> = {
  "▲": { sube: true, fragil: false, texto: "Mayor que el resto" },
  "▼": { sube: false, fragil: false, texto: "Menor que el resto" },
  "△": { sube: true, fragil: true, texto: "Mayor que el resto, frágil" },
  "▽": { sube: false, fragil: true, texto: "Menor que el resto, frágil" },
};

/** La marca de un grupo según el campo `marca` del motor. */
export const marcaDeGrupo = (g: Pick<GrupoDibujable, "marca">): MarcaDeFila | null => (g.marca ? MARCAS_DE_FILA[g.marca] : null);

/** Un grupo sin casos no se muestra (diseño): base 0 o motivo `sin_casos`. */
export const grupoVisible = (g: Pick<GrupoDibujable, "motivo" | "base">): boolean => g.motivo !== "sin_casos" && g.base !== 0;

/** Motivos de un grupo que se muestra como referencia, sin comparar. */
const DE_REFERENCIA: ReadonlySet<string> = new Set(["base", "base_insuficiente", "suprimida", "conglomerados"]);

const barra = (valor: number | null): BarraDeFila => ({ valor: formatoPorcentaje(valor), ancho: anchoDeDibujo(valor, 1) });

function filaDeGrupo(g: GrupoDibujable, total: number | null, modo: TarjetaDibujable["modo"], i: number): FilaDeTarjeta {
  // `no_cuadra` de una agrupación: el motor retira la cifra y la base y dice por qué. El de una opción solo retira la marca.
  const sinCifra = g.motivo === "no_cuadra" && g.valor === null;
  const referencia = sinCifra || (g.motivo !== null && DE_REFERENCIA.has(g.motivo)) || g.estado_celda === "suprimida" || g.estado_celda === "base_insuficiente";
  const otra = modo === "otra";
  // En modo estricto el motor no manda la cifra de una celda no publicable: la fila lo dice con el texto del motor o,
  // sin él, como lo dicen los bloques ("Sin cifra").
  const motivo = referencia ? (g.motivo_texto ?? (g.valor === null ? "Sin cifra" : null)) : null;
  return {
    clave: g.codigo ?? `g${i}`,
    nombre: g.etiqueta ?? g.codigo ?? "",
    base: formatoEntero(g.base),
    barra: barra(g.valor),
    otra: otra ? barra(g.valor_otra ?? null) : null,
    total: otra || total === null ? null : anchoDeDibujo(total, 1),
    diferencia: otra || referencia ? "" : formatoPuntos(g.diferencia),
    marca: otra ? null : marcaDeGrupo(g),
    referencia,
    motivo,
    esTotal: false,
  };
}

/**
 * Las piezas de una línea: las flechas con que el motor abre la clave de las marcas ("▲▼  Mayor o menor que el resto",
 * "△A  Frágil") se dibujan como las marcas de la tarjeta; el texto queda tal cual.
 */
export function piezasDeNota(linea: string): PiezaDeNota[] {
  const out: PiezaDeNota[] = [];
  const re = /(▲▼|△▽|△A|▽A|▲|▼|△|▽)\s+/g;
  let desde = 0;
  for (let m = re.exec(linea); m; m = re.exec(linea)) {
    if (m.index > desde) out.push({ tipo: "texto", texto: linea.slice(desde, m.index) });
    const g = m[1];
    const marcas =
      g === "▲▼" ? [MARCAS_DE_FILA["▲"], MARCAS_DE_FILA["▼"]] : g === "△▽" ? [MARCAS_DE_FILA["△"], MARCAS_DE_FILA["▽"]] : g.startsWith("△") ? [MARCAS_DE_FILA["△"]] : g.startsWith("▽") ? [MARCAS_DE_FILA["▽"]] : [MARCAS_DE_FILA[g as Marca]];
    out.push({ tipo: "clave", marcas });
    desde = m.index + m[0].length;
  }
  if (desde < linea.length) out.push({ tipo: "texto", texto: linea.slice(desde) });
  return out;
}

/**
 * Lo que la tarjeta escribe con lo dibujable. `nombreDe` da el nombre corto con que la ficha nombra cada grupo
 * ("Distrito"); sin él, o si no lo conoce, el rótulo que manda el motor (que puede ser la pregunta entera).
 */
export function vistaDeLaTarjeta(t: TarjetaDibujable, nombreDe: (por: string) => string | null = () => null): VistaDeLaTarjeta {
  const nombre = (por: string | null, rotulo: string | null): string | null => (por !== null ? nombreDe(por) : null) ?? rotulo ?? por;
  const total: FilaDeTarjeta = {
    clave: "total",
    nombre: "Total",
    base: formatoEntero(t.total.base),
    barra: barra(t.total.valor),
    otra: t.modo === "otra" ? barra(t.total.valor_otra ?? null) : null,
    total: null,
    diferencia: "",
    marca: null,
    referencia: false,
    motivo: null,
    esTotal: true,
  };
  let secciones: SeccionDeTarjeta[];
  if (t.modo === "total") {
    // Por cada cruce con diferencias, los grupos que se apartan del resto (con dos grupos, el motor marca los dos).
    secciones = t.partes
      .filter((p) => p.estado === "con_marcas")
      .map((p, k) => ({
        clave: p.por ?? `p${k}`,
        titulo: nombre(p.por, p.etiqueta_por),
        filas: p.grupos.filter((g) => grupoVisible(g) && g.marca !== null).map((g, i) => filaDeGrupo(g, p.total.valor, "total", i)),
      }))
      .filter((s) => s.filas.length > 0);
  } else {
    secciones = [{ clave: t.por ?? "grupos", titulo: null, filas: t.grupos.filter(grupoVisible).map((g, i) => filaDeGrupo(g, t.total.valor, t.modo, i)) }];
  }
  const avisos = [...t.avisos.map((a) => a.mensaje), ...t.omitidos.map((o) => o.mensaje)].map((x) => x.trim()).filter(Boolean);
  const lineas = [...t.lineas, ...avisos.filter((a, i) => !t.lineas.includes(a) && avisos.indexOf(a) === i)];
  // Una agrupación que no se calcula llega sin total y sin grupos: la causa va en lugar de unas filas vacías.
  const sinCifras = t.estado === "abstencion" && t.total.valor === null && !t.grupos.length && secciones.every((s) => !s.filas.length) ? (lineas[0] ?? null) : null;
  return {
    modo: t.modo,
    ceja: cejaDeLaTarjeta(t.modo === "total", nombre(t.por, t.etiqueta_por)),
    titulo: t.modo === "otra" ? tituloConOtra(t.etiqueta ?? "", t.etiqueta_otra) : (t.etiqueta ?? ""),
    columnas: sinCifras === null && (t.modo === "por" || (t.modo === "total" && secciones.length > 0)),
    leyenda: t.modo === "otra" && sinCifras === null ? { a: t.etiqueta ?? "", b: t.etiqueta_otra ?? "" } : null,
    total,
    secciones,
    sinCifras,
    nota: (sinCifras ? lineas.slice(1) : lineas).map(piezasDeNota),
  };
}
