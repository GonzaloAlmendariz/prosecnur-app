// =============================================================================
// parsing/diagnostics.ts — chequeos estructurales sobre el workbook
// =============================================================================
// Genera la lista de `BuilderDiagnostic` que el panel del editor muestra como
// avisos al usuario. Cada diagnostic apunta a una fila o a un catálogo y trae
// un texto en español orientado a un usuario que NO sabe Excel.
//
// Los chequeos cubren:
//   - Settings: form_title / form_id vacíos.
//   - Survey: labels o names vacíos, names duplicados, listas huérfanas o
//     vacías para preguntas de selección, cálculos sin fórmula.
//   - Estructura: end_* sueltos, secciones sin cerrar.
//   - Choices: códigos vacíos o duplicados, labels vacíos, catálogos con
//     menos de 2 opciones.
//   - Lógica: referencias a variables inexistentes en relevant/constraint/
//     calculation/choice_filter.
//   - Filas rotas: todas las columnas de regla repiten el name de la fila.
// =============================================================================

import { COLUMNAS_EXPRESION, idComillas, tieneComillasTipograficas } from "./comillas";
import type {
  BuilderDiagnostic,
  BuilderNode,
  DependencyKind,
  XlsformEditorWorkbook,
  XlsformIndex,
} from "../types";
import { rowToRecord } from "./sheetUtils";
import { LECTURA_FILA_ROTA, esFilaRota } from "../reglas/motor/filaRota";
import { parseExpressionLectura } from "../logic/parse";
import { absolutizarRutas } from "../reglas/motor/rutas";
import { diagnosticosCodigosInexistentes } from "./codigosInexistentes";
import { esMetadato } from "../kit/tiposPregunta";
import { diagnosticosExpresionIncompleta } from "./expresionIncompleta";
import { tipoReconocido } from "./tiposConocidos";

/** Mismo patrón que el validador del servidor (`.xlsform_editor_name_is_valid`): el aviso sale igual con o sin él. */
const NOMBRE_VALIDO = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const SELECCION = /^(select_one|select_multiple|rank)$/;

export type EstadoLista = "no-aplica" | "ok" | "dinamica" | "sin-lista" | "sin-catalogo";

/**
 * Cómo está la lista de una pieza de selección, con la misma lectura que Opciones (`origenDeLista`):
 *  - `dinamica`: `select_one ${x}` (las respuestas de una repetición), `*_from_file` o una búsqueda `search(…)`;
 *    sus opciones no viven en choices.
 *  - `sin-lista`: selección sin lista ni en `type` ni en la columna `list_name` / `select_from_list_name`.
 *  - `sin-catalogo`: apunta a una lista que choices no tiene.
 * `catalogos` null: todavía no se sabe qué listas hay (no se afirma que falte ninguna).
 */
export function estadoLista(
  node: Pick<BuilderNode, "kind" | "typeInfo" | "appearance">,
  catalogos: { has: (nombre: string) => boolean } | null,
): EstadoLista {
  const base = node.typeInfo.base;
  if (/_from_file$/.test(base) && /^select_/.test(base)) return "dinamica";
  if (!SELECCION.test(base)) return "no-aplica";
  // `select_one yn or_other`: la lista es `yn`; `or_other` solo agrega la opción «Otro».
  const lista = node.typeInfo.listName.replace(/\s+or_other$/, "").trim();
  if (/^\$\{/.test(lista) || /search\(/.test(node.appearance ?? "")) return "dinamica";
  if (!lista) return "sin-lista";
  if (catalogos && !catalogos.has(lista)) return "sin-catalogo";
  return "ok";
}

export function buildDiagnostics(
  workbook: XlsformEditorWorkbook | null,
  index: XlsformIndex | null,
): BuilderDiagnostic[] {
  if (!workbook || !index) return [];
  const diagnostics: BuilderDiagnostic[] = [];
  const { structure, catalogs } = index;
  // El índice agrega una lista vacía por cada nombre que el survey cita (para que Opciones la muestre): una lista
  // EXISTE si choices le da al menos una opción.
  const catalogNames = new Set(catalogs.filter((catalog) => catalog.items.length > 0).map((catalog) => catalog.listName));
  const nameCounts = new Map<string, number>();
  const firstRowByName = new Map<string, number>();
  structure.outline.forEach((node) => {
    const name = (node.name ?? "").trim();
    if (!name) return;
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    if (!firstRowByName.has(name)) firstRowByName.set(name, node.rowIndex);
  });

  // Settings
  const settings = rowToRecord(workbook.settings, 0);
  if (!(settings.form_title ?? "").trim()) {
    diagnostics.push({
      id: "settings-title",
      level: "warn",
      title: "Falta el título del formulario",
      detail: "Conviene definir un título visible antes de exportar el instrumento.",
    });
  }
  if (!(settings.form_id ?? "").trim()) {
    diagnostics.push({
      id: "settings-id",
      level: "warn",
      title: "Falta el ID interno del formulario",
      detail: "Se define en Ajustes del formulario y es el que identifica el formulario al publicarlo en la plataforma.",
    });
  }

  // Nombres inválidos: en TODAS las filas del survey, también las de cierre que traen nombre (el ACNUR tiene
  // «S1.child_edu_group» en un end_group), igual que el validador del servidor.
  const colNombre = workbook.survey.columns.indexOf("name");
  if (colNombre >= 0) {
    workbook.survey.rows.forEach((row, rowIndex) => {
      const nombre = (row[colNombre] ?? "").trim();
      if (!nombre || NOMBRE_VALIDO.test(nombre)) return;
      diagnostics.push({
        id: `name-invalid-${rowIndex}`,
        level: "error",
        rowIndex,
        title: `Nombre inválido: "${nombre}"`,
        detail: "Usa solo letras, números y guion bajo. Empieza con letra.",
      });
    });
  }

  // Survey rows
  structure.outline.forEach((node) => {
    // Un tipo que el conversor no conoce ("selec_one") impide publicar; el editor lo decía recién al exportar.
    if (!tipoReconocido(node.typeInfo.raw)) {
      diagnostics.push({
        id: `type-unknown-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: `Tipo de pregunta desconocido: "${node.typeInfo.raw}"`,
        detail: "El conversor no reconoce ese tipo y el formulario no se publica. Elige el tipo en la ficha de la pregunta.",
      });
    }
    // `node.label` cae en el nombre interno cuando la celda está vacía: se mira la fila. El conversor rechaza una pregunta
    // o nota que se muestra sin texto, ayuda ni imagen (F16 de la auditoría, 2026-12-09; probado con pyxform).
    if (seMuestraEnPantalla(node, rowToRecord(workbook.survey, node.rowIndex)) && !tieneTextoVisible(workbook.survey, node.rowIndex)) {
      diagnostics.push({
        id: `label-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: "La pregunta no tiene texto",
        detail: "Sin texto, ayuda ni imagen no se puede mostrar, y el formulario no se convierte.",
      });
    }
    if (!(node.name ?? "").trim()) {
      diagnostics.push({
        id: `name-${node.rowIndex}`,
        level: "warn",
        rowIndex: node.rowIndex,
        title: "Hay una pieza sin nombre interno",
        detail:
          "El nombre interno ayuda a exportar, validar y reutilizar la información sin ambigüedad.",
      });
    } else if (
      (nameCounts.get(node.name) ?? 0) > 1 &&
      firstRowByName.get(node.name) === node.rowIndex
    ) {
      diagnostics.push({
        id: `duplicate-name-${node.name}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: `El nombre interno "${node.name}" está repetido`,
        detail: `Aparece ${nameCounts.get(node.name)} veces. Cada pregunta necesita un nombre interno propio.`,
      });
    }
    // La lista se lee como en el resto del editor: `node.typeInfo.listName` ya entiende la lista en `type` y en una
    // columna `list_name` / `select_from_list_name` aparte (Tipo 1). Una lista dinámica (respuestas de una
    // repetición, un archivo, una búsqueda) no vive en choices y no es un aviso (I1, 2026-10-17).
    const lista = estadoLista(node, catalogNames);
    if (lista === "sin-lista") {
      diagnostics.push({
        id: `catalog-missing-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        title: "La pregunta no tiene lista asignada",
        detail:
          "Asigna una lista de opciones para que esta pregunta de selección quede completa.",
      });
    } else if (lista === "sin-catalogo" && node.ordenTabla) {
      // Un ranking recién agregado aún no tiene opciones y su ficha ya lo dice: un aviso, no un error. Mismo id que el
      // del servidor, así la fusión lo cuenta una vez (capacitación, 2026-12-03).
      diagnostics.push({
        id: `orden-tabla-${node.rowIndex}`,
        level: "warn",
        rowIndex: node.rowIndex,
        catalogName: node.typeInfo.listName,
        title: "Ranking sin opciones",
        detail: "Todavía no tiene opciones para ordenar; se agregan en su ficha.",
      });
    } else if (lista === "sin-catalogo") {
      diagnostics.push({
        id: `catalog-empty-${node.rowIndex}`,
        level: "error",
        rowIndex: node.rowIndex,
        catalogName: node.typeInfo.listName,
        title: `La lista "${node.typeInfo.listName}" no tiene opciones`,
        detail: "La pregunta usa esa lista y no hay opciones con ese nombre de lista. Se agregan en Listas de opciones.",
      });
    }
    for (const columna of COLUMNAS_EXPRESION) {
      const valor = columna === "choice_filter" ? node.choiceFilter : node[columna];
      if (valor && tieneComillasTipograficas(valor)) {
        diagnostics.push({
          id: idComillas(columna, node.rowIndex),
          level: "error",
          rowIndex: node.rowIndex,
          title: `Comillas tipográficas en ${columna}`,
          detail: "La expresión usa “ ” o ‘ ’ (las pone Word o Excel al escribir). ODK no las reconoce: hay que cambiarlas por comillas rectas.",
        });
      }
    }
    diagnostics.push(...diagnosticosExpresionIncompleta(node));
    if (node.kind === "calculate" && !node.calculation) {
      diagnostics.push({
        id: `calculate-${node.rowIndex}`,
        // pyxform rechaza un cálculo sin fórmula ("Missing calculation"): no se publica.
        level: "error",
        rowIndex: node.rowIndex,
        title: "El cálculo está vacío",
        detail:
          "La variable está marcada como cálculo, pero todavía no tiene una fórmula definida.",
      });
    }
    // Fila rota: todas las columnas de regla repiten el nombre de la fila (caso real REG02_Other_recod del Tipo 3,
    // un relleno hacia la derecha en Excel). Ninguna de esas «reglas» significa nada para ODK.
    const nombre = (node.name ?? "").trim();
    if (nombre) {
      const record = rowToRecord(workbook.survey, node.rowIndex);
      // Misma regla que el motor de lectura (reglas/motor/filaRota.ts): una sola fuente para decir que está rota.
      if (esFilaRota(node, [record.required])) {
        diagnostics.push({
          id: `fila-rota-${node.rowIndex}`,
          level: "warn",
          rowIndex: node.rowIndex,
          title: "Fila rota: las reglas repiten el nombre",
          detail: `${LECTURA_FILA_ROTA} ("${nombre}"). Parece un relleno de Excel: revisa la fila en la vista Hojas.`,
        });
      }
    }
    // Diagnostic INFO: pregunta requerida con relevant condicional.
    // No es error — ODK solo aplica `required` cuando `relevant` es
    // verdadero, así que la pregunta puede no ser obligatoria si la
    // condición no se cumple. Pero conviene avisarlo porque se
    // confunde con frecuencia: el autor cree que es siempre
    // obligatoria, y termina con envíos sin ese campo cuando la
    // condición fue falsa.
    if (
      node.kind === "question" &&
      node.required &&
      (node.relevant ?? "").trim() !== ""
    ) {
      diagnostics.push({
        id: `required-with-relevant-${node.rowIndex}`,
        level: "info",
        rowIndex: node.rowIndex,
        title: "Obligatoria solo cuando se muestra",
        detail: "Si la condición no se cumple, se omite sin contar como faltante.",
        nota: true,
      });
    }
    // Sin aviso por traer una repetición: el Constructor y Probar las manejan (345b78732). El aviso viejo decía que
    // se exponían "de forma parcial" y mandaba a una "vista Hojas" que ya no existe (capacitación, 2026-12-03).
  });

  // Estructura: cierres sueltos / secciones sin cerrar
  structure.unmatchedEndRows.forEach((rowIndex) => {
    diagnostics.push({
      id: `unmatched-end-${rowIndex}`,
      level: "warn",
      rowIndex,
      title: "Hay un cierre de sección sin apertura previa",
      detail:
        "Se detectó un end_group/end_repeat suelto. Conviene revisarlo antes de exportar.",
    });
  });

  structure.unclosedSectionIds.forEach((id) => {
    const section = structure.sections.get(id);
    if (!section || section.rowIndex == null) return;
    diagnostics.push({
      id: `unclosed-${id}`,
      level: "warn",
      rowIndex: section.rowIndex,
      title: `La sección "${section.label}" quedó abierta`,
      detail: "Parece que esta sección se abrió pero no se cerró. Revísala antes de exportar el formulario.",
    });
  });

  // Anidamiento de secciones — aviso informativo (no es error). Una
  // sección cuyo padre es OTRA sección/repeat (no la raíz) queda anidada.
  // A veces es intencional, pero es una causa frecuente de estructuras
  // enredadas: se avisa para que el autor confirme que fue a propósito.
  structure.sections.forEach((section) => {
    if (section.kind === "root" || section.rowIndex == null) return;
    if (!section.parentId) return;
    const parent = structure.sections.get(section.parentId);
    if (!parent || parent.kind === "root") return;
    // Un grupo table-list (batería) o field-list (una página) se anida a propósito: es la forma de declararlo.
    if (anidadoAProposito(structure.byRow.get(section.rowIndex)?.appearance)) return;
    diagnostics.push({
      id: `nested-section-${section.id}`,
      level: "info",
      rowIndex: section.rowIndex,
      title: `La sección "${section.label}" está anidada dentro de "${parent.label}"`,
      detail:
        "Esta sección vive dentro de otra sección. Si el anidamiento no fue intencional, cierra la sección anterior antes de abrir esta para dejarlas al mismo nivel.",
    });
  });

  // Choices
  const repetidasPermitidas = ["yes", "true", "true()", "1"].includes((settings.allow_choice_duplicates ?? "").trim().toLowerCase());
  catalogs.forEach((catalog) => {
    const codes = new Map<string, number>();
    catalog.items.forEach((item) => {
      const code = (item.name ?? "").trim();
      if (code) codes.set(code, (codes.get(code) ?? 0) + 1);
    });
    // Una lista sin ninguna opción en choices es una cita (dinámica, o rota y ya avisada en su pregunta).
    if (catalog.items.length > 0 && catalog.items.length < 2) {
      diagnostics.push({
        id: `catalog-short-${catalog.listName}`,
        level: "info",
        catalogName: catalog.listName,
        title: `El catálogo "${catalog.listName}" tiene pocas opciones`,
        detail:
          "Si lo vas a usar en una pregunta de selección, normalmente conviene definir al menos dos opciones.",
      });
    }
    catalog.items.forEach((item) => {
      if (!(item.name ?? "").trim()) {
        diagnostics.push({
          id: `catalog-code-${item.rowIndex}`,
          // Sin código, pyxform no convierte el formulario ("Choices must have a name").
          level: "error",
          catalogName: catalog.listName,
          title: `Hay una opción sin código en "${catalog.listName}"`,
          detail: "Cada opción necesita un código interno estable para guardar respuestas y analizar datos.",
        });
      } else if ((codes.get(item.name) ?? 0) > 1) {
        diagnostics.push({
          id: `catalog-duplicate-${item.rowIndex}`,
          // Repetido sin `allow_choice_duplicates`, pyxform no convierte el formulario.
          level: repetidasPermitidas ? "warn" : "error",
          catalogName: catalog.listName,
          title: `El código "${item.name}" está repetido`,
          detail: `Dentro del catálogo "${catalog.listName}", los códigos deberían ser únicos.`,
        });
      }
      if (!(item.label ?? "").trim()) {
        diagnostics.push({
          id: `catalog-label-${item.rowIndex}`,
          level: "warn",
          catalogName: catalog.listName,
          title: `Hay una opción sin texto visible en "${catalog.listName}"`,
          detail: "El texto visible es lo que verá la persona encuestada en el formulario.",
        });
      }
    });
  });

  // Condiciones que comparan con un código que no está en la lista de la pregunta.
  diagnostics.push(...diagnosticosCodigosInexistentes(index));

  // Referencias rotas
  index.missingReferences.forEach((dependency) => {
    diagnostics.push({
      id: `missing-ref-${dependency.fromRowIndex}-${dependency.kind}-${dependency.toName}`,
      // El conversor no arma el formulario con una ${variable} que no existe (pyxform, F16 de la auditoría): es error.
      level: "error",
      rowIndex: dependency.fromRowIndex,
      title: `La lógica usa "${dependency.toName}", pero esa variable no existe`,
      detail: `${NOMBRE_DEPENDENCIA[dependency.kind]} de esta fila la nombra, y ninguna pregunta tiene ese nombre interno.`,
    });
  });

  // Referencias circulares — DFS sobre el grafo de dependencias.
  // Para cada nombre `A` con dependencias salientes, exploramos el
  // grafo siguiendo las flechas; si llegamos de vuelta a `A`, es un
  // ciclo. Reportamos cada ciclo una sola vez (canonalizando por la
  // permutación que arranca con el name lexicográficamente menor).
  const reportedCycles = new Set<string>();
  const detectCyclesFrom = (start: string) => {
    // DFS iterativo con stack de paths para captuar el ciclo completo.
    const stack: Array<{ node: string; path: string[] }> = [
      { node: start, path: [start] },
    ];
    const visited = new Set<string>();
    while (stack.length > 0) {
      const { node, path } = stack.pop()!;
      // Una restricción (constraint) no es una dependencia de cálculo: ODK la evalúa al responder y no la ordena en
      // el grafo, así que dos filas que se citan en sus restricciones (cada fila de una grilla de orden no repite el
      // lugar de las otras) no forman un ciclo. Contarlas así daba cientos de avisos falsos en un formulario publicado.
      const deps = (index.dependenciesByName.get(node) ?? []).filter((d) => d.kind !== "constraint");
      for (const dep of deps) {
        const next = dep.toName;
        if (next === start) {
          // Ciclo cerrado.
          const cycle = [...path, next];
          // Canonicalizar: rotar para que arranque con el menor.
          let minIdx = 0;
          for (let i = 1; i < cycle.length - 1; i += 1) {
            if (cycle[i]! < cycle[minIdx]!) minIdx = i;
          }
          const rotated = [
            ...cycle.slice(minIdx, -1),
            ...cycle.slice(0, minIdx),
          ];
          const key = rotated.join("→");
          if (!reportedCycles.has(key)) {
            reportedCycles.add(key);
            const fromNode = structure.outline.find(
              (n) => n.name === rotated[0],
            );
            diagnostics.push({
              id: `cycle-${key}`,
              level: "warn",
              rowIndex: fromNode?.rowIndex,
              title: "Ciclo detectado en la lógica",
              detail: `Las variables se condicionan unas a otras formando un bucle: ${rotated.join(" → ")} → ${rotated[0]}. ODK no puede resolver dependencias circulares — alguna de estas referencias debe quitarse.`,
            });
          }
          continue;
        }
        if (visited.has(next)) continue;
        if (path.includes(next)) continue; // ya en el path actual
        visited.add(next);
        stack.push({ node: next, path: [...path, next] });
      }
    }
  };
  for (const name of index.dependenciesByName.keys()) {
    detectCyclesFrom(name);
  }

  return diagnostics;
}

// -----------------------------------------------------------------------------
// Fusión con el validador del servidor
// -----------------------------------------------------------------------------

/** Tipos que no dibujan un control en pantalla: el conversor no les pide texto. */
const SIN_CONTROL = new Set(["hidden", "background-audio", "background-geopoint", "xml-external", "csv-external", "email", "audit"]);

/**
 * Lo que el conversor exige que tenga texto: preguntas y notas a la vista. No los cálculos, ocultos, automáticos ni
 * fuentes de datos, y tampoco una pregunta con `calculation` o `trigger` (pyxform no le genera control sin texto).
 */
function seMuestraEnPantalla(node: BuilderNode, record: Record<string, string>): boolean {
  if (node.kind !== "question" && node.kind !== "note") return false;
  const base = node.typeInfo.base;
  if (SIN_CONTROL.has(base) || esMetadato(base)) return false;
  return !(record.calculation ?? "").trim() && !(record.trigger ?? "").trim();
}

/** Texto, ayuda o imagen en cualquier idioma: con uno basta para mostrarla. */
function tieneTextoVisible(survey: XlsformEditorWorkbook["survey"], rowIndex: number): boolean {
  const fila = survey.rows[rowIndex] ?? [];
  return survey.columns.some((columna, i) =>
    /^(label|hint|image|big-image|audio|video|media::)/.test(columna) && (fila[i] ?? "").trim() !== "");
}

/** Cómo llama el editor a cada columna de lógica en un aviso (F14 de la auditoría): no "relevant" ni "choice_filter". */
const NOMBRE_DEPENDENCIA: Record<DependencyKind, string> = {
  relevant: "La condición",
  constraint: "La validación",
  calculation: "El cálculo",
  choice_filter: "El filtro de opciones",
};

/**
 * Junta los diagnósticos locales con los del servidor (`/api/xlsform-editor/validate`) en UNA lista: la que pintan
 * el punto de la Estructura, el filtro «Con aviso» y el contador de la cabecera (I1, 2026-10-17).
 *
 * Lo que el servidor dice y el editor ya calcula (con la lectura correcta) sale de la lista local: así el conteo es
 * el mismo antes y después de que llegue la respuesta, y no se cuenta dos veces lo mismo con dos ids.
 *  - Listas (`select-no-list-*`, `select-missing-list-*`): el servidor solo lee la lista en `type` (no la columna
 *    `list_name`) y no conoce las listas dinámicas; manda la lectura local.
 *  - Nombres vacíos, inválidos, repetidos, cierres sueltos, secciones abiertas, form_id vacío y referencias a
 *    variables que no existen: los calcula el editor con el mismo criterio.
 *  - Referencias rotas en un filtro de opciones: el servidor toma las columnas de choices por variables.
 *  - «No se pudo interpretar» (`ast-unparseable-*`) no es un defecto del formulario: la expresión es válida para ODK,
 *    solo el editor visual no la descompone. Pasa a informativo.
 */
/** Ids locales que dicen lo mismo que un bloqueo de lista del servidor en esa fila. */
const PARES_DE_LISTA = ["catalog-missing-", "catalog-empty-", "orden-tabla-"];

export function fusionarDiagnosticos(
  locales: readonly BuilderDiagnostic[],
  remotos: readonly BuilderDiagnostic[],
  /** `columna:fila` de las expresiones que el editor sí lee (`expresionesLeidas`). */
  leidasPorElEditor: ReadonlySet<string> = new Set(),
  /**
   * Los remotos son bloqueos de la publicación, no la validación en vivo: un bloqueo nunca se descarta sin un par local
   * en la misma fila, y si el par es un aviso sube a error (el servidor no deja publicar).
   */
  opciones: { bloqueos?: boolean } = {},
): BuilderDiagnostic[] {
  const ids = new Set(locales.map((d) => d.id));
  const filasCon = (prefijo: string) =>
    new Set(locales.filter((d) => d.id.startsWith(prefijo) && d.rowIndex != null).map((d) => d.rowIndex as number));
  const sinNombre = filasCon("name-");
  const cierresSueltos = filasCon("unmatched-end-");
  const abiertas = filasCon("unclosed-");
  const refs = new Set<string>();
  for (const d of locales) {
    const m = d.id.match(/^missing-ref-(\d+)-[^-]+-(.+)$/);
    if (m) refs.add(`${m[1]}:${m[2]}`);
  }

  const out: BuilderDiagnostic[] = [...locales];
  // Si el servidor dice lo mismo como `error` (bloquea la publicación) y el editor lo tenía como `warn`, el local
  // hereda el nivel: descartar el duplicado no puede bajar la severidad.
  const subir = (coincide: (local: BuilderDiagnostic) => boolean, remoto: BuilderDiagnostic) => {
    if (remoto.level !== "error") return;
    for (let i = 0; i < out.length; i++) if (coincide(out[i]!)) out[i] = { ...out[i]!, level: "error" };
  };
  const enFila = (prefijo: string, fila: number | null | undefined) => (l: BuilderDiagnostic) =>
    l.id.startsWith(prefijo) && l.rowIndex === fila;
  for (const d of remotos) {
    if (ids.has(d.id)) {
      if (opciones.bloqueos) subir((l) => l.id === d.id, d);
      continue;
    }
    const id = d.id;
    if (id.startsWith("select-no-list-") || id.startsWith("select-missing-list-")) {
      if (!opciones.bloqueos) continue;
      const parLocal = (l: BuilderDiagnostic) =>
        l.rowIndex === d.rowIndex && PARES_DE_LISTA.some((p) => l.id.startsWith(p));
      if (d.rowIndex != null && out.some(parLocal)) {
        subir(parLocal, d);
        continue;
      }
      out.push(d);
      continue;
    }
    if (id.startsWith("name-empty-") && d.rowIndex != null && sinNombre.has(d.rowIndex)) {
      subir(enFila("name-", d.rowIndex), d);
      continue;
    }
    if (id.startsWith("name-duplicate-") && ids.has(`duplicate-name-${id.slice("name-duplicate-".length)}`)) continue;
    if (id.startsWith("orphan-end-") && d.rowIndex != null && cierresSueltos.has(d.rowIndex)) {
      subir(enFila("unmatched-end-", d.rowIndex), d);
      continue;
    }
    if (/^unclosed-\d+$/.test(id) && d.rowIndex != null && abiertas.has(d.rowIndex)) {
      subir(enFila("unclosed-", d.rowIndex), d);
      continue;
    }
    if (id === "settings-form-id-empty" && ids.has("settings-id")) {
      subir((l) => l.id === "settings-id", d);
      continue;
    }
    // En un filtro de opciones, un nombre suelto es una COLUMNA de choices (`filter = ${x}`, `REF02CO = 'kk'`), no
    // una variable: el servidor lo lee como referencia rota. Las `${x}` rotas ya las ve el índice local.
    if (id.startsWith("ast-missing-ref-choice_filter-")) continue;
    const ref = id.match(/^ast-missing-ref-[a-z_]+-(\d+)-(.+)$/);
    if (ref && refs.has(`${ref[1]}:${ref[2]}`)) continue;
    // El parser del servidor no modela todo lo que ODK acepta (`name <= count-selected(${p})` en un filtro, una cadena
    // de `. != ${x}`): si el editor lee esa misma expresión, el aviso no dice nada del formulario.
    // La fila es `rowIndex`, que el servidor ya ubica en el editor; la del id es la del survey expandido y se corre
    // cuando antes hay un ranking compacto (xlsform_orden_tabla_validar).
    // La expresión que no cierra ya la marca el editor como error, con el motivo: el "no se pudo interpretar" y el
    // "Fórmula incompleta" del servidor dirían lo mismo otra vez.
    const fila = d.rowIndex;
    const incompleta = (col: string) => fila != null && ids.has(`expresion-incompleta-${col}-${fila}`);
    if (id.startsWith("calc-desbalance-") && incompleta("calculation")) continue;
    const ilegibleCol = id.match(/^ast-unparseable-([a-z_]+)-\d+$/);
    if (ilegibleCol && incompleta(ilegibleCol[1]!)) continue;
    const ilegible = id.match(/^ast-unparseable-([a-z_]+)-(\d+)$/);
    if (ilegible && leidasPorElEditor.has(`${ilegible[1]}:${d.rowIndex ?? ilegible[2]}`)) continue;
    out.push(id.startsWith("ast-unparseable-") ? { ...d, level: "info" } : d);
  }
  return out;
}

const COLUMNAS_LEIDAS = [
  ["relevant", (n: BuilderNode) => n.relevant],
  ["constraint", (n: BuilderNode) => n.constraint],
  ["choice_filter", (n: BuilderNode) => n.choiceFilter],
] as const;

/** `columna:fila` de cada expresión del survey que el parser del editor estructura (no queda como texto crudo). */
export function expresionesLeidas(index: XlsformIndex | null): Set<string> {
  const out = new Set<string>();
  for (const node of index?.structure.outline ?? []) {
    for (const [columna, de] of COLUMNAS_LEIDAS) {
      const ast = parseExpressionLectura(absolutizarRutas(de(node)));
      if (ast && ast.kind !== "raw") out.add(`${columna}:${node.rowIndex}`);
    }
  }
  return out;
}

/** `table-list` y `field-list` solo tienen sentido en un grupo dentro de otro: no son un end_group olvidado. */
function anidadoAProposito(appearance: string | undefined): boolean {
  const tokens = (appearance ?? "").toLowerCase().split(/\s+/);
  return tokens.includes("table-list") || tokens.includes("field-list");
}
