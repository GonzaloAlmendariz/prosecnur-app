// Condiciones que comparan una pregunta de selección con un código que no está en su lista.
//
// `${zona} = 'urbna'` nunca se cumple si la lista de `zona` solo trae `urbano` y `rural`: la pregunta que depende de
// esa condición no aparece nunca, y el formulario se publica sin que nadie lo note. `${x} != ''` (¿está respondida?)
// no se revisa, un número sin comillas se compara como número (como en ODK) y en una selección múltiple solo cuenta
// `selected`, porque `=` compara la cadena entera de códigos. El chequeo lee las formas que
// escribe el armador de condiciones (`${x} = 'c'`, `${x} != 'c'` y `selected(${x}, 'c')`) en la condición de
// apertura (`relevant`) y en el filtro de opciones (`choice_filter`); una lista dinámica o que todavía no existe no se
// revisa, porque no hay contra qué comparar.

import type { BuilderDiagnostic, BuilderNode, XlsformIndex } from "../types";

const COMPARACION = /\$\{([A-Za-z_][\w.-]*)\}\s*(!=|=)\s*(?:'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?)(?![\w.]))/g;
const SELECTED = /selected\(\s*\$\{([A-Za-z_][\w.-]*)\}\s*,\s*(?:'([^']*)'|"([^"]*)"|(-?\d+(?:\.\d+)?))\s*\)/g;

export type CodigoInexistente = {
  variable: string;
  codigo: string;
  /** `=` o `!=` entre la pregunta y el código, o `selected` para `selected(${x}, 'c')`. */
  operador: "=" | "!=" | "selected";
  /** El código vino sin comillas: ODK lo compara como número (`1` casa con `01`). */
  numero: boolean;
};

/** Pares (variable, código) de una expresión, en el orden en que aparecen y sin repetir. */
export function comparacionesConCodigo(expresion: string): CodigoInexistente[] {
  const vistos = new Set<string>();
  const salida: CodigoInexistente[] = [];
  const sumar = (variable: string, operador: CodigoInexistente["operador"], codigo: string | undefined, numero: boolean) => {
    // `${x} != ''` pregunta si está respondida: el vacío no es un código.
    if (codigo == null || codigo.trim() === "") return;
    const clave = `${variable}\u0000${operador}\u0000${codigo}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    salida.push({ variable, codigo, operador, numero });
  };
  for (const m of expresion.matchAll(COMPARACION)) sumar(m[1]!, m[2] as "=" | "!=", m[3] ?? m[4] ?? m[5], m[5] != null);
  for (const m of expresion.matchAll(SELECTED)) sumar(m[1]!, "selected", m[2] ?? m[3] ?? m[4], m[4] != null);
  return salida;
}

const COLUMNAS: Array<{ campo: "relevant" | "choiceFilter"; nombre: string }> = [
  { campo: "relevant", nombre: "La condición de apertura" },
  { campo: "choiceFilter", nombre: "El filtro de opciones" },
];

/** ¿La lista trae ese código? Sin comillas la comparación es numérica, como en ODK. */
function estaEnLista(codigos: ReadonlySet<string>, codigo: string, numero: boolean): boolean {
  if (codigos.has(codigo)) return true;
  if (!numero) return false;
  const n = Number(codigo);
  for (const c of codigos) if (c.trim() !== "" && Number(c) === n) return true;
  return false;
}

/** Lista fija de choices (no `_from_file`, no `${listado}`, no búsqueda externa); null si no hay contra qué comparar. */
function listaFija(pregunta: BuilderNode): string | null {
  if (pregunta.kind !== "question" || !/^(select_one|select_multiple)$/.test(pregunta.typeInfo.base)) return null;
  const lista = pregunta.typeInfo.listName.replace(/\s+or_other$/, "").trim();
  if (!lista || /^\$\{/.test(lista) || /search\(/.test(pregunta.appearance ?? "")) return null;
  return lista;
}

export function diagnosticosCodigosInexistentes(index: XlsformIndex): BuilderDiagnostic[] {
  const { outline } = index.structure;
  const porNombre = new Map<string, BuilderNode>();
  outline.forEach((node) => {
    const nombre = (node.name ?? "").trim();
    if (nombre && !porNombre.has(nombre)) porNombre.set(nombre, node);
  });
  const codigosPorLista = new Map<string, Set<string>>();
  index.catalogs.forEach((catalogo) => {
    if (catalogo.items.length === 0) return;
    codigosPorLista.set(catalogo.listName, new Set(catalogo.items.map((item) => (item.name ?? "").trim())));
  });

  const salida: BuilderDiagnostic[] = [];
  outline.forEach((node) => {
    COLUMNAS.forEach(({ campo, nombre }) => {
      const expresion = (node[campo] ?? "").trim();
      if (!expresion) return;
      const hallazgos: Array<{ codigo: string; etiqueta: string; lectura: string; siempre: boolean; lista: string }> = [];
      comparacionesConCodigo(expresion).forEach(({ variable, codigo, operador, numero }) => {
        const pregunta = porNombre.get(variable);
        if (!pregunta) return;
        const lista = listaFija(pregunta);
        if (!lista) return;
        // En una selección múltiple, `=` compara la cadena entera de códigos ('a b'): solo se revisa `selected`.
        if (pregunta.typeInfo.base === "select_multiple" && operador !== "selected") return;
        const codigos = codigosPorLista.get(lista);
        if (!codigos || estaEnLista(codigos, codigo, numero)) return;
        if (pregunta.typeInfo.orOther && codigo === "other") return;
        hallazgos.push({
          codigo,
          etiqueta: (pregunta.label ?? "").trim() || variable,
          lectura: operador === "selected" ? `selected(${variable}, "${codigo}")` : `${variable} ${operador} "${codigo}"`,
          siempre: operador === "!=",
          lista,
        });
      });
      if (hallazgos.length === 0) return;
      const id = `codigo-inexistente-${node.rowIndex}-${campo}`;
      if (hallazgos.length === 1) {
        const h = hallazgos[0]!;
        salida.push({
          id,
          level: "warn",
          rowIndex: node.rowIndex,
          lista: h.lista,
          title: `"${h.codigo}" no es una opción de "${h.etiqueta}"`,
          detail: `${nombre} usa ${h.lectura}, que ${h.siempre ? "se cumple siempre" : "no se cumple nunca"}: "${h.codigo}" no está en la lista ${h.lista}.`,
        });
        return;
      }
      // Una fila que compara varias preguntas con códigos ajenos (una batería copiada de otra lista) da un solo aviso.
      const listas = [...new Set(hallazgos.map((h) => h.lista))];
      salida.push({
        id,
        level: "warn",
        rowIndex: node.rowIndex,
        ...(listas.length === 1 ? { lista: listas[0] } : {}),
        title: `${hallazgos.length} comparaciones con códigos que no están en su lista`,
        detail: `${nombre} usa ${hallazgos.map((h) => h.lectura).join(", ")}. Ninguno de esos códigos está en la lista de su pregunta (${[...new Set(hallazgos.map((h) => h.lista))].join(", ")}), así que esas comparaciones dan lo mismo se responda lo que se responda.`,
      });
    });
  });
  return salida;
}
