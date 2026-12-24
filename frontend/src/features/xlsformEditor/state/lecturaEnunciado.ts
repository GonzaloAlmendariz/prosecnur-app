// Lectura de un enunciado escrito o pegado: qué tipo de pregunta es, con qué regla y qué código. La usan "Añadir pieza"
// (una pregunta) y "Pegar preguntas" (varias). Cada regla reconoce una expresión concreta y guarda la palabra que la
// decidió, para mostrarla. Con dudas queda en texto corto y sin regla.

import { agregarListas, listasDeEntrada, type IdBanco } from "../banco/modeloBanco";
import { buildTextRuleConstraint, textRuleById } from "../inspector/logic/textRules";
import { buildType } from "../parsing/parseType";
import { insertRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { ALTA_LIKERT, codigoNuevo, listaLibre, nombreLibreDe } from "./accionesConstructor";

export type TipoLeido =
  | "text" | "integer" | "decimal" | "range" | "date" | "time" | "select_one" | "select_multiple" | "image" | "geopoint" | "note";

export type Lectura = {
  tipo: TipoLeido;
  enunciado: string;
  codigo: string;
  /** Celdas que acompañan al tipo: la regla y su mensaje, la apariencia o los límites de la escala. */
  celdas: Record<string, string>;
  /** La regla en palabras, para mostrarla junto al tipo. */
  regla: string;
  /** Lista del banco con la que nace una selección. */
  banco: IdBanco | null;
  /** Lo que decidió el tipo, tal como está escrito. Null cuando no se reconoció nada. */
  motivo: string | null;
};

type Propuesta = Pick<Lectura, "tipo"> & Partial<Pick<Lectura, "codigo" | "celdas" | "regla" | "banco">>;
type Regla = { busca: RegExp; propone: Propuesta | ((hallado: RegExpMatchArray) => Propuesta | null) };

const conReglaDeTexto = (id: string, regla: string, codigo: string): Propuesta => {
  const receta = textRuleById(id)!;
  return {
    tipo: "text",
    codigo,
    regla,
    celdas: { constraint: buildTextRuleConstraint(receta, receta.defaults), constraint_message: receta.buildMessage(receta.defaults) },
  };
};

const escala = (banco: IdBanco): Propuesta => ({ tipo: "select_one", banco, celdas: { appearance: "likert" } });
const numero = (constraint: string, constraint_message: string, regla: string, codigo?: string): Propuesta =>
  ({ tipo: "integer", codigo, regla, celdas: { constraint, constraint_message } });

// Se prueban sobre el enunciado en minúsculas y sin tildes, en este orden: la primera que calza decide.
const REGLAS: readonly Regla[] = [
  { busca: /marque todas|seleccione todas|marcar mas de una|puede (?:marcar|elegir|seleccionar) (?:varias|mas)|respuesta multiple|opcion multiple/, propone: { tipo: "select_multiple" } },
  { busca: /\bfecha de nacimiento\b/, propone: { tipo: "date", codigo: "fecha_nacimiento" } },
  { busca: /\bcuantos anos(?: cumplidos)? (?:tiene|tienes|cumplio)\b|\bedad(?: en anos)?(?= *(?:$|[?(.:]))|\bque edad\b|\bcual es (?:su|tu) edad\b/, propone: numero(". >= 0 and . <= 110", "La edad va de 0 a 110 años.", "Entre 0 y 110", "edad") },
  { busca: /\bcorreo(?: electronico)?\b|\be-?mail\b/, propone: conReglaDeTexto("correo-electronico", "Con formato de correo", "correo") },
  { busca: /\bdni\b/, propone: conReglaDeTexto("dni-peru", "8 dígitos", "dni") },
  { busca: /\bcelular\b/, propone: conReglaDeTexto("celular-peru", "9 dígitos que empiezan en 9", "celular") },
  {
    busca: /\b(?:del|de|entre) (\d{1,2}) (?:al?|y) (?:el )?(\d{1,2})\b(?! (?:anos|horas|dias|meses|soles|personas))/,
    propone: (m) => (Number(m[1]) < Number(m[2]) && Number(m[1]) <= 1 && Number(m[2]) <= 11
      ? { tipo: "range", regla: `De ${m[1]} a ${m[2]}`, celdas: { parameters: `start=${m[1]} end=${m[2]} step=1` } }
      : null),
  },
  { busca: /\bque tan satisfech[oa]s?\b|\bgrado de satisfaccion\b|\bnivel de satisfaccion\b/, propone: escala("satisfaccion") },
  { busca: /\bque tan de acuerdo\b|\bgrado de acuerdo\b|\bnivel de acuerdo\b|\bde acuerdo o en desacuerdo\b/, propone: escala("acuerdo") },
  { busca: /\b(?:con )?que frecuencia\b|\bque tan seguido\b/, propone: escala("frecuencia") },
  { busca: /\bque tan importante\b/, propone: escala("importancia") },
  { busca: /\bque tan probable\b/, propone: escala("probabilidad") },
  { busca: /\bcomo (?:calificaria|calificarias|califica|evaluaria|evaluarias|evalua)\b/, propone: escala("calidad") },
  { busca: /\bfecha\b|\bque dia\b/, propone: { tipo: "date" } },
  { busca: /\ba que hora\b|\bhora de\b/, propone: { tipo: "time" } },
  { busca: /\bcuantos soles\b|\bcuanto (?:gana|gasta|gasto|pago|paga|dinero|recibe|recibio)\b|\bingreso (?:mensual|promedio|familiar)\b|\bmonto\b/, propone: { tipo: "decimal", regla: "0 o más", celdas: { constraint: ". >= 0", constraint_message: "El monto no puede ser negativo." } } },
  { busca: /\bcuant[oa]s\b|\bnumero de (?:personas|hijos|hijas|integrantes|miembros|veces|horas|dias)\b/, propone: numero(". >= 0", "El número no puede ser negativo.", "0 o más") },
  { busca: /^(?:tome|tomar|adjunte|registre) (?:una |la )?(?:foto|fotografia|imagen)\b/, propone: { tipo: "image" } },
  { busca: /\bubicacion gps\b|\bcoordenadas\b|\bpunto gps\b/, propone: { tipo: "geopoint" } },
  { busca: /^si o no$/, propone: { tipo: "select_one", banco: "si_no" } },
  // Una pregunta cerrada: empieza por el verbo y no ofrece alternativas.
  { busca: /^¿ ?(?:usted )?(?:tiene|tienes|ha|has|conoce|conoces|cuenta con|usa|usas|utiliza|utilizas|trabaja|trabajas|estudia|estudias|participa|participas|participo|recibe|recibio|recibes|asiste|asistio|recomendaria|recomendarias|volveria|volverias|acepta|aceptas|esta (?:usted )?(?:inscrit|afiliad|registrad)[oa])\b(?!.*\bo\b)/, propone: { tipo: "select_one", banco: "si_no" } },
  { busca: /\bcual de (?:las|los|estas|estos)\b/, propone: { tipo: "select_one" } },
];

/** En minúsculas y sin tildes, con el mismo largo que el original para poder citar lo hallado. */
const llano = (s: string) => [...s].map((c) => c.normalize("NFD").charAt(0).toLowerCase()).join("");

const VACIAS = new Set(("a al algun alguna algunos algunas aqui ante como con cual cuales cuando cuanta cuantas cuanto cuantos de del desde donde el ella "
  + "en entre es esa ese esta estan estas este esto estos fue ha han hay la las le les lo los mas me mi muy no nos o para pero por porque "
  + "que quien quienes se segun ser si sido sin sobre son su sus tan te ti tiene tienes tu tus un una uno unos usted ustedes y ya favor").split(" "));

/** Código para la base a partir del enunciado: hasta tres palabras con contenido. Vacío si no queda ninguna. */
export function codigoDesdeEnunciado(enunciado: string): string {
  const palabras = llano(enunciado).replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(" ")
    .filter((p) => p.length > 1 && !VACIAS.has(p));
  while (palabras[0] && /^\d/.test(palabras[0])) palabras.shift();
  return palabras.slice(0, 3).join("_").slice(0, 32).replace(/_+$/, "");
}

export function leerEnunciado(texto: string): Lectura {
  const enunciado = texto.replace(/\s+/g, " ").trim();
  const buscable = llano(enunciado);
  const base = { enunciado, codigo: codigoDesdeEnunciado(enunciado), celdas: {}, regla: "", banco: null };
  for (const r of REGLAS) {
    const m = buscable.match(r.busca);
    if (!m) continue;
    const p = typeof r.propone === "function" ? r.propone(m) : r.propone;
    if (!p) continue;
    const motivo = enunciado.slice(m.index, (m.index ?? 0) + m[0].length).replace(/^[¿\s]+/, "");
    return { ...base, ...p, codigo: p.codigo ?? base.codigo, celdas: p.celdas ?? {}, regla: p.regla ?? "", banco: p.banco ?? null, motivo };
  }
  return { ...base, tipo: "text", motivo: null };
}

/** Lo escrito en el buscador de tipos es un enunciado y no el nombre de un tipo. */
export function pareceEnunciado(texto: string): boolean {
  const t = texto.trim();
  if (t.length < 3) return false;
  return /[¿?]/.test(t) || t.split(/\s+/).length >= 4 || leerEnunciado(t).motivo !== null;
}

/** Lectura de lo escrito en el buscador: una palabra suelta ("celular") queda como texto de la pregunta, y "sí o no"
 *  pide la lista, no un enunciado. */
export function leerBusqueda(texto: string): Lectura {
  const l = leerEnunciado(texto);
  if (llano(l.enunciado) === "si o no") return { ...l, enunciado: "", codigo: "" };
  return { ...l, enunciado: l.enunciado.charAt(0).toUpperCase() + l.enunciado.slice(1) };
}

/** La lectura con otro tipo elegido por la persona: la regla y la lista eran del tipo anterior. */
export function conTipo(lectura: Lectura, tipo: TipoLeido): Lectura {
  if (tipo === lectura.tipo) return lectura;
  return { ...lectura, tipo, celdas: tipo === "range" ? { parameters: "start=1 end=10 step=1" } : {}, regla: "", banco: null };
}

/** Escribe la pregunta en `indice`. Devuelve su código y su lista, si tiene. */
export function insertarLectura(draft: XlsformEditorWorkbook, indice: number, lectura: Lectura): { name: string; listName: string } {
  const name = lectura.codigo ? nombreLibreDe(draft, lectura.codigo) : codigoNuevo(draft, null, lectura.tipo);
  let listName = "";
  if (lectura.banco) {
    const r = agregarListas(draft, listasDeEntrada(lectura.banco, { territorio: null, paises: null }) ?? []);
    draft.choices = r.workbook.choices;
    listName = r.listas[0]?.nombre ?? "";
  } else if (lectura.tipo === "select_one" || lectura.tipo === "select_multiple") {
    listName = listaLibre(draft, `lista_${name}`);
  }
  insertRecord(draft.survey, indice, {
    type: buildType(lectura.tipo, listName),
    name,
    label: lectura.enunciado,
    hint: "", required: "", relevant: "", constraint: "", calculation: "", choice_filter: "", appearance: "",
    ...lectura.celdas,
  });
  return { name, listName };
}

/** Tipo del menú de piezas que corresponde a una clave (Likert es una selección única con su escala). */
export function conTipoDeClave(lectura: Lectura, clave: string): Lectura | null {
  if (clave === ALTA_LIKERT) return { ...conTipo(lectura, "select_one"), tipo: "select_one", banco: lectura.banco ?? "acuerdo", celdas: { appearance: "likert" } };
  return (TIPOS as readonly string[]).includes(clave) ? conTipo(lectura, clave as TipoLeido) : null;
}

const TIPOS: readonly TipoLeido[] = ["text", "integer", "decimal", "range", "date", "time", "select_one", "select_multiple", "image", "geopoint", "note"];
