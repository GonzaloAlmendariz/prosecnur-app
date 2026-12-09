// Experimentos con asignación al azar en la versión impresa (decisión de Gonzalo, 2026-12-09: "Todas las versiones en
// la hoja"). En papel nadie sortea: el cuestionario trae todas las versiones rotuladas y una línea para anotar la que
// le tocó al encuestado, y quien encuesta lee solo esa.
//
// Se aplica a los experimentos de una sola asignación: versiones al azar, lista y respaldo. Para cada versión se
// calcula el formulario con la asignación fija en esa versión, así el texto de cada una es el que vería el encuestado.
// El conjoint y las viñetas sortean un nivel por atributo (no hay un número manejable de versiones): siguen con su
// ejemplo (ejemploSorteo.ts).

import { leerLista } from "../conjoint/leerLista";
import { leerRespaldo } from "../conjoint/leerRespaldo";
import { leerVersiones } from "../conjoint/leerVersiones";
import { nombresLista } from "../conjoint/modeloLista";
import { nombresRespaldo } from "../conjoint/modeloRespaldo";
import { nombresVersiones } from "../conjoint/modeloVersiones";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { calcularValores } from "../shell/simulador/calculosPrueba";
import type { BuilderNode, XlsformEditorWorkbook } from "../types";
import { conEjemploParaPapel, SEMILLA_EJEMPLO } from "./ejemploSorteo";

type Asignacion = { nombre: string; codigos: string[]; rotulos: (string | null)[] };

const REF = /\$\{\s*([^}\s]+)\s*\}/g;

function asignaciones(workbook: XlsformEditorWorkbook): Asignacion[] {
  const out: Asignacion[] = [];
  for (const l of leerVersiones(workbook)) {
    const n = l.diseno.versiones.length;
    out.push({ nombre: nombresVersiones(l.diseno.prefijo).version, codigos: Array.from({ length: n }, (_, i) => String(i + 1)), rotulos: Array(n).fill(null) });
  }
  for (const l of leerLista(workbook)) {
    out.push({ nombre: nombresLista(l.diseno.prefijo).asignacion, codigos: ["1", "2"], rotulos: ["control", "tratamiento"] });
  }
  for (const l of leerRespaldo(workbook)) {
    const actores = l.diseno.actores.map((a) => a.trim());
    out.push({
      nombre: nombresRespaldo(l.diseno.prefijo).brazo,
      codigos: Array.from({ length: actores.length + 1 }, (_, i) => String(i + 1)),
      rotulos: ["sin respaldo", ...actores],
    });
  }
  return out;
}

const rotuloVersion = (a: Asignacion, i: number) => `Versión ${a.codigos[i]}${a.rotulos[i] ? ` (${a.rotulos[i]})` : ""}`;

/** El texto que anota la versión asignada, debajo de la cual van las preguntas del experimento. */
export function textoVersionAsignada(a: Asignacion): string {
  const opciones = a.rotulos.some(Boolean)
    ? a.codigos.map((c, i) => `${c} ${a.rotulos[i]}`).join(", ")
    : `de 1 a ${a.codigos.length}`;
  return `Versión que le tocó a este cuestionario: ______ (${opciones}). Lea solo esa versión.`;
}

/** Valores de los cálculos con la asignación fija en cada versión. */
function valoresPorVersion(outline: readonly BuilderNode[], a: Asignacion): Record<string, string>[] {
  return a.codigos.map((codigo) => {
    const fijo = outline.map((n) => (n.kind === "calculate" && n.name === a.nombre ? { ...n, calculation: `'${codigo}'` } : n));
    return calcularValores(fijo, {}, SEMILLA_EJEMPLO);
  });
}

export function conVersionesParaPapel<W extends XlsformEditorWorkbook>(workbook: W): W {
  const lista = asignaciones(workbook);
  if (!lista.length) return workbook;
  const { outline } = parseBuilderStructure(workbook.survey);
  const cols = workbook.survey.columns;
  const iTipo = cols.indexOf("type");
  const iNombre = cols.indexOf("name");
  const iRelevant = cols.indexOf("relevant");
  // `paper_label` entra con los textos: el motor de papel lo prefiere al label.
  const iLabels = cols.map((c, i) => (c === "label" || c.startsWith("label::") || c === "paper_label" ? i : -1)).filter((i) => i >= 0);
  // Una nota por versión no repite la ayuda, la obligatoriedad ni los ajustes de papel de la pregunta.
  const iSinCopiar = cols
    .map((c, i) => (/^(hint|guidance_hint|required|required_message|constraint|constraint_message|appearance)(::|$)/.test(c) || (c.startsWith("paper_") && c !== "paper_label") ? i : -1))
    .filter((i) => i >= 0);
  if (iTipo < 0 || iNombre < 0 || !iLabels.length) return workbook;
  const filas = workbook.survey.rows.map((f) => [...f]);
  const usados = new Set(filas.map((f) => (f[iNombre] ?? "").trim()).filter(Boolean));
  const nombreLibre = (base: string) => {
    let nombre = base;
    for (let k = 2; usados.has(nombre); k += 1) nombre = `${base}_${k}`;
    usados.add(nombre);
    return nombre;
  };
  // El papel junta los saltos de línea de un texto: cada versión va en su propia nota, no en párrafos de una sola.
  const reemplazos = new Map<number, string[][]>();
  const despues = new Map<number, string[][]>();

  for (const a of lista) {
    const valores = valoresPorVersion(outline, a);
    // Los cálculos que cambian de una versión a otra (la asignación, el texto, el actor).
    const dependen = new Set(Object.keys(valores[0] ?? {}).filter((k) => valores.some((v) => v[k] !== valores[0]![k])));
    dependen.add(a.nombre);
    const condicion = new RegExp(`^\\$\\{${a.nombre}\\}\\s*=\\s*'([^']*)'$`);
    // Un experimento editado a mano puede no cambiar nada al fijar los códigos 1..n: entonces no se le pone la nota.
    let cambio = false;

    filas.forEach((fila, r) => {
      const tipo = (fila[iTipo] ?? "").trim();
      if (tipo === "calculate") return;
      // Lista: la nota de cada grupo se abre con `${asignacion} = 'k'`; en papel van las dos, rotuladas.
      const m = iRelevant >= 0 ? condicion.exec((fila[iRelevant] ?? "").trim()) : null;
      if (m) {
        const i = a.codigos.indexOf(m[1]!);
        if (i >= 0) {
          fila[iRelevant] = "";
          cambio = true;
          for (const c of iLabels) if ((fila[c] ?? "").trim()) fila[c] = `**${rotuloVersion(a, i)}:** ${fila[c]}`;
        }
        return;
      }
      // Versiones y respaldo: el texto que cita la versión sale una vez por versión, cada una en su nota.
      const citan = iLabels.filter((c) => Array.from((fila[c] ?? "").matchAll(REF), (x) => x[1]!).some((n) => dependen.has(n)));
      if (!citan.length) return;
      const enVersion = (i: number) => {
        const copia = [...fila];
        for (const c of iSinCopiar) copia[c] = "";
        // Un texto fijo de papel que no cita la versión taparía la versión: en la copia manda el texto de la versión.
        const iPapel = cols.indexOf("paper_label");
        if (iPapel >= 0 && !citan.includes(iPapel)) copia[iPapel] = "";
        copia[iTipo] = "note";
        copia[iNombre] = nombreLibre(`${(fila[iNombre] ?? "").trim()}_v${a.codigos[i]}`);
        for (const c of citan) {
          const texto = (fila[c] ?? "").replace(REF, (todo, n: string) => (dependen.has(n) ? valores[i]![n] || "______" : todo)).trim();
          copia[c] = `**${rotuloVersion(a, i)}:** ${texto}`;
        }
        return copia;
      };
      const versiones = a.codigos.map((_, i) => enVersion(i));
      cambio = true;
      if (tipo === "note") {
        reemplazos.set(r, versiones);
      } else {
        // La pregunta sigue después de sus versiones, con un enunciado que remite a ellas.
        for (const c of citan) fila[c] = cols[c] === "paper_label" ? "" : "Respuesta a la versión que le tocó";
        reemplazos.set(r, [...versiones, fila]);
      }
    });

    const filaAsignacion = filas.findIndex((f) => (f[iTipo] ?? "").trim() === "calculate" && (f[iNombre] ?? "").trim() === a.nombre);
    if (filaAsignacion < 0 || !cambio) continue;
    const nota = Array<string>(cols.length).fill("");
    nota[iTipo] = "note";
    nota[iNombre] = nombreLibre(`${a.nombre}_papel`);
    for (const c of iLabels) nota[c] = textoVersionAsignada(a);
    despues.set(filaAsignacion, [...(despues.get(filaAsignacion) ?? []), nota]);
  }

  const salida = filas.flatMap((fila, r) => [...(reemplazos.get(r) ?? [fila]), ...(despues.get(r) ?? [])]);
  return { ...workbook, survey: { ...workbook.survey, rows: salida } };
}

/** El workbook que va al PDF, al Word y a su vista previa: versiones de los experimentos y ejemplo del conjoint. */
export const paraPapel = <W extends XlsformEditorWorkbook>(workbook: W): W => conEjemploParaPapel(conVersionesParaPapel(workbook));
