/**
 * Recorridos en el visor publicado (ADR 0151, etapa E7): qué recorridos se ofrecen, cómo
 * se escriben en la dirección del visor y qué necesita cada escena del paquete.
 *
 * Dirección: el visor guarda la página y el filtro (`?pagina=p1&filtro=E2_sex:1`); un
 * recorrido abierto suma `recorrido=<id>` y `escena=<id de la escena>`, y la presentación,
 * `presentar=1`. `lamina=` se lee como alias de `escena=` (enlaces guardados antes de las
 * escenas) y nunca se escribe. Un enlace con un recorrido o una escena que ya no están abre
 * el primero que haya, o el tablero si no hay ninguno.
 *
 * La nota del expositor no viaja en el paquete (R la quita al armarlo) y el visor no la
 * ofrece aunque un paquete anterior la trajera.
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components`.
 */

import type { CargaDeBloque, EtiquetasDeCategorias } from "../features/dashboard/tablero/modelo/contratoVista";
import { etiquetasDeCategorias } from "../features/dashboard/tablero/modelo/contratoVista";
import type { Bloque, IndiceDelPaquete, Pagina, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { recorridosConEscenas } from "../features/dashboard/tablero/envoltura/recorridos";

/** Recorrido abierto en el visor: su id, la escena (id del paso) y si se presenta. */
export type DireccionDelRecorrido = { recorrido: string; escena: string | null; presentar: boolean };

/** El recorrido de la dirección del visor, o `null` si no hay uno abierto. */
export function leerRecorridoDeDireccion(busqueda: string): DireccionDelRecorrido | null {
  const q = new URLSearchParams(busqueda);
  const recorrido = q.get("recorrido")?.trim();
  if (!recorrido) return null;
  // `lamina` es el nombre anterior de `escena`: se lee, no se escribe.
  const escena = q.get("escena")?.trim() || q.get("lamina")?.trim() || null;
  return { recorrido, escena, presentar: q.get("presentar") === "1" };
}

/** Suma el recorrido abierto a los parámetros de la dirección. */
export function escribirRecorridoEnDireccion(q: URLSearchParams, r: DireccionDelRecorrido | null): void {
  if (!r) return;
  q.set("recorrido", r.recorrido);
  if (r.escena) q.set("escena", r.escena);
  if (r.presentar) q.set("presentar", "1");
}

/** Recorridos que el lector puede abrir: los que tienen al menos una escena, en el orden del documento. */
export function recorridosDelVisor(tablero: Pick<Tablero, "recorridos">): Recorrido[] {
  return recorridosConEscenas(tablero);
}

/**
 * El recorrido y la escena de la dirección, ya resueltos contra el documento: un recorrido que no está abre el
 * primero; una escena que no está, la primera del recorrido. `null` si el paquete no trae recorridos.
 */
export function resolverRecorrido(tablero: Pick<Tablero, "recorridos">, dir: DireccionDelRecorrido): { recorrido: Recorrido; indice: number; direccion: DireccionDelRecorrido } | null {
  const lista = recorridosDelVisor(tablero);
  const recorrido = lista.find((r) => r.id === dir.recorrido) ?? lista[0];
  if (!recorrido) return null;
  const indice = Math.max(0, recorrido.pasos.findIndex((p) => p.id === dir.escena));
  return { recorrido, indice, direccion: { recorrido: recorrido.id, escena: recorrido.pasos[indice].id, presentar: dir.presentar } };
}

// El nombre y la cuenta de escenas los dice la envoltura que comparten la app y el visor.
export { nombreDelRecorrido, textoDeEscenas } from "../features/dashboard/tablero/envoltura/recorridos";

/** El bloque Ficha técnica del tablero, con su página: su resultado viaja en `todos.json` de esa página. */
export function fichaDelTablero(tablero: Pick<Tablero, "paginas">): { pagina: Pagina; bloque: Bloque } | null {
  for (const pagina of tablero.paginas) {
    const bloque = pagina.bloques.find((b) => b.tipo === "ficha_tecnica");
    if (bloque) return { pagina, bloque };
  }
  return null;
}

/**
 * La ficha técnica de las láminas de cierre y metodología en un paquete anterior a `ficha.json` (contrato E3,
 * 16.1) cuyo tablero no tiene un bloque Ficha técnica: ese paquete solo la publicaba en la página que la muestra.
 */
export const FICHA_FUERA_DEL_PAQUETE: CargaDeBloque = {
  estado: "error",
  mensaje: "El tablero publicado no trae la ficha técnica: ninguna de sus páginas la muestra.",
};

/** Rótulo de cada categoría de los filtros declarados, tal como los publica el índice. */
export function etiquetasDelIndice(indice: IndiceDelPaquete | null): EtiquetasDeCategorias {
  return etiquetasDeCategorias(indice?.resumen.categorias ?? []);
}

/**
 * Enunciado de cada pregunta que publica el índice (la lámina lo repite junto a una cifra). Primero los filtros
 * declarados (`resumen.categorias`) y, para una pregunta que no es filtro, la etiqueta de `listas` de la base
 * indicada (o de una entrada sin base, en un paquete anterior a las varias bases).
 */
export function enunciadosDelIndice(indice: IndiceDelPaquete | null, base: string | null = null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of indice?.listas ?? []) {
    if (l.base_datos !== null && l.base_datos !== undefined && base !== null && l.base_datos !== base) continue;
    const e = l.etiqueta?.trim();
    if (e && out[l.variable] === undefined) out[l.variable] = e;
  }
  for (const c of indice?.resumen.categorias ?? []) {
    const e = c.etiqueta?.trim();
    if (e) out[c.variable] = e;
  }
  return out;
}

/** Aviso de una escena que cita un bloque que el paquete no trae (el visor dibuja escenas, `escenas/Escenario`). */
export const AVISO_BLOQUE_FUERA_DEL_PAQUETE = {
  titulo: "Bloque no publicado",
  detalle: "La escena muestra un bloque que el paquete del tablero no trae.",
} as const;

/** Aviso del lugar de un bloque en una escena que se publicó sin uno. */
export const AVISO_LAMINA_SIN_BLOQUE = {
  titulo: "Escena sin bloque",
  detalle: "El recorrido se publicó sin un bloque en esta escena.",
} as const;

/** Clave de una lámina en el tablero: los ids de paso son únicos dentro de su recorrido. */
export const claveDeLamina = (recorrido: string, paso: string): string => `${recorrido}/${paso}`;

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const texto = (x: unknown): string | null => {
  const v = Array.isArray(x) && x.length === 1 ? x[0] : x;
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

/**
 * `tablero.json` tal como viene, con las láminas que citan una página, un bloque o un ítem que el paquete no
 * trae sueltas de esa referencia, y la lista de esas láminas. El documento de la app no admite una referencia
 * rota (`normalizarTablero` falla y el tablero no abriría); el visor abre el tablero igual y cada una de esas
 * láminas dice en el lugar del bloque que el paquete no lo trae. R no arma un paquete así (`.tablero_recorridos_exigir`):
 * esto cubre un paquete editado a mano o de una versión anterior.
 */
/**
 * Una escena que cita una página o un bloque que el paquete no trae (ni entre las páginas ni entre los
 * gráficos propios de su recorrido) queda sin bloques: la vista general de su página si la página está y,
 * si no, una escena de texto. Conserva sus textos y los elementos que no se anclan en un bloque.
 */
function escenaSinAusentes(
  paso: Record<string, unknown>,
  encuadre: Record<string, unknown>,
  paginas: ReadonlySet<string>,
  bloques: ReadonlyMap<string, { pagina: string | null; items: Set<string> }>,
  propios: ReadonlySet<string>,
): Record<string, unknown> {
  const pagina = texto(encuadre.pagina);
  const paginaFalta = pagina !== null && !paginas.has(pagina);
  const entradaFalta = lista(encuadre.bloques).some((e) => {
    if (!esObjeto(e)) return true;
    const b = texto(e.bloque);
    if (b === null) return true;
    if (propios.has(b)) return false;
    const info = bloques.get(b);
    const item = texto(e.item);
    return !info || paginaFalta || info.pagina !== pagina || (item !== null && !info.items.has(item));
  });
  if (!paginaFalta && !entradaFalta) return paso;
  const libres = lista(paso.elementos).filter((el) => esObjeto(el) && el.tipo !== "cifra" && el.tipo !== "anotacion");
  const conPagina = pagina !== null && !paginaFalta;
  const clase = texto(paso.clase);
  if (clase !== null) return { ...paso, encuadre: { ...encuadre, pagina: null } };
  return {
    ...paso,
    clase: conPagina ? null : "texto",
    composicion: conPagina ? "pagina" : null,
    division: null,
    encuadre: { pagina: conPagina ? pagina : null, bloques: [], principal: null },
    elementos: libres,
  };
}

/**
 * La escena sin una tarjeta de diferencias que no se puede leer: su gráfico no viaja o no es una entrada de su encuadre
 * (contrato E3, 21.5). Corre después de `escenaSinAusentes`, que puede haber dejado la escena sin bloques.
 */
function escenaSinTarjetaAusente(paso: Record<string, unknown>): Record<string, unknown> {
  const estado = esObjeto(paso.estado) ? paso.estado : null;
  const d = estado && esObjeto(estado.diferencias) ? estado.diferencias : null;
  if (!estado || !d) return paso;
  const bloque = texto(d.bloque);
  const lado = texto(d.lado);
  const entradas = lista(esObjeto(paso.encuadre) ? paso.encuadre.bloques : []);
  const esta = texto(paso.clase) === null && entradas.some((e) => esObjeto(e) && texto(e.bloque) === bloque && texto(e.lado) === lado);
  return esta ? paso : { ...paso, estado: { ...estado, diferencias: null } };
}

/**
 * ¿El paquete se armó antes de la tanda 8 (contrato comparar-guardar-publicar)? El motor escribe desde entonces
 * `comparar_forma` y `comparar_grupos` en cada entrada del encuadre, aunque sea en `null`. Si alguna escena compara y
 * ninguna entrada trae esas claves, el paquete solo publicó el cruce de la regla de entonces: se dibuja como se dibujaba.
 */
export function esPaqueteAnteriorALaTanda8(crudo: unknown): boolean {
  if (!esObjeto(crudo)) return false;
  let compara = false;
  for (const r of lista(crudo.recorridos)) {
    for (const p of esObjeto(r) ? lista(r.pasos) : []) {
      if (!esObjeto(p) || !esObjeto(p.encuadre)) continue;
      if (esObjeto(p.estado) && texto(p.estado.comparar) !== null) compara = true;
      if (lista(p.encuadre.bloques).some((e) => esObjeto(e) && ("comparar_forma" in e || "comparar_grupos" in e))) return false;
    }
  }
  return compara;
}

export function soltarReferenciasAusentes(crudo: unknown): { crudo: unknown; ausentes: Set<string> } {
  const ausentes = new Set<string>();
  if (!esObjeto(crudo) || !Array.isArray(crudo.recorridos)) return { crudo, ausentes };
  const paginas = new Set<string>();
  const bloques = new Map<string, { pagina: string | null; items: Set<string> }>();
  for (const p of lista(crudo.paginas)) {
    if (!esObjeto(p)) continue;
    const pid = texto(p.id);
    if (pid) paginas.add(pid);
    for (const b of lista(p.bloques)) {
      if (!esObjeto(b)) continue;
      const bid = texto(b.id);
      const items = new Set(lista(esObjeto(b.consulta) ? b.consulta.items : []).map((it) => (esObjeto(it) ? texto(it.id) : null)).filter((v): v is string => v !== null));
      if (bid) bloques.set(bid, { pagina: pid, items });
    }
  }
  const recorridos = crudo.recorridos.map((r) => {
    if (!esObjeto(r) || !Array.isArray(r.pasos)) return r;
    const rid = texto(r.id) ?? "";
    const propios = new Set(lista(r.graficos).map((g) => (esObjeto(g) ? texto(g.id) : null)).filter((v): v is string => v !== null));
    const pasos = r.pasos.map((paso) => {
      if (!esObjeto(paso)) return paso;
      if (esObjeto(paso.encuadre)) {
        const suelta = escenaSinAusentes(paso, paso.encuadre, paginas, bloques, propios);
        const d = esObjeto(paso.estado) && esObjeto(paso.estado.diferencias) ? paso.estado.diferencias : null;
        const suyo = d ? texto(d.bloque) : null;
        const noViaja = d !== null && (suyo === null || (!propios.has(suyo) && !bloques.has(suyo)));
        if (suelta !== paso || noViaja) ausentes.add(claveDeLamina(rid, texto(paso.id) ?? ""));
        return escenaSinTarjetaAusente(suelta);
      }
      const pagina = texto(paso.pagina);
      const foco = texto(paso.foco);
      const focoB = texto(paso.foco_b);
      const item = texto(paso.item);
      const paginaFalta = pagina !== null && !paginas.has(pagina);
      const enOtra = (b: string | null) => b !== null && (!bloques.has(b) || (pagina !== null && !paginaFalta && bloques.get(b)?.pagina !== pagina));
      const focoFalta = enOtra(foco);
      const focoBFalta = enOtra(focoB);
      const itemFalta = item !== null && (foco === null || focoFalta || !bloques.get(foco)?.items.has(item));
      if (!paginaFalta && !focoFalta && !focoBFalta && !itemFalta) return paso;
      ausentes.add(claveDeLamina(rid, texto(paso.id) ?? ""));
      return {
        ...paso,
        ...(paginaFalta ? { pagina: null } : {}),
        ...(focoFalta ? { foco: null } : {}),
        ...(focoBFalta ? { foco_b: null } : {}),
        ...(itemFalta || focoFalta ? { item: null } : {}),
      };
    });
    return { ...r, pasos };
  });
  return { crudo: { ...crudo, recorridos }, ausentes };
}
