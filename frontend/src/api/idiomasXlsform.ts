// Idiomas de un XLSForm en el editor.
//
// El idioma principal vive en las columnas sin sufijo (`label`, `hint`...) y su nombre en `default_language`; los
// demás conservan su columna (`label::English (en)`). Es la misma lectura que hace pyxform. Al exportar, el motor
// devuelve el sufijo al idioma principal si el formulario tiene otros (api/R/xlsform_idiomas.R).

type Hoja = { name?: string | null; columns: string[]; rows: string[][] };
type Libro = { survey: Hoja; choices: Hoja; settings: Hoja };

export const BASES_POR_IDIOMA = ["label", "hint", "constraint_message", "required_message", "guidance_hint"] as const;

const CODIGOS: Record<string, string> = {
  español: "es", espanol: "es", spanish: "es", castellano: "es",
  english: "en", inglés: "en", ingles: "en",
  français: "fr", francais: "fr", french: "fr",
  português: "pt", portugues: "pt", portuguese: "pt",
  quechua: "qu", aymara: "ay",
};

/** `Español (es)`, `spanish` y `es` son el mismo idioma. "" si no se reconoce. */
export function codigoDeIdioma(nombre: string): string {
  const n = nombre.trim().toLowerCase();
  const entreParentesis = /\(([a-z]{2,3})\)/.exec(n);
  if (entreParentesis) return entreParentesis[1]!;
  if (/^[a-z]{2,3}$/.test(n)) return n;
  return CODIGOS[n.replace(/\(.*$/, "").trim()] ?? "";
}

function mismoIdioma(a: string, b: string): boolean {
  if (!a.trim() || !b.trim()) return false;
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  const codigo = codigoDeIdioma(a);
  return codigo !== "" && codigo === codigoDeIdioma(b);
}

function partesDeColumna(columna: string): { base: string; idioma: string } | null {
  const m = /^\s*([a-z_]+)\s*::\s*(.+?)\s*$/i.exec(columna);
  const base = m?.[1]?.toLowerCase();
  return m && base && (BASES_POR_IDIOMA as readonly string[]).includes(base) ? { base, idioma: m[2]! } : null;
}

/** Nombres de idioma con columna propia, en el orden del archivo. */
export function idiomasConColumna(libro: Pick<Libro, "survey" | "choices">): string[] {
  const vistos: string[] = [];
  for (const hoja of [libro.survey, libro.choices]) {
    for (const columna of hoja.columns) {
      const partes = partesDeColumna(columna);
      if (partes && !vistos.includes(partes.idioma)) vistos.push(partes.idioma);
    }
  }
  return vistos;
}

function idiomaDeclarado(settings: Hoja): string {
  const i = settings.columns.indexOf("default_language");
  return i < 0 ? "" : (settings.rows[0]?.[i] ?? "").trim();
}

/** El principal y los demás, para mostrarlos. `principal` queda vacío si el archivo no lo nombra. */
export function idiomasDelFormulario(libro: Libro): { principal: string; otros: string[] } {
  return { principal: idiomaDeclarado(libro.settings), otros: idiomasConColumna(libro) };
}

function conIdiomaDeclarado(settings: Hoja, idioma: string): Hoja {
  let columns = settings.columns;
  let i = columns.indexOf("default_language");
  if (i < 0) {
    columns = [...columns, "default_language"];
    i = columns.length - 1;
  }
  const filas = settings.rows.length ? settings.rows : [[]];
  return {
    ...settings,
    columns,
    rows: filas.map((fila, n) => columns.map((_, c) => (n === 0 && c === i ? idioma : fila[c] ?? ""))),
  };
}

const indiceDeBase = (hoja: Hoja, base: string) => hoja.columns.findIndex((c) => c.trim().toLowerCase() === base);
const indiceDeIdioma = (hoja: Hoja, base: string, idioma: string) => hoja.columns.findIndex((c) => {
  const partes = partesDeColumna(c);
  return partes?.base === base && partes.idioma === idioma;
});
const vacia = (hoja: Hoja, i: number) => hoja.rows.every((fila) => !(fila[i] ?? "").trim());

/** Pasa `base::idioma` a `base`. Si ya hay una columna `base` con otro texto en la misma fila, conserva las dos. */
function idiomaSinSufijo(hoja: Hoja, idioma: string): Hoja {
  let columns = [...hoja.columns];
  let rows = hoja.rows;
  for (const base of BASES_POR_IDIOMA) {
    const actual = { ...hoja, columns, rows };
    const deIdioma = indiceDeIdioma(actual, base, idioma);
    const sinSufijo = indiceDeBase(actual, base);
    if (deIdioma < 0) {
      // Solo está traducida: sin columna propia, lo que se escriba en el principal caería en la traducción.
      const traducida = columns.findIndex((c) => partesDeColumna(c)?.base === base);
      if (sinSufijo < 0 && traducida >= 0) {
        columns.splice(traducida, 0, base);
        rows = rows.map((f) => [...f.slice(0, traducida), "", ...f.slice(traducida)]);
      }
      continue;
    }
    if (sinSufijo < 0) {
      columns = columns.map((c, i) => (i === deIdioma ? base : c));
      continue;
    }
    const chocan = rows.some((f) => {
      const a = (f[sinSufijo] ?? "").trim();
      const b = (f[deIdioma] ?? "").trim();
      return a !== "" && b !== "" && a !== b;
    });
    rows = rows.map((f) => columns.map((_, i) => (i === sinSufijo ? f[i] || f[deIdioma] || "" : f[i] ?? "")));
    if (chocan) continue;
    columns = columns.filter((_, i) => i !== deIdioma);
    rows = rows.map((f) => f.filter((_, i) => i !== deIdioma));
  }
  return { ...hoja, columns, rows };
}

/**
 * Deja el idioma principal en las columnas sin sufijo y conserva los demás tal cual. El principal es el que declara
 * `default_language`; si no hay uno declarado, o no tiene columna, el español y, si tampoco está, el primero.
 */
export function ordenarIdiomas<T extends Libro>(libro: T): T {
  const idiomas = idiomasConColumna(libro);
  if (!idiomas.length) return libro;
  const declarado = idiomaDeclarado(libro.settings);
  const delArchivo = idiomas.find((i) => i.toLowerCase() === declarado.toLowerCase()) ?? idiomas.find((i) => mismoIdioma(i, declarado));
  if (!delArchivo) {
    // Los textos sin sufijo ya son el idioma principal: no hay nada que mover.
    const conTextoPropio = [libro.survey, libro.choices].some((h) => {
      const i = indiceDeBase(h, "label");
      return i >= 0 && !vacia(h, i);
    });
    if (conTextoPropio) return libro;
  }
  const principal = delArchivo ?? idiomas.find((i) => codigoDeIdioma(i) === "es") ?? idiomas[0]!;
  return {
    ...libro,
    survey: idiomaSinSufijo(libro.survey, principal),
    choices: idiomaSinSufijo(libro.choices, principal),
    settings: declarado === principal ? libro.settings : conIdiomaDeclarado(libro.settings, principal),
  };
}

/** Cambia el idioma principal por otro que el formulario ya tiene: intercambia sus columnas, en el sitio. */
export function cambiarIdiomaPrincipal(libro: Libro, nuevo: string): void {
  const anterior = idiomaDeclarado(libro.settings);
  if (!nuevo.trim() || nuevo === anterior || !idiomasConColumna(libro).includes(nuevo)) return;
  for (const hoja of [libro.survey, libro.choices]) {
    for (const base of BASES_POR_IDIOMA) {
      const deNuevo = indiceDeIdioma(hoja, base, nuevo);
      const sinSufijo = indiceDeBase(hoja, base);
      if (sinSufijo >= 0) hoja.columns[sinSufijo] = `${base}::${anterior || "default"}`;
      if (deNuevo >= 0) hoja.columns[deNuevo] = base;
      else if (sinSufijo >= 0) {
        hoja.columns.push(base);
        hoja.rows = hoja.rows.map((f) => [...f, ""]);
      }
    }
  }
  const ajustes = conIdiomaDeclarado(libro.settings, nuevo);
  libro.settings.columns = ajustes.columns;
  libro.settings.rows = ajustes.rows;
}

/** Aviso de la importación, o null si el archivo trae un solo idioma. */
export function avisoDeIdiomas(libro: Libro): string | null {
  const { principal, otros } = idiomasDelFormulario(libro);
  if (!otros.length) return null;
  const lista = otros.length === 1 ? otros[0]! : `${otros.slice(0, -1).join(", ")} y ${otros[otros.length - 1]}`;
  const conserva = otros.length === 1 ? `La traducción a ${lista} se conserva` : `Las traducciones a ${lista} se conservan`;
  return `${principal ? `El Constructor muestra los textos en ${principal}. ` : ""}${conserva} en Hojas y al exportar. El idioma por defecto se cambia en los ajustes del formulario.`;
}
