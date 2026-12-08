// Rutas de una repetición con filtro: `/data/miembros[edad_m < 18]`, `../../miembros[parentesco = '1']/nombre_m`.
// El parser de la app solo estructura la ruta absoluta (`call "@ruta"`); la relativa, que es como la escriben muchos
// formularios hechos a mano, se pasa a una absoluta con una raíz de lectura antes de parsear. Solo para leer: la fila
// guarda la expresión tal como está.

import type { Expr } from "../../logic";

/** Raíz con que se lee una ruta relativa. No se escribe nunca: solo la ven el lector de bloques y el motor de frases. */
export const RAIZ_RELATIVA = "_relativa";

// `../` una o más veces, después un camino de nombres, y el filtro. Sin un `[` detrás no es una repetición filtrada.
const RUTA_RELATIVA = /(^|[\s(,=<>!+*-])((?:\.\.\/)+)([A-Za-z_][A-Za-z0-9_.-]*(?:\/[A-Za-z_][A-Za-z0-9_.-]*)*)(?=\s*\[)/g;

/** `count(../../miembros[…])` se lee como `count(/_relativa/miembros[…])`; el resto del texto no cambia. */
export function absolutizarRutas(texto: string): string {
  if (!texto.includes("../")) return texto;
  return texto.replace(RUTA_RELATIVA, (_m, antes: string, _subidas: string, camino: string) => `${antes}/${RAIZ_RELATIVA}/${camino}`);
}

type Llamada = Extract<Expr, { kind: "call" }>;

const texto = (e: Expr | undefined): string | null => (e?.kind === "literal" && typeof e.value === "string" ? e.value : null);

/** Una ruta con filtro, leída: la repetición (último tramo), el filtro y la pregunta del final (o null). */
export type RutaFiltrada = { repeticion: string; filtro: Expr; campo: string | null };

export function rutaFiltrada(e: Expr | undefined): RutaFiltrada | null {
  if (!e || e.kind !== "call" || e.name !== "@ruta" || e.args.length !== 3) return null;
  const prefijo = texto(e.args[0]);
  const sufijo = texto(e.args[2]);
  if (prefijo === null || sufijo === null) return null;
  const repeticion = prefijo.split("/").filter(Boolean).pop();
  if (!repeticion) return null;
  const campo = sufijo === "" ? null : /^\/([A-Za-z_][A-Za-z0-9_.-]*)$/.exec(sufijo)?.[1] ?? undefined;
  if (campo === undefined) return null;
  return { repeticion, filtro: e.args[1]!, campo };
}

/**
 * El filtro como condición sobre las preguntas de la vuelta: cada nombre suelto (`@campo`) pasa a ser la pregunta
 * (`${p}` ya lo es: la normalización no lo cambia por "la respuesta" dentro de una ruta).
 */
export function filtroComoCondicion(e: Expr): Expr {
  switch (e.kind) {
    case "call":
      if (e.name === "@campo" && texto(e.args[0]) !== null) return { kind: "ref", name: texto(e.args[0])! };
      return { ...e, args: e.args.map((a) => filtroComoCondicion(a)) } satisfies Llamada;
    case "compare":
      return { ...e, left: filtroComoCondicion(e.left), right: filtroComoCondicion(e.right) };
    case "logical":
      return { ...e, operands: e.operands.map((o) => filtroComoCondicion(o)) };
    case "not":
      return { ...e, operand: filtroComoCondicion(e.operand) };
    default:
      return e;
  }
}
