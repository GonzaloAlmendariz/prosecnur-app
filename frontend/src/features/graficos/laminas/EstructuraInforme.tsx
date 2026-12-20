// Columna izquierda de la pestaña Láminas: el informe como documento (F6.1; dirección F6 §4.1 «Estructura»).
// Seleccionar escribe `foco=<slide.id>` (`../focoLamina.ts`); insertar, duplicar, mover y eliminar van en la barra de
// acciones de la lámina activa (`acciones`, ver AccionesLamina). «/» enfoca la búsqueda (useAtajosLaminas.ts).
// Cada fila se reordena arrastrando su asa, o con espacio y flechas sobre ella (ordenArrastre.ts, useOrdenLaminas.ts);
// las flechas Subir/Bajar de la barra de acciones y Alt+↑/↓ siguen como alternativa de un paso.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { ladoInsercion, sinDesplazar } from "./indicadorInsercion";
import { CSS } from "@dnd-kit/utilities";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Presentation, Search, SearchX } from "../../../vendor/lucide-react";
import { FantasmaArrastre } from "../arrastre/FantasmaArrastre";
import { TRANSICION_ORDENABLE } from "../arrastre/movimientoArrastre";
import { useFantasma } from "../arrastre/useFantasma";
import { CabeceraPanel } from "../../../components/CabeceraPanel";
import { alTerminarLaSalida, ATRIBUTOS_INERTES, useSalidaRetenida } from "../../../components/salidaDeModal";
import { PulsoButton } from "../../../components/PulsoButton";
import {
  contarLaminas,
  detalleDeFila,
  filtrarEstructura,
  type EstructuraInforme as Estructura,
  type LaminaEnEstructura,
  type NodoEstructura,
} from "./modeloEstructura";
import { useLaminasUi, type ResumenLamina } from "./laminasStore";
import { ID_BUSQUEDA_ESTRUCTURA } from "./useAtajosLaminas";
import { AsaLamina } from "./AsaLamina";
import { idsVisiblesEstructura } from "./ordenArrastre";
import { nombreParaMover, useOrdenLaminas } from "./useOrdenLaminas";
import { useReordenAnimado } from "./useReordenAnimado";
import { useLaminasRecienAgregadas } from "./useLaminasRecienAgregadas";
import { ContenidoFilaLamina, FantasmaFilaLamina, puntoDeEstado, type MarcaValidacion } from "./FilaLaminaContenido";
import "./estructuraInforme.css";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo } from "../../../lib/formatoNumero";

export type { MarcaValidacion };

type Props = {
  /** Cierra el lateral (la X de la cabecera). Ausente, no hay X: el lienzo vacío no tiene a quién ceder el ancho. */
  onCerrar?: () => void;
  /** Barra de acciones de la lámina activa (se monta bajo la búsqueda). */
  acciones?: ReactNode;
  /** "Lista | Mosaico" (GI3, 19-12): bajo la cabecera, a todo el ancho; la cabecera queda sólo con su título (R9-5). */
  vista?: ReactNode;
  estructura: Estructura;
  posicionActiva: number | null;
  onSeleccionar: (posicion: number) => void;
  /** Incidencias del validador del plan por id de lámina (las mismas reglas que bloquean exportar). */
  validacion: Record<string, MarcaValidacion>;
};

export function EstructuraInforme({ onCerrar, acciones, vista, estructura, posicionActiva, onSeleccionar, validacion }: Props) {
  const consulta = useLaminasUi((s) => s.consulta);
  const setConsulta = useLaminasUi((s) => s.setConsulta);
  const cerrados = useLaminasUi((s) => s.cerrados);
  const alternarNodo = useLaminasUi((s) => s.alternarNodo);
  const fijarCerrados = useLaminasUi((s) => s.fijarCerrados);
  const resumenes = useLaminasUi((s) => s.resumenes);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const cuerpoRef = useRef<HTMLElement>(null);

  // La lámina activa siempre a la vista en el árbol (al abrir por enlace o al avanzar con las flechas del visor). La
  // primera vez va al centro, con aire arriba y abajo (al volver del mosaico quedaba pegada al borde y cortada); al
  // avanzar, lo justo para que se vea, sin saltos.
  const primeraVez = useRef(true);
  useEffect(() => {
    if (!posicionActiva) return;
    const fila = cuerpoRef.current?.querySelector<HTMLElement>(`[data-foco-lamina="${posicionActiva}"]`);
    if (!fila) return;
    fila.scrollIntoView({ block: primeraVez.current ? "center" : "nearest" });
    primeraVez.current = false;
  }, [posicionActiva]);

  const nodos = useMemo(() => filtrarEstructura(estructura, consulta), [estructura, consulta]);
  const plegables = useMemo(() => estructura.nodos.map((n) => n.id), [estructura]);
  const todoCerrado = plegables.length > 0 && plegables.every((id) => cerrados[id]);
  const buscando = consulta.trim() !== "";
  const fantasma = useFantasma();
  const aterrizada = useRef<string | null>(null);
  const orden = useOrdenLaminas(estructura.laminas, {
    alEmpezar: fantasma.alEmpezar,
    alTerminar: (id, cambio) => { aterrizada.current = cambio ? id : null; fantasma.alTerminar(cambio); },
  });
  const visibles = useMemo(() => idsVisiblesEstructura(nodos, (id) => buscando || !cerrados[id]), [nodos, buscando, cerrados]);
  // Al soltar (o al mover con Alt y flechas) las filas afectadas se deslizan a su lugar; la que aterrizó con el
  // fantasma no se anima dos veces.
  const filas = useRef(new Map<string, HTMLElement>());
  const registrarFila = useCallback((id: string, el: HTMLElement | null) => {
    if (el) filas.current.set(id, el); else filas.current.delete(id);
  }, []);
  // Al terminar de plegarse un nodo se mide de nuevo: las filas de debajo suben deslizándose al hueco que dejó.
  const [plegados, setPlegados] = useState(0);
  const alPlegarse = useCallback(() => setPlegados((n) => n + 1), []);
  // Se deslizan también las cabeceras de capítulo y de subcapítulo a la vista: si no, al plegar o desplegar un nodo
  // saltaban en un cuadro mientras sus filas se deslizaban, y quedaban un instante encima de ellas.
  const animadas = useMemo(
    () => [...nodos.map((n) => claveDeCabeza(n.id)), ...cabezasDeSubcapitulo(nodos, (id) => buscando || !cerrados[id]), ...visibles],
    [nodos, buscando, cerrados, visibles],
  );
  useReordenAnimado(filas, animadas, { referencia: cuerpoRef, omitir: aterrizada, version: plegados, intersectar: !buscando });
  const idsLaminas = useMemo(() => estructura.laminas.map((l) => l.id), [estructura]);
  const recientes = useLaminasRecienAgregadas(idsLaminas);
  const enMano = fantasma.activo ? estructura.laminas.find((l) => l.id === fantasma.activo) : undefined;

  const fila = (l: LaminaEnEstructura, sangria: 0 | 1 | 2) => (
    <FilaLamina
      key={l.id}
      registrar={registrarFila}
      lamina={l}
      activa={l.posicion === posicionActiva}
      reciente={recientes.has(l.id)}
      sangria={sangria}
      resumen={resumenes[l.id]}
      validacion={validacion[l.id]}
      onSeleccionar={onSeleccionar}
    />
  );

  return (
    <aside className="pulso-f6-estructura" aria-label="Estructura del informe">
      {/* Acabado W2-A: CabeceraPanel y la X del kit (antes un ícono de «plegar panel», un tercer dialecto de cierre). Sin
          `onCerrar` (el lienzo vacío) no hay X. R9-5: la cuenta va de subtítulo y «Cerrar todo» a la fila de la búsqueda;
          en la cabecera recortaban el título a «Estru…». */}
      <CabeceraPanel
        className="pulso-f6-estructura-cabecera"
        titulo="Estructura"
        subtitulo={`${formatoConteo(estructura.laminas.length)} ${estructura.laminas.length === 1 ? "lámina" : "láminas"}`}
        onCerrar={onCerrar}
        etiquetaCerrar="Cerrar la estructura"
      />
      {vista && estructura.laminas.length > 0 ? <div className="pulso-f6-estructura-vista">{vista}</div> : null}
      <div className="pulso-f6-estructura-busca">
        <label className="pulso-f6-busca">
          <Search size={14} aria-hidden="true" />
          <span className="pulso-sr-only">Buscar lámina</span>
          <input
            ref={busquedaRef}
            id={ID_BUSQUEDA_ESTRUCTURA}
            aria-keyshortcuts="/"
            aria-label="Buscar lámina"
            type="search"
            value={consulta}
            placeholder="Buscar lámina…"
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setConsulta(""); }}
          />
        </label>
        {/* Sin láminas no hay nada que plegar: el botón no se muestra (antes quedaba gris junto al vacío). */}
        {estructura.laminas.length > 0 && (
          // Un ícono quieto del kit junto a la búsqueda: el texto suelto en verde se leía como enlace (19-12).
          <PulsoButton
            variant="icon"
            aria-label={todoCerrado ? "Abrir todo" : "Cerrar todo"}
            title={todoCerrado ? "Abrir todos los capítulos" : "Cerrar todos los capítulos"}
            onClick={() => fijarCerrados(todoCerrado ? [] : plegables)}
            disabled={!plegables.length}
          >
            {todoCerrado ? <ChevronsUpDown size={16} aria-hidden="true" /> : <ChevronsDownUp size={16} aria-hidden="true" />}
          </PulsoButton>
        )}
      </div>
      {acciones}
      <nav ref={cuerpoRef} className="pulso-f6-estructura-cuerpo" aria-label="Láminas del informe" data-qa-scroll-owner="estructura">
        {estructura.laminas.length === 0 ? (
          // 5 nov 2026 (pulido de UI): sin la guía; la da el lienzo de al lado, que repetía la misma frase.
          <EstadoVacio icono={<Presentation size={16} aria-hidden="true" />} titulo="Todavía no hay láminas" />
        ) : nodos.length === 0 ? (
          <EstadoVacio icono={<SearchX size={16} aria-hidden="true" />} titulo={`Ninguna lámina coincide con "${consulta.trim()}"`} />
        ) : (
          <DndContext {...orden}>
            <SortableContext items={visibles} strategy={sinDesplazar}>
              <ul className="pulso-f6-arbol" data-qa-geometry-group="graficos/f6-estructura-nodos" data-qa-geometry-contract="intrinsic"
                onKeyDown={moverFocoEnArbol}>
                {nodos.map((nodo) => (
                  <NodoArbol
                    key={nodo.id}
                    nodo={nodo}
                    registrar={registrarFila}
                    abierto={buscando || !cerrados[nodo.id]}
                    onAlternar={() => alternarNodo(nodo.id)}
                    onPlegado={alPlegarse}
                    fila={fila}
                  />
                ))}
              </ul>
            </SortableContext>
            <FantasmaArrastre dropAnimation={fantasma.dropAnimation} forma="fila">
              {enMano ? (
                <FantasmaFilaLamina
                  lamina={enMano}
                  activa={enMano.posicion === posicionActiva}
                  sangria={sangriaDe(nodos, enMano.id)}
                  resumen={resumenes[enMano.id]}
                  validacion={validacion[enMano.id]}
                />
              ) : null}
            </FantasmaArrastre>
          </DndContext>
        )}
      </nav>
    </aside>
  );
}

/**
 * Al plegar, los hijos no se cortan: salen como un bloque (fundido y 4 px hacia arriba, `data-saliendo`), inertes, y se
 * desmontan al terminar su propia animación; entonces `onPlegado` avisa para que las filas de debajo suban deslizándose.
 * Con movimiento reducido se desmontan de golpe.
 */
/** Clave de la cabecera de un nodo o de un subcapítulo entre las filas que se deslizan (no choca con un id de lámina). */
function claveDeCabeza(id: string): string {
  return `cabeza:${id}`;
}

/** Las cabeceras de subcapítulo a la vista: las de los nodos abiertos. */
function cabezasDeSubcapitulo(nodos: readonly NodoEstructura[], abierto: (id: string) => boolean): string[] {
  return nodos.flatMap((n) => (n.clase === "capitulo" && abierto(n.id) ? n.subcapitulos.map((s) => claveDeCabeza(s.id)) : []));
}

function NodoArbol({ nodo, registrar, abierto, onAlternar, onPlegado, fila }: {
  nodo: NodoEstructura;
  registrar: (id: string, el: HTMLElement | null) => void;
  abierto: boolean;
  onAlternar: () => void;
  onPlegado: () => void;
  fila: (l: LaminaEnEstructura, sangria: 0 | 1 | 2) => JSX.Element;
}) {
  const idHijos = `pulso-f6-nodo-${nodo.id}`;
  const { montado, saliendo, terminar } = useSalidaRetenida(abierto);
  const saliaAntes = useRef(false);
  // En layout y no en un efecto: el aviso re-mide antes de pintar y las filas de debajo no asoman un cuadro en su sitio
  // nuevo antes de deslizarse.
  useLayoutEffect(() => {
    if (saliaAntes.current && !montado) onPlegado();
    saliaAntes.current = saliendo;
  }, [montado, saliendo, onPlegado]);
  return (
    <li className={`pulso-f6-nodo is-${nodo.clase}${abierto ? " is-abierto" : ""}`}>
      <button
        ref={(el) => registrar(claveDeCabeza(nodo.id), el)}
        type="button"
        className="pulso-f6-nodo-cabeza"
        aria-expanded={abierto}
        aria-controls={idHijos}
        onClick={onAlternar}
      >
        <ChevronRight size={14} aria-hidden="true" className="pulso-f6-nodo-chevron" />
        {nodo.clase === "capitulo" && <span className="pulso-f6-num">{nodo.numero}</span>}
        <span className="pulso-f6-nodo-titulo">{nodo.titulo}</span>
        <span className="pulso-f6-nodo-cuenta" aria-label={`${contarLaminas(nodo)} láminas`}>{contarLaminas(nodo)}</span>
      </button>
      {montado && (
        <div
          id={idHijos}
          className="pulso-f6-nodo-hijos"
          data-saliendo={saliendo ? "" : undefined}
          aria-hidden={saliendo || undefined}
          onAnimationEnd={saliendo ? alTerminarLaSalida(terminar) : undefined}
          {...(saliendo ? ATRIBUTOS_INERTES : SIN_ATRIBUTOS)}
        >
          {/* Filas de lámina: marco fijo de 52 px (C2), sea cual sea el título. */}
          <ul className="pulso-f6-filas" data-qa-geometry-group="graficos/f6-estructura-filas" data-qa-geometry-contract="equal">
            {nodo.clase === "bloque"
              ? nodo.laminas.map((l) => fila(l, 0))
              : [fila(nodo.separador, 1), ...nodo.laminas.map((l) => fila(l, 1))]}
          </ul>
          {nodo.clase === "capitulo" && nodo.subcapitulos.length > 0 && (
            <ul className="pulso-f6-filas" data-qa-geometry-group="graficos/f6-estructura-subcapitulos" data-qa-geometry-contract="intrinsic">
              {nodo.subcapitulos.map((s) => (
                <li key={s.id} className="pulso-f6-sub">
                  <div ref={(el) => registrar(claveDeCabeza(s.id), el)} className="pulso-f6-sub-cabeza">
                    <span className="pulso-f6-num">{s.numero}</span>
                    <span className="pulso-f6-nodo-titulo">{s.titulo}</span>
                    <span className="pulso-f6-nodo-cuenta">{1 + s.laminas.length}</span>
                  </div>
                  <ul className="pulso-f6-filas pulso-f6-sub-filas" data-qa-geometry-group="graficos/f6-estructura-filas-sub" data-qa-geometry-contract="equal">
                    {fila(s.separador, 2)}
                    {s.laminas.map((l) => fila(l, 2))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function FilaLamina({ lamina, registrar, activa, reciente, sangria, resumen, validacion, onSeleccionar }: {
  lamina: LaminaEnEstructura;
  registrar: (id: string, el: HTMLElement | null) => void;
  activa: boolean;
  /** Recién agregada o duplicada: el botón de la fila entra con el gesto común (el `li` usa ::before y ::after para la
   *  marca de destino, que chocarían con el realce). */
  reciente: boolean;
  sangria: 0 | 1 | 2;
  resumen: ResumenLamina | undefined;
  validacion: MarcaValidacion | undefined;
  onSeleccionar: (posicion: number) => void;
}) {
  const punto = puntoDeEstado(resumen, validacion);
  const detalle = detalleDeFila(lamina);
  const detalleCompleto = `${detalle.texto}${detalle.mas > 0 ? ` y ${formatoConteo(detalle.mas)} más` : ""}`;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, index, activeIndex, overIndex } = useSortable({ id: lamina.id, transition: TRANSICION_ORDENABLE });
  const estilo: CSSProperties = { transform: CSS.Translate.toString(transform), transition };
  // R5-7: las vecinas no se corren; la fila de destino marca dónde entra la lámina.
  const lado = ladoInsercion(index, activeIndex, overIndex);
  return (
    <li
      ref={(el) => { setNodeRef(el); registrar(lamina.id, el); }}
      style={estilo}
      className={`pulso-f6-fila-ordenable is-sangria-${sangria}${isDragging ? " is-arrastrando" : ""}${lado ? ` is-destino-${lado}` : ""}`}
      data-qa-geometry-member
    >
      {/* Una sola parada de Tab en la lista: la fila activa y su asa; el resto se recorre con ↑/↓ (moverFocoEnArbol).
          Antes eran dos paradas por lámina: 34 Tab para cruzar un informe de 17 láminas. */}
      <AsaLamina ref={setActivatorNodeRef} donde="estructura" etiqueta={`Mover ${nombreParaMover(lamina)}`} {...attributes} {...listeners}
        tabIndex={activa ? 0 : -1} />
      <button
        type="button"
        tabIndex={activa ? 0 : -1}
        className={`pulso-f6-lamina is-sangria-${sangria}${activa ? " is-activa" : ""}`}
        aria-current={activa ? "true" : undefined}
        aria-label={`Lámina ${lamina.posicion}: ${lamina.titulo.replace(/[.\s]+$/, "")}. ${detalleCompleto}${detalle.conTipo ? `. ${lamina.tipoLabel}` : ""}. ${punto.texto}`}
        title={`${lamina.titulo}\n${detalleCompleto}`}
        data-foco-lamina={lamina.posicion}
        data-recien-agregado={reciente ? "" : undefined}
        onClick={() => onSeleccionar(lamina.posicion)}
      >
        <ContenidoFilaLamina lamina={lamina} resumen={resumen} punto={punto} />
      </button>
    </li>
  );
}

const SIN_ATRIBUTOS: Record<string, string> = {};

/** ↑/↓ recorren las cabeceras y las filas a la vista; Inicio y Fin van a la primera y a la última. */
export function moverFocoEnArbol(e: KeyboardEvent<HTMLElement>) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const actual = e.target as HTMLElement;
  if (!actual.matches(".pulso-f6-lamina, .pulso-f6-nodo-cabeza")) return;
  const todos = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".pulso-f6-lamina, .pulso-f6-nodo-cabeza"))
    .filter((el) => !el.closest("[data-saliendo]"));
  const i = todos.indexOf(actual);
  const destino = e.key === "Home" ? todos[0]
    : e.key === "End" ? todos[todos.length - 1]
      : todos[i + (e.key === "ArrowDown" ? 1 : -1)];
  if (!destino) return;
  e.preventDefault();
  e.stopPropagation();
  destino.focus();
  destino.scrollIntoView({ block: "nearest" });
}

/** La sangría con que se pinta una lámina: 0 en un bloque, 1 en un capítulo y 2 en un subcapítulo. */
function sangriaDe(nodos: readonly NodoEstructura[], id: string): 0 | 1 | 2 {
  for (const n of nodos) {
    if (n.clase === "bloque") { if (n.laminas.some((l) => l.id === id)) return 0; continue; }
    if (n.separador.id === id || n.laminas.some((l) => l.id === id)) return 1;
    if (n.subcapitulos.some((c) => c.separador.id === id || c.laminas.some((l) => l.id === id))) return 2;
  }
  return 0;
}
