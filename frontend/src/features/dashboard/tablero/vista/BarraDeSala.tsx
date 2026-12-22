/**
 * Barra de Presentar con escenas (diseño del gráfico en foco, sección 3, "Barra"; guía del prototipo): el mismo ancho en
 * todo nivel y la X siempre al final. Lo que no aplica queda apagado en su sitio; "Volver al guion" y "Retomar" comparten
 * lugar. Fuera del guion, Anterior deshace un paso y Siguiente vuelve al guion.
 *
 * Cuatro grupos, en este orden: por dónde va el recorrido (las flechas, la cuenta y la rejilla de escenas), lo que se
 * responde en vivo (preguntar y las respuestas), lo explorado (atrás, rehacer, guardar y volver o retomar) y la sala
 * ("Más", ajustes, pantalla completa y terminar).
 *
 * Es la barra de la app y la del tablero publicado. Con `control` dibuja deshacer y rehacer y "Volver al guion" o
 * "Retomar" (el gráfico en foco existe en los dos); "Preguntar", "Respuestas" y "Guardar" solo con `guardar`, que solo
 * trae la app, con su nombre. Lo demás es lo mismo, en el mismo lugar y con los mismos estilos (`sala.css`).
 *
 * Los ajustes de la sala van en un engranaje chico al final de la barra (indicación del dueño del producto del
 * 2026-11-25): dónde van los controles (en la barra o en una esfera de esquina), el tema claro u oscuro de quien presenta
 * (`temaDeSala.ts`), la pantalla en negro y los atajos de teclado. "Más" queda con lo que no se usa en cada escena:
 * explorar el tablero, el mapa, la vista del expositor y la automática.
 *
 * Los controles pueden ir en la barra o en una esfera de esquina (prototipo aprobado, "barra y esfera de esquina"; fila
 * 3.31 del inventario): "En esfera" deja solo un botón "+" en la esquina, que abre los mismos controles en arco
 * (`esfera/MenuDeEsfera.tsx`), con cinco en el primer nivel; "Controles en barra", en sus ajustes, vuelve a la barra. La
 * elección se recuerda en el navegador (`controlesDeSala.ts`).
 *
 * Solo dibuja: los mandos son de Presentar y lo hecho en vivo, de su control.
 */

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock,
  Columns2,
  History,
  Keyboard,
  LayoutGrid,
  ListChecks,
  Crosshair,
  Flashlight,
  Map as IconoMapa,
  Maximize2,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Palette,
  Plus,
  Redo2,
  Settings,
  SlidersHorizontal,
  Undo2,
  X,
} from "../../../../vendor/lucide-react";
import type { ControlDelVivo, MandosDePresentar } from "../escenas/fuente";
import { useControlesDeSala } from "./controlesDeSala";
import { MenuDeEsfera } from "./esfera/MenuDeEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, IconoDeEsfera, MotivoDeCierre } from "./esfera/tiposDeLaEsfera";
import { MenuDeMas, type AccionDeMas, type GrupoDeMas } from "./MenuDeMas";
import { NOMBRE_DEL_TEMA, TEMAS_DE_SALA, useTemaDeSala, type TemaDeSala } from "./temaDeSala";

export const SOLO_EN_EL_GUION = "Solo en el guion.";
export const SOLO_CON_LA_ESCENA = "Solo con la escena completa.";
export const CONTROLES_DE_LA_PRESENTACION = "Controles de la presentación";
export const CONTROLES_EN_ESFERA = "Controles en esfera";
export const CONTROLES_EN_BARRA = "Controles en barra";
export const AJUSTES = "Ajustes";
export const ATAJOS_DE_TECLADO = "Atajos de teclado";
export const PANTALLA_EN_NEGRO = "Pantalla en negro";

/**
 * Lo hecho sobre la escena: el gráfico en foco con su hilo (la app y el tablero publicado) y, solo en la app, "Preguntar",
 * "Respuestas" y "Guardar" (`guardar`). Sin nada, la barra es la del guion publicado.
 */
export type EnVivoDeLaSala = {
  control: ControlDelVivo;
  /** Ausente en el tablero publicado: no guarda, no pregunta ni junta respuestas. `rotulo`: el nombre de la acción. */
  guardar?: { rotulo: string; hacer: () => void };
  /** El panel de respuestas, abierto. */
  respuestas?: boolean;
  alRespuestas?: (abierto: boolean) => void;
};

export type BarraDeSalaProps = {
  mandos: MandosDePresentar;
  alNegro: () => void;
  /** El menú "Más", abierto (mientras tanto las teclas son suyas). */
  mas: boolean;
  alMas: (abierto: boolean) => void;
  /** Ausente en el tablero publicado. */
  vivo?: EnVivoDeLaSala;
  /** La sala: donde se abre la esfera de esquina. Sin ella, la que contiene la barra. */
  sala?: HTMLElement | null;
};

export function BarraDeSala({ mandos: m, alNegro, mas, alMas, vivo, sala = null }: BarraDeSalaProps) {
  const botonMas = useRef<HTMLButtonElement | null>(null);
  const [controles, ponerControles] = useControlesDeSala();
  const [tema, ponerTema] = useTemaDeSala();
  const botonAjustes = useRef<HTMLButtonElement | null>(null);
  /** Cuál de los dos menús de la barra está abierto mientras `mas` (las teclas son suyas mientras tanto). */
  const [cual, setCual] = useState<"mas" | "ajustes">("mas");
  const c = vivo?.control ?? null;
  const nivel = c?.exploracion.nivel ?? "guion";
  const guion = nivel === "guion";
  const soloEscena = nivel === "guion" || nivel === "escena";
  const disponible = c ? c.disponible : true;
  const guardar = vivo?.guardar ?? null;
  const acciones: AccionDeMas[] = [
    ...(m.explorar ? [{ clave: "explorar", texto: "Explorar el tablero", Icono: MousePointer2, causa: null, hacer: m.explorar }] : []),
    { clave: "mapa", texto: "Mapa del tablero", Icono: IconoMapa, tecla: "M", causa: soloEscena && disponible ? null : SOLO_CON_LA_ESCENA, pulsada: m.mapa, hacer: () => m.alternarMapa() },
    ...(m.alternarExpositor ? [{ clave: "expositor", texto: "Vista del expositor", Icono: Columns2, tecla: "N", causa: null, pulsada: m.expositor, hacer: m.alternarExpositor }] : []),
    { clave: "automatica", texto: m.enPausa ? "Avance automático, en pausa" : "Avance automático", Icono: Clock, tecla: "A", causa: guion ? null : SOLO_EN_EL_GUION, pulsada: m.automatica, hacer: m.alternarAutomatica },
    ...(m.ponerPuntero
      ? [
          { clave: "laser", texto: "Puntero láser", Icono: Crosshair, tecla: "L", causa: null, pulsada: m.puntero === "laser", hacer: () => m.ponerPuntero?.(m.puntero === "laser" ? "apagado" : "laser") },
          { clave: "reflector", texto: "Reflector", Icono: Flashlight, causa: null, pulsada: m.puntero === "reflector", hacer: () => m.ponerPuntero?.(m.puntero === "reflector" ? "apagado" : "reflector") },
        ]
      : []),
  ];
  const volver = !guion;
  if (controles === "esfera") return <EsferaDeEsquina mandos={m} alNegro={alNegro} vivo={vivo} sala={sala} mas={acciones} tema={tema} alTema={ponerTema} alBarra={() => ponerControles("barra")} />;
  const ajustes: GrupoDeMas[] = [
    {
      clave: "controles",
      rotulo: "Controles",
      acciones: [
        { clave: "barra", texto: "En barra", Icono: SlidersHorizontal, causa: null, radio: true, pulsada: true, hacer: () => ponerControles("barra") },
        { clave: "esfera", texto: "En un botón de esquina", Icono: Plus, causa: null, radio: true, pulsada: false, hacer: () => ponerControles("esfera") },
      ],
    },
    { clave: "tema", rotulo: "Tema", acciones: TEMAS_DE_SALA.map((t) => ({ clave: `tema:${t}`, texto: NOMBRE_DEL_TEMA[t], Icono: Palette, causa: null, radio: true, pulsada: tema === t, hacer: () => ponerTema(t) })) },
    {
      clave: "sala",
      acciones: [
        { clave: "negro", texto: PANTALLA_EN_NEGRO, Icono: Moon, tecla: "B", causa: null, hacer: alNegro },
        { clave: "atajos", texto: ATAJOS_DE_TECLADO, Icono: Keyboard, tecla: "?", causa: null, pulsada: m.atajos, hacer: () => m.alternarAtajos() },
      ],
    },
  ];
  const cerrarMenu = (boton: HTMLButtonElement | null) => (devolver: boolean) => {
    alMas(false);
    if (devolver) boton?.focus({ preventScroll: true });
  };
  const abrirMenu = (x: "mas" | "ajustes") => {
    if (mas && cual === x) return alMas(false);
    setCual(x);
    alMas(true);
  };
  return (
    <>
      {/* Todos los grupos de botones miden lo mismo en cada nivel: nada se mueve bajo el puntero. */}
      <button type="button" className="tb-pres-b" aria-label={guion ? "Escena anterior" : "Anterior"} title={guion ? "Escena anterior" : "Atrás"} disabled={guion && m.indice === 0 && !m.fin} onClick={() => (guion || !c ? m.anterior() : c.exploracion.atras())}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span className="tb-pres-cuenta" aria-live="polite">
        {c?.calculando ? "Calculando" : `${m.indice + 1} de ${m.total}`}
      </span>
      <button type="button" className="tb-pres-b" aria-label={guion ? "Escena siguiente" : "Siguiente"} title={guion ? "Escena siguiente" : "Volver a la escena"} disabled={guion && m.fin} onClick={() => (guion || !c ? m.siguiente() : c.exploracion.volverAlGuion())}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
      <button type="button" className="tb-pres-b is-texto" aria-label="Escenas" aria-pressed={m.rejilla} aria-keyshortcuts="G" title="Escenas (G)" onClick={() => m.alternarRejilla()}>
        <LayoutGrid size={16} aria-hidden="true" />
        <span className="tb-sala-txt tb-pres-b-txt" data-cede="2">Escenas</span>
      </button>
      <span className="tb-pres-sep" aria-hidden="true" />
      {c && vivo ? (
        <>
          {guardar ? (
            <>
          <button type="button" className="tb-pres-b is-texto" aria-label="Preguntar" aria-pressed={c.buscador} aria-keyshortcuts="P" title="Preguntar (P)" disabled={m.fin || !c.disponible} onClick={() => (c.buscador ? c.cerrarBuscador() : c.abrirBuscador())}>
              <CircleHelp size={16} aria-hidden="true" />
              <span className="tb-sala-txt tb-pres-b-txt" data-cede="4">Preguntar</span>
            </button>
          <button
            type="button"
            className="tb-pres-b is-texto tb-sala-resp"
            aria-label={c.respuestas.total ? `Respuestas (${c.respuestas.total})` : "Respuestas"}
            aria-pressed={vivo.respuestas === true}
            title={c.respuestas.total ? `Respuestas (${c.respuestas.total})` : "Respuestas"}
            disabled={m.fin || c.respuestas.total === 0}
            onClick={() => vivo.alRespuestas?.(!vivo.respuestas)}
          >
            <ListChecks size={16} aria-hidden="true" />
            <span className="tb-sala-txt tb-pres-b-txt" data-cede="1">Respuestas</span>
            {/* La cuenta tiene su ancho siempre: la barra no cambia al responder. */}
            <span className="tb-sala-cuenta" aria-hidden="true">
              {c.respuestas.total || ""}
            </span>
          </button>
          <span className="tb-pres-sep" aria-hidden="true" />
            </>
          ) : null}
          <button type="button" className="tb-pres-b" data-ctl="atras" aria-label="Atrás" title="Atrás (Retroceso)" disabled={!c.exploracion.puede.atras} onClick={() => c.exploracion.atras()}>
            <Undo2 size={16} aria-hidden="true" />
          </button>
          <button type="button" className="tb-pres-b" data-ctl="rehacer" aria-label="Rehacer" title="Rehacer (Ctrl Mayús Z)" disabled={m.fin || !c.exploracion.puede.rehacer} onClick={() => c.exploracion.rehacer()}>
            <Redo2 size={16} aria-hidden="true" />
          </button>
          {guardar ? (
          <button
            type="button"
            className="tb-pres-b is-texto"
            aria-label={guardar.rotulo}
            title={c.causaSinGuardar ?? guardar.rotulo}
            disabled={guion || c.calculando || c.causaSinGuardar !== null}
            onClick={guardar.hacer}
          >
            <Bookmark size={16} aria-hidden="true" />
            <span className="tb-sala-txt tb-pres-b-txt" data-cede="5">Guardar</span>
          </button>
          ) : null}
          <button
            type="button"
            className="tb-pres-b is-texto tb-sala-guion"
            title={volver ? "Volver a la escena (V)" : "Retomar lo explorado (R)"}
            disabled={!volver && (m.fin || !c.exploracion.puede.retomar)}
            onClick={() => (volver ? c.exploracion.volverAlGuion() : c.exploracion.retomar())}
          >
            {volver ? <ArrowLeft size={16} aria-hidden="true" /> : <History size={16} aria-hidden="true" />}
            <span>{volver ? "Volver a la escena" : "Retomar lo explorado"}</span>
          </button>
          <span className="tb-pres-sep" aria-hidden="true" />
        </>
      ) : null}
      <span className="tb-sala-mas-lugar">
        <button ref={botonMas} type="button" className="tb-pres-b is-texto" aria-label="Más" aria-haspopup="menu" aria-expanded={mas && cual === "mas"} title="Más" onClick={() => abrirMenu("mas")}>
          <MoreHorizontal size={16} aria-hidden="true" />
          <span className="tb-sala-txt tb-pres-b-txt" data-cede="3">Más</span>
        </button>
        {mas && cual === "mas" ? <MenuDeMas acciones={acciones} alCerrar={cerrarMenu(botonMas.current)} /> : null}
      </span>
      <span className="tb-sala-mas-lugar">
        <button ref={botonAjustes} type="button" className="tb-pres-b" data-ctl="ajustes" aria-label={AJUSTES} aria-haspopup="menu" aria-expanded={mas && cual === "ajustes"} title={AJUSTES} onClick={() => abrirMenu("ajustes")}>
          <Settings size={16} aria-hidden="true" />
        </button>
        {mas && cual === "ajustes" ? <MenuDeMas grupos={ajustes} etiqueta={AJUSTES} lugar="tb-sala-ajustes" alCerrar={cerrarMenu(botonAjustes.current)} /> : null}
      </span>
      <button type="button" className="tb-pres-b" aria-label="Pantalla completa" title="Pantalla completa (F)" onClick={m.alternarPantallaCompleta}>
        <Maximize2 size={16} aria-hidden="true" />
      </button>
      <button type="button" className="tb-pres-b" data-ctl="terminar" aria-label="Terminar la presentación" title="Terminar (Esc)" onClick={m.terminar}>
        <X size={18} aria-hidden="true" />
      </button>
      {m.automatica && !m.enPausa && !m.retenida ? (
        <span key={`auto-${m.indice}`} className="tb-pres-auto" aria-hidden="true">
          <i style={{ animationDuration: `${m.espera()}ms` }} />
        </span>
      ) : null}
    </>
  );
}

const ICONO_DE_MAS: Readonly<Record<string, IconoDeEsfera>> = { explorar: "explorar", mapa: "mapa", expositor: "lado", automatica: "automatica" };

/** La esfera de esquina: un botón "+" abajo a la derecha que abre los controles de la barra en arco. */
function EsferaDeEsquina({
  mandos: m,
  alNegro,
  vivo,
  sala,
  mas,
  tema,
  alTema,
  alBarra,
}: {
  mandos: MandosDePresentar;
  alNegro: () => void;
  vivo: EnVivoDeLaSala | undefined;
  sala: HTMLElement | null;
  mas: readonly AccionDeMas[];
  tema: TemaDeSala;
  alTema: (t: TemaDeSala) => void;
  alBarra: () => void;
}) {
  const boton = useRef<HTMLButtonElement | null>(null);
  const [apertura, setApertura] = useState<AperturaDeEsfera | null>(null);
  const c = vivo?.control ?? null;
  const nivel = c?.exploracion.nivel ?? "guion";
  const guion = nivel === "guion";
  const guardar = vivo?.guardar ?? null;
  const donde = (): HTMLElement | null => sala ?? boton.current?.closest<HTMLElement>(".tb-pres") ?? null;
  // Cinco en el primer nivel, como la esfera del gráfico: Anterior (o Paso atrás), Siguiente (o Volver al guion), Escenas,
  // Más y Ajustes. Terminar va al final de "Más"; Esc también termina.
  const acciones = (): AccionDeEsfera[] => [
    // Fuera del guion, Anterior es Paso atrás y Siguiente vuelve al guion.
    guion || !c
      ? { id: "anterior", rotulo: "Escena anterior", icono: "anterior", causa: m.indice === 0 && !m.fin ? "Es la primera escena." : null, hacer: () => m.anterior() }
      : { id: "atras", rotulo: "Atrás", icono: "atras", causa: c.exploracion.puede.atras ? null : "No hay nada antes.", hacer: () => void c.exploracion.atras() },
    { id: "siguiente", rotulo: guion ? "Escena siguiente" : "Volver a la escena", icono: "siguiente", causa: guion && m.fin ? "Es el final del recorrido." : null, hacer: () => (guion || !c ? m.siguiente() : c.exploracion.volverAlGuion()) },
    { id: "escenas", rotulo: "Escenas", icono: "escenas", hacer: () => m.alternarRejilla() },
    {
      id: "mas-de-la-barra",
      rotulo: "Más",
      icono: "mas",
      resto: true,
      sub: () => [
        ...(c ? [{ id: "rehacer", rotulo: "Rehacer", icono: "rehacer" as const, causa: !m.fin && c.exploracion.puede.rehacer ? null : "No hay nada que rehacer.", hacer: () => c.exploracion.rehacer() }] : []),
        ...(c && guardar
          ? [
              { id: "preguntar", rotulo: "Preguntar", icono: "preguntar" as const, causa: m.fin || !c.disponible ? "Esta escena no responde en vivo." : null, hacer: () => c.abrirBuscador() },
              { id: "guardar", rotulo: guardar.rotulo, icono: "guardar" as const, causa: guion ? "Solo fuera del guion." : (c.causaSinGuardar ?? null), hacer: guardar.hacer },
            ]
          : []),
        ...mas.map((a): AccionDeEsfera => ({ id: `mas:${a.clave}`, rotulo: a.texto, icono: ICONO_DE_MAS[a.clave] ?? "punto", causa: a.causa, ...(a.pulsada !== undefined ? { marcada: a.pulsada } : {}), hacer: a.hacer })),
        { id: "completa", rotulo: "Pantalla completa", icono: "completa", hacer: m.alternarPantallaCompleta },
        { id: "terminar", rotulo: "Terminar la presentación", icono: "terminar", hacer: m.terminar },
      ],
    },
    {
      id: "ajustes",
      rotulo: AJUSTES,
      icono: "ajustes",
      sub: () => [
        { id: "controles", rotulo: CONTROLES_EN_BARRA, icono: "controles", hacer: alBarra },
        { id: "negro", rotulo: PANTALLA_EN_NEGRO, icono: "negro", hacer: alNegro },
        { id: "atajos", rotulo: ATAJOS_DE_TECLADO, icono: "atajos", hacer: () => m.alternarAtajos() },
        ...TEMAS_DE_SALA.map((t): AccionDeEsfera => ({ id: `tema:${t}`, rotulo: `Tema ${NOMBRE_DEL_TEMA[t].toLocaleLowerCase("es")}`, icono: "tema", marcada: tema === t, hacer: () => alTema(t) })),
      ],
    },
  ];
  const abrir = () => {
    const s = donde();
    const b = boton.current?.getBoundingClientRect();
    if (!s || !b) return;
    const r = s.getBoundingClientRect();
    setApertura({ x: b.left + b.width / 2, y: b.top + b.height / 2, caja: { x: r.left + 4, y: r.top + 4, w: r.width - 8, h: r.height - 8 }, obstaculos: [], titulo: CONTROLES_DE_LA_PRESENTACION, esquina: "abajo-derecha", tactil: s.hasAttribute("data-tactil") });
  };
  const alCerrar = (motivo: MotivoDeCierre) => {
    setApertura(null);
    if (motivo === "esc" || motivo === "esfera") boton.current?.focus({ preventScroll: true });
  };
  const s = apertura ? donde() : null;
  // Sin la barra no hay contador que diga "Calculando": lo dice la esfera, con un arco claro y su rótulo al lado.
  const calculando = c?.calculando === true;
  return (
    <>
      <button
        ref={boton}
        type="button"
        className="tb-pres-b tb-sala-esquina"
        aria-label={CONTROLES_DE_LA_PRESENTACION}
        aria-haspopup="menu"
        aria-expanded={apertura !== null}
        aria-busy={calculando || undefined}
        title={calculando ? `${CONTROLES_DE_LA_PRESENTACION} (calculando)` : CONTROLES_DE_LA_PRESENTACION}
        data-oculto={apertura ? "" : undefined}
        data-calculando={calculando ? "" : undefined}
        onClick={() => (apertura ? setApertura(null) : abrir())}
      >
        <Plus size={22} aria-hidden="true" />
        {calculando ? <span className="tb-sala-esquina-anillo" aria-hidden="true" /> : null}
      </button>
      <span className="tb-sala-esquina-estado" role="status" aria-live="polite" data-visible={calculando && !apertura ? "" : undefined}>
        {calculando ? "Calculando" : ""}
      </span>
      {apertura && s ? createPortal(<MenuDeEsfera apertura={apertura} acciones={acciones()} movimientoReducido={false} alCerrar={alCerrar} />, s) : null}
    </>
  );
}
