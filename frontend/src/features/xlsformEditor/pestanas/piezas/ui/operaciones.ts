// Operaciones del lienzo sobre las raíces (port de `ubicar`, `colocar`, `retirar`, `insertarJunto` y de las acciones de
// fila del prototipo). Puras: reciben el modelo inyectado y devuelven raíces nuevas.
import type { ApiModelo, Forma, ModoArmador, Nodo, Ruta } from "../tipos";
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

/** Huecos que faltan llenar: sin regla no hay nada que contar. */
export function faltantes(m: ApiModelo, raices: Raices, modo: ModoArmador, exigir: boolean): number {
  if (!raices[raizPrincipal(modo)]) return modo === "calculo" ? 1 : 0;
  return huecosDe(m, raices, modo, exigir).length;
}

export type Colocacion =
  | { ok: true; raices: Raices; destino: Ruta; siguiente: Ruta | null }
  | { ok: false; aviso: string };

const aviso = (t: string): Colocacion => ({ ok: false, aviso: t });
const primerHueco = (m: ApiModelo, pieza: Nodo, base: Ruta): Ruta | null => {
  const h = m.huecos(pieza)[0];
  return h ? [...base, ...h.ruta] : null;
};

/**
 * Coloca una pieza en el hueco elegido, reemplaza la pieza elegida o, sin elección, busca el primer hueco libre de su
 * forma. En Restricciones, una condición sin hueco libre se suma a la pila de requisitos.
 */
export function colocarPieza(
  m: ApiModelo,
  a: { raices: Raices; sel: Ruta | null; pieza: Nodo; modo: ModoArmador; exigir: boolean },
): Colocacion {
  const { raices, pieza, modo, exigir } = a;
  const forma = m.PIEZAS[pieza.k].forma;
  const principal = raizPrincipal(modo);
  let destino = a.sel;
  if (!destino) {
    const raiz = raices[principal] ?? null;
    if (!raiz) {
      if (modo === "restriccion" && forma !== "condicion") return aviso("Esta pieza va dentro de una condición: elegir primero un hueco.");
      destino = [principal];
    } else {
      const libre = huecosDe(m, raices, modo, exigir).find((h) => h.forma === forma);
      if (libre) destino = libre.ruta;
      else if (modo === "restriccion" && forma === "condicion") {
        const items = raiz.k === "y" ? [...(raiz.items ?? []), pieza] : [raiz, pieza];
        const regla: Nodo = raiz.k === "y" ? { ...raiz, items } : { k: "y", items };
        const ruta: Ruta = ["regla", "items", items.length - 1];
        return { ok: true, raices: { ...raices, regla }, destino: ruta, siguiente: primerHueco(m, pieza, ruta) };
      } else return aviso("No hay un hueco libre para esta pieza.");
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
  if (esperada && esperada !== forma) return aviso(esperada === "condicion" ? "Ese hueco espera una condición." : "Ese hueco espera un valor.");
  const res = m.colocar(raices[clave] ?? null, sub.length ? sub : null, pieza);
  if (!res) return aviso("No hay un hueco libre para esta pieza.");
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
