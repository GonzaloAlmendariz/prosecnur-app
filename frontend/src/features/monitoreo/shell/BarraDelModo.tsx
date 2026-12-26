import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type Ref } from "react";
import type { LecturaDelCampo } from "../../../api/monitoreoLecturas";
import { CorteConLecturas } from "./LecturasDelCorte";
import { EstadoChip } from "../../../components/EstadoChip";
import { ChevronDown, Loader2, RefreshCw } from "lucide-react";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { CorteDelEstado } from "../core/barraComun";
import { DetalleDeLaLectura, hayDetalleDeLaLectura } from "./DetalleDeLaLectura";
import "./barraDelModo.css";

/**
 * Piezas de la barra del modo del esqueleto común (revamp de Monitoreo,
 * 2026-10-23; `docs/qa/revamp-monitoreo/estandar-de-ficha.md` §2b): a la
 * izquierda MODO, EJE DE CUOTA y FALTAN; a la derecha CORTE, la píldora de
 * estado y Actualizar ▾, el control único de L38 (cuerpo: traer lo nuevo y
 * recalcular; menú: por fuente, «Traer todo de nuevo» y «Recalcular»).
 */

export type IndicadorDelModo = {
  etiqueta: string;
  valor: string;
  /** `falta` pinta el valor en carmesí y `cumple` en verde; sin tono, neutro. */
  tono?: "falta" | "cumple";
  detalle?: string;
};

/**
 * Vocabulario común de la píldora de estado (estándar §2a): «Al día»,
 * «Actualizando, paso N de M», «Falló», «Preparando» y «Por recalcular», sin
 * repetir la fecha del corte. Manda sobre la píldora de L38, que además
 * nombraba «Parcial»: los cambios sin recalcular se leen como «Por recalcular»
 * y el menú lo resuelve en su entrada «Recalcular».
 */
export type EstadoDelModo =
  | { clave: "al-dia" }
  | { clave: "actualizando"; paso?: number; pasos?: number }
  | { clave: "fallo"; detalle?: string }
  | { clave: "preparando"; detalle?: string; porRecalcular?: boolean }
  /** Ninguna fuente respondió: el corte es el anterior. */
  | { clave: "sin-lectura" }
  /** Entró lo nuevo, pero no se comprobaron las respuestas ya leídas. */
  | { clave: "sin-comprobar"; detalle?: string }
  | { clave: "con-cambios"; respuestas: number }
  | { clave: "antiguo"; dias: number }
  | { clave: "final" };

/** El tono que pintaba `.mon-modo-estado.is-*`: actualizar y preparar iban en azul. */
const TONO_DE_ESTADO: Record<EstadoDelModo["clave"], "success" | "info" | "danger" | "warn" | "neutral"> = {
  "sin-lectura": "danger",
  "sin-comprobar": "warn",
  "con-cambios": "info",
  antiguo: "warn",
  final: "neutral",
  "al-dia": "success",
  actualizando: "info",
  preparando: "info",
  fallo: "danger",
};

export function etiquetaDeEstado(estado: EstadoDelModo): string {
  switch (estado.clave) {
    case "al-dia":
      return "Al día";
    case "actualizando":
      return estado.paso != null && estado.pasos != null
        ? `Actualizando, paso ${estado.paso} de ${estado.pasos}`
        : "Actualizando";
    case "fallo":
      return "Falló";
    case "preparando":
      return estado.porRecalcular ? "Por recalcular" : "Preparando";
    case "sin-lectura":
      return "No se actualizó";
    case "sin-comprobar":
      return "Cambios sin comprobar";
    case "con-cambios":
      return estado.respuestas === 1 ? "1 respuesta cambió" : `${formatoConteo(estado.respuestas)} respuestas cambiaron`;
    case "antiguo":
      return `Corte de hace ${formatoConteo(estado.dias)} días`;
    case "final":
      return "Corte final";
  }
}

/**
 * Lo que se lee en la píldora. La frase completa va en el `title`: escrita en la barra ensanchaba la píldora y
 * corría las secciones cada vez que cambiaba el estado.
 */
export function rotuloDeEstado(estado: EstadoDelModo): string {
  if (estado.clave === "actualizando" && estado.paso != null && estado.pasos != null) return `Paso ${estado.paso} de ${estado.pasos}`;
  if (estado.clave === "sin-comprobar") return "Sin comprobar";
  if (estado.clave === "con-cambios") return estado.respuestas === 1 ? "1 cambio" : `${formatoConteo(estado.respuestas)} cambios`;
  if (estado.clave === "antiguo") return `Hace ${formatoConteo(estado.dias)} días`;
  return etiquetaDeEstado(estado);
}

/**
 * "Al día" sin ningún corte no dice nada: al lado ya se lee "Sin corte" y el
 * chip verde lo contradecía (cursos-horario sin leer, auditoría estética 09-12).
 * Los demás estados (actualizando, falló, preparando) se ven siempre.
 */
export function estadoVisible(estado: EstadoDelModo, corte: string, cargando: boolean): boolean {
  return !(estado.clave === "al-dia" && !corte && !cargando);
}

/** El paso que publica el job manda sobre el estado que calculó la raíz. */
export function estadoConProgreso(estado: EstadoDelModo, progreso?: ProgresoDeLaBarra | null): EstadoDelModo {
  if (estado.clave !== "actualizando" || !progreso) return estado;
  if (progreso.paso == null || progreso.pasos == null) return estado;
  return { clave: "actualizando", paso: progreso.paso, pasos: progreso.pasos };
}

export type ProgresoDeLaBarra = {
  paso?: number;
  pasos?: number;
  message?: string;
};

export type AccionDeActualizar = {
  /** Clave estable de la entrada; sin ella se usa la etiqueta. */
  clave?: string;
  etiqueta: string;
  /** Segunda línea en el menú (tipo de fuente, cuántas, qué falta). */
  detalle?: string;
  titulo?: string;
  /** Las entradas `fuentes` se agrupan bajo «Por fuente». */
  grupo?: "fuentes";
  disabled?: boolean;
  onElegir: () => void;
};

export type BarraDelModo = {
  /**
   * Control del contexto del modo junto a MODO: el selector `FASE ▾` de
   * Territorial (A4 de `territorial.md`). Opcional; los demás modos no lo usan.
   */
  selector?: ReactNode;
  indicadores: readonly IndicadorDelModo[];
  /** Fecha y hora del corte, ya formateadas ("27 jul, 09:04"). */
  corte: string;
  /** La misma marca con el año ("27 de julio de 2026, 09:04"), para la ayuda. */
  corteCompleto?: string;
  estado: EstadoDelModo;
  /** El estado leído del motor: con él, la píldora abre el resultado de la última lectura. */
  lectura?: CorteDelEstado | null;
  actualizar: AccionDeActualizar;
  /** Variantes de Actualizar que viven en el menú del botón. */
  otrasActualizaciones?: readonly AccionDeActualizar[];
  /** Avance del job en curso, para el `title` del botón. */
  progreso?: string;
};

export function IndicadoresDelModo({ indicadores }: { indicadores: readonly IndicadorDelModo[] }) {
  return (
    <>
      {indicadores.map((item) => (
        <span
          key={item.etiqueta}
          className={`mon-modo-stat${item.tono ? ` is-${item.tono}` : ""}${item.etiqueta === "Eje de cuota" ? " is-eje" : ""}`}
          title={item.detalle ?? `${item.etiqueta}: ${item.valor}`}
        >
          <small>{item.etiqueta}</small>
          <b>{item.valor}</b>
        </span>
      ))}
    </>
  );
}

/**
 * El menú de «Actualizar ▾»: arriba «Traer todo de nuevo» y «Recalcular», las
 * más usadas; debajo «Por fuente», que desplaza dentro de su grupo con tope de
 * alto. Todo se apaga mientras corre un sync.
 */
export function MenuDeActualizar({
  id,
  acciones,
  ocupado,
  listaRef,
  onKeyDown,
  onElegido,
}: {
  id: string;
  acciones: readonly AccionDeActualizar[];
  ocupado: boolean;
  listaRef?: Ref<HTMLSpanElement>;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLSpanElement>) => void;
  onElegido?: () => void;
}) {
  const porFuente = acciones.filter((accion) => accion.grupo === "fuentes");
  const generales = acciones.filter((accion) => accion.grupo !== "fuentes");
  const item = (accion: AccionDeActualizar) => (
    <button
      key={accion.clave ?? accion.etiqueta}
      type="button"
      role="menuitem"
      disabled={ocupado || accion.disabled}
      title={accion.titulo}
      onClick={() => {
        onElegido?.();
        accion.onElegir();
      }}
    >
      <span>{accion.etiqueta}</span>
      {accion.detalle ? <small>{accion.detalle}</small> : null}
    </button>
  );
  return (
    <span
      className="mon-modo-actualizar-lista"
      role="menu"
      id={id}
      aria-label="Formas de actualizar"
      ref={listaRef}
      onKeyDown={onKeyDown}
    >
      {generales.map(item)}
      {porFuente.length && generales.length ? <span role="separator" className="mon-modo-actualizar-separador" /> : null}
      {porFuente.length ? (
        <span role="group" aria-labelledby={`${id}-fuentes`} className="mon-modo-actualizar-grupo">
          <small id={`${id}-fuentes`} className="mon-modo-actualizar-rotulo">Por fuente</small>
          {/* Sólo las fuentes desplazan: las acciones generales quedan a la vista. */}
          <span className="mon-modo-actualizar-fuentes">{porFuente.map(item)}</span>
        </span>
      ) : null}
    </span>
  );
}

/**
 * El corte con el año aparte ("16 nov<span> 2025</span>, 18:30"): con la banda angosta cede el año, que el `title`
 * conserva. Un corte con otra forma se pinta tal cual.
 */
export function CorteDeLaBarra({ corte }: { corte: string }) {
  const partes = corte.match(/^(\d{1,2} \p{L}+)( \d{4})(, \d{2}:\d{2})$/u);
  if (!partes) return <>{corte}</>;
  return <>{partes[1]}<span className="mon-modo-corte-anio">{partes[2]}</span>{partes[3]}</>;
}

function itemsDelMenu(lista: HTMLElement | null) {
  return lista ? Array.from(lista.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')) : [];
}

export function HerramientasDelModo({
  barra,
  ocupado,
  progreso = null,
  cargando = false,
  lecturas,
}: {
  barra: BarraDelModo;
  ocupado: boolean;
  /** Historial de lecturas del modo; con él, Corte abre la lista. Sin él, Corte es solo un dato. */
  lecturas?: { lista: readonly LecturaDelCampo[]; modo: string };
  /** El proyecto todavía se lee: CORTE no dice «Sin corte» (L21). */
  cargando?: boolean;
  /** Avance del job en curso (store de sync del perfil). */
  progreso?: ProgresoDeLaBarra | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLSpanElement | null>(null);
  const lista = useRef<HTMLSpanElement | null>(null);
  const disparador = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const otras = barra.otrasActualizaciones ?? [];
  const estado = estadoConProgreso(barra.estado, progreso);
  const actualizando = estado.clave === "actualizando";

  // Un sync a la vez: si arranca uno con el menú abierto, el menú se cierra.
  useEffect(() => {
    if (ocupado) setAbierto(false);
  }, [ocupado]);

  useEffect(() => {
    if (!abierto) return undefined;
    itemsDelMenu(lista.current)[0]?.focus();
    const cerrarFuera = (event: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(event.target as Node)) setAbierto(false);
    };
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAbierto(false);
        disparador.current?.focus();
      }
    };
    document.addEventListener("mousedown", cerrarFuera);
    document.addEventListener("keydown", cerrarConEscape);
    return () => {
      document.removeEventListener("mousedown", cerrarFuera);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, [abierto]);

  const moverFoco = (event: ReactKeyboardEvent<HTMLSpanElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = itemsDelMenu(lista.current);
    if (!items.length) return;
    event.preventDefault();
    const actual = items.indexOf(document.activeElement as HTMLButtonElement);
    const siguiente = event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : event.key === "ArrowDown"
          ? (actual + 1) % items.length
          : (actual - 1 + items.length) % items.length;
    items[siguiente]?.focus();
  };

  return (
    <div className="mon-modo-herramientas">
      {lecturas ? (
        <CorteConLecturas lecturas={lecturas.lista} modo={lecturas.modo} titulo={barra.corte ? `Corte: ${barra.corteCompleto || barra.corte}` : "Fecha y hora del último corte"}>
          <small>Corte</small>
          <b>{cargando && !barra.corte ? "Leyendo…" : barra.corte ? <CorteDeLaBarra corte={barra.corte} /> : "Sin corte"}</b>
        </CorteConLecturas>
      ) : (
        <span className="mon-modo-stat is-corte" title={barra.corte ? `Corte: ${barra.corteCompleto || barra.corte}` : "Fecha y hora del último corte"}>
          <small>Corte</small>
          <b>{cargando && !barra.corte ? "Leyendo…" : barra.corte ? <CorteDeLaBarra corte={barra.corte} /> : "Sin corte"}</b>
        </span>
      )}
      {estadoVisible(estado, barra.corte, Boolean(cargando)) ? (
        <span className="mon-modo-estado">
          {!actualizando && hayDetalleDeLaLectura(barra.lectura) ? (
            <DetalleDeLaLectura
              rotulo={rotuloDeEstado(estado)}
              titulo={etiquetaDeEstado(estado)}
              tono={TONO_DE_ESTADO[estado.clave]}
              lectura={barra.lectura}
              onActualizar={ocupado || barra.actualizar.disabled ? undefined : barra.actualizar.onElegir}
            />
          ) : (
            <EstadoChip
              label={rotuloDeEstado(estado)}
              tone={TONO_DE_ESTADO[estado.clave]}
              detail={("detalle" in estado && estado.detalle) || etiquetaDeEstado(estado)}
            />
          )}
        </span>
      ) : null}
      <span className="mon-modo-actualizar" ref={raiz}>
        <button
          type="button"
          className="mon-modo-actualizar-principal"
          disabled={ocupado || barra.actualizar.disabled}
          title={actualizando ? progreso?.message || barra.progreso || barra.actualizar.titulo : barra.actualizar.titulo}
          onClick={barra.actualizar.onElegir}
        >
          {actualizando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
          {/* Con la banda angosta queda el ícono y el rótulo pasa a ser sólo el nombre accesible. */}
          <span className="mon-modo-actualizar-texto">{barra.actualizar.etiqueta}</span>
        </button>
        {otras.length ? (
          <>
            <button
              ref={disparador}
              type="button"
              className="mon-modo-actualizar-menu"
              aria-label="Más formas de actualizar"
              aria-haspopup="menu"
              aria-expanded={abierto}
              aria-controls={abierto ? menuId : undefined}
              disabled={ocupado || otras.every((accion) => accion.disabled)}
              onClick={() => setAbierto((valor) => !valor)}
            >
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {abierto ? (
              <MenuDeActualizar
                id={menuId}
                acciones={otras}
                ocupado={ocupado}
                listaRef={lista}
                onKeyDown={moverFoco}
                onElegido={() => setAbierto(false)}
              />
            ) : null}
          </>
        ) : null}
      </span>
    </div>
  );
}
