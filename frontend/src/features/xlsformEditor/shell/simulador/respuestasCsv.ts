// Las respuestas de una prueba en Probar, en un CSV con la forma de una exportación de la plataforma: una fila, una
// columna por pregunta y por cálculo en el orden del formulario, con el nombre interno de cada una como encabezado. La
// selección múltiple guarda sus códigos separados por espacio, como la plataforma. Una pregunta dentro de una
// repetición lleva una columna por vuelta (`miembro_edad_1`, `miembro_edad_2`, y `_1_2` en una repetición anidada).
// Sirve para ver cómo llega un caso antes de salir a campo y para cargarlo en Procesamiento como base de prueba.

import type { SimValue } from "./modeloRecorrido";

export type NodoCsv = { name: string; kind: string; typeInfo: { base: string } };

const BASES_CON_RESPUESTA = new Set([
  "select_one", "select_multiple", "integer", "decimal", "text", "date", "time", "datetime", "range", "geopoint",
  "acknowledge", "calculate", "hidden", "barcode", "rank",
]);

const celda = (valor: SimValue | undefined): string => {
  const texto = Array.isArray(valor) ? valor.join(" ") : (valor ?? "");
  return /[",\n\r;]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
};

const ordenRuta = (a: string, b: string) => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
};

/** Encabezados y valores de la prueba. `valores` junta lo de la vista activa y las claves `nombre#ruta` por vuelta. */
export function columnasDePrueba(
  outline: readonly NodoCsv[],
  valores: Readonly<Record<string, SimValue>>,
): Array<{ columna: string; valor: SimValue | undefined }> {
  const rutasPorNombre = new Map<string, string[]>();
  Object.keys(valores).forEach((clave) => {
    const corte = clave.indexOf("#");
    if (corte < 0) return;
    const nombre = clave.slice(0, corte);
    rutasPorNombre.set(nombre, [...(rutasPorNombre.get(nombre) ?? []), clave.slice(corte + 1)]);
  });
  const salida: Array<{ columna: string; valor: SimValue | undefined }> = [];
  const vistos = new Set<string>();
  outline.forEach((nodo) => {
    const nombre = nodo.name.trim();
    if (!nombre || vistos.has(nombre)) return;
    if (nodo.kind !== "question" && nodo.kind !== "calculate") return;
    if (nodo.kind === "question" && !BASES_CON_RESPUESTA.has(nodo.typeInfo.base)) return;
    vistos.add(nombre);
    const rutas = rutasPorNombre.get(nombre);
    if (rutas?.length) {
      [...rutas].sort(ordenRuta).forEach((ruta) => {
        salida.push({ columna: `${nombre}_${ruta.replace(/\./g, "_")}`, valor: valores[`${nombre}#${ruta}`] });
      });
      return;
    }
    salida.push({ columna: nombre, valor: valores[nombre] });
  });
  return salida;
}

/** El CSV completo, con BOM para que Excel lea las tildes. */
export function respuestasDePruebaCsv(outline: readonly NodoCsv[], valores: Readonly<Record<string, SimValue>>): string {
  const columnas = columnasDePrueba(outline, valores);
  const encabezado = columnas.map((c) => celda(c.columna)).join(",");
  const fila = columnas.map((c) => celda(c.valor)).join(",");
  return `﻿${encabezado}\r\n${fila}\r\n`;
}
