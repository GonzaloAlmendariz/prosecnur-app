/**
 * Láminas de partida (prototipo aprobado, `laminas.js`:
 * `L.completar`, `L.titularDe`, `L.LISTOS`; capturas `22-v14-rec-listos`,
 * `22-v16-rec-listos`).
 *
 * - `completarPaso` elige, sin pisar lo que ya calza, el bloque que una maqueta
 *   necesita: el de la misma página si hay uno, si no el primero del tablero (X5: cada
 *   maqueta toma un bloque de su clase, nunca todas el mismo mapa).
 * - `titularDePartida` es el titular que se propone y luego se edita.
 *
 * Los recorridos listos con nombre (Resumen ejecutivo, Hallazgos clave, Informe al cliente, Territorio y Resultados
 * por sección) se retiraron (decisión R1 del 19-12): un recorrido nace en blanco, con su portada, y el analista
 * lo arma escena por escena.
 *
 * Archivo puro: lo prueba `laminasDePartida.test.ts`.
 */

import { tituloCompletoDelBloque } from "../bloques/BloqueMarco";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { bloquesParaFuente, buscarBloque, encaja, MAQUETAS_DE_LAMINA, type BloqueDelTablero, type FuenteDeMaqueta } from "../modelo/maquetas";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { esEnunciado, titularDeEnunciado } from "../modelo/rotulos";
import type { Bloque, Filtro, FuenteDelTablero, Maqueta, Paso, Recorrido, Tablero, RotulosDeBase } from "../modelo/tipos";
import { rotulosDelBloque } from "../modelo/bases";

/** Lo que el editor sabe de la base para proponer: las categorías de cada filtro, por código. */
export type DatosParaProponer = {
  /** Códigos de las categorías de un filtro declarado, con casos, en orden. */
  categorias: (variable: string) => readonly { codigo: string; etiqueta: string }[];
  /** Sección del cuestionario de una pregunta, para agrupar por sección. */
  seccion: (variable: string) => string | null;
  /** Enunciado de la pregunta en el instrumento: un titular nunca muestra el nombre de la columna. */
  enunciado?: (variable: string) => string | undefined;
};

export function datosDeLaFuente(fuente: FuenteDelTablero | null): DatosParaProponer {
  const porVariable = new Map((fuente?.variables ?? []).map((v) => [v.variable, v]));
  return {
    categorias: (variable) =>
      (porVariable.get(variable)?.categorias ?? [])
        .filter((c) => c.n > 0 && !c.menos_del_minimo)
        .map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo })),
    seccion: (variable) => porVariable.get(variable)?.seccion_raiz?.etiqueta ?? null,
    enunciado: (variable) => porVariable.get(variable)?.etiqueta?.trim() || undefined,
  };
}

const categoriaDe = (datos: DatosParaProponer, f: Filtro) => datos.categorias(f.variable).find((c) => c.codigo === f.codigo)?.etiqueta ?? f.codigo;

/** Dos categorías del primer filtro declarado que tenga dos o más con casos, para comparar. */
export function dosCategorias(t: Pick<Tablero, "cortes">, datos: DatosParaProponer, bloque?: Bloque): [Filtro, Filtro] | null {
  const propias = new Set(bloque?.consulta?.variables ?? []);
  for (const variable of t.cortes.variables) {
    if (propias.has(variable)) continue;
    const cats = datos.categorias(variable);
    if (cats.length >= 2) return [{ variable, codigo: cats[0].codigo }, { variable, codigo: cats[1].codigo }];
  }
  return null;
}

/**
 * Orden de preferencia de los bloques que calzan con una fuente (menor primero): una Cifra
 * grande prefiere una proporción de una fila de cifras o de un hallazgo antes que el conteo de
 * casos, y un Hallazgo prefiere un bloque Hallazgo (que trae su frase) antes que una cifra.
 */
function preferencia(fuente: FuenteDeMaqueta, b: Bloque): number {
  if (fuente === "hallazgo") return b.tipo === "hallazgo" ? 0 : 1;
  if (fuente !== "cifra") return 0;
  if (b.tipo === "fila_cifras") return b.consulta?.items.some((it) => it.medida !== "conteo") ? 0 : 3;
  if (b.tipo === "hallazgo") return 1;
  if (b.tipo === "cifra") return b.consulta?.medida === "conteo" ? 4 : 2;
  return 2;
}

/**
 * Completa lo que la maqueta necesita. Una lámina cuya fuente ya calza no cambia; una
 * comparación sin lados arranca con dos categorías del primer filtro, o con dos bloques
 * si el tablero no declara filtros.
 */
export function completarPaso(t: Pick<Tablero, "paginas" | "cortes">, paso: Paso, datos: DatosParaProponer): Paso {
  const entrada = MAQUETAS_DE_LAMINA[paso.maqueta];
  let p = paso;
  const actual = buscarBloque(t, p.foco);
  if (entrada.fuente && !(actual && encaja(entrada.fuente, actual.bloque))) {
    const fuente = entrada.fuente;
    const opciones = bloquesParaFuente(t, fuente);
    const lista = [...opciones].sort((a, b) => preferencia(fuente, a.bloque) - preferencia(fuente, b.bloque));
    const elegido = lista.find((x) => x.pagina.id === p.pagina) ?? lista[0];
    p = elegido ? { ...p, foco: elegido.bloque.id, pagina: elegido.pagina.id, item: null } : { ...p, foco: null };
  }
  if (!entrada.fuente) p = { ...p, foco: p.maqueta === "separador" ? p.foco : null, foco_b: null, item: null };
  const x = buscarBloque(t, p.foco);
  if (x) p = { ...p, pagina: x.pagina.id };
  if (p.maqueta === "cifra" && x?.bloque.tipo === "fila_cifras") {
    const items = x.bloque.consulta?.items ?? [];
    if (!items.some((it) => it.id === p.item)) p = { ...p, item: (items.find((it) => it.medida !== "conteo") ?? items[0])?.id ?? null };
  } else if (p.item !== null) {
    p = { ...p, item: null };
  }
  if (p.maqueta === "comparacion" && x) {
    if (!p.comparar) p = { ...p, comparar: "filtros" };
    if (p.comparar === "filtros" && !p.filtro_a.length && !p.filtro_b.length) {
      const dos = dosCategorias(t, datos, x.bloque);
      if (dos) p = { ...p, filtro_a: [dos[0]], filtro_b: [dos[1]], filtro: p.filtro.filter((f) => f.variable !== dos[0].variable) };
      else p = { ...p, comparar: "graficos" };
    }
    if (p.comparar === "graficos" && !(p.foco_b && buscarBloque(t, p.foco_b))) {
      const otro = bloquesParaFuente(t, "grafico").find((y) => y.bloque.id !== x.bloque.id);
      p = { ...p, foco_b: otro?.bloque.id ?? null };
    }
  }
  if (!p.pagina && t.paginas[0]) p = { ...p, pagina: t.paginas[0].id };
  return p;
}

/**
 * Nombre corto de un bloque para un titular: su título si es un rótulo; si el título es el
 * enunciado de la pregunta (lo que pone la plantilla), el rótulo corto de una pregunta sola o,
 * en un bloque de varias preguntas, el nombre de su página. Un titular no copia la consigna
 * entera del cuestionario.
 */
export function tituloCortoDelBloque(x: BloqueDelTablero, rotulos: RotulosDeBase): string {
  const { titulo } = tituloCompletoDelBloque(x.bloque, rotulos);
  if (!esEnunciado(titulo)) return titulo;
  const variables = x.bloque.consulta?.variables ?? [];
  if (variables.length === 1) return rotulos[variables[0]] ?? titularDeEnunciado(titulo);
  return x.pagina.nombre.trim() || titularDeEnunciado(titulo);
}

/** Titular que se propone para la lámina; el analista lo edita. */
export function titularDePartida(t: Tablero, paso: Paso, datos: DatosParaProponer): string {
  const x = buscarBloque(t, paso.foco);
  const rotulos = x ? rotulosDelBloque(t, x.pagina, x.bloque) : {};
  const titulo = x ? tituloCortoDelBloque(x, rotulos) : "";
  const cats = paso.filtro.map((f) => categoriaDe(datos, f));
  switch (paso.maqueta) {
    case "portada":
      return t.identidad.titulo;
    case "separador":
      return x?.pagina.nombre ?? t.paginas.find((pg) => pg.id === paso.pagina)?.nombre ?? "Sección";
    case "cierre":
      return "Ficha técnica";
    case "metodologia":
      return "Metodología";
    case "texto":
    case "imagen":
      return "";
    case "cita":
      return x?.pagina.nombre ?? "";
    case "cifra": {
      // La cifra de una fila de cifras se titula con su propio rótulo, no con el de la fila.
      const item = x?.bloque.tipo === "fila_cifras" ? x.bloque.consulta?.items.find((it) => it.id === paso.item) : undefined;
      const rotulo = x && item ? rotuloDeItem(x.bloque, item, null, rotulos, datos.enunciado) : titulo;
      // Ni la consigna entera ni el nombre de la columna: el rótulo corto, o el título del bloque.
      const base = item && item.variables.includes(rotulo) ? titulo : esEnunciado(rotulo) ? titularDeEnunciado(rotulo) : rotulo;
      return x ? `${base}${cats.length ? `: ${cats.join(" y ")}` : ""}` : "";
    }
    case "comparacion": {
      if (!x) return "";
      if (paso.comparar === "graficos") return titulo;
      const a = paso.filtro_a[0];
      const b = paso.filtro_b[0];
      if (a && b) return `${titulo}: ${categoriaDe(datos, a)} y ${categoriaDe(datos, b)}`;
      if (b) return `${titulo}: ${categoriaDe(datos, b)} frente al total`;
      return titulo;
    }
    default:
      return x ? `${titulo}${cats.length ? `: ${cats.join(" y ")}` : ""}` : "";
  }
}

const APERTURA_Y_TEXTO: ReadonlySet<Maqueta> = new Set(["portada", "separador", "cierre", "texto", "imagen", "metodologia"]);

/**
 * Lo que una lámina de Texto propone al nacer (prototipo, `puntosDe`): el nombre del recorrido
 * como titular y, como puntos, los titulares de las láminas que la siguen. Una lámina de texto
 * vacía no se ve en la galería ni dice nada al presentar.
 */
export function textoDePartida(recorrido: Pick<Recorrido, "nombre" | "pasos">, despuesDe: string | null): Pick<Paso, "titular" | "puntos"> {
  const i = despuesDe ? recorrido.pasos.findIndex((p) => p.id === despuesDe) : -1;
  const puntos = recorrido.pasos
    .slice(i + 1)
    .filter((p) => !APERTURA_Y_TEXTO.has(p.maqueta) && p.titular.trim())
    .slice(0, 3)
    .map((p) => p.titular.trim());
  return { titular: recorrido.nombre.trim(), puntos };
}

/** Una lámina nueva de la maqueta, completa y con su titular de partida. */
export function laminaDePartida(
  t: Tablero,
  maqueta: Maqueta,
  datos: DatosParaProponer,
  base: Partial<Omit<Paso, "id" | "maqueta">> = {},
  id = "",
): Paso {
  const completo = completarPaso(t, pasoNuevo(id, maqueta, { pagina: t.paginas[0]?.id ?? null, ...base }), datos);
  return completo.titular ? completo : { ...completo, titular: titularDePartida(t, completo, datos) };
}
