// Medir y cortar texto para los dibujos de la maqueta conceptual: los rótulos largos van en dos renglones y el segundo se
// corta con puntos suspensivos; la letra nunca se achica (Gonzalo, 2026-12-22: tiene que leerse en un MacBook).

let lienzo: CanvasRenderingContext2D | null | undefined;
const memoria = new Map<string, number>();

function contexto(): CanvasRenderingContext2D | null {
  if (lienzo !== undefined) return lienzo;
  lienzo = null;
  // jsdom no trae canvas: allí se estima por el número de letras.
  if (typeof document !== "undefined" && !/jsdom/i.test(globalThis.navigator?.userAgent ?? "")) lienzo = document.createElement("canvas").getContext("2d");
  return lienzo;
}

/** La familia con que se mide y se pinta; la fija la maqueta con la letra del formato. */
export function medirTexto(t: string, z: number, peso = 400, familia = "Arial"): number {
  const clave = `${familia}|${peso}|${t}`;
  let a = memoria.get(clave);
  if (a === undefined) {
    const c = contexto();
    if (c) { c.font = `${peso} 100px ${familia}, Helvetica, Arial, sans-serif`; a = c.measureText(t).width / 100; }
    else a = t.length * (peso >= 600 ? 0.58 : 0.53);
    if (memoria.size > 4000) memoria.clear();
    memoria.set(clave, a);
  }
  return a * z;
}

export function cortarTexto(t: string, max: number, z: number, peso = 400, familia = "Arial"): string {
  if (medirTexto(t, z, peso, familia) <= max) return t;
  let s = t;
  while (s && medirTexto(`${s}…`, z, peso, familia) > max) s = s.slice(0, -1);
  s = s.trimEnd().replace(/[,;:.(]$/, "");
  return s ? `${s}…` : "";
}

/** Hasta `n` renglones de `max` de ancho; el último se corta. */
export function renglones(t: string, max: number, z: number, peso = 400, n = 2, familia = "Arial"): string[] {
  const salida: string[] = [];
  let actual = "";
  for (const palabra of t.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (actual && medirTexto(prueba, z, peso, familia) > max) { salida.push(actual); actual = palabra; } else actual = prueba;
  }
  if (actual) salida.push(actual);
  const caben = salida.length > n ? [...salida.slice(0, n - 1), salida.slice(n - 1).join(" ")] : salida;
  return caben.map((l) => cortarTexto(l, max, z, peso, familia)).filter(Boolean);
}
