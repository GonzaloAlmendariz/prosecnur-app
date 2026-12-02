// Territorial › Zonas por cuotas (ADR 0147): la cuota de UNA unidad (zona o sede) como matriz legible. La
// primera dimensión del catálogo va en filas ("Hombre", "Mujer") y las demás, combinadas, en columnas con su
// rótulo partido en líneas ("Cursa estudios superiores" / "Urbano"), así ninguna cabecera se corta.
// Funciones puras: el componente sólo dibuja.

import type { DimensionCuota } from "../../../api/cuotasDimensiones";
import type { CuotaDeCelda, FichaDeCuotas, ZonaDeCuotas } from "../../../api/materialTerritorial";

export type ColumnaDeMatriz = { clave: string; partes: string[] };
export type GrupoDeColumnas = { rotulo: string; span: number };
export type FilaDeMatriz = { clave: string; rotulo: string; celdas: (number | null)[]; total: number };
export type MatrizDeCuota = {
  /** Rótulo de la dimensión en filas ("Sexo"); vacío si la unidad no declara dimensiones. */
  dimensionFilas: string;
  columnas: ColumnaDeMatriz[];
  /** Primera línea de las columnas agrupada cuando hay dos o más dimensiones en columnas; vacío si no. */
  grupos: GrupoDeColumnas[];
  filas: FilaDeMatriz[];
  totalesColumna: number[];
  total: number;
};

const etiquetaDe = (dims: readonly DimensionCuota[], clave: string, codigo: string): string =>
  dims.find((d) => d.clave === clave)?.niveles.find((n) => n.codigo === codigo)?.etiqueta || codigo;

/** Orden de las claves: el del catálogo de la unidad; si falta, el de la primera celda. */
function clavesDe(cuotas: readonly CuotaDeCelda[], dims: readonly DimensionCuota[]): string[] {
  const enCeldas = new Set(cuotas.flatMap((q) => Object.keys(q.celda)));
  const delCatalogo = dims.map((d) => d.clave).filter((c) => enCeldas.has(c));
  const resto = [...enCeldas].filter((c) => !delCatalogo.includes(c));
  return [...delCatalogo, ...resto];
}

export function matrizDeCuota(unidad: Pick<ZonaDeCuotas, "cuotas" | "dimensiones">): MatrizDeCuota {
  const { cuotas, dimensiones } = unidad;
  const claves = clavesDe(cuotas, dimensiones);
  const total = cuotas.reduce((s, q) => s + q.n, 0);
  // Sin celdas declaradas: una fila por cuota con su rótulo, una sola columna.
  if (!claves.length) {
    const filas = cuotas.map((q, i) => ({ clave: `q${i}`, rotulo: q.rotulo || "Cuota", celdas: [q.n], total: q.n }));
    return { dimensionFilas: "", columnas: [{ clave: "n", partes: ["Entrevistas"] }], grupos: [], filas, totalesColumna: [total], total };
  }
  const [claveFila, ...clavesColumna] = claves;
  const dimensionFilas = dimensiones.find((d) => d.clave === claveFila)?.etiqueta || claveFila;
  const idColumna = (q: CuotaDeCelda) => clavesColumna.map((c) => q.celda[c] ?? "").join("|");
  const columnas: ColumnaDeMatriz[] = [];
  const filasPorCodigo = new Map<string, FilaDeMatriz>();
  for (const q of cuotas) {
    const col = idColumna(q);
    if (!columnas.some((c) => c.clave === col)) {
      columnas.push({
        clave: col,
        partes: clavesColumna.length ? clavesColumna.map((c) => etiquetaDe(dimensiones, c, q.celda[c] ?? "")) : ["Entrevistas"],
      });
    }
    const codigo = q.celda[claveFila] ?? "";
    if (!filasPorCodigo.has(codigo)) {
      // Una cuota sin valor en la dimensión de filas no se pierde: va a su propia fila, rotulada.
      const rotulo = codigo ? etiquetaDe(dimensiones, claveFila, codigo) : "Sin dato";
      filasPorCodigo.set(codigo, { clave: codigo, rotulo, celdas: [], total: 0 });
    }
  }
  const filas = [...filasPorCodigo.values()].map((f) => ({ ...f, celdas: columnas.map(() => null as number | null) }));
  for (const q of cuotas) {
    const fila = filas.find((f) => f.clave === (q.celda[claveFila] ?? ""));
    const i = columnas.findIndex((c) => c.clave === idColumna(q));
    if (!fila || i < 0) continue;
    fila.celdas[i] = (fila.celdas[i] ?? 0) + q.n;
    fila.total += q.n;
  }
  const totalesColumna = columnas.map((_, i) => filas.reduce((s, f) => s + (f.celdas[i] ?? 0), 0));
  const grupos: GrupoDeColumnas[] = [];
  if (clavesColumna.length > 1) {
    for (const c of columnas) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.rotulo === c.partes[0]) ultimo.span += 1;
      else grupos.push({ rotulo: c.partes[0], span: 1 });
    }
  }
  return { dimensionFilas, columnas, grupos, filas, totalesColumna, total };
}

/** Las fichas que se reparten dentro de la unidad: por sede si la cuota va en la sede, si no por su zona. */
export function fichasDeUnidad(
  unidad: Pick<ZonaDeCuotas, "id_zona" | "tipo_unidad">,
  fichas: readonly FichaDeCuotas[],
): FichaDeCuotas[] {
  return fichas.filter((f) => (unidad.tipo_unidad === "sede" ? f.sede === unidad.id_zona : !f.sede && f.zona_o_area === unidad.id_zona));
}

// ---- la hoja de conteo por zona (etapa 10, prototipo "En columnas: Sexo / Edad") ---------------------------
//
// El papel (`collection_territorial_papel_conteo.R`) pone una dimensión en columnas y las demás, combinadas, en
// filas; cada columna se parte en Cuota, Marcas y Logradas. Por defecto va en columnas la primera declarada y
// `dim_columnas` elige otra. Con una sola dimensión, sus niveles van en filas y una sola columna "Total".

export type DimensionDeConteo = { clave: string; etiqueta: string };
export type ColumnaDeConteo = { clave: string; rotulo: string };
export type FilaDeConteo = { clave: string; rotulo: string; cuotas: (number | null)[] };
export type HojaDeConteo = {
  /** La dimensión que va en columnas; `null` con una sola dimensión o sin celdas declaradas. */
  enColumnas: DimensionDeConteo | null;
  columnas: ColumnaDeConteo[];
  filas: FilaDeConteo[];
  total: number;
};

/** Las dimensiones de la cuota de la unidad, en el orden del catálogo: las que se pueden poner en columnas. */
export function dimensionesDeConteo(unidad: Pick<ZonaDeCuotas, "cuotas" | "dimensiones">): DimensionDeConteo[] {
  return clavesDe(unidad.cuotas, unidad.dimensiones).map((clave) => ({
    clave,
    etiqueta: unidad.dimensiones.find((d) => d.clave === clave)?.etiqueta || clave,
  }));
}

/** Las claves que tienen todas las unidades: las únicas que el PDF de todas acepta en `dim_columnas` (si no, 422). */
export function dimensionesComunes(unidades: readonly Pick<ZonaDeCuotas, "cuotas" | "dimensiones">[]): string[] {
  const [primera, ...resto] = unidades.map((u) => dimensionesDeConteo(u).map((d) => d.clave));
  return (primera ?? []).filter((c) => resto.every((r) => r.includes(c)));
}

export function hojaDeConteo(unidad: Pick<ZonaDeCuotas, "cuotas" | "dimensiones">, dimColumnas?: string | null): HojaDeConteo {
  const { cuotas, dimensiones } = unidad;
  const dims = dimensionesDeConteo(unidad);
  const total = cuotas.reduce((s, q) => s + q.n, 0);
  if (dims.length < 2) {
    // Una sola dimensión (o ninguna): sus niveles en filas, una columna "Total".
    const clave = dims[0]?.clave ?? null;
    const filas: FilaDeConteo[] = [];
    for (const q of cuotas) {
      const codigo = clave ? q.celda[clave] ?? "" : `q${filas.length}`;
      const rotulo = clave ? (codigo ? etiquetaDe(dimensiones, clave, codigo) : "Sin dato") : q.rotulo || "Cuota";
      const fila = filas.find((f) => f.clave === codigo);
      if (fila) fila.cuotas[0] = (fila.cuotas[0] ?? 0) + q.n;
      else filas.push({ clave: codigo, rotulo, cuotas: [q.n] });
    }
    return { enColumnas: null, columnas: [{ clave: "total", rotulo: "Total" }], filas, total };
  }
  const enColumnas = dims.find((d) => d.clave === dimColumnas) ?? dims[0];
  const clavesFila = dims.filter((d) => d.clave !== enColumnas.clave).map((d) => d.clave);
  const columnas: ColumnaDeConteo[] = [];
  const filas: FilaDeConteo[] = [];
  const ids: { fila: string; col: string; n: number }[] = [];
  for (const q of cuotas) {
    const col = q.celda[enColumnas.clave] ?? "";
    if (!columnas.some((c) => c.clave === col)) columnas.push({ clave: col, rotulo: col ? etiquetaDe(dimensiones, enColumnas.clave, col) : "Sin dato" });
    const fila = clavesFila.map((c) => q.celda[c] ?? "").join("|");
    if (!filas.some((f) => f.clave === fila)) {
      const rotulo = clavesFila.map((c) => (q.celda[c] ? etiquetaDe(dimensiones, c, q.celda[c]) : "Sin dato")).join(", ");
      filas.push({ clave: fila, rotulo, cuotas: [] });
    }
    ids.push({ fila, col, n: q.n });
  }
  for (const f of filas) f.cuotas = columnas.map(() => null);
  for (const { fila, col, n } of ids) {
    const f = filas.find((x) => x.clave === fila);
    const i = columnas.findIndex((c) => c.clave === col);
    if (f && i >= 0) f.cuotas[i] = (f.cuotas[i] ?? 0) + n;
  }
  return { enColumnas, columnas, filas, total };
}
