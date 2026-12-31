// Las multiapiladas como las edita el panel del gráfico: uno o más bloques, y en cada bloque dos decisiones, qué es cada
// barra (una pregunta, un grupo o un público) y su lista. El plan y el motor siguen con sus cuatro modos:
//
//   una pregunta          modo "var"        vars [refs]
//   un grupo              modo "cruce"      var + cruces             (una sola pregunta; admite marcas de diferencias)
//                         modo "var_cruce"  vars [refs] + cruces     (dos preguntas o más)
//   un público            modo "var_cruce"  vars { tema: [refs] } + titulos_grupo
//   dos bloques o más     modo "multilista" bloques [cualquiera de los anteriores]
//
// Aquí está la traducción de ida y vuelta, sin React. Abrir un plan no lo cambia; se escribe solo al editar.

import { barraExtraDeTarjeta, type BarraExtra } from "../barraExtra";
import { scaleKeyOf, type ScaleVar } from "../multiApiladasScale";
import { parseVarRef } from "../useVariables";
import { claveTema, temasConClaveUnica, type TemaPublicos } from "./temasPublicos";

export type Registro = Record<string, unknown>;
export type Bloque = Registro;
export type TipoBarra = "pregunta" | "grupo" | "publico";

/** Lo que define la lectura de un bloque; cambiar de tipo escribe siempre las cinco, para no dejar restos. */
const CLAVES_DATOS = ["modo", "vars", "var", "cruces", "titulos_grupo"] as const;

export const esRegistro = (v: unknown): v is Registro => !!v && typeof v === "object" && !Array.isArray(v);

export function listaDeRefs(valor: unknown): string[] {
  if (Array.isArray(valor)) return valor.filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  if (typeof valor === "string" && valor.trim()) return [valor.trim()];
  return [];
}

const texto = (v: unknown): string => (typeof v === "string" ? v : "");

/** Los títulos por tema o por pregunta; un plan antiguo los trae como "clave=título" por línea. */
export function titulosDe(valor: unknown): Record<string, string> {
  if (typeof valor === "string") {
    return Object.fromEntries(valor.split("\n").flatMap((linea) => {
      const i = linea.indexOf("=");
      const clave = i < 0 ? "" : linea.slice(0, i).trim();
      return clave ? [[clave, linea.slice(i + 1).trim()]] : [];
    }));
  }
  if (!esRegistro(valor)) return {};
  return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, String(v ?? "")]));
}

// Temas por público ------------------------------------------------------------------------------------------------

export function temasDe(vars: unknown, titulos: unknown): TemaPublicos[] {
  if (!esRegistro(vars)) return [];
  const nombres = titulosDe(titulos);
  return Object.entries(vars).map(([key, refs], i) => ({ key, title: nombres[key] || key || `Tema ${i + 1}`, vars: listaDeRefs(refs) }));
}

export const temaNuevo = (n: number): TemaPublicos => ({ key: `tema_${n}`, title: `Tema ${n}`, vars: [] });

/** ¿El título sigue siendo el que se pone solo, o alguien lo escribió? */
export function esTituloDeFabrica(titulo: string, posicion: number): boolean {
  const t = (titulo ?? "").trim();
  return t === "" || t === `Tema ${posicion + 1}`;
}

/** Los datos de un bloque por públicos. Las claves repetidas o vacías toman la siguiente `tema_N` libre. */
export function datosDeTemas(temas: readonly TemaPublicos[]): Registro {
  const lista = temasConClaveUnica(temas);
  const clave = (t: TemaPublicos, i: number) => claveTema(t.key) || `tema_${i + 1}`;
  return {
    modo: "var_cruce",
    vars: Object.fromEntries(lista.map((t, i) => [clave(t, i), t.vars])),
    titulos_grupo: Object.fromEntries(lista.map((t, i) => [clave(t, i), t.title || clave(t, i)])),
    var: null,
    cruces: null,
  };
}

// Un bloque --------------------------------------------------------------------------------------------------------

export function tipoDeBloque(b: Readonly<Registro>): TipoBarra {
  if (b.modo === "cruce") return "grupo";
  if (b.modo === "var_cruce") return esRegistro(b.vars) ? "publico" : "grupo";
  return "pregunta";
}

/** Las preguntas de un bloque, en su orden, sea cual sea su tipo. */
export function preguntasDeBloque(b: Readonly<Registro>): string[] {
  if (b.modo === "cruce") return listaDeRefs(b.var);
  if (esRegistro(b.vars)) return Object.values(b.vars).flatMap(listaDeRefs);
  return listaDeRefs(b.vars);
}

export const grupoDeBloque = (b: Readonly<Registro>): string => listaDeRefs(b.cruces)[0] ?? "";

/** Un bloque por preguntas. */
export const datosDePreguntas = (refs: readonly string[]): Registro =>
  ({ modo: "var", vars: [...refs], var: null, cruces: null, titulos_grupo: null });

/** Un bloque por grupos: con una pregunta es "cruce" (el único que admite marcas de diferencias); con más, "var_cruce". */
export function datosDeGrupo(refs: readonly string[], grupo: string, titulos: Readonly<Record<string, string>> = {}): Registro {
  if (refs.length <= 1) return { modo: "cruce", vars: null, var: refs[0] ?? "", cruces: grupo, titulos_grupo: null };
  const propios = Object.fromEntries(refs.flatMap((r) => (titulos[r] ? [[r, titulos[r]]] : [])));
  return { modo: "var_cruce", vars: [...refs], var: null, cruces: grupo, titulos_grupo: Object.keys(propios).length ? propios : null };
}

/**
 * Temas a partir de una lista de preguntas: uno por código, con la pregunta de cada público. Una referencia sin base se
 * lee en `base` (la activa del informe).
 */
export function temasDesdePreguntas(refs: readonly string[], base: string | null, rotulo: (ref: string) => string): TemaPublicos[] {
  const porCodigo = new Map<string, TemaPublicos>();
  for (const ref of refs) {
    const { source, name } = parseVarRef(ref);
    if (!name) continue;
    const completa = source || !base ? ref : `${base}$${name}`;
    const tema = porCodigo.get(name);
    if (tema) porCodigo.set(name, { ...tema, vars: [...tema.vars, completa] });
    else porCodigo.set(name, { key: `tema_${porCodigo.size + 1}`, title: rotulo(ref), vars: [completa] });
  }
  return [...porCodigo.values()];
}

export type ContextoTipo = {
  /** La base con que se lee una referencia sin prefijo. */
  base: string | null;
  rotulo: (ref: string) => string;
  /** Lo que ese bloque tenía la última vez que fue del tipo pedido (memoriaLecturas.ts). */
  previo?: Readonly<Registro> | null;
};

/**
 * El mismo bloque con otro tipo de barra. Las preguntas pasan siempre enteras: antes, ir a "Una pregunta por grupos"
 * dejaba una sola de las elegidas. El grupo, los títulos y los temas vuelven de la última vez.
 */
export function conTipo(b: Readonly<Registro>, tipo: TipoBarra, { base, rotulo, previo }: ContextoTipo): Registro {
  const actual = tipoDeBloque(b);
  if (tipo === actual) return Object.fromEntries(CLAVES_DATOS.map((k) => [k, b[k] ?? null]));
  const refs = preguntasDeBloque(b);
  if (tipo === "publico") {
    const guardados = previo ? temasDe(previo.vars, previo.titulos_grupo).filter((t) => t.vars.length) : [];
    if (guardados.length) return datosDeTemas(guardados);
    const temas = temasDesdePreguntas(refs, base, rotulo);
    return datosDeTemas(temas.length ? temas : [temaNuevo(1)]);
  }
  // Volver de los públicos devuelve la lista que había; entre pregunta y grupo la lista es la misma y manda la actual.
  const lista = actual === "publico" && previo ? preguntasDeBloque(previo) : refs;
  const preguntas = lista.length ? lista : refs;
  if (tipo === "pregunta") return datosDePreguntas(preguntas);
  return datosDeGrupo(preguntas, previo ? grupoDeBloque(previo) : "", titulosDe(previo?.titulos_grupo));
}

/** Sin los nulos: un bloque nuevo guarda solo lo que declara. */
const sinNulos = (r: Registro): Registro => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && v !== undefined));

// El gráfico entero ------------------------------------------------------------------------------------------------

export const esMultilista = (args: Readonly<Registro>): boolean => args.modo === "multilista";

/** Los bloques del gráfico. Un gráfico de un solo modo es un bloque; uno sin nada, un bloque vacío de preguntas. */
export function bloquesDe(args: Readonly<Registro>): Bloque[] {
  if (!esMultilista(args)) {
    const datos = Object.fromEntries(CLAVES_DATOS.flatMap((k) => (args[k] === undefined || args[k] === null ? [] : [[k, args[k]]])));
    return [typeof datos.modo === "string" ? datos : { ...datos, modo: "var", vars: listaDeRefs(args.vars) }];
  }
  const bloques = Array.isArray(args.bloques) ? args.bloques.filter(esRegistro) : [];
  return bloques.length ? bloques : [{ modo: "var", vars: [] }];
}

/** Las categorías de los boxes que declara un registro. */
function etiquetasDeBox(r: Readonly<Registro>): Registro {
  return Object.fromEntries((["top2box_labels", "bottom2box_labels"] as const).flatMap((k) => {
    const v = listaDeRefs(r[k]);
    return v.length ? [[k, v]] : [];
  }));
}

/**
 * El bloque único, listo para vivir junto a otros: suma la columna de Top Two Box que el gráfico mostraba (la suya o la
 * del estilo del informe, `efectiva`), porque un bloque que no la declara sale sin ella.
 */
export function bloqueParaLista(args: Readonly<Registro>, efectiva?: BarraExtra): Bloque {
  const [bloque] = bloquesDe(args);
  const barra = barraExtraDeTarjeta(args) ?? (efectiva === false ? undefined : efectiva);
  return {
    ...bloque,
    ...(barra === undefined ? {} : { barra_extra: barra === false ? false : [...barra] }),
    ...etiquetasDeBox(args),
  };
}

const VACIAR_DATOS: Registro = { vars: null, var: null, cruces: null, titulos_grupo: null };

/** ¿El bloque lleva algo que solo existe dentro de una lista (título, subtítulo o altura)? */
const tieneMarcoPropio = (b: Readonly<Registro>): boolean =>
  !!texto(b.titulo).trim() || !!texto(b.subtitulo).trim() || typeof b.altura_rel === "number";

/**
 * Lo que se guarda para esos bloques. Con dos o más es una lista. Uno solo vuelve al modo simple, salvo que tenga título,
 * subtítulo o altura, que el modo simple no sabe dibujar: así quitar un bloque no borra lo escrito en el otro.
 */
export function argsConBloques(bloques: readonly Bloque[]): Registro {
  if (bloques.length > 1 || (bloques.length === 1 && tieneMarcoPropio(bloques[0]))) {
    return { ...VACIAR_DATOS, modo: "multilista", bloques: bloques.map((b) => sinNulos({ ...b })) };
  }
  const b = bloques[0] ?? { modo: "var", vars: [] };
  const datos = Object.fromEntries(CLAVES_DATOS.map((k) => [k, b[k] ?? null]));
  return {
    ...datos,
    bloques: null,
    ...(b.barra_extra === undefined || b.barra_extra === null ? {} : { barra_extra: b.barra_extra }),
    ...etiquetasDeBox(b),
    ...(esRegistro(b.overrides) ? { overrides: b.overrides } : {}),
  };
}

export const bloqueVacio = (): Bloque => ({ modo: "var", vars: [] });

/** ¿El bloque tiene ya algo elegido? */
export const tieneContenido = (b: Readonly<Registro>): boolean => preguntasDeBloque(b).length > 0 || !!grupoDeBloque(b);

// Escalas ----------------------------------------------------------------------------------------------------------

/** Las preguntas cuya escala no es la de la primera del bloque. En un bloque por una sola pregunta no hay qué comparar. */
export function preguntasDeOtraEscala(b: Readonly<Registro>, resolver: (ref: string) => ScaleVar | undefined): string[] {
  if (b.modo === "cruce") return [];
  const refs = preguntasDeBloque(b);
  const ancla = refs.map((r) => scaleKeyOf(resolver(r))).find(Boolean);
  if (!ancla) return [];
  return refs.filter((r) => { const k = scaleKeyOf(resolver(r)); return !!k && k !== ancla; });
}

/**
 * El bloque partido por escala, en el orden en que aparecen: un bloque por escala. `null` si no hay nada que partir o no
 * se puede: un bloque por grupos no convive con otros (demasiado desagregado) y un tema que mezcla escalas entre sus
 * públicos hay que corregirlo eligiendo otra pregunta.
 */
export function separarPorEscala(b: Readonly<Registro>, resolver: (ref: string) => ScaleVar | undefined): Bloque[] | null {
  const tipo = tipoDeBloque(b);
  if (tipo === "grupo" || !preguntasDeOtraEscala(b, resolver).length) return null;
  const clave = (r: string) => scaleKeyOf(resolver(r));
  const agrupar = <T,>(items: readonly T[], claveDe: (t: T) => string): T[][] => {
    const grupos = new Map<string, T[]>();
    let ultima = "";
    for (const it of items) {
      const k = claveDe(it) || ultima;   // sin escala detectada sigue con la anterior
      ultima = k;
      grupos.set(k, [...(grupos.get(k) ?? []), it]);
    }
    return [...grupos.values()];
  };
  if (tipo === "pregunta") {
    return agrupar(preguntasDeBloque(b), clave).map((refs, i) => ({ ...(i === 0 ? b : {}), modo: "var", vars: refs }));
  }
  const temas = temasDe(b.vars, b.titulos_grupo);
  if (temas.some((t) => new Set(t.vars.map(clave).filter(Boolean)).size > 1)) return null;
  const partes = agrupar(temas, (t) => t.vars.map(clave).find(Boolean) ?? "");
  return partes.length < 2 ? null : partes.map((t, i) => ({ ...(i === 0 ? b : {}), ...sinNulos(datosDeTemas(t)) }));
}
