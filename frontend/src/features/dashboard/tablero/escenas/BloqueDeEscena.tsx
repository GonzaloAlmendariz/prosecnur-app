/**
 * Un bloque en su lugar de la escena: el componente real del tablero, vuelto a dibujar a la caja de
 * su composición con la presentación de lámina (letra mayor, sin controles del tablero). Nunca se
 * amplía como imagen: crece hasta llenar su caja entre la escala mayor de su lugar y la menor legible, y queda
 * centrado (`ajuste.ts`); lo que con la menor no cabe se dice ("y 4 más"), sin cortar una fila.
 *
 * En una escena de varios bloques cada uno lleva su rótulo; en una comparación, el de su lado.
 * Un bloque que la escena no puede comparar lo dice. Uno comparado toma la forma de la regla
 * (`formaComparada.ts`) y se dibuja con su Total (`bloques/comparado/`: barras pegadas, apiladas y mapa de calor en
 * `CruceComparado.tsx`, puntos en `PuntosPorGrupo.tsx`, cifras y lista en `CifrasPorGrupo.tsx`); si esa forma es de una
 * tanda que la app todavía no dibuja, se compara con el respaldo de antes de la tanda 1 o, sin él, queda sin comparar
 * con el motivo a la vista. Lo que no está (bloque borrado, cifras que el
 * tablero publicado no trae) se dice dentro de su caja (C3).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { Maximize2 as Maximize } from "../../../../vendor/lucide-react";
import { armarComparado, contextoDeComparado, tipoDeComparar, type DatosComparados } from "../bloques/comparado/comparado";
import { cifrasPorGrupo, indicadorDeLaCifra, type CifrasPorGrupo as Cifras } from "../bloques/comparado/cifras";
import { CifrasPorGrupo } from "../bloques/comparado/CifrasPorGrupo";
import { CruceComparado } from "../bloques/comparado/CruceComparado";
import { PuntosPorGrupo } from "../bloques/comparado/PuntosPorGrupo";
import { EstadoVacio } from "../bloques/estados";
import { componenteDe } from "../bloques/registro";
import { conRespaldo, FAMILIA, formaEnLaApp, type FormaComparada, type FormaDibujada, type FormasDeLaEscena } from "./formaComparada";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import type { Bloque, Celda, MinimoCasos, Resultado } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena, OpcionDeEscena } from "./fuente";
import { avisoNoPublicado } from "./fuente";
import type { LugarDeBloque } from "./reparto";

export type BloqueDeEscenaProps = {
  entrada: EntradaResuelta;
  lugar: LugarDeBloque;
  carga: CargaDeEscena;
  contexto: ContextoDeBloque | null;
  /** Rótulo sobre el bloque (varios bloques o comparación). */
  rotulo: string | null;
  /** Nota bajo el rótulo: por qué no se compara. */
  nota: string | null;
  /** Lugar de anotaciones (`a`, `b`): `Anotaciones` mide dentro de él. */
  claveDeAnotacion?: "a" | "b";
  avisoSinBloque: { titulo: string; detalle: string };
  /** Códigos de sus filas en el orden en que se quedan si no caben todas (`ajuste.ts`). */
  prioridad?: readonly string[];
  /** No se ve en esta capa (sigue en la escena siguiente y vuela en la otra). */
  oculto?: boolean;
  /**
   * Responder en vivo: clic, toque, Intro, Espacio, la tecla de menú o Mayús+F10 en una opción del gráfico. La opción
   * la dice el propio bloque al pasar el puntero o el foco por ella (`alResaltar`, el mismo camino que el clic del
   * lector publicado), con su celda.
   */
  alOpcion?: (opcion: OpcionDeEscena) => void;
  /** Responder en vivo: la opción marcada en este gráfico (la del menú abierto, la de la tarjeta o la resaltada). */
  marca?: Resaltado;
  /** Responder en vivo: la respuesta pedida espera las cifras de este gráfico (la señal se ve sobre él). */
  esperando?: boolean;
  /** Presentar en la app: pone este gráfico en foco (con su botón); sin esto, el gráfico no se puede enfocar. */
  alFoco?: () => void;
  /** El gráfico se puede poner en foco, o ya lo está (los gestos lo reconocen por él). */
  enfocable?: boolean;
  /** Nombre del gráfico, para el botón "Foco". */
  nombre?: string;
  /** Comparado: la carga del gráfico sin comparar con el mismo filtro (`EntradaResuelta.total`). */
  cargaTotal?: CargaDeEscena | null;
  /** Forma común de los gráficos comparados de la escena, por familia (`formaDeLaEscena`); sin ella, la de cada uno. */
  formaComun?: FormasDeLaEscena | null;
};

const CLASE_DE_FORMA = { cifra: " is-cifra", cifras: " is-tres", burbujas: " is-mapa" } as const;

type EntradaComparada = Pick<EntradaResuelta, "comparado" | "vista" | "original">;

/** El gráfico comparado con todas sus cifras: sus filas, sus grupos y su Total. `null` mientras falte alguna. */
export function datosDelComparado(x: EntradaComparada, carga: CargaDeEscena, cargaTotal: CargaDeEscena | null | undefined, minimo: Pick<MinimoCasos, "insuficiente">): { r: Resultado; datos: DatosComparados } | null {
  if (!x.comparado || !x.vista || !x.original || carga.estado !== "listo" || !carga.resultado) return null;
  // Nada se parte hasta tener todas las cifras: el Total se espera; si no llega (error, no publicado), se dibuja sin él.
  if (cargaTotal?.estado === "cargando") return null;
  const total = cargaTotal?.estado === "listo" ? cargaTotal.resultado : null;
  return { r: carga.resultado, datos: armarComparado(carga.resultado, total, x.original, minimo) };
}

/**
 * La forma del gráfico comparado en su lugar (`formaComparada.ts`): la de la regla, con sus grupos, sus filas y el
 * largo de sus rótulos. `null` si no es un gráfico comparado con sus cifras.
 */
export function formaQueCabe(x: EntradaComparada, carga: CargaDeEscena, lugar: Pick<LugarDeBloque, "w" | "h">, cargaTotal?: CargaDeEscena | null): FormaComparada | null {
  const listo = datosDelComparado(x, carga, cargaTotal, { insuficiente: 0 });
  return listo ? formaDeLosDatos(x.original, listo.datos, lugar) : null;
}

function formaDeLosDatos(original: Bloque | null, datos: DatosComparados, lugar: Pick<LugarDeBloque, "w" | "h">): FormaComparada | null {
  const tipo = original ? tipoDeComparar(original) : null;
  if (!tipo || !original) return null;
  const multiple = original.tipo === "multiple" || original.consulta?.medida === "multiple";
  return formaEnLaApp(contextoDeComparado(tipo, datos, lugar, multiple));
}

/** Con la forma común de la escena (si este gráfico la admite), la que se dibuja. */
export function formaConLaEscena(propia: FormaComparada, comun: FormasDeLaEscena | null | undefined): FormaComparada {
  const deLaFamilia = comun?.get(FAMILIA[propia.contexto.tipo]) ?? null;
  return deLaFamilia ? formaEnLaApp(propia.contexto, deLaFamilia) : propia;
}

/** Cómo se marca el lugar de un comparado para el ajuste y el vuelo de la escena. */
const MARCA_DE_FORMA: Readonly<Record<FormaDibujada, string>> = { pegadas: "agrupadas", apiladas: "apiladas", calor: "calor", calorGirado: "calor-girado", puntos: "puntos", lista: "lista", cifras: "cifras" };

/**
 * Una cifra, un hallazgo o un promedio en cifras o en lista: la cifra que se compara y la de cada grupo. Si no se puede
 * saber qué cifra se compara (sin código y sin la opción de más casos), la forma pasa a su respaldo (`conRespaldo`).
 */
export function decisionConCifras(decision: FormaComparada, original: Bloque, datos: DatosComparados, r: Resultado, minimo: Pick<MinimoCasos, "suprimir">): { decision: FormaComparada; cifras: Cifras | null } {
  if (decision.dibujo !== "cifras" && decision.dibujo !== "lista") return { decision, cifras: null };
  const que = indicadorDeLaCifra(original, datos.resultadoTotal ?? null, minimo);
  if (!que) return { decision: conRespaldo(decision), cifras: null };
  return { decision, cifras: cifrasPorGrupo(r, datos.resultadoTotal ?? null, datos.grupos, que) };
}

/** Solo las partes de las preguntas del tramo de una escala (se eligen, no se calculan). */
function cargaDelTramo(carga: CargaDeBloque, vista: Bloque, original: Bloque): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || vista.tipo !== "escala" || vista === original) return carga;
  const propias = new Set(vista.consulta?.variables ?? []);
  if (propias.size === (original.consulta?.variables.length ?? 0) || !carga.resultado.partes.length) return carga;
  return { ...carga, resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => propias.has(p.clave)) } };
}

/** El gráfico comparado en la forma que le toca. Cifras y lista sin su cifra no llegan aquí: pasan a su respaldo. */
function ComparadoDibujado({ forma, props, datos, cifras, original }: { forma: FormaDibujada; props: BloqueProps; datos: DatosComparados; cifras: Cifras | null; original: Bloque }) {
  if (forma === "puntos") return <PuntosPorGrupo {...props} datos={datos} />;
  if (forma === "cifras" || forma === "lista") return cifras ? <CifrasPorGrupo {...props} datos={datos} cifras={cifras} original={original} forma={forma} /> : null;
  return <CruceComparado {...props} datos={datos} forma={forma} />;
}

export function BloqueDeEscena({ entrada, lugar, carga, contexto, rotulo, nota, claveDeAnotacion, avisoSinBloque, oculto, prioridad, alOpcion, marca = null, esperando = false, cargaTotal = null, formaComun = null, alFoco, enfocable = alFoco !== undefined, nombre = "" }: BloqueDeEscenaProps) {
  // La opción bajo el puntero o con el foco, con su celda. El clic llega de la marca del gráfico (que tiene su propio foco
  // y responde a Intro y Espacio), así que se escucha en el lugar del bloque y no lo vuelve un control.
  const encima = useRef<{ r: NonNullable<Resaltado>; celda: Celda | null } | null>(null);
  const lugarDelBloque = useRef<HTMLDivElement | null>(null);
  const alOpcionRef = useRef(alOpcion);
  alOpcionRef.current = alOpcion;
  const cargaRef = useRef(carga);
  cargaRef.current = carga;
  const conOpcion = alOpcion !== undefined;
  const idDelBloque = entrada.entrada.bloque;
  const ladoDelBloque = entrada.entrada.lado;
  useEffect(() => {
    const el = lugarDelBloque.current;
    if (!el || !conOpcion) return undefined;
    // Cada opción que se enfoca abre un menú: lo dice a quien navega con el teclado.
    el.querySelectorAll('[data-marca="si"][tabindex]').forEach((m) => m.setAttribute("aria-haspopup", "menu"));
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const m = t?.closest('[data-marca="si"]');
      if (!m) return;
      // La marca tocada dice su opción (`detalleDelBloque.tsx`, al bajar el puntero): con un toque el puntero ya salió de ella.
      const antes = encima.current;
      encima.current = null;
      m.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: -1 }));
      const r = encima.current ?? antes;
      encima.current = antes;
      if (!r) return;
      const c = cargaRef.current;
      // Un clic que dispara el teclado (Intro, Espacio) no tiene punto: la flecha del menú apunta al centro.
      const punto = e.detail === 0 ? null : { x: e.clientX, y: e.clientY };
      alOpcionRef.current?.({ bloque: idDelBloque, lado: ladoDelBloque, categoria: r.r, celda: r.celda, resultado: c.estado === "listo" ? c.resultado : null, elemento: m, punto });
    };
    // La tecla de menú y Mayús+F10 abren el menú de la opción enfocada, como Intro.
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t?.closest('[data-marca="si"]') || !(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
      e.preventDefault();
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    };
    el.addEventListener("click", alClic);
    el.addEventListener("keydown", alTeclear);
    return () => {
      el.removeEventListener("click", alClic);
      el.removeEventListener("keydown", alTeclear);
    };
  });
  const estilo: CSSProperties = { left: `${lugar.x}px`, top: `${lugar.y}px`, width: `${lugar.w}px`, height: `${lugar.h}px` };
  const forma = entrada.comparado ? "" : entrada.entrada.forma ? CLASE_DE_FORMA[entrada.entrada.forma] : "";
  const comun = {
    "data-esc-clave": entrada.clave,
    "data-oculto": oculto ? "" : undefined,
    "data-tenue": lugar.tenue ? "" : undefined,
    "data-principal": lugar.principal ? "" : undefined,
    "data-clave": claveDeAnotacion,
    style: estilo,
  };
  // Comparado: la forma que le toca con todas sus cifras. Una forma que la app todavía no dibuja se compara con su
  // respaldo; sin él, deja el gráfico sin comparar y la nota dice por qué.
  const listo = entrada.comparado && contexto && !lugar.tenue ? datosDelComparado(entrada, carga, cargaTotal, contexto.minimo) : null;
  const propia = listo ? formaDeLosDatos(entrada.original, listo.datos, lugar) : null;
  const conLaEscena = propia ? formaConLaEscena(propia, formaComun) : null;
  const { decision, cifras } = conLaEscena && listo && entrada.original && contexto ? decisionConCifras(conLaEscena, entrada.original, listo.datos, listo.r, contexto.minimo) : { decision: conLaEscena, cifras: null };
  const formaDibujada = decision?.dibujo ?? null;
  const sinDibujo = decision !== null && !decision.enLaApp;
  const notaVisible = nota ?? (sinDibujo ? decision.motivo : null);
  const cabeza = rotulo || notaVisible ? (
    <span className="tb-esc-bloque-cab">
      {rotulo ? <span className="tb-esc-rot">{rotulo}</span> : null}
      {notaVisible ? <span className="tb-esc-nota">{notaVisible}</span> : null}
    </span>
  ) : null;
  const { vista, original } = entrada;
  // En la vista general, un bloque que la escena no lista marca su lugar con su nombre, atenuado.
  if (lugar.tenue) {
    return (
      <div className="tb-esc-bloque tb-lam-slot is-lugar" {...comun}>
        {cabeza}
      </div>
    );
  }
  // Sin dibujo comparado, el gráfico sin comparar con su propia carga (la del Total).
  const cargaDibujo: CargaDeEscena = sinDibujo ? (cargaTotal ?? { estado: "cargando" }) : entrada.comparado && !listo && carga.estado === "listo" ? { estado: "cargando" } : carga;
  // El menú de una opción lee las cifras del gráfico que se ve.
  if (sinDibujo) cargaRef.current = cargaDibujo;
  if (!vista || !original || !contexto || cargaDibujo.estado === "no_publicado") {
    const aviso = cargaDibujo.estado === "no_publicado" ? avisoNoPublicado(cargaDibujo) : avisoSinBloque;
    return (
      <div className="tb-esc-bloque tb-lam-slot is-vacio" {...comun}>
        {cabeza}
        <EstadoVacio titulo={aviso.titulo} detalle={aviso.detalle} />
      </div>
    );
  }
  const dibujo = sinDibujo ? (entrada.vistaSinComparar ?? original) : vista;
  const Componente = componenteDe(dibujo.tipo);
  // Un filtro sobre la pregunta del propio bloque no lo parte: el bloque muestra el total y marca esa opción (una
  // dona la destaca y atenúa las demás, como las barras con la opción elegida).
  const preguntas = vista.consulta?.variables ?? [];
  const propio = entrada.filtro.find((f) => preguntas.length === 1 && preguntas[0] === f.variable) ?? null;
  const alResaltar = alOpcion
    ? (r: Resaltado, celda?: Celda) => {
        encima.current = r ? { r, celda: celda ?? null } : null;
      }
    : undefined;
  const resaltadoDelBloque: Resaltado = marca ?? (propio ? { variable: propio.variable, codigo: propio.codigo } : null);
  return (
    <div
      className={`tb-esc-bloque tb-lam-slot is-grafico${forma}${alOpcion ? " is-vivo" : ""}${enfocable ? " is-enfocable" : ""}`}
      {...comun}
      data-alto={lugar.h}
      data-zoom-max={lugar.zoom}
      data-zoom-min={lugar.zoomMin}
      data-zoom-preferido={lugar.zoomPreferido}
      data-prioridad={prioridad?.length ? JSON.stringify(prioridad) : undefined}
      data-forma-comparada={formaDibujada ? MARCA_DE_FORMA[formaDibujada] : entrada.comparado && !sinDibujo && dibujo.tipo === "cruce" ? "agrupadas" : undefined}
      data-esperando={esperando ? "" : undefined}
      aria-busy={esperando || undefined}
      ref={lugarDelBloque}
    >
      {alFoco ? (
        <span className="tb-esc-foco-caja">
          <button type="button" className="tb-esc-foco" aria-label={`Foco: ${nombre}`} title="Foco (Z)" onClick={alFoco}>
            <Maximize aria-hidden="true" />
            Foco
          </button>
        </span>
      ) : null}
      {cabeza}
      <div className="tb-lam-bloque" data-tipo={dibujo.tipo} style={{ "--lam-zoom": lugar.zoom } as CSSProperties}>
        {formaDibujada && listo ? (
          <ComparadoDibujado forma={formaDibujada} props={{ bloque: dibujo, carga: cargaDibujo, contexto, resaltado: resaltadoDelBloque, alResaltar }} datos={listo.datos} cifras={cifras} original={original} />
        ) : (
          <Componente bloque={dibujo} carga={cargaDelTramo(cargaDibujo, dibujo, original)} contexto={contexto} resaltado={resaltadoDelBloque} alResaltar={alResaltar} />
        )}
      </div>
      {esperando ? <span className="tb-esc-espera" aria-hidden="true" /> : null}
    </div>
  );
}
