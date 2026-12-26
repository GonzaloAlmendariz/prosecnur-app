// Operaciones del lienzo sobre las raíces (port de `ubicar`, `colocar`, `retirar`, `insertarJunto` y de las acciones de
// fila del prototipo). Puras: reciben el modelo inyectado y devuelven raíces nuevas.
import { esHora, fallasDeUnidad, type FallaUnidad } from "../modelo/unidades";
import type { ApiModelo, ClavePieza, ContextoArmador, Forma, ModoArmador, Nodo, Ruta } from "../tipos";
import { caminoDe, claveDe, listaEn, MARCA, nodoEn, ponerRaices, quitarMarca, type ClaveRaiz, type Raices } from "./arbol";

export type Hueco = { ruta: Ruta; forma: Forma };

export const raizPrincipal = (modo: ModoArmador): ClaveRaiz => (modo === "restriccion" ? "regla" : "expr");

function raizDe(ruta: Ruta): ClaveRaiz {
  return String(ruta[0]) as ClaveRaiz;
}

/** Huecos vacíos en orden de lectura, con la raíz delante. Con "Se exige solo cuando" sin pieza, su hueco cuenta. */
export function huecosDe(m: ApiModelo, raices: Raices, modo: ModoArmador, exigir: boolean): Hueco[] {
  const pre = (clave: ClaveRaiz, raiz: Nodo | null | undefined): Hueco[] =>
    raiz ? m.huecos(raiz).map((h) => ({ ruta: [clave, ...h.ruta], forma: h.forma })) : [];
  if (modo === "calculo") return pre("expr", raices.expr);
  const lista = pre("regla", raices.regla);
  if (exigir) lista.push(...(raices.cuando ? pre("cuando", raices.cuando) : [{ ruta: ["cuando"], forma: "condicion" as Forma }]));
  return lista;
}

// Textos libres que la expresión no puede dejar vacíos (la escritura los marca como hueco). El texto de "un texto" y el
// separador de "juntar" sí pueden quedar vacíos: se escriben ''.
const TEXTO_REQUERIDO: Partial<Record<ClavePieza, string[]>> = { tabla: ["col", "tabla", "clave"] };

const sinElegir = (v: unknown): boolean => v == null || v === "" || (Array.isArray(v) && v.length === 0);
/** Una cifra de la pieza sin escribir: "un número" recién puesto, la cantidad de opciones, los decimales. */
const sinCifra = (v: unknown): boolean => typeof v !== "number" || !Number.isFinite(v);
const esPieza = (m: ApiModelo, v: unknown): v is Nodo =>
  !!v && typeof v === "object" && !Array.isArray(v) && typeof (v as { k?: unknown }).k === "string" && (v as Nodo).k in m.PIEZAS;

/** Campos de cifra de una pieza (`#` en su frase). */
function camposDeCifra(m: ApiModelo, n: Nodo): string[] {
  const sp = m.PIEZAS[n.k];
  return sp.pila || sp.lista || sp.eqv || sp.casos ? [] : sp.plantilla.filter((t) => t[0] === "#").map((t) => t.slice(1));
}

/** Campos de elección de una pieza: los desplegables de su frase y, en las equivalencias, la pregunta de la cabecera. */
function camposDeEleccion(m: ApiModelo, n: Nodo): string[] {
  const sp = m.PIEZAS[n.k];
  if (sp.eqv) return [n.k === "equivale" ? "p1" : "ps"];
  const campos = sp.plantilla.filter((t) => t[0] === "@" && t !== "@fmt").map((t) => t.slice(1));
  return [...campos, ...(TEXTO_REQUERIDO[n.k] ?? [])];
}

/**
 * Elecciones sin hacer dentro de un árbol: un desplegable en "Elegir" (pregunta, opción, repetición, operador), un
 * selector de varias sin ninguna, una fila de equivalencias sin categorías, un texto de tabla externa vacío o una cifra
 * sin escribir. Con cualquiera de ellas la expresión queda incompleta igual que con un hueco. La ruta es la del control
 * (`[...pieza, campo]`).
 */
export function eleccionesDe(m: ApiModelo, raiz: Nodo | null | undefined, base: Ruta): Ruta[] {
  if (!esPieza(m, raiz)) return [];
  const acc: Ruta[] = [];
  const campo = (k: string): unknown => (raiz as unknown as Record<string, unknown>)[k];
  for (const k of camposDeEleccion(m, raiz)) if (sinElegir(campo(k))) acc.push([...base, k]);
  for (const k of camposDeCifra(m, raiz)) if (sinCifra(campo(k))) acc.push([...base, k]);
  if (m.PIEZAS[raiz.k].eqv) (raiz.eq ?? []).forEach((e, i) => { if (!e.ops.length) acc.push([...base, "eq", i, "ops"]); });
  // Piezas hijas: en un campo, en una lista (items) o dentro de una fila (casos: c y v).
  for (const [k, v] of Object.entries(raiz)) {
    if (esPieza(m, v)) acc.push(...eleccionesDe(m, v, [...base, k]));
    else if (Array.isArray(v)) {
      v.forEach((x: unknown, i) => {
        if (esPieza(m, x)) acc.push(...eleccionesDe(m, x, [...base, k, i]));
        else if (x && typeof x === "object") {
          for (const [kk, vv] of Object.entries(x)) if (esPieza(m, vv)) acc.push(...eleccionesDe(m, vv, [...base, k, i, kk]));
        }
      });
    }
  }
  return acc;
}

/** Elecciones sin hacer en las raíces que se escriben (en Restricciones, también la de "Se exige solo cuando"). */
export function eleccionesPendientes(m: ApiModelo, raices: Raices, modo: ModoArmador): Ruta[] {
  if (modo === "calculo") return eleccionesDe(m, raices.expr, ["expr"]);
  return [...eleccionesDe(m, raices.regla, ["regla"]), ...eleccionesDe(m, raices.cuando, ["cuando"])];
}

/**
 * Lo que falta para que la expresión se escriba: huecos vacíos y elecciones sin hacer. Sin pieza puesta no hay nada que
 * contar: el lienzo vacío muestra su guía, no un aviso.
 */
export function faltantes(m: ApiModelo, raices: Raices, modo: ModoArmador, exigir: boolean): number {
  if (!raices[raizPrincipal(modo)]) return 0;
  return huecosDe(m, raices, modo, exigir).length + eleccionesPendientes(m, raices, modo).length;
}

/** Selector CSS del control de una elección: desplegable simple, de varias, texto libre o cifra. */
export function selectorDeEleccion(ruta: Ruta): string {
  const c = claveDe(ruta);
  return `[data-dd="${c}"], [data-multi="${c}"], [data-texto="${c}"], [data-cifra="${c}"]`;
}

/** Resultado de colocar. `nota` avisa de algo que cambió además de la pieza puesta (un número que quedó como hueco). */
export type Colocacion =
  | { ok: true; raices: Raices; destino: Ruta; siguiente: Ruta | null; nota?: string }
  | { ok: false; aviso: string };

const aviso = (t: string): Colocacion => ({ ok: false, aviso: t });
const primerHueco = (m: ApiModelo, pieza: Nodo, base: Ruta): Ruta | null => {
  const h = m.huecos(pieza)[0];
  return h ? [...base, ...h.ruta] : null;
};

/** Avisos al armar una comparación que mezcla unidades (ver `modelo/unidades.ts`). */
export const AVISO_ORDEN_TEXTO = "Un texto no se compara por mayor o menor.";
export const AVISO_ORDEN_TEXTO_LARGO = "Un texto no se compara por mayor o menor: para comparar su largo, usar \"cuántos caracteres tiene\".";
export const AVISO_HORA = "Una hora se ordena solo contra otra hora: mayor, menor y entre no se aplican a un número ni a un texto.";

type ArgsColocar = { raices: Raices; sel: Ruta | null; pieza: Nodo; modo: ModoArmador; exigir: boolean; ctx?: ContextoArmador };

const fallas = (raices: Raices, ctx: ContextoArmador): Record<FallaUnidad, number> => {
  const t: Record<FallaUnidad, number> = { texto: 0, hora: 0 };
  for (const r of [raices.regla, raices.cuando, raices.expr]) {
    const f = fallasDeUnidad(r, ctx);
    t.texto += f.texto;
    t.hora += f.hora;
  }
  return t;
};

/**
 * Aviso si el cambio de `antes` a `despues` arma una comparación nueva que mezcla unidades; null si no. Las que ya
 * traía una regla abierta se conservan y se puede seguir editando. "Cuántos caracteres tiene" solo se sugiere en una
 * restricción de una pregunta de texto, donde es la respuesta lo que se mide.
 */
export function avisoDeUnidades(antes: Raices, despues: Raices, ctx: ContextoArmador): string | null {
  const a = fallas(antes, ctx);
  const d = fallas(despues, ctx);
  if (d.texto > a.texto) return ctx.modo === "restriccion" && ctx.actual.tipo === "text" ? AVISO_ORDEN_TEXTO_LARGO : AVISO_ORDEN_TEXTO;
  if (d.hora > a.hora) return AVISO_HORA;
  return null;
}

/**
 * Coloca una pieza en el hueco elegido, reemplaza la pieza elegida o, sin elección, busca el primer hueco libre de su
 * forma. En Restricciones, una condición sin hueco libre se suma a la pila de requisitos. Con el contexto, no deja
 * armar una comparación nueva que mezcle unidades (`avisoDeUnidades`).
 */
export function colocarPieza(m: ApiModelo, a: ArgsColocar): Colocacion {
  const r = colocarSinRevisar(m, a);
  if (!r.ok || !a.ctx) return r;
  return revisarColocacion(a.raices, r.raices, r.destino, a.pieza, a.ctx, r.siguiente);
}

/** Aviso cuando una hora deja como hueco el número que tenía enfrente. */
export const NOTA_CIFRA_VACIADA = "El otro lado quedó vacío: una hora se ordena solo contra otra hora.";
export const NOTA_CIFRAS_VACIADAS = "Los dos extremos quedaron vacíos: una hora se ordena solo contra otra hora.";

/**
 * Revisa una pieza ya puesta en `destino` (por clic o por arrastre: un solo camino). Si arma una comparación nueva que
 * mezcla unidades, la rechaza con su aviso. Una hora puesta a un lado de una comparación de orden con un número al
 * otro no se rechaza: el número no puede valer contra una hora, así que queda como hueco (elegido como siguiente) para
 * la otra hora y la nota lo dice. Las piezas nacen sin cifra, así que ese número lo puso el analista o venía en una
 * regla abierta. Con el sujeto vacío, poner "la respuesta" de una pregunta de texto en una comparación de orden pasa
 * por aquí y recibe el aviso de "cuántos caracteres tiene".
 */
export function revisarColocacion(
  antes: Raices, despues: Raices, destino: Ruta, pieza: Nodo, ctx: ContextoArmador, siguiente: Ruta | null = null,
): Colocacion {
  const av = avisoDeUnidades(antes, despues, ctx);
  if (!av) return { ok: true, raices: despues, destino, siguiente };
  if (av !== AVISO_HORA) return aviso(av);
  const v = esHora(pieza, ctx) ? vaciarCifrasFrente(despues, destino) : null;
  if (!v || avisoDeUnidades(antes, v.raices, ctx)) return aviso(av);
  return { ok: true, raices: v.raices, destino, siguiente: v.siguiente, nota: v.cuantas > 1 ? NOTA_CIFRAS_VACIADAS : NOTA_CIFRA_VACIADA };
}

/** Vacía las cifras del otro lado de la comparación de orden donde cayó una pieza (`destino`); null si no hay ninguna. */
function vaciarCifrasFrente(raices: Raices, destino: Ruta): { raices: Raices; siguiente: Ruta; cuantas: number } | null {
  const campo = destino[destino.length - 1];
  const padre = destino.slice(0, -1);
  const n = padre.length ? nodoEn(raices, padre) : null;
  if (!n || typeof campo !== "string") return null;
  const otros = n.k === "entre" ? (campo === "a" ? ["lo", "hi"] : ["a"]) : n.k === "cmp" && (campo === "a" || campo === "b") ? [campo === "a" ? "b" : "a"] : [];
  const cifras = otros.filter((k) => nodoEn(raices, [...padre, k])?.k === "num");
  if (!cifras.length) return null;
  const vaciadas = cifras.reduce((r, k) => ponerRaices(r, [...padre, k], null), raices);
  return { raices: vaciadas, siguiente: [...padre, cifras[0]!], cuantas: cifras.length };
}

function colocarSinRevisar(m: ApiModelo, a: ArgsColocar): Colocacion {
  const { raices, pieza, modo, exigir } = a;
  const forma = m.PIEZAS[pieza.k].forma;
  const principal = raizPrincipal(modo);
  let destino = a.sel;
  if (!destino) {
    const raiz = raices[principal] ?? null;
    if (!raiz) {
      if (modo === "restriccion" && forma !== "condicion") return aviso("Este bloque va dentro de una condición: elegir primero un espacio.");
      destino = [principal];
    } else {
      const libre = huecosDe(m, raices, modo, exigir).find((h) => h.forma === forma);
      if (libre) destino = libre.ruta;
      else if (modo === "restriccion" && forma === "condicion") {
        const items = raiz.k === "y" ? [...(raiz.items ?? []), pieza] : [raiz, pieza];
        const regla: Nodo = raiz.k === "y" ? { ...raiz, items } : { k: "y", items };
        const ruta: Ruta = ["regla", "items", items.length - 1];
        return { ok: true, raices: { ...raices, regla }, destino: ruta, siguiente: primerHueco(m, pieza, ruta) };
      } else return aviso("No hay un espacio libre para este bloque.");
    }
  }
  const clave = raizDe(destino);
  const sub = destino.slice(1);
  const actual = nodoEn(raices, destino);
  if (actual) {
    if (m.PIEZAS[actual.k].forma !== forma) return aviso("Esa pieza espera otra forma.");
    return { ok: true, raices: ponerRaices(raices, destino, pieza), destino, siguiente: primerHueco(m, pieza, destino) };
  }
  const esperada: Forma | null = sub.length
    ? huecosDe(m, raices, modo, true).find((h) => claveDe(h.ruta) === claveDe(destino))?.forma ?? null
    : clave === "expr" ? null : "condicion";
  if (esperada && esperada !== forma) return aviso(esperada === "condicion" ? "Ese espacio espera una condición." : "Ese espacio espera un valor.");
  const res = m.colocar(raices[clave] ?? null, sub.length ? sub : null, pieza);
  if (!res) return aviso("No hay un espacio libre para este bloque.");
  return {
    ok: true,
    raices: { ...raices, [clave]: res.raiz },
    destino,
    siguiente: res.siguiente ? [clave, ...res.siguiente] : null,
  };
}

/** Quita la pieza de `ruta`: en una pila la fila se cierra y un grupo de uno se deshace (lo decide el modelo). */
export function retirarPieza(m: ApiModelo, raices: Raices, ruta: Ruta): Raices {
  const clave = raizDe(ruta);
  const sub = ruta.slice(1);
  if (!sub.length) return { ...raices, [clave]: null };
  return { ...raices, [clave]: m.retirar(raices[clave] ?? null, sub) };
}

export type CampoFilas = "items" | "casos" | "eq" | "partes";

export function agregarFila(raices: Raices, nodo: Ruta, campo: CampoFilas, fila: unknown): { raices: Raices; ruta: Ruta } {
  const lista = listaEn(raices, [...nodo, campo]);
  return { raices: ponerRaices(raices, [...nodo, campo], [...lista, fila]), ruta: [...nodo, campo, lista.length] };
}

export function insertarFila(raices: Raices, nodo: Ruta, campo: CampoFilas, i: number, fila: unknown): Raices {
  const lista = listaEn(raices, [...nodo, campo]).slice();
  lista.splice(i, 0, fila);
  return ponerRaices(raices, [...nodo, campo], lista);
}

export function quitarFila(raices: Raices, nodo: Ruta, campo: CampoFilas, i: number): Raices {
  return ponerRaices(raices, [...nodo, campo], listaEn(raices, [...nodo, campo]).filter((_, j) => j !== i));
}

/** Sube o baja un requisito dentro de su pila (Alt + flecha). */
export function moverFila(raices: Raices, ruta: Ruta, delta: -1 | 1): { raices: Raices; ruta: Ruta } | null {
  const i = ruta[ruta.length - 1];
  if (typeof i !== "number" || ruta[ruta.length - 2] !== "items") return null;
  const padre = ruta.slice(0, -1);
  const lista = listaEn(raices, padre).slice();
  const j = i + delta;
  if (j < 0 || j >= lista.length) return null;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  return { raices: ponerRaices(raices, padre, lista), ruta: [...padre, j] };
}

/** "+ Agregar requisito" debajo de una regla que todavía no es pila: la pila se forma con un hueco nuevo. */
export function agregarRequisito(raices: Raices): { raices: Raices; sel: Ruta } {
  const regla = raices.regla ?? null;
  if (regla?.k === "y") {
    const r = agregarFila(raices, ["regla"], "items", null);
    return { raices: r.raices, sel: r.ruta };
  }
  return { raices: { ...raices, regla: { k: "y", items: [regla, null] } }, sel: ["regla", "items", 1] };
}

/** "+" del borde de arriba de una regla suelta: la pila se forma con un hueco antes. */
export function requisitoAntes(raices: Raices): { raices: Raices; sel: Ruta } {
  return { raices: { ...raices, regla: { k: "y", items: [null, raices.regla ?? null] } }, sel: ["regla", "items", 0] };
}

/**
 * Inserta `nodo` antes o después de la condición de `ruta` (arrastre). Si se mueve una pieza, su lugar viejo se marca
 * primero y se retira al final, para que las rutas no cambien a mitad de camino.
 */
export function insertarJunto(raices: Raices, ruta: Ruta, nodo: Nodo, lado: "antes" | "despues", desde: Ruta | null): { raices: Raices; destino: Ruta | null } {
  let r = desde ? ponerRaices(raices, desde, MARCA) : raices;
  const i = ruta[ruta.length - 1];
  if (typeof i === "number" && ruta[ruta.length - 2] === "items") {
    r = insertarFila(r, ruta.slice(0, -2), "items", i + (lado === "despues" ? 1 : 0), nodo);
  } else {
    const viejo = nodoEn(r, ruta) ?? null;
    r = ponerRaices(r, ruta, { k: "y", items: lado === "antes" ? [nodo, viejo] : [viejo, nodo] });
  }
  if (desde) r = quitarMarca(r) as Raices;
  return { raices: r, destino: caminoDe(r, nodo) };
}

/** Mueve una pieza ya puesta a un hueco (o sobre un valor, que se reemplaza). */
export function moverA(raices: Raices, desde: Ruta, hasta: Ruta): Raices {
  const nodo = nodoEn(raices, desde) ?? null;
  return ponerRaices(ponerRaices(raices, desde, null), hasta, nodo);
}
