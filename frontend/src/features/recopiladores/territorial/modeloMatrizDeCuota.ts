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
