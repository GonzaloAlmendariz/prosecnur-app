// =============================================================================
// piezas/modelo/fragmentos.ts — fragmentos de "tiene la forma" escritos de otra manera
// =============================================================================
// Las reglas reales escriben un correo o un texto fijo de formas que la pieza no escribe (`[^@\s]+@…`, `[/]`). El
// lector las reconoce como la misma parte y guarda el fragmento original en `ParteFormato.re`; la escritura lo
// devuelve tal cual mientras la parte siga diciendo lo mismo, para que abrir y guardar sin cambios no toque la fila.
// =============================================================================

// Un tramo del correo: una clase entre corchetes, \S o el punto, con + o {n,} / {n,m}.
const TRAMO = String.raw`(?:\[[^\]]+\]|\\S|\.)(?:\+|\{\d+,\d*\})`;
const CORREO = new RegExp(String.raw`^${TRAMO}@${TRAMO}\\\.${TRAMO}`);

/** Fragmento de correo (algo, @, algo, punto, algo) al comienzo de `s`, o null. */
export function correoAlInicio(s: string): string | null {
  return CORREO.exec(s)?.[0] ?? null;
}

/** El fragmento entero es un correo. */
export function esCorreo(re: string): boolean {
  return correoAlInicio(re) === re;
}

/** Un carácter literal entre corchetes (`[/]`, `[-]`) al comienzo de `s`. */
export function claseDeUnCaracter(s: string): string | null {
  return /^\[([^\\\]^])\]/.exec(s)?.[1] ?? null;
}

/** Texto que dice un fragmento de texto fijo: `[/]` es "/", `\.` es ".". */
export function textoDeFijo(re: string): string {
  return re.replace(/\[([^\\\]^])\]|\\(.)/g, (_todo, clase: string | undefined, escapado: string | undefined) => clase ?? escapado ?? "");
}
