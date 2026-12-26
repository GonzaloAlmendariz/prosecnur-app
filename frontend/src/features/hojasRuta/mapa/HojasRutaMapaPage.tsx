import { esperarMapa } from "./preparacionDeMapas";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chipsDeFase, type ChipDeFase } from "../chrome/chipsDeFase";
import { ReglaPiloto } from "./manzanas/ReglaPiloto";
import { ParecidoAlMarco } from "./manzanas/ParecidoAlMarco";
import { muestraV1 } from "./manzanas/sorteoV1";
import { Backpack, Inbox } from "../../../vendor/lucide-react";
import { AvisosDeLaBarra } from "../chrome/AvisosDeLaBarra";
import { codigoDeUmp, revisarSeleccion } from "../seleccion/revisionMarco";
import { conSelectorDeCapa, leyendaLienzo, migaLienzo, SelectorCapa, type SeccionLienzo } from "./lienzo/flotantes";
import { useLocation, useNavigate } from "react-router-dom";
import { PageFrame } from "../../../components/PageFrame";
import { ModuleCommandBar } from "../../../components/ModuleCommandBar";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { ChromeIndicator, ChromeIndicatorGroup } from "../../../components/ChromeIndicator";
import { leerEstadoAlEntrar } from "./estadoAlEntrar";
import { apiHojasRutaCreateFieldFromPilot, apiHojasRutaGeometria, apiHojasRutaGuardarConfig, apiHojasRutaMarcoElegiblePreview, apiHojasRutaPersistWorkspace, apiHojasRutaPopulationPreview, apiHojasRutaQuotaPreview, apiHojasRutaSamplePreview, apiHojasRutaSampleSizePreview, apiHojasRutaSetPhase, apiHojasRutaState, normalizeHojasRutaEstratoMuestral, type HojasRutaIntegratedConfig, type HojasRutaMarcoElegiblePreview, type HojasRutaPilotExclusionMode, type HojasRutaRouteSnapshot, type HojasRutaSamplePreview, type HojasRutaState } from "../../../api/hojasRuta";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { usePlannerModos } from "../../estudio/usePlannerModos";
import { EntregaCuotas } from "./seleccion/EntregaCuotas";
import { salidasSanas } from "./salidasSanas";
import { indicadoresDecididos } from "../chrome/loDecidido";
import peruDepartamentos from "../peruDepartamentos.json";
import { dibujarAtribucion, dibujarLimites, dibujarNombresDepartamento, limitesALaEscala, limitesDePeru, type LimitesCrudos } from "./lienzo/limites";
import { useLimitesFinos } from "./lienzo/useLimitesFinos";
import { dibujarRelieves, FUENTE_RELIEVE, useRelieves } from "./lienzo/relieve";
import { useFoco } from "../../../lib/navegacion/useFoco";
import { ciudadAbiertaDeFoco, ciudadDeEntrada, ciudadDeUbigeo, ciudadesDelAtlas, ciudadesDelEstudio, FOCO_ATLAS, LIMA, regionesDe } from "./territorio/ciudades";
import { useContornosRegiones } from "./territorio/useContornosRegiones";
import { dibujarRecorridoManzana } from "./seleccion/recorridoManzana";
import { AtlasEstructura, AtlasInspector, CiudadCabecera, MigaAtlas } from "./territorio/AtlasPaneles"
import { LeyendaAtlas } from "./territorio/LeyendaAtlas";
import { disenoDelAtlas } from "./territorio/disenoDelAtlas";
import { ciudadEnPantalla, dibujarCiudadesAtlas } from "./territorio/atlasCapas";
import { LienzoMapa, type UtilLienzo, type CapaLienzo } from "./lienzo/LienzoMapa";
import { dibujarContexto } from "./lienzo/contextoOsm";
import { useContextoOsm } from "./useContextoOsm";
import { dibujarExcluidasPiloto } from "./lienzo/excluidasPiloto";
import { piezasDeGeometria, unirCajas, type PiezaManzana, type PiezasDistrito } from "./lienzo/piezas";
import {
  dibujarContornos,
  dibujarReemplazosMundo,
  dibujarNombresFuera,
  dibujarRotulosDistrito,
  type CajaOcupada,
  dibujarTitularesMundo,
  dibujarTitularesPantalla,
  type TitularEnMapa,
  mezclar,
  tonoDistrito,
} from "./lienzo/capas";
import { nombreDistrito } from "./nombres";
import { useLienzoHojasRuta } from "./store";
import { distritoEnPunto } from "./territorio/puntoEnDistrito";
import { TerritorioEstructura, TerritorioInspector } from "./territorio/TerritorioPaneles";
import { zonasDeLima } from "./territorio/zonasLima";
import { resumirMatriz } from "./poblacion/matriz";
import { conTopeAbierto } from "./poblacion/rangos";
import { MuestraCajon } from "./muestra/MuestraCajon";
import { normalizarDeclaracionCuotas } from "../../../api/cuotasDimensiones";
import { normalizarEnvioMeta } from "../../../api/materialTerritorial";
import { useBarraAngosta } from "./useBarraAngosta";
import { PoblacionCajon } from "./poblacion/PoblacionCajon";
import { FichaManzana } from "./manzanas/FichaManzana";
import { PoblacionInspector } from "./poblacion/PoblacionPaneles";
import { PoblacionLectura } from "./poblacion/PoblacionLectura";
import { aplicarBorrador, entradaDesdeConfig } from "./muestra/desdeConfig";
import { calcularTamano, margenTotalParaN } from "./muestra/motorTamano";
import { MuestraEstructura, MuestraInspector } from "./muestra/MuestraPaneles";
import { conRepartoDelEstrato, estratoDe } from "./muestra/EstratoMuestral";
import { aplicarSorteo, conInstantanea, instantaneaDeSorteo, parametrosDeSorteo } from "./manzanas/sorteo";
import { causaDeRuteo, type CausaRuteo } from "./manzanas/causaRuteo";
import { ManzanasEstructura, ManzanasInspector } from "./manzanas/ManzanasPaneles";
import { MarcoElegiblePanel } from "./manzanas/MarcoElegiblePanel";
import { cierraEnPrimero, MARCO_NUEVO } from "./manzanas/marcoElegible";
import { proyectarLonLat } from "./lienzo/camara";
import { cajaDelAtlas, departamentoEnPunto } from "./territorio/atlasFoco";
import { useVistaNacional } from "./nacional/useVistaNacional";
import { estadosPorTitular, manzanaEnPunto, reemplazosDe, rutasPorDistrito, vecina } from "./seleccion/rutas";
import { nsePorDistrito } from "./manzanas/nsePorDistrito";
import { SeleccionCajon, SeleccionEstructura, SeleccionInspector } from "./seleccion/SeleccionPaneles";
import { lectorNseDelMarco } from "./seleccion/nseDeManzana";
import { SalidasPanel } from "./seleccion/SalidasPanel";
import { AjustesDisenoHost } from "./ajustes/AjustesDisenoHost";
import { BotonDiseno } from "./ajustes/BotonDiseno";
import { NOMBRE_NSE, areaKm2, escalaDistritos, rellenoDistrito } from "./territorio/capaDistritos";
import { leyendaCapaDistritos, SelectorCapaDistritos, valorDeCapa } from "./territorio/CapaDistritosControles";
import { useVistaDistrito } from "./territorio/useVistaDistrito";
import { SelectorCapaDentro } from "./territorio/SelectorCapaDentro";
import { ViasPrincipales } from "./territorio/ViasPrincipales";
import { PanelDistritoCapa } from "./territorio/PanelDistritoCapa";
import { PanelCentrosPoblados } from "./territorio/PanelCentrosPoblados";
import { dibujarCentrosPoblados, useCentrosPoblados } from "./territorio/centrosPoblados";
import { usePapelesRurales } from "./territorio/muestraRural";
import { useTinteZona } from "./territorio/useTinteZona";
import { capaDelLienzo } from "./territorio/capaDentro";
import { leyendaDistrito } from "./territorio/leyendaDistrito";
import { dibujarCallesDeSeccion, useCallesDeSeccion } from "./lienzo/callesDeSeccion";
import { dibujarManzanaSenalada } from "./territorio/zonasDistrito";
import { rotuloManzana, rotuloZona } from "./territorio/resumenDistrito";
import { dibujarFondoDistrito, dibujarMundoDistrito, dibujarPantallaDistrito, franjasDistrito } from "./territorio/dibujoVistaDistrito";
import { alcanceEstudio, seccionLista } from "./ajustes/barraDiseno";
import { useSeleccionDireccion } from "./seleccion/useSeleccionDireccion";
import "./marco.css";
import "./mapaPage.css";
import "./angosto.css";

import { formatoMargen } from "./muestra/formatoMargen";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { LoadingBlock, ErrorBlock } from "../../../components/States";
import { PulsoButton } from "../../../components/PulsoButton";
import { DatoEnEspera } from "./DatoEnEspera";
/**
 * Hojas de ruta con el mapa como lienzo (ADR 0114). Esqueleto de U4: barra del
 * documento en la top bar, estructura, lienzo e inspector, con lo que el
 * estudio ya tiene (territorio confirmado, lo decidido, titulares sorteadas).
 * Cada sección se llena en U5–U10. Se ve sólo con el interruptor encendido.
 */

// Sólo el país y sus departamentos en el nivel nacional van en el bundle (55 KB); el nivel fino llega en su
// chunk (useLimitesFinos) y los distritos se piden por región
// para las ciudades en juego (paquete docs/qa/plan-territorio-por-regiones-2026-10-29.md, R4).
const limites = limitesDePeru(peruDepartamentos as LimitesCrudos);
const fmt = (n: number) => new Intl.NumberFormat("es-PE").format(n);

export default function HojasRutaMapaPage() {
  const nav = useSeccion("hojas-ruta");
  const location = useLocation();
  const [estado, setEstado] = useState<HojasRutaState | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Cada lectura al entrar o al reintentar. Mientras no hay `estado`, ningún texto afirma que algo falta.
  const [lectura, setLectura] = useState(0);
  const [geometrias, setGeometrias] = useState<Record<string, PiezasDistrito>>({});
  // Distritos cuya geometría no llegó: la readiness de una ruta enfocada no los espera (colgaría el QA).
  const [sinGeometria, setSinGeometria] = useState<ReadonlySet<string>>(() => new Set());
  const [guardando, setGuardando] = useState(false);
  // Desde cuándo corre el sorteo (SorteoEnCurso): el pedido tarda minutos y no informa avance.
  const [sorteoDesde, setSorteoDesde] = useState<number | null>(null);
  // Al volver a un ruteo: si la muestra que salió es la de entonces, y si no, por qué.
  const [ruteoUsado, setRuteoUsado] = useState<{ id: string; causa: CausaRuteo } | null>(null);
  const { borrador: borradorCrudo, distritoBajoCursor, umpBajoCursor, manzanaBajoCursor, setBorrador, setDistritoBajoCursor, setUmpBajoCursor, setManzanaBajoCursor, rangosBorrador, setRangosBorrador, setCortesBorrador, muestraBorrador, setMuestraBorrador, sorteoBorrador, setSorteoBorrador, soloPorRevisar, busquedaUmp, dibujoArea, setDibujoArea, capaMapa, setCapaMapa, capaDistritos, setCapaDistritos, setCapaDentro, viaResaltada, setViaResaltada, viaEncuadrada, setViaEncuadrada, resaltadoDistrito, encuadreDistrito, ciudadEnfocada, setCiudadEnfocada, departamentoEnfocado, setDepartamentoEnfocado, manzanaEnfocada, setManzanaEnfocada } = useLienzoHojasRuta();
  const { umpEnfocada, setUmpEnfocada, cajon } = useSeleccionDireccion();
  const enTerritorio = nav.seccion === "territorio";
  const enPoblacion = nav.seccion === "poblacion";
  const enMuestra = nav.seccion === "muestra";
  const enManzanas = nav.seccion === "manzanas";
  // ADR 0125 §2: por cuotas, la cuarta sección es la entrega de las zonas, no la selección de UMP.
  const enCuotas = nav.modo === "cuotas";
  const enSeleccion = nav.seccion === "seleccion" && !enCuotas;
  const enEntregaCuotas = nav.seccion === "seleccion" && enCuotas;
  const { modos: modosDelEstudio } = usePlannerModos();
  const modoDelEstudio = modosDelEstudio?.hojasRuta.modo ?? null;
  // Territorio: atlas de ciudades o una ciudad abierta, según el `foco` ("lima" o provincia).
  const [foco, setFoco] = useFoco();
  const ciudadAbierta = enTerritorio ? ciudadAbiertaDeFoco(foco) : null;
  const enAtlas = enTerritorio && !ciudadAbierta;

  useEffect(() => {
    let vivo = true;
    leerEstadoAlEntrar()
      .then((s) => vivo && setEstado(s))
      .catch((e: unknown) => vivo && setError(e instanceof Error ? e.message : "No se pudo leer el estado de Hojas de ruta"));
    return () => {
      vivo = false;
    };
  }, [lectura]);
  const errorDeLectura = estado ? null : error;
  const reintentarLectura = () => { setError(null); setLectura((n) => n + 1); };

  const confirmados = useMemo(() => estado?.integrated_config.territorios ?? [], [estado]);
  const borrador = useMemo(() => borradorCrudo ?? confirmados, [borradorCrudo, confirmados]);
  const fase = estado?.active_phase ?? "field";
  const bloqueado = Boolean(estado?.runs?.[fase]?.locked);
  const atlas = useMemo(() => ciudadesDelAtlas(estado?.territories ?? []), [estado]);
  const enEstudio = useMemo(() => ciudadesDelEstudio(estado?.integrated_config.ciudades, confirmados), [estado, confirmados]);
  // Sólo se piden las regiones de las ciudades en juego: las del estudio, la abierta y las del borrador.
  // La ciudad enfocada en el atlas también carga sus distritos: el zoom los muestra.
  const regiones = useMemo(() => regionesDe([...enEstudio, ...(ciudadAbierta ? [ciudadAbierta] : []), ...(enTerritorio && ciudadEnfocada ? [ciudadEnfocada] : []), ...borrador.map((u) => ciudadDeUbigeo(u) ?? "")]), [enEstudio, ciudadAbierta, enTerritorio, ciudadEnfocada, borrador]);
  // F5: con una sola ciudad en el estudio y sin `foco`, Territorio abre esa ciudad (el atlas sigue en la miga).
  const entrada = enTerritorio && estado ? ciudadDeEntrada(foco, enEstudio) : null;
  useEffect(() => {
    if (entrada) setFoco(entrada);
  }, [entrada, setFoco]);
  const { contornos, cargando: regionesCargando, fallidas: regionesFallidas, reintentar: reintentarRegiones } = useContornosRegiones(regiones);
  // Por ciudad y no por nombre: Arequipa también tiene su Miraflores.
  const zonas = useMemo(() => zonasDeLima(contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === LIMA)), [contornos]);

  const confirmarTerritorio = useCallback(
    async (ubigeos: string[]) => {
      if (!estado) return;
      setGuardando(true);
      try {
        // Sin salidas: cambiar el territorio invalida población, tamaño, cuotas y muestra.
        await apiHojasRutaPersistWorkspace({ ...estado.integrated_config, territorios: ubigeos, ciudades: ciudadesDelEstudio(estado.integrated_config.ciudades, ubigeos) }, { ...estado.ui_state, draft_territories: ubigeos }, {}, fase);
        setEstado(await apiHojasRutaState());
        setBorrador(null);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo confirmar el territorio");
      } finally {
        setGuardando(false);
      }
    },
    [estado, fase, setBorrador],
  );

  // Atlas: agregar una ciudad no toca distritos ni salidas (no se manda `outputs`); quitarla saca sus
  // distritos y, si había alguno, invalida población, tamaño y muestra como cualquier cambio de territorio.
  const cambiarCiudades = useCallback(
    async (codigo: string, agregar: boolean) => {
      if (!estado) return;
      setGuardando(true);
      try {
        const deLaCiudad = new Set(atlas.find((c) => c.codigo === codigo)?.ubigeos ?? []);
        const territorios = agregar ? confirmados : confirmados.filter((u) => !deLaCiudad.has(u));
        const ciudadesNuevas = agregar ? [...new Set([...enEstudio, codigo])] : enEstudio.filter((c) => c !== codigo);
        const cambiaTerritorio = territorios.length !== confirmados.length;
        if (cambiaTerritorio) {
          await apiHojasRutaPersistWorkspace({ ...estado.integrated_config, territorios, ciudades: ciudadesNuevas }, { ...estado.ui_state, draft_territories: territorios }, {}, fase);
          setEstado(await apiHojasRutaState());
        } else {
          // F1: sin distritos que sacar no se invalida nada: guardado ligero y el estado se actualiza
          // con la config que devuelve (sin volver a pedir los ~3 MB del estado).
          const r = await apiHojasRutaGuardarConfig({ ...estado.integrated_config, ciudades: ciudadesNuevas }, fase);
          setEstado((prev) => (prev ? { ...prev, integrated_config: r.integrated_config } : prev));
        }
        if (cambiaTerritorio) setBorrador(null);
        if (agregar) setFoco(codigo);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo cambiar las ciudades del estudio");
      } finally {
        setGuardando(false);
      }
    },
    [estado, fase, atlas, confirmados, enEstudio, setBorrador, setFoco],
  );

  // ADR 0126: meta o referencial por dimensión. No cambia la población: guardado
  // ligero, sin recalcular ni descartar tamaño, cuotas ni sorteo.
  const guardarCaracterCuotas = useCallback(
    async (caracter: NonNullable<HojasRutaIntegratedConfig["caracter_cuotas"]>) => {
      if (!estado) return;
      setGuardando(true);
      try {
        const r = await apiHojasRutaGuardarConfig({ ...estado.integrated_config, caracter_cuotas: caracter }, fase);
        setEstado((prev) => (prev ? { ...prev, integrated_config: r.integrated_config } : prev));
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo guardar qué se exige de la cuota");
      } finally {
        setGuardando(false);
      }
    },
    [estado, fase],
  );

  // Población: guardar los cambios de configuración y recalcular la matriz.
  // El backend borra tamaño, cuotas y muestra al recalcular la población.
  const guardarYCalcularPoblacion = useCallback(
    async (cambios: Partial<HojasRutaIntegratedConfig>) => {
      if (!estado) return;
      setGuardando(true);
      try {
        const config = { ...estado.integrated_config, ...cambios };
        await apiHojasRutaPersistWorkspace(config, estado.ui_state, {}, fase);
        await apiHojasRutaPopulationPreview(config);
        setEstado(await apiHojasRutaState());
        setRangosBorrador(null);
        setCortesBorrador(null);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo calcular la población");
      } finally {
        setGuardando(false);
      }
    },
    [estado, fase, setRangosBorrador, setCortesBorrador],
  );


  // Geometría de cada distrito confirmado, de a uno: la primera lectura de un
  // distrito cuesta segundos en el backend y no conviene pedirlas todas juntas.
  useEffect(() => {
    let vivo = true;
    (async () => {
      for (const u of confirmados) {
        if (!vivo || geometrias[u]) continue;
        try {
          await esperarMapa(u, true);
          if (!vivo) return;
          const geo = await apiHojasRutaGeometria(u);
          if (vivo && geo.ok) setGeometrias((prev) => ({ ...prev, [u]: piezasDeGeometria(geo) }));
          else if (vivo) setSinGeometria((prev) => new Set(prev).add(u));
        } catch {
          // Un distrito sin geometría sigue visible por su contorno.
          if (vivo) setSinGeometria((prev) => new Set(prev).add(u));
        }
      }
    })();
    return () => {
      vivo = false;
    };
    // geometrias se consulta, no dispara: pedirla de nuevo al llegar cada una repetiría el bucle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmados]);

  const distritos = useMemo(() => confirmados.map((u) => geometrias[u]).filter((d): d is PiezasDistrito => Boolean(d)), [confirmados, geometrias]);
  const territorios = useMemo(() => (estado?.territories ?? []).filter((t) => confirmados.includes(t.ubigeo)), [estado, confirmados]);
  // Una muestra vaciada llega como `{}`: salidasSanas la lee como "no hay" (visto en vivo, se caía la página).
  const salidas = useMemo(() => salidasSanas(estado?.workspace_outputs), [estado]);
  // Las cuotas que el sorteo usó viajan en sample.quota: respaldo para corridas sorteadas sin outputs.quota.
  const cuotas = salidas?.quota ?? salidas?.sample?.quota ?? null;
  // Con cortes poblacionales (B28) los rangos los pone el motor en la config; el tope abierto llega como "NA".
  const rangosConfig = useMemo(() => conTopeAbierto(estado?.integrated_config.age_ranges ?? []), [estado]);
  const rangosVista = rangosBorrador ?? rangosConfig;
  const matriz = useMemo(() => resumirMatriz(salidas?.population, rangosVista), [salidas, rangosVista]);
  const configMuestra = useMemo(() => (estado ? aplicarBorrador(estado.integrated_config, muestraBorrador) : null), [estado, muestraBorrador]);
  const entradaTamano = useMemo(
    () => (configMuestra && estado ? entradaDesdeConfig(configMuestra, estado.territories, salidas?.sample_size_preview?.district_rows) : null),
    [configMuestra, estado, salidas],
  );
  // ADR 0131 §1: con estrato provincia el reparto por distrito lo da R (EstratoMuestral.tsx).
  const estratoServidor = useMemo(() => normalizeHojasRutaEstratoMuestral(salidas?.sample_size_preview?.estrato_muestral), [salidas]);
  const disenoAtlas = useMemo(() => disenoDelAtlas(estratoServidor, atlas, salidas?.sample_size_preview?.district_rows), [estratoServidor, atlas, salidas]);
  const tamano = useMemo(
    () => (entradaTamano && configMuestra ? conRepartoDelEstrato(calcularTamano(entradaTamano), salidas?.sample_size_preview?.district_rows, estratoDe(configMuestra.sample_size), estratoServidor, Boolean(muestraBorrador)) : null),
    [entradaTamano, configMuestra, salidas, estratoServidor, muestraBorrador],
  );

  // Muestra: guardar los parámetros y recalcular el tamaño en R. La población
  // se conserva; tamaño, cuotas y muestra se recalculan.
  const guardarMuestra = useCallback(async () => {
    if (!estado || !configMuestra) return;
    setGuardando(true);
    try {
      await apiHojasRutaPersistWorkspace(configMuestra, estado.ui_state, { population: estado.workspace_outputs?.population ?? null }, fase);
      await apiHojasRutaSampleSizePreview(configMuestra);
      setEstado(await apiHojasRutaState());
      setMuestraBorrador(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "No se pudo calcular el tamaño de la muestra");
    } finally {
      setGuardando(false);
    }
  }, [estado, configMuestra, fase, setMuestraBorrador]);
  const entrevistasPorRuta = estado?.integrated_config.entrevistas_por_manzana ?? 0;

  const releerEstado = useCallback(async () => {
    setEstado(await apiHojasRutaState());
  }, []);
  // ADR 0118 F3: el plan por encuestador se arma en Material; aquí sólo el envío.
  const envio = useMemo(() => normalizarEnvioMeta(estado?.envio_meta), [estado]);

  // Manzanas: R guarda la configuración y la muestra al sortear; el sorteo se
  // anota después en el historial del proyecto (ui_state.route_history).
  const configSorteo = useMemo(() => (estado ? aplicarSorteo(estado.integrated_config, sorteoBorrador) : null), [estado, sorteoBorrador]);

  // Marco elegible (ADR 0115): vista previa sin guardar, con espera para no
  // pedirla en cada tecla. Una corrida legacy ve lo que cambiaría al adoptarlo.
  const [vistaMarco, setVistaMarco] = useState<HojasRutaMarcoElegiblePreview | null>(null);
  const [cargandoMarco, setCargandoMarco] = useState(false);
  // El grupo "Marco elegible" de Ajustes del diseño también necesita la vista previa, abierto desde cualquier sección.
  const marcoEnAjustes = /(?:^|[?&])panel=ajustes(?:&|$)/.test(location.search) && /(?:^|[?&])foco=marco(?:&|$)/.test(location.search);
  const firmaMarco = configSorteo && (enManzanas || marcoEnAjustes) && configSorteo.territorios.length ? JSON.stringify([configSorteo.territorios, configSorteo.marco_elegible ?? null, configSorteo.replacements_per_titular, configSorteo.entrevistas_por_manzana]) : "";
  // El backend atiende un pedido a la vez: se pide después de los mapas de distrito, que son lo que se mira primero.
  const geometriasListas = confirmados.every((u) => geometrias[u] || sinGeometria.has(u));
  useEffect(() => {
    if (!firmaMarco || !configSorteo || !geometriasListas) return undefined;
    let vivo = true;
    setCargandoMarco(true);
    const t = window.setTimeout(() => {
      const me = configSorteo.marco_elegible?.declarado ? configSorteo.marco_elegible : MARCO_NUEVO;
      apiHojasRutaMarcoElegiblePreview({ ...configSorteo, marco_elegible: me })
        .then((v) => vivo && setVistaMarco(v))
        .catch(() => vivo && setVistaMarco(null))
        .finally(() => vivo && setCargandoMarco(false));
    }, 400);
    return () => {
      vivo = false;
      window.clearTimeout(t);
      // Sin esto, salir de Manzanas a medio cálculo dejaba `cargandoMarco` encendido (y la readiness en false).
      setCargandoMarco(false);
    };
    // la firma resume lo que cambia la vista previa; configSorteo entero cambiaría en cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firmaMarco, geometriasListas]);
  // Con una corrida legacy la vista previa describe la adopción, no el estado actual: no se pinta como vigente.
  const marcoDeclarado = configSorteo?.marco_elegible?.declarado === true;
  const zonasCortas = useMemo(() => new Set(marcoDeclarado ? (vistaMarco?.capacidad ?? []).filter((z) => z.falta).map((z) => `${z.ubigeo}|${z.zona}`) : []), [vistaMarco, marcoDeclarado]);
  // P1: mirar la otra corrida o crear Campo real desde el piloto. La corrida que se mira es la
  // etapa del estudio (hojas_ruta_etapa.R; desde el ADR 0124 el Planner ya no propone otra).
  const cambiarFase = useCallback(
    async (accion: NonNullable<ChipDeFase["accion"]>) => {
      if (guardando) return;
      setGuardando(true);
      try {
        if (accion.tipo === "crear-campo") await apiHojasRutaCreateFieldFromPilot();
        else await apiHojasRutaSetPhase(accion.fase);
        setBorrador(null);
        setSorteoBorrador(null);
        setEstado(await apiHojasRutaState());
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo cambiar de selección");
      } finally {
        setGuardando(false);
      }
    },
    [guardando, setBorrador, setSorteoBorrador],
  );
  // P4: las cuotas antes de sortear, con el tamaño guardado (el endpoint las guarda en las salidas).
  const calcularCuotas = useCallback(async () => {
    if (!estado) return;
    setGuardando(true);
    try {
      await apiHojasRutaQuotaPreview(estado.integrated_config);
      setEstado(await apiHojasRutaState());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "No se pudieron calcular las cuotas");
    } finally {
      setGuardando(false);
    }
  }, [estado]);
  // P2: la regla del piloto vive en la corrida de campo; guardarla no toca la muestra (se avisa si quedó con la otra).
  const cambiarReglaPiloto = useCallback(
    async (modo: HojasRutaPilotExclusionMode) => {
      if (!estado) return;
      setGuardando(true);
      try {
        await apiHojasRutaPersistWorkspace(estado.integrated_config, estado.ui_state, undefined, "field", modo);
        setEstado(await apiHojasRutaState());
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo guardar la regla del piloto");
      } finally {
        setGuardando(false);
      }
    },
    [estado],
  );
  const sortear = useCallback(
    async (config: HojasRutaIntegratedConfig): Promise<HojasRutaSamplePreview | null> => {
      if (!estado) return null;
      setGuardando(true);
      setSorteoDesde(Date.now());
      try {
        const muestra = await apiHojasRutaSamplePreview(config);
        const nuevo = await apiHojasRutaState();
        const foto = instantaneaDeSorteo(muestra, muestra.config, new Date(), `ruta-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
        await apiHojasRutaPersistWorkspace(nuevo.integrated_config, { ...nuevo.ui_state, route_history: conInstantanea(nuevo.ui_state?.route_history ?? [], foto) }, { ...nuevo.workspace_outputs, quota: muestra.quota ?? nuevo.workspace_outputs?.quota ?? null }, fase);
        setEstado(await apiHojasRutaState());
        setSorteoBorrador(null);
        setRuteoUsado(null);
        return muestra;
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "No se pudo seleccionar las manzanas");
        return null;
      } finally {
        setGuardando(false);
        setSorteoDesde(null);
      }
    },
    [estado, fase, setSorteoBorrador],
  );
  // Volver a un ruteo: sólo sus parámetros de sorteo sobre la configuración
  // vigente (N, rangos y territorio siguen siendo los de hoy). Con el mismo
  // territorio y el mismo N, R repite el sorteo; si cambiaron, la estructura
  // no ofrece "Usar" (sortearía otra cosa).
  const usarRuteo = useCallback((h: HojasRutaRouteSnapshot) => {
    if (!estado) return;
    void sortear(aplicarSorteo(estado.integrated_config, parametrosDeSorteo(h.config))).then((m) => m && setRuteoUsado({ id: h.id, causa: causaDeRuteo(h, m) }));
  }, [estado, sortear]);

  // P9: quitar un ruteo del historial. Sólo toca ui_state.route_history; la muestra vigente no se ofrece.
  const quitarRuteo = useCallback(async (h: HojasRutaRouteSnapshot) => {
    if (!estado) return;
    setGuardando(true);
    try {
      const resto = (estado.ui_state?.route_history ?? []).filter((x) => x.id !== h.id);
      await apiHojasRutaPersistWorkspace(estado.integrated_config, { ...estado.ui_state, route_history: resto }, undefined, fase);
      setEstado(await apiHojasRutaState());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "No se pudo quitar el ruteo");
    } finally {
      setGuardando(false);
    }
  }, [estado, fase]);

  // Selección: la revisión contra el marco decide el tono de cada ruta.
  const bloquesTitulares = useMemo(() => salidas?.sample?.blocks ?? [], [salidas]);
  const bloquesReemplazos = useMemo(() => salidas?.sample?.replacement_blocks ?? [], [salidas]);
  // ADR 0116: la revisión mide la capacidad de cada manzana en visitas, con la respuesta y la ocupación del estudio.
  const supuestosVisitas = useMemo(() => (estado ? { respuesta: estado.integrated_config.sample_size.response_rate, ocupacion: estado.integrated_config.sample_size.ocupacion ?? 1, modoSalto: estado.integrated_config.route_jump_mode, saltoManual: estado.integrated_config.route_jump_manual } : undefined), [estado]);
  const revision = useMemo(() => revisarSeleccion(bloquesTitulares, bloquesReemplazos, supuestosVisitas), [bloquesTitulares, bloquesReemplazos, supuestosVisitas]);
  const estados = useMemo(() => estadosPorTitular(bloquesTitulares, bloquesReemplazos, revision), [bloquesTitulares, bloquesReemplazos, revision]);
  const grupos = useMemo(() => rutasPorDistrito(bloquesTitulares, bloquesReemplazos, estados, { soloPorRevisar, busqueda: busquedaUmp }), [bloquesTitulares, bloquesReemplazos, estados, soloPorRevisar, busquedaUmp]);
  const manzanaPorId = useMemo(() => new Map(distritos.flatMap((d) => d.manzanas.map((m) => [m.id, m] as const))), [distritos]);
  // Z8: el NSE de las tablas y de la ficha sale del mismo índice que "¿Se parece al marco?", cruzado por id_manzana.
  const nseDeBloque = useMemo(() => lectorNseDelMarco(manzanaPorId, new Set(distritos.map((d) => d.ubigeo))), [manzanaPorId, distritos]);
  // Una sola lista para el acierto del cursor: armarla en cada pointermove serían decenas de miles de copias.
  const todasLasManzanas = useMemo(() => [...manzanaPorId.values()], [manzanaPorId]);

  // La ficha de manzana es de la sección donde se abrió: al cambiar de sección no tapa su inspector.
  useEffect(() => { setManzanaEnfocada(null); }, [nav.seccion, setManzanaEnfocada]);
  // Paridad §7: la ficha de cualquier manzana del marco, con su papel en la muestra.
  const manzanaFicha = manzanaEnfocada ? manzanaPorId.get(manzanaEnfocada) ?? null : null;
  const papelEnMuestra = useMemo(() => {
    if (!manzanaFicha) return null;
    const t = bloquesTitulares.find((b) => String(b.id_manzana) === manzanaFicha.id);
    if (t) return { rol: "titular" as const, ump: codigoDeUmp(t) };
    const r = bloquesReemplazos.find((b) => String(b.id_manzana) === manzanaFicha.id);
    return r ? { rol: "reemplazo" as const, ump: codigoDeUmp(r) } : null;
  }, [manzanaFicha, bloquesTitulares, bloquesReemplazos]);
  const titulares = useMemo<TitularEnMapa[]>(() => {
    return bloquesTitulares.flatMap((b, i) => {
      const manzana = manzanaPorId.get(b.id_manzana);
      if (!manzana) return [];
      const tono = estados.get(b.id_manzana);
      const estadoUmp = enSeleccion ? (tono === "error" ? "error" : tono === "aviso" ? "aviso" : "ok") : b.viviendas <= 0 ? "error" : b.viviendas <= entrevistasPorRuta ? "aviso" : "ok";
      return [{ id: b.id_manzana, numero: b.hoja_num ?? i + 1, estado: estadoUmp, manzana }];
    });
  }, [bloquesTitulares, manzanaPorId, entrevistasPorRuta, estados, enSeleccion]);
  // UMP titulares por NSE y distrito, para la columna de Manzanas (nsePorDistrito.ts).
  const nseTitulares = useMemo(() => nsePorDistrito(titulares.map((t) => t.manzana)), [titulares]);
  // El mapa dice lo mismo que la lista: con "Por revisar" o una búsqueda, sólo esas rutas (y la enfocada); antes la lista
  // mostraba 12 de 150 y el mapa seguía pintando las 150 con el mismo peso.
  const titularesVisibles = useMemo(() => {
    if (!enSeleccion || (!soloPorRevisar && !busquedaUmp.trim())) return titulares;
    const ids = new Set(grupos.flatMap((g) => g.filas.map((f) => f.id)));
    return titulares.filter((t) => ids.has(t.id) || t.id === umpEnfocada);
  }, [enSeleccion, soloPorRevisar, busquedaUmp, titulares, grupos, umpEnfocada]);
  const titularEnfocada = enSeleccion && umpEnfocada ? bloquesTitulares.find((b) => b.id_manzana === umpEnfocada) ?? null : null;
  const reemplazosEnfocados = useMemo<PiezaManzana[]>(() => (titularEnfocada ? reemplazosDe(titularEnfocada.id_manzana, bloquesReemplazos).flatMap((b) => manzanaPorId.get(b.id_manzana) ?? []) : []), [titularEnfocada, bloquesReemplazos, manzanaPorId]);
  const cajaEnfocada = useMemo(() => {
    // B12: el foco va a la MANZANA, a nivel de calle (sus vecinas y las vías alrededor);
    // los reemplazos, a menudo en otra zona, se ven al alejar y en la ficha.
    // En Selección, un reemplazo abierto desde la lista (su ficha de manzana) también se encuadra (Gonzalo, 2026-11-16).
    const id = titularEnfocada ? titularEnfocada.id_manzana : enSeleccion && manzanaEnfocada ? manzanaEnfocada : null;
    const m = id ? manzanaPorId.get(id) : undefined;
    return m ? m.caja : null;
  }, [titularEnfocada, manzanaPorId, enSeleccion, manzanaEnfocada]);
  // Una ruta abierta por enlace (`foco=`) se encuadra cuando llega la geometría de su distrito: hasta entonces
  // la vista no está lista (el QA capturaba Lima entera creyendo ver la manzana).
  // Tampoco está lista mientras llegan los contornos de sus distritos (`cargando` se vacía también si fallan):
  // el QA capturaba la silueta provisional de la ciudad como si fuera el mapa. Ni mientras calcula la vista
  // previa del marco elegible ("Calculando lo que cambiaría…"; `cargandoMarco` se apaga en su finally).
  // Con sorteo, Manzanas y Selección dibujan sus UMP sobre la geometría de cada distrito, que llega de a uno: el QA
  // capturaba el mapa sin un solo punto. Un distrito cuya geometría falló no se espera.
  const esperaGeometrias = Boolean((enManzanas || enSeleccion) && salidas?.sample && confirmados.some((u) => !geometrias[u] && !sinGeometria.has(u)));
  const esperaFoco = Boolean(titularEnfocada && !cajaEnfocada && !sinGeometria.has(titularEnfocada.ubigeo));
  const centroEnfocado = useMemo(() => {
    const m = titularEnfocada ? manzanaPorId.get(titularEnfocada.id_manzana) : undefined;
    return m ? m.centro : null;
  }, [titularEnfocada, manzanaPorId]);

  // P9: la capa de contexto OSM de los distritos confirmados (un pedido por distrito, con caché).
  const contextoOsm = useContextoOsm(enManzanas || enSeleccion ? confirmados : []);
  // P2: en Campo real que evita el piloto, sus titulares se ven en Manzanas como excluidas.
  const excluidasPiloto = useMemo<PiezaManzana[]>(() => {
    if (fase !== "field" || estado?.runs?.field?.pilot_exclusion_mode === "ignore") return [];
    return (estado?.runs?.pilot?.workspace_outputs?.sample?.blocks ?? []).flatMap((b) => manzanaPorId.get(String(b.id_manzana)) ?? []);
  }, [fase, estado, manzanaPorId]);
  const reemplazos = useMemo<PiezaManzana[]>(() => {
    const porId = new Map(distritos.flatMap((d) => d.manzanas.map((m) => [m.id, m] as const)));
    return (salidas?.sample?.replacement_blocks ?? []).flatMap((b) => porId.get(b.id_manzana) ?? []);
  }, [salidas, distritos]);

  const decidido = indicadoresDecididos({
    distritos: confirmados.length,
    poblacion: territorios.reduce((a, t) => a + t.poblacion, 0),
    poblacionObjetivo: matriz.vigente ? matriz.total : null,
    n: cuotas?.total_asignado ?? null,
    margen: salidas?.sample_size_preview?.margin_total_estimated ?? null,
    titulares: salidas?.sample ? salidas.sample.blocks.length : null,
    reemplazos: salidas?.sample ? salidas.sample.replacement_blocks.length : null,
  });

  // Sin distritos confirmados se encuadran las ciudades del estudio y, sin ellas, el Perú; antes era siempre Lima
  // (P6 de la evaluación del 09-12-2026, aprobada por Gonzalo).
  const cajaSinDistritos = useMemo(
    () => unirCajas(atlas.filter((c) => enEstudio.includes(c.codigo)).map((c) => c.caja)) ?? limites.pais[0]?.caja ?? atlas.find((c) => c.codigo === LIMA)?.caja ?? null,
    [atlas, enEstudio],
  );
  const caja = useMemo(() => unirCajas(contornos.filter((c) => confirmados.includes(c.ubigeo)).map((c) => c.caja)) ?? cajaSinDistritos, [contornos, confirmados, cajaSinDistritos]);
  // Los contornos llegan por región: el encuadre se rehace con cada una que llega (visto en vivo: un estudio de
  // seis ciudades quedaba encuadrado en la primera región que respondió, Jaén).
  const contornosConfirmados = useMemo(() => contornos.filter((c) => confirmados.includes(c.ubigeo)).length, [contornos, confirmados]);
  // Atlas: el país; ciudad abierta: sus distritos (o su silueta mientras llegan).
  const cajaTerritorio = useMemo(() => {
    // Atlas por niveles: el Perú, un departamento (sus ciudades) o una ciudad (sus distritos).
    if (enAtlas) return cajaDelAtlas({ atlas, departamentos: limites.departamentos, pais: limites.pais[0]?.caja ?? null, departamento: departamentoEnfocado, ciudad: ciudadEnfocada, distritosCiudad: contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada).map((c) => c.caja) });
    if (!ciudadAbierta) return null;
    return unirCajas(contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadAbierta).map((c) => c.caja)) ?? atlas.find((c) => c.codigo === ciudadAbierta)?.caja ?? null;
  }, [enAtlas, ciudadAbierta, contornos, atlas, departamentoEnfocado, ciudadEnfocada]);
  // Vista de distrito (Z1): `distrito=` en la URL, en el atlas y en la ciudad abierta. Entrar a un distrito ya trae sus
  // manzanas y calles (antes eran dos pasos, la ficha y "Ver sus manzanas").
  const vista = useVistaDistrito({ enTerritorio, enAtlas, ciudadAbierta, ciudadEnfocada, setCiudadEnfocada, contornos, regionesCargando: regionesCargando.length > 0 });
  const { distrito: distritoEnfocado, setDistrito: setDistritoEnfocado, geo: geoAdentro } = vista;
  const distritoAtlas = enAtlas ? vista.contorno : null;
  const adentro = vista.contorno?.ubigeo ?? null;
  const capaAdentro: CapaLienzo = capaDelLienzo(vista.capa);
  const enZonas = vista.capa === "zonas";
  // Capa "Centros poblados" (CPV 2017): se piden solo con la capa abierta.
  const centrosAdentro = useCentrosPoblados(adentro && vista.capa === "centros" ? (vista.sinCiudad?.ubigeo ?? adentro) : null);
  const papelesRurales = usePapelesRurales(adentro && vista.capa === "centros" ? (vista.sinCiudad?.ubigeo ?? adentro) : null);
  const tinteZona = useTinteZona(vista.tonosZona);
  const callesSeccion = useCallesDeSeccion(distritos);
  const focoZona = resaltadoDistrito ?? encuadreDistrito;
  const zonaSenalada = focoZona?.tipo === "zona" ? focoZona.codigo : null;
  // La manzana bajo el cursor dentro del distrito abierto: antes el cursor no decía nada sobre sus manzanas.
  const manzanaAdentroPorId = useMemo(() => new Map((geoAdentro.piezas?.manzanas ?? []).map((m) => [m.id, m] as const)), [geoAdentro.piezas]);
  const manzanaAdentro = adentro && manzanaBajoCursor ? (manzanaAdentroPorId.get(manzanaBajoCursor) ?? null) : null;
  useEffect(() => { if (!adentro) setManzanaBajoCursor(null); }, [adentro, setManzanaBajoCursor]);
  // La ciudad abierta en el atlas, coloreada por distrito (población, viviendas o NSE): sin leer sus manzanas.
  // Densidad por km²: el área sale del contorno de cada distrito (el de la cartografía del lienzo).
  const areasCiudad = useMemo(
    () => (enAtlas && ciudadEnfocada ? new Map(contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada).map((c) => [c.ubigeo, areaKm2(c.anillos)])) : new Map<string, number>()),
    [enAtlas, ciudadEnfocada, contornos],
  );
  const escalaCiudad = useMemo(
    () => (enAtlas && ciudadEnfocada ? escalaDistritos(capaDistritos, (estado?.territories ?? []).filter((t) => ciudadDeUbigeo(t.ubigeo) === ciudadEnfocada), areasCiudad) : null),
    [enAtlas, ciudadEnfocada, capaDistritos, estado, areasCiudad],
  );
  const contornosAbiertos = useMemo(() => (ciudadAbierta ? contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadAbierta) : contornos), [contornos, ciudadAbierta]);
  // Vista nacional (Población, Muestra, Manzanas y Selección con distritos en 2+ ciudades): Perú › ciudad › distrito.
  const limitesFinos = useLimitesFinos();
  const niveles = useMemo(() => ({ nacional: limites, fino: limitesFinos }), [limitesFinos]);
  const nacional = useVistaNacional({ seccion: nav.seccion, atlas, confirmados, territorios, contornos, niveles, objetivoPorUbigeo: matriz.vigente ? matriz.porUbigeo : undefined, tamanoFilas: tamano?.filas, titulares: bloquesTitulares, ump: titularEnfocada ? codigoDeUmp(titularEnfocada) : null });

  // Sobre Viviendas o NSE la titular va en tinta oscura con halo (si no, se pierde en el color de las manzanas), y el
  // distrito queda en gris neutro.
  // A escala país no hay manzanas que colorear: la capa (y su selector) sólo existen bajo la vista nacional.
  const capaContraste = conSelectorDeCapa(nav.seccion as SeccionLienzo) && nacional.nivel?.nivel !== "nacional" && capaMapa !== "manzanas" && capaMapa !== "calles";
  // Relieve (H10): el del Perú siempre de fondo y, encima, el de la ciudad que se está viendo.
  const ciudadVista = enTerritorio ? (ciudadAbierta ?? ciudadEnfocada) : nacional.nivel ? (nacional.nivel.nivel === "nacional" ? null : nacional.nivel.ciudad) : (enEstudio[0] ?? null);
  const relieves = useRelieves(["pe", ciudadVista]);
  const fondoSeccion = useCallback(
    (ctx: CanvasRenderingContext2D, u: UtilLienzo) => {
      const l = limitesALaEscala(niveles, u.camara.s);
      dibujarLimites(ctx, u, l);
      nacional.dibujarFondo(ctx, u);
      // Vista de distrito (Z3): base limpia, con el distrito en blanco y los vecinos atenuados en gris.
      if (enTerritorio && adentro) return dibujarFondoDistrito(ctx, u, vista.sinCiudad ? vista.vecinosDepartamento : contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadDeUbigeo(adentro)), adentro);
      if (enAtlas) {
        // El departamento enfocado se distingue de las provincias con el acento del módulo.
        const dep = departamentoEnfocado ? l.departamentos.find((d) => d.nombre === departamentoEnfocado) : null;
        if (dep) {
          ctx.save();
          ctx.strokeStyle = u.colores.acento;
          ctx.lineWidth = 2 * u.px;
          ctx.stroke(u.trazo(dep));
          ctx.restore();
        }
        // En el atlas las ciudades van en pantalla como círculos; la enfocada muestra sus distritos.
        // Con el mismo trato que la ciudad abierta (F4): tinte del acento y borde a medio tono. Con relleno de
        // fondo y borde de 0.9, sobre el fondo blanco los distritos se leían como trazos sueltos (revisión de
        // UI, 2 nov 2026: "todas las ciudades deben verse así de bien", como Lima).
        if (ciudadEnfocada) dibujarContornos(ctx, u, contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada), (c) => {
          // El distrito por dentro queda neutro: el color lo llevan sus manzanas.
          // Sin capa de color, los distritos del estudio se distinguen: la leyenda decía "En el estudio" y la tarjeta
          // "6 de 50 distritos en el estudio", pero los 50 iban con el mismo tinte.
          if (!escalaCiudad) return confirmados.includes(c.ubigeo)
            ? { relleno: mezclar(u.colores.fondo, u.colores.acento, 0.34), borde: mezclar(u.colores.distritoBorde, u.colores.acento, 0.8), grosor: 1.3 }
            : { relleno: mezclar(u.colores.fondo, u.colores.acento, 0.07), borde: mezclar(u.colores.distritoBorde, u.colores.acento, 0.45), grosor: 1 };
          // Coropleta: borde blanco fino entre distritos, como en los mapas de la ONS o Datawrapper.
          // Dentro de un distrito, los vecinos quedan atenuados: su densidad por km² iba en la misma rampa que las
          // viviendas por manzana y se leían como una sola escala (H21).
          const relleno = rellenoDistrito(u.colores, escalaCiudad, c.ubigeo);
          return { relleno, borde: u.colores.fondo, grosor: 1.2 };
        });
        return;
      }
      dibujarContornos(ctx, u, enTerritorio ? contornosAbiertos : contornos, (c) => {
        const estilo = estiloDistrito(c);
        // Con Viviendas o NSE por manzana, el color lo llevan las manzanas: el distrito queda en gris neutro y no compite
        // con ellas (revisión del 7 nov 2026: el verde de Ate ocupaba todo lo que no era manzana). Los bordes se quedan.
        if (capaContraste) estilo.relleno = confirmados.includes(c.ubigeo) || borrador.includes(c.ubigeo) ? u.colores.distrito : u.colores.fondo;
        return estilo;
      });
      function estiloDistrito(c: (typeof contornos)[number]) {
        const conf = confirmados.includes(c.ubigeo);
        // B9: cada distrito confirmado lleva su tono, en el orden de confirmación.
        // Población también: su cifra va en el rótulo, no en una rampa de color.
        const tono = tonoDistrito(u, confirmados.indexOf(c.ubigeo));
        if ((enMuestra || enPoblacion) && conf) return { relleno: mezclar(u.colores.distrito, tono, 0.42), borde: u.colores.distritoBorde, grosor: 1.3 };
        if (!enTerritorio) return { relleno: conf ? mezclar(u.colores.distrito, tono, 0.22) : u.colores.fondo, borde: u.colores.distritoBorde, grosor: conf ? 1.3 : 0.8 };
        const enB = borrador.includes(c.ubigeo);
        // F4: en la ciudad abierta, un distrito disponible se lee como elegible (tinte y borde del acento),
        // no como fondo; los del estudio llevan su tono y los que cambian, borde fuerte.
        return {
          relleno: enB && conf ? mezclar(u.colores.distrito, tono, 0.42) : enB ? mezclar(u.colores.distrito, u.colores.acento, 0.3) : mezclar(u.colores.fondo, u.colores.acento, 0.07),
          borde: enB !== conf ? u.colores.acento : enB ? u.colores.distritoBorde : mezclar(u.colores.distritoBorde, u.colores.acento, 0.45),
          grosor: enB !== conf ? 2 : enB ? 1.3 : 1,
          punteado: enB && !conf,
        };
      }
    },
    [vista.sinCiudad, vista.vecinosDepartamento, confirmados, borrador, enTerritorio, enPoblacion, enMuestra, enAtlas, contornos, contornosAbiertos, ciudadEnfocada, departamentoEnfocado, nacional.dibujarFondo, niveles, escalaCiudad, capaContraste, adentro],
  );
  // El relieve va debajo de todo y su velo, encima de los rellenos de distrito (el relieve también se lee dentro).
  const dibujarFondo = useCallback(
    (ctx: CanvasRenderingContext2D, u: UtilLienzo) => {
      dibujarRelieves(ctx, u, relieves, "base");
      fondoSeccion(ctx, u);
      dibujarRelieves(ctx, u, relieves, "velo");
    },
    [relieves, fondoSeccion],
  );
  const dibujarMundo = useCallback(
    (ctx: CanvasRenderingContext2D, u: UtilLienzo) => {
      // P9: parques, plazas y agua (OSM) al fondo, para orientarse donde se ven manzanas.
      if (contextoOsm.length && u.camara.s > 0.08) dibujarContexto(ctx, u, contextoOsm);
      nacional.dibujarMundo(ctx, u);
      if (enTerritorio) {

        // Tres estados que se distinguen a simple vista (H21): bajo el cursor, un contorno del acento a media tinta;
        // elegido, el acento entero y más grueso. Los dos con un halo del fondo debajo, que se lee sobre cualquier color.
        const contorno = (c: Parameters<typeof u.trazo>[0], ancho: number, alfa: number) => {
          ctx.save();
          ctx.lineJoin = "round";
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = u.colores.fondo;
          ctx.lineWidth = (ancho + 3) * u.px;
          ctx.stroke(u.trazo(c));
          ctx.globalAlpha = alfa;
          ctx.strokeStyle = u.colores.acento;
          ctx.lineWidth = ancho * u.px;
          ctx.stroke(u.trazo(c));
          ctx.restore();
        };
        if (adentro && geoAdentro.piezas) dibujarMundoDistrito(ctx, u, { vias: geoAdentro.piezas.vias, resaltada: viaResaltada, zonas: geoAdentro.piezas.zonas, manzanas: geoAdentro.piezas.manzanas, resaltado: resaltadoDistrito, encuadrado: encuadreDistrito, tonos: vista.tonosZona, modo: enZonas ? "color" : capaAdentro === "viviendas" || capaAdentro === "nse" ? "sobre-color" : "sobre-claro" });
        const bajo = distritoBajoCursor && distritoBajoCursor !== distritoEnfocado ? contornos.find((c) => c.ubigeo === distritoBajoCursor) : null;
        if (bajo) contorno(bajo, 2, 0.6);
        const enfocadoC = distritoEnfocado ? contornos.find((c) => c.ubigeo === distritoEnfocado) : null;
        if (enfocadoC) contorno(enfocadoC, 3, 1);
        if (manzanaAdentro) contorno(manzanaAdentro, 2, 1);
        return;
      }
      if (enManzanas) {
        // Zonas que no alcanzan con el marco elegible: borde ámbar, sin relleno.
        if (zonasCortas.size) {
          ctx.strokeStyle = u.colores.aviso;
          ctx.lineWidth = 2.2 * u.px;
          for (const d of distritos) for (const z of d.zonas) if (zonasCortas.has(`${d.ubigeo}|${z.codigo}`)) ctx.stroke(u.trazo(z));
        }
        // Áreas excluidas: trama tenue del módulo y borde punteado, nunca rojo.
        const anillo = (pts: readonly [number, number][]) => {
          const p = new Path2D();
          pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
          return p;
        };
        for (const a of configSorteo?.marco_elegible?.areas_excluidas ?? []) {
          const p = anillo(a.poligono.map(([lon, lat]) => proyectarLonLat(lon, lat)));
          p.closePath();
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = u.colores.acento;
          ctx.fill(p);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = u.colores.acento;
          ctx.lineWidth = 1.6 * u.px;
          ctx.setLineDash([6 * u.px, 4 * u.px]);
          ctx.stroke(p);
          ctx.setLineDash([]);
        }
        if (dibujoArea?.length) {
          ctx.strokeStyle = u.colores.texto;
          ctx.lineWidth = 1.8 * u.px;
          ctx.stroke(anillo(dibujoArea));
          ctx.fillStyle = u.colores.texto;
          for (const [x, y] of dibujoArea) {
            ctx.beginPath();
            ctx.arc(x, y, 4 * u.px, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        dibujarExcluidasPiloto(ctx, u, excluidasPiloto);
        dibujarReemplazosMundo(ctx, u, reemplazos);
      }
      if (enSeleccion) dibujarReemplazosMundo(ctx, u, reemplazosEnfocados);
      if (!enPoblacion && !enMuestra) dibujarTitularesMundo(ctx, u, titularesVisibles, enSeleccion ? umpEnfocada : null, capaContraste);
      // La manzana con la ficha abierta (en Manzanas, o un reemplazo abierto desde la lista de Selección) se rellena en el
      // tono del módulo: sin marca, al encuadrarla quedaba igual a sus vecinas.
      if (manzanaFicha && (enManzanas || (enSeleccion && !umpEnfocada))) dibujarManzanaSenalada(ctx, u, manzanaFicha);
    },
    [adentro, geoAdentro.piezas, viaResaltada, resaltadoDistrito, encuadreDistrito, vista.tonosZona, enZonas, capaAdentro, enMuestra, enPoblacion, enTerritorio, enManzanas, enSeleccion, borrador, distritoBajoCursor, distritoEnfocado, titularesVisibles, reemplazos, excluidasPiloto, contextoOsm, reemplazosEnfocados, umpEnfocada, zonasCortas, distritos, configSorteo, dibujoArea, capaContraste, contornos, nacional.dibujarMundo, manzanaAdentro, manzanaFicha],
  );
  // Perfil NSE de lo elegido para la gráfica del inspector de Territorio: viviendas
  // por nivel de las manzanas ya cargadas en el lienzo. null mientras no hay geometría.
  // Con una ciudad abierta, sólo los suyos: el resto de "Lo elegido" ya habla de esa ciudad, y el perfil sumaba
  // el estudio entero (visto en vivo: Arequipa y Trujillo daban el mismo perfil, el de Lima).
  const viviendasPorNse = useMemo(() => {
    const elegidos = new Set(borrador);
    const cargados = distritos.filter((d) => elegidos.has(d.ubigeo) && (!ciudadAbierta || ciudadDeUbigeo(d.ubigeo) === ciudadAbierta));
    if (!cargados.length) return null;
    const out: Record<number, number> = {};
    for (const d of cargados) for (const m of d.manzanas) out[m.nse] = (out[m.nse] ?? 0) + Math.max(0, m.viviendas);
    return out;
  }, [distritos, borrador, ciudadAbierta]);
  // B38: NSE del marco (viviendas de los distritos confirmados) y de la muestra (UMP titulares).
  const perfilNseMarco = useMemo(() => {
    const out: Record<number, number> = {};
    for (const d of distritos) if (confirmados.includes(d.ubigeo)) for (const m of d.manzanas) out[m.nse] = (out[m.nse] ?? 0) + Math.max(0, m.viviendas);
    return Object.keys(out).length ? out : null;
  }, [distritos, confirmados]);
  const perfilNseMuestra = useMemo(() => {
    const out: Record<number, number> = {};
    for (const t of titulares) if (t.manzana) out[t.manzana.nse] = (out[t.manzana.nse] ?? 0) + 1;
    return Object.keys(out).length ? out : null;
  }, [titulares]);
  // El distrito bajo el cursor, junto al cursor (antes iba al inspector y lo hacía saltar). En
  // Selección, la titular: qué ruta es y que el clic la enfoca, como el de la lista.
  const rotuloDelCursor = useMemo(() => {
    if (enSeleccion) {
      const b = umpBajoCursor && umpBajoCursor !== umpEnfocada ? bloquesTitulares.find((x) => x.id_manzana === umpBajoCursor) : undefined;
      if (!b) return null;
      const n = reemplazosDe(b.id_manzana, bloquesReemplazos).length;
      return (
        <>
          <b>UMP {b.hoja_num ?? "–"}, zona {rotuloZona(String(b.zona))}, manzana {rotuloManzana(String(b.id_manzana), String(b.zona))}</b>
          <span>{fmt(b.viviendas)} viviendas, {n === 1 ? "1 reemplazo" : `${n} reemplazos`}</span>
          <span>Clic para enfocarla</span>
        </>
      );
    }
    if (enManzanas) {
      const m = manzanaBajoCursor && manzanaBajoCursor !== manzanaEnfocada ? manzanaPorId.get(manzanaBajoCursor) : undefined;
      if (!m) return null;
      const distrito = (estado?.territories ?? []).find((t) => t.ubigeo === m.ubigeo)?.distrito;
      return (
        <>
          <b>Zona {rotuloZona(m.zona)}, manzana {rotuloManzana(m.id, m.zona)}</b>
          <span>{distrito ? `${nombreDistrito(distrito)}, ` : ""}{fmt(m.viviendas)} viviendas</span>
          <span>Clic para ver su ficha</span>
        </>
      );
    }
    if (manzanaAdentro) {
      const nse = manzanaAdentro.nse >= 1 && manzanaAdentro.nse <= 5 ? `NSE ${NOMBRE_NSE[manzanaAdentro.nse].toLowerCase()}` : "NSE sin dato";
      return (
        <>
          <b>Zona {rotuloZona(manzanaAdentro.zona)}, manzana {rotuloManzana(manzanaAdentro.id, manzanaAdentro.zona)}</b>
          <span>{fmt(manzanaAdentro.viviendas)} viviendas, {nse}</span>
        </>
      );
    }
    if (!enTerritorio || !distritoBajoCursor || distritoBajoCursor === distritoEnfocado) return null;
    const t = (estado?.territories ?? []).find((x) => x.ubigeo === distritoBajoCursor);
    if (!t) return null;
    return (
      <>
        <b>{nombreDistrito(t.distrito)}</b>
        <span>{enAtlas ? valorDeCapa(capaDistritos, t, areasCiudad.get(t.ubigeo) ?? null) : `${fmt(t.poblacion)} habitantes, ${fmt(t.viviendas)} viviendas, ${fmt(t.manzanas)} manzanas`}</span>
        <span>Clic para abrir el distrito</span>
      </>
    );
  }, [manzanaAdentro, adentro, enTerritorio, distritoBajoCursor, distritoEnfocado, estado, enSeleccion, umpBajoCursor, umpEnfocada, bloquesTitulares, bloquesReemplazos, enManzanas, manzanaBajoCursor, manzanaEnfocada, manzanaPorId, enAtlas, capaDistritos, areasCiudad]);
  // Habitantes por distrito para los rótulos de Territorio (B9), de todo el catálogo.
  const habitantes = useMemo(() => new Map((estado?.territories ?? []).map((t) => [t.ubigeo, t.poblacion])), [estado]);
  const dibujarPantalla = useCallback(
    (ctx: CanvasRenderingContext2D, u: UtilLienzo) => {
      // Mientras llegan los distritos de una ciudad, su círculo sigue en el mapa: sin él el lienzo quedaba en blanco (C2).
      const sinDistritos = (codigo: string | null) => Boolean(codigo) && !contornos.some((c) => ciudadDeUbigeo(c.ubigeo) === codigo);
      if (enTerritorio && adentro) {
        const vecinos = vista.sinCiudad ? vista.vecinosDepartamento.filter((c) => c.ubigeo !== adentro) : contornos.filter((c) => c.ubigeo !== adentro && ciudadDeUbigeo(c.ubigeo) === ciudadDeUbigeo(adentro));
        const hecho = dibujarPantallaDistrito(ctx, u, { capa: capaAdentro, vias: geoAdentro.piezas?.vias ?? [], longitudPorClave: vista.longitudPorClave, vecinos, fuenteCalles: geoAdentro.piezas?.fuenteCalles ?? null, fracciones: vista.fracciones, puntosZona: vista.puntosZona, zonaResaltada: zonaSenalada, tonosZona: vista.tonosZona, rotularZonas: enZonas });
        if (vista.capa === "centros" && centrosAdentro.centros) dibujarCentrosPoblados(ctx, u, centrosAdentro.centros, focoZona?.tipo === "centro" ? focoZona.id : null, [], franjasDistrito(), papelesRurales);
        return hecho;
      }
      if (enAtlas) {
        // Las licencias de los límites (CC BY 3.0 IGO) y del relieve piden citar la fuente donde se ven.
        dibujarAtribucion(ctx, u, ["Límites: IGN vía OCHA, CC BY 3.0 IGO", relieves.length ? FUENTE_RELIEVE : ""].filter(Boolean).join(". "));
        dibujarCiudadesAtlas(ctx, u, atlas, enEstudio, sinDistritos(ciudadEnfocada) ? null : ciudadEnfocada, disenoAtlas);
        // La ciudad enfocada muestra sus distritos con nombre (zoom de ciudad).
        if (ciudadEnfocada) {
          const deCiudad = contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada);
          // La tinta según el relleno sólo vale si el nombre cae dentro de su distrito: en uno partido en pedazos
          // (Moche, Salaverry) cae fuera, sobre el fondo, y ahí va el estilo de siempre.
          const sobreSuRelleno = new Set(deCiudad.filter((c) => distritoEnPunto([c], c.rotulo[0], c.rotulo[1])).map((c) => c.ubigeo));
          dibujarNombresFuera(ctx, u, deCiudad.map((c) => ({ clave: c.ubigeo, nombre: nombreDistrito(c.nombre), x: c.rotulo[0], y: c.rotulo[1] })), [], escalaCiudad ? (clave) => (sobreSuRelleno.has(clave) ? rellenoDistrito(u.colores, escalaCiudad, clave) : null) : undefined);
        }
        return;
      }
      if (enTerritorio && ciudadAbierta && sinDistritos(ciudadAbierta)) {
        dibujarCiudadesAtlas(ctx, u, atlas.filter((c) => c.codigo === ciudadAbierta), enEstudio, null);
        return;
      }
      dibujarNombresDepartamento(ctx, u, nacional.limitesDeNombres(limites), relieves.length ? FUENTE_RELIEVE : "");
      if (nacional.dibujarPantalla(ctx, u)) return;
      // También en Territorio con la ciudad abierta (sin distrito): el atlas y la vista de distrito ya volvieron arriba.
      if (capaMapa === "calles" && conSelectorDeCapa(nav.seccion as SeccionLienzo)) dibujarCallesDeSeccion(ctx, u, callesSeccion);
      if (!enTerritorio && !enPoblacion && !enMuestra) dibujarTitularesPantalla(ctx, u, titularesVisibles, enSeleccion ? umpEnfocada : null, null, enSeleccion ? reemplazosEnfocados : [], capaContraste);
      // La ruta enfocada dice por qué esquina se entra y hacia dónde se camina, como su ficha impresa.
      const mEnfocada = titularEnfocada ? manzanaPorId.get(titularEnfocada.id_manzana) : undefined;
      if (mEnfocada?.anillos[0] && u.camara.s > 0.5) dibujarRecorridoManzana(ctx, u, mEnfocada.anillos[0], titularEnfocada?.esquina_inicio, titularEnfocada?.sentido_recorrido);
      const visibles = enTerritorio ? contornosAbiertos.filter((c) => borrador.includes(c.ubigeo) || confirmados.includes(c.ubigeo)) : contornos.filter((c) => confirmados.includes(c.ubigeo) && nacional.enVista(c.ubigeo));
      // D11 (checklist visual 2/11): primero las fichas del estudio y después los nombres de los demás, que no las pisan.
      let fichas: CajaOcupada[] = [];
      if (u.camara.s < 0.09 || enTerritorio || enPoblacion || enMuestra) {
        fichas = dibujarRotulosDistrito(
          ctx,
          u,
          visibles.map((c) => {
            const enB = borrador.includes(c.ubigeo), conf = confirmados.includes(c.ubigeo);
            const fila = enMuestra ? tamano?.filas.find((f) => f.ubigeo === c.ubigeo) : undefined;
            const detalle = fila ? `${fmt(fila.nUsado)} entrevistas, ${formatoMargen(fila.margen)}` : enTerritorio && enB !== conf ? (enB ? "Se agrega al confirmar" : "Se quita al confirmar") : enPoblacion && matriz.vigente && matriz.porUbigeo[c.ubigeo] ? `${fmt(matriz.porUbigeo[c.ubigeo])} en la población objetivo`
              : enTerritorio && habitantes.get(c.ubigeo) ? `${fmt(habitantes.get(c.ubigeo) ?? 0)} habitantes` : undefined;
            return { ubigeo: c.ubigeo, nombre: nombreDistrito(c.nombre), detalle, x: c.rotulo[0], y: c.rotulo[1], tono: conf ? tonoDistrito(u, confirmados.indexOf(c.ubigeo)) : u.colores.acento };
          }),
        );
      }
      if (enTerritorio) dibujarNombresFuera(ctx, u, contornosAbiertos.filter((c) => !visibles.includes(c)).map((c) => ({ clave: c.ubigeo, nombre: nombreDistrito(c.nombre), x: c.rotulo[0], y: c.rotulo[1] })), fichas);
    },
    [vista.sinCiudad, vista.vecinosDepartamento, capaMapa, callesSeccion, nav.seccion, capaAdentro, vista.capa, centrosAdentro.centros, papelesRurales, focoZona, geoAdentro.piezas, vista.longitudPorClave, vista.fracciones, vista.puntosZona, zonaSenalada, vista.tonosZona, enZonas, titularesVisibles, confirmados, borrador, enTerritorio, enPoblacion, enMuestra, enSeleccion, umpEnfocada, titularEnfocada, manzanaPorId, reemplazosEnfocados, matriz, tamano, habitantes, capaContraste, enAtlas, atlas, enEstudio, disenoAtlas, ciudadEnfocada, ciudadAbierta, contornos, contornosAbiertos, nacional, escalaCiudad, relieves, adentro],
  );

  // B1: la zona de acciones del documento (fase, avisos por revisar, bitácora, Material).
  const navegar = useNavigate();
  // El modo lo fija el estudio, no un click: si la dirección dice otro, se corrige sin perder la sección.
  // D2 (checklist visual 2/11): `?seccion=entrega` es el nombre viejo de `seleccion` y aterrizaba mudo en
  // Territorio; se reescribe a la sección que nombra, sin historial.
  useEffect(() => {
    const vieja = new URLSearchParams(location.search).get("seccion") === "entrega";
    const otroModo = Boolean(modoDelEstudio) && modoDelEstudio !== (nav.modo ?? "ump");
    if (!vieja && !otroModo) return;
    const q = new URLSearchParams(location.search);
    if (vieja) q.set("seccion", "seleccion");
    if (otroModo && modoDelEstudio === "ump") q.delete("modo"); else if (otroModo && modoDelEstudio) q.set("modo", modoDelEstudio);
    if (modoDelEstudio === "cuotas" && q.get("seccion") === "manzanas") q.delete("seccion");
    const s = q.toString();
    navegar(`${location.pathname}${s ? `?${s}` : ""}`, { replace: true });
  }, [modoDelEstudio, nav.modo, location.pathname, location.search, navegar]);
  const porRevisarTotal = [...estados.values()].filter((e) => e === "error" || e === "aviso").length;
  const evitaPiloto = fase === "field" && Boolean(estado?.runs?.pilot) && estado?.runs?.field?.pilot_exclusion_mode !== "ignore";
  const chipsEstado = [
    // P1: la fase se mira y se crea desde la barra (chrome/chipsDeFase.ts).
    ...chipsDeFase({
      fase,
      hayPiloto: Boolean(estado?.runs?.pilot),
      campoConMuestra: Boolean((estado?.active_phase === "field" ? estado?.workspace_outputs : estado?.runs?.field?.workspace_outputs)?.sample?.blocks?.length) || Boolean(estado?.runs?.field?.envio_meta),
      evitaPiloto,
    }).map((c) => ({
      id: c.id,
      label: c.label,
      tone: c.tone,
      detail: c.detail,
      ...(c.accion ? { onSelect: () => void cambiarFase(c.accion!) } : {}),
    })),
    // F11: la muestra del reparto v1 se ve desde cualquier sección, no sólo al fondo de Manzanas.
    ...(muestraV1(salidas?.sample?.alerts)
      // D10 (checklist visual 2/11): los chips dicen estados; la acción ("vuelve a sortear") va en su detalle.
      ? [{ id: "sorteo-v1", label: "Selección con el reparto anterior", tone: "warn" as const, detail: "Se seleccionó con el reparto por zonas anterior y deja manzanas sin probabilidad de salir: selecciona de nuevo en Manzanas.", onSelect: () => navegar(`${location.pathname}?seccion=manzanas`) }]
      : []),
    ...(porRevisarTotal
      ? [{ id: "revisar", label: `${porRevisarTotal} por revisar`, tone: "warn" as const, detail: "UMP con observaciones contra el marco: ábrelas en Selección.", onSelect: () => navegar(`${location.pathname}?seccion=seleccion`) }]
      : []),
  ];
  const barraAngosta = useBarraAngosta();
  const accionesChrome = [
    // Gonzalo, 3/11: la Bitácora sale de la barra; sigue en Selección › Salidas (BitacoraSeccion).
    {
      id: "material",
      label: envio ? (envio.desactualizado ? "Reenviar a Material" : "En Material") : "Enviar a Material",
      // La mochila es el ícono de Material de campo; el verde del botón lo da marco.css.
      icon: Backpack,
      // Maqueta aprobada (lámina 0): "Enviar a Material" es la acción principal de la barra.
      kind: "primary" as const,
      rank: 2 as const,
      disabled: enCuotas ? !confirmados.length : !salidas?.sample,
      title: envio ? (envio.desactualizado ? "La muestra cambió desde el envío: reenvíala" : "La muestra está enviada a Material de campo") : "Envía la muestra a Material de campo, que produce las fichas y el paquete",
      // ADR 0118 F3: abre "Entrega", donde se envía y se enlaza la campaña territorial (en cuotas, la sección misma).
      onSelect: () => (enCuotas ? nav.irA("seccion", "seleccion") : navegar(`${location.pathname}?seccion=seleccion&panel=salidas`)),
    },
  ];
  const seccionActual = nav.secciones.find((s) => s.id === nav.seccion);
  // El cuerpo del panel del distrito cambia con la capa (checklist-panel-distrito-por-capa-2026-11-15, ítem 2).
  const territorioAdentro = adentro ? estado?.territories.find((t) => t.ubigeo === adentro) : undefined;
  const capaDelPanel = vista.capa;
  const viasDelDistrito = !adentro ? null : capaDelPanel === "centros" ? <PanelCentrosPoblados key={adentro} estado={centrosAdentro} ubigeo={vista.sinCiudad?.ubigeo ?? adentro} soloRurales={!vista.sinCiudad} /> : capaDelPanel === "calles" || !territorioAdentro ? (
    <ViasPrincipales key={adentro} grupos={vista.grupos} sinCalles={vista.sinCalles} resaltada={viaResaltada} encuadrada={viaEncuadrada} onResaltar={setViaResaltada} onEncuadrar={(c) => setViaEncuadrada(c === viaEncuadrada ? null : c)} fuente={geoAdentro.piezas?.fuenteCalles ?? null} />
  ) : <PanelDistritoCapa key={adentro} capa={capaDelPanel} territorio={territorioAdentro} manzanas={geoAdentro.piezas?.manzanas ?? null} error={geoAdentro.error} />;
  const chrome = (
    <ModuleCommandBar
      modulo="hojas-ruta"
      className="hojas-ruta-commandbar"
      ariaLabel="Contexto operativo de hojas de ruta"
      densidad={barraAngosta ? "compact" : "normal"}
      contexto={
        // Maqueta aprobada (lámina 0): a la izquierda el estudio y su alcance; lo decidido (N, k, estrato) lo resume
        // el botón "Diseño" y el detalle completo sigue en el `title` del grupo.
        <ChromeIndicatorGroup ariaLabel="Estudio" resumen={estado ? decidido.map((i) => i.detalle).join(", ") : undefined}>
          <ChromeIndicator label="Alcance" detalle={estado ? undefined : "Alcance del estudio"} value={!estado ? <DatoEnEspera fallo={Boolean(errorDeLectura)} /> : alcanceEstudio(atlas.filter((c) => enEstudio.includes(c.codigo)).map((c) => c.nombre), confirmados.length)} prioridad="alta" onClick={() => nav.irA("seccion", "territorio")} />
        </ChromeIndicatorGroup>
      }
      acciones={accionesChrome}
      // Gonzalo, 3/11: los avisos van recogidos en un solo botón.
      herramientas={<><BotonDiseno config={estado?.integrated_config ?? null} n={tamano?.nUsado ?? null} distritos={confirmados.length} compacto={barraAngosta} /><AvisosDeLaBarra chips={chipsEstado} /></>}
      secciones={
        <SectionPillbar
          modulo="hojas-ruta"
          ariaLabel="Secciones de Hojas de ruta"
          seccionActiva={nav.seccion}
          items={nav.secciones.map((s) => ({ id: s.id, label: s.label, href: nav.hrefDe("seccion", s.id), lista: seccionLista(s.id, { distritos: confirmados.length, matriz: matriz.vigente, tamano: Boolean(salidas?.sample_size_preview), sorteo: Boolean(salidas?.sample), enviado: Boolean(envio && !envio.desactualizado) }) }))}
        />
      }
    />
  );

  return (
    <PageFrame className="hojas-ruta-frame hr-mapa-frame" bodyMode="fill" scrollOwner="panels" layout="canvas" density="compact" headerMode="sr-only" title="Hojas de ruta" chrome={chrome}>
      <span hidden data-audit-ready={error || (estado && !esperaFoco && !esperaGeometrias && !regionesCargando.length && !cargandoMarco && !vista.esperando) ? "hojas-ruta" : "false"} data-audit-stage={nav.seccion ?? ""} data-audit-navigation="lienzo-v1" />
      <div className="hr-mapa" data-qa-geometry-group="hojas-ruta/banco" data-qa-geometry-contract="intrinsic">
        {/* key por sección: cada una empieza arriba; el scroll de otra no se hereda (B25). */}
        <section key={nav.seccion ?? "territorio"} className="hr-mapa-estructura" aria-label="Distritos del estudio">
          {enAtlas && estado ? (
            <AtlasEstructura ciudades={atlas} diseno={disenoAtlas} enEstudio={enEstudio} confirmados={confirmados} enfocada={ciudadEnfocada} departamento={departamentoEnfocado} onEnfocar={setCiudadEnfocada} onAbrir={(c) => setFoco(c)} onTodoPeru={() => { setCiudadEnfocada(null); setDepartamentoEnfocado(null); }} />
          ) : enTerritorio && estado && ciudadAbierta ? (
            <>
              {atlas.find((c) => c.codigo === ciudadAbierta) ? <CiudadCabecera ciudad={atlas.find((c) => c.codigo === ciudadAbierta)!} onVolver={() => { setCiudadEnfocada(ciudadAbierta); setFoco(FOCO_ATLAS); }} /> : null}
              <TerritorioEstructura territorios={estado.territories.filter((t) => ciudadDeUbigeo(t.ubigeo) === ciudadAbierta)} confirmados={confirmados} zonas={ciudadAbierta === LIMA ? zonas : []} bloqueado={bloqueado} />
            </>
          ) : enSeleccion && estado ? (
            <SeleccionEstructura grupos={grupos} reemplazos={bloquesReemplazos} total={bloquesTitulares.length} observadas={[...estados.values()].filter((e) => e === "error" || e === "aviso").length} confirmados={confirmados} />
          ) : enManzanas && estado ? (
            <ManzanasEstructura muestra={salidas?.sample ?? null} historial={estado.ui_state?.route_history ?? []} territorios={confirmados} nFinal={salidas?.sample?.total_entrevistas ?? null} cobertura={marcoDeclarado ? vistaMarco?.por_distrito ?? [] : []} bloqueado={bloqueado} guardando={guardando} onUsar={usarRuteo} onQuitar={(h) => void quitarRuteo(h)} usado={ruteoUsado} nsePorDistrito={nseTitulares} />
          ) : enMuestra && configMuestra && tamano ? (
            <MuestraEstructura config={configMuestra} resultado={tamano} bloqueado={bloqueado} estratoServidor={estratoServidor} />
          ) : enPoblacion && estado ? (
            <PoblacionLectura rangos={rangosVista} matriz={matriz} orden={confirmados} declaracion={enCuotas ? normalizarDeclaracionCuotas(estado.integrated_config.dimensiones_cuota) : null} />
          ) : (
          <>
          <header className="hr-mapa-cab">
            <h2>{seccionActual?.label ?? "Hojas de ruta"}</h2>
            {estado ? <small>{confirmados.length ? `${confirmados.length} distrito${confirmados.length === 1 ? "" : "s"}` : "Sin distritos confirmados"}</small> : null}
          </header>
          <ul className="hr-mapa-lista">
            {territorios.map((t) => (
              <li key={t.ubigeo}>
                <strong>{nombreDistrito(t.distrito)}</strong>
                <small>
                  {fmt(t.poblacion)} habitantes, {fmt(t.manzanas)} manzanas
                  {/* Un distrito sin geometría (sinGeometria) decía "cargando el mapa…" para siempre. */}
                  {geometrias[t.ubigeo] ? "" : sinGeometria.has(t.ubigeo) ? ", sin mapa de manzanas" : ", cargando el mapa…"}
                </small>
              </li>
            ))}
            {!territorios.length ? (
              <li>
                {errorDeLectura ? <ErrorBlock variante="enmarcado" label="No se pudo leer el estudio" detail={errorDeLectura} acciones={<PulsoButton variant="secondary" size="sm" onClick={reintentarLectura}>Reintentar</PulsoButton>} />
                  : estado ? <EstadoVacio icono={<Inbox size={16} />} titulo="Todavía no hay distritos" descripcion="Confírmalos en Territorio." />
                  : <LoadingBlock variant="inline" label="Leyendo el estudio" />}
              </li>
            ) : null}
          </ul>
          </>
          )}
        </section>
        <LienzoMapa
          className="hr-mapa-lienzo"
          ariaLabel="Mapa del territorio del estudio"
          miga={enAtlas ? <MigaAtlas total={atlas.length} departamento={departamentoEnfocado} ciudad={atlas.find((c) => c.codigo === ciudadEnfocada) ?? null} distritos={contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada).length} cargando={regionesCargando.length > 0} fallo={regionesFallidas.length > 0} onReintentar={reintentarRegiones} distrito={distritoAtlas ? nombreDistrito(distritoAtlas.nombre) : null} adentro={Boolean(adentro)} cargandoManzanas={geoAdentro.cargando} onCiudad={() => setDistritoEnfocado(null)} enEstudio={Boolean(ciudadEnfocada && enEstudio.includes(ciudadEnfocada))} onPeru={() => { setCiudadEnfocada(null); setDepartamentoEnfocado(null); }} onDepartamento={(d) => { setCiudadEnfocada(null); setDepartamentoEnfocado(d); }} sinCiudad={vista.contorno ? vista.sinCiudad : null} /> : enTerritorio && ciudadAbierta && vista.contorno ? <><button type="button" className="hr-miga-nivel" onClick={() => setDistritoEnfocado(null)}>{atlas.find((c) => c.codigo === ciudadAbierta)?.nombre}</button> › <b>{nombreDistrito(vista.contorno.nombre)}</b>{geoAdentro.cargando ? <span className="hr-lienzo-miga-ayuda">(cargando sus calles)</span> : null}</> : enTerritorio && ciudadAbierta ? <><b>{atlas.find((c) => c.codigo === ciudadAbierta)?.nombre}</b>{regionesCargando.length ? "(cargando su mapa…)" : <span className="hr-lienzo-miga-ayuda">(clic en un distrito para abrirlo)</span>}</> : nacional.miga ? <>{nacional.miga}{regionesCargando.length && nacional.nivel?.nivel !== "nacional" ? <span className="hr-lienzo-miga-ayuda">(cargando sus distritos…)</span> : null}</> : !estado ? null : migaLienzo(nav.seccion as SeccionLienzo, confirmados.length, titularEnfocada ? { distrito: nombreDistrito(titularEnfocada.distrito), ump: codigoDeUmp(titularEnfocada) } : null, atlas.filter((c) => enEstudio.includes(c.codigo)).map((c) => c.nombre))}
          leyenda={adentro ? leyendaDistrito({ conMuestraRural: papelesRurales.size > 0, capa: vista.capa, capaLienzo: capaAdentro, sinCalles: vista.sinCalles, rangos: (vista.grupos ?? []).filter((g) => g.vias.length).map((g) => g.rango) }) : escalaCiudad ? leyendaCapaDistritos(escalaCiudad) : enAtlas && ciudadEnfocada ? <><span className="hr-atlas-punto" data-forma="distrito" aria-hidden="true" /> Distrito <span className="hr-atlas-punto" data-forma="distrito" data-en-estudio aria-hidden="true" /> En el estudio</> : enAtlas ? <LeyendaAtlas diseno={disenoAtlas} /> : nacional.nivel?.nivel === "nacional" ? <><span className="hr-atlas-punto" data-en-estudio aria-hidden="true" /> Ciudad del estudio</> : leyendaLienzo(nav.seccion as SeccionLienzo, { zonasCortas: zonasCortas.size > 0, areas: (configSorteo?.marco_elegible?.areas_excluidas ?? []).length > 0, capa: capaMapa })}
          // Con una capa por distrito, las manzanas de los confirmados tapaban el color de su distrito.
          distritos={adentro ? (geoAdentro.piezas ? [geoAdentro.piezas] : []) : enPoblacion || enMuestra || escalaCiudad ? [] : distritos}
          capa={adentro ? capaAdentro : conSelectorDeCapa(nav.seccion as SeccionLienzo) ? capaMapa : "manzanas"}
          colorManzana={adentro && enZonas ? tinteZona : undefined}
          anclaZoom={centroEnfocado}
          // Con una ciudad abierta, la ciudad; si no, el Perú: alejarse se detiene apenas pasado su encuadre (H4, H13).
          limiteCamara={enTerritorio && cajaTerritorio && (ciudadAbierta || ciudadEnfocada) ? { caja: cajaTerritorio } : limites.pais[0] ? { caja: limites.pais[0].caja } : null}
          controles={adentro ? <SelectorCapaDentro capa={vista.capa} onCapa={setCapaDentro} sinManzanas={Boolean(vista.sinCiudad)} /> : enAtlas && ciudadEnfocada ? <SelectorCapaDistritos capa={capaDistritos} onCapa={setCapaDistritos} /> : !enAtlas && nacional.nivel?.nivel !== "nacional" && conSelectorDeCapa(nav.seccion as SeccionLienzo) ? <SelectorCapa capa={capaMapa} onCapa={setCapaMapa} /> : undefined}
          encuadreObjetivo={!estado ? null : enTerritorio && vista.contorno ? (vista.cajaVia ? { caja: vista.cajaVia, pad: 0.18, franjas: franjasDistrito(), clave: `territorio:via:${viaEncuadrada}`, animar: true } : vista.cajaFoco ? { caja: vista.cajaFoco, pad: 0.2, franjas: franjasDistrito(), clave: `territorio:${vista.claveFoco}`, animar: true } : { caja: vista.contorno.caja, pad: 0.06, franjas: franjasDistrito(), clave: `territorio:distrito:${vista.contorno.ubigeo}`, animar: true }) : enTerritorio && cajaTerritorio ? { caja: cajaTerritorio, pad: enAtlas ? 0.04 : 0.08, tapadoAbajo: enAtlas ? 0.07 : 0, clave: `territorio:${ciudadAbierta ?? `pe:${departamentoEnfocado ?? ""}:${ciudadEnfocada ?? ""}`}:${(ciudadAbierta || ciudadEnfocada) && regionesCargando.length ? "silueta" : "distritos"}`, animar: true } : cajaEnfocada ? { caja: cajaEnfocada, pad: 2.2, clave: `ump:${umpEnfocada ?? `mz:${manzanaEnfocada ?? ""}`}:${cajon ? "cajon" : "libre"}`, animar: true, tapadoAbajo: cajon ? 0.5 : 0 } : nacional.encuadre ? (cajon && nav.seccion === "seleccion" ? { ...nacional.encuadre, clave: `${nacional.encuadre.clave}:cajon`, tapadoAbajo: 0.5 } : nacional.encuadre) : (caja ? { caja, pad: 0.08, clave: `${nav.seccion}:${confirmados.join(",") || "lima"}:${contornosConfirmados}`, animar: false } : null)}
          ficha={adentro && capaAdentro === "calles" && vista.sinCalles ? null : nacional.ficha}
          dibujarFondo={dibujarFondo}
          dibujarMundo={dibujarMundo}
          dibujarPantalla={dibujarPantalla}
          alClic={
            enManzanas && dibujoArea
              ? (punto, u) => {
                  // Un clic cerca del primer vértice no agrega otro: el área ya cerró y espera su motivo.
                  if (!cierraEnPrimero(dibujoArea, punto, 12 / u.camara.s)) setDibujoArea([...dibujoArea, punto]);
                }
              : nacional.alClic
              ? nacional.alClic
              : enSeleccion
              ? ([x, y]) => {
                  const m = manzanaEnPunto(titulares.map((t) => t.manzana), x, y);
                  if (m) {
                    setManzanaEnfocada(null);
                    setUmpEnfocada(m.id === umpEnfocada ? null : m.id);
                    return;
                  }
                  // Fuera de una titular: la ficha de esa manzana, cualquiera (paridad §7).
                  const otra = manzanaEnPunto([...manzanaPorId.values()], x, y);
                  setManzanaEnfocada(otra && otra.id !== manzanaEnfocada ? otra.id : null);
                }
              : enManzanas
              ? ([x, y]) => {
                  const m = manzanaEnPunto([...manzanaPorId.values()], x, y);
                  setManzanaEnfocada(m && m.id !== manzanaEnfocada ? m.id : null);
                }
              : enAtlas
              ? ([x, y], u) => {
                  // Con una ciudad abierta, el clic en uno de sus distritos abre su ficha y la ciudad sigue abierta.
                  const enCiudad = ciudadEnfocada ? distritoEnPunto(contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === ciudadEnfocada), x, y) : null;
                  if (enCiudad) {
                    // Otro clic en el mismo distrito no lo suelta (se vuelve con "Volver a la ciudad", Escape o la miga);
                    // el vecino se abre al mismo nivel, con sus calles (H22).
                    if (enCiudad.ubigeo !== distritoEnfocado) setDistritoEnfocado(enCiudad.ubigeo);
                    return;
                  }
                  // Fuera de sus distritos (el mar, el vacío) la ciudad sigue abierta: de ella se sale con la miga o
                  // "Todo el Perú", no con un clic suelto (revisión del 7 nov 2026). Sólo se cierra la ficha.
                  if (ciudadEnfocada) {
                    setDistritoEnfocado(null);
                    return;
                  }
                  // El mapa informa: un clic abre la tarjeta de la ciudad en el inspector.
                  const [px, py] = u.aPantalla(x, y);
                  const c = ciudadEnPantalla(u, atlas, px, py);
                  if (c) {
                    setCiudadEnfocada(c.codigo !== ciudadEnfocada ? c.codigo : null);
                    return;
                  }
                  // Fuera de una ciudad: el departamento bajo el clic (zoom a sus ciudades); fuera del país, todo el Perú.
                  const d = departamentoEnPunto(limitesALaEscala(niveles, u.camara.s).departamentos, x, y);
                  setCiudadEnfocada(null);
                  setDepartamentoEnfocado(d && d.nombre !== departamentoEnfocado ? d.nombre : null);
                }
              : enTerritorio
              ? ([x, y]) => {
                  // Clic = ver su ficha, no elegirlo: elegir es con los interruptores.
                  const d = distritoEnPunto(contornosAbiertos, x, y);
                  // Dentro del distrito abierto, un clic sobre sus calles no lo cierra: se sale con Escape o la miga.
                  if (!d) setDistritoEnfocado(null);
                  else if (d.ubigeo !== distritoEnfocado) setDistritoEnfocado(d.ubigeo);
                }
              : undefined
          }
          alMover={
            enTerritorio && ciudadAbierta && !adentro
              ? (punto) => setDistritoBajoCursor(punto ? distritoEnPunto(contornosAbiertos, punto[0], punto[1])?.ubigeo ?? null : null)
              : (enAtlas && ciudadEnfocada) || (enTerritorio && adentro)
              ? // En el atlas, el distrito bajo el cursor dice su valor en la capa que se ve (H19).
                // Dentro de un distrito, sobre sus manzanas el cursor dice la manzana; fuera, el vecino.
                (punto) => {
                  const m = punto && adentro && geoAdentro.piezas ? manzanaEnPunto(geoAdentro.piezas.manzanas, punto[0], punto[1]) : null;
                  setManzanaBajoCursor(m?.id ?? null);
                  setDistritoBajoCursor(punto && !m ? distritoEnPunto(contornos.filter((c) => ciudadDeUbigeo(c.ubigeo) === (ciudadAbierta ?? ciudadEnfocada)), punto[0], punto[1])?.ubigeo ?? null : null);
                }
              : enSeleccion
              ? (punto) => setUmpBajoCursor(punto ? manzanaEnPunto(titulares.map((t) => t.manzana), punto[0], punto[1])?.id ?? null : null)
              : enManzanas && !dibujoArea
              ? (punto) => setManzanaBajoCursor(punto ? manzanaEnPunto(todasLasManzanas, punto[0], punto[1])?.id ?? null : null)
              : undefined
          }
          rotuloCursor={rotuloDelCursor}
        />
        {enSeleccion && estado ? <SeleccionCajon titulares={bloquesTitulares} reemplazos={bloquesReemplazos} cuotas={cuotas} nseDe={nseDeBloque} /> : null}
        {enMuestra && estado ? <MuestraCajon cuotas={cuotas} calculando={guardando} onCalcular={salidas?.sample_size_preview && !bloqueado ? () => void calcularCuotas() : undefined} modoCuotas={enCuotas} fase={fase} version={estado.integrated_config} /> : null}
        {enPoblacion && estado ? <PoblacionCajon matriz={matriz} rangos={rangosConfig} sexo={estado.integrated_config.subquota_var !== "ninguna"} zonas={zonas} config={estado.integrated_config} /> : null}
        <section className="hr-mapa-inspector" aria-label={enTerritorio ? "Territorio" : "Lo decidido"}>
          {(enSeleccion && !titularEnfocada) || enManzanas ? (manzanaFicha ? (
            <FichaManzana
              manzana={manzanaFicha}
              distrito={territorios.find((t) => t.ubigeo === manzanaFicha.ubigeo)?.distrito ?? ""}
              vecinas={distritos.find((d) => d.ubigeo === manzanaFicha.ubigeo)?.manzanas ?? []}
              vias={distritos.find((d) => d.ubigeo === manzanaFicha.ubigeo)?.vias ?? []}
              enMuestra={papelEnMuestra}
              minimo={estado?.integrated_config.marco_elegible?.declarado ? estado.integrated_config.marco_elegible.minimo_viviendas ?? 0 : null}
              onCerrar={() => setManzanaEnfocada(null)}
            />
          ) : null) : null}
          {manzanaFicha && ((enSeleccion && !titularEnfocada) || enManzanas) ? null : enSeleccion && estado ? (
            <SeleccionInspector
              cuotas={salidas?.quota ?? salidas?.sample?.quota ?? null}
              enviada={Boolean(envio)}
              rutasPorRevisar={porRevisarTotal}
              minimoMarco={estado?.integrated_config.marco_elegible?.declarado ? estado.integrated_config.marco_elegible.minimo_viviendas ?? 0 : null}
              nseDe={nseDeBloque}
              grupos={grupos}
              manzanasDe={(u) => distritos.find((d) => d.ubigeo === u)?.manzanas ?? []}
              viasDe={(u) => distritos.find((d) => d.ubigeo === u)?.vias ?? []}
              titular={titularEnfocada}
              estado={titularEnfocada ? estados.get(titularEnfocada.id_manzana) ?? "ok" : "ok"}
              reemplazos={bloquesReemplazos}
              revision={revision}
              totales={{ titulares: bloquesTitulares.length, reemplazos: bloquesReemplazos.length, entrevistas: salidas?.sample?.total_entrevistas ?? 0 }}
              onVecina={(paso) => setUmpEnfocada(vecina(grupos, umpEnfocada, paso))}
              salidas={<SalidasPanel salidas={salidas} envio={envio} onCambio={releerEstado} fase={fase} />}
            />
          ) : enEntregaCuotas && estado ? (
            <EntregaCuotas envio={envio} distritos={confirmados.length} nObjetivo={estado.integrated_config.n_objetivo || null} fase={fase} onCambio={releerEstado} version={estado.integrated_config} />
          ) : enManzanas && estado && configSorteo ? (
            <ManzanasInspector
              guardada={estado.integrated_config}
              config={configSorteo}
              muestra={salidas?.sample ?? null}
              viviendas={territorios.reduce((a, t) => a + t.viviendas, 0)}
              manzanas={territorios.reduce((a, t) => a + t.manzanas, 0)}
              listoParaSortear={Boolean(salidas?.sample_size_preview) && confirmados.length > 0}
              parecido={<ParecidoAlMarco marco={perfilNseMarco} muestra={perfilNseMuestra} causaV1={Boolean(muestraV1(salidas?.sample?.alerts))} />}
              conPiloto={fase === "field" && Boolean(estado?.runs?.pilot)}
              bloqueado={bloqueado}
              guardando={guardando}
              enviada={envio ? { enviadoEl: envio.enviado_at } : null}
              sorteando={sorteoDesde !== null ? { desde: sorteoDesde, distritos: configSorteo.territorios.length } : null}
              onSortear={() => void sortear(configSorteo)}
            />
          ) : enMuestra && configMuestra && tamano ? (
            <MuestraInspector config={configMuestra} resultado={tamano} bloqueado={bloqueado} guardando={guardando} hayMuestra={Boolean(salidas?.quota || salidas?.sample)} hayTamano={Boolean(salidas?.sample_size_preview)} avisosServidor={salidas?.sample_size_preview?.alerts ?? []} margenPara={entradaTamano ? (n) => margenTotalParaN(entradaTamano, n) : undefined} territorios={territorios} estratoServidor={estratoServidor} onGuardar={() => void guardarMuestra()} />
          ) : enPoblacion && estado ? (
            <PoblacionInspector
              config={estado.integrated_config}
              rangosConfig={rangosConfig}
              matriz={matriz}
              poblacionDistritos={territorios.reduce((a, t) => a + t.poblacion, 0)}
              bloqueado={bloqueado}
              guardando={guardando}
              hayMuestra={Boolean(salidas?.sample_size_preview || salidas?.sample)}
              avisos={salidas?.population?.alerts}
              onGuardarYCalcular={(c) => void guardarYCalcularPoblacion(c)}
              onGuardarCaracter={(c) => void guardarCaracterCuotas(c)}
            />
          ) : enAtlas && estado ? (
            <AtlasInspector
              ciudad={atlas.find((c) => c.codigo === ciudadEnfocada) ?? null}
              enEstudio={Boolean(ciudadEnfocada && enEstudio.includes(ciudadEnfocada))}
              elegidos={confirmados.filter((u) => ciudadDeUbigeo(u) === ciudadEnfocada).length}
              totalCiudades={atlas.length}
              ciudades={atlas}
              ciudadesEnEstudio={enEstudio}
              onEnfocar={setCiudadEnfocada}
              bloqueado={bloqueado}
              guardando={guardando}
              onAgregar={(c) => void cambiarCiudades(c, true)}
              onAbrir={(c) => setFoco(c)}
              onQuitar={(c) => void cambiarCiudades(c, false)}
              distrito={(() => {
                const t = distritoAtlas ? estado.territories.find((x) => x.ubigeo === distritoAtlas.ubigeo) : undefined;
                return t ? { territorio: t, areaKm2: areasCiudad.get(t.ubigeo) ?? null, enEstudio: confirmados.includes(t.ubigeo) } : null;
              })()}
              sinCiudad={vista.contorno ? vista.sinCiudad : null}
              vias={viasDelDistrito}
              onVolverCiudad={() => setDistritoEnfocado(null)}
            />
          ) : enTerritorio && estado ? (
            <TerritorioInspector vias={viasDelDistrito} territorios={estado.territories} confirmados={confirmados} bloqueado={bloqueado} guardando={guardando} onConfirmar={(u) => void confirmarTerritorio(u)} viviendasPorNse={viviendasPorNse} marcoMeta={estado.frame_meta} ciudad={ciudadAbierta ? (() => { const c = atlas.find((x) => x.codigo === ciudadAbierta); return c ? { nombre: c.nombre, ubigeos: c.ubigeos } : null; })() : null} />
          ) : (
            <>
              <header className="hr-mapa-cab">
                <h2>Lo decidido</h2>
              </header>
              <dl className="hr-mapa-filas">
                {decidido.map((i) => (
                  <div key={i.id}>
                    <dt>{i.label}</dt>
                    <dd>{estado ? i.value : <DatoEnEspera fallo={Boolean(errorDeLectura)} />}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>
      </div>
      <AjustesDisenoHost config={estado?.integrated_config ?? null} configMuestra={configMuestra ?? null} fase={fase} tamano={tamano} margenPara={entradaTamano ? (n) => margenTotalParaN(entradaTamano, n) : undefined} bloqueado={bloqueado} guardando={guardando} territorios={territorios} estratoServidor={estratoServidor} onAplicarMuestra={() => void guardarMuestra()} rangosConfig={rangosConfig} matriz={matriz} onGuardarYCalcularPoblacion={(c) => void guardarYCalcularPoblacion(c)} onGuardarCaracter={(c) => void guardarCaracterCuotas(c)} configSorteo={configSorteo ?? null} listoParaSortear={Boolean(Boolean(salidas?.sample_size_preview) && confirmados.length > 0)} viviendas={territorios.reduce((a, t) => a + t.viviendas, 0)} manzanas={territorios.reduce((a, t) => a + t.manzanas, 0)} reglaPiloto={fase === "field" && estado?.runs?.pilot ? (                   <ReglaPiloto                     modo={estado.runs.field?.pilot_exclusion_mode ?? "exclude_titulars"}                     titularesPiloto={estado.runs.pilot.workspace_outputs?.sample?.blocks?.length ?? 0}                     excluidasEnLaMuestra={salidas?.sample ? (salidas.sample.config?.excluded_titular_ids?.length ?? 0) : null}                     deshabilitado={bloqueado || guardando}                     onCambiar={(modo: HojasRutaPilotExclusionMode) => void cambiarReglaPiloto(modo)}                   />                 ) : null} hayTamano={Boolean(salidas?.sample_size_preview)} hayCuotasOSorteo={Boolean(salidas?.quota || salidas?.sample)} modoCuotas={enCuotas} onDimensionesGuardadas={releerEstado} marcoElegible={configSorteo ? <MarcoElegiblePanel                   marco={configSorteo.marco_elegible}                   vista={vistaMarco}                   cargando={cargandoMarco}                   deshabilitado={bloqueado || guardando}                   onCambiar={(me) => setSorteoBorrador({ ...sorteoBorrador, marco_elegible: me })}                   ruta={configSorteo.entrevistas_por_manzana}                   metodo={configSorteo.sampling_method}                 /> : null} />
    </PageFrame>
  );
}
