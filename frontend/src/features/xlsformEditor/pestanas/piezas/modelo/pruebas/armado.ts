// Simula los clics del prototipo sobre el modelo: elegir una pieza de la paleta la coloca en el hueco elegido (o en
// el primero libre de su forma) y deja elegido el primer hueco de la pieza nueva. Las operaciones de la interfaz que
// no son del modelo ("+ Agregar requisito", "+ Agregar otro caso", mover con Alt y flecha) se replican aquí tal como
// las hace el prototipo. Solo lo usan los tests.
// La app crea las piezas vacías (brújula, 2026-12-04); el prototipo las creaba con valores de arranque (su `N`) y la
// batería se escribió con esos clics. `comoPrototipo` siembra lo mismo, solo aquí.

import type { ClavePieza, ContextoArmador, Nodo, Ruta } from "../../tipos";
import { colocar, crear, crearPregunta, obtener, poner, retirar } from "../arbol";
import { TIPOS_FECHA } from "../catalogo";

/** Valores de arranque del prototipo (`N`): sujeto, cifras, operador y "hoy". */
export function comoPrototipo(n: Nodo, ctx: ContextoArmador): Nodo {
  const restriccion = ctx.modo === "restriccion";
  const resp: Nodo = { k: "resp" };
  const a = n.a ?? (restriccion ? resp : null);
  // Una fecha no tiene cifras de arranque; en un texto el sujeto de un orden es cuántos caracteres tiene.
  const cifra = (v: number): Nodo | null => (restriccion && TIPOS_FECHA.has(ctx.actual.tipo) ? null : { k: "num", v });
  const sujetoOrden = n.a ?? (restriccion ? (ctx.actual.tipo === "text" ? { k: "largo", a: resp } : resp) : null);
  switch (n.k) {
    case "num": return { k: "num", v: 0 };
    case "entre": return { ...n, a: sujetoOrden, lo: cifra(1), hi: cifra(10) };
    case "cmp": return { ...n, a: sujetoOrden, op: ">", b: cifra(0) };
    case "exacto": case "min": return { ...n, n: 1 };
    case "max": return { ...n, n: 3 };
    case "redondear": return { ...n, a, n: 0 };
    case "decimales": return { ...n, a, n: 2 };
    case "primero": return { ...n, a, b: { k: "num", v: 0 } };
    case "dias": return { ...n, a, b: { k: "hoy" } };
    case "opcionN": case "enVuelta": return { ...n, lugar: { k: "num", v: 1 } };
    default: return "a" in n ? { ...n, a } : n;
  }
}

export class Armado {
  raiz: Nodo | null = null;
  sel: Ruta | null = null;
  constructor(readonly ctx: ContextoArmador) {}

  /** Clic en una ficha de la paleta (`"preg:nombre"` para una pregunta). */
  clic(k: ClavePieza | `preg:${string}`): this {
    const pieza = k.startsWith("preg:") ? crearPregunta(k.slice(5)) : comoPrototipo(crear(k as ClavePieza, this.ctx), this.ctx);
    const r = colocar(this.raiz, this.sel, pieza);
    if (!r) throw new Error(`No se pudo colocar ${k} en ${JSON.stringify(this.sel)}`);
    this.raiz = r.raiz;
    this.sel = r.siguiente;
    return this;
  }

  /** Elegir un hueco o una pieza puesta. */
  elegirHueco(ruta: Ruta): this {
    this.sel = ruta;
    return this;
  }

  /** Cambiar un dato de una pieza (desplegable, cifra, texto). */
  fijar(ruta: Ruta, valor: unknown): this {
    this.raiz = poner(this.raiz, ruta, valor);
    return this;
  }

  /** "+ Agregar requisito" al pie de la pila (`data-franja` del prototipo). */
  agregarRequisito(): this {
    const r = this.raiz!;
    if (r.k === "y") {
      this.raiz = { ...r, items: [...(r.items ?? []), null] };
      this.sel = ["items", (r.items ?? []).length];
    } else {
      this.raiz = { k: "y", items: [r, null] };
      this.sel = ["items", 1];
    }
    return this;
  }

  /** "+" del borde de arriba de una regla de un solo requisito (`data-antes`). */
  requisitoAntes(): this {
    this.raiz = { k: "y", items: [null, this.raiz] };
    this.sel = ["items", 0];
    return this;
  }

  /** Alt y flecha arriba sobre el requisito i. */
  subir(i: number): this {
    const items = [...(this.raiz!.items ?? [])];
    [items[i - 1], items[i]] = [items[i]!, items[i - 1]!];
    this.raiz = { ...this.raiz!, items };
    return this;
  }

  quitar(ruta: Ruta): this {
    this.raiz = retirar(this.raiz, ruta);
    return this;
  }

  /** Empuja un elemento nuevo en una lista de la pieza (caso, equivalencia, parte). */
  agregar(ruta: Ruta, elemento: unknown): this {
    const lista = ruta.reduce<unknown>((o, k) => (o as Record<string, unknown>)[String(k)], this.raiz) as unknown[];
    return this.fijar(ruta, [...lista, elemento]);
  }

  obtener(ruta: Ruta): Nodo | null | undefined {
    return obtener(this.raiz, ruta);
  }
}
