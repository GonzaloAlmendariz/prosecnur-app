// Barra de la pestaña Láminas (F6.1, parte 2): sólo lo que cambia la salida o la sigue — informe y alcance, láminas y
// partes, guardado, deshacer, avisos, cobertura, plan sugerido y Exportar como primario único. Lo que era de la era
// ggplot (estilo global, guías como entregable) sale. El menú ⋯ lleva el estilo del cliente (su pestaña), el plan
// portátil (C11) y las secciones JSON (C12) en diálogos propios (decisión 10), y vaciar el plan (C14) con confirmación
// en línea; la lógica vive una sola vez en `../compartir/`. En el informe compartido lo que escribe la base activa queda
// deshabilitado con motivo (decisión 20); vaciar no, porque escribe en el borrador de ese informe.

import { teclaMod } from "../../../lib/teclado";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import { Archive, FileJson, Layers3, MoreHorizontal, Palette, Redo2, RotateCcw, Scale, Undo2 } from "../../../vendor/lucide-react";
import { SaveStatusIndicator, type SaveState } from "../../../components/SaveStatusIndicator";
import { PulsoButton } from "../../../components/PulsoButton";
import { useSession } from "../../../lib/SessionContext";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { ExportarInformeMenu, type ExportarInformeMenuProps } from "../ExportarInformeMenu";
import { modoMultibaseDelPlan } from "../modoMultibase";
import { PANEL_AVISOS_INFORME, PANEL_DIFERENCIAS_INFORME, PANEL_PLAN_PORTATIL, PANEL_SECCIONES_JSON } from "../panelesGraficos";
import { DialogoCompartir } from "../compartir/DialogoCompartir";
import { itemsCompartirMenu, type ItemCompartirMenu } from "../compartir/menuCompartir";
import { PlanPortatilContenido } from "../compartir/PlanPortatilContenido";
import { SeccionesJsonContenido } from "../compartir/SeccionesJsonContenido";
import { useCompartirPlan } from "../compartir/useCompartirPlan";
import { ConfirmacionVaciar } from "../compartir/ConfirmacionVaciar";
import { itemVaciarMenu, type ItemVaciarMenu } from "../compartir/vaciarPlan";
import { useVaciarPlan } from "../compartir/useVaciarPlan";
import { usePlanCoverage } from "../usePlanCoverage";
import { CabeceraDePestana, type EstadoDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import type { CifraDePestana } from "../../../components/procesamiento/CifrasDePestana";
import { PESTANAS_GRAFICOS } from "../pestanaGraficos";
import type { GraficosTabId } from "../../../lib/navegacion/catalogos/procesamiento";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConPanel } from "../../../lib/navegacion/paneles";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { SuggestedPlanButton } from "../SuggestedPlanButton";
import { usePlanValidator } from "../usePlanValidator";
import { motivoSinExportar } from "../exportarInformeRegla";
import { useLaminasUi } from "./laminasStore";
import { useAvisosPlanSesion } from "../avisosPlan";
import { ACCION_RECARGAR_BORRADOR, MENSAJE_CONFLICTO_BORRADOR, recargarBorradorCompartido, useConflictoBorrador } from "../conflictoBorrador";
import { agruparAvisos, rotuloLaminasYPartes, totalAvisos } from "./resumenInforme";
import { useColoresPendientes } from "../estilo/ColoresPendientesAviso";
import { useDeclaracionAplicada } from "../useDeclaracionAplicada";
import { formatoConteo } from "../../../lib/formatoNumero";
import { EstiloEnBarra } from "./EstiloEnBarra";
import { DatosInformeDialog } from "./datosInforme/DatosInformeDialog";
import "./movimiento.css";
import "./laminasWorkbench.css";
import "./barraLaminas.css";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";

type Props = Omit<ExportarInformeMenuProps, "canExportFinal"> & {
  canExport: boolean;
  /** Sin uso en la barra desde C14: ningún ítem del menú ⋯ manda fuera de Láminas. Queda por compatibilidad del llamador. */
  onIrEditorAnterior?: () => void;
  /** La pestaña activa: su nombre e ícono van en la cabecera (R1). */
  pestana: GraficosTabId;
};

const MOD = teclaMod();

/** Qué dice «Aplicado» (H10): el informe está en el proyecto abierto; el archivo se guarda desde el proyecto. */
const TITULO_APLICADO = "Los cambios del informe ya están en el proyecto abierto. Para llevarlos al archivo, el proyecto se guarda desde su nombre, arriba a la derecha.";

export function BarraLaminas({ canExport, onIrEditorAnterior: _sinUso, pestana, ...exportar }: Props) {
  const { state } = useSession();
  const location = useLocation();
  const reportScope = useGraficosReportScope(location.search);
  const cobertura = usePlanCoverage();
  const slides = usePlanStore((s) => s.plan.slides);
  const dirty = usePlanStore((s) => s.dirty);
  const hydrated = usePlanStore((s) => s.hydrated);
  const past = usePlanStore((s) => s.past.length);
  const future = usePlanStore((s) => s.future.length);
  const undo = usePlanStore((s) => s.undo);
  const redo = usePlanStore((s) => s.redo);
  const resumenes = useLaminasUi((s) => s.resumenes);
  const validator = usePlanValidator();
  const planPortatilPanel = usePanelDireccionable(PANEL_PLAN_PORTATIL);
  const seccionesJsonPanel = usePanelDireccionable(PANEL_SECCIONES_JSON);
  const diferenciasPanel = usePanelDireccionable(PANEL_DIFERENCIAS_INFORME);
  const compartir = useCompartirPlan(reportScope);
  const vaciar = useVaciarPlan(reportScope);
  const { irA } = useSeccion("procesamiento");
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
  const avisosPlan = useAvisosPlanSesion();
  const { avisos: avisosEquivalencias } = useDeclaracionAplicada();   // ADR 0096: los avisos de la siembra cuentan en «N avisos»
  const grupos = useMemo(() => agruparAvisos(validator.issues, resumenes, ids, avisosPlan, avisosEquivalencias), [validator.issues, resumenes, ids, avisosPlan, avisosEquivalencias]);
  // Los colores que faltan bloquean «Exportar» (P8): cuentan como un aviso que bloquea, igual que en el panel (U9).
  const sinColor = useColoresPendientes().pendientes.length > 0;
  const chip = chipAvisos({ nLaminas: slides.length, nAvisos: totalAvisos(grupos) + (sinColor ? 1 : 0), nBloquean: grupos.bloquean.length + (sinColor ? 1 : 0) });

  // R1 y R2 (2026-12-09): la barra del informe es la cabecera de pestaña del módulo (CabeceraDePestana, la de Carga a
  // Analítica): la pestaña en el título, "Aplicado" como estado, láminas, avisos y cobertura como cifras, y el informe,
  // su formato y Exportar como acciones. Deshacer y rehacer bajan a la barra de la lámina (y siguen en el menú ⋯).
  const meta = PESTANAS_GRAFICOS.find((p) => p.key === pestana) ?? PESTANAS_GRAFICOS[0];
  const estado: EstadoDePestana | null = enConflicto
    ? { tono: "bloqueado", texto: "En conflicto" }
    : !hydrated ? null : dirty ? { tono: "parcial", texto: "Aplicando" } : { tono: "listo", texto: "Aplicado" };
  const cifras: CifraDePestana[] = [
    {
      clave: "laminas",
      valor: formatoConteo(slides.length),
      rotulo: slides.length === 1 ? "lámina" : "láminas",
      titulo: rotuloLaminasYPartes(ids, resumenes),
      rango: 1,
    },
  ];
  if (chip.visible) {
    cifras.push({
      clave: "avisos",
      valor: formatoConteo(chip.n),
      rotulo: chip.n === 1 ? "aviso" : "avisos",
      tono: chip.tono === "quieto" ? "ok" : "alerta",
      titulo: chip.titulo,
      enlace: { search: searchConPanel(location.search, PANEL_AVISOS_INFORME) },
    });
  }
  const resumenCobertura = cobertura.coverage?.summary;
  if (resumenCobertura && !cobertura.error) {
    cifras.push({
      clave: "cobertura",
      valor: formatoConteo(resumenCobertura.included_graphable),
      base: formatoConteo(resumenCobertura.graphable_variables),
      rotulo: "variables con gráfico",
      tono: resumenCobertura.unused_graphable === 0 ? "ok" : "alerta",
      titulo: "Lo que entra al informe se decide en Plantillas",
      enlace: { search: conNivel(location.search, "pestana", "plantillas") },
      rango: 3,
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
        // R30 (2026-12-09): el informe (nombre, alcance y formato) va en el hueco libre de la cabecera y no entre las
        // acciones, donde se cortaba con espacio de sobra a su izquierda.
        centro={(
          <span className="pulso-f6-barra pulso-f6-barra-id" role="group" aria-label="Nombre y formato del informe">
            <TituloBarra titulo={titulo} />
            {modo.visible && (
              <span className={`pulso-chrome-status-chip pulso-f6-barra-chip pulso-f6-barra-alcance is-${modo.clave}`} title={modo.explicacion}>
                <Layers3 size={13} aria-hidden="true" />
                {modo.etiqueta}
                <span className="pulso-sr-only">: {modo.explicacion}</span>
              </span>
            )}
            <EstiloEnBarra />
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
            <SuggestedPlanButton />
            <ExportarInformeMenu {...exportar} canExportFinal={canExport && validator.canExport}
              motivoSinExportar={motivoSinExportar({ padrePermite: canExport, errores: validator.errors.length, laminas: slides.length })} />
            <MenuMas
              undo={{ disabled: past === 0, run: undo }}
              redo={{ disabled: future === 0, run: redo }}
              compartir={itemsCompartirMenu(compartir.disponibilidad).map((it) => ({
                ...it,
                abrir: it.clave === "plan-portatil" ? planPortatilPanel.abrir : seccionesJsonPanel.abrir,
              }))}
              vaciar={{ ...itemVaciarMenu(vaciar.disponibilidad), abrir: vaciar.pedir }}
              onIrEstilo={() => irA("pestana", "identidad")}
              onDiferencias={diferenciasPanel.abrir}
              disparadorRef={masRef}
            />
          </div>
        )}
      />
    {vaciar.pendiente && <ConfirmacionVaciar control={vaciar} retornoRef={masRef} />}
    <span role="status" className="pulso-sr-only">{vaciar.mensaje}</span>
    <DialogoCompartir
      panel={PANEL_PLAN_PORTATIL}
      clave="f6-plan-portatil"
      titulo="Plan portátil"
      descripcion="Composición, estilos y ajustes del informe para llevarlos a otro proyecto. El formulario y las respuestas no viajan."
      icono={<Archive size={18} aria-hidden="true" />}
      size="lg"
      alto="contenido"
      retornoRef={masRef}
      mensaje={compartir.estado.mensaje}
      error={compartir.estado.error}
    >
      <PlanPortatilContenido control={compartir} />
    </DialogoCompartir>
    <DialogoCompartir
      panel={PANEL_SECCIONES_JSON}
      clave="f6-secciones-json"
      titulo="Exportar o importar secciones"
      descripcion={`Archivo JSON con las partes del plan elegidas, ${compartir.nSecciones} de ${compartir.totalSecciones} incluidas.`}
      icono={<FileJson size={18} aria-hidden="true" />}
      size="lg"
      alto="contenido"
      retornoRef={masRef}
      mensaje={compartir.estado.mensaje}
      error={compartir.estado.error}
    >
      <SeccionesJsonContenido control={compartir} />
    </DialogoCompartir>
    {/* G8, G12 y G13: se abre desde el menú Exportar, que está en todas las pestañas; por eso se monta con la barra. */}
    <DatosInformeDialog />
    </div>
  );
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

type AccionCompartirMenu = ItemCompartirMenu & { abrir: () => void };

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

function MenuMas({ undo, redo, compartir, vaciar, onIrEstilo, onDiferencias, disparadorRef }: {
  undo: { disabled: boolean; run: () => void };
  redo: { disabled: boolean; run: () => void };
  /** Plan portátil (C11) y secciones JSON (C12), cada uno con su panel. */
  compartir: AccionCompartirMenu[];
  /** Vaciar el plan (C14): abre la confirmación en línea, no vacía. */
  vaciar: ItemVaciarMenu & { abrir: () => void };
  /** La pestaña «Estilo del cliente» de Procesamiento > Gráficos. */
  onIrEstilo: () => void;
  /** «Diferencias del informe» (ADR 0128): la revisión en lote de las láminas con cruce, `?panel=diferencias`. */
  onDiferencias: () => void;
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
          <button type="button" role="menuitem" onClick={item(onIrEstilo)}>
            <Palette size={14} aria-hidden="true" />
            <span>Formato<small>Su pestaña: portada, colores, logos y letra</small></span>
          </button>
          <button type="button" role="menuitem" data-pulso-abre-panel={PANEL_DIFERENCIAS_INFORME.id} onClick={item(onDiferencias)}>
            <Scale size={14} aria-hidden="true" />
            <span>Diferencias del informe<small>Marcas de las láminas con cruce</small></span>
          </button>
          {compartir.map((accion) => (
            <button key={accion.clave} type="button" role="menuitem" data-pulso-abre-panel={accion.panel.id} {...itemCompartir(accion)}>
              {accion.clave === "plan-portatil" ? <Archive size={14} aria-hidden="true" /> : <FileJson size={14} aria-hidden="true" />}
              <span>{accion.etiqueta}<small>{accion.detalle}</small></span>
            </button>
          ))}
          <button type="button" role="menuitem" className="pulso-f6-mas-peligro" {...itemCompartir(vaciar)}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{vaciar.etiqueta}<small>{vaciar.detalle}</small></span>
          </button>
        </div>
      )}
    </div>
  );
}
