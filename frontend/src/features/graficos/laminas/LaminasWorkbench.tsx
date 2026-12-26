// Pestaña Láminas de Procesamiento › Gráficos (F6.1, parte 1): Estructura · Visor · Inspector.
// Dirección: `/graficos?pestana=laminas&foco=<slide.id>[:g2]&panel=inspector` (`../focoLamina.ts`; el heredado `l-07` se
// lee y se reescribe al id). `foco` es la fuente de verdad de la lámina
// seleccionada; se refleja en `usePlanStore.select` para que el Editor anterior abra en la misma lámina.

import { Presentation } from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { searchDePiezaIdentidad } from "../estilo/direccionIdentidad";
import { useSession } from "../../../lib/SessionContext";
import { useAvisosPlanSesion } from "../avisosPlan";
import { useDeclaracionAplicada } from "../useDeclaracionAplicada";
import { conNivel } from "../../../lib/navegacion/direccion";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { searchConPanel, searchSinPanel, usePanelDireccionable, type PanelDeclarado } from "../../../lib/navegacion/paneles";
import { PANEL_EMPAREJADO } from "./emparejado/panelEmparejado";
import { PANEL_AVISOS_INFORME, PANEL_DIFERENCIAS_INFORME, PANEL_ESTRUCTURA_LAMINAS, PANEL_INSPECTOR_LAMINA } from "../panelesGraficos";
import { parseGraficosReportScope } from "../reportScope";
import { leerSlideMeta } from "../slideMeta";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../store";
import { usePlanValidator } from "../usePlanValidator";
import { EstructuraInforme, type MarcaValidacion } from "./EstructuraInforme";
import { InspectorLamina, ranuraEditada } from "./InspectorLamina";
import { ContextoMesa } from "./editorGrafico/mesaEdicion";
import { PestanasDeEdicion, ZonaVariables } from "./editorGrafico/ZonaVariables";
import { useEdicionUi } from "./editorGrafico/graficoEnEdicion";
import { VisorLamina } from "./VisorLamina";
import { useVistaEstructura, vieneDeCambioDeVista } from "./vistaEstructura";
import { RepetirLaminaDialog } from "./repetir/RepetirLaminaDialog";
import { PANEL_REPETIR_LAMINA } from "./repetir/panelRepetir";
import { lecturaRepetir, motivoSinRepetir } from "./repetir/opcionesRepetir";
import { SelectorVistaEstructura } from "./SelectorVistaEstructura";
import { useDibujoDeFondo } from "./useDibujoDeFondo";
import { usePreviaLaminas } from "./usePreviaLaminas";
import { lazyWithReload } from "../../../lib/lazyWithReload";
import { CargaDeModulo } from "../../../components/CargaDeModulo";
import { PanelAvisos } from "./PanelAvisos";
import { useColoresPendientes } from "../estilo/ColoresPendientesAviso";
import { useFijarBase } from "../useFijarBase";
import { EditorAmplio } from "./EditorAmplio";
import { DiferenciasPaneles } from "./diferencias/DiferenciasPaneles";
import { agruparAvisos } from "./resumenInforme";
import { construirEstructura, preguntasDeLamina } from "./modeloEstructura";
import { nombreEnEstructura } from "./tituloQueSale";
import { useVariablesConIndicadores } from "./useVariablesConIndicadores";
import { focoDeId, resolverFocoLamina } from "../focoLamina";
import { useLaminasUi } from "./laminasStore";
import { mandaLaDireccion, reconciliarSeleccion, vecinaAlEliminar } from "./seleccionLamina";
import { clasesLaminasVacia, esLateral, lateralVisible, resolverLateral, type Lateral } from "./lateralLaminas";
import { useAnchoCompacto, useSideoverModal } from "./useSideoverModal";
import { useReencajeLienzo } from "./useReencajeLienzo";
import { AccionesLamina } from "./AccionesLamina";
import { anuncioDeMovimiento, enfocarBusquedaEstructura, posicionEnfocadaEnEstructura, useAtajosLaminas } from "./useAtajosLaminas";
import { useAtajosVisor } from "./atajosVisor";
import { cuantasSinTitulo, siguienteSinTitulo, useTituloLienzo } from "./modeloTituloLienzo";
import { camposTextoDe } from "./ZonasTextoLamina";
import { composicionDe } from "../iconos/composicion";
import { AccionesInformeVacio } from "./AccionesInformeVacio";
import { toast } from "../../../components/toasterStore";
import { SelectorTipoLamina } from "./selectores/SelectorTipoLamina";
import { SelectorTipoGrafico } from "./selectores/SelectorTipoGrafico";
import { esPanelSelector, PANEL_TIPO_GRAFICO, PANEL_TIPO_LAMINA } from "./selectores/panelesSelectores";
import { useSelectoresUi, type ModoSelectorLamina } from "./selectores/selectoresStore";
import { usePreviewLamina } from "./usePreviewLamina";
import { faltaEnLamina } from "./faltaLamina";
import { useRanurasLamina } from "./useRanurasLamina";
import { graficadorDisplayName } from "../graficadorDisplay";
import { firstVariableRefFromGraph } from "../slideAutoTitle";
import { useGraficosRegistry } from "../useGraficosRegistry";
import type { GraficadorRef } from "../../../api/graficos";
import "./movimiento.css";
import "./laminasWorkbench.css";
import "./editorGrafico/mesaEdicion.css";
import { EstadoVacio } from "../../../components/EstadoVacio";

const panelDe = (l: Lateral) => (l === "estructura" ? PANEL_ESTRUCTURA_LAMINAS : PANEL_INSPECTOR_LAMINA);

/**
 * X2 H8 (QA de la oleada 2): el plan quedó vacío (Vaciar el plan, o eliminar la última lámina) y la dirección todavía
 * nombra una lámina: ese `foco` ya no existe y se borra. Sólo en la transición de "tenía láminas" a "no tiene": un
 * enlace con `foco` que llega antes que el plan (0 láminas porque aún no carga) no se toca.
 */
export function focoHuerfanoTrasVaciar({ antes, ahora, foco }: { antes: number; ahora: number; foco: string | null | undefined }): boolean {
  return antes > 0 && ahora === 0 && !!foco;
}

type Props = {
  /** Sin uso desde el retiro del Editor anterior; se acepta para no romper llamadores. */
  onIrEditorAnterior?: () => void;
};

function MesaLista({ onIrEditorAnterior }: Props) {
  const { state } = useSession();
  // Al volver del mosaico la mesa entra con el gesto de las rutas; al abrir la pestaña ya entra la ruta entera.
  const [entraDeOtraVista] = useState(vieneDeCambioDeVista);
  // Lo que el backend cambió en el plan al abrirlo (población antigua migrada) va al canal de Avisos (ver avisosPlan.ts).
  const avisosPlan = useAvisosPlanSesion();
  // Desfase de la declaración aplicada y avisos de la siembra del compartido (ADR 0096 decisión 8): grupo propio en Avisos.
  const { avisos: avisosEquivalencias } = useDeclaracionAplicada();
  const location = useLocation();
  const navigate = useNavigate();
  const slides = usePlanStore((s) => s.plan.slides);
  const selectedSlideId = usePlanStore((s) => s.selectedSlideId);
  const planEditado = usePlanStore((s) => s.dirty);
  const select = usePlanStore((s) => s.select);
  const { issues } = usePlanValidator();
  const inspector = usePanelDireccionable(PANEL_INSPECTOR_LAMINA);
  const avisos = usePanelDireccionable(PANEL_AVISOS_INFORME);
  const revisionDiferencias = usePanelDireccionable(PANEL_DIFERENCIAS_INFORME);
  const colores = useColoresPendientes();
  const coloresPendientes = { laminas: new Set(colores.pendientes.map((p) => p.slideId)).size, completar: colores.completar };
  const baseImplicita = useFijarBase();
  const resumenes = useLaminasUi((s) => s.resumenes);
  const parte = useLaminasUi((s) => s.parte);
  const setParte = useLaminasUi((s) => s.setParte);
  const setSeccion = useLaminasUi((s) => s.setSeccionInspector);
  const seccionInspector = useLaminasUi((s) => s.seccionInspector);
  const lateralPreferido = useLaminasUi((s) => s.lateral);
  const setLateralPreferido = useLaminasUi((s) => s.setLateral);
  const duplicateSlide = usePlanStore((s) => s.duplicateSlide);
  const moveSlide = usePlanStore((s) => s.moveSlide);
  const removeSlide = usePlanStore((s) => s.removeSlide);
  const undo = usePlanStore((s) => s.undo);

  const variables = useVariablesConIndicadores(slides);
  // Un mismo título en la tira, el visor y la Estructura: el que va a salir (G15/U13).
  // Segunda pasada, hallazgo 5: cada fila lleva de subtítulo la pregunta de sus gráficos, no el nombre de la composición.
  const estructura = useMemo(
    () => construirEstructura(slides, (sl, tipoLabel) => nombreEnEstructura(sl, variables, tipoLabel), (sl) => preguntasDeLamina(sl, variables)),
    [slides, variables],
  );
  const direccion = useSeccion("procesamiento");
  const foco = useMemo(() => resolverFocoLamina(direccion.foco, slides), [direccion.foco, slides]);
  const total = estructura.laminas.length;
  const ids = useMemo(() => slides.map((x) => x.id), [slides]);
  // `foco` (URL) contra `selectedSlideId` (plan): ver seleccionLamina.ts. El foco visto la vez anterior dice si lo que
  // cambió fue la URL (manda ella) o el plan (manda la lámina seleccionada y el foco la sigue).
  const focoVisto = useRef<string | null | undefined>(undefined);
  // Mientras la vista se carga, la dirección gana a la lámina guardada en la config (X5, H12; seleccionLamina.ts).
  const focoDeEntrada = useRef(direccion.foco);
  const huboEdicion = useRef(false);
  if (planEditado) huboEdicion.current = true;
  const reconciliacion = reconciliarSeleccion({
    ids,
    focoId: foco?.id ?? null,
    focoHeredado: foco?.heredado ?? false,
    focoCambio: mandaLaDireccion({
      focoVisto: focoVisto.current,
      foco: direccion.foco,
      focoDeEntrada: focoDeEntrada.current,
      editado: huboEdicion.current,
    }),
    selectedId: selectedSlideId,
  });
  const posicionSeleccionada = reconciliacion.posicion;
  const lamina = posicionSeleccionada ? estructura.laminas[posicionSeleccionada - 1] : null;
  const slide = lamina ? slides[lamina.posicion - 1] ?? null : null;
  const ranura = foco && foco.id === lamina?.id ? foco.ranura : null;
  // Repetir para otras preguntas (20-12): sólo una lámina de una pregunta; si no, el botón dice por qué.
  const repetir = usePanelDireccionable(PANEL_REPETIR_LAMINA);
  const lecturaPremisa = useMemo(() => (slide ? lecturaRepetir(slide, variables) : { ok: false as const, motivo: "" }), [slide, variables]);
  // Maquetas de fábrica; "Previsualizar" dibuja la lámina abierta y "Todas", el informe (previaLaminas.ts, 21-12).
  const previa = usePreviaLaminas(slide);
  // El lote que dibuja las láminas en segundo plano (antes lo montaba la tira de miniaturas): sólo con "Todas".
  useDibujoDeFondo(estructura, lamina ? lamina.posicion : null, previa.todas);

  const escribirFoco = useCallback((valor: string | null) => {
    navigate({ pathname: location.pathname, search: conNivel(location.search, "foco", valor) }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  // El `foco` cuenta como visto sólo con el plan cargado: un enlace (`l-13` o un id) que llega antes que las láminas
  // sigue mandando cuando éstas llegan, en vez de perder contra la primera que `loadPlan` deja seleccionada.
  useEffect(() => {
    if (ids.length) focoVisto.current = direccion.foco;
    if (reconciliacion.seleccionar) select(reconciliacion.seleccionar);
    const mostrada = reconciliacion.posicion ? ids[reconciliacion.posicion - 1] : undefined;
    if (reconciliacion.escribirFoco && mostrada) escribirFoco(focoDeId(mostrada, foco?.id === mostrada ? foco.ranura : null));
  });

  const laminasAntes = useRef(ids.length);
  useEffect(() => {
    const antes = laminasAntes.current;
    laminasAntes.current = ids.length;
    if (focoHuerfanoTrasVaciar({ antes, ahora: ids.length, foco: direccion.foco })) escribirFoco(null);
  }, [ids.length, direccion.foco, escribirFoco]);

  // Los hijos (estructura, tira, visor, avisos, selectores) hablan en posiciones del plan vigente; la URL, en ids. Se
  // traduce al navegar con el plan del store en ese instante (un selector que acaba de insertar ya lo ve).
  const focoDePosicion = useCallback((posicion: number, k?: number | null): string | null => {
    const id = usePlanStore.getState().plan.slides[posicion - 1]?.id;
    return id ? focoDeId(id, k ?? null) : null;
  }, []);

  // Un enlace a una ranura (`foco=l-NN:gK`) abre la sección Gráficos con su tarjeta.
  useEffect(() => { if (ranura !== null) setSeccion("graficos"); }, [ranura, setSeccion]);

  // Cada lámina empieza en su primera parte.
  useEffect(() => { setParte(1); }, [slide?.id, setParte]);

  const irA = useCallback((posicion: number) => {
    if (posicion < 1 || posicion > total) return;
    escribirFoco(focoDePosicion(posicion));
  }, [escribirFoco, focoDePosicion, total]);

  const prepOk = !!state?.analitica_prep_ok || parseGraficosReportScope(location.search) === "consolidated";
  // Por defecto el visor muestra la maqueta (cambiar un título o un gráfico se ve al instante, sin dibujar nada); la vista
  // previa del motor sólo corre con «Previsualizar» activo.
  const { verComoQueda } = previa;
  // Q4-4: con un dato obligatorio pendiente no se pide el dibujo al motor (respondería con un error): queda la maqueta.
  const { graficadoresById, slidesById } = useGraficosRegistry();
  const falta = slide ? faltaEnLamina(slide, graficadoresById) : null;
  const vista = usePreviewLamina(previa.slideDibujo, lamina?.antetituloHeredado ?? null, prepOk && verComoQueda && !falta);
  const ranuras = useRanurasLamina(slide);
  const nombreRanura = useCallback((k: number) => {
    if (!slide) return "";
    const slot = (SLIDE_GRAF_SLOTS[slide.tipo] ?? [])[k - 1];
    const v = slot ? (slide.payload as Record<string, unknown>)[slot] as GraficadorRef | undefined : undefined;
    if (!v?.graficador) return "sin gráfico";
    const variable = firstVariableRefFromGraph(v);
    return `${graficadorDisplayName(v.graficador, graficadoresById[v.graficador])}${variable ? `, ${variable}` : ""}`;
  }, [slide, graficadoresById]);
  // Estructura ⇄ Inspector (excluyentes): la URL dice cuál, la sesión lo recuerda. Ver lateralLaminas.ts.
  const resolucion = resolverLateral(direccion.panel, lateralPreferido);
  const lateral = resolucion.lateral;
  // C1 del acabado (2026-11-08): un solo lateral. Avisos reemplaza al Inspector Y a la Estructura mientras está abierto;
  // al cerrarlo, el recordado vuelve (lateralLaminas.ts).
  // R9-6: la revisión de diferencias también reemplaza al lateral (antes se montaba encima y cortaba la lámina).
  const visible = lateralVisible(lateral, avisos.abierto || revisionDiferencias.abierto);
  useEffect(() => {
    if (resolucion.actualizarPreferencia) setLateralPreferido(lateral);
    if (resolucion.escribirEnUrl && lateral) {
      navigate({ pathname: location.pathname, search: searchConPanel(location.search, panelDe(lateral)) }, { replace: true });
    }
  });
  const searchConLateral = useCallback((search: string, l: Lateral | null) => (
    l ? searchConPanel(search, panelDe(l)) : esLateral(direccion.panel) ? searchSinPanel(search, panelDe(direccion.panel)) : search
  ), [direccion.panel]);
  const ponerLateral = useCallback((l: Lateral | null) => {
    setLateralPreferido(l);
    navigate({ pathname: location.pathname, search: searchConLateral(location.search, l) }, { replace: true });
  }, [location.pathname, location.search, navigate, searchConLateral, setLateralPreferido]);
  // Sobre lo que se ve: con Avisos abierto, «Ajustes» abre el Inspector (y cierra Avisos, que comparte el slot `panel`).
  const alternarLateral = useCallback((l: Lateral) => ponerLateral(visible === l ? null : l), [visible, ponerLateral]);

  // Selectores de tipo (F6.2): abren sobre el lateral (que sigue en la sesión) y cierran en UNA navegación que quita el
  // panel, deja el foco en la lámina o ranura resultante y repone el lateral: dos `navigate` seguidos se pisan.
  // «Revisar emparejado» (ADR 0135 §7) se abre desde el inspector y es el modal mientras está abierto.
  const panelSelector = esPanelSelector(direccion.panel) || direccion.panel === PANEL_EMPAREJADO.id;
  const abrirSelectorLamina = useCallback((modo: ModoSelectorLamina) => {
    useSelectoresUi.getState().prepararLamina(modo);
    navigate({ pathname: location.pathname, search: searchConPanel(location.search, PANEL_TIPO_LAMINA) }, { replace: true });
  }, [location.pathname, location.search, navigate]);
  const abrirSelectorGrafico = useCallback((k: number) => {
    if (!lamina) return;
    useSelectoresUi.getState().prepararGrafico();
    setSeccion("graficos");
    const search = searchConPanel(conNivel(location.search, "foco", focoDeId(lamina.id, k)), PANEL_TIPO_GRAFICO);
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [lamina, location.pathname, location.search, navigate, setSeccion]);
  const cerrarSelector = useCallback((panel: PanelDeclarado, posicion?: number, k?: number | null) => {
    let search = searchSinPanel(location.search, panel);
    const valor = posicion !== undefined ? focoDePosicion(posicion, k) : null;
    if (valor) search = conNivel(search, "foco", valor);
    if (lateralPreferido) search = searchConPanel(search, panelDe(lateralPreferido));
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [focoDePosicion, lateralPreferido, location.pathname, location.search, navigate]);
  const cerrarSelectorLamina = useCallback((posicion?: number) => cerrarSelector(PANEL_TIPO_LAMINA, posicion), [cerrarSelector]);
  const cerrarSelectorGrafico = useCallback((posicion?: number, k?: number | null) => cerrarSelector(PANEL_TIPO_GRAFICO, posicion, k), [cerrarSelector]);
  // Una sola navegación: foco de la ranura y, si hace falta, el inspector abierto (dos `navigate` seguidos se pisan).
  const elegirRanura = useCallback((k: number | null) => {
    if (!lamina) return;
    let search = conNivel(location.search, "foco", focoDeId(lamina.id, k));
    // GI4: seleccionar un gráfico abre su panel; soltarlo (clic en el fondo o Escape) vuelve al de la lámina.
    setSeccion(k !== null ? "graficos" : "contenido");
    if (k !== null) {
      setLateralPreferido("inspector");
      search = searchConLateral(search, "inspector");
    }
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [lamina, location.pathname, location.search, navigate, setSeccion, setLateralPreferido, searchConLateral]);

  // GI4: un clic en el fondo de la lámina abre su panel (en una sola navegación: foco sin ranura e inspector abierto).
  const elegirFondo = useCallback(() => {
    if (!lamina) return;
    setSeccion("contenido");
    setLateralPreferido("inspector");
    const search = searchConLateral(conNivel(location.search, "foco", focoDeId(lamina.id, null)), "inspector");
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [lamina, location.pathname, location.search, navigate, setSeccion, setLateralPreferido, searchConLateral]);

  const hostRef = useRef<HTMLDivElement>(null);
  const marcoInspectorRef = useRef<HTMLDivElement>(null);
  const ajustesRef = useRef<HTMLButtonElement>(null);
  // Bajo 1120 px de contenedor (mismo umbral que el CSS) el inspector se superpone a la lámina: es un diálogo modal.
  const compacto = useAnchoCompacto(hostRef, 1120);
  // Con un selector abierto, su diálogo es el modal: el inspector suelta su trampa de foco y su Escape.
  // Con un gráfico abierto la vista es su mesa de edición (editorGrafico/): el panel es parte de ella y no se superpone.
  const editando = visible === "inspector" && !!slide && ranuraEditada((SLIDE_GRAF_SLOTS[slide.tipo] ?? []).length, ranura, seccionInspector) !== null;
  // Al pasar de lámina con un gráfico abierto, se sigue editando: se abre el primer gráfico de la que llega.
  const irDesdeVisor = useCallback((posicion: number) => {
    const destino = editando ? usePlanStore.getState().plan.slides[posicion - 1] : undefined;
    const valor = destino && SLIDE_GRAF_SLOTS[destino.tipo]?.length ? focoDeId(destino.id, 1) : null;
    if (valor) escribirFoco(valor); else irA(posicion);
  }, [editando, escribirFoco, irA]);
  // De vuelta a la lámina en una ventana angosta: el panel de la lámina la taparía, así que no se abre.
  const volverDeEdicion = useCallback(() => {
    if (!compacto || !lamina) { elegirFondo(); return; }
    setSeccion("contenido");
    navigate({ pathname: location.pathname, search: searchConLateral(conNivel(location.search, "foco", focoDeId(lamina.id, null)), null) }, { replace: true });
    setLateralPreferido(null);
    window.setTimeout(() => ajustesRef.current?.focus({ preventScroll: true }), 60);
  }, [compacto, lamina, elegirFondo, setSeccion, navigate, location.pathname, location.search, searchConLateral, setLateralPreferido]);
  const [zonaVariables, setZonaVariables] = useState<HTMLElement | null>(null);
  const [zonaTipo, setZonaTipo] = useState<HTMLElement | null>(null);
  const [zonaAvisos, setZonaAvisos] = useState<HTMLElement | null>(null);
  const vistaEdicion = useEdicionUi((s) => s.vista);
  const zonas = useMemo(() => (editando ? { variables: zonaVariables, tipo: zonaTipo, avisos: zonaAvisos } : null), [editando, zonaVariables, zonaTipo, zonaAvisos]);
  const inspectorModal = compacto && visible === "inspector" && !panelSelector && !editando;
  const cerrarInspector = useCallback(() => ponerLateral(null), [ponerLateral]);
  // La X y el velo cierran por la misma vía que Escape: el foco vuelve a «Ajustes» (D2).
  // UX 20-12: con el panel de un gráfico abierto, Escape vuelve primero al de su lámina (lo mismo que su botón "Lámina",
  // que además devuelve el foco al "Ajustar" de ese gráfico); un segundo Escape cierra.
  const volverALaLamina = useCallback(() => {
    const boton = marcoInspectorRef.current?.querySelector<HTMLButtonElement>('[data-panel-de="grafico"] [data-volver-lamina]');
    if (!boton) return false;
    boton.click();
    return true;
  }, []);
  const cerrarInspectorConFoco = useSideoverModal({ activo: inspectorModal, contenedor: marcoInspectorRef, retorno: ajustesRef, onCerrar: cerrarInspector, alEscape: volverALaLamina });
  // Avisos y los laterales comparten el slot `panel`: abrir Avisos esconde el lateral abierto (R7-3, C1). En el
  // compacto, donde el Inspector era modal, el foco pasa a Avisos.
  const avisosDesdeModal = avisos.abierto && compacto && lateral === "inspector";
  // El lienzo se re-encaja con FLIP cuando un lateral entra o sale (contrato de movimiento F6, M11).
  useReencajeLienzo(hostRef, `${visible ?? ""}${editando ? "-edicion" : ""}`);

  // «Siguiente sin título» (hallazgo 12): la próxima lámina con título editable y sin título escrito, con su campo abierto
  // en el lienzo. Sólo cuentan las que tienen cabecera de título (una portada o un separador no).
  const conTitulo = useCallback((s: (typeof slides)[number]) => camposTextoDe(
    s.tipo, slidesById[s.tipo]?.args, composicionDe(s.tipo, SLIDE_GRAF_SLOTS[s.tipo] ?? []).fuente !== "estructura",
  ).has("titulo"), [slidesById]);
  const sinTitulo = useMemo(() => cuantasSinTitulo(slides, conTitulo), [slides, conTitulo]);
  const irSiguienteSinTitulo = useCallback(() => {
    const plan = usePlanStore.getState().plan.slides;
    const destino = siguienteSinTitulo(plan, posicionSeleccionada, conTitulo);
    if (destino === null) { toast.exito("Todas las láminas tienen título"); return; }
    const id = plan[destino - 1]?.id;
    if (!id) return;
    irA(destino);
    useTituloLienzo.getState().abrir(id);
  }, [conTitulo, irA, posicionSeleccionada]);

  // ⌘1 / Ctrl+1 la Estructura, ⌘. los Ajustes, ⌘K «¿Qué quieres contar?» para insertar y ⌘↵ «Siguiente sin título»
  // (atajosVisor.ts). Cada botón los muestra en su globo.
  useAtajosVisor({
    activo: !panelSelector,
    estructura: () => alternarLateral("estructura"),
    ajustes: () => alternarLateral("inspector"),
    insertar: () => abrirSelectorLamina("insertar"),
    siguienteSinTitulo: irSiguienteSinTitulo,
  });

  const [anuncioMover, setAnuncioMover] = useState("");
  // J/K, Alt+↑/↓ y «/» (C21). Consumen la tecla antes de que la vea `useShortcutsV2`: ver useAtajosLaminas.ts.
  useAtajosLaminas({
    activo: !panelSelector,
    posicion: posicionSeleccionada,
    total,
    onIr: irA,
    onMover: (dir) => {
      // La lámina de la fila enfocada en la Estructura; si el foco no está en una fila, la activa.
      const enfocada = posicionEnfocadaEnEstructura(document);
      const objetivo = (enfocada !== null ? slides[enfocada - 1] : undefined) ?? slide;
      if (!objetivo) return;
      const desde = slides.findIndex((s) => s.id === objetivo.id) + 1;
      moveSlide(objetivo.id, dir);
      setAnuncioMover(anuncioDeMovimiento(desde, dir, slides.length));
    },
    onBuscar: () => {
      // Sobre lo que se ve (C1): con Avisos abierto la Estructura recordada está oculta y hay que reabrirla.
      if (visible !== "estructura" && lamina) ponerLateral("estructura");
      enfocarBusquedaEstructura();
    },
  });

  const validacion = useMemo(() => {
    const m: Record<string, MarcaValidacion> = {};
    for (const i of issues) {
      if (!i.slideId) continue;
      if (i.severity === "error") m[i.slideId] = "error";
      else if (!m[i.slideId]) m[i.slideId] = "warning";
    }
    return m;
  }, [issues]);

  const grupos = useMemo(() => agruparAvisos(issues, resumenes, slides.map((x) => x.id), avisosPlan, avisosEquivalencias), [issues, resumenes, slides, avisosPlan, avisosEquivalencias]);

  if (!lamina || !slide) {
    return (
      <div className="pulso-f6-laminas-host">
      <div className={clasesLaminasVacia(avisos.abierto)} data-qa-surface="graficos/f6-laminas">
        <EstructuraInforme estructura={estructura} posicionActiva={null} onSeleccionar={irA} validacion={validacion} />
        <div className="pulso-f6-laminas-vacio" role="status">
          {/* 5 nov 2026 (pulido de UI): el vacío dentro del marco de una lámina 16:9 — «aquí verás cada lámina tal
              como sale» dicho con la forma, no sólo con la frase. */}
          <div className="pulso-f6-lamina-fantasma">
          <EstadoVacio
            tamano="normal"
            icono={<Presentation size={18} aria-hidden="true" />}
            titulo="El informe todavía no tiene láminas"
            accion={<AccionesInformeVacio onAgregar={() => abrirSelectorLamina("insertar")} />}
          />
          </div>
        </div>
        {/* R10-3 (C1): dentro del grid, Avisos toma la columna del lateral en vez de superponerse al vacío. */}
        {avisos.abierto && <PanelAvisos panel={avisos} grupos={grupos} estructura={estructura} onIr={irA} coloresPendientes={coloresPendientes} baseImplicita={baseImplicita} />}
      </div>
      <SelectorTipoLamina slide={null} posicion={null} cerrar={cerrarSelectorLamina} />
      </div>
    );
  }

  return (
    <div className="pulso-f6-laminas-host" ref={hostRef}>
    <span className="pulso-sr-only" role="status" aria-live="polite">{anuncioMover}</span>
    <ContextoMesa.Provider value={zonas}>
    <div
      data-vista={editando ? vistaEdicion : undefined}
      className={`pulso-f6-laminas${editando ? " is-editando" : ""}${entraDeOtraVista ? " is-cambio-vista" : ""}${visible === "inspector" ? " is-inspector-abierto" : ""}${visible === "estructura" ? "" : " is-sin-estructura"}${visible === "inspector" ? "" : " is-sin-inspector"}`}
      data-qa-surface="graficos/f6-laminas"
    >
      <EstructuraInforme
        onCerrar={() => ponerLateral(null)}
        acciones={(
          <AccionesLamina
            posicion={lamina.posicion}
            total={total}
            onInsertar={() => abrirSelectorLamina("insertar")}
            onDuplicar={() => duplicateSlide(slide.id)}
            onRepetir={repetir.abrir}
            motivoSinRepetir={motivoSinRepetir(lecturaPremisa, lecturaPremisa.ok ? lecturaPremisa.muestra.bases.length : 0)}
            rotuloRepetir={lecturaPremisa.ok && lecturaPremisa.modo === "bloque" ? "Repetir para otros bloques" : "Repetir para otras preguntas"}
            onMover={(dir) => moveSlide(slide.id, dir)}
            onEliminar={() => {
              const vecina = vecinaAlEliminar(ids, slide.id);
              removeSlide(slide.id);
              if (vecina) select(vecina);
              toast.aviso(`Lámina ${lamina.posicion} eliminada`, {
                detalle: lamina.titulo,
                // Deshacer devuelve la selección a la lámina restaurada, no a la vecina que la sustituyó.
                accion: { label: "Deshacer", onSelect: () => {
                  undo();
                  if (usePlanStore.getState().plan.slides.some((x) => x.id === slide.id)) select(slide.id);
                } },
              });
            }}
          />
        )}
        vista={<SelectorVistaEstructura ancho />}
        estructura={estructura}
        posicionActiva={posicionSeleccionada}
        onSeleccionar={irA}
        validacion={validacion}
      />
      <VisorLamina
        slide={slide}
        verComoQueda={verComoQueda}
        onAlternarComoQueda={previa.alternarLamina}
        previaTodas={previa.todas}
        onAlternarTodas={previa.alternarTodas}
        onTexto={(campo) => {
          // Como un clic en un gráfico abre su tarjeta: el texto abre su campo en Contenido, ya enfocado.
          setSeccion("contenido");
          ponerLateral("inspector");
          window.setTimeout(() => {
            const nombres = campo === "base" ? ["base", "nota", "pie"] : [campo];
            for (const n of nombres) {
              const el = document.querySelector<HTMLElement>(`#pulso-f6-inspector [data-campo="${n}"]`);
              if (el) { el.focus(); el.scrollIntoView({ block: "nearest" }); return; }
            }
          }, 60);
        }}
        lamina={lamina}
        total={total}
        vista={vista}
        prepOk={prepOk}
        parte={parte}
        onParte={setParte}
        onIr={irDesdeVisor}
        motorNativoApagado={leerSlideMeta(slide).motor_nativo === false}
        onAbrirAjustes={() => alternarLateral("inspector")}
        ajustesAbiertos={visible === "inspector"}
        ajustesRef={ajustesRef}
        estructuraAbierta={visible === "estructura"}
        onAlternarEstructura={() => alternarLateral("estructura")}
        onVerAvisos={() => { setSeccion("estado"); ponerLateral("inspector"); }}
        ranuras={ranuras}
        ranuraActiva={ranura}
        nombreRanura={nombreRanura}
        onRanura={elegirRanura}
        onFondo={elegirFondo}
        onCambiarGrafico={abrirSelectorGrafico}
        onInsertarLamina={() => abrirSelectorLamina("insertar")}
        formas={vista.formas}
        edicion={editando ? { onVolver: volverDeEdicion } : null}
        onEditarEnFormato={(pieza) => navigate({ pathname: location.pathname, search: searchDePiezaIdentidad(location.search, pieza) })}
      />
      <div
        ref={marcoInspectorRef}
        className="pulso-f6-inspector-marco"
        {...inspector.props}
        {...(inspectorModal ? { role: "dialog", "aria-modal": true, "aria-labelledby": "pulso-f6-inspector-titulo" } : {})}
        tabIndex={-1}
      >
        <InspectorLamina
          slide={slide}
          lamina={lamina}
          ranura={ranura}
          onRanura={(r) => escribirFoco(focoDeId(lamina.id, r))}
          visor={vista.lamina}
          onCerrar={cerrarInspectorConFoco}
          onIrEditorAnterior={onIrEditorAnterior}
          onCambiarLamina={() => abrirSelectorLamina("cambiar")}
          onCambiarGrafico={abrirSelectorGrafico}
        />
      </div>
      {editando && <PestanasDeEdicion zonaTipo={setZonaTipo} zonaAvisos={setZonaAvisos} />}
      {editando && <ZonaVariables ref={setZonaVariables} />}
      <EditorAmplio />
      {avisos.abierto && <PanelAvisos panel={avisos} grupos={grupos} estructura={estructura} onIr={irA} enfocarAlAbrir={avisosDesdeModal} coloresPendientes={coloresPendientes} baseImplicita={baseImplicita}
        sinTitulo={{ cuantas: sinTitulo, siguiente: irSiguienteSinTitulo }} />}
      <DiferenciasPaneles slideId={slide.id} estructura={estructura} onIr={irA} />
      {inspectorModal && (
        <button type="button" className="pulso-f6-velo pulso-f6-solo-compacto" aria-label="Cerrar ajustes" tabIndex={-1} onClick={cerrarInspectorConFoco} />
      )}
    </div>
    </ContextoMesa.Provider>
    <SelectorTipoLamina slide={slide} posicion={lamina.posicion} cerrar={cerrarSelectorLamina} />
    <SelectorTipoGrafico slide={slide} posicion={lamina.posicion} ranura={ranura} cerrar={cerrarSelectorGrafico} />
    <RepetirLaminaDialog slide={slide} posicion={lamina.posicion} variables={variables} />
    </div>
  );
}

// GI3 (19-12): la estructura se mira en lista (la mesa de siempre: estructura, lámina y ajustes) o en mosaico (todas las
// láminas como tarjetas por capítulo, lo que antes era la pestaña Informe). Abrir una tarjeta vuelve a la lista con esa
// lámina. El mosaico se carga aparte: no entra al bundle de la lista. Sin láminas no hay mosaico que mirar: el informe
// vacío es uno solo, el de la lista.
const MosaicoLaminas = lazyWithReload(() => import("../vistaGeneral/VistaGeneral"), "graficos-vista-general");

export function LaminasWorkbench(props: Props) {
  const [vista] = useVistaEstructura();
  const hayLaminas = usePlanStore((s) => s.plan.slides.length > 0);
  if (vista === "mosaico" && hayLaminas) {
    return (
      <Suspense fallback={<div data-audit-ready="false"><CargaDeModulo label="Cargando el mosaico" /></div>}>
        <MosaicoLaminas />
      </Suspense>
    );
  }
  return <MesaLista {...props} />;
}
