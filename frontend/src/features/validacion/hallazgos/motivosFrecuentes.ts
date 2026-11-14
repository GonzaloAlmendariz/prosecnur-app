// Motivos frecuentes de la Decisión (V-03 de la segunda pasada de
// Procesamiento): primero los que el equipo ya escribió en las decisiones de
// esta base, del más usado al menos usado; después, hasta completar, los
// habituales del tratamiento elegido. Elegir uno escribe el motivo; si ya hay
// texto, lo añade al final.

/** Los habituales de cada tratamiento, por su acción del motor. */
const HABITUALES: Readonly<Record<string, readonly string[]>> = {
  ignore_rule: ["Verificado en la ficha física", "Encuesta interrumpida", "Queda como dato perdido"],
  replace_value: ["Corregido con la ficha física", "Error de digitación"],
  set_value: ["Corregido con la ficha física", "Error de digitación"],
  recode_map: ["Corregido con la ficha física", "Error de digitación"],
  normalize_value: ["Error de digitación"],
  nullify_fields: ["Respuesta que no correspondía por el salto", "Valor imposible"],
  exclude_cases: ["Caso duplicado", "Encuesta incompleta"],
};

const COMUN = "Verificado en la ficha física";

/** Hasta `maximo` motivos: los usados en la base primero, luego los habituales del tratamiento. */
export function motivosFrecuentes(
  usados: readonly (string | null | undefined)[],
  accion: string,
  maximo = 5,
): string[] {
  const cuenta = new Map<string, { texto: string; n: number; primero: number }>();
  usados.forEach((u, i) => {
    const texto = (u ?? "").trim();
    if (!texto) return;
    const clave = texto.toLocaleLowerCase("es");
    const previo = cuenta.get(clave);
    if (previo) previo.n += 1;
    else cuenta.set(clave, { texto, n: 1, primero: i });
  });
  const deLaBase = [...cuenta.values()].sort((a, b) => b.n - a.n || a.primero - b.primero).map((c) => c.texto);
  const habituales = HABITUALES[accion] ?? [COMUN];
  const salida: string[] = [];
  const vistos = new Set<string>();
  for (const m of [...deLaBase, ...habituales]) {
    const clave = m.toLocaleLowerCase("es");
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    salida.push(m);
    if (salida.length >= maximo) break;
  }
  return salida;
}

/** El motivo con el frecuente elegido: lo escribe si está vacío y lo añade si ya hay texto. */
export function conMotivo(actual: string, elegido: string): string {
  const previo = actual.trim();
  if (!previo) return elegido;
  if (previo.toLocaleLowerCase("es").includes(elegido.toLocaleLowerCase("es"))) return actual;
  return `${previo.replace(/[.;,]\s*$/, "")}. ${elegido}`;
}
