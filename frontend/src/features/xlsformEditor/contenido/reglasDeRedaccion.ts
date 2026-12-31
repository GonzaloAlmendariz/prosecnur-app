// Revisión de contenido del cuestionario: intervalos que se superponen o dejan un valor sin opción, una misma
// respuesta con códigos distintos y dos preguntas en un enunciado. Son sugerencias: no cuentan como errores ni
// impiden publicar. Cada una trae el cambio exacto, y lo omitido queda guardado en el cuestionario.

import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { stripMarkdown } from "../helpers/markdown";
import { renombrarCodigoEnCitas } from "../opciones/renombrarCodigo";
import { getCell, setCell } from "../parsing/sheetUtils";

/** Claves omitidas, en Ajustes del formulario. El prefijo `pulso_` se retira al exportar el XLSForm. */
export const COLUMNA_OMITIDO = "pulso_contenido_omitido";

export type CambioDeContenido = { rotulo?: string; antes: string; despues: string };

export type SugerenciaDeContenido = {
  clave: string;
  titulo: string;
  detalle: string;
  cambios: CambioDeContenido[];
  /** Fila de la primera pregunta que la causa. */
  fila: number | null;
  /** Sin cambio automático, la sugerencia solo lleva a la pregunta. */
  aplicar: { etiqueta: string; en: (draft: XlsformEditorWorkbook) => void } | null;
};

type Opcion = { fila: number; codigo: string; texto: string };
type Lista = { nombre: string; preguntas: { fila: number; texto: string }[]; opciones: Opcion[] };

const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function columnaDeTexto(columnas: readonly string[], filas: readonly (readonly string[])[]): number {
  const conTexto = columnas.map((c, i) => ({ c, i })).filter(({ c, i }) => /^label(::|$)/i.test(c) && filas.some((f) => (f[i] ?? "").trim()));
  // Con varios idiomas, cambiar uno solo dejaría los demás distintos.
  return conTexto.length === 1 ? conTexto[0]!.i : -1;
}

function listasEnUso({ survey, choices }: XlsformEditorWorkbook): Lista[] {
  const texto = columnaDeTexto(choices.columns, choices.rows);
  if (texto < 0) return [];
  const textoPregunta = survey.columns.findIndex((c) => /^label(::|$)/i.test(c));
  const listas = new Map<string, Lista>();
  survey.rows.forEach((fila, r) => {
    const [tipo, nombre] = getCell(survey, r, "type").trim().split(/\s+/);
    if (!/^select_(one|multiple)$/.test(tipo ?? "") || !nombre) return;
    const lista = listas.get(nombre) ?? { nombre, preguntas: [], opciones: [] };
    lista.preguntas.push({ fila: r, texto: stripMarkdown(fila[textoPregunta] ?? "").trim() || getCell(survey, r, "name") });
    listas.set(nombre, lista);
  });
  choices.rows.forEach((fila, r) => {
    listas.get(getCell(choices, r, "list_name").trim())?.opciones.push({
      fila: r, codigo: getCell(choices, r, "name").trim(), texto: (fila[texto] ?? "").trim(),
    });
  });
  return [...listas.values()].filter((l) => l.opciones.length);
}

// ---------------------------------------------------------------------------------------------------- Intervalos

type Intervalo = { opcion: Opcion; min: number; max: number; /** El número del texto que fija el inicio. */ inicio: { pos: number; texto: string; valor: number } | null };

const NUMERO = /\d{1,3}(?:,\d{3})+(?![\d])|\d+/g;

function leerIntervalo(opcion: Opcion): Intervalo | null {
  const t = normal(opcion.texto);
  if (/\d[.]\d/.test(opcion.texto)) return null;
  const numeros = [...opcion.texto.matchAll(NUMERO)].map((m) => ({ pos: m.index, texto: m[0], valor: Number(m[0].replace(/,/g, "")) }));
  const [a, b] = numeros;
  if (!a || numeros.length > 2) return null;
  if (b) {
    const entre = normal(opcion.texto.slice(a.pos + a.texto.length, b.pos));
    const separa = /[-–]/.test(opcion.texto.slice(a.pos + a.texto.length, b.pos)) || /(^| )(a|y|hasta)( |$)/.test(entre);
    return separa && a.valor < b.valor ? { opcion, min: a.valor, max: b.valor, inicio: a } : null;
  }
  if (/^menos de /.test(t)) return { opcion, min: -Infinity, max: a.valor - 1, inicio: null };
  if (/^hasta /.test(t) || / o menos$/.test(t)) return { opcion, min: -Infinity, max: a.valor, inicio: null };
  if (/^mas de /.test(t)) return { opcion, min: a.valor + 1, max: Infinity, inicio: a };
  if (/ (o|a) mas\b/.test(t)) return { opcion, min: a.valor, max: Infinity, inicio: a };
  return null;
}

function conInicio(i: Intervalo, nuevoMin: number): string {
  const { pos, texto, valor } = i.inicio!;
  const n = valor + (nuevoMin - i.min);
  const escrito = texto.includes(",") || (n >= 1000 && !/^\d{4,}$/.test(texto)) ? n.toLocaleString("en-US") : String(n);
  return i.opcion.texto.slice(0, pos) + escrito + i.opcion.texto.slice(pos + texto.length);
}

const numero = (n: number, modelo: string) => (/\d,\d{3}/.test(modelo) ? n.toLocaleString("en-US") : String(n));

function revisarIntervalos(lista: Lista): SugerenciaDeContenido[] {
  const intervalos = lista.opciones.map(leerIntervalo).filter((i): i is Intervalo => i != null).sort((x, y) => x.min - y.min);
  if (intervalos.length < 3) return [];
  const pares = intervalos.slice(1).map((sig, k) => ({ ant: intervalos[k]!, sig, distancia: sig.min - intervalos[k]!.max }));
  // Un traslape o un salto de varios valores no dice cuál de los dos límites está mal.
  if (pares.some((p) => p.distancia < 0 || p.distancia > 2)) return [];
  const pregunta = lista.preguntas[0]!;
  const salida: SugerenciaDeContenido[] = [];
  const proponer = (clase: "superpuestos" | "saltos", titulo: string, afectados: typeof pares, frase: (p: (typeof pares)[number]) => string) => {
    if (!afectados.length) return;
    const cambios = afectados.map((p) => ({ fila: p.sig.opcion.fila, antes: p.sig.opcion.texto, despues: conInicio(p.sig, p.ant.max + 1) }));
    salida.push({
      clave: `${clase}:${lista.nombre}`,
      titulo,
      detalle: `En "${pregunta.texto}", ${frase(afectados[0]!)}`,
      cambios,
      fila: pregunta.fila,
      aplicar: {
        etiqueta: "Aplicar",
        en: ({ choices }) => {
          const texto = choices.columns[columnaDeTexto(choices.columns, choices.rows)];
          if (texto) for (const c of cambios) if (getCell(choices, c.fila, texto).trim() === c.antes) setCell(choices, c.fila, texto, c.despues);
        },
      },
    });
  };
  proponer("superpuestos", "Intervalos que se superponen", pares.filter((p) => p.distancia === 0),
    (p) => `el valor ${numero(p.sig.min, p.sig.opcion.texto)} está en dos opciones.`);
  proponer("saltos", "Intervalos con un valor sin opción", pares.filter((p) => p.distancia === 2),
    (p) => `el valor ${numero(p.sig.min - 1, p.sig.opcion.texto)} no está en ninguna opción.`);
  return salida;
}

// ---------------------------------------------------------------------------------- Códigos de una misma respuesta

const SIN_RESPUESTA = new Set([
  "no sabe", "no sabe no responde", "no sabe no opina", "ns nr", "ns no", "no responde", "no contesta",
  "prefiero no responder", "prefiere no responder", "prefiero no decirlo", "no aplica", "no corresponde",
]);

type Uso = { lista: Lista; opcion: Opcion };

function revisarCodigos(listas: readonly Lista[]): SugerenciaDeContenido[] {
  const grupos = new Map<string, Uso[]>();
  for (const lista of listas) for (const opcion of lista.opciones) {
    const clave = normal(opcion.texto);
    if (opcion.codigo && SIN_RESPUESTA.has(clave)) grupos.set(clave, [...(grupos.get(clave) ?? []), { lista, opcion }]);
  }
  const salida: SugerenciaDeContenido[] = [];
  for (const [clave, usos] of grupos) {
    const veces = new Map<string, number>();
    for (const u of usos) veces.set(u.opcion.codigo, (veces.get(u.opcion.codigo) ?? 0) + 1);
    if (veces.size < 2) continue;
    const deOtraRespuesta = new Set([...grupos].filter(([k]) => k !== clave).flatMap(([, us]) => us.map((u) => u.opcion.codigo)));
    const elegido = [...veces.keys()]
      .filter((c) => !deOtraRespuesta.has(c) && usos.every((u) => u.lista.opciones.every((o) => o === u.opcion || o.codigo !== c)))
      .sort((a, b) => veces.get(b)! - veces.get(a)! || Number(b) - Number(a))[0];
    if (!elegido) continue;
    const cambian = usos.filter((u) => u.opcion.codigo !== elegido);
    const texto = usos[0]!.opcion.texto;
    const codigos = [...veces.keys()].sort((a, b) => Number(a) - Number(b));
    salida.push({
      clave: `codigo:${clave}`,
      titulo: "Una respuesta con códigos distintos",
      detalle: `"${texto}" tiene los códigos ${codigos.slice(0, -1).join(", ")} y ${codigos[codigos.length - 1]}.`,
      cambios: cambian.map((u) => ({
        rotulo: u.lista.preguntas.length > 1 ? `${u.lista.preguntas[0]!.texto} y ${u.lista.preguntas.length - 1} más` : u.lista.preguntas[0]!.texto,
        antes: u.opcion.codigo, despues: elegido,
      })),
      fila: cambian[0]!.lista.preguntas[0]!.fila,
      aplicar: {
        etiqueta: `Usar el código ${elegido}`,
        en: (draft) => {
          for (const u of cambian) {
            if (getCell(draft.choices, u.opcion.fila, "name").trim() !== u.opcion.codigo) continue;
            setCell(draft.choices, u.opcion.fila, "name", elegido);
            renombrarCodigoEnCitas(draft, u.lista.nombre, u.opcion.codigo, elegido, u.opcion.fila);
          }
        },
      },
    });
  }
  return salida;
}

// ------------------------------------------------------------------------------------ Dos preguntas en un enunciado

const SEGUN_RESPUESTA = /\bsi (en |a |la |el |se |ha |el encuestado )*.{0,40}?\b(respond|marc|contest|indic|dij|mencion)|\ben caso (de|que)\b/;

function revisarEnunciados({ survey }: XlsformEditorWorkbook): SugerenciaDeContenido[] {
  const texto = survey.columns.findIndex((c) => /^label(::|$)/i.test(c));
  if (texto < 0) return [];
  return survey.rows.flatMap((fila, r) => {
    const enunciado = stripMarkdown(fila[texto] ?? "").trim();
    const preguntas = enunciado.match(/¿[^?¿]+\?/g) ?? [];
    const nombre = getCell(survey, r, "name").trim();
    if (!nombre || preguntas.length < 2 || !SEGUN_RESPUESTA.test(normal(enunciado))) return [];
    return [{
      clave: `enunciado:${nombre}`,
      titulo: preguntas.length === 2 ? "Dos preguntas en un solo enunciado" : `${preguntas.length} preguntas en un solo enunciado`,
      detalle: `${preguntas.join(" ")} Cuál se lee depende de una respuesta anterior.`,
      cambios: [], fila: r, aplicar: null,
    }];
  });
}

// ----------------------------------------------------------------------------------------------------------------

export function clavesOmitidas({ settings }: XlsformEditorWorkbook): Set<string> {
  return new Set(getCell(settings, 0, COLUMNA_OMITIDO).split("|").filter(Boolean));
}

export function omitirSugerencia(draft: XlsformEditorWorkbook, clave: string): void {
  setCell(draft.settings, 0, COLUMNA_OMITIDO, [...clavesOmitidas(draft).add(clave)].join("|"));
}

/** `conRespuestas`: con respuestas ya recogidas no se propone cambiar códigos. */
export function revisarContenido(workbook: XlsformEditorWorkbook, conRespuestas: boolean): SugerenciaDeContenido[] {
  const listas = listasEnUso(workbook);
  const omitidas = clavesOmitidas(workbook);
  return [
    ...listas.flatMap(revisarIntervalos),
    ...(conRespuestas ? [] : revisarCodigos(listas)),
    ...revisarEnunciados(workbook),
  ].filter((s) => !omitidas.has(s.clave));
}
