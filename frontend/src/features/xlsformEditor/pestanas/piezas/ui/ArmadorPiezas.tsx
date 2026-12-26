// =============================================================================
// ArmadorPiezas: armador por piezas de Restricciones y Cálculos (port del prototipo aprobado
// tmp/revamp-armador-piezas/index.html). El modelo llega inyectado; el árbol es controlado (`valor` y `onCambio`) y la
// pestaña decide cuándo escribir. Aquí viven el lienzo, la pila, "+ Agregar requisito", "+ Exigir solo cuando…",
// Deshacer y la paleta con su ayuda. La prueba, el mensaje y la expresión XLSForm los pone la pestaña al pie.
// =============================================================================
import { useEffect, useId, useMemo, useReducer, useRef, type KeyboardEvent } from "react";
import type { ApiModelo, ClavePieza, ContextoArmador, Nodo, Restriccion, Ruta } from "../tipos";
import { camino, claveDe, dentroDe, listaEn, nodoEn, ponerRaices, type Raices } from "./arbol";
import { LienzoContexto, nombreCorto, quieto, type AccionesLienzo, type Lienzo } from "./contexto";
import { estadoInicial, reducir } from "./estado";
import * as op from "./operaciones";
import { nombrePieza, opcionesDeLista, preguntaDe } from "./opciones";
import { Paleta } from "./Paleta";
import { LienzoCalculo, LienzoRestriccion } from "./Pila";
import { useArrastre } from "./useArrastre";
import { useSiluetas } from "./useSiluetas";
import { rotuloDeAtajo } from "../../../../../lib/teclado";
import "./piezas.css";

type Comun = { modelo: ApiModelo; ctx: ContextoArmador; titulo?: string };
export type PropsArmador = Comun & (
  | { modo: "restriccion"; valor: Restriccion; onCambio: (siguiente: Restriccion) => void }
  | { modo: "calculo"; valor: Nodo | null; onCambio: (siguiente: Nodo | null) => void }
);

const raicesDe = (p: PropsArmador): Raices =>
  p.modo === "restriccion" ? { regla: p.valor.regla, cuando: p.valor.cuando } : { expr: p.valor };

export function ArmadorPiezas(props: PropsArmador) {
  const { modelo, ctx, modo } = props;
  const raices = raicesDe(props);
  const [s, despachar] = useReducer(reducir, props.modo === "restriccion" && !!props.valor.cuando, estadoInicial);
  const raiz = useRef<HTMLDivElement>(null);
  const paleta = useRef<HTMLElement>(null);
  const enfocar = useRef<string | null>(null);
  const idTitulo = useId();
  // Último árbol emitido: dos cambios seguidos antes de que la pestaña vuelva a pintar no se pisan.
  const ultimo = useRef<Raices>(raices);
  const visto = useRef(props.valor);
  if (visto.current !== props.valor) { visto.current = props.valor; ultimo.current = raices; }
  const propsRef = useRef(props);
  propsRef.current = props;
  useSiluetas(raiz);

  const nombre = useMemo(() => nombreCorto(modelo), [modelo]);
  const nombreDe = (n: Nodo | null | undefined) => nombrePieza(n, ctx, nombre);
  const exigir = s.exigir || !!raices.cuando;

  const anunciar = (t: string) => {
    despachar({ t: "anuncio", texto: "" });
    requestAnimationFrame(() => despachar({ t: "anuncio", texto: t }));
  };
  const entregar = (r: Raices) => {
    ultimo.current = r;
    const p = propsRef.current;
    if (p.modo === "restriccion") p.onCambio({ regla: r.regla ?? null, cuando: r.cuando ?? null });
    else p.onCambio(r.expr ?? null);
  };
  const emitir = (r: Raices, grupo?: string) => {
    despachar({ t: "registrar", previo: ultimo.current, grupo });
    entregar(r);
  };
  const deshacer = () => {
    const previo = s.historial[s.historial.length - 1];
    if (!previo) return anunciar("No hay nada que deshacer.");
    despachar({ t: "deshecho" });
    entregar(previo);
    anunciar("Se deshizo el último cambio.");
  };
  // Un cambio en el lienzo (operador, pregunta, cifra) que arma una comparación que mezcla unidades no se
  // aplica: queda el aviso, igual que al colocar una pieza.
  const emitirRevisado = (r: Raices, grupo?: string) => {
    const av = op.avisoDeUnidades(ultimo.current, r, ctx);
    if (av) return despachar({ t: "aviso", texto: av });
    emitir(r, grupo);
  };
  const colocar = (pieza: Nodo, sel: Ruta | null = s.sel) => {
    const r = op.colocarPieza(modelo, { raices: ultimo.current, sel, pieza, modo, exigir, ctx });
    if (!r.ok) return despachar({ t: "aviso", texto: r.aviso });
    emitir(r.raices);
    anunciar(`Se agregó: ${nombreDe(pieza)}.`);
    despachar({ t: "colocado", destino: claveDe(r.destino), siguiente: r.siguiente });
    // "colocado" borra el aviso: la nota va después, solo en la zona de aviso (que ya se anuncia por su cuenta).
    if (r.nota) despachar({ t: "aviso", texto: r.nota });
  };

  const acciones: AccionesLienzo = {
    elegir: (ruta) => despachar({ t: "elegir", ruta: s.sel && claveDe(s.sel) === claveDe(ruta) ? null : ruta }),
    poner: (ruta, valor, grupo) => emitirRevisado(ponerRaices(ultimo.current, ruta, valor), grupo),
    elegirOpcion: (ruta, campo, valor) => {
      const n = nodoEn(ultimo.current, ruta);
      if (!n || (campo !== "p1" && campo !== "pm")) return emitirRevisado(ponerRaices(ultimo.current, [...ruta, campo], valor));
      // Cambiar de pregunta vacía las opciones elegidas de la anterior.
      const siguiente: Nodo = { ...n, [campo]: valor };
      if (campo === "p1" && Array.isArray(n.ops)) siguiente.ops = [];
      if (campo === "pm" && "opm" in n) siguiente.opm = opcionesDeLista(ctx, preguntaDe(ctx, valor))[0]?.valor ?? null;
      emitir(ponerRaices(ultimo.current, ruta, siguiente));
    },
    quitar: (ruta) => {
      anunciar(`Se quitó: ${nombreDe(nodoEn(ultimo.current, ruta))}.`);
      const hecho = () => {
        emitir(op.retirarPieza(modelo, ultimo.current, ruta));
        despachar({ t: "saliendo", clave: null });
        if (s.sel && dentroDe(ruta, s.sel)) despachar({ t: "elegir", ruta: null });
      };
      if (quieto()) return hecho();
      despachar({ t: "saliendo", clave: claveDe(ruta) });
      window.setTimeout(hecho, 150);
    },
    agregarFila: (nodo, campo, fila, elegirNueva) => {
      const r = op.agregarFila(ultimo.current, nodo, campo, fila);
      emitir(r.raices);
      if (elegirNueva) despachar({ t: "elegir", ruta: r.ruta });
    },
    insertarFila: (nodo, campo, i) => {
      emitir(op.insertarFila(ultimo.current, nodo, campo, i, null));
      despachar({ t: "elegir", ruta: [...nodo, campo, i] });
    },
    quitarFila: (nodo, campo, i) => emitir(op.quitarFila(ultimo.current, nodo, campo, i)),
    agregarRequisito: () => { const r = op.agregarRequisito(ultimo.current); emitir(r.raices); despachar({ t: "elegir", ruta: r.sel }); },
    requisitoAntes: () => { const r = op.requisitoAntes(ultimo.current); emitir(r.raices); despachar({ t: "elegir", ruta: r.sel }); },
    abrirMenu: (clave) => despachar({ t: "menu", clave }),
  };

  const onExigir = (si: boolean) => {
    despachar({ t: "exigir", si });
    if (si) anunciar("Se agregó \"Se exige solo cuando\". Elegir una condición para su espacio.");
    else if (ultimo.current.cuando) emitir({ ...ultimo.current, cuando: null });
  };

  const arrastre = useArrastre({ modelo, ctx, ultimo, emitir: (r) => emitir(r), despachar, colocar, anunciar, nombre: nombreDe });

  const huecos = op.huecosDe(modelo, raices, modo, exigir);
  const elecciones = op.eleccionesPendientes(modelo, raices, modo);
  // La escritura del modelo es la fuente de verdad: si dice que la expresión no está completa, al menos falta una cosa
  // aunque el recorrido de huecos y elecciones no la encuentre.
  const hayPieza = !!raices[op.raizPrincipal(modo)];
  const completa = props.modo === "restriccion"
    ? modelo.escribirRestriccion({ regla: raices.regla ?? null, cuando: raices.cuando ?? null }, ctx).completa
    : modelo.aXlsform(raices.expr ?? null, ctx).completa;
  const contadas = op.faltantes(modelo, raices, modo, exigir);
  const faltan = hayPieza && !completa ? Math.max(1, contadas) : contadas;
  // "Ir al primero" lleva al primero en orden de lectura, sea un hueco o un control sin elegir.
  const irAlPrimero = () => {
    const sel = [
      ...huecos.map((h) => `[data-hueco="${claveDe(h.ruta)}"]`),
      ...elecciones.map(op.selectorDeEleccion),
    ].join(", ");
    const primero = sel ? raiz.current?.querySelector<HTMLElement>(sel) : null;
    if (!primero) return;
    const hueco = primero.dataset.hueco;
    if (hueco !== undefined) despachar({ t: "elegir", ruta: camino(hueco) });
    // Con el ratón, :focus-visible no se enciende y no se vería dónde quedó: se pide el anillo de foco. Chromium y
    // Electron lo admiten; el lib de TypeScript todavía no declara `focusVisible`.
    const conAnillo: FocusOptions & { focusVisible: boolean } = { focusVisible: true };
    primero.focus(conAnillo);
  };

  // El atajo de deshacer (Ctrl o Cmd + Z) actúa solo con el foco dentro del armador y fuera de un campo de texto, y no
  // sigue hasta la página: el editor deshace el libro con un listener en window, y los dos a la vez dejaban la fila
  // distinta del lienzo (hallazgo del verificador, 2026-12-03). Con el foco fuera del armador, Ctrl + Z es del libro.
  const deshacerRef = useRef(deshacer);
  deshacerRef.current = deshacer;
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
      const t = e.target as HTMLElement | null;
      if (!t || !raiz.current?.contains(t)) return;
      if (t.closest?.("input, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      e.stopPropagation();
      deshacerRef.current();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);
  useEffect(() => {
    if (!s.nuevo) return;
    const t = window.setTimeout(() => despachar({ t: "nuevoVisto" }), 260);
    return () => window.clearTimeout(t);
  }, [s.nuevo]);
  useEffect(() => {
    if (!enfocar.current) return;
    raiz.current?.querySelector<HTMLElement>(enfocar.current)?.focus();
    enfocar.current = null;
  });

  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    // Alt + flecha arriba o abajo sube o baja el requisito que tiene el foco.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      const el = t.closest<HTMLElement>("[data-camino-req],[data-camino]");
      const clave = el?.dataset.caminoReq ?? el?.dataset.camino;
      if (!clave) return;
      const r = op.moverFila(ultimo.current, camino(clave), e.key === "ArrowUp" ? -1 : 1);
      if (!r) return;
      e.preventDefault();
      emitir(r.raices);
      const j = Number(r.ruta[r.ruta.length - 1]);
      const n = listaEn(r.raices, r.ruta.slice(0, -1)).length;
      despachar({ t: "colocado", destino: claveDe(r.ruta), siguiente: s.sel });
      anunciar(`Requisito movido al lugar ${j + 1} de ${n}.`);
      enfocar.current = `[data-camino-req="${claveDe(r.ruta)}"], [data-camino="${claveDe(r.ruta)}"]`;
      return;
    }
    if (e.key === "Escape" && s.sel && !s.menu && !s.ayuda) { despachar({ t: "elegir", ruta: null }); }
  };

  const destino = s.arrastre?.mover
    ? "Soltar aquí para quitar el bloque."
    : s.aviso ?? (s.sel
      ? nodoEn(raices, s.sel) ? "El bloque que se elija reemplaza al marcado." : "Se coloca en el espacio elegido."
      : s.arrastre ? (s.arrastre.forma === "bool" ? "Soltarlo en un espacio de condición, junto a otro bloque o en \"Agregar requisito\"." : "Soltarlo en un espacio de valor o sobre otro valor para reemplazarlo.") : "");

  const lienzo: Lienzo = {
    modelo, ctx, modo, raices, sel: s.sel, nuevo: s.nuevo, menu: s.menu, saliendo: s.saliendo, soloLectura: false, acciones,
  };
  const titulo = props.titulo ?? (modo === "restriccion" ? "Armar la regla" : "Armar el cálculo");

  return (
    <LienzoContexto.Provider value={lienzo}>
      <div ref={raiz} className="armador-piezas armador-ambito" data-arrastra={s.arrastre?.forma} onKeyDown={teclado} {...arrastre}
        data-qa-geometry-group="xlsform/armador-piezas" data-qa-geometry-contract="intrinsic">
        <section className="armador__lienzo vidrio" aria-labelledby={idTitulo} data-qa-geometry-member="">
          <div className="panel__cab">
            <h2 id={idTitulo}>{titulo}</h2>
            <button type="button" className="btn btn--deshacer" title={rotuloDeAtajo("Deshacer", "Z")} disabled={!s.historial.length} onClick={deshacer}>Deshacer</button>
            {faltan > 0 && (
              <button type="button" className="chip chip--aviso chip--btn" onClick={irAlPrimero}>
                {faltan === 1 ? "Falta 1 por completar" : `Faltan ${faltan} por completar`}, ir al primero
              </button>
            )}
          </div>
          <div className="cuerpo-regla">
            <div className="lienzo" data-qa-geometry-capacity="owned">
              {modo === "restriccion" ? <LienzoRestriccion exigir={exigir} onExigir={onExigir} /> : <LienzoCalculo nombre={ctx.actual.nombre} />}
              {modo === "calculo" && !raices.expr && (
                <p className="vacio-guia">Arrastrar un valor de la paleta al espacio, o elegir el espacio y luego el bloque.</p>
              )}
            </div>
          </div>
        </section>
        <Paleta ref={paleta} modelo={modelo} ctx={ctx} buscar={s.buscar} verPreguntas={s.verPreguntas} destino={destino}
          aviso={!!s.aviso && !s.arrastre} papelera={!!s.arrastre?.mover} ayuda={s.ayuda}
          onBuscar={(texto) => despachar({ t: "buscar", texto })} onVerPreguntas={() => despachar({ t: "verPreguntas" })}
          onPieza={(k: ClavePieza) => colocar(modelo.crear(k, ctx))} onPregunta={(n) => colocar(modelo.crearPregunta(n))}
          onAyuda={(k) => { if (k !== s.ayuda) despachar({ t: "ayuda", k }); }} />
        <p className="pulso-sr-only" aria-live="polite" data-anuncio="">{s.anuncio}</p>
      </div>
    </LienzoContexto.Provider>
  );
}
