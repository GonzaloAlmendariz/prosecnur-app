// Teclado y pegado en las celdas de Hojas (manual de procedimientos, 2026-12-02): flechas, Enter y Tab llevan a la
// celda vecina como en una hoja de cálculo, y un rango copiado de Excel o Sheets se reparte en varias celdas.

export type Direccion = "arriba" | "abajo" | "izquierda" | "derecha";

export type EstadoCursor = {
  texto: string;
  desde: number;
  hasta: number;
  multilinea: boolean;
};

/**
 * A qué celda vecina lleva una tecla, o null si la tecla se queda en la celda (mover el cursor, escribir).
 * Las flechas solo salen de la celda cuando el cursor ya está en el borde: izquierda al inicio, derecha al final,
 * y en una celda de varias líneas arriba en la primera línea y abajo en la última.
 */
export function direccionPorTecla(
  tecla: { key: string; shiftKey: boolean; altKey: boolean; metaKey: boolean; ctrlKey: boolean },
  c: EstadoCursor,
): Direccion | null {
  if (tecla.metaKey || tecla.ctrlKey || tecla.altKey) return null;
  const sinSeleccion = c.desde === c.hasta;
  switch (tecla.key) {
    case "Enter":
      if (!tecla.shiftKey) return "abajo";
      return c.multilinea ? null : "arriba";
    case "Tab":
      return tecla.shiftKey ? "izquierda" : "derecha";
    case "ArrowLeft":
      return !tecla.shiftKey && sinSeleccion && c.desde === 0 ? "izquierda" : null;
    case "ArrowRight":
      return !tecla.shiftKey && sinSeleccion && c.hasta === c.texto.length ? "derecha" : null;
    case "ArrowUp":
      if (tecla.shiftKey) return null;
      return !c.multilinea || !c.texto.slice(0, c.desde).includes("\n") ? "arriba" : null;
    case "ArrowDown":
      if (tecla.shiftKey) return null;
      return !c.multilinea || !c.texto.slice(c.hasta).includes("\n") ? "abajo" : null;
    default:
      return null;
  }
}

/**
 * Lee lo copiado de una hoja de cálculo (columnas separadas por tabulador, filas por salto de línea; una celda con
 * saltos o tabuladores viene entre comillas dobles). Devuelve null si es una sola celda: eso se pega como texto.
 */
export function leerRangoPegado(texto: string): string[][] | null {
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let i = 0;
  let entreComillas = false;
  const t = texto.replace(/\r\n?/g, "\n");
  while (i < t.length) {
    const ch = t[i]!;
    if (entreComillas) {
      if (ch === "\"" && t[i + 1] === "\"") { celda += "\""; i += 2; continue; }
      if (ch === "\"") { entreComillas = false; i += 1; continue; }
      celda += ch;
      i += 1;
      continue;
    }
    if (ch === "\"" && celda === "") { entreComillas = true; i += 1; continue; }
    if (ch === "\t") { fila.push(celda); celda = ""; i += 1; continue; }
    if (ch === "\n") { fila.push(celda); filas.push(fila); fila = []; celda = ""; i += 1; continue; }
    celda += ch;
    i += 1;
  }
  // El salto final que agregan Excel y Sheets no abre una fila nueva.
  if (celda !== "" || fila.length) { fila.push(celda); filas.push(fila); }
  if (filas.length === 0) return null;
  if (filas.length === 1 && filas[0]!.length === 1) return null;
  return filas;
}

export type CambioDeCelda = { fila: number; columna: string; valor: string };

/** Las celdas que escribe un rango pegado desde (fila, columna); lo que cae a la derecha de la última columna se omite. */
export function cambiosDelRango(rango: string[][], fila: number, columna: string, columnas: string[]): { cambios: CambioDeCelda[]; omitidas: number } {
  const inicio = columnas.indexOf(columna);
  if (inicio < 0) return { cambios: [], omitidas: 0 };
  const cambios: CambioDeCelda[] = [];
  let omitidas = 0;
  rango.forEach((valores, df) => {
    valores.forEach((valor, dc) => {
      const col = columnas[inicio + dc];
      if (col === undefined) { omitidas += 1; return; }
      cambios.push({ fila: fila + df, columna: col, valor });
    });
  });
  return { cambios, omitidas };
}
