/**
 * Las preguntas con que la sala del tablero publicado nombra y ofrece lo que se puede hacer (`ContextoEnVivo.preguntas`),
 * leídas del paquete: los filtros declarados con sus categorías (`indice.resumen.categorias`), las preguntas de comparar
 * que guardó alguna escena con sus grupos (`categorias_de_comparar`) y la pregunta de cada gráfico de las páginas (solo
 * para nombrarlo al traerlo; no sirve de corte si no es un filtro declarado). Ninguna cifra sale de aquí.
 *
 * Archivo puro: lo prueba `vivoDelPaquete.test.ts`.
 */

import { tituloCompletoDelBloque } from "../features/dashboard/tablero/bloques/BloqueMarco";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../features/dashboard/tablero/modelo/bases";
import type { ContextoEnVivo, PreguntaEnVivo } from "../features/dashboard/tablero/modelo/consultasEnVivo";
import { esEnunciado, rotuloCorto } from "../features/dashboard/tablero/modelo/rotulos";
import type { Bloque, IndiceDelPaquete, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import type { CatalogoDelPaquete } from "./catalogoDelPaquete";

type Opcion = { codigo: string; etiqueta: string };

/** El nombre corto de un bloque de una página, como lo nombra la app al presentar (`tituloCortoDelBloque`). */
export function nombreDelBloque(t: Tablero, b: Bloque, pagina: Pagina): string {
  const rotulos = rotulosDelBloque(t, pagina, b);
  const { titulo } = tituloCompletoDelBloque(b, rotulos);
  if (!esEnunciado(titulo)) return titulo;
  const variables = b.consulta?.variables ?? [];
  if (variables.length === 1) return rotulos[variables[0]] ?? rotuloCorto(titulo);
  return pagina.nombre.trim() || rotuloCorto(titulo);
}

/** El título entero de un bloque (el enunciado sin recortar), para distinguir dos que se nombran igual. */
export const tituloEnteroDelBloque = (t: Tablero, b: Bloque, pagina: Pagina): string => tituloCompletoDelBloque(b, rotulosDelBloque(t, pagina, b)).titulo;

export function preguntasDelPaquete(t: Tablero, indice: IndiceDelPaquete | null, catalogo: CatalogoDelPaquete, enunciados: Readonly<Record<string, string>>, activa: string | null): Map<string, PreguntaEnVivo> {
  const out = new Map<string, PreguntaEnVivo>();
  const poner = (variable: string, opciones: Opcion[], corte: boolean) => {
    const previa = out.get(variable);
    if (previa) {
      const vistas = new Set(previa.opciones.map((o) => o.codigo));
      out.set(variable, { ...previa, corte: previa.corte || corte, opciones: [...previa.opciones, ...opciones.filter((o) => !vistas.has(o.codigo))] });
      return;
    }
    const enunciado = (enunciados[variable] ?? "").trim();
    const propio = rotuloPropioDelFiltro(t, variable, activa);
    out.set(variable, { variable, nombre: propio || (enunciado ? rotuloCorto(enunciado) : "") || variable, propio: !!propio, enunciado, tipo: "unica", opciones, corte });
  };
  const declaradas = new Set(t.cortes.variables);
  for (const c of indice?.resumen.categorias ?? []) {
    if (declaradas.has(c.variable)) poner(c.variable, c.categorias.map((x) => ({ codigo: x.codigo, etiqueta: (x.etiqueta ?? "").trim() || x.codigo })), true);
  }
  for (const e of Object.values(catalogo.escenas)) {
    for (const g of e.grupos ?? []) poner(g.comparar, g.categorias.map((x) => ({ codigo: x.codigo, etiqueta: (x.etiqueta ?? "").trim() || x.codigo })), true);
  }
  for (const p of t.paginas) {
    for (const b of p.bloques) {
      const v = b.consulta?.variables[0];
      if (v && !out.has(v)) poner(v, [], false);
    }
  }
  return out;
}

/** El nombre corto de un bloque o de un gráfico propio en la sala, como `ContextoEnVivo.nombreDe` de la app. */
export function nombreDeEnLaSala(t: Tablero, preguntas: ReadonlyMap<string, PreguntaEnVivo>, activa: string | null): ContextoEnVivo["nombreDe"] {
  return (b, pagina) => {
    if (pagina) return nombreDelBloque(t, b, pagina);
    const v = b.consulta?.variables[0];
    const propio = typeof b.aspecto.titulo === "string" ? b.aspecto.titulo : "";
    return (v ? (rotuloPropioDelFiltro(t, v, activa) ?? preguntas.get(v)?.nombre) : null) ?? propio;
  };
}
