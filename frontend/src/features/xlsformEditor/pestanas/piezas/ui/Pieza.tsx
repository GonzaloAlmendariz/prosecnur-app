// Piezas del lienzo (port de `hueco()`, `slot()` y `pieza()` del prototipo). Hexágono = condición, píldora = valor.
// La frase de cada pieza sale de su plantilla de tokens; el conector baja junto con la pieza que introduce ("tramo").
import { Fragment, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { GripVertical, X } from "../../../../../vendor/lucide-react";
import type { Forma as FormaDeNodo, Nodo, Ruta } from "../tipos";
import { claveDe, mismaRuta } from "./arbol";
import { useLienzo } from "./contexto";
import { Cifra, Decimales, Puntos, Rango, TextoLibre } from "./Controles";
import { Lista, Multiple, TipoIcono } from "./Desplegable";
import { Casos, Equivalencias, Grupo, ListaValores } from "./Marcos";
import { esCalculo, MarcaCalculo } from "./PanelCalculo";
import { dentroDeVueltas, opcionesCampo, opcionesDeLista, opcionesDeNodo, opcionesPreguntas, preguntaDe, tonoTipo } from "./opciones";
import { NotaEjemplo, Partes } from "./Partes";

const forma2 = (f: FormaDeNodo) => (f === "condicion" ? "bool" : "val");

export function Forma() {
  return <svg className="forma" aria-hidden="true" focusable="false"><path /></svg>;
}

export function Hueco({ ruta, forma, rot }: { ruta: Ruta; forma: FormaDeNodo; rot?: string }) {
  const L = useLienzo();
  const sel = mismaRuta(L.sel, ruta);
  const txt = sel ? "Elegir un bloque de la paleta" : rot ?? (forma === "condicion" ? "condición" : "valor");
  const f = forma2(forma);
  return (
    <button type="button" className={`hueco hueco--${f}`} data-silueta={forma === "condicion" ? "hueco-condicion" : "hueco-valor"}
      data-hueco={claveDe(ruta)} data-forma={f} aria-pressed={sel} aria-label={`Espacio vacío para ${txt}`}
      onClick={() => L.acciones.elegir(ruta)}>
      <Forma /><span>{txt}</span>
    </button>
  );
}

export function Slot({ nodo, ruta, forma, rot }: { nodo: Nodo | null | undefined; ruta: Ruta; forma: FormaDeNodo; rot?: string }) {
  return nodo ? <Pieza nodo={nodo} ruta={ruta} /> : <Hueco ruta={ruta} forma={forma} rot={rot} />;
}

export function Quitar({ ruta, etiqueta = "Quitar el bloque", clase = "pz__x", onQuitar }: { ruta?: Ruta; etiqueta?: string; clase?: string; onQuitar?: () => void }) {
  const L = useLienzo();
  return (
    <button type="button" className={clase} aria-label={etiqueta} onClick={() => (onQuitar ? onQuitar() : ruta && L.acciones.quitar(ruta))}>
      <X aria-hidden="true" />
    </button>
  );
}

export function Asa({ ruta }: { ruta: Ruta }) {
  const L = useLienzo();
  return (
    <span className="pz__asa" draggable={!L.soloLectura} data-mover={claveDe(ruta)} title="Arrastrar" aria-hidden="true">
      <GripVertical />
    </span>
  );
}

/** Clases comunes de una pieza: forma, familia, recién puesta, elegida y saliendo. */
export function useClases(nodo: Nodo, ruta: Ruta): { clave: string; extra: string } {
  const L = useLienzo();
  const clave = claveDe(ruta);
  const extra = [L.nuevo === clave ? "pz--nueva" : "", mismaRuta(L.sel, ruta) ? "pz--elegida" : "", L.saliendo === clave ? "pz--sale" : ""]
    .filter(Boolean).join(" ");
  return { clave, extra };
}

export function Pieza({ nodo, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const sp = L.modelo.PIEZAS[nodo.k];
  if (!sp) return null;
  if (sp.pila) return <Grupo nodo={nodo} ruta={ruta} />;
  if (sp.lista) return <ListaValores nodo={nodo} ruta={ruta} />;
  if (sp.eqv) return <Equivalencias nodo={nodo} ruta={ruta} />;
  if (sp.casos) return <Casos nodo={nodo} ruta={ruta} />;
  return <PiezaFrase nodo={nodo} ruta={ruta} />;
}

const esHueco = (t: string | undefined) => !!t && /^[$?#]/.test(t);
const CORTA_TRAMO = ["@fmt", "@ps", "@ops", "@pts"];

function PiezaFrase({ nodo: n, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const { modelo, ctx } = L;
  const sp = modelo.PIEZAS[n.k];
  const { clave, extra } = useClases(n, ruta);
  const valor = sp.forma === "valor";
  const restriccion = ctx.modo === "restriccion";
  const enVueltas = restriccion && dentroDeVueltas(L.raices, ruta);
  const campo = (k: string): unknown => (n as unknown as Record<string, unknown>)[k];
  const elegirValor = (e: MouseEvent) => {
    if (!valor || L.soloLectura) return;
    if ((e.target as HTMLElement).closest("button, input, .cifra, .rango, .dd")) return;
    e.stopPropagation();
    L.acciones.elegir(ruta);
  };
  const marco = (cls: string, hijos: ReactNode, estilo?: CSSProperties) => (
    <span className={`pz ${cls} ${extra}`.trim()} data-silueta={valor ? "valor" : "condicion"} data-camino={clave}
      role="group" aria-label={sp.nombre} tabIndex={-1} style={estilo} onClick={elegirValor}>
      <Forma /><Asa ruta={ruta} />{hijos}<Quitar ruta={ruta} />
    </span>
  );
  const base = `pz--${valor ? "val" : "bool"} c-${sp.categoria}${n.k === "formato" ? " pz--fmt" : ""}`;

  if (n.k === "resp" && restriccion) {
    return marco(`pz--val c-valor ficha-preg ficha-preg--resp`, <><TipoIcono tipo={ctx.actual.tipo} /><span>la respuesta</span></>,
      { "--t": tonoTipo(ctx.actual.tipo) } as CSSProperties);
  }
  if (n.k === "entre" && n.lo?.k === "num" && n.hi?.k === "num") {
    const lo = Number(n.lo.v ?? 0), hi = Number(n.hi.v ?? 0);
    return marco(base, <>
      <Slot nodo={n.a} ruta={[...ruta, "a"]} forma="valor" />
      <span>está entre</span>
      <Cifra ruta={[...ruta, "lo", "v"]} valor={n.lo.v} etiqueta="Desde" />
      {/* Se lee como frase, "está entre 18 y 90", y la barra va después: entre las dos cifras partía la frase y el
          segundo número caía a otra línea (2026-12-07). */}
      <span>y</span>
      <Cifra ruta={[...ruta, "hi", "v"]} valor={n.hi.v} etiqueta="Hasta" />
      <Rango ruta={ruta} lo={lo} hi={hi} />
    </>);
  }
  if ((n.k === "max" || n.k === "min" || n.k === "exacto") && restriccion) {
    const total = opcionesDeLista(ctx, ctx.actual).length || 5;
    const cuanto = n.k === "max" ? "como máximo" : n.k === "min" ? "al menos" : "exactamente";
    // La misma frase que la lectura: "en la respuesta se marca exactamente 1 opción", "se marcan como máximo 3 opciones".
    return marco(base, <><span className="pz__frase">en la respuesta {verboMarca(n)} {cuanto}</span><Puntos ruta={ruta} n={n.n ?? 1} total={total} /></>);
  }
  // Una pregunta que es un cálculo lo dice junto a su fx, y la marca abre su fórmula (punto 2 de Gonzalo, 2026-12-04).
  if (n.k === "preg" && n.id && esCalculo(preguntaDe(ctx, n.id)?.tipo)) {
    return marco(`${base} pz--calculo`, <>
      <MarcaCalculo nombre={n.id} modelo={modelo} inerte={L.soloLectura} />
      <Lista ruta={ruta} campo="id" opciones={opcionesCampo("id", n, ctx, enVueltas)} valor={n.id} etiqueta="Pregunta" />
    </>);
  }
  if (n.k === "redondear") {
    return marco(base, <><span>redondear</span><Slot nodo={n.a} ruta={[...ruta, "a"]} forma="valor" /><Decimales ruta={ruta} n={n.n ?? 0} /></>);
  }

  const token = (t: string, ti: number): ReactNode => {
    const k = t.slice(1);
    const key = `${ti}-${t}`;
    const sub = [...ruta, k];
    switch (t[0]) {
      case "$": return <Slot key={key} nodo={campo(k) as Nodo | null} ruta={sub} forma="valor" />;
      case "?": return <Slot key={key} nodo={campo(k) as Nodo | null} ruta={sub} forma="condicion" />;
      case "#": return <Cifra key={key} ruta={sub} valor={campo(k) as number | undefined} etiqueta="Número" />;
      case "&": return <TextoLibre key={key} ruta={sub} valor={String(campo(k) ?? "")} etiqueta="Texto" />;
      case "%": return <TextoDependiente key={key} nodo={n} k={k} />;
      case "@": {
        if (k === "fmt") return <Fragment key={key}><Partes nodo={n} ruta={ruta} /><NotaEjemplo partes={n.partes ?? []} /></Fragment>;
        if (k === "ps") return <Multiple key={key} ruta={ruta} campo="ps" opciones={opcionesPreguntas(n, ctx)} valores={n.ps ?? []} etiqueta="Preguntas" union=", " />;
        if (k === "ops") return <Multiple key={key} ruta={ruta} campo="ops" opciones={opcionesDeNodo(n, ctx)} valores={n.ops ?? []} etiqueta="Opciones" union=" o " />;
        return <Lista key={key} ruta={ruta} campo={k} opciones={opcionesCampo(k, n, ctx, enVueltas)} valor={campo(k) as string | null} etiqueta={ETIQUETA[k] ?? "Elegir"} />;
      }
      default: return <span key={key}>{t === "decimales" && n.n === 1 ? "decimal" : t}</span>;
    }
  };
  // El conector baja junto con la pieza que introduce ("y [B]", "dividido entre [B]"); nunca queda solo al final de una línea.
  const hijos: ReactNode[] = [];
  let tramo: ReactNode[] | null = null;
  const tpl = sp.plantilla;
  for (let ti = 0; ti < tpl.length; ti++) {
    const t = tpl[ti];
    if (ti > 0 && esHueco(tpl[ti + 1]) && !/^[$?#&%]/.test(t) && !CORTA_TRAMO.includes(t)) tramo = [];
    const el = token(t, ti);
    if (tramo) tramo.push(el); else hijos.push(el);
    if (tramo && esHueco(t)) { hijos.push(<span key={`tramo-${ti}`} className="tramo">{tramo}</span>); tramo = null; }
  }
  if (tramo) hijos.push(...tramo);
  return marco(base, <>{hijos}</>);
}

const ETIQUETA: Record<string, string> = {
  op: "Comparación", aop: "Operación", id: "Pregunta", pm: "Pregunta de opción múltiple", pc: "Código de opción",
  pr: "Pregunta de la repetición", pf: "Pregunta de fecha", rep: "Repetición", ff: "Formato de fecha", p1: "Pregunta",
  opcion: "Opción", opm: "Opción",
};

/** Verbo de las piezas de cantidad de opciones, en concordancia con la cantidad que muestran los puntos. */
const verboMarca = (n: Nodo) => (n.n === 1 ? "se marca" : "se marcan");

function TextoDependiente({ nodo: n, k }: { nodo: Nodo; k: string }) {
  const { ctx } = useLienzo();
  if (k === "sola") return <span>{(n.ops?.length ?? 0) > 1 ? "no se marcan junto con otras" : "no se marca junto con otras"}</span>;
  if (k === "marca") return <span>{verboMarca(n)}</span>;
  if (k === "vueltas") return <span>{n.n === 1 ? "vuelta cumple que" : "vueltas cumplen que"}</span>;
  if (k === "es") return <span>{preguntaDe(ctx, n.p1)?.tipo === "select_multiple" ? "incluye" : "es"}</span>;
  if (k === "rep") {
    const rep = preguntaDe(ctx, n.pr)?.repeticion;
    return <span className="rep-nombre">{(rep && ctx.repeticiones[rep]) || "la repetición"}</span>;
  }
  return null;
}
