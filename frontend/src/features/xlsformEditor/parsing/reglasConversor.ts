// Reglas del conversor oficial (pyxform) y de ODK Validate que impiden subir un cuestionario y la revisión no conocía:
// la app decía "Sin avisos", el archivo salía como listo y el rechazo aparecía en inglés al subirlo. Cada regla se
// contrastó con el validador oficial (los casos están en reglasConversor.test.ts). Lo que el conversor acepta pero no
// funciona como se escribió, un código sin comillas, es un aviso y no un error.

import type { ArregloDiagnostico, BuilderDiagnostic, BuilderNode, XlsformEditorSheet, XlsformEditorWorkbook, XlsformIndex } from "../types";
import { esMetadato } from "../kit/tiposPregunta";
import { nombresCitables } from "../ordenTabla/modeloOrdenTabla";
import { COLUMNAS_EXPRESION, tieneComillasTipograficas } from "./comillas";
import { motivoExpresionIncompleta } from "./expresionIncompleta";
import { conOperadoresDeOdk, leerXPath } from "./xpath";

type Columna = "relevant" | "constraint" | "calculation" | "choice_filter" | "required";

const EXPRESION: Record<Columna, string> = {
  relevant: "La condición",
  constraint: "La validación",
  calculation: "El cálculo",
  choice_filter: "El filtro de opciones",
  required: "La condición de obligatoriedad",
};

const TITULO_INVALIDA: Record<Columna, string> = {
  relevant: "La condición no se puede leer",
  constraint: "La validación no se puede leer",
  calculation: "El cálculo no se puede leer",
  choice_filter: "El filtro de opciones no se puede leer",
  required: "La condición de obligatoriedad no se puede leer",
};

const SI_O_NO = /^(yes|no|true|false|true\(\)|false\(\)|1|0|s[ií]|)$/i;

// -----------------------------------------------------------------------------
// Funciones
// -----------------------------------------------------------------------------

/** Funciones que ODK Validate reconoce, con el mínimo de datos que piden. */
const FUNCIONES: Record<string, number> = {
  abs: 1, acos: 1, area: 1, asin: 1, atan: 1, atan2: 2, "base64-decode": 1, boolean: 1, "boolean-from-string": 1,
  checklist: 3, coalesce: 2, concat: 0, contains: 2, cos: 1, count: 1, "count-non-empty": 1, "count-selected": 1, current: 0,
  date: 1, "date-time": 1, "decimal-date-time": 1, "decimal-time": 1, depend: 1, digest: 2, distance: 1, "ends-with": 2,
  exp: 1, exp10: 1, "extract-signed": 2, false: 0, "format-date": 2, "format-date-time": 2, geofence: 2, if: 3,
  "indexed-repeat": 3, instance: 1, int: 1, intersects: 1, "is-selected": 2, join: 1, "jr:choice-name": 2, "jr:itext": 1,
  log: 1, log10: 1, max: 1, min: 1, "normalize-space": 1, not: 1, now: 0, number: 1, once: 1, pi: 0, position: 0, pow: 2,
  property: 1, pulldata: 3, random: 0, randomize: 1, regex: 2, round: 1, selected: 2, "selected-at": 2, sin: 1, sqrt: 1,
  "starts-with": 2, string: 1, "string-length": 1, substr: 2, "substring-after": 2, "substring-before": 2, sum: 1, tan: 1,
  today: 0, translate: 3, true: 0, uuid: 0, version: 0, "weighted-checklist": 4,
};

/** Nombres de otros programas con equivalente directo. */
const EQUIVALENTES: Record<string, string> = {
  substring: "substr", floor: "int", len: "string-length", length: "string-length", hoy: "today", ahora: "now",
  si: "if", iif: "if", suma: "sum", contar: "count", redondear: "round", concatenar: "concat", no: "not", y: "and",
};

/** Con la respuesta de una sección repetible entera como argumento, estas funciones resumen todas las repeticiones. */
function resumeRepeticiones(funcion: string, lugar: number, nArgs: number): boolean {
  if (/^(min|max|concat)$/.test(funcion)) return nArgs === 1;
  if (/^(join|checklist|weighted-checklist)$/.test(funcion)) return lugar >= 1;
  return /^(sum|count|count-non-empty|indexed-repeat|position|randomize|area|distance|intersects|geofence|once)$/.test(funcion);
}

/** Cuántas letras hay que cambiar para pasar de `a` a `b`; deja de contar al pasar de `tope`. */
export function distanciaDeTexto(a: string, b: string, tope = 2): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const fila = [i];
    for (let j = 1; j <= b.length; j += 1) {
      fila[j] = Math.min(previa[j]! + 1, fila[j - 1]! + 1, previa[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previa = fila;
  }
  return previa[b.length]!;
}

/** El único candidato claramente más parecido; null si no hay ninguno o si hay empate. */
export function masParecido(escrito: string, candidatos: Iterable<string>): string | null {
  const e = escrito.toLowerCase();
  const tope = e.length <= 4 ? 1 : 2;
  let mejor: string | null = null;
  let distancia = tope + 1;
  let empate = false;
  for (const c of candidatos) {
    const d = distanciaDeTexto(e, c.toLowerCase(), tope);
    if (d < distancia) { mejor = c; distancia = d; empate = false; }
    else if (d === distancia && d <= tope) empate = true;
  }
  return empate ? null : mejor;
}

function funcionParecida(nombre: string): string | null {
  const bajo = nombre.toLowerCase();
  if (bajo in FUNCIONES) return bajo;
  return EQUIVALENTES[bajo] ?? masParecido(nombre, Object.keys(FUNCIONES));
}

// -----------------------------------------------------------------------------
// Parámetros por tipo de pregunta
// -----------------------------------------------------------------------------

const GEO = ["allow-mock-accuracy", "incremental", "reference-geometry"];
const PARAMETROS: Record<string, readonly string[]> = {
  text: ["rows"], image: ["app", "max-pixels"], photo: ["app", "max-pixels"], audio: ["quality"], "background-audio": ["quality"],
  range: ["start", "end", "step", "placeholder", "tick_interval", "tick_labelset"],
  select_one: ["randomize", "seed"], select_multiple: ["randomize", "seed"], rank: ["randomize", "seed"],
  select_one_from_file: ["randomize", "seed", "value", "label"], select_multiple_from_file: ["randomize", "seed", "value", "label"],
  geopoint: ["allow-mock-accuracy", "capture-accuracy", "reference-geometry", "warning-accuracy"], geoshape: GEO, geotrace: GEO,
  audit: ["identify-user", "location-max-age", "location-min-interval", "location-priority", "track-changes", "track-changes-reasons"],
};

/** Motivo por el que el conversor rechaza los parámetros de una pregunta; null si están bien. */
export function motivoParametros(base: string, parametros: string): string | null {
  const admitidos = PARAMETROS[base];
  const texto = parametros.trim();
  if (!admitidos || !texto) return null;
  const pares = texto.replace(/\s*=\s*/g, "=").split(/[\s,;]+/).filter(Boolean);
  for (const par of pares) {
    const [clave, valor, ...resto] = par.split("=");
    if (!clave || !valor || resto.length) return `"${par}" no tiene la forma nombre=valor.`;
    if (!admitidos.includes(clave.toLowerCase())) return `"${clave}" no es un parámetro de este tipo de pregunta. Admite ${admitidos.join(", ")}.`;
    if (clave === "randomize" && !/^(true|false)$/.test(valor)) return `randomize admite true o false, y dice "${valor}".`;
    if (clave === "quality" && !/^(voice-only|low|normal|external)$/.test(valor)) return `quality admite voice-only, low, normal o external, y dice "${valor}".`;
    if (/^(rows|max-pixels)$/.test(clave) && !/^\d+$/.test(valor)) return `${clave} es un número entero, y dice "${valor}".`;
    if (base === "range" && /^(start|end|step|tick_interval)$/.test(clave) && !Number.isFinite(Number(valor))) return `${clave} es un número, y dice "${valor}".`;
  }
  return null;
}

// -----------------------------------------------------------------------------
// Citas `${pregunta}` en los textos
// -----------------------------------------------------------------------------

const COLUMNAS_CON_CITAS = /^(label|hint|guidance_hint|constraint_message|required_message|default|repeat_count|appearance|trigger|required|(media|image|audio|video|big-image))(::.*)?$/i;
const NOMBRE_DE_COLUMNA: Record<string, string> = {
  label: "El texto", hint: "La ayuda", guidance_hint: "La guía", constraint_message: "El mensaje de validación",
  required_message: "El mensaje de obligatoria", default: "La respuesta inicial", repeat_count: "El número de repeticiones",
  appearance: "La apariencia", required: "La condición de obligatoriedad", relevant: "La condición", constraint: "La validación",
  calculation: "El cálculo", choice_filter: "El filtro de opciones", trigger: "El campo que activa el cálculo",
};

/** Citas que el conversor no puede resolver: una llave sin cerrar, un nombre con espacios o una pregunta que no existe. */
export function citasRotas(texto: string, existe: (nombre: string) => boolean): { cita: string; motivo: "abierta" | "espacios" | "inexistente"; nombre: string }[] {
  if (!texto.includes("${")) return [];
  const out: { cita: string; motivo: "abierta" | "espacios" | "inexistente"; nombre: string }[] = [];
  for (const m of texto.matchAll(/\$\{([^{}]*)(\})?/g)) {
    const nombre = m[1]!.replace(/^last-saved#/, "");
    if (!m[2]) out.push({ cita: m[0].slice(0, 30).trim(), motivo: "abierta", nombre: nombre.trim().split(/\s/)[0] ?? "" });
    else if (/\s/.test(nombre)) out.push({ cita: m[0], motivo: "espacios", nombre: nombre.trim() });
    else if (nombre && !existe(nombre)) out.push({ cita: m[0], motivo: "inexistente", nombre });
  }
  return out;
}

const DETALLE_CITA = {
  abierta: "abre una llave que no se cierra",
  espacios: "cita una pregunta con espacios dentro de las llaves",
  inexistente: "cita una pregunta que no existe",
} as const;

function diagnosticosDeCitas(
  hoja: XlsformEditorSheet,
  nombreHoja: "survey" | "choices",
  nombres: ReadonlySet<string>,
  existe: (nombre: string) => boolean,
): BuilderDiagnostic[] {
  const out: BuilderDiagnostic[] = [];
  const iLista = hoja.columns.indexOf("list_name");
  hoja.columns.forEach((columna, c) => {
    // En las expresiones, la pregunta que no existe la avisa la lista de referencias, y la llave abierta, su lectura.
    const expresion = nombreHoja === "survey" && (COLUMNAS_EXPRESION as readonly string[]).includes(columna);
    if (!expresion && !COLUMNAS_CON_CITAS.test(columna)) return;
    const base = columna.split("::")[0]!.toLowerCase();
    hoja.rows.forEach((fila, rowIndex) => {
      const texto = fila[c] ?? "";
      const rotas = citasRotas(texto, existe).filter((r) => !expresion || r.motivo === "espacios");
      const primera = rotas[0];
      if (!primera) return;
      const correcto = existe(primera.nombre) ? primera.nombre : masParecido(primera.nombre, nombres);
      const catalogo = nombreHoja === "choices" ? (fila[iLista] ?? "").trim() : "";
      out.push({
        id: `cita-${nombreHoja}-${columna}-${rowIndex}`,
        level: "error",
        ...(nombreHoja === "survey" ? { rowIndex } : { catalogName: catalogo, lista: catalogo }),
        title: primera.motivo === "inexistente" ? `Se cita "${primera.nombre}", que no existe` : `Cita mal escrita: ${primera.cita}`,
        detail: `${nombreHoja === "choices" ? `Una opción de la lista ${catalogo}` : NOMBRE_DE_COLUMNA[base] ?? "La imagen o el audio"} ${DETALLE_CITA[primera.motivo]}. El formulario no se convierte así.`,
        ...(correcto ? {
          arreglo: {
            etiqueta: `Cambiar por \${${correcto}}`,
            hoja: nombreHoja, fila: rowIndex, columna,
            valor: texto.replace(primera.motivo === "abierta" ? `\${${primera.nombre}` : primera.cita, `\${${correcto}}`),
          },
        } : {}),
      });
    });
  });
  return out;
}

// -----------------------------------------------------------------------------
// Expresiones
// -----------------------------------------------------------------------------

function diagnosticosDeExpresion(
  node: BuilderNode,
  columna: Columna,
  expr: string,
  repeticiones: (nombre: string) => readonly number[],
  propias: ReadonlySet<number>,
  codigosDe: (variable: string) => ReadonlySet<string> | null,
): BuilderDiagnostic[] {
  const out: BuilderDiagnostic[] = [];
  const fila = node.rowIndex;
  const arreglo = (etiqueta: string, valor: string): { arreglo: ArregloDiagnostico } => ({ arreglo: { etiqueta, hoja: "survey", fila, columna, valor } });
  const lectura = leerXPath(expr);
  if (lectura.error) {
    // Las comillas de Word y lo que no cierra ya tienen su propio aviso.
    if (tieneComillasTipograficas(expr) || (columna !== "required" && motivoExpresionIncompleta(expr))) return out;
    const corregida = conOperadoresDeOdk(expr);
    out.push({
      id: `expresion-invalida-${columna}-${fila}`,
      level: "error",
      rowIndex: fila,
      title: TITULO_INVALIDA[columna],
      detail: lectura.error.texto
        ? `"${expr.trim()}" no se entiende desde "${lectura.error.texto}". El formulario no se convierte así.`
        : `"${expr.trim()}" termina antes de tiempo. El formulario no se convierte así.`,
      ...(corregida !== expr && !leerXPath(corregida).error ? arreglo(`Cambiar por ${corregida.trim()}`, corregida) : {}),
    });
    return out;
  }
  const reemplazar = (inicio: number, largo: number, texto: string) => expr.slice(0, inicio) + texto + expr.slice(inicio + largo);
  for (const { nombre, nArgs, inicio } of lectura.llamadas) {
    const minimo = Object.hasOwn(FUNCIONES, nombre) ? FUNCIONES[nombre]! : null;
    if (minimo == null) {
      const correcta = funcionParecida(nombre);
      out.push({
        id: `funcion-desconocida-${columna}-${fila}`,
        // El conversor no evalúa la validación y la deja pasar: falla en el teléfono, al responder.
        level: columna === "constraint" ? "warn" : "error",
        rowIndex: fila,
        title: `La función "${nombre}" no existe`,
        detail: `${EXPRESION[columna]} la usa, y ODK no la reconoce.${columna === "constraint" ? " El formulario se publica, pero falla al responder." : ""}`,
        ...(correcta && correcta in FUNCIONES ? arreglo(`Cambiar por ${correcta}`, reemplazar(inicio, nombre.length, correcta)) : {}),
      });
      break;
    }
    if (nArgs < minimo) {
      out.push({
        id: `funcion-incompleta-${columna}-${fila}`,
        level: "error",
        rowIndex: fila,
        title: `A la función "${nombre}" le faltan datos`,
        detail: `${EXPRESION[columna]} le da ${nArgs} y necesita ${minimo}, separados por comas.`,
      });
      break;
    }
  }
  const numero = lectura.numerosEnSelected[0];
  if (numero) {
    out.push({
      id: `codigo-sin-comillas-${columna}-${fila}`,
      level: "error",
      rowIndex: fila,
      title: `El código ${numero.valor} va entre comillas`,
      detail: `${EXPRESION[columna]} usa selected con un número. El código de una opción es texto y lleva comillas.`,
      ...arreglo(`Cambiar por '${numero.valor}'`, reemplazar(numero.inicio, numero.valor.length, `'${numero.valor}'`)),
    });
  } else if (columna !== "choice_filter") {
    const suelto = lectura.sueltos.find((s) => codigosDe(s.variable));
    if (suelto) {
      const existe = codigosDe(suelto.variable)!.has(suelto.nombre);
      out.push({
        id: `codigo-sin-comillas-${columna}-${fila}`,
        level: "warn",
        rowIndex: fila,
        title: `El código ${suelto.nombre} va entre comillas`,
        detail: `${EXPRESION[columna]} compara ${suelto.variable} con ${suelto.nombre} sin comillas, y así no se cumple nunca.`,
        ...(existe ? arreglo(`Cambiar por '${suelto.nombre}'`, reemplazar(suelto.inicio, suelto.nombre.length, `'${suelto.nombre}'`)) : {}),
      });
    }
  }
  // La validación se evalúa al responder y el conversor no la rechaza.
  if (columna !== "constraint") {
    const ajena = lectura.citas.find((c) =>
      !c.conRuta && repeticiones(c.nombre).some((r) => !propias.has(r))
      && !(c.comoArgumentoDe && resumeRepeticiones(c.comoArgumentoDe.funcion, c.comoArgumentoDe.lugar, c.comoArgumentoDe.nArgs)));
    if (ajena) {
      out.push({
        id: `repeticion-ajena-${columna}-${fila}`,
        level: "error",
        rowIndex: fila,
        title: `"${ajena.nombre}" tiene una respuesta por repetición`,
        detail: `${EXPRESION[columna]} está fuera de esa sección repetible y no sabe cuál tomar. Se resume con sum, count, max o join, o se elige una con indexed-repeat.`,
      });
    }
  }
  return out;
}

// -----------------------------------------------------------------------------
// Entrada
// -----------------------------------------------------------------------------

export function diagnosticosConversor(
  workbook: XlsformEditorWorkbook,
  index: XlsformIndex,
  seMuestra: (node: BuilderNode) => boolean,
): BuilderDiagnostic[] {
  const { structure } = index;
  const out: BuilderDiagnostic[] = [];
  const citables = nombresCitables(structure, index.catalogsByName);
  const nombres = new Set(index.variablesByName.keys());
  const existe = (n: string) => nombres.has(n) || citables.has(n);

  // Repeticiones que contienen cada fila, de dentro hacia fuera.
  const repeticionesDeFila = new Map<number, number[]>();
  const abiertas = structure.outline.filter((n) => n.kind === "repeat").map((n) => structure.spans.get(n.rowIndex)).filter((s) => s != null);
  const deFila = (fila: number): number[] => {
    let r = repeticionesDeFila.get(fila);
    if (!r) {
      r = abiertas.filter((s) => s.start <= fila && fila <= s.end).map((s) => s.start);
      repeticionesDeFila.set(fila, r);
    }
    return r;
  };
  const repeticiones = (nombre: string): readonly number[] => {
    if (!abiertas.length) return [];
    const nodos = index.variablesByName.get(nombre) ?? [];
    return nodos.length === 1 ? deFila(nodos[0]!.rowIndex) : [];
  };
  const codigosDe = (variable: string): ReadonlySet<string> | null => {
    const nodo = index.variablesByName.get(variable)?.[0];
    if (!nodo || !/^select_(one|multiple)$/.test(nodo.typeInfo.base)) return null;
    return new Set(index.catalogsByName.get(nodo.typeInfo.listName)?.items.map((i) => i.name.trim()) ?? []);
  };

  const columnaDe = (nombre: string) => workbook.survey.columns.indexOf(nombre);
  const iParametros = columnaDe("parameters");
  const iObligatoria = columnaDe("required");

  for (const node of structure.outline) {
    const fila = workbook.survey.rows[node.rowIndex] ?? [];
    const nombre = (node.name ?? "").trim();
    if (nombre === "meta") {
      out.push({
        id: `nombre-reservado-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: `El nombre interno "meta" está reservado`,
        detail: "ODK guarda ahí los datos del envío y no admite una pregunta ni una sección con ese nombre.",
        ...(nombres.has("meta_1") ? {} : { arreglo: { etiqueta: "Cambiar por meta_1", hoja: "survey" as const, fila: node.rowIndex, columna: "name", valor: "meta_1" } }),
      });
    }
    const parametros = iParametros >= 0 ? motivoParametros(node.typeInfo.base, fila[iParametros] ?? "") : null;
    if (parametros) {
      out.push({
        id: `parametros-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: "Parámetros de la pregunta mal escritos",
        detail: `${parametros} El formulario no se convierte así.`,
      });
    }
    if (esMetadato(node.typeInfo.base)) continue;
    const propias = new Set(deFila(node.rowIndex));
    const obligatoria = iObligatoria >= 0 ? (fila[iObligatoria] ?? "").trim() : "";
    const expresiones: [Columna, string][] = [
      ["relevant", node.relevant], ["constraint", node.constraint], ["calculation", node.calculation], ["choice_filter", node.choiceFilter],
      ...(SI_O_NO.test(obligatoria) || !/[$(=<>]/.test(obligatoria) ? [] : [["required", obligatoria] as [Columna, string]]),
    ];
    for (const [columna, expr] of expresiones) {
      if ((expr ?? "").trim()) out.push(...diagnosticosDeExpresion(node, columna, expr, repeticiones, propias, codigosDe));
    }
  }

  // Una sección en la que no se muestra nada. En una repetición el conversor lo admite.
  const visibles = structure.outline.filter((n) => n.kind === "repeat" || seMuestra(n));
  for (const node of structure.outline) {
    if (node.kind !== "section") continue;
    const tramo = structure.spans.get(node.rowIndex);
    if (!tramo || tramo.end <= tramo.start) continue;
    if (visibles.some((n) => n.rowIndex > tramo.start && n.rowIndex <= tramo.end)) continue;
    const sinFilas = tramo.end === tramo.start + 1;
    out.push({
      id: `seccion-sin-preguntas-${node.rowIndex}`,
      level: "error",
      rowIndex: node.rowIndex,
      title: `La sección "${node.label || nombreDe(node)}" no muestra ninguna pregunta`,
      detail: sinFilas ? "El conversor no admite una sección sin preguntas." : "Solo tiene cálculos o datos automáticos, y el conversor no la admite. Pueden ir fuera de la sección.",
      ...(sinFilas ? { arreglo: { etiqueta: "Quitar la sección", quitarFilas: { desde: tramo.start, hasta: tramo.end } } } : {}),
    });
  }

  // El espacio separa las respuestas de una selección múltiple: un código no puede llevarlo.
  for (const catalogo of index.catalogs) {
    const multiple = (index.questionsByCatalog.get(catalogo.listName) ?? []).some((n) => n.typeInfo.base === "select_multiple");
    if (!multiple) continue;
    const codigos = new Set(catalogo.items.map((i) => i.name.trim()));
    for (const item of catalogo.items) {
      if (!/\S\s+\S/.test(item.name)) continue;
      const sinEspacio = item.name.trim().replace(/\s+/g, "_");
      out.push({
        id: `codigo-con-espacio-${item.rowIndex}`,
        level: "error",
        catalogName: catalogo.listName,
        lista: catalogo.listName,
        title: `El código "${item.name}" tiene un espacio`,
        detail: `La lista ${catalogo.listName} se usa en una selección múltiple, que separa los códigos con espacios.`,
        ...(codigos.has(sinEspacio) ? {} : { arreglo: { etiqueta: `Cambiar por ${sinEspacio}`, hoja: "choices" as const, fila: item.rowIndex, columna: "name", valor: sinEspacio } }),
      });
    }
  }

  out.push(...diagnosticosDeCitas(workbook.survey, "survey", nombres, existe));
  out.push(...diagnosticosDeCitas(workbook.choices, "choices", nombres, existe));
  return out;
}

function nombreDe(node: BuilderNode): string {
  return (node.name ?? "").trim() || `fila ${node.rowIndex + 1}`;
}
