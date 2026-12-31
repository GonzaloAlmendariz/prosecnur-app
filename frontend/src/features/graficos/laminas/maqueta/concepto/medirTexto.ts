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

const VOCAL = /[aeiouáéíóúü]/i;
/** Dos consonantes que no se separan: "ecogra-fía", "regis-tro". */
const JUNTAS = /^(?:[bcdfgpt]r|[bcfgp]l|ch|ll|rr|qu)$/i;

/** Una palabra que no entra en `max` se parte con guion al final de una sílaba; la que entra, o la que no se puede partir, queda igual. */
export function partirPalabras(t: string, max: number, z: number, peso = 400, familia = "Arial"): string {
  return t.split(/\s+/).filter(Boolean).map((palabra, k, todas) => {
    if (medirTexto(palabra, z, peso, familia) <= max) return palabra;
    // Una palabra corta delante ("y", "de") comparte el renglón con la primera parte.
    const antes = k > 0 && todas[k - 1].length <= 2 ? `${todas[k - 1]} ` : "";
    for (let i = palabra.length - 2; i >= 2; i--) {
      const par = palabra.slice(i, i + 2), sigue = JUNTAS.test(par) ? palabra[i + 2] : palabra[i + 1];
      const silaba = !VOCAL.test(palabra[i]) && !!sigue && VOCAL.test(sigue) && !JUNTAS.test(palabra.slice(i - 1, i + 1)) && VOCAL.test(palabra.slice(0, i));
      if (silaba && medirTexto(`${antes}${palabra.slice(0, i)}-`, z, peso, familia) <= max) return `${palabra.slice(0, i)}- ${palabra.slice(i)}`;
    }
    return palabra;
  }).join(" ");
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
