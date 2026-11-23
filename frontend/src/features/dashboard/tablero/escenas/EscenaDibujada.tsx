/**
 * Una escena con bloques, dibujada en su lámina de 1280 x 720 (prototipo aprobado, `escenario.js`
 * y `2-escenario.css`): marco constante (ceja con las fichas del estado y titular arriba, pie con
 * la base y el número, logo arriba a la derecha), los bloques en el reparto de su composición, la
 * capa de presentación y las anotaciones ancladas por código.
 *
 * Este componente solo dibuja: las cajas, las cifras y el movimiento los decide `Escenario`. La
 * opción resaltada vale para todos los bloques que tengan ese código.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { forwardRef, useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import "../bloques/animacion/animacion.css";
import "../bloques/bloques.css";
import "../lector/publicado/tema.css";
import "../vista/laminas.css";
import { tituloDelBloque } from "../bloques/BloqueMarco";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../modelo/bases";
import { contextoDeBloque, type CargaDeBloque, type ContextoDeBloque } from "../modelo/contratoVista";
import { indiceDeEscenas, pasoDeEscena } from "../modelo/escenas";
import { dosCifras, type PiezaDeLamina, type PiezasDeLamina } from "../modelo/maquetas";
import { rotuloCorto } from "../modelo/rotulos";
import type { Anotacion, ElementoForma, ElementoImagen, Filtro, Pagina, Paso } from "../modelo/tipos";
import { Anotaciones, EVENTO_DE_AJUSTE } from "../vista/Anotaciones";
import { ajustarLamina, rotuloDeFiltroDe } from "../vista/Lamina";
import { ajustarBloquesDeEscena } from "./ajuste";
import { useCifrasQueEsperan } from "./cifrasQueEsperan";
import { BloqueDeEscena, formaQueCabe } from "./BloqueDeEscena";
import { formaDeLaEscena, type FormaComparada } from "./formaComparada";
import { CapaLibre, citaConTexto, PiezasDeTexto, type CifraConCarga, type PiezaDeTexto } from "./CapaDePresentacion";
import type { EntradaResuelta, EscenaResuelta, LugarDeCarga } from "./entradas";
import { CARGANDO, type CargaDeEscena, type CargasDeGrupos, type FuenteDeEscenas } from "./fuente";
import { caberEnDosLineas, fichasDelEstado, sinCompararEnLlano, tamanoDelTitular, textoDeBaseDeEscena, type BaseDeBloque } from "./marco";
import { EstadoVacio } from "../bloques/estados";
import { MapaDelTablero } from "./MapaDelTablero";
import { ALTO_DE_ESCENA, ANCHO_DE_ESCENA, ZONA, repartir, repartirPagina, type Caja, type LugarDeBloque, type RepartoDeEscena } from "./reparto";
import "./escenario.css";

export type EscenaDibujadaProps = {
  fuente: FuenteDeEscenas;
  resuelta: EscenaResuelta;
  porGrupo: CargasDeGrupos["porGrupo"];
  /** Posición de la escena en el recorrido, desde 0. */
  indice: number;
  movimientoReducido: boolean;
  /** Bloques que no se ven en esta capa (en la escena que sale, los que siguen en la siguiente: vuelan en la otra). */
  ocultas?: ReadonlySet<string>;
  /** Capa sin escenario que la mueva (la que sale): se ajusta sola a sus cajas. */
  estatica?: boolean;
  /** El mapa del tablero en el pie (a pedido, desde Presentar). */
  mapa?: boolean;
  /** Responder en vivo: clic en una opción de un gráfico. */
  alOpcion?: (opcion: { variable: string; codigo: string }) => void;
  /**
   * Responder en vivo: bloques (por id) cuya respuesta espera sus cifras. Los que están en la escena muestran la señal
   * de espera; si la respuesta trae un gráfico que todavía no está, la muestran todos (la escena se va a recomponer).
   */
  esperan?: ReadonlySet<string>;
};

const AVISO_SIN_BLOQUE = { titulo: "Bloque no encontrado", detalle: "El bloque ya no está en el tablero." };

export const cargaEn = (porGrupo: CargasDeGrupos["porGrupo"], lugar: LugarDeCarga | null): CargaDeEscena =>
  lugar ? porGrupo[lugar.grupo]?.[lugar.bloque] ?? CARGANDO : { estado: "listo", resultado: null };

/** Reparto de la escena: la vista general de la página o la composición de sus bloques. */
export function repartoDe(fuente: FuenteDeEscenas, r: EscenaResuelta, conFranja: boolean, anotadas: ReadonlySet<string>): RepartoDeEscena {
  const e = r.escena;
  if (e.composicion === "pagina") {
    const pagina = fuente.tablero.paginas.find((p) => p.id === e.encuadre.pagina);
    const listadas = new Set(r.entradas.map((x) => x.clave));
    const todas = [...r.entradas, ...r.restoDePagina];
    const enPagina = todas.flatMap((x) => {
      const b = pagina?.bloques.find((y) => y.id === x.entrada.bloque);
      return b ? [{ clave: x.clave, posicion: b.posicion, encendido: listadas.has(x.clave) }] : [];
    });
    return repartirPagina(enPagina);
  }
  return repartir({ composicion: e.composicion ?? "uno-ancho", claves: r.entradas.map((x) => x.clave), division: e.division, conFranja, anotadas });
}

/** Lugar de anotaciones de cada entrada: en una comparación, su lado; si no, las dos primeras anotadas. */
export function lugaresDeAnotacion(r: EscenaResuelta): Map<string, "a" | "b"> {
  const out = new Map<string, "a" | "b">();
  if (r.escena.composicion === "comparacion") {
    for (const x of r.entradas) if (x.entrada.lado) out.set(x.clave, x.entrada.lado);
    return out;
  }
  const anotadas = r.entradas.filter((x) => r.escena.elementos.some((el) => el.tipo === "anotacion" && el.bloque === x.entrada.bloque));
  anotadas.slice(0, 2).forEach((x, i) => out.set(x.clave, i === 0 ? "a" : "b"));
  return out;
}

/**
 * Prioridad de las filas de un bloque, por código, para cuando no caben todas (`ajuste.ts`, `ordenDeSalida`): primero
 * las que la escena señala (opción resaltada, código de una cifra destacada, ancla de una anotación), después las de
 * mayor valor publicado por el motor. Solo ordena lo publicado; no suma ni calcula.
 */
export function prioridadDeFilas(r: EscenaResuelta, x: EntradaResuelta, carga: CargaDeEscena): string[] {
  const e = r.escena;
  const senaladas: string[] = [];
  if (e.estado.resaltada) senaladas.push(e.estado.resaltada);
  for (const el of e.elementos) {
    if (el.tipo === "cifra" && el.bloque === x.entrada.bloque && el.codigo) senaladas.push(el.codigo);
    if (el.tipo === "anotacion" && el.bloque === x.entrada.bloque) senaladas.push(...[el.ancla, el.ancla_fin].filter((c): c is string => !!c));
  }
  const res = carga.estado === "listo" ? carga.resultado : null;
  const porValor = (res?.celdas ?? [])
    .filter((c) => c.codigo !== null && c.estado === "publicable" && c.valor !== null)
    .sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0))
    .map((c) => c.codigo as string);
  return [...new Set([...senaladas, ...porValor])];
}

/** Titular a dos líneas como mucho (por escalones) y cada bloque a su caja. Mide por layout. */
export function ajustarEscena(raiz: HTMLElement): void {
  const titular = raiz.querySelector<HTMLElement>(".tb-esc-titular");
  if (titular) {
    raiz.classList.remove("is-titular-largo");
    const t = tamanoDelTitular((escalon) => {
      titular.style.fontSize = `calc(${escalon} * var(--lam-u))`;
      const letra = parseFloat(getComputedStyle(titular).fontSize) || escalon;
      return caberEnDosLineas(titular.scrollHeight, letra);
    });
    if (t === null) raiz.classList.add("is-titular-largo");
  }
  ajustarBloquesDeEscena(raiz);
  // La cifra grande de una cifra destacada (o de una entrada en forma de cifra) baja su letra hasta entrar entera.
  ajustarLamina(raiz);
  // Las anotaciones se vuelven a medir sobre el dibujo ya ajustado (en pantalla y en la copia para imprimir).
  raiz.dispatchEvent(new Event(EVENTO_DE_AJUSTE));
}

/** Marca la opción resaltada en todos los bloques que tengan ese código; las demás se atenúan por CSS. */
function marcarResaltada(raiz: HTMLElement, codigo: string | null): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque").forEach((slot) => {
    if (codigo) slot.setAttribute("data-con-enfasis", "");
    else slot.removeAttribute("data-con-enfasis");
    slot.querySelectorAll<HTMLElement>("[data-ancla]").forEach((el) => {
      if (codigo && el.dataset.ancla === codigo) el.setAttribute("data-lam-enf", "");
      else el.removeAttribute("data-lam-enf");
    });
  });
}

export const EscenaDibujada = forwardRef<HTMLDivElement, EscenaDibujadaProps>(function EscenaDibujada(
  { fuente, resuelta, porGrupo, indice, movimientoReducido, ocultas, estatica = false, mapa = false, alOpcion, esperan },
  ref,
) {
  const { tablero, recorrido, categorias, imagenes, geo, errorDeGeo, listas, enunciados } = fuente;
  const e = resuelta.escena;
  const propia = useRef<HTMLDivElement | null>(null);
  // Un filtro sin rótulo propio en el tablero (uno puesto en vivo) se nombra con el recorte de su enunciado: "Sexo: Mujer".
  const rotuloDeFiltro = useMemo(() => {
    const delTablero = rotuloDeFiltroDe(tablero, categorias);
    return (f: Filtro): string => {
      const enunciado = enunciados?.[f.variable];
      if (rotuloPropioDelFiltro(tablero, f.variable) || !enunciado) return delTablero(f);
      return `${rotuloCorto(enunciado)}: ${categorias?.[f.variable]?.[f.codigo] ?? f.codigo}`;
    };
  }, [tablero, categorias, enunciados]);
  const rotuloDeVariable = (v: string): string => rotuloPropioDelFiltro(tablero, v) ?? (enunciados?.[v] ? rotuloCorto(enunciados[v]) : "otra pregunta");

  const contextoDe = useMemo(() => {
    const memo = new Map<string, ContextoDeBloque>();
    return (x: EntradaResuelta): ContextoDeBloque | null => {
      if (!x.original) return null;
      const clave = `${x.pagina?.id ?? "-"}|${JSON.stringify(x.filtro)}|${x.original.id}`;
      let c = memo.get(clave);
      if (!c) {
        c = contextoDeBloque({ tablero, filtro: x.filtro, modo: "lamina", movimientoReducido, pagina: x.pagina ?? undefined, bloque: x.original, categorias, imagenes, geo, errorDeGeo, listas });
        memo.set(clave, c);
      }
      return c;
    };
  }, [tablero, movimientoReducido, categorias, imagenes, geo, errorDeGeo, listas]);

  const nombreDe = (x: EntradaResuelta): string => (x.original ? tituloDelBloque(x.original, rotulosDelBloque(tablero, x.pagina, x.original)) : "");
  const comparacion = e.composicion === "comparacion";
  const varios = resuelta.entradas.length > 1;
  const rotuloDe = (x: EntradaResuelta): string | null => {
    if (e.composicion === "pagina") return null;
    if (comparacion) {
      const otra = resuelta.entradas.find((y) => y !== x);
      if (otra && otra.entrada.bloque === x.entrada.bloque) return x.filtro.length ? x.filtro.map(rotuloDeFiltro).join(" y ") : "Total del estudio";
      return nombreDe(x) || null;
    }
    return varios ? nombreDe(x) || null : null;
  };

  // Capa de presentación: columna junto al gráfico (si la composición la tiene) o franja al pie.
  const conColumna = e.composicion === "uno-texto";
  const cifras: CifraConCarga[] = resuelta.cifras.map((c) => ({ ...c, carga: c.carga ? cargaEn(porGrupo, c.carga) : null, contexto: c.entrada ? contextoDe(c.entrada) : null }));
  const columna: PiezaDeTexto[] = [];
  const franja: PiezaDeTexto[] = [];
  const destino = (lugar: "texto" | "franja" | null): PiezaDeTexto[] => (conColumna && lugar !== "franja" ? columna : franja);
  for (const c of cifras) if (c.elemento.vista === "numero") destino(c.elemento.lugar).push({ tipo: "cifra", cifra: c });
  const apoyo = e.apoyo.trim();
  if (apoyo) (conColumna ? columna : franja).push({ tipo: "apoyo", texto: apoyo });
  for (const c of cifras) if (c.elemento.vista === "pictograma") destino(c.elemento.lugar).push({ tipo: "cifra", cifra: c });
  const formas: ElementoForma[] = [];
  const libres: ElementoImagen[] = [];
  for (const el of e.elementos) {
    if (el.tipo === "imagen" && el.caja === null) destino(null).push({ tipo: "imagen", elemento: el });
    else if (el.tipo === "imagen") libres.push(el);
    else if (el.tipo === "forma") formas.push(el);
    // Una cita sin texto solo se dibuja para editarla (con su texto de sitio): en Presentar, Lectura e impresión no.
    else if (el.tipo === "cita" && (fuente.edicion || citaConTexto(el))) destino(el.lugar).push({ tipo: "cita", elemento: el });
  }
  const enPagina = e.composicion === "pagina";
  const conFranja = !enPagina && franja.length > 0;

  const anotaciones = e.elementos.filter((el) => el.tipo === "anotacion");
  const lugaresAnot = lugaresDeAnotacion(resuelta);
  const anotadas = new Set([...lugaresAnot.keys()].filter((k) => anotaciones.some((a) => a.tipo === "anotacion" && resuelta.entradas.find((x) => x.clave === k)?.entrada.bloque === a.bloque)));
  const reparto = repartoDe(fuente, resuelta, conFranja, anotadas);
  const lugarDe = new Map(reparto.bloques.map((b) => [b.clave, b]));

  // Anotaciones: el componente de las láminas, con los lugares `a` y `b` de esta escena.
  const anot = (() => {
    if (!anotaciones.length) return null;
    const piezaDe = (lado: "a" | "b"): PiezaDeLamina | null => {
      const x = resuelta.entradas.find((y) => lugaresAnot.get(y.clave) === lado);
      if (!x || !x.original || !x.vista) return null;
      const pagina: Pagina = x.pagina ?? { id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
      return { clave: lado, original: x.original, vista: x.vista, pagina, filtro: x.filtro, lado: comparacion ? lado : null };
    };
    const piezas: PiezasDeLamina = { a: piezaDe("a"), b: piezaDe("b"), corta: null, ficha: false, sinBloque: false };
    const cargas: Record<string, CargaDeBloque> = {};
    for (const lado of ["a", "b"] as const) {
      const x = resuelta.entradas.find((y) => lugaresAnot.get(y.clave) === lado);
      const c = x ? cargaEn(porGrupo, x.carga) : null;
      if (c && c.estado !== "no_publicado") cargas[lado] = c;
    }
    const lista: Anotacion[] = anotaciones.flatMap((el) => {
      if (el.tipo !== "anotacion") return [];
      const x = resuelta.entradas.find((y) => y.entrada.bloque === el.bloque && (!comparacion || y.entrada.lado === el.lado));
      const lado = x ? lugaresAnot.get(x.clave) : undefined;
      if (!lado) return [];
      return [{ id: el.id, tipo: el.estilo, ancla: el.ancla, ancla_fin: el.ancla_fin, lado, nota: el.texto, dx: el.dx, dy: el.dy }];
    });
    // `Anotaciones` lee del paso solo sus anotaciones y la opción destacada.
    const paso: Paso = { ...pasoDeEscena(e, indiceDeEscenas(tablero.paginas, [recorrido])), anotaciones: lista, enfasis: e.estado.resaltada };
    const x = piezas.a;
    return { paso, piezas, cargas, rotulos: x ? rotulosDelBloque(tablero, x.pagina, x.original) : {} };
  })();

  // La opción resaltada se marca tras cada pintura (los bloques vuelven a dibujar sus filas al llegar las cifras).
  useLayoutEffect(() => {
    if (propia.current) marcarResaltada(propia.current, e.estado.resaltada);
  });
  useLayoutEffect(() => {
    if (estatica && propia.current) ajustarEscena(propia.current);
  }, [estatica, resuelta, porGrupo]);
  // Una cifra que cambia junto a su barra aparece cuando la barra llega (nunca una etiqueta nueva junto a una barra vieja).
  useCifrasQueEsperan(propia, !movimientoReducido && !estatica);

  const bases: BaseDeBloque[] = [];
  for (const x of resuelta.entradas) {
    const c = cargaEn(porGrupo, x.carga);
    // Una entrada en forma de cifra no dibuja el pie de su bloque: su base solo puede ir en el pie de la escena.
    const enSuPie = x.comparado || (x.entrada.forma !== "cifra" && x.entrada.forma !== "cifras");
    if (c.estado === "listo" && c.resultado && c.resultado.base !== null && x.carga) bases.push({ nombre: rotuloDe(x) ?? nombreDe(x), base: c.resultado.base, pequena: c.resultado.avisos.some((a) => a.codigo === "base_pequena"), enSuPie });
  }
  const textoDeBase = textoDeBaseDeEscena(bases);
  // Una sola base para todos los bloques: va una vez, en el pie de la escena; los bloques no la repiten.
  const baseComun = bases.length > 0 && new Set(bases.map((b) => b.base)).size === 1;
  const fichas = fichasDelEstado(e, rotuloDeFiltro, rotuloDeVariable);
  const pagina = e.encuadre.pagina ? tablero.paginas.find((p) => p.id === e.encuadre.pagina) : undefined;
  const titular = e.titular.trim();
  const cejaCruda = pagina?.nombre.trim() || tablero.identidad.titulo.trim();
  const ceja = cejaCruda && !titular.toLocaleLowerCase("es").startsWith(cejaCruda.toLocaleLowerCase("es")) ? cejaCruda : "";
  const logo = tablero.identidad.logos[0];
  const srcLogo = logo ? imagenes?.[logo.id] : undefined;
  const patron = recorrido.patron;
  const estudio = patron.estudio ? tablero.identidad.titulo.trim() : "";

  const enEscena = new Set(resuelta.entradas.map((x) => x.entrada.bloque));
  const esperaTodo = esperan ? [...esperan].some((id) => !enEscena.has(id)) : false;
  const espera = (x: EntradaResuelta): boolean => !!esperan?.size && (esperaTodo || esperan.has(x.entrada.bloque));
  // Los gráficos comparados de la escena toman una misma forma: si uno necesita el mapa de calor, todos.
  const formaComun = formaDeLaEscena(
    resuelta.entradas.flatMap((x): FormaComparada[] => {
      const lugar = lugarDe.get(x.clave);
      const f = x.comparado && lugar && !lugar.tenue ? formaQueCabe(x.vista, cargaEn(porGrupo, x.carga), lugar) : null;
      return f ? [f] : [];
    }),
  );
  const dibujarBloque = (x: EntradaResuelta, lugar: LugarDeBloque, carga: CargaDeEscena, rotulo: string | null): ReactNode => (
    <BloqueDeEscena
      key={x.clave}
      entrada={x}
      lugar={lugar}
      carga={carga}
      contexto={contextoDe(x)}
      rotulo={rotulo}
      nota={x.sinComparar ? sinCompararEnLlano(x.sinComparar) : null}
      claveDeAnotacion={lugaresAnot.get(x.clave)}
      prioridad={prioridadDeFilas(resuelta, x, carga)}
      avisoSinBloque={fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE}
      oculto={ocultas?.has(x.clave)}
      alOpcion={lugar.tenue ? undefined : alOpcion}
      esperando={!lugar.tenue && espera(x)}
      formaComun={formaComun}
    />
  );
  // La escena citaba un bloque que el origen no trae: lo dice en su zona en vez de mostrar otra cosa.
  const ausente = fuente.conAusentes?.(e) === true;
  const columnaCaja: Caja | null = conColumna ? reparto.texto : null;

  return (
    <div
      ref={(el) => {
        propia.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className="tb-tablero tb-lam tb-esc"
      data-escena={e.id}
      data-composicion={e.composicion ?? undefined}
      data-estilo={recorrido.estilo}
      data-margen={patron.margen}
      data-tb-tema={recorrido.estilo === "sala" ? "oscuro" : undefined}
      data-enfasis-activo={e.estado.resaltada ? "" : undefined}
      data-varios={varios ? "" : undefined}
      data-base-comun={baseComun ? "" : undefined}
      style={{ "--lam-ancho": `${ANCHO_DE_ESCENA}px`, "--lam-alto": `${ALTO_DE_ESCENA}px` } as CSSProperties}
    >
      <header className="tb-esc-cab">
        {ceja || fichas.length ? (
          <span className="tb-esc-ceja">
            {ceja ? <span className="tb-esc-ceja-txt">{ceja}</span> : null}
            {fichas.map((f) => (
              <span key={f} className="tb-esc-ficha">
                {f}
              </span>
            ))}
          </span>
        ) : null}
        {titular ? <h2 className="tb-esc-titular">{titular}</h2> : null}
      </header>
      {ausente ? (
        <div className="tb-esc-bloque tb-lam-slot is-vacio" style={{ left: `${ZONA.x}px`, top: `${ZONA.y}px`, width: `${ZONA.w}px`, height: `${ZONA.h}px` }}>
          <EstadoVacio titulo={(fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE).titulo} detalle={(fuente.avisoSinBloque ?? AVISO_SIN_BLOQUE).detalle} />
        </div>
      ) : null}
      <div hidden={ausente || undefined} className="tb-esc-bloques" data-qa-geometry-group={`escena-${e.id}`} data-qa-geometry-contract={e.composicion === "comparacion" || e.composicion === "dos-lado" || e.composicion === "tres-fila" || e.composicion === "cuatro-rejilla" ? "equal" : "intrinsic"}>
        {[...resuelta.entradas, ...resuelta.restoDePagina].map((x) => {
          const lugar = lugarDe.get(x.clave);
          return lugar ? dibujarBloque(x, lugar, cargaEn(porGrupo, x.carga), lugar.tenue ? nombreDe(x) || null : rotuloDe(x)) : null;
        })}
      </div>
      {columnaCaja && columna.length ? (
        <div className="tb-esc-columna" style={{ left: `${columnaCaja.x}px`, top: `${columnaCaja.y}px`, width: `${columnaCaja.w}px`, maxHeight: `${columnaCaja.h}px` }}>
          <PiezasDeTexto piezas={columna} imagenes={imagenes} edicion={fuente.edicion} />
        </div>
      ) : null}
      {reparto.franja ? (
        <div className="tb-esc-franja" style={{ left: `${reparto.franja.x}px`, top: `${reparto.franja.y}px`, width: `${reparto.franja.w}px`, height: `${reparto.franja.h}px` }}>
          <PiezasDeTexto piezas={franja} imagenes={imagenes} edicion={fuente.edicion} />
        </div>
      ) : null}
      <CapaLibre formas={formas} imagenes={libres} src={imagenes} />
      {anot ? (
        <Anotaciones
          key={e.id}
          paso={anot.paso}
          piezas={anot.piezas}
          cargas={anot.cargas}
          rotulos={anot.rotulos}
          minimo={tablero.minimo_casos}
          modo="presentar"
          lamina={propia}
          area={ZONA}
        />
      ) : null}
      <footer className="tb-esc-pie">
        <span className="tb-esc-base">{textoDeBase ?? ""}</span>
        <span className="tb-esc-pie-der">
          {mapa && pagina ? (
            <MapaDelTablero
              pagina={pagina}
              enEscena={new Set(resuelta.entradas.filter((x) => x.pagina?.id === pagina.id).map((x) => x.entrada.bloque))}
              principal={e.composicion !== "pagina" && e.composicion !== "comparacion" ? (resuelta.entradas[0]?.entrada.bloque ?? null) : null}
            />
          ) : null}
          {estudio ? <span className="tb-esc-estudio">{estudio}</span> : null}
          {patron.numero ? (
            <span className="tb-lam-num">
              <b>{dosCifras(indice + 1)}</b>
              <i>{`/ ${dosCifras(recorrido.pasos.length)}`}</i>
            </span>
          ) : null}
        </span>
      </footer>
      {patron.logo === "arriba" && srcLogo ? (
        <span className="tb-lam-logo" data-pos="arriba">
          <img src={srcLogo} alt={logo?.alt || "Logo del estudio"} />
        </span>
      ) : null}
    </div>
  );
});
