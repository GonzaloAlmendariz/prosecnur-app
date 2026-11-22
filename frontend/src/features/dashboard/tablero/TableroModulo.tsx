// =============================================================================
// TableroModulo: las secciones del tablero nuevo (ADR 0151; plan de construcción,
// etapa E1). Lo monta `DashboardRuta` con `lazyWithReload` cuando la dirección
// nombra Datos, Diseño, Recorridos o Publicación; la sección "Tablero anterior"
// sigue siendo `DashboardPage` (decisión C1).
//
// Diseño muestra Empezar mientras el tablero no tiene páginas y, después, el
// editor (etapa E2): pestañas de página, biblioteca, lienzo e inspector. Vista
// previa es un estado de Diseño (`vista=previa`) con la barra de filtros y la
// página del lector. Datos, Recorridos y Publicación llegan en sus etapas y por
// ahora dicen que están en construcción.
// =============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Alert } from "../../../components/Alert";
import { Dialog } from "../../../components/Dialog";
import { PageFrame } from "../../../components/PageFrame";
import { PulsoButton } from "../../../components/PulsoButton";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../../components/States";
import { esSeccionTablero, type SeccionTableroId } from "../../../lib/navegacion/catalogos/dashboard";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { LayoutTemplate, RotateCcw } from "../../../vendor/lucide-react";
import { barraDelModulo } from "./BarraDelModulo";
import { pestanaDatos, SeccionDatos } from "./datos/SeccionDatos";
import { contenidoQueSeReemplaza } from "./editor/contenidoDelTablero";
import { Empezar, type EleccionDeEmpezar } from "./editor/Empezar";
import { imagenesDelTablero, type ClavePlantilla } from "../../../api/dashboardTablero";
import { descargarLocal } from "../../../components/entregables/entregaArchivo";
import { EditorDiseno } from "./editor/EditorDiseno";
import { titularTablero } from "./editor/accionesDelEditor";
import { categoriasDeLaFuente } from "./estado/categoriasDeLaFuente";
import { olvidarGeo, useGeoDelTablero } from "./estado/geoDelTablero";
import { listasDePreguntas } from "./modelo/paletas";
import { useLectorStore } from "./estado/useLectorStore";
import { useSeleccionStore } from "./estado/useSeleccionStore";
import { olvidarResultados, useResultados } from "./estado/useResultados";
import { useTableroStore } from "./estado/useTableroStore";
import { AccionesEnLaApp } from "./lector/AccionesEnLaApp";
import { casosDelFiltro } from "./lector/publicado/casosDelLector";
import { FichaDelResaltado } from "./lector/publicado/FichaDelResaltado";
import { useInteraccionesEnLaApp } from "./lector/useInteraccionesEnLaApp";
import { CabeceraDelLector, textoDeCasos, VistaPrevia } from "./lector/VistaPrevia";
import type { Filtro, Tablero } from "./modelo/tipos";
import { rotuloCorto } from "./modelo/rotulos";
import { resolverPagina } from "./navegacion/pestanasTablero";
import { useAlcanceTablero } from "./navegacion/useAlcanceTablero";
import { useAnchoDelTablero } from "./navegacion/useAnchoDelTablero";
import { BarraExplorando } from "./recorridos/BarraExplorando";
import { BotonGrabarPaso } from "./recorridos/BotonGrabarPaso";
import { HerramientasDeRecorridos } from "./recorridos/HerramientasDeRecorridos";
import { SeccionRecorridos } from "./recorridos/SeccionRecorridos";
import { useRecorridosStore } from "./estado/useRecorridosStore";
import { PaginaRender } from "./vista/PaginaRender";
import { pestanaPublicacion, SeccionPublicacion } from "./publicacion/SeccionPublicacion";
import { usePublicacionStore } from "./publicacion/usePublicacionStore";
import "../../../app/tokens-datos.css";
import "./bloques/bloques.css";
import "./lector/publicado/lector.css";
import "./lector/publicado/tema.css";
import "./tablero.css";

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
        hint="Por ahora el tablero se arma en Diseño."
        cta={<PulsoButton variant="secondary" size="sm" onClick={onIrADiseno}>Ir a Diseño</PulsoButton>}
      />
    </div>
  );
}

export default function TableroModulo() {
  const { seccion: seccionPedida, pestana, foco, irA } = useSeccion("dashboard");
  const seccion: SeccionTableroId = esSeccionTablero(seccionPedida) ? seccionPedida : "diseno";
  const alcance = useAlcanceTablero();
  const [creando, setCreando] = useState<EleccionDeEmpezar | null>(null);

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
  const avisosDePlantilla = useTableroStore((s) => s.avisosDePlantilla);
  const categorias = useMemo(() => categoriasDeLaFuente(fuente), [fuente]);
  const puedeDeshacer = useTableroStore((s) => s.historial.atras.length > 0);
  const puedeRehacer = useTableroStore((s) => s.historial.adelante.length > 0);
  const seleccion = useSeleccionStore((s) => s.ids);
  const bibliotecaAbierta = useSeleccionStore((s) => s.bibliotecaAbierta);
  const navigate = useNavigate();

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
      olvidarGeo();
      leer();
    };
    window.addEventListener("pulso:session-changed", alCambiarDeSesion);
    return () => {
      window.removeEventListener("pulso:session-changed", alCambiarDeSesion);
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
  const rotulos = documento?.rotulos;
  // El nombre corto de la pregunta (el rótulo del documento o el corto del enunciado), como en la barra de filtros.
  const rotulo = useCallback(
    (v: string) => {
      const enunciado = fuente?.variables.find((x) => x.variable === v)?.etiqueta;
      return rotulos?.[v] ?? (enunciado ? rotuloCorto(enunciado) : v);
    },
    [rotulos, fuente],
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
  const { cargas, calculando } = useResultados(
    seccion === "diseno" ? pagina : null,
    guardado,
    filtro,
    documento?.territorio ?? null,
    undefined,
    rotulo,
    interacciones.filtros.porBloque,
  );
  const { columnas, movimientoReducido } = useAnchoDelTablero();
  // Contornos de los mapas, con el territorio guardado (el que lee el motor), solo si la página tiene un mapa.
  const { geo, errorDeGeo } = useGeoDelTablero(guardado?.territorio ?? null, seccion === "diseno" ? pagina : null);
  // Lista de opciones de cada pregunta: con ella cada opción toma el color de su lista en todos los bloques.
  const escalas = documento?.escalas;
  const listas = useMemo(() => (escalas ? listasDePreguntas(fuente, escalas) : undefined), [fuente, escalas]);

  // La última página de Diseño: volver desde otra sección la abre (SeccionesDelTablero).
  useEffect(() => {
    if (seccion === "diseno" && pagina) useSeleccionStore.getState().recordarPagina(pagina.id);
  }, [seccion, pagina]);

  // `foco` de la dirección: un enlace abre el bloque seleccionado, y seleccionar uno lo escribe (con replace).
  const focoLeido = useRef(false);
  const focoVigente = useRef(foco);
  focoVigente.current = foco;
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

  // Aplicar una plantilla reemplaza el documento entero: si ya hay algo declarado (en Datos, por ejemplo), se
  // confirma antes con lo que se pierde (QA de E3).
  const [porConfirmar, setPorConfirmar] = useState<{ eleccion: EleccionDeEmpezar; paraArmar: ClavePlantilla[] } | null>(null);
  const pedirPlantilla = (eleccion: EleccionDeEmpezar, paraArmar: ClavePlantilla[]) => {
    if (documento && contenidoQueSeReemplaza(documento).length) setPorConfirmar({ eleccion, paraArmar });
    else void elegirPlantilla(eleccion, paraArmar);
  };
  const elegirPlantilla = async (eleccion: EleccionDeEmpezar, paraArmar: ClavePlantilla[]) => {
    setPorConfirmar(null);
    setCreando(eleccion);
    const tablero = useTableroStore.getState();
    const primera = eleccion === "automatico"
      ? await tablero.crearArmadoAutomatico(paraArmar)
      : await tablero.crearDesdePlantilla(eleccion);
    setCreando(null);
    if (primera) irA("pestana", primera, { replace: true });
  };

  const enEmpezar = seccion === "diseno" && carga === "listo" && documento !== null && documento.paginas.length === 0;
  // Recorridos (E7): lista cuando la lámina del escenario tiene sus cifras.
  const calculandoLaminas = useRecorridosStore((s) => s.calculando);
  // Mientras R arma y guarda una plantilla, Empezar ya no es el estado final: sin esto la vista
  // seguía marcada como lista entre el clic y la página nueva, y el QA capturaba los bloques cargando.
  // Publicación (E8): lista cuando llegó el resumen previo (o su error); Publicados no lo necesita.
  const cargaDePublicacion = usePublicacionStore((s) => s.cargaDelResumen);
  const listoDeSeccion = seccion !== "publicacion" || pestana === "publicados" || cargaDePublicacion === "listo" || cargaDePublicacion === "error";
  const listo =
    listoDeSeccion && (carga === "error" ||
    (carga === "listo" &&
      creando === null &&
      (seccion === "datos" || seccion === "recorridos"
        ? cargaDeFuente !== "cargando" && cargaDeFuente !== "inicial" && (seccion !== "recorridos" || !calculandoLaminas)
        : seccion !== "diseno" || (enEmpezar ? cargaDeFuente !== "cargando" && cargaDeFuente !== "inicial" : !calculando && geo !== undefined && (!vistaPrevia || (cargaDeFuente !== "cargando" && cargaDeFuente !== "inicial"))))));

  const notices = estadoDeGuardado === "conflicto" ? (
    <Alert
      kind="warn"
      acciones={(
        <PulsoButton variant="secondary" size="sm" onClick={() => void useTableroStore.getState().volverACargar()}>
          <RotateCcw size={14} aria-hidden="true" />
          Volver a cargar
        </PulsoButton>
      )}
    >
      <strong>El tablero cambió.</strong> Otra ventana aplicó otra versión desde que lo abriste; lo que cambiaste aquí no se aplicó.
    </Alert>
  ) : estadoDeGuardado === "error" && errorDeGuardado && pagina ? (
    <Alert kind="error">
      <strong>No se pudieron aplicar los cambios.</strong> {errorDeGuardado}
    </Alert>
  ) : seccion === "diseno" && pagina && avisosDePlantilla.length ? (
    // Lo que la plantilla no pudo armar, en las palabras de R. Se ve junto al tablero recién armado.
    <Alert kind="info">
      {avisosDePlantilla.map((m) => <span key={m} className="tablero-aviso-plantilla">{m}</span>)}
    </Alert>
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
  } else if (enEmpezar || !pagina) {
    cuerpo = (
      <Empezar
        fuente={fuente}
        cargandoFuente={cargaDeFuente === "cargando" || cargaDeFuente === "inicial"}
        errorDeFuente={errorDeFuente}
        sinBase={sinBase}
        onPrepararBase={() => navigate("/analitica")}
        creando={creando}
        errorAlCrear={creando === null ? errorDeGuardado : null}
        onElegir={pedirPlantilla}
      />
    );
  } else {
    cuerpo = (
      <EditorDiseno
        tablero={documento}
        pagina={pagina}
        fuente={fuente}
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
          <CabeceraDelLector
            tablero={documento}
            fuente={fuente}
            casosConFiltro={casosDelFiltro(pagina, cargas, filtro)}
            acciones={(
              <AccionesEnLaApp
                tablero={documento}
                pagina={pagina}
                filtro={filtro}
                rotulo={rotulo}
                categoria={categoria}
                casos={fuente ? textoDeCasos(fuente.casos.cuentan, casosDelFiltro(pagina, cargas, filtro)) : null}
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
            resaltado={interacciones.ficha ? (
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
            />
          </div>
        ) : null}
      </EditorDiseno>
    );
  }

  return (
    <PageFrame
      title="Dashboard"
      headerMode="sr-only"
      layout="canvas"
      scrollOwner="page"
      className="tablero-modulo"
      resetScrollKey={`${seccion}/${pagina?.id ?? ""}`}
      auditReady={listo ? "tablero" : false}
      chrome={barraDelModulo({
        // Sin páginas todavía es un tablero nuevo: la barra no muestra estado de guardado.
        titulo: documento && (documento.paginas.length || seccion === "datos") ? documento.identidad.titulo : null,
        estadoDeGuardado,
        enDiseno: seccion === "diseno" && pagina !== null,
        conHistorial: (seccion === "diseno" && pagina !== null) || ((seccion === "datos" || seccion === "recorridos") && documento !== null),
        vistaPrevia,
        onVistaPrevia: alcance.ponerVistaPrevia,
        onGuardarDeNuevo: () => void useTableroStore.getState().guardarAhora(),
        onTitulo: titularTablero,
        puedeDeshacer,
        puedeRehacer,
        onDeshacer: () => useTableroStore.getState().deshacer(),
        onRehacer: () => useTableroStore.getState().rehacer(),
        bibliotecaAbierta,
        onBiblioteca: () => useSeleccionStore.getState().alternarBiblioteca(),
        herramientasPropias: seccion === "recorridos" && documento?.paginas.length ? <HerramientasDeRecorridos /> : undefined,
        // Grabar paso (E7): la vista actual, en Diseño o en Vista previa, pasa a ser una lámina del recorrido.
        herramientasDeDiseno: seccion === "diseno" && pagina ? (
          <BotonGrabarPaso pagina={pagina} filtro={filtro} foco={!vistaPrevia && seleccion.length === 1 ? seleccion[0] : null} />
        ) : undefined,
      })}
      notices={notices}
    >
      {cuerpo}
      {seccion === "diseno" ? <BarraExplorando /> : null}
      <Dialog
        open={porConfirmar !== null}
        onOpenChange={(abierto) => { if (!abierto) setPorConfirmar(null); }}
        size="sm"
        tono="aviso"
        title="Reemplazar lo declarado en el tablero"
        closeLabel="Cerrar aviso"
        footer={(
          <>
            <PulsoButton variant="secondary" size="sm" onClick={() => setPorConfirmar(null)}>Cancelar</PulsoButton>
            <PulsoButton variant="primary" size="sm" onClick={() => porConfirmar && void elegirPlantilla(porConfirmar.eleccion, porConfirmar.paraArmar)}>Aplicar la plantilla</PulsoButton>
          </>
        )}
      >
        <p className="tablero-confirmar-texto">La plantilla arma un tablero nuevo y reemplaza lo que ya está declarado:</p>
        <ul className="tablero-confirmar-lista">
          {documento ? contenidoQueSeReemplaza(documento).map((x) => <li key={x}>{x}</li>) : null}
        </ul>
      </Dialog>
    </PageFrame>
  );
}
