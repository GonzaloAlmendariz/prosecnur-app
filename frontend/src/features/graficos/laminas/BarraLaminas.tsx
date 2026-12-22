// Cabecera de Gráficos (GI1, GI5, G14 del revamp aprobado el 2026-12-19). Es la misma en las cuatro pestañas y lleva
// sólo tres cosas: el nombre del informe (con su alcance cuando hay varias bases), la revisión previa ("3 por revisar",
// que lleva a Salida) y "Exportar", que no se apaga por avisos. Salieron el contador de "variables con gráfico", la
// pastilla de formato, el botón de plantillas y el número de avisos: cada uno vive en su pestaña (Formato, Informe,
// Salida). El menú ⋯ guarda Deshacer y Rehacer en pantallas chicas, los atajos y "Vaciar el informe" con confirmación.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { Keyboard, Layers3, MoreHorizontal, Redo2, RotateCcw, Undo2 } from "../../../vendor/lucide-react";
import { SaveStatusIndicator, type SaveState } from "../../../components/SaveStatusIndicator";
import { PulsoButton } from "../../../components/PulsoButton";
import { useSession } from "../../../lib/SessionContext";
import { nombreVisibleDelProyecto } from "../../../api/client";
import { useOptionalProjectShell } from "../../project/ProjectShell";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { ExportarInformeMenu, type ExportarInformeMenuProps } from "../ExportarInformeMenu";
import { modoMultibaseDelPlan, type ModoMultibase } from "../modoMultibase";
import { Popover } from "../../../components/Popover";
import { PANEL_ALCANCE_INFORME, PANEL_ATAJOS_GRAFICOS } from "../panelesGraficos";
import { ConfirmacionVaciar } from "../compartir/ConfirmacionVaciar";
import { itemVaciarMenu, type ItemVaciarMenu } from "../compartir/vaciarPlan";
import { useVaciarPlan } from "../compartir/useVaciarPlan";
import { CabeceraDePestana, type EstadoDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import type { CifraDePestana } from "../../../components/procesamiento/CifrasDePestana";
import { PESTANAS_GRAFICOS } from "../pestanaGraficos";
import type { GraficosTabId } from "../../../lib/navegacion/catalogos/procesamiento";
import { conNivel } from "../../../lib/navegacion/direccion";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { motivoSinExportar } from "../exportarInformeRegla";
import { useLaminasUi } from "./laminasStore";
import { ACCION_RECARGAR_BORRADOR, MENSAJE_CONFLICTO_BORRADOR, recargarBorradorCompartido, useConflictoBorrador } from "../conflictoBorrador";
import { rotuloLaminasYPartes } from "./resumenInforme";
import { formatoConteo } from "../../../lib/formatoNumero";
import { useRevisionPrevia } from "../salida/useRevisionPrevia";
import "./movimiento.css";
import "./laminasWorkbench.css";
import "./barraLaminas.css";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";

type Props = Omit<ExportarInformeMenuProps, "canExportFinal" | "omitiran" | "hrefRevision"> & {
  canExport: boolean;
  /** Sin uso en la barra desde C14: ningún ítem del menú ⋯ manda fuera de Láminas. Queda por compatibilidad del llamador. */
  onIrEditorAnterior?: () => void;
  /** La pestaña activa: su nombre e ícono van en la cabecera (R1). */
  pestana: GraficosTabId;
};

/** Qué dice «Aplicado» (H10): el informe está en el proyecto abierto; el archivo se guarda desde el proyecto. */
const TITULO_APLICADO = "Los cambios del informe ya están en el proyecto abierto. Para llevarlos al archivo, el proyecto se guarda desde su nombre, arriba a la derecha.";

/** Dirección de la revisión previa (Salida, parte "Revisión previa") desde cualquier pestaña. */
export function searchRevisionPrevia(search: string): string {
  return conNivel(conNivel(conNivel(search, "panel", null), "pestana", "salida"), "foco", "revision");
}

export function BarraLaminas({ canExport, onIrEditorAnterior: _sinUso, pestana, ...exportar }: Props) {
  const { state } = useSession();
  const location = useLocation();
  const reportScope = useGraficosReportScope(location.search);
  const slides = usePlanStore((s) => s.plan.slides);
  const dirty = usePlanStore((s) => s.dirty);
  const hydrated = usePlanStore((s) => s.hydrated);
  const past = usePlanStore((s) => s.past.length);
  const future = usePlanStore((s) => s.future.length);
  const undo = usePlanStore((s) => s.undo);
  const redo = usePlanStore((s) => s.redo);
  const resumenes = useLaminasUi((s) => s.resumenes);
  const revision = useRevisionPrevia();
  const atajos = usePanelDireccionable(PANEL_ATAJOS_GRAFICOS);
  const vaciar = useVaciarPlan(reportScope);
  const masRef = useRef<HTMLButtonElement>(null);
  // Conflicto de revisión del compartido (A7 H3). El aviso que se anuncia es el toast (`role="alert"`, persistente); la
  // barra lo deja a mano aunque se cierre, sin volver a anunciarlo.
  const enConflicto = useConflictoBorrador((s) => s.conflicto != null);
  const recargando = useConflictoBorrador((s) => s.recargando);

  const ids = useMemo(() => slides.map((s) => s.id), [slides]);
  const titulo = useMemo(() => {
    const portada = slides.find((s) => s.tipo === "p_slide_portada");
    const t = portada?.payload?.titulo;
    return typeof t === "string" && t.trim() ? t.trim() : "Informe";
  }, [slides]);
  const modo = modoMultibaseDelPlan(state?.estudio_processing_mode, nBasesPrincipalesDeEstado(state), state?.active_base, reportScope);

  // El nombre del estudio ya está arriba, en el proyecto abierto: la cabecera sólo lleva el del informe si es otro.
  const proyecto = useOptionalProjectShell()?.project.status;
  const nombreArriba = proyecto?.has_project ? nombreVisibleDelProyecto(proyecto) : null;
  const tituloPropio = hydrated && titulo !== "Informe"
    && !mismoNombre(titulo, state?.estudio_nombre) && !mismoNombre(titulo, nombreArriba);

  const meta = PESTANAS_GRAFICOS.find((p) => p.key === pestana) ?? PESTANAS_GRAFICOS[0];
  const estado: EstadoDePestana | null = enConflicto
    ? { tono: "bloqueado", texto: "En conflicto" }
    : !hydrated ? null : dirty ? { tono: "parcial", texto: "Aplicando" } : { tono: "listo", texto: "Aplicado" };
  const hrefRevision = searchRevisionPrevia(location.search);
  // Mientras el plan se lee no hay cifra que dar: "0 láminas" decía que el informe estaba vacío.
  const cifras: CifraDePestana[] = !hydrated ? [] : [
    {
      clave: "laminas",
      valor: formatoConteo(slides.length),
      rotulo: slides.length === 1 ? "lámina" : "láminas",
      titulo: rotuloLaminasYPartes(ids, resumenes),
      rango: 1,
    },
  ];
  // GI5 y G14: en vez de "N avisos" y de "variables con gráfico", la revisión previa. Con el informe vacío no hay nada
  // que revisar y la cifra no aparece; "Sin pendientes" sólo con láminas.
  if (hydrated && slides.length > 0) {
    cifras.push({
      clave: "revision",
      // Con cero va "0 por revisar" en verde, con la misma forma que "67 láminas": "Sin pendientes" sin número quedaba
      // en la fila del rótulo, desalineado de su vecina (Gonzalo, 2026-12-21).
      valor: formatoConteo(revision.total),
      rotulo: "por revisar",
      tono: revision.total > 0 ? "alerta" : "ok",
      titulo: revision.omitidas
        ? `${revision.omitidas === 1 ? "1 lámina no se dibuja" : `${formatoConteo(revision.omitidas)} láminas no se dibujan`} y se omite al exportar. Abre la revisión previa en Salida.`
        : "Revisión previa del informe, en Salida",
      enlace: { search: hrefRevision },
    });
  }

  return (
    <div className="pulso-f6-barra-host">
      <CabeceraDePestana
        className="pulso-f6-cabecera"
        seccion="Gráficos"
        titulo={meta.label}
        icono={meta.icon}
        estado={estado}
        cifras={cifras}
        ariaCifras="Cifras del informe"
        centro={!tituloPropio && !modo.visible ? undefined : (
          <span className="pulso-f6-barra pulso-f6-barra-id" role="group" aria-label="Nombre del informe">
            {tituloPropio && <TituloBarra titulo={titulo} />}
            {modo.visible && <AlcanceDelInforme modo={modo} />}
          </span>
        )}
        acciones={(
          <div className="pulso-f6-barra" role="toolbar" aria-label="Acciones del informe">
            {enConflicto ? (
              <span role="group" aria-label="Conflicto del informe compartido" className="pulso-f6-barra-grupo">
                <SaveStatusIndicator state="error" />
                <span className="pulso-sr-only">{MENSAJE_CONFLICTO_BORRADOR}</span>
                <PulsoButton variant="secondary" title={MENSAJE_CONFLICTO_BORRADOR}
                  disabled={recargando} onClick={() => { void recargarBorradorCompartido(); }}>
                  {ACCION_RECARGAR_BORRADOR}
                </PulsoButton>
              </span>
            ) : (
              <span className="pulso-sr-only" role="status">{estado?.texto === "Aplicado" ? TITULO_APLICADO : estado?.texto ?? ""}</span>
            )}
            {/* G14: "Exportar" sólo se apaga si no hay nada que exportar; los avisos no lo detienen. */}
            <ExportarInformeMenu {...exportar} canExportFinal={motivoSinExportar({ padrePermite: canExport, laminas: slides.length }) === null}
              motivoSinExportar={motivoSinExportar({ padrePermite: canExport, laminas: slides.length })}
              omitiran={revision.omitidas}
              hrefRevision={`${location.pathname}${hrefRevision}`}
              sinAnclado={pestana === "salida"} />
            <MenuMas
              undo={{ disabled: past === 0, run: undo }}
              redo={{ disabled: future === 0, run: redo }}
              vaciar={{ ...itemVaciarMenu(vaciar.disponibilidad), abrir: vaciar.pedir }}
              onAtajos={atajos.abrir}
              disparadorRef={masRef}
            />
          </div>
        )}
      />
    {vaciar.pendiente && <ConfirmacionVaciar control={vaciar} retornoRef={masRef} />}
    <span role="status" className="pulso-sr-only">{vaciar.mensaje}</span>
    </div>
  );
}

/**
 * El alcance del informe ("Un informe conjunto (2 bases)"). Era una etiqueta con cursor de ayuda que no respondía al clic
 * (Gonzalo, 2026-12-21): ahora es un botón que abre su explicación y dice dónde se cambia.
 */
export function AlcanceDelInforme({ modo }: { modo: ModoMultibase }) {
  // Enlazable como todo overlay (`panel=alcance-informe`): recargar o copiar el enlace la deja abierta.
  const panel = usePanelDireccionable(PANEL_ALCANCE_INFORME);
  return (
    <Popover
      open={panel.abierto}
      onOpenChange={(abrir) => (abrir ? panel.abrir() : panel.cerrar())}
      align="center"
      maxWidth={320}
      ariaLabel={modo.etiqueta}
      className="pulso-f6-alcance-explicacion"
      trigger={(
        <button type="button" className={`pulso-chrome-status-chip pulso-f6-barra-chip pulso-f6-barra-alcance is-${modo.clave}`} aria-haspopup="dialog">
          <Layers3 size={13} aria-hidden="true" />
          {modo.etiqueta}
        </button>
      )}
    >
      <div {...panel.props}>
        <p>{modo.explicacion}</p>
        <p className="pulso-f6-alcance-explicacion-donde">Cómo se trabajan las bases se decide en Carga.</p>
      </div>
    </Popover>
  );
}

/** El título de la portada repite el nombre del estudio, sin contar mayúsculas, espacios ni el punto final. */
export function mismoNombre(titulo: string, estudio: string | null | undefined): boolean {
  const normal = (t: string) => t.trim().replace(/\s+/g, " ").replace(/\.$/, "").toLocaleLowerCase("es");
  return !!estudio && normal(titulo) === normal(estudio);
}

/** Título del informe en la barra (G11): el texto tal como viene; si llega entero en mayúsculas, va más liviano. */
export function tituloDeBarra(texto: string): { texto: string; enMayusculas: boolean } {
  const letras = texto.match(/\p{L}/gu) ?? [];
  const enMayusculas = letras.length >= 6 && !/\p{Ll}/u.test(texto);
  return { texto, enMayusculas };
}

export function TituloBarra({ titulo }: { titulo: string }) {
  const { texto, enMayusculas } = tituloDeBarra(titulo);
  return <strong className={`pulso-f6-barra-titulo${enMayusculas ? " is-mayusculas" : ""}`} title={texto}>{texto}</strong>;
}

const ROTULO_APLICADO: Partial<Record<SaveState, string>> = { saved: "Aplicado", dirty: "Aplicando", loading: "Cargando" };

/**
 * Marca de "Aplicado" (H10) en castellano normal (G11): el indicador del kit pinta su rótulo en versalitas, así que aquí
 * aporta sólo su ícono, su color y su anuncio (`role="status"` con el rótulo como nombre) y el rótulo visible va aparte.
 */
export function EstadoAplicado({ estado }: { estado: SaveState }) {
  const rotulo = ROTULO_APLICADO[estado] ?? "Aplicado";
  return (
    <span className="pulso-f6-barra-guardado" data-estado={estado}>
      <SaveStatusIndicator state={estado} savedLabel={rotulo} dirtyLabel={rotulo} showLabel={false} />
      <span aria-hidden="true">{rotulo}</span>
    </span>
  );
}

/** Tono del kit para el chip de avisos (G11): lo que bloquea es advertencia, no error; lo demás, neutro con su triángulo. */
export function tonoDelChipAvisos(tono: ChipAvisos["tono"]): "warn" | "neutral" {
  return tono === "bloquea" ? "warn" : "neutral";
}

export type ChipAvisos = {
  /** Con el informe vacío y nada que avisar no hay chip: un informe sin láminas es el estado inicial, no un aviso. */
  visible: boolean;
  /** Cuántos avisos: la cifra de la cabecera (R1). */
  n: number;
  texto: string;
  /** `bloquea` (algo impide exportar; tono de advertencia, G11), `avisa` (hay que revisar algo) o `quieto` (sin avisos, sin triángulo). */
  tono: "bloquea" | "avisa" | "quieto";
  titulo: string;
};

/** Qué dice el botón de avisos de la barra (G2 de la segunda pasada: "1 aviso" en rojo sobre un informe vacío). */
export function chipAvisos({ nLaminas, nAvisos, nBloquean }: { nLaminas: number; nAvisos: number; nBloquean: number }): ChipAvisos {
  if (nAvisos === 0) return { visible: nLaminas > 0, n: 0, texto: "Sin avisos", tono: "quieto", titulo: "Avisos del informe" };
  const texto = nAvisos === 1 ? "1 aviso" : `${formatoConteo(nAvisos)} avisos`;
  if (nBloquean > 0) {
    return { visible: true, n: nAvisos, texto, tono: "bloquea", titulo: nBloquean === 1 ? "1 bloquea la exportación" : `${formatoConteo(nBloquean)} bloquean la exportación` };
  }
  return { visible: true, n: nAvisos, texto, tono: "avisa", titulo: "Avisos del informe" };
}

/** Índice del próximo ítem enfocable al moverse con flechas, Inicio o Fin; `null` si la tecla no es de navegación. */
export function indiceMenuTrasTecla(tecla: string, actual: number, total: number): number | null {
  if (total === 0) return null;
  switch (tecla) {
    case "ArrowDown": return actual < 0 ? 0 : (actual + 1) % total;
    case "ArrowUp": return actual < 0 ? total - 1 : (actual - 1 + total) % total;
    case "Home": return 0;
    case "End": return total - 1;
    default: return null;
  }
}

function MenuMas({ undo, redo, vaciar, onAtajos, disparadorRef }: {
  undo: { disabled: boolean; run: () => void };
  redo: { disabled: boolean; run: () => void };
  /** Vaciar el informe (C14): abre la confirmación en línea, no vacía. */
  vaciar: ItemVaciarMenu & { abrir: () => void };
  /** Los atajos de teclado de Gráficos (`?panel=atajos`). */
  onAtajos: () => void;
  disparadorRef: RefObject<HTMLButtonElement>;
}) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const items = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])]
    .filter((el) => !el.disabled && getComputedStyle(el).display !== "none");
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAbierto(false);
      disparadorRef.current?.focus();
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", esc);
    // Al abrir, el foco entra en el primer ítem disponible (patrón menú: flechas, Inicio, Fin, Escape).
    const marco = requestAnimationFrame(() => items()[0]?.focus());
    return () => {
      cancelAnimationFrame(marco);
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto, disparadorRef]);
  const item = (fn: () => void) => () => { setAbierto(false); fn(); };
  // Un ítem no disponible sigue enfocable (aria-disabled) para que su motivo se lea; activarlo no hace nada.
  const itemCompartir = (accion: { habilitado: boolean; abrir: () => void }) => accion.habilitado
    ? { onClick: item(accion.abrir) }
    : { "aria-disabled": true as const, onClick: () => undefined };
  const navegar = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const lista = items();
    const siguiente = indiceMenuTrasTecla(e.key, lista.indexOf(document.activeElement as HTMLButtonElement), lista.length);
    if (siguiente === null) return;
    e.preventDefault();
    lista[siguiente]?.focus();
  };
  return (
    <div className="pulso-f6-mas" ref={ref}>
      <PulsoButton ref={disparadorRef} variant="icon" tone="quiet" aria-label="Más acciones" aria-haspopup="menu"
        aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        <MoreHorizontal aria-hidden="true" />
      </PulsoButton>
      {abierto && (
        <div className="pulso-f6-mas-menu" role="menu" aria-label="Más acciones" ref={menuRef} onKeyDown={navegar}>
          <button type="button" role="menuitem" className="pulso-f6-solo-compacto-barra" disabled={undo.disabled} onClick={item(undo.run)}>
            <Undo2 size={14} aria-hidden="true" /> Deshacer
          </button>
          <button type="button" role="menuitem" className="pulso-f6-solo-compacto-barra" disabled={redo.disabled} onClick={item(redo.run)}>
            <Redo2 size={14} aria-hidden="true" /> Rehacer
          </button>
          <button type="button" role="menuitem" data-pulso-abre-panel={PANEL_ATAJOS_GRAFICOS.id} onClick={item(onAtajos)}>
            <Keyboard size={14} aria-hidden="true" />
            <span>Atajos de teclado</span>
          </button>
          <button type="button" role="menuitem" className="pulso-f6-mas-peligro" {...itemCompartir(vaciar)}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{vaciar.etiqueta}<small>{vaciar.detalle}</small></span>
          </button>
        </div>
      )}
    </div>
  );
}
