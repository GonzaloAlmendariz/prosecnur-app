// Arrastrar y soltar (port de los manejadores `dragstart/dragover/drop` del prototipo). Desde la paleta se arrastra
// una pieza nueva; desde el asa, una pieza ya puesta: se mueve a otro hueco, se inserta antes o después de una
// condición, reemplaza un valor o se quita soltándola sobre la paleta. Los huecos que la aceptan se encienden.
// Desde 2026-12-07 una pieza puesta se arrastra tomándola de cualquier parte que no sea un control (antes solo del asa,
// que no se veía y que las piezas dentro de otra no tenían), y una condición se suelta también en "Exigir solo cuando".
import { useRef, type DragEvent, type PointerEvent } from "react";
import type { ApiModelo, ClavePieza, ContextoArmador, Nodo, Ruta } from "../tipos";
import { camino, claveDe, dentroDe, MARCA, nodoEn, ponerRaices, quitarMarca, type Raices } from "./arbol";
import type { Accion } from "./estado";
import { agregarFila, avisoDeUnidades, insertarJunto, moverA, retirarPieza, revisarColocacion, type Colocacion } from "./operaciones";

type Arr = { tipo: "nueva"; pieza: string; forma: "bool" | "val" } | { tipo: "mover"; ruta: Ruta; forma: "bool" | "val" };

type Opciones = {
  modelo: ApiModelo;
  ctx: ContextoArmador;
  ultimo: { current: Raices };
  emitir: (r: Raices) => void;
  despachar: (a: Accion) => void;
  colocar: (pieza: Nodo, sel: Ruta | null) => void;
  anunciar: (t: string) => void;
  nombre: (n: Nodo | null | undefined) => string;
};

/** Lo que se aprieta dentro de una pieza para editarla, no para moverla. */
const CONTROLES = "button, input, select, textarea, label, [role=slider], [contenteditable], .cifra, .rango, .dd, .pz__x";

const LIMPIAR = ["linea-antes", "linea-despues", "sobre", "sobre-val", "pz--levantada", "levantada"];

export function useArrastre(o: Opciones) {
  const arr = useRef<Arr | null>(null);
  const esClave = (p: string): p is ClavePieza => Object.prototype.hasOwnProperty.call(o.modelo.PIEZAS, p);
  const forma = (p: string): "bool" | "val" => (esClave(p) && o.modelo.PIEZAS[p].forma === "condicion" ? "bool" : "val");
  const crear = (p: string): Nodo | null => (p.startsWith("preg:") ? o.modelo.crearPregunta(p.slice(5)) : esClave(p) ? o.modelo.crear(p, o.ctx) : null);
  const nodoArrastrado = (a: Arr): Nodo | null => (a.tipo === "nueva" ? crear(a.pieza) : nodoEn(o.ultimo.current, a.ruta) ?? null);
  const enLaPaleta = (t: Element) => !!t.closest("[data-paleta]");

  const fin = (raiz: HTMLElement) => {
    raiz.querySelectorAll(LIMPIAR.map((c) => `.${c}`).join(",")).forEach((x) => x.classList.remove(...LIMPIAR));
    arr.current = null;
    o.despachar({ t: "arrastre", a: null });
  };

  /** Condición bajo el puntero, con el lado (antes o después) según la mitad en que cae. */
  const sobrePieza = (e: DragEvent, a: Arr): { ruta: Ruta; lado: "antes" | "despues" } | null => {
    const el = (e.target as Element).closest<HTMLElement>(".lienzo [data-camino]");
    if (!el?.dataset.camino) return null;
    const ruta = camino(el.dataset.camino);
    const n = nodoEn(o.ultimo.current, ruta);
    if (!n || o.modelo.PIEZAS[n.k]?.forma !== "condicion" || n.k === "y" || n.k === "o") return null;
    if (a.tipo === "mover" && dentroDe(a.ruta, ruta)) return null;
    const r = el.getBoundingClientRect();
    const lado = e.clientY < r.top + r.height / 2 ? "antes" : "despues";
    el.closest(".armador-piezas")?.querySelectorAll(".linea-antes,.linea-despues").forEach((x) => x !== el && x.classList.remove("linea-antes", "linea-despues"));
    el.classList.toggle("linea-antes", lado === "antes");
    el.classList.toggle("linea-despues", lado === "despues");
    return { ruta, lado };
  };

  /** La pieza puesta que se toma con el puntero: la más interna, salvo que se apriete uno de sus controles. */
  const piezaTomada = (t: Element): HTMLElement | null => {
    if (t.closest(CONTROLES)) return null;
    const pz = t.closest<HTMLElement>(".lienzo .pz[data-camino]");
    return pz && !enLaPaleta(pz) ? pz : null;
  };
  const tomada = useRef<HTMLElement | null>(null);
  const soltarTomada = () => { if (tomada.current) { tomada.current.removeAttribute("draggable"); tomada.current = null; } };
  // Se vuelve arrastrable solo al apretarla: una pieza siempre arrastrable no deja seleccionar el texto de sus campos.
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    soltarTomada();
    if (e.button !== 0) return;
    const pz = piezaTomada(e.target as Element);
    if (!pz) return;
    pz.setAttribute("draggable", "true");
    tomada.current = pz;
  };
  const onPointerUp = () => soltarTomada();

  const huecoBajo = (t: Element): HTMLElement | null => {
    const h = t.closest<HTMLElement>("[data-hueco]");
    return h && !enLaPaleta(h) ? h : null;
  };

  const onDragStart = (e: DragEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    const ficha = t.closest<HTMLElement>("[data-pieza]");
    const asa = t.closest<HTMLElement>("[data-mover]");
    const pzMovida = !asa && tomada.current && t === tomada.current ? tomada.current : null;
    const mover = asa?.dataset.mover ?? pzMovida?.dataset.camino;
    if (ficha?.dataset.pieza && enLaPaleta(ficha)) {
      arr.current = { tipo: "nueva", pieza: ficha.dataset.pieza, forma: forma(ficha.dataset.pieza) };
      e.dataTransfer.effectAllowed = "copy";
      ficha.classList.add("levantada");
    } else if (mover !== undefined) {
      const ruta = camino(mover);
      const n = nodoEn(o.ultimo.current, ruta);
      if (!n) return;
      arr.current = { tipo: "mover", ruta, forma: o.modelo.PIEZAS[n.k]?.forma === "condicion" ? "bool" : "val" };
      const pz = pzMovida ?? asa?.closest<HTMLElement>(".pz") ?? null;
      e.dataTransfer.effectAllowed = "move";
      if (pz) { e.dataTransfer.setDragImage(pz, 16, 16); requestAnimationFrame(() => pz.classList.add("pz--levantada")); }
    } else return;
    e.dataTransfer.setData("text/plain", arr.current.tipo === "nueva" ? arr.current.pieza : "pieza");
    // El estado del arrastre cambia la paleta (el aviso de arriba, la papelera). Se aplica después de que el navegador
    // toma la pieza: cambiar el DOM dentro de dragstart corre la pieza bajo el puntero y Chrome cancela el arrastre.
    const a = { forma: arr.current.forma, mover: arr.current.tipo === "mover" };
    window.setTimeout(() => {
      if (!arr.current) return;
      o.despachar({ t: "menu", clave: null });
      o.despachar({ t: "arrastre", a });
    }, 0);
  };

  const onDragOver = (e: DragEvent<HTMLElement>) => {
    const a = arr.current;
    if (!a) return;
    const t = e.target as Element;
    const h = huecoBajo(t);
    const exigir = t.closest("[data-exigir]");
    e.currentTarget.querySelectorAll(".hueco.sobre, [data-exigir].sobre").forEach((x) => x !== h && x !== exigir && x.classList.remove("sobre"));
    if (h && h.dataset.forma === a.forma && !(a.tipo === "mover" && dentroDe(a.ruta, camino(h.dataset.hueco ?? "")))) {
      e.preventDefault();
      h.classList.add("sobre");
      e.dataTransfer.dropEffect = a.tipo === "mover" ? "move" : "copy";
    } else if (a.tipo === "mover" && enLaPaleta(t)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
    } else if (a.forma === "bool" && t.closest(".fantasma[data-mas], .fantasma[data-franja], .grupo__mas, [data-exigir]")) {
      exigir?.classList.add("sobre");
      e.preventDefault();
    } else if (a.forma === "bool" && sobrePieza(e, a)) {
      e.preventDefault();
    } else if (a.forma === "val") {
      const v = t.closest(".lienzo .pz[data-silueta=valor][data-camino]");
      if (v) { e.preventDefault(); v.classList.add("sobre-val"); }
    }
    if (!h) {
      const el = t.closest(".lienzo [data-camino]");
      e.currentTarget.querySelectorAll(".linea-antes,.linea-despues").forEach((x) => x !== el && x.classList.remove("linea-antes", "linea-despues"));
    }
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    const a = arr.current;
    const raiz = e.currentTarget;
    if (!a) return;
    e.preventDefault();
    const t = e.target as Element;
    const h = huecoBajo(t);
    const nodo = nodoArrastrado(a);
    const desde = a.tipo === "mover" ? a.ruta : null;
    const terminar = () => fin(raiz);
    if (!nodo) return terminar();
    // Reemplazar o mover a un hueco pasa por la misma revisión que el clic (`revisarColocacion`): una hora frente a
    // una cifra deja la cifra como hueco y lo avisa; lo demás que mezcla unidades se rechaza.
    const aplicar = (c: Colocacion, anuncio: string | null) => {
      terminar();
      if (!c.ok) return o.despachar({ t: "aviso", texto: c.aviso });
      // La nota va solo en la zona de aviso, que ya se anuncia por su cuenta: no se repite en el anuncio.
      if (anuncio) o.anunciar(anuncio);
      o.emitir(c.raices);
      o.despachar({ t: "colocado", destino: claveDe(c.destino), siguiente: c.siguiente });
      if (c.nota) o.despachar({ t: "aviso", texto: c.nota });
    };
    // Insertar junto, la franja o el + no arman una comparación que mezcle unidades: queda el aviso, que se da después
    // de cerrar el arrastre porque cerrarlo borra el aviso.
    const avisar = (r: Raices): boolean => {
      const av = avisoDeUnidades(o.ultimo.current, r, o.ctx);
      if (!av) return false;
      terminar();
      o.despachar({ t: "aviso", texto: av });
      return true;
    };
    const sp = a.forma === "bool" && !h ? sobrePieza(e, a) : null;
    if (sp) {
      const r = insertarJunto(o.ultimo.current, sp.ruta, nodo, sp.lado, desde);
      if (avisar(r.raices)) return;
      o.emitir(r.raices);
      if (r.destino) o.despachar({ t: "colocado", destino: claveDe(r.destino), siguiente: null });
      return terminar();
    }
    const fan = a.forma === "bool" ? t.closest<HTMLElement>(".fantasma[data-mas], .grupo__mas") : null;
    if (fan?.dataset.mas !== undefined) {
      let r = desde ? ponerRaices(o.ultimo.current, desde, MARCA) : o.ultimo.current;
      r = agregarFila(r, camino(fan.dataset.mas), "items", nodo).raices;
      if (desde) r = quitarMarca(r) as Raices;
      if (avisar(r)) return;
      o.emitir(r);
      return terminar();
    }
    // Soltar una condición en "Exigir solo cuando" abre esa parte con la condición puesta.
    if (a.forma === "bool" && t.closest("[data-exigir]")) {
      const r = { ...(desde ? ponerRaices(o.ultimo.current, desde, null) : o.ultimo.current), cuando: nodo };
      if (avisar(r)) return;
      o.emitir(r);
      o.anunciar(`Se exige solo cuando: ${o.nombre(nodo)}.`);
      return terminar();
    }
    if (a.forma === "bool" && t.closest(".fantasma[data-franja]")) {
      let r = desde ? ponerRaices(o.ultimo.current, desde, null) : o.ultimo.current;
      const regla = r.regla ?? null;
      r = { ...r, regla: regla?.k === "y" ? { ...regla, items: [...(regla.items ?? []), nodo] } : { k: "y", items: [regla, nodo] } };
      if (avisar(r)) return;
      o.emitir(r);
      return terminar();
    }
    // Soltar un valor sobre otro valor ya puesto lo reemplaza.
    const sobreVal = !h && a.forma === "val" ? t.closest<HTMLElement>(".lienzo .pz[data-silueta=valor][data-camino]") : null;
    if (sobreVal?.dataset.camino && !(desde && dentroDe(desde, camino(sobreVal.dataset.camino)))) {
      const destino = camino(sobreVal.dataset.camino);
      const r = ponerRaices(desde ? ponerRaices(o.ultimo.current, desde, null) : o.ultimo.current, destino, nodo);
      return aplicar(revisarColocacion(o.ultimo.current, r, destino, nodo, o.ctx), `Se reemplazó por: ${o.nombre(nodo)}.`);
    }
    if (a.tipo === "nueva") {
      // Se cierra el arrastre antes de colocar: cerrarlo borra el aviso que pueda dar la colocación.
      const destino = h && h.dataset.forma === a.forma ? camino(h.dataset.hueco ?? "") : null;
      terminar();
      return o.colocar(nodo, destino);
    } else if (enLaPaleta(t)) {
      o.anunciar(`Se quitó: ${o.nombre(nodo)}.`);
      o.emitir(retirarPieza(o.modelo, o.ultimo.current, a.ruta));
    } else if (h && h.dataset.forma === a.forma) {
      const destino = camino(h.dataset.hueco ?? "");
      return aplicar(revisarColocacion(o.ultimo.current, moverA(o.ultimo.current, a.ruta, destino), destino, nodo, o.ctx), null);
    }
    terminar();
  };

  const onDragEnd = (e: DragEvent<HTMLElement>) => { soltarTomada(); if (arr.current) fin(e.currentTarget); };

  return { onDragStart, onDragOver, onDrop, onDragEnd, onPointerDown, onPointerUp };
}
