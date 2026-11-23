/**
 * Anotaciones ancladas al dato y énfasis de una lámina (ADR 0151, etapa E7; prototipo
 * aprobado, `laminas.js`, `posicionarAnotaciones`, `evitarChoques`, `marcarEnfasis`;
 * capturas `22-v17-rec-anotaciones-pres`, `22-v17-rec2-w2-dato-filtro`,
 * `22-v14-rec2-editor-enfasis`, `22-v14-rec2-pres-enfasis`).
 *
 * Cada anotación guarda el código de lo que señala; su lugar se mide en el dibujo real
 * del bloque (`[data-ancla]`) después de cada pintura, así una llamada sigue a su barra
 * cuando cambia el filtro. Su dato se lee del resultado publicado (`anclas.ts`), no
 * se guarda como texto (W2). Las coordenadas son las de la lámina (1280 x 720): la escala
 * del marco se descuenta al medir.
 *
 * - Llamada: un rótulo oscuro con el dato y el comentario, con una línea hasta el dato.
 *   Sin moverla, va arriba a la derecha y busca otro lugar si choca. En el editor se
 *   arrastra (o se mueve con las flechas); soltada sobre otra, se recoloca sola.
 * - Corchete: une dos opciones por fuera del bloque, con su texto al lado.
 * - Línea de referencia: una línea vertical en el valor de la opción, con su dato al pie.
 *
 * El énfasis destaca una opción y atenúa las demás marcando `data-lam-enf` en el dibujo.
 * Al presentar no se dibujan anotaciones huérfanas ni corchetes sin texto (W5).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

import type { CargaDeBloque } from "../modelo/contratoVista";
import { cargaDeLaPieza, type PiezaDeLamina, type PiezasDeLamina } from "../modelo/maquetas";
import type { Anotacion, MinimoCasos, Paso } from "../modelo/tipos";
import {
  AREA_DE_LAMINA,
  candidatosCercanos,
  candidatosDeLlamada,
  candidatosEnElAire,
  chocan,
  datoDeAnotacion,
  dentroDelArea,
  elegirLugarDeLlamada,
  fueraDelArea,
  lugarDeLlamada,
  lugarLibre,
  salidaDeLaLinea,
  type Caja,
} from "./anclas";
import type { ModoDeLamina } from "./maquetas/comun";

export type AnotacionesProps = {
  paso: Paso;
  piezas: PiezasDeLamina;
  cargas: Readonly<Record<string, CargaDeBloque>>;
  rotulos: Readonly<Record<string, string>>;
  minimo: MinimoCasos;
  modo: ModoDeLamina;
  /** La lámina (`.tb-lam`): las medidas se toman dentro de ella. */
  lamina: RefObject<HTMLDivElement | null>;
  /** En el editor: la llamada se soltó en otro lugar (desplazamiento desde su dato). */
  alMover?: (id: string, dx: number, dy: number) => void;
  /**
   * Área en la que van los rótulos, en coordenadas de la lámina. En una escena es su zona de evidencia: una llamada
   * nunca se monta sobre el titular ni sale de la zona. Sin ella, la lámina entera menos sus márgenes.
   */
  area?: Caja;
};

/** Aviso de que el dibujo de la lámina cambió de escala (el ajuste a su caja): las anotaciones se vuelven a medir. */
export const EVENTO_DE_AJUSTE = "tb-lam-ajustada";

type Punto = { x: number; y: number };

/** Lo que se dibuja de una anotación, ya medido. */
type Colocada = {
  id: string;
  tipo: Anotacion["tipo"];
  dato: string;
  nota: string;
  /** Caja del rótulo (esquina superior izquierda, ancho y alto). */
  caja: Caja | null;
  /** Llamada: el punto del dato; referencia: la línea; corchete: su trazo. */
  punto?: Punto;
  /** Llamada: el fin de su barra, del que se mide el desplazamiento de una llamada movida a mano. */
  origen?: Punto;
  linea?: { x1: number; y1: number; x2: number; y2: number };
  trazo?: string;
  /** Llamada movida a mano que todavía choca con otra cosa: se marca para que el autor la aparte. */
  choca?: boolean;
};

const elegirPieza = (piezas: PiezasDeLamina, lado: Anotacion["lado"]): PiezaDeLamina | null => (lado === "b" ? piezas.b ?? piezas.a : piezas.a);

/** El elemento dibujado de un código dentro de un lugar de la lámina. */
function elementoDe(slot: Element | null, codigo: string): HTMLElement | null {
  if (!slot) return null;
  for (const el of slot.querySelectorAll<HTMLElement>("[data-ancla]")) if (el.dataset.ancla === codigo) return el;
  return null;
}

/** Medidor en coordenadas de la lámina: descuenta su escala. */
function medidor(lam: HTMLElement) {
  const base = lam.getBoundingClientRect();
  const k = base.width / (lam.offsetWidth || 1280) || 1;
  return (el: Element): Caja => {
    const r = el.getBoundingClientRect();
    return { x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k };
  };
}

/** Punto de una fila: el fin de lo pintado (barra o tramos), a media altura; en un área, su centro. */
function puntoDe(el: HTMLElement, caja: (e: Element) => Caja): Punto {
  const rellenos = [...el.querySelectorAll(".tb-barra-relleno")].map(caja).filter((c) => c.w > 0);
  const fila = caja(el);
  if (rellenos.length) {
    const fin = Math.max(...rellenos.map((c) => c.x + c.w));
    return { x: fin, y: fila.y + fila.h / 2 };
  }
  return { x: fila.x + fila.w / 2, y: fila.y + fila.h / 2 };
}

/** Rótulos y cifras del bloque que una llamada no tapa. */
const FIJOS = ".tb-barra-valor, .tb-escala-total, .tb-escala-cab-total, .tb-escala-ley, .tb-bloque-base, .tb-escala-rot, .tb-barra-rot, .tb-leyenda, .tb-bloque-cab, .tb-esc-bloque-cab, .tb-agrupada-rot, .tb-agrupada-fila small, .tb-dona-ley";
/** Textos de la lámina fuera del bloque que una llamada tampoco tapa: el titular, la columna, la franja y el pie. */
const TEXTOS_DE_LA_LAMINA = ".tb-esc-cab, .tb-esc-columna > *, .tb-esc-franja > *, .tb-esc-pie, .tb-lam-lado > *, .tb-lam-apoyo";
const PISTAS = ".tb-barra-pista, .tb-escala-pista";

export function Anotaciones({ paso, piezas, cargas, rotulos, minimo, modo, lamina, alMover, area = AREA_DE_LAMINA }: AnotacionesProps) {
  const fueraDeLaLamina = (c: Caja) => fueraDelArea(c, area);
  const dentroDeLaLamina = (c: Caja) => dentroDelArea(c, area);
  const [colocadas, setColocadas] = useState<Colocada[]>([]);
  const rotulosDom = useRef(new Map<string, HTMLElement>());
  const [arrastre, setArrastre] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const inicio = useRef<{ id: string; x: number; y: number; k: number } | null>(null);
  // La lámina se busca también desde el propio nodo: en el primer montaje el ref del padre todavía no está puesto.
  const propio = useRef<HTMLElement | null>(null);
  const laminaDe = (): HTMLElement | null => lamina.current ?? propio.current?.closest<HTMLElement>(".tb-lam") ?? null;
  const editable = modo === "escenario" && !!alMover;
  const presentando = modo !== "escenario";

  const datos = paso.anotaciones.map((a) => {
    const pieza = elegirPieza(piezas, a.lado);
    const carga = pieza ? cargaDeLaPieza(cargas[pieza.clave] ?? { estado: "cargando" }, pieza) : null;
    const r = carga?.estado === "listo" ? carga.resultado : null;
    const dato = pieza ? datoDeAnotacion(pieza.vista, r, a.ancla, a.tipo, rotulos, minimo) : null;
    return { a, pieza, dato };
  });
  const firma = JSON.stringify(datos.map((d) => [d.a, d.dato, d.pieza?.clave ?? null])) + (paso.enfasis ?? "");

  /** Mide el dibujo y coloca cada anotación (en un ref: los observadores siempre llaman a la vigente). */
  const colocar = useRef<() => void>(() => undefined);
  colocar.current = () => {
    const lam = laminaDe();
    if (!lam) return;
    const caja = medidor(lam);
    const slots = { a: lam.querySelector(".tb-lam-slot[data-clave='a']"), b: lam.querySelector(".tb-lam-slot[data-clave='b']") };
    // Énfasis: lo destacado se marca en el dibujo de los lugares principales; lo demás se atenúa por CSS.
    for (const slot of [slots.a, slots.b]) {
      if (!slot) continue;
      if (paso.enfasis) slot.setAttribute("data-con-enfasis", "");
      else slot.removeAttribute("data-con-enfasis");
      slot.querySelectorAll<HTMLElement>("[data-ancla]").forEach((el) => {
        if (paso.enfasis && el.dataset.ancla === paso.enfasis) el.setAttribute("data-lam-enf", "");
        else el.removeAttribute("data-lam-enf");
      });
    }
    const puestas: Caja[] = [];
    const salida: Colocada[] = [];
    // Corchetes y líneas primero: las llamadas, que se pueden mover, buscan su lugar después.
    const orden = [...datos].sort((x, y) => Number(x.a.tipo === "llamada") - Number(y.a.tipo === "llamada"));
    for (const { a, pieza, dato } of orden) {
      if (dato === null || !pieza) continue;
      if (presentando && a.tipo === "corchete" && !a.nota.trim()) continue;
      const slot = pieza.clave === "b" ? slots.b : slots.a;
      const el = elementoDe(slot, a.ancla);
      if (!el || !slot) continue;
      const nodo = rotulosDom.current.get(a.id);
      const w = nodo?.offsetWidth ?? 0;
      const h = nodo?.offsetHeight ?? 0;
      const p = puntoDe(el, caja);
      const fijos = [...slot.querySelectorAll(FIJOS)].map(caja).filter((c) => c.w > 0);
      if (a.tipo === "corchete") {
        const el2 = a.ancla_fin ? elementoDe(slot, a.ancla_fin) : null;
        const c1 = caja(el);
        const c2 = el2 ? caja(el2) : c1;
        const x = Math.max(c1.x + c1.w, c2.x + c2.w) + 16 + a.dx;
        const y1 = Math.min(c1.y, c2.y) + 2;
        const y2 = Math.max(c1.y + c1.h, c2.y + c2.h) - 2;
        // El texto va a la derecha del corchete; si ahí pisa otra parte de la lámina (la cifra al lado de un
        // gráfico corto, el texto de apoyo), prueba debajo y arriba del corchete.
        const otras = [...lam.querySelectorAll(".tb-lam-slot, .tb-lam-lado > *, .tb-lam-apoyo")]
          .filter((e) => e !== slot && !slot.contains(e) && !e.contains(slot))
          .map(caja)
          .filter((c) => c.w > 0);
        const libre = (c: Caja) => !fueraDeLaLamina(c) && !otras.some((o) => chocan(c, o, 4)) && !fijos.some((o) => chocan(c, o, 2)) && !puestas.some((o) => chocan(c, o));
        const opciones: Caja[] = [
          { x: x + 14, y: (y1 + y2) / 2 - h / 2 + a.dy, w, h },
          { x: x - w + 4, y: y2 + 10 + a.dy, w, h },
          { x: x - w + 4, y: y1 - h - 10 + a.dy, w, h },
        ];
        const r = opciones.find(libre) ?? dentroDeLaLamina(opciones[0]);
        salida.push({ id: a.id, tipo: a.tipo, dato, nota: a.nota, caja: r, trazo: `M${x - 10} ${y1} H${x} V${y2} H${x - 10}` });
        puestas.push(r);
      } else if (a.tipo === "referencia") {
        const filas = [...slot.querySelectorAll(".tb-escala-fila, .tb-barras > li[data-ancla]")].map(caja);
        const arriba = filas.length ? Math.min(...filas.map((f) => f.y)) - 6 : p.y - 40;
        const abajo = filas.length ? Math.max(...filas.map((f) => f.y + f.h)) + 6 : p.y + 40;
        let r: Caja = { x: p.x - w / 2 + a.dx, y: abajo + 4 + a.dy, w, h };
        if (fueraDeLaLamina(r) || puestas.some((o) => chocan(r, o))) {
          const alt = [{ ...r, y: arriba - h - 6 }, { ...r, x: p.x + 10, y: (arriba + abajo) / 2 - h / 2 }, { ...r, x: p.x - w - 10, y: (arriba + abajo) / 2 - h / 2 }];
          r = alt.find((c) => !fueraDeLaLamina(c) && !puestas.some((o) => chocan(c, o))) ?? dentroDeLaLamina(r);
        }
        salida.push({ id: a.id, tipo: a.tipo, dato, nota: a.nota, caja: r, linea: { x1: p.x, y1: arriba, x2: p.x, y2: abajo } });
        puestas.push(r);
      } else {
        const manual = a.dx !== 0 || a.dy !== 0;
        const enArrastre = arrastre?.id === a.id ? arrastre : null;
        let r: Caja;
        let choca = false;
        // El punto del dato al que va la línea: el fin de la barra o, con la llamada a la derecha de las cifras, el fin de su cifra.
        let punto = p;
        if (manual) {
          r = dentroDeLaLamina({ x: p.x + a.dx, y: p.y + a.dy, w, h });
          // Una movida a mano que quedó sobre otra se recoloca sola en el hueco más cercano.
          if (puestas.some((o) => chocan(r, o))) {
            const libre = lugarLibre(r, puestas);
            if (libre) r = libre;
            else choca = true;
          }
        } else {
          const pistas = [...slot.querySelectorAll(PISTAS)].map(caja).filter((c) => c.w > 0);
          const primera = lugarDeLlamada(p.x, p.y, w, h);
          const sc = caja(slot);
          const fuera: Caja[] = [
            { x: sc.x + sc.w - w, y: sc.y - h - 6, w, h },
            { x: sc.x + sc.w - w, y: sc.y + sc.h + 6, w, h },
          ];
          // Lo que no se tapa: las cifras y rótulos del bloque, los textos de la lámina, los otros bloques y las otras
          // llamadas. Las marcas (pistas de las barras) solo si no queda otra.
          const textosFuera = [...lam.querySelectorAll(TEXTOS_DE_LA_LAMINA)].map(caja).filter((c) => c.w > 0);
          const otrosBloques = [...lam.querySelectorAll(".tb-lam-slot")].filter((e) => e !== slot && !slot.contains(e) && !e.contains(slot)).map(caja).filter((c) => c.w > 0);
          const filas = [...slot.querySelectorAll("[data-ancla]")].map(caja).filter((c) => c.w > 0);
          const caja_filas = filas.length
            ? { x: Math.min(...filas.map((f) => f.x)), y: Math.min(...filas.map((f) => f.y)), w: Math.max(...filas.map((f) => f.x + f.w)) - Math.min(...filas.map((f) => f.x)), h: Math.max(...filas.map((f) => f.y + f.h)) - Math.min(...filas.map((f) => f.y)) }
            : null;
          const cifra = el.querySelector(".tb-barra-valor, .tb-escala-total");
          const fin = cifra ? caja(cifra) : null;
          const derecha = Math.max(sc.x, ...fijos.filter((c) => c.x + c.w <= sc.x + sc.w + 1).map((c) => c.x + c.w), ...filas.map((f) => f.x + f.w));
          // De los lugares libres, el más cercano a su dato: la línea queda lo más corta posible.
          const candidatos = [
            ...[...candidatosCercanos(p.x, p.y, w, h), primera, ...candidatosDeLlamada(p.x, p.y, w, h), ...fuera].map((c) => ({ caja: c, punto: p })),
            ...candidatosEnElAire(p, w, h, { derechaDeCifras: derecha, finDeLaCifra: fin && fin.w > 0 ? fin.x + fin.w : null, filas: caja_filas, bloque: sc }),
          ];
          const elegido = elegirLugarDeLlamada(candidatos, [...fijos, ...textosFuera, ...otrosBloques, ...puestas], pistas, area);
          r = elegido.caja;
          punto = elegido.punto;
        }
        // Mientras se arrastra, el rótulo sigue al puntero desde donde estaba.
        if (enArrastre) r = { ...r, x: r.x + enArrastre.dx, y: r.y + enArrastre.dy };
        const s = salidaDeLaLinea(r, punto.x, punto.y);
        const dx = s.x - punto.x;
        const dy = s.y - punto.y;
        const largo = Math.hypot(dx, dy) || 1;
        salida.push({
          id: a.id,
          tipo: a.tipo,
          dato,
          nota: a.nota,
          caja: r,
          punto,
          origen: p,
          choca,
          linea: { x1: s.x, y1: s.y, x2: punto.x + (dx / largo) * 7, y2: punto.y + (dy / largo) * 7 },
        });
        puestas.push(r);
      }
    }
    setColocadas((prev) => (JSON.stringify(prev) === JSON.stringify(salida) ? prev : salida));
  };

  // `firma` resume las anotaciones, su dato y el énfasis: cuando cambia (otro filtro, otro texto) se mide de nuevo.
  useLayoutEffect(() => {
    colocar.current();
  }, [firma, presentando, arrastre]);

  // Se mide de nuevo después de cada pintura del bloque (cambio de filtro, mapa que termina de dibujarse) y al
  // terminar sus animaciones, como en el prototipo.
  useLayoutEffect(() => {
    const lam = laminaDe();
    if (!lam) return undefined;
    let cuadro = 0;
    let vigente = true;
    const programar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        colocar.current();
        const enCurso = typeof lam.getAnimations === "function" ? lam.getAnimations({ subtree: true }).filter((x) => x.playState === "running") : [];
        if (enCurso.length) void Promise.all(enCurso.map((x) => x.finished.catch(() => null))).then(() => vigente && colocar.current());
      });
    };
    programar();
    // El ajuste del dibujo a su caja cambia su escala sin cambiar el tamaño de su lugar: se mide otra vez.
    lam.addEventListener(EVENTO_DE_AJUSTE, programar);
    const slots = lam.querySelectorAll(".tb-lam-slot");
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(programar);
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(programar);
    slots.forEach((s) => {
      ro?.observe(s);
      mo?.observe(s, { childList: true, subtree: true });
    });
    return () => {
      vigente = false;
      cancelAnimationFrame(cuadro);
      lam.removeEventListener(EVENTO_DE_AJUSTE, programar);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [lamina]);

  // Sin anotaciones (solo énfasis) queda una marca invisible para encontrar la lámina.
  if (!paso.anotaciones.length) return <span ref={propio} className="tb-lam-anots-marca" hidden />;

  const empezar = (e: PointerEvent<HTMLSpanElement>, id: string) => {
    if (!editable || e.button !== 0) return;
    const lam = lamina.current;
    if (!lam) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const k = lam.getBoundingClientRect().width / (lam.offsetWidth || 1280) || 1;
    inicio.current = { id, x: e.clientX, y: e.clientY, k };
    setArrastre({ id, dx: 0, dy: 0 });
  };
  const mover = (e: PointerEvent<HTMLSpanElement>) => {
    const i = inicio.current;
    if (!i) return;
    setArrastre({ id: i.id, dx: (e.clientX - i.x) / i.k, dy: (e.clientY - i.y) / i.k });
  };
  /** Suelta la llamada: si quedó sobre otra anotación, se guarda en el hueco libre más cercano. */
  const soltar = (id: string, extraX: number, extraY: number) => {
    const a = paso.anotaciones.find((x) => x.id === id);
    const c = colocadas.find((x) => x.id === id);
    inicio.current = null;
    setArrastre(null);
    const origen = c?.origen ?? c?.punto;
    if (!a || !c?.caja || !origen || !alMover || (extraX === 0 && extraY === 0)) return;
    const otras = colocadas.filter((x) => x.id !== id && x.caja).map((x) => x.caja as Caja);
    // Durante el arrastre la caja ya lleva el desplazamiento; se parte de donde estaba antes.
    const desde = arrastre?.id === id ? { x: c.caja.x - arrastre.dx, y: c.caja.y - arrastre.dy } : c.caja;
    const quiere = dentroDeLaLamina({ ...c.caja, x: desde.x + extraX, y: desde.y + extraY });
    const final = lugarLibre(quiere, otras) ?? quiere;
    alMover(id, Math.round(final.x - origen.x) || 1, Math.round(final.y - origen.y) || 1);
  };
  const terminar = (e: PointerEvent<HTMLSpanElement>) => {
    const i = inicio.current;
    if (!i) return;
    soltar(i.id, (e.clientX - i.x) / i.k, (e.clientY - i.y) / i.k);
  };
  const tecla = (e: KeyboardEvent<HTMLSpanElement>, id: string) => {
    const pasos: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    const d = pasos[e.key];
    if (!d || !editable) return;
    e.preventDefault();
    e.stopPropagation();
    soltar(id, d[0], d[1]);
  };

  const porId = new Map(colocadas.map((c) => [c.id, c]));
  return (
    <div ref={(el) => { propio.current = el; }} className="tb-lam-anots" data-parte="5" data-modo-anot={editable ? "editor" : undefined}>
      <svg className="tb-lam-anot-svg" viewBox="0 0 1280 720" aria-hidden="true" focusable="false">
        {colocadas.map((c) =>
          c.trazo ? (
            <path key={c.id} d={c.trazo} className="is-corchete" />
          ) : c.tipo === "referencia" && c.linea ? (
            <path key={c.id} d={`M${c.linea.x1} ${c.linea.y1} V${c.linea.y2}`} className="is-referencia" />
          ) : c.linea && c.punto ? (
            <g key={c.id}>
              <path d={`M${c.linea.x1} ${c.linea.y1} L${c.linea.x2} ${c.linea.y2}`} className="is-llamada" />
              <circle cx={c.punto.x} cy={c.punto.y} r={5} className="is-punto" />
            </g>
          ) : null,
        )}
      </svg>
      {datos.map(({ a, dato }) => {
        if (dato === null) return null;
        const c = porId.get(a.id);
        const nota = a.nota.trim();
        if (a.tipo === "corchete" && !nota && presentando) return null;
        const movible = editable && a.tipo === "llamada";
        const texto = a.tipo === "corchete" ? nota : dato;
        return (
          <span
            key={a.id}
            ref={(el) => {
              if (el) rotulosDom.current.set(a.id, el);
              else rotulosDom.current.delete(a.id);
            }}
            className={`tb-lam-anot${c?.choca ? " is-choca" : ""}${arrastre?.id === a.id ? " is-arrastrando" : ""}`}
            data-tipo={a.tipo}
            data-colocada={c?.caja ? "" : undefined}
            style={c?.caja ? { left: `${c.caja.x}px`, top: `${c.caja.y}px` } : undefined}
            {...(movible
              ? {
                  tabIndex: 0,
                  role: "button",
                  "aria-label": `Mover la llamada: ${dato}. Flechas para moverla`,
                  onPointerDown: (e: PointerEvent<HTMLSpanElement>) => empezar(e, a.id),
                  onPointerMove: mover,
                  onPointerUp: terminar,
                  onPointerCancel: terminar,
                  onKeyDown: (e: KeyboardEvent<HTMLSpanElement>) => tecla(e, a.id),
                }
              : {})}
          >
            {texto ? <b className="tb-lam-anot-dato">{texto}</b> : null}
            {a.tipo !== "corchete" && nota ? <span className="tb-lam-anot-nota">{nota}</span> : null}
          </span>
        );
      })}
    </div>
  );
}
