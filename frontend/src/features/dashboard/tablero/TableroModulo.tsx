// =============================================================================
// TableroModulo: las secciones del tablero nuevo (ADR 0151; plan de construcción,
// etapa E1). Lo monta `DashboardRuta` con `lazyWithReload` cuando la dirección
// nombra Datos, Diseño, Recorridos o Publicación; la sección "Tablero anterior"
// sigue siendo `DashboardPage` (decisión C1).
//
// Diseño abre siempre en el editor (etapa E2): pestañas de página, biblioteca,
// lienzo e inspector. Un tablero sin páginas recibe la primera al entrar, vacía,
// y el lienzo dice cómo se llena. Vista previa es un estado de Diseño
// (`vista=previa`) con la barra de filtros y la página del lector.
//
// Una barra para todas las secciones (T7 de la auditoría del editor): un solo
// estado de guardado, el mismo que la ficha del proyecto, y el modo de la sección
// en el extremo derecho. Diseño al editar y Recorridos al armar tienen el mismo
// marco de tres columnas; en ellos desplazan las columnas, no la página.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { verEnLaPagina } from "./recorridos/verEnLaPagina";

import { Alert } from "../../../components/Alert";
import { PageFrame } from "../../../components/PageFrame";
import { PulsoButton } from "../../../components/PulsoButton";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../../components/States";
import { esSeccionTablero, PANEL_EXPOSITOR_RECORRIDO, PANEL_PRESENTAR_RECORRIDO, PESTANA_RECORRIDO_NUEVO, type SeccionTableroId } from "../../../lib/navegacion/catalogos/dashboard";
import { panelAbiertoEn } from "../../../lib/navegacion/paneles";
import { conFiltroTablero, conNivel, conVistaPreviaTablero } from "../../../lib/navegacion/direccion";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { registerPendingFlush } from "../../../lib/pendingFlushRegistry";
import { useOptionalProjectShell } from "../../project/ProjectShell";
import { LayoutTemplate, Pin, RotateCcw } from "../../../vendor/lucide-react";
import { barraDelModulo } from "./BarraDelModulo";
import { pestanaDatos, SeccionDatos } from "./datos/SeccionDatos";
import { useLecturasPendientes } from "./datos/useFrecuencias";
import { imagenesDelTablero } from "../../../api/dashboardTablero";
import { descargarLocal } from "../../../components/entregables/entregaArchivo";
import { EditorDiseno } from "./editor/EditorDiseno";
import { titularTablero } from "./editor/accionesDelEditor";
import { categoriasDeLaFuente } from "./estado/categoriasDeLaFuente";
import { geoDeLasBasesLista, olvidarGeo, useGeoDeLasBases, useGeoDelTablero } from "./estado/geoDelTablero";
import { baseDePagina, capasDe, rotuloPropioDelFiltro } from "./modelo/bases";
import { useBasesDeLaVista, useBasesDelEstudio, useFuenteDeBase } from "./estado/useBases";
import { useLectorStore } from "./estado/useLectorStore";
import { useSeleccionStore } from "./estado/useSeleccionStore";
import { olvidarTarjetas } from "./estado/useTarjetasDeEscena";
import { EVENTOS_QUE_OLVIDAN_RESULTADOS, olvidarResultados, useResultados } from "./estado/useResultados";
import { useTableroStore } from "./estado/useTableroStore";
import { AccionesEnLaApp } from "./lector/AccionesEnLaApp";
import { casosDelEstudioEnLaFuente, casosDelFiltro, textoDeCasosEnLaCabecera } from "./lector/publicado/casosDelLector";
import { FichaDelResaltado } from "./lector/publicado/FichaDelResaltado";
import { useInteraccionesEnLaApp } from "./lector/useInteraccionesEnLaApp";
import { useSalaDeLaVistaPrevia } from "./lector/SalaDeLaVistaPrevia";
import { filtrosDeLaBarra, VistaPrevia } from "./lector/VistaPrevia";
import { fichasDeFiltros, FichasDeFiltros } from "./envoltura/FichasDeFiltros";
import { fijarLaBase } from "./lector/publicado/nombreDeLaBase";
import { useCasosDelFiltro } from "./lector/useCasosDelFiltro";
import { CabeceraDelTablero } from "./envoltura/CabeceraDelTablero";
import { EntradaDeRecorridos } from "./envoltura/EntradaDeRecorridos";
import { ConExtremoDePestanas } from "./envoltura/ExtremoDePestanas";
import type { Filtro, Tablero } from "./modelo/tipos";
import { rotuloCorto } from "./modelo/rotulos";
import { resolverPagina } from "./navegacion/pestanasTablero";
import { useAlcanceTablero } from "./navegacion/useAlcanceTablero";
import { useAnchoDelTablero } from "./navegacion/useAnchoDelTablero";
import { columnasDelAncho, useAnchoDeLaVistaPrevia } from "./navegacion/anchoDeLaVistaPrevia";
import { estadoEnLaBarra } from "./navegacion/estadoDeGuardado";
import { HerramientasDeDiseno, ModoDeDiseno } from "./navegacion/HerramientasDeDiseno";
import { BarraExplorando } from "./recorridos/BarraExplorando";
import { HerramientasDeRecorridos } from "./recorridos/HerramientasDeRecorridos";
import { SeccionRecorridos } from "./recorridos/SeccionRecorridos";
import { DIRECCION_PORTADA_DE_RECORRIDOS, esPortadaDeRecorridos } from "./puentes/direcciones";
import { PuenteAlTablero } from "./puentes/PuenteAlTablero";
import { recorridoElegido, useRecorridosStore } from "./estado/useRecorridosStore";
import { PaginaRender } from "./vista/PaginaRender";
import { CompararPor } from "./vista/CompararPor";
import { useCompararDelLector } from "./estado/useCompararDelLector";
import { BotonPublicar } from "./publicacion/BotonPublicar";
import { pestanaPublicacion, SeccionPublicacion } from "./publicacion/SeccionPublicacion";
import { usePublicacionStore } from "./publicacion/usePublicacionStore";
import "../../../app/tokens-datos.css";
import "./bloques/bloques.css";
import "./bloques/estilos.css";
import "./bloques/manual.css";
import "./lector/publicado/lector.css";
import "./lector/publicado/tema.css";
import "./estilos/botonBase.css";
import "./tablero.css";
import "./navegacion/marco.css";

const SIN_FILTRO: readonly Filtro[] = [];

/** El filtro de la dirección que el tablero admite: variables declaradas y, sin `cruzar_dos`, una sola. */
function filtroAdmitido(tablero: Tablero | null, pedido: readonly Filtro[]): readonly Filtro[] {
  if (!tablero || !pedido.length) return SIN_FILTRO;
  const declarados = pedido.filter((f) => tablero.cortes.variables.includes(f.variable));
  return tablero.cortes.cruzar_dos ? declarados.slice(0, 2) : declarados.slice(0, 1);
}

const ROTULO_EN_CONSTRUCCION: Record<Exclude<SeccionTableroId, "diseno" | "datos">, string> = {
  recorridos: "Recorridos está en construcción",
  publicacion: "Publicación está en construcción",
};

function SeccionEnConstruccion({ seccion, onIrADiseno }: { seccion: Exclude<SeccionTableroId, "diseno" | "datos">; onIrADiseno: () => void }) {
  return (
    <div className="tablero-construccion">
      <EmptyState
        icon={<LayoutTemplate size={22} aria-hidden="true" />}
        title={ROTULO_EN_CONSTRUCCION[seccion]}
        hint="Por ahora el tablero se arma en el Dashboard."
        cta={<PulsoButton variant="secondary" size="sm" onClick={onIrADiseno}>Ir al Dashboard</PulsoButton>}
      />
    </div>
  );
}

export default function TableroModulo() {
  const { seccion: seccionPedida, pestana, foco, irA } = useSeccion("dashboard");
  const seccion: SeccionTableroId = esSeccionTablero(seccionPedida) ? seccionPedida : "diseno";
  const alcance = useAlcanceTablero();

  const carga = useTableroStore((s) => s.carga);
  const errorDeCarga = useTableroStore((s) => s.errorDeCarga);
  const documento = useTableroStore((s) => s.documento);
  const guardado = useTableroStore((s) => s.guardado);
  const estadoDeGuardado = useTableroStore((s) => s.estadoDeGuardado);
  const errorDeGuardado = useTableroStore((s) => s.errorDeGuardado);
  const fuente = useTableroStore((s) => s.fuente);
  const cargaDeFuente = useTableroStore((s) => s.cargaDeFuente);
  const errorDeFuente = useTableroStore((s) => s.errorDeFuente);
  const sinBase = useTableroStore((s) => s.sinBase);
  const categorias = useMemo(() => categoriasDeLaFuente(fuente), [fuente]);
  const puedeDeshacer = useTableroStore((s) => s.historial.atras.length > 0);
  const puedeRehacer = useTableroStore((s) => s.historial.adelante.length > 0);
  const seleccion = useSeleccionStore((s) => s.ids);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  // Primera lectura, y otra vez si cambia el proyecto o la sesión: el estado anterior no vale.
  useEffect(() => {
    const leer = () => {
      const s = useTableroStore.getState();
      if (s.carga === "inicial") void s.cargar();
      if (s.cargaDeFuente === "inicial") void s.cargarFuente();
    };
    leer();
    const alCambiarDeSesion = () => {
      useTableroStore.getState().reiniciar();
      useLectorStore.getState().reiniciar();
      useSeleccionStore.getState().reiniciar();
      olvidarResultados();
      olvidarTarjetas();
      olvidarGeo();
      leer();
    };
    // La base activa o la configuración de Analítica cambiaron sin tocar el documento: las cifras resueltas y
    // la lista de preguntas son de antes. Se vacían y se vuelve a leer la fuente.
    const alCambiarLaBase = () => {
      olvidarResultados();
      olvidarTarjetas();
      olvidarGeo();
      void useTableroStore.getState().refrescarBase();
    };
    window.addEventListener("pulso:session-changed", alCambiarDeSesion);
    for (const evento of EVENTOS_QUE_OLVIDAN_RESULTADOS) window.addEventListener(evento, alCambiarLaBase);
    return () => {
      window.removeEventListener("pulso:session-changed", alCambiarDeSesion);
      for (const evento of EVENTOS_QUE_OLVIDAN_RESULTADOS) window.removeEventListener(evento, alCambiarLaBase);
      // La regla de las diferencias se cambia en Gráficos: al volver se piden otra vez.
      olvidarTarjetas();
      // Lo pendiente se escribe al salir del módulo, sin esperar la pausa.
      void useTableroStore.getState().guardarAhora();
    };
  }, []);

  const { pagina, retirada } = useMemo(
    () => (documento ? resolverPagina(documento, pestana) : { pagina: null, retirada: false }),
    [documento, pestana],
  );
  const vistaPrevia = seccion === "diseno" && alcance.vistaPrevia && pagina !== null;
  const filtro = useMemo(
    () => (vistaPrevia ? filtroAdmitido(documento, alcance.filtro) : SIN_FILTRO),
    [vistaPrevia, documento, alcance.filtro],
  );
  // Varias bases (contrato E3, sección 15): la página trabaja en su base; sus rótulos, su territorio, sus
  // preguntas y sus listas de opciones son los de esa base.
  const basesDeLaVista = useBasesDeLaVista(documento);
  const basePagina = documento ? baseDePagina(documento, pagina, basesDeLaVista.activa) : (basesDeLaVista.activa ?? "");
  const fuenteDePagina = useFuenteDeBase(basePagina);
  const capasDePagina = useMemo(() => (documento ? capasDe(documento, basePagina) : null), [documento, basePagina]);
  const capasGuardadas = useMemo(() => (guardado ? capasDe(guardado, basePagina) : null), [guardado, basePagina]);
  const rotulos = capasDePagina?.rotulos;
  // El nombre corto de la pregunta (el rótulo del documento o el corto del enunciado), como en la barra de filtros.
  const rotulo = useCallback(
    (v: string) => {
      const enunciado = (fuenteDePagina ?? fuente)?.variables.find((x) => x.variable === v)?.etiqueta;
      const propio = (documento ? rotuloPropioDelFiltro(documento, v, basesDeLaVista.activa) : null) ?? rotulos?.[v];
      return propio ?? (enunciado ? rotuloCorto(enunciado) : v);
    },
    [rotulos, fuente, fuenteDePagina, documento, basesDeLaVista.activa],
  );
  const categoria = useCallback((v: string, codigo: string) => categorias?.[v]?.[codigo] ?? null, [categorias]);
  // Resaltado cruzado y clic que filtra a otros bloques (E5): solo en la Vista previa.
  const interacciones = useInteraccionesEnLaApp({
    activo: vistaPrevia,
    tablero: documento,
    pagina,
    filtro,
    ponerFiltro: alcance.ponerFiltro,
    rotulo,
    categoria,
  });
  const basesDelEstudio = useBasesDelEstudio();
  const basesDelPedido = useMemo(() => ({ documento, activa: basesDeLaVista.activa }), [documento, basesDeLaVista.activa]);
  const { cargas, calculando } = useResultados(
    seccion === "diseno" ? pagina : null,
    guardado,
    filtro,
    capasDePagina?.territorio ?? null,
    undefined,
    rotulo,
    interacciones.filtros.porBloque,
    basesDelPedido,
  );
  // "Comparar por" del lector, junto a los filtros: la pregunta vive en la dirección (`comparar=`).
  const comparacion = useCompararDelLector({
    activo: vistaPrevia,
    tablero: documento,
    guardado,
    pagina,
    fuente: fuenteDePagina ?? fuente,
    filtro,
    comparar: alcance.comparar,
    territorio: capasDePagina?.territorio ?? null,
    rotulo,
    bases: basesDelPedido,
  });
  const { columnas: columnasDeLaVentana, movimientoReducido } = useAnchoDelTablero();
  // Vista previa a otro ancho (E16): la rejilla se reacomoda como en una tableta o un teléfono.
  const anchoDeLaVistaPrevia = useAnchoDeLaVistaPrevia((s) => s.ancho);
  const columnas = vistaPrevia ? columnasDelAncho(anchoDeLaVistaPrevia, columnasDeLaVentana) : columnasDeLaVentana;
  // Del tablero al foco y de vuelta: "Foco" y "Presentar desde aquí" en cada bloque de la Vista previa.
  const salaDeLaPagina = useSalaDeLaVistaPrevia({ activo: vistaPrevia, tablero: documento, pagina, contenedor: interacciones.contenedor, movimientoReducido });
  // Contornos de los mapas, con el territorio guardado (el que lee el motor), solo si la página tiene un mapa.
  const { geo, errorDeGeo } = useGeoDelTablero(capasGuardadas?.territorio ?? null, seccion === "diseno" ? pagina : null, basePagina || null);
  // Lista de opciones de cada pregunta: con ella cada opción toma el color de su lista en todos los bloques.
  const listas = basesDeLaVista.listas?.[basePagina];
  // Un mapa de otra base se dibuja con el territorio de la suya (contrato E3, 15.7), no con el de la página.
  const geoDeOtrasBases = useGeoDeLasBases(seccion === "diseno" ? guardado : null, pagina, basesDeLaVista.activa);
  const basesConGeo = useMemo(
    () => (Object.keys(geoDeOtrasBases).length ? { ...basesDeLaVista, geo: geoDeOtrasBases } : basesDeLaVista),
    [basesDeLaVista, geoDeOtrasBases],
  );

  // La última página de Diseño: volver desde otra sección la abre (SeccionesDelTablero).
  useEffect(() => {
    if (seccion === "diseno" && pagina) useSeleccionStore.getState().recordarPagina(pagina.id);
  }, [seccion, pagina]);

  // `foco` de la dirección: un enlace abre el bloque seleccionado, y seleccionar uno lo escribe (con replace). Se lee al
  // entrar a Diseño, también al volver de otra sección: "Ver en la página" (Armar) llega con la página y el bloque.
  const focoLeido = useRef(false);
  const focoVigente = useRef(foco);
  focoVigente.current = foco;
  useEffect(() => {
    if (seccion !== "diseno") focoLeido.current = false;
  }, [seccion]);
  useEffect(() => {
    if (focoLeido.current || !pagina || seccion !== "diseno") return;
    focoLeido.current = true;
    if (!foco) return;
    // Manda la página: un bloque de otra página en `foco` se suelta en vez de abrir otra página.
    if (pagina.bloques.some((b) => b.id === foco)) useSeleccionStore.getState().seleccionar(foco);
    else alcance.ponerFoco(null);
  }, [pagina, seccion, foco, alcance]);
  const ponerFoco = alcance.ponerFoco;
  useEffect(() => {
    if (!focoLeido.current || seccion !== "diseno" || vistaPrevia) return;
    const id = seleccion.length === 1 ? seleccion[0] : null;
    if (id !== focoVigente.current) ponerFoco(id);
  }, [seleccion, seccion, vistaPrevia, ponerFoco]);
  const resaltar = useLectorStore((s) => s.resaltar);
  const logos = documento?.identidad.logos;
  // Los logos del documento por su id, para el bloque Imagen (contrato E4, 10.5).
  const imagenes = useMemo(() => imagenesDelTablero(logos ?? []), [logos]);

  // Casos con el filtro en la cabecera (D1): los del bloque de conteo de la página o, si no tiene, los del motor.
  const casosDeLaPagina = vistaPrevia ? casosDelFiltro(pagina, cargas, filtro) : null;
  const conFiltroEnCabecera = useCasosDelFiltro(
    vistaPrevia ? filtro : SIN_FILTRO,
    basesDelEstudio.varias ? basePagina || null : null,
    casosDeLaPagina,
    guardado?.revision ?? null,
  );
  const fuenteDeLaCabecera = fuenteDePagina ?? fuente;
  // Los casos del estudio con la definición del paquete (sin ponderar, peso mayor que 0) y, con un filtro, el mismo
  // texto que el tablero publicado en sus cuatro casos (revisión metodológica del 2026-11-24, M5 y M7).
  const casosDeLaCabecera = fuenteDeLaCabecera
    ? textoDeCasosEnLaCabecera(
        casosDelEstudioEnLaFuente(fuenteDeLaCabecera.casos),
        conFiltroEnCabecera,
        basesDelEstudio.varias ? basesDelEstudio.rotulo(basePagina) : null,
        filtro.map((f) => [rotulo(f.variable), categoria(f.variable, f.codigo)].filter(Boolean).join(", ")),
      )
    : null;
  // La entrada a un recorrido desde la Vista previa abre su lectura en Recorridos (la del tablero publicado).
  const abrirRecorrido = useCallback(
    (id: string) => {
      let q = conVistaPreviaTablero(search, true);
      q = conNivel(q, "seccion", "recorridos");
      q = conNivel(q, "pestana", id);
      q = conNivel(q, "panel", null);
      q = conNivel(q, "foco", null);
      navigate(`${pathname}${conFiltroTablero(q, [])}`);
    },
    [navigate, pathname, search],
  );

  // Un tablero sin páginas recibe la primera al entrar a Diseño: no hay pantalla previa al lienzo.
  const sinPaginas = seccion === "diseno" && carga === "listo" && documento !== null && documento.paginas.length === 0;
  useEffect(() => {
    if (!sinPaginas) return;
    const primera = useTableroStore.getState().crearPrimeraPagina();
    if (primera) irA("pestana", primera, { replace: true });
  }, [sinPaginas, irA]);

  // Recorridos (E7): lista cuando la lámina del escenario tiene sus cifras.
  const calculandoLaminas = useRecorridosStore((s) => s.calculando);
  // Publicación (E8): lista cuando llegó el resumen previo (o su error); Publicados no lo necesita.
  const cargaDePublicacion = usePublicacionStore((s) => s.cargaDelResumen);
  // Datos (E3): lista cuando terminó de leer las respuestas del estudio (Agrupaciones y Preguntas las piden).
  const lecturasDeDatos = useLecturasPendientes((s) => s.pendientes);
  const listoDeSeccion = seccion === "datos"
    ? lecturasDeDatos === 0
    : seccion !== "publicacion" || pestana === "publicados" || cargaDePublicacion === "listo" || cargaDePublicacion === "error";
  const listo =
    listoDeSeccion && (carga === "error" ||
    (carga === "listo" &&
      (seccion === "datos" || seccion === "recorridos"
        ? cargaDeFuente !== "cargando" && cargaDeFuente !== "inicial" && (seccion !== "recorridos" || !calculandoLaminas)
        : seccion !== "diseno" || (pagina !== null && !calculando && geo !== undefined && geoDeLasBasesLista(geoDeOtrasBases) && cargaDeFuente !== "cargando" && cargaDeFuente !== "inicial"))));

  // Un solo estado de guardado (E17): el de la ficha del proyecto. Un cambio del tablero hecho después del último
  // guardado del proyecto cuenta como sin guardar aunque la ficha todavía no haya vuelto a preguntar.
  const proyecto = useOptionalProjectShell()?.project ?? null;
  const ultimoGuardado = proyecto?.status.last_saved_at ?? null;
  const [cambioSinGuardar, setCambioSinGuardar] = useState(false);
  useEffect(() => {
    if (estadoDeGuardado === "pendiente" || estadoDeGuardado === "guardando") setCambioSinGuardar(true);
  }, [estadoDeGuardado]);
  useEffect(() => setCambioSinGuardar(false), [ultimoGuardado]);
  const estadoVisible = estadoEnLaBarra(estadoDeGuardado, proyecto ? proyecto.status.dirty || cambioSinGuardar : null);
  // Guardar el proyecto espera el cambio del tablero que todavía va camino de la sesión.
  useEffect(() => registerPendingFlush(() => useTableroStore.getState().guardarAhora()), []);
  // La ficha del proyecto se entera en cuanto el tablero escribió, sin esperar su consulta periódica.
  const estadoAnterior = useRef(estadoDeGuardado);
  useEffect(() => {
    if (estadoAnterior.current === "guardando" && estadoDeGuardado !== "guardando") window.dispatchEvent(new Event("pulso:project-status-changed"));
    estadoAnterior.current = estadoDeGuardado;
  }, [estadoDeGuardado]);

  // Diseño al editar y Recorridos al armar comparten el marco de tres columnas (K3): desplazan las columnas, no la
  // página, y al pasar de uno al otro el marco se queda quieto (`navegacion/marco.css`).
  // La portada de Recorridos (sin recorrido en la dirección) desplaza la página, como Datos sin riel.
  const presentandoRecorrido = panelAbiertoEn(search, PANEL_PRESENTAR_RECORRIDO) || panelAbiertoEn(search, PANEL_EXPOSITOR_RECORRIDO);
  const enPortadaDeRecorridos = seccion === "recorridos" && !alcance.vistaPrevia && esPortadaDeRecorridos(documento, pestana, presentandoRecorrido);
  const recorridoAbierto = seccion === "recorridos" && documento && pestana !== PESTANA_RECORRIDO_NUEVO && !enPortadaDeRecorridos ? recorridoElegido(documento, pestana).recorrido : null;
  const enMarco = (seccion === "diseno" && pagina !== null && !vistaPrevia) || (!alcance.vistaPrevia && Boolean(recorridoAbierto?.pasos.length));
  // Datos y Publicación llevan sus pestañas en el riel de íconos (`datos/MarcoDePestanas`): desplaza su panel, no la página.
  const conRail = (seccion === "datos" || seccion === "publicacion") && carga === "listo" && documento !== null;

  const alerta = estadoDeGuardado === "conflicto" ? (
    <Alert
      kind="warn"
      acciones={(
        <PulsoButton variant="secondary" size="sm" onClick={() => void useTableroStore.getState().volverACargar()}>
          <RotateCcw size={14} aria-hidden="true" />
          Volver a cargar
        </PulsoButton>
      )}
    >
      <strong>El tablero cambió.</strong> Otra ventana guardó otra versión desde que lo abriste; lo que cambiaste aquí no se guardó.
    </Alert>
  ) : estadoDeGuardado === "error" && errorDeGuardado && pagina ? (
    <Alert kind="error">
      <strong>No se pudieron guardar los cambios.</strong> {errorDeGuardado}
    </Alert>
  ) : basesDelEstudio.sinFijar ? (
    // Varias bases y ninguna fijada: el tablero calcula con la que esté activa en Analítica y no se puede publicar.
    <Alert
      kind="warn"
      acciones={(
        <PulsoButton variant="secondary" size="sm" onClick={() => useTableroStore.getState().fijarBase(basesDelEstudio.predeterminada)}>
          <Pin size={14} aria-hidden="true" />
          {fijarLaBase(basesDelEstudio.rotulo(basesDelEstudio.predeterminada))}
        </PulsoButton>
      )}
    >
      <strong>Falta fijar la base del tablero.</strong>
      {` El estudio tiene ${basesDelEstudio.lista.length} bases y el tablero calcula con la que esté activa en Analítica (${basesDelEstudio.rotulo(basesDelEstudio.predeterminada)}): si cambia, cambian sus cifras.`}
    </Alert>
  ) : seccion === "diseno" && sinBase ? (
    // Sin base analítica no hay preguntas que añadir: el aviso dice la causa y lleva a prepararla.
    <Alert
      kind="warn"
      acciones={<PulsoButton variant="secondary" size="sm" onClick={() => navigate("/analitica")}>Ir a Analítica</PulsoButton>}
    >
      <strong>Falta preparar la base.</strong> {errorDeFuente ?? "El estudio todavía no tiene base analítica preparada."}
    </Alert>
  ) : null;
  // Explorando el tablero desde una escena: la barra de vuelta va en los avisos, fuera del contenido (K9).
  const explorando = useRecorridosStore((s) => s.explorando !== null);
  const conBarraExplorando = seccion === "diseno" && explorando;
  const notices = alerta || conBarraExplorando ? (
    <>
      {alerta}
      {conBarraExplorando ? <BarraExplorando /> : null}
    </>
  ) : null;

  let cuerpo;
  if (seccion === "datos" && carga === "listo" && documento) {
    cuerpo = (
      <SeccionDatos
        tablero={documento}
        fuente={fuente}
        cargandoFuente={cargaDeFuente === "cargando" || cargaDeFuente === "inicial"}
        errorDeFuente={errorDeFuente}
        pestana={pestanaDatos(pestana)}
        onPestana={(id) => irA("pestana", id, { replace: true })}
        base={foco}
        onBase={(b) => alcance.ponerFoco(b)}
      />
    );
  } else if (seccion === "recorridos" && carga === "listo" && documento) {
    cuerpo = <SeccionRecorridos onIrADiseno={() => irA("seccion", "diseno")} />;
  } else if (seccion === "publicacion") {
    cuerpo = carga === "listo" && documento ? (
      <SeccionPublicacion
        tablero={documento}
        revision={guardado?.revision ?? documento.revision}
        fuente={fuente}
        pestana={pestanaPublicacion(pestana)}
        onPestana={(id) => irA("pestana", id, { replace: true })}
        onIrA={(s) => irA("seccion", s)}
        onVerBloque={(paginaId, bloqueId) => verEnLaPagina(navigate, paginaId, bloqueId)}
      />
    ) : carga === "error" ? (
      <ErrorBlock label="No se pudo abrir el tablero" causa={errorDeCarga ?? "No se pudo leer el tablero."} />
    ) : (
      <LoadingBlock label="Abriendo el tablero" />
    );
  } else if (seccion !== "diseno" && seccion !== "datos" && seccion !== "recorridos") {
    cuerpo = <SeccionEnConstruccion seccion={seccion} onIrADiseno={() => irA("seccion", "diseno")} />;
  } else if (carga === "inicial" || carga === "cargando") {
    cuerpo = <LoadingBlock label="Abriendo el tablero" />;
  } else if (carga === "error" || !documento) {
    cuerpo = (
      <ErrorBlock
        label="No se pudo abrir el tablero"
        causa={errorDeCarga ?? "No se pudo leer el tablero."}
        acciones={<PulsoButton variant="secondary" size="sm" onClick={() => void useTableroStore.getState().cargar()}>Reintentar</PulsoButton>}
      />
    );
  } else if (!pagina) {
    // El instante entre abrir un tablero sin páginas y su primera página.
    cuerpo = <LoadingBlock label="Abriendo el tablero" />;
  } else {
    // La entrada a los recorridos va al final de la fila de las pestañas, como en el tablero publicado.
    const editor = (
      <ConExtremoDePestanas extremo={vistaPrevia ? <EntradaDeRecorridos recorridos={documento.recorridos} alAbrir={abrirRecorrido} /> : null}>
      <EditorDiseno
        tablero={documento}
        pagina={pagina}
        fuente={fuenteDePagina}
        bases={basesConGeo}
        retirada={retirada}
        onPagina={(id) => irA("pestana", id)}
        cargas={cargas}
        categorias={categorias}
        imagenes={imagenes}
        geo={geo}
        errorDeGeo={errorDeGeo}
        listas={listas}
        movimientoReducido={movimientoReducido}
        vistaPrevia={vistaPrevia}
        cabecera={vistaPrevia ? (
          // La cabecera del lector es la del tablero publicado (`envoltura/`): mismos logos, título, casos y acciones.
          <CabeceraDelTablero
            nivel={2}
            titulo={documento.identidad.titulo.trim() || pagina.nombre}
            subtitulo={documento.identidad.subtitulo || null}
            casos={casosDeLaCabecera}
            filtros={(
              <FichasDeFiltros
                fichas={fichasDeFiltros(filtrosDeLaBarra(documento, fuente), filtro)}
                alQuitar={(v) => alcance.ponerFiltro(filtro.filter((f) => f.variable !== v))}
                alQuitarTodos={() => alcance.ponerFiltro([])}
              />
            )}
            logos={documento.identidad.logos.filter((l) => imagenes[l.id]).map((l) => ({ id: l.id, src: imagenes[l.id], alt: l.alt }))}
            acciones={(
              <AccionesEnLaApp
                tablero={documento}
                pagina={pagina}
                filtro={filtro}
                rotulo={rotulo}
                categoria={categoria}
                casos={casosDeLaCabecera}
              />
            )}
          />
        ) : null}
        sobreLaPagina={vistaPrevia ? (
          <VistaPrevia
            tablero={documento}
            fuente={fuente}
            filtro={filtro}
            onFiltro={alcance.ponerFiltro}
            comparar={<CompararPor preguntas={comparacion.preguntas} elegida={comparacion.elegida} filtro={filtro} alElegir={alcance.ponerComparar} />}
            resaltado={interacciones.ficha && interacciones.ficha.accion === "filtra" ? (
              <FichaDelResaltado
                texto={interacciones.ficha.texto}
                accion={interacciones.ficha.accion}
                alQuitar={interacciones.ficha.alQuitar}
                notas={Object.values(interacciones.filtros.notas)}
              />
            ) : null}
          />
        ) : null}
      >
        {vistaPrevia ? (
          <div ref={interacciones.contenedor} className="tablero-lector-pagina">
            <PaginaRender
              tablero={documento}
              pagina={pagina}
              cargas={cargas}
              filtro={filtro}
              columnas={columnas}
              modo="lector"
              movimientoReducido={movimientoReducido}
              resaltado={interacciones.resaltado}
              resaltados={interacciones.resaltados}
              alResaltar={resaltar}
              alCambiarFiltro={alcance.ponerFiltro}
              categorias={categorias}
              imagenes={imagenes}
              entregarImagen={descargarLocal}
              geo={geo}
              errorDeGeo={errorDeGeo}
              listas={listas}
              bases={basesConGeo}
              aLaSala={salaDeLaPagina.aLaSala}
              comparacion={comparacion.pagina}
            />
          </div>
        ) : null}
        {salaDeLaPagina.nodo}
      </EditorDiseno>
      </ConExtremoDePestanas>
    );
    // La Vista previa a otro ancho (E16) va en un marco de ese ancho; al editar, el editor va directo en el cuerpo.
    cuerpo = vistaPrevia ? <div className="tablero-ancho-lector" data-ancho={anchoDeLaVistaPrevia}>{editor}</div> : editor;
  }

  const vistaDeLaMiniatura = { rotulo, activa: basesDeLaVista.activa ?? null, categorias, imagenes, geo, errorDeGeo, listas };
  return (
    <PageFrame
      title="Presentaciones"
      headerMode="sr-only"
      layout="canvas"
      scrollOwner={enMarco || conRail ? "panels" : "page"}
      className={enMarco ? "tablero-modulo tablero-modulo--marco" : conRail ? "tablero-modulo tablero-modulo--rail" : "tablero-modulo"}
      resetScrollKey={`${seccion}/${pagina?.id ?? ""}`}
      auditReady={listo ? "tablero" : false}
      chrome={barraDelModulo({
        titulo: documento ? documento.identidad.titulo : null,
        estado: estadoVisible,
        // El título se edita en sitio en las cuatro secciones: solo en Diseño llevaba lápiz, y en las otras tres no se
        // veía cómo cambiarlo (auditoría, D20).
        tituloEditable: seccion === "diseno" ? pagina !== null : documento !== null,
        conHistorial: (seccion === "diseno" && pagina !== null) || ((seccion === "datos" || seccion === "recorridos") && documento !== null),
        onReintentar: () => void useTableroStore.getState().guardarAhora(),
        onTitulo: titularTablero,
        puedeDeshacer,
        puedeRehacer,
        onDeshacer: () => useTableroStore.getState().deshacer(),
        onRehacer: () => useTableroStore.getState().rehacer(),
        // Biblioteca al editar; el ancho de pantalla en la Vista previa.
        herramientas: seccion === "diseno" && pagina ? (
          <HerramientasDeDiseno vistaPrevia={vistaPrevia} />
        ) : seccion === "recorridos" && documento?.paginas.length ? (
          // La puerta de vuelta al tablero: el espejo de "Recorridos" en Diseño.
          <PuenteAlTablero enPortada={enPortadaDeRecorridos} />
        ) : undefined,
        // Recorridos es una sección propia dentro del Dashboard (decisión de Gonzalo, 2026-12-17): su barra dice
        // "Recorridos" y el nombre lleva a su portada.
        identidad: seccion === "recorridos" && documento
          ? { titulo: "Recorridos", alAbrir: enPortadaDeRecorridos ? undefined : () => navigate(DIRECCION_PORTADA_DE_RECORRIDOS), ayuda: "Todos los recorridos del tablero" }
          : undefined,
        // El modo de la sección, en el extremo derecho. En Diseño, Vista previa y la puerta a Recorridos (grabar escena,
        // presentar, abrir un recorrido): lo que es de Recorridos sale por esa sola puerta.
        modo: seccion === "diseno" && pagina ? (
          <ModoDeDiseno
            pagina={pagina}
            vistaPrevia={vistaPrevia}
            onVistaPrevia={alcance.ponerVistaPrevia}
            filtro={filtro}
            foco={!vistaPrevia && seleccion.length === 1 ? seleccion[0] : vistaPrevia ? foco : null}
            bloques={vistaPrevia ? (foco ? [foco] : []) : seleccion}
            vista={vistaDeLaMiniatura}
          />
        ) : seccion === "recorridos" && documento?.paginas.length && !enPortadaDeRecorridos ? (
          <HerramientasDeRecorridos />
        ) : seccion === "publicacion" && documento ? (
          <BotonPublicar />
        ) : undefined,
      })}
      notices={notices}
    >
      {cuerpo}
    </PageFrame>
  );
}
