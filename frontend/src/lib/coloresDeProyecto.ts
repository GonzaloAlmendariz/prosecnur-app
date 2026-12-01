// Color del proyecto (Ficha del estudio, 2026-12-01): el fondo del isotipo que distingue a cada proyecto en el
// selector, en el chip y en el menú de proyectos abiertos. La lista de claves es la de `api/R/proyecto_color.R`;
// el tono de cada una, el token `--pulso-proyecto-<clave>` de tokens-proyecto.css y boot.css.

export const COLORES_DE_PROYECTO = [
  { clave: "marino", rotulo: "Marino" },
  { clave: "acero", rotulo: "Acero" },
  { clave: "indigo", rotulo: "Índigo" },
  { clave: "ciruela", rotulo: "Ciruela" },
  { clave: "burdeos", rotulo: "Burdeos" },
  { clave: "terracota", rotulo: "Terracota" },
  { clave: "ocre", rotulo: "Ocre" },
  { clave: "oliva", rotulo: "Oliva" },
  { clave: "bosque", rotulo: "Bosque" },
  { clave: "petroleo", rotulo: "Petróleo" },
  { clave: "pizarra", rotulo: "Pizarra" },
  { clave: "grafito", rotulo: "Grafito" },
] as const;

export type ColorDeProyecto = (typeof COLORES_DE_PROYECTO)[number]["clave"];

export const COLOR_DE_PROYECTO_POR_DEFECTO: ColorDeProyecto = "marino";

const CLAVES = new Set<string>(COLORES_DE_PROYECTO.map((c) => c.clave));

/** Una clave conocida o la de la marca: un valor viejo, vacío o desconocido nunca deja el isotipo sin fondo. */
export function colorDeProyecto(valor: unknown): ColorDeProyecto {
  const clave = typeof valor === "string" ? valor.trim().toLowerCase() : "";
  return (CLAVES.has(clave) ? clave : COLOR_DE_PROYECTO_POR_DEFECTO) as ColorDeProyecto;
}

// Los nombres de token completos, escritos uno por uno: el contrato de tokens definidos los busca literales.
const FONDOS: Record<ColorDeProyecto, string> = {
  marino: "var(--pulso-proyecto-marino)",
  acero: "var(--pulso-proyecto-acero)",
  indigo: "var(--pulso-proyecto-indigo)",
  ciruela: "var(--pulso-proyecto-ciruela)",
  burdeos: "var(--pulso-proyecto-burdeos)",
  terracota: "var(--pulso-proyecto-terracota)",
  ocre: "var(--pulso-proyecto-ocre)",
  oliva: "var(--pulso-proyecto-oliva)",
  bosque: "var(--pulso-proyecto-bosque)",
  petroleo: "var(--pulso-proyecto-petroleo)",
  pizarra: "var(--pulso-proyecto-pizarra)",
  grafito: "var(--pulso-proyecto-grafito)",
};

/** El fondo del isotipo para `fondo=` de IsotipoCarga / IsotipoTrenza. */
export function fondoDeProyecto(valor: unknown): string {
  return FONDOS[colorDeProyecto(valor)];
}

export function rotuloDeColor(valor: unknown): string {
  const clave = colorDeProyecto(valor);
  return COLORES_DE_PROYECTO.find((c) => c.clave === clave)?.rotulo ?? "Marino";
}
