// Panel «Conectar fuente» — el guion del modo, no un formulario de tres pasos.
//
// §4.3 de `docs/plan-fuentes-legibles-2026-07.md`. El ANTES no era un flujo:
// eran tres formularios repartidos por pestaña (`+ Agregar SurveyMonkey`,
// `Seleccionar encuesta Kobo`, y un campo `SPREADSHEET` suelto en otra), cada
// uno con sus propios botones y sin decir en qué orden se usaban ni qué quedó
// guardado (N1–N5).
//
// La primera versión unificada arregló eso y dejó otro defecto: preguntaba
// **el servicio** —Google Sheets / Kobo / SurveyMonkey— antes que nada, igual
// para todos los estudios. Medido en `acnur_pdm`: un estudio telefónico, que
// lee su padrón de Sheets y sus efectivas de Kobo, recibía SurveyMonkey como
// tercera opción de igual peso, y «Universo» preseleccionado sin decir que lo
// que faltaba era el barrido. El panel no sabía en qué modo estaba.
//
// Ahora manda el guion del modo (`guionDeConexion.ts`): a la izquierda las
// piezas que ese tipo de monitoreo necesita, en el orden en que dependen una de
// otra y con su estado real; a la derecha el trabajo sobre la pieza elegida. El
// servicio sólo se pregunta donde hay una decisión —las respuestas de
// acreditación pueden venir de SurveyMonkey o de Kobo—; una hoja de barrido es
// una hoja de cálculo y no hay nada que elegir.
//
// El paso de verificación no se salta nunca. Guardar sin haber leído es
// exactamente cómo se llega a una fuente conectada que no trae filas y que
// nadie mira hasta que el avance sale en cero.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { direccionParaArmarControl } from "./abrirConectarFuente";
import { CatalogoDeEncuestas } from "./CatalogoDeEncuestas";
import { desdeKobo, desdeSurveyMonkey } from "./modeloDeCatalogo";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Layers3,
  UploadCloud,
  Loader2,
  PhoneCall,
  ListChecks,
  NotepadText,
  RefreshCw,
  Search,
  Table2,
} from "../../../vendor/lucide-react";
import type { LucideIcon } from "../../../vendor/lucide-react";
import type {
  MonitoreoActorUnit,
  MonitoreoKoboAssetItem,
  MonitoreoSheetsInspectResult,
  MonitoreoSource,
  MonitoreoState,
  MonitoreoTerritorialPhase,
} from "../../../api/client";
import {
  apiMonitoreoKoboAssets,
  apiMonitoreoSheetsInspect,
  apiMonitoreoSheetsSource,
  apiMonitoreoSource,
  apiMonitoreoTerritorialOccurrencesConfig,
  apiMonitoreoTerritorialSource,
} from "../../../api/client";
import { apiPublicarEnKobo, type FormularioDelEstudio } from "../../../api/formulariosConexion";
import { useFormulariosDelEstudio } from "../../formulariosConexion/useFormulariosDelEstudio";
import { apiSurveyMonkeyMultibaseListSurveys } from "../../../api/surveymonkey";
import { apiConnectionsList } from "../../../api/multiIntegrado";
import { KOBO_SERVIDOR_PUBLICO, cuentaKoboConectada, perfilKoboActivo, servidorKoboActivo } from "./servidorKobo";
import { CuentaDeKobo } from "./CuentaDeKobo";
import { LecturaDeKobo, type LecturaDeFormularioKobo } from "./LecturaDeKobo";
import { CierreDelGuion } from "./CierreDelGuion";
import { PulsoButton } from "../../../components/PulsoButton";
import { pedirConfirmacion } from "../../../components/ConfirmarAccion";
import { pedirActualizar } from "../sync/pedirActualizar";
import { SelectorDeActor } from "./SelectorDeActor";
import {
  admiteDireccionPegada,
  leerDireccion,
} from "./direccionDeFuente";
import type { ServicioDeFuente } from "./direccionDeFuente";
import { ROTULO_DEL_ESTADO, guionConEstado, piezaPorLaQueSeguir, piezaSiguienteTrasConectar } from "./guionDeConexion";
import { BasesPorPublico, IconoDelEstado } from "./BasesPorPublico";
import type { PapelDeFuente, PiezaConEstado } from "./guionDeConexion";
import { actorQueContradiceElNombre, contar } from "./vocabulario";
import { enumerar } from "../../../lib/enumerar";
import { conflictoDeCardinalidad } from "./rosterDeActores";
import { BotonCerrar } from "../../../components/BotonCerrar";
import { PasosDeDialogo, estadosPorIndice } from "../../../components/PasosDeDialogo";
import { camposEnFrase } from "../../formulariosConexion/nombresDeFamilia";
import "./conectarFuente.css";

const SM_API = "https://api.surveymonkey.com/v3";
// El servidor de Kobo NO es una constante del wizard: sale del perfil de
// conexión activo. Ver servidorKobo.ts.
const KOBO_POR_DEFECTO = KOBO_SERVIDOR_PUBLICO;

const NOMBRE_DE_SERVICIO: Record<ServicioDeFuente, string> = {
  google_sheets: "Google Sheets",
  kobo: "Kobo",
  surveymonkey: "SurveyMonkey",
};

const ICONO_DE_SERVICIO: Record<ServicioDeFuente, LucideIcon> = {
  google_sheets: Table2,
  kobo: ListChecks,
  surveymonkey: NotepadText,
};

const ICONO_DE_PAPEL: Record<PapelDeFuente, LucideIcon> = {
  universo: Layers3,
  barrido: PhoneCall,
  respuestas: ListChecks,
  supervision: ClipboardCheck,
  control: ClipboardCheck,
};

/** `listo`: todas las piezas obligatorias conectadas; el panel dice qué sigue en vez de cerrarse solo. */
type Paso = "pieza" | "cual" | "verificar" | "listo";

/**
 * Los pasos que esta pieza necesita de verdad.
 *
 * El paso «qué» sólo existe si hay algo que decidir: el proveedor cuando la
 * pieza admite más de uno, o el actor cuando el estudio la reparte. Una hoja de
 * barrido en telefónico no tiene ninguna de las dos cosas, y ese paso quedaba
 * como una pantalla que repetía el nombre de la pieza —ya presente en el guion
 * de la izquierda y en la cabecera— y pedía pulsar «Continuar» para nada.
 */
function pasosDeLaPieza(pieza: PiezaConEstado | null): Paso[] {
  const decide = Boolean(pieza && (pieza.servicios.length > 1 || pieza.porActor));
  return decide ? ["pieza", "cual", "verificar"] : ["cual", "verificar"];
}

/** Qué se está haciendo con la pieza, dicho en concreto y sin repetir su nombre. */
const ROTULO_DEL_PASO: Record<Paso, string> = {
  pieza: "Qué vas a conectar",
  cual: "De dónde sale",
  verificar: "Qué se leyó",
  listo: "Listo",
};

/** El mensaje de un error sin el código del final (el punto medio y E_CODIGO), que es para el registro y no para quien conecta. */
function sinCodigo(mensaje: string) {
  return mensaje.replace(/\s\u00B7\s[A-Z0-9_]+$/, "");
}

type Eleccion =
  | { servicio: "google_sheets"; spreadsheetId: string }
  | { servicio: "kobo"; baseUrl: string; assetUid: string; nombre: string }
  | { servicio: "surveymonkey"; surveyId: string; nombre: string };

type Lectura =
  | { tipo: "sheets"; inspeccion: MonitoreoSheetsInspectResult; hoja: string }
  | { tipo: "encuesta"; nombre: string; detalle: string; kobo?: LecturaDeFormularioKobo };

/**
 * La dirección de una fuente ya guardada, en la forma que el panel sabe leer.
 *
 * Cambiar una conexión empieza por ver la que hay: un campo vacío obliga a
 * recordar de memoria a qué hoja apuntaba el estudio, que es justo lo que
 * nadie recuerda. Sheets acepta el identificador suelto; Kobo necesita la URL
 * completa, así que se reconstruye desde el servidor y el uid guardados.
 */
function direccionGuardadaDe(source: MonitoreoSource | null | undefined): string {
  if (!source) return "";
  if (source.kind === "google_sheets") return source.sheet_binding?.spreadsheet_id ?? "";
  if (source.kind === "kobo" && source.base_url && source.asset_uid) {
    return `${source.base_url.replace(/\/+$/, "")}/#/forms/${source.asset_uid}`;
  }
  return "";
}

function servicioDe(source: MonitoreoSource | null | undefined): ServicioDeFuente | null {
  if (!source) return null;
  if (source.kind === "google_sheets" || source.kind === "kobo" || source.kind === "surveymonkey") {
    return source.kind;
  }
  return null;
}

export function ConectarFuente({
  sources,
  familia,
  actoresSugeridos,
  papelInicial,
  fuenteAEditar,
  elenco = [],
  renderCanal,
  onCerrar,
  onStateChange,
  fase,
}: {
  sources: MonitoreoSource[];
  /** Familia del perfil de monitoreo; decide el guion. */
  familia?: string;
  actoresSugeridos: string[];
  papelInicial?: PapelDeFuente;
  /**
   * La fuente que se viene a cambiar, si el panel se abrió desde su tarjeta.
   *
   * Con ella el panel deja de ser un alta: arranca en la pieza que le
   * corresponde, con su dirección delante, y al guardar actualiza esa misma
   * fuente en vez de registrar una segunda apuntando al mismo sitio.
   */
  fuenteAEditar?: MonitoreoSource | null;
  /**
   * El elenco declarado, para comprobar la cardinalidad antes de pedir nada.
   * El servidor la vuelve a comprobar y tiene la última palabra.
   */
  elenco?: MonitoreoActorUnit[];
  /**
   * El selector de canal de la encuesta, inyectado por el perfil.
   *
   * El vocabulario de canales es de acreditación y este panel lo comparten
   * todas las familias, así que el control llega como render prop en vez de
   * importar UI de un perfil concreto.
   */
  renderCanal?: (value: string, onChange: (value: string) => void) => ReactNode;
  onCerrar: () => void;
  onStateChange?: (state: MonitoreoState) => void;
  /**
   * Territorial: la fase (piloto o campo) a la que se conecta el formulario de campo. El modo lee una fuente
   * por fase (`/api/monitoreo/territorial/source`).
   */
  fase?: MonitoreoTerritorialPhase;
}) {
  const { guion, piezas } = useMemo(() => guionConEstado(familia, sources, elenco), [familia, sources, elenco]);
  const sugerida = useMemo(() => piezaPorLaQueSeguir(piezas), [piezas]);

  // Editar manda sobre el guion: quien abrió la tarjeta de una hoja concreta ya
  // dijo qué viene a tocar, y proponerle «sigue por el barrido» sería contestar
  // otra pregunta.
  const editando = fuenteAEditar ?? null;

  const location = useLocation();
  const [papel, setPapel] = useState<PapelDeFuente>(() => (
    piezas.find((pieza) => pieza.papel === editando?.role)?.papel
      ?? piezas.find((pieza) => pieza.papel === papelInicial)?.papel
      ?? sugerida?.papel
      ?? piezas[0]?.papel
      ?? "universo"
  ));
  const pieza = piezas.find((item) => item.papel === papel) ?? piezas[0] ?? null;
  const pasos = pasosDeLaPieza(pieza);
  // Cambiar salta la elección de pieza: se entra por «de dónde sale», que es lo
  // que se viene a corregir.
  const primerPaso = editando ? "cual" : pasos[0];

  const [paso, setPaso] = useState<Paso>(primerPaso);
  const [servicio, setServicio] = useState<ServicioDeFuente>(() => (
    servicioDe(editando) ?? pieza?.servicios[0] ?? "google_sheets"
  ));
  const [actor, setActor] = useState(editando?.dimensions?.actor || actoresSugeridos[0] || "");
  // El texto libre se abre solo si el actor que traemos no es ninguno del
  // roster —editar una fuente vieja con un nombre propio—; si no, estorba.
  const [actorEsLibre, setActorEsLibre] = useState(() => {
    const actual = String(editando?.dimensions?.actor ?? "").trim().toLocaleLowerCase("es-PE");
    if (!actual) return false;
    return !actoresSugeridos.some((item) => item.trim().toLocaleLowerCase("es-PE") === actual);
  });
  const [pegado, setPegado] = useState(() => direccionGuardadaDe(editando));
  // El canal de la encuesta se declara AQUÍ. Antes la fuente nacía sin canal y
  // `acreditacionSourceChannel` lo adivinaba —una de sus reglas era si el
  // nombre del actor contenía «docent» o «administr»—, y ese canal adivinado es
  // el que después heredaban todos sus recopiladores.
  const [canal, setCanal] = useState(() => (
    String((editando?.dimensions as Record<string, unknown> | undefined)?.canal ?? "")
  ));
  const [eleccion, setEleccion] = useState<Eleccion | null>(null);
  const [lectura, setLectura] = useState<Lectura | null>(null);
  const [ocupado, setOcupado] = useState<"catalogo" | "leyendo" | "guardando" | null>(null);
  const [error, setError] = useState("");
  /** Lo que se acaba de conectar, para que el salto de pieza no sea un misterio. */
  const [hecho, setHecho] = useState("");

  // Catálogos de la cuenta, cargados solo cuando el paso 2 los necesita.
  const [assetsKobo, setAssetsKobo] = useState<MonitoreoKoboAssetItem[] | null>(null);
  // A qué servidor de Kobo pertenece la cuenta conectada. Se resuelve del
  // perfil activo en vez de asumir el público: ver servidorKobo.ts.
  const [koboServidor, setKoboServidor] = useState(KOBO_POR_DEFECTO);
  // Si el equipo tiene cuenta de Kobo. `null` mientras se consulta; `false` muestra el alta de la cuenta en el paso.
  const [cuentaKobo, setCuentaKobo] = useState<boolean | null>(null);
  // Kobo rechazó la clave guardada: el paso vuelve a pedirla y dice por qué.
  const [claveRechazada, setClaveRechazada] = useState(false);
  // Encabezados de la pestaña elegida: se leen al elegirla, no solo los de la primera.
  const [leyendoPestana, setLeyendoPestana] = useState(false);
  const [encuestasSm, setEncuestasSm] = useState<Array<{ id: string; title: string; date_modified: string | null; response_count: number | null }> | null>(null);

  // Los formularios del estudio (Formularios), con su uso y su proyecto en Kobo: el camino corto. Un formulario
  // ya publicado se conecta con un clic; uno sin publicar se publica desde aquí mismo.
  const delEstudio = useFormulariosDelEstudio();
  const [publicando, setPublicando] = useState("");
  const formulariosDeLaPieza = useMemo(() => {
    if (!pieza || (pieza.papel !== "respuestas" && pieza.papel !== "control")) return [];
    const uso = pieza.papel === "control" ? "control" : "encuesta";
    return delEstudio.formularios.filter((f) => f.uso === uso);
  }, [pieza, delEstudio.formularios]);

  const lecturaDeLoPegado = useMemo(
    () => (admiteDireccionPegada(servicio) ? leerDireccion(servicio, pegado) : null),
    [servicio, pegado],
  );

  // El servidor de Kobo se resuelve al entrar al paso, no solo al abrir el
  // catálogo: el placeholder de la dirección lo nombra, y anunciar el servidor
  // público a quien tiene cuenta en otro es la pista falsa que hacía pegar la
  // URL equivocada. Si la consulta falla, el público sigue siendo el respaldo.
  useEffect(() => {
    if (servicio !== "kobo") return undefined;
    let vigente = true;
    apiConnectionsList()
      .then((data) => {
        if (!vigente) return;
        setKoboServidor(servidorKoboActivo(data.connections));
        setCuentaKobo(cuentaKoboConectada(data.connections));
      })
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [servicio]);

  // Cambiar de pieza o de servicio invalida todo lo elegido después: dejar un
  // asset de Kobo colgando mientras la cabecera dice «Google Sheets» es cómo se
  // guardan fuentes con el servicio de una y el identificador de otra.
  //
  // Solo cuando cambian DE VERDAD, no cada vez que el efecto se ejecuta: el
  // estado inicial ya trae lo que corresponde —vacío al conectar, la dirección
  // guardada al cambiar— y limpiarlo al montar borraba la precarga. Comparar
  // contra el valor anterior y no un `primerRender` booleano porque en
  // desarrollo StrictMode monta, desmonta y vuelve a montar: con el booleano,
  // la segunda pasada ya lo encontraba en `true` y limpiaba igual.
  const ultimaEleccionDeFuente = useRef(`${servicio}|${papel}`);
  useEffect(() => {
    const actual = `${servicio}|${papel}`;
    if (ultimaEleccionDeFuente.current === actual) return;
    ultimaEleccionDeFuente.current = actual;
    setEleccion(null);
    setLectura(null);
    setPegado("");
    setCanal("");
    setError("");
  }, [servicio, papel]);

  // El aviso de «conectada» dura hasta que el usuario hace algo: vive un paso,
  // no un temporizador. Desaparecer solo obligaría a recordar qué decía.
  useEffect(() => {
    if (paso !== "pieza") setHecho("");
  }, [paso]);

  const ultimoPapel = useRef(papel);
  useEffect(() => {
    if (ultimoPapel.current === papel) return;
    ultimoPapel.current = papel;
    if (!pieza) return;
    if (!pieza.servicios.includes(servicio)) setServicio(pieza.servicios[0]);
    // Cambiar de pieza empieza su flujo por donde le toca a ella, que no es el
    // mismo sitio para todas: una pieza sin decisiones arranca en «de dónde
    // sale» y una repartida por actor, en el actor.
    setPaso(pasosDeLaPieza(pieza)[0]);
  }, [papel]);

  const yaConectada = useMemo(() => {
    if (!eleccion) return null;
    return sources.find((source) => (
      (eleccion.servicio === "google_sheets" && source.sheet_binding?.spreadsheet_id === eleccion.spreadsheetId)
      || (eleccion.servicio === "kobo" && source.asset_uid === eleccion.assetUid)
      || (eleccion.servicio === "surveymonkey" && source.survey_id === eleccion.surveyId)
    )) ?? null;
  }, [eleccion, sources]);

  // Las encuestas de la cuenta que ya son fuentes, para marcarlas en el catálogo antes de elegir.
  const encuestasConectadas = useMemo(() => new Set(sources.flatMap((source) => {
    const codigo = servicio === "kobo" ? source.asset_uid : source.survey_id;
    return codigo && source.id !== editando?.id ? [String(codigo)] : [];
  })), [sources, servicio, editando]);

  async function cargarCatalogo() {
    setOcupado("catalogo");
    setError("");
    try {
      if (servicio === "kobo") {
        // El servidor se resuelve acá y no al montar: es el dato que decide a
        // dónde va el token, y pedirlo tarde es preferible a pedirlo con una
        // conexión que el usuario acaba de cambiar en otra pestaña.
        const conexiones = await apiConnectionsList().catch(() => null);
        const servidor = servidorKoboActivo(conexiones?.connections);
        const perfil = perfilKoboActivo(conexiones?.connections);
        setKoboServidor(servidor);
        if (conexiones && !cuentaKoboConectada(conexiones.connections)) {
          setCuentaKobo(false);
          return;
        }
        const data = await apiMonitoreoKoboAssets(servidor, 100, { profile_id: perfil });
        setAssetsKobo(data.assets ?? []);
      } else if (servicio === "surveymonkey") {
        const data = await apiSurveyMonkeyMultibaseListSurveys("", 200, 12);
        setEncuestasSm(data.surveys.map((survey) => ({
          id: survey.id, title: survey.title, date_modified: survey.date_modified ?? null, response_count: survey.response_count ?? null,
        })));
      }
    } catch (e) {
      const mensaje = (e as Error).message;
      // Sin clave guardada no hay error que mostrar: falta la cuenta, y el paso la pide ahí mismo.
      if (/E_KOBO_TOKEN(_REJECTED)?\b/.test(mensaje)) {
        setClaveRechazada(mensaje.includes("E_KOBO_TOKEN_REJECTED"));
        setCuentaKobo(false);
      }
      else setError(sinCodigo(mensaje));
    } finally {
      setOcupado(null);
    }
  }

  /** Lo que la cuenta conectada informa de un formulario: del catálogo si ya se cargó; si no, se pide. */
  async function formularioEnLaCuenta(assetUid: string) {
    let lista = assetsKobo;
    if (!lista) {
      const conexiones = await apiConnectionsList().catch(() => null);
      const data = await apiMonitoreoKoboAssets(servidorKoboActivo(conexiones?.connections), 100, {
        profile_id: perfilKoboActivo(conexiones?.connections),
      });
      lista = data.assets ?? [];
      setAssetsKobo(lista);
    }
    return desdeKobo(lista.filter((asset) => asset.uid === assetUid))[0] ?? null;
  }

  /** Los encabezados de una pestaña concreta: la primera lectura solo trae la lista de pestañas. */
  async function leerPestana(spreadsheetId: string, hoja: string, base: MonitoreoSheetsInspectResult) {
    setLeyendoPestana(true);
    try {
      const conEncabezados = await apiMonitoreoSheetsInspect({ spreadsheet_id: spreadsheetId, sheet_name: hoja, header_row: 1, range: "" });
      setLectura({ tipo: "sheets", inspeccion: { ...base, headers: conEncabezados.headers }, hoja });
    } catch (e) {
      setLectura({ tipo: "sheets", inspeccion: { ...base, headers: [] }, hoja });
      setError(sinCodigo((e as Error).message));
    } finally {
      setLeyendoPestana(false);
    }
  }

  /** Publica en Kobo un formulario del estudio que todavía no está allí y sigue a verificarlo. */
  async function publicarYUsar(formulario: FormularioDelEstudio) {
    setPublicando(formulario.id);
    setError("");
    try {
      const r = await apiPublicarEnKobo(formulario.id);
      delEstudio.recargar();
      if (!r.kobo) throw new Error("Kobo no devolvió el proyecto publicado.");
      await verificar({ servicio: "kobo", baseUrl: r.kobo.base_url, assetUid: r.kobo.asset_uid, nombre: r.kobo.nombre || formulario.nombre });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublicando("");
    }
  }

  /** Paso 3: leer de verdad antes de dejar guardar. */
  async function verificar(elegida: Eleccion) {
    setOcupado("leyendo");
    setError("");
    setLectura(null);
    try {
      if (elegida.servicio === "google_sheets") {
        const inspeccion = await apiMonitoreoSheetsInspect({
          spreadsheet_id: elegida.spreadsheetId,
          sheet_name: "",
          header_row: 1,
          range: "",
        });
        const sugeridaHoja = inspeccion.sheets.find((hoja) => (
          hoja.title.localeCompare(actor, "es", { sensitivity: "base" }) === 0
        ))?.title ?? inspeccion.sheets[0]?.title ?? "";
        setLectura({ tipo: "sheets", inspeccion, hoja: sugeridaHoja });
        if (sugeridaHoja) await leerPestana(elegida.spreadsheetId, sugeridaHoja, inspeccion);
      } else if (elegida.servicio === "kobo") {
        // Se lee lo que la cuenta dice del formulario; una dirección pegada de otra cuenta o de otro servidor se
        // nota aquí y no en la primera lectura fallida.
        const enLaCuenta = await formularioEnLaCuenta(elegida.assetUid);
        const nombre = enLaCuenta?.nombre || elegida.nombre;
        elegida = { ...elegida, nombre };
        setLectura({
          tipo: "encuesta",
          nombre,
          detalle: "Formulario de Kobo",
          kobo: { nombre, codigo: elegida.assetUid, enLaCuenta },
        });
      } else {
        setLectura({ tipo: "encuesta", nombre: elegida.nombre, detalle: "Encuesta de SurveyMonkey" });
      }
      setEleccion(elegida);
      setPaso("verificar");
    } catch (e) {
      const mensaje = (e as Error).message;
      if (/E_KOBO_TOKEN(_REJECTED)?\b/.test(mensaje)) {
        setClaveRechazada(mensaje.includes("E_KOBO_TOKEN_REJECTED"));
        setCuentaKobo(false);
      }
      else setError(sinCodigo(mensaje));
    } finally {
      setOcupado(null);
    }
  }

  /**
   * Tras guardar, el panel no se cierra si queda algo por conectar: avanza a la
   * pieza siguiente con el guion ya actualizado. Cerrar aquí devolvía al usuario
   * a la pantalla anterior con el estudio a medio configurar y le obligaba a
   * volver a abrir el panel para la pieza que él mismo acababa de ver marcada
   * como pendiente.
   */
  function seguirODCerrar(estado: MonitoreoState, papelConectado: PapelDeFuente) {
    // Cambiar una fuente es una tarea de una pieza: encadenar a la siguiente
    // convertiría «corregir la hoja del barrido» en un recorrido por todo el
    // guion que nadie pidió.
    if (editando) {
      onCerrar();
      return;
    }
    const { piezas: actualizadas } = guionConEstado(familia, estado.sources ?? [], elenco);
    const siguiente = piezaSiguienteTrasConectar(actualizadas, papelConectado, actor);
    if (!siguiente) {
      // Con todo lo obligatorio conectado, el panel dice qué sigue (Actualizar) en vez de cerrarse sin avisar.
      if (actualizadas.every((item) => item.lista)) {
        setPaso("listo");
        setOcupado(null);
        return;
      }
      onCerrar();
      return;
    }
    setHecho(`${pieza?.titulo ?? "Fuente"} conectada. Sigue por ${siguiente.titulo.toLocaleLowerCase("es")}.`);
    setPapel(siguiente.papel);
    setPaso("pieza");
    setOcupado(null);
  }

  async function conectar() {
    if (!eleccion || !pieza) return;
    // Cambiar una conexión reemplaza lo que el estudio lee: se dice qué deja de leerse y qué pasa con las cifras.
    if (editando) {
      const antes = editando.label || editando.id;
      const despues = lectura?.tipo === "sheets"
        ? `${lectura.inspeccion.title || "la hoja"}, pestaña ${lectura.hoja}`
        : lectura?.nombre || "la fuente elegida";
      const ok = await pedirConfirmacion({
        titulo: "Cambiar la conexión",
        causa: `${pieza.titulo} deja de leerse de "${antes}" y pasa a leerse de "${despues}". Las cifras del corte actual no cambian hasta Actualizar; nada se borra en la plataforma.`,
        accion: "Cambiar la conexión",
        icono: "reemplazar",
        tono: "aviso",
      });
      if (!ok) return;
    }
    setOcupado("guardando");
    setError("");
    try {
      if (eleccion.servicio === "google_sheets") {
        const hoja = lectura?.tipo === "sheets" ? lectura.hoja : "";
        const result = await apiMonitoreoSheetsSource({
          // Con `id` el backend actualiza esa fuente; sin él registra una nueva.
          // Es la diferencia entre corregir la hoja del estudio y acabar con dos
          // fuentes apuntando al mismo sitio, que es lo que pasaba cuando el
          // único camino para cambiarla era volver a darla de alta.
          ...(editando ? { id: editando.id } : {}),
          kind: "google_sheets",
          // Al cambiar se respeta el nombre con el que el estudio ya la conoce:
          // reetiquetarla por corregir su dirección rompería el reconocimiento.
          label: editando?.label
            || (pieza.papel === "barrido" ? "Barrido telefónico" : pieza.papel === "supervision" ? "Hoja de supervisión" : `Base ${actor}`.trim()),
          enabled: true,
          role: pieza.papel === "control" ? "auditoria" : pieza.papel,
          integration_mode: "connected_read",
          sheet_binding: { spreadsheet_id: eleccion.spreadsheetId, sheet_name: hoja, header_row: 1, range: "" },
          dimensions: {
            actor,
            segmento: actor,
            canal: pieza.papel === "barrido" ? "Telefónico" : pieza.papel === "supervision" ? "Supervisión" : "Base",
            sheet_name: hoja,
          },
        });
        onStateChange?.(result.state);
        seguirODCerrar(result.state, pieza.papel);
      } else if (eleccion.servicio === "kobo" && familia === "territorial" && pieza.papel === "control") {
        // Territorial: el consolidado del recorrido es el formulario de ocurrencias que ya lee Control › Ocurrencias.
        const result = await apiMonitoreoTerritorialOccurrencesConfig({
          asset_uid: eleccion.assetUid,
          asset_name: eleccion.nombre,
          base_url: eleccion.baseUrl,
        });
        onStateChange?.(result.state);
        seguirODCerrar(result.state, pieza.papel);
      } else if (eleccion.servicio === "kobo" && familia === "territorial" && pieza.papel === "respuestas") {
        // Territorial lee un formulario por fase: se conecta a la fase que el modo tiene activa.
        const result = await apiMonitoreoTerritorialSource({
          phase: fase ?? "field",
          asset_uid: eleccion.assetUid,
          name: eleccion.nombre,
          base_url: eleccion.baseUrl,
          ...(editando ? { source_id: editando.id } : {}),
        });
        onStateChange?.(result.state);
        seguirODCerrar(result.state, pieza.papel);
      } else {
        const result = await apiMonitoreoSource({
          ...(editando ? { id: editando.id } : {}),
          kind: eleccion.servicio,
          label: eleccion.nombre,
          enabled: true,
          // Un formulario de control no son respuestas: no entra al avance (monitoreo_sync_fuentes.R).
          role: pieza.papel === "control" ? "auditoria" : "respuestas",
          ...(eleccion.servicio === "kobo"
            ? { asset_uid: eleccion.assetUid, base_url: eleccion.baseUrl }
            : { survey_id: eleccion.surveyId, base_url: SM_API }),
          // `canal` es la declaración del usuario, no una deducción. Cuando el
          // perfil no ofrece el control (familias sin canal) se omite el campo
          // en vez de guardar una cadena vacía que se leería como «declarado
          // sin canal».
          dimensions: {
            actor,
            segmento: actor,
            survey_title: eleccion.nombre,
            ...(canal.trim() ? { canal: canal.trim() } : {}),
          },
        });
        onStateChange?.(result.state);
        seguirODCerrar(result.state, pieza.papel);
      }
    } catch (e) {
      setError(sinCodigo((e as Error).message));
      setOcupado(null);
    }
  }

  // El actor sólo se pide donde el estudio reparte la pieza por actor. En
  // telefónico hay un solo padrón y un solo barrido: preguntarlo ahí era un
  // campo obligatorio sin respuesta correcta.
  const pideActor = Boolean(pieza?.porActor);

  /**
   * Si esta combinación de pieza y actor rompe la cardinalidad del estudio.
   *
   * Espejo de `monitoreo_actor_roster_conflict` en el backend, que es quien
   * corta de verdad con un 409. Aquí solo sirve para decirlo a tiempo.
   */
  const conflicto = useMemo(() => (
    pieza
      ? conflictoDeCardinalidad({
        sources,
        elenco,
        papel: pieza.papel,
        actor,
        idExcluido: editando?.id ?? "",
      })
      : null
  ), [pieza, sources, elenco, actor, editando]);
  const puedeAvanzarDeLaPieza = Boolean(pieza) && (!pideActor || Boolean(actor.trim())) && !conflicto;

  // El actor se declara al elegir la pieza, pero es al verificar —con el nombre
  // real de la encuesta delante— cuando se ve si estaba bien. Antes había que
  // volver atrás para corregirlo, y el pie afirmaba «respuestas de
  // Administrativos» sobre una encuesta llamada «…Estudiantes» sin decir nada.
  const nombreDeLaFuente = lectura
    ? (lectura.tipo === "sheets" ? lectura.inspeccion.title ?? "" : lectura.nombre)
    : "";
  const actorQueSugiereElNombre = actorQueContradiceElNombre(nombreDeLaFuente, actor, actoresSugeridos);

  /**
   * El catálogo entero de la cuenta, sin tope y de la más reciente a la más
   * antigua (`CatalogoDeEncuestas`): la lista es dueña de su scroll y se busca
   * por nombre o por código.
   */
  const catalogo = useMemo(() => (
    servicio === "kobo" ? desdeKobo(assetsKobo ?? []) : desdeSurveyMonkey(encuestasSm ?? [])
  ), [servicio, assetsKobo, encuestasSm]);

  const indiceDelPaso = Math.max(0, pasos.indexOf(paso));
  const pendienteFuera = piezas.find((item) => !item.lista && item.papel !== papel) ?? null;
  // Kobo sin cuenta: el paso pide la cuenta y nada más, porque el catálogo, la dirección pegada y la publicación
  // necesitan la clave para funcionar.
  const pideCuentaKobo = paso === "cual" && servicio === "kobo" && cuentaKobo === false;

  return (
    <div
      className="fuentes-conectar"
      data-entra="lado"
      role="dialog"
      aria-modal="true"
      aria-label={editando ? "Cambiar fuente" : "Conectar fuente"}
    >
      {/* Columna del guion: qué necesita ESTE modo, en su orden y con su estado.
        * Es lo que convierte el panel en una guía en vez de un formulario: quien
        * lo abre ve de un vistazo qué le falta al estudio y por dónde va. */}
      <aside className="fuentes-conectar-guion">
        <header>
          <span>{editando ? "Cambiar fuente" : "Conectar fuente"}</span>
          <strong>{editando ? editando.label || guion.modo : guion.modo}</strong>
        </header>
        <ol>
          {piezas.map((item, index) => {
            const Icono = ICONO_DE_PAPEL[item.papel];
            const activa = item.papel === papel;
            return (
              <li key={item.papel}>
                <button
                  type="button"
                  className={`${activa ? "is-actual " : ""}${item.conectada ? "is-lista" : item.opcional ? "is-opcional" : "is-pendiente"}`}
                  aria-current={activa ? "step" : undefined}
                  onClick={() => { setPapel(item.papel); setPaso("pieza"); }}
                >
                  <b aria-hidden="true">{item.conectada ? <Check size={12} /> : index + 1}</b>
                  <span>
                    <strong><Icono size={13} /> {item.titulo}</strong>
                    <em>{item.aporta}</em>
                    {/* Una pieza repartida por actor no está «lista»: siempre
                      * puede entrar otro. Lo que se dice es cuántos ya tiene,
                      * que es la pregunta de quien viene a sumar el siguiente. */}
                    {/* Multiactor: una línea por público con su estado en palabras. Antes iba "4 actores: …" y
                      * un visto por tarjeta, y no se entendía quién tenía qué ni qué faltaba. */}
                    {item.porPublico.length ? (
                      <ul className="fuentes-conectar-guion-publicos">
                        {item.porPublico.map((fila) => (
                          <li key={fila.publico}>
                            <span>{fila.publico}</span>
                            <span className={`fuentes-conectar-estado is-${fila.estado}`}>
                              <IconoDelEstado estado={fila.estado} />
                              {ROTULO_DEL_ESTADO[fila.estado]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : item.porActor ? (
                      <i>
                        {item.actores.length
                          ? `${contar(item.actores.length, "actor", "actores")}: ${enumerar(item.actores)}`
                          : "Todavía sin actores"}
                      </i>
                    ) : null}
                    {/* Sin fuente propia pero cubierta: muchos estudios llevan
                      * universo y barrido en la misma hoja, y sin decirlo el
                      * guion pedía conectar algo que el estudio ya tiene. */}
                    {item.cubiertaCon ? <i>La cubre {item.cubiertaCon.toLocaleLowerCase("es")}</i> : null}
                    {/* Una opcional sin conectar no lleva el visto: no está hecha, solo no es obligatoria. */}
                    {item.opcional && !item.conectada ? <i>Opcional</i> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {/* La pista nombra lo que falta FUERA de la pieza abierta: decir "Sigue por la encuesta" con la encuesta en
          * pantalla, o nombrar otra pieza mientras el panel avanzó a una tercera, contradecía al propio panel. */}
        {pendienteFuera && paso !== "listo" ? (
          <p className="fuentes-conectar-guion-pista">
            Falta también {pendienteFuera.titulo.toLocaleLowerCase("es")}.
          </p>
        ) : null}
      </aside>

      <div className="fuentes-conectar-obra">
        <header className="fuentes-conectar-cabecera">
          {/* Sin antetítulo: el rótulo del paso ya está en el indicador de al
            * lado, y ponerlo también aquí lo dejaba dos veces en la misma
            * línea. La cabecera nombra la pieza sobre la que se trabaja. */}
          <div>
            <strong>{paso === "listo" ? "Fuentes conectadas" : pieza?.titulo ?? "Fuente"}</strong>
            {pieza?.cubiertaCon ? <span>La cubre {pieza.cubiertaCon.toLocaleLowerCase("es")}</span> : null}
          </div>
          {paso === "listo" ? null : (
            <PasosDeDialogo
              className="fuentes-conectar-pasos"
              pasos={pasos.map((item) => ({ id: item, rotulo: ROTULO_DEL_PASO[item] }))}
              estados={estadosPorIndice(pasos.map((item) => ({ id: item })), paso)}
              etiqueta="Pasos para conectar la fuente"
            />
          )}
          <BotonCerrar onClick={onCerrar} aria-label="Cerrar conectar fuente" atajo="Esc" />
        </header>

        <div className="fuentes-conectar-cuerpo">
          {error ? (
            <p className="fuentes-conectar-error"><AlertTriangle size={14} /> {error}</p>
          ) : null}
          {hecho ? (
            <p className="fuentes-conectar-hecho"><CheckCircle2 size={14} /> {hecho}</p>
          ) : null}

          {paso === "pieza" && pieza ? (
            <div className="fuentes-conectar-paso">
              {/* Sin tarjeta que repita el título: ya está en el guion de la
                * izquierda y en la cabecera de aquí al lado. Este paso sólo
                * existe cuando hay algo que decidir, así que sólo muestra eso. */}

              {/* Servicio: sólo cuando hay más de uno posible. Una hoja de
                * barrido es una hoja de cálculo, y ofrecer tres proveedores
                * para eso era pedir una decisión inexistente. */}
              {pieza.servicios.length > 1 ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>De dónde salen</legend>
                  <div className="fuentes-conectar-opciones">
                    {pieza.servicios.map((item) => {
                      const Icon = ICONO_DE_SERVICIO[item];
                      return (
                        <button
                          key={item}
                          type="button"
                          className={servicio === item ? "is-elegido" : ""}
                          onClick={() => setServicio(item)}
                        >
                          <Icon size={15} />
                          <strong>{NOMBRE_DE_SERVICIO[item]}</strong>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}

              {pideActor ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>Actor</legend>
                  <SelectorDeActor
                    valor={actor}
                    sugeridos={actoresSugeridos}
                    yaConectados={pieza.actores}
                    porPublico={pieza.porPublico}
                    onElegir={(elegido) => {
                      setActorEsLibre(false);
                      setActor(elegido);
                    }}
                    textoLibreAbierto={actorEsLibre}
                    onAbrirTextoLibre={() => setActorEsLibre(true)}
                  />
                  {actorEsLibre ? (
                    <input
                      value={actor}
                      onChange={(event) => setActor(event.currentTarget.value)}
                      placeholder="Nombre del actor"
                      aria-label="Nombre del actor"
                      autoFocus
                      // Llega con el actor que estaba elegido; si abriste
                      // «Otro» es porque no es ese, así que escribir lo
                      // reemplaza en vez de obligarte a borrarlo.
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  ) : null}
                </fieldset>
              ) : null}

              {/* El canal solo se pregunta en las respuestas: un padrón no se
                * «aplica» por ningún medio y una hoja de barrido es telefónica
                * por definición. */}
              {pieza.papel === "respuestas" && renderCanal ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>Modalidad de aplicación</legend>
                  {renderCanal(canal, setCanal)}
                  {/* La frase decía «Es el canal base de la encuesta: …», que es
                    * repetir el rótulo que está justo encima. Queda lo único que
                    * el rótulo no dice y no se ve en ningún otro sitio. */}
                  <p className="fuentes-conectar-pista is-neutra">
                    Los recopiladores la heredan; cada uno puede declarar su excepción.
                  </p>
                </fieldset>
              ) : null}

              {/* La cardinalidad se dice antes de pedir la dirección. Enterarse
                * de que el padrón ya existía después de pegar la URL y esperar la
                * lectura es el ciclo que este panel vino a matar. */}
              {conflicto ? (
                <p className="fuentes-conectar-pista is-alerta">
                  <AlertTriangle size={13} /> {conflicto.message}
                </p>
              ) : null}
            </div>
          ) : null}

          {pideCuentaKobo ? (
            <div className="fuentes-conectar-paso">
              <CuentaDeKobo rechazada={claveRechazada} onConectada={() => { setClaveRechazada(false); setCuentaKobo(true); void cargarCatalogo(); }} />
            </div>
          ) : null}

          {paso === "listo" ? <CierreDelGuion familia={guion.familia} piezas={piezas} /> : null}
          {/* Multiactor: qué base tiene cada público y por qué se le pide (sus canales), a la vista mientras se
            * elige a quién conectar. */}
          {paso === "pieza" || paso === "listo" ? (
            <BasesPorPublico piezas={piezas} elenco={elenco} publicoElegido={pideActor ? actor : undefined} />
          ) : null}

          {paso === "cual" && !pideCuentaKobo ? (
            <div className="fuentes-conectar-paso">
              {servicio === "kobo" && pieza && (pieza.papel === "respuestas" || pieza.papel === "control") ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>{pieza.papel === "control" ? "Formularios de control del estudio" : "Formularios del estudio"}</legend>
                  {formulariosDeLaPieza.length ? (
                    <ul className="fuentes-conectar-formularios">
                      {formulariosDeLaPieza.map((f) => {
                        const incompleto = f.cumple_control === false;
                        return (
                          <li key={f.id} className={f.conectado ? "is-conectado" : undefined}>
                            <FileText size={15} aria-hidden="true" />
                            <span>
                              <strong>{f.nombre}</strong>
                              <em>
                                {f.conectado
                                  ? "Ya es una fuente de Monitoreo"
                                  : incompleto
                                    ? `Faltan campos obligatorios: ${camposEnFrase(f.faltan)}`
                                    : f.kobo
                                      ? `En Kobo, código ${f.kobo.asset_uid}`
                                      : `${f.n_preguntas === 1 ? "1 pregunta" : `${f.n_preguntas} preguntas`}, todavía no está en Kobo`}
                                {f.campanas.length ? `. Material de campo: ${enumerar(f.campanas.map((c) => c.nombre))}` : ""}
                              </em>
                            </span>
                            {f.conectado ? null : incompleto ? (
                              <Link className="pulso-button" to="/editor-xlsform" onClick={onCerrar}>Completar en Formularios</Link>
                            ) : f.kobo ? (
                              <button
                                type="button"
                                className="pulso-button pulso-button--primary is-primary"
                                disabled={Boolean(ocupado) || Boolean(publicando)}
                                onClick={() => {
                                  if (!f.kobo) return;
                                  void verificar({ servicio: "kobo", baseUrl: f.kobo.base_url, assetUid: f.kobo.asset_uid, nombre: f.kobo.nombre || f.nombre });
                                }}
                              >
                                <span>Usar este</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="pulso-button"
                                disabled={Boolean(ocupado) || Boolean(publicando)}
                                onClick={() => { void publicarYUsar(f); }}
                              >
                                {publicando === f.id ? <Loader2 size={14} className="pulso-spin" /> : <UploadCloud size={14} />}
                                <span>{publicando === f.id ? "Publicando" : "Publicar en Kobo"}</span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="fuentes-conectar-pista is-neutra">
                      {delEstudio.cargando
                        ? "Leyendo los formularios del estudio."
                        : pieza.papel === "control"
                          ? "El estudio todavía no tiene un formulario de control. Se arma en Formularios con los campos que Monitoreo necesita."
                          : "El estudio no tiene formularios en Formularios. Conecta uno de Kobo por su dirección."}
                    </p>
                  )}
                  {/* El formulario de control se arma en Formularios, con los campos que exige el tipo de estudio, y
                    * se vuelve aquí con este panel abierto en "Control de campo" para usarlo. */}
                  {pieza.papel === "control" ? (
                    <Link
                      className="pulso-button fuentes-conectar-armar"
                      to={direccionParaArmarControl(location.pathname, location.search)}
                    >
                      <FileText size={14} aria-hidden="true" />
                      <span>{formulariosDeLaPieza.length ? "Armar otro formulario de control" : "Armar el formulario de control"}</span>
                    </Link>
                  ) : null}
                </fieldset>
              ) : null}
              {admiteDireccionPegada(servicio) ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>{servicio === "kobo"
                    ? formulariosDeLaPieza.length ? "U otro proyecto de Kobo, por su dirección" : "Dirección del proyecto en Kobo"
                    : "Dirección del Google Sheet"}</legend>
                  <input
                    value={pegado}
                    onChange={(event) => setPegado(event.currentTarget.value)}
                    placeholder={servicio === "kobo"
                      ? `${koboServidor}/#/forms/…`
                      : "https://docs.google.com/spreadsheets/d/…"}
                    autoFocus={!delEstudio.cargando && !formulariosDeLaPieza.length}
                  />
                  {/* N2/N5: el diagnóstico es local y aparece mientras se escribe,
                    * no después de apretar un botón y esperar al backend. */}
                  {pegado.trim() && lecturaDeLoPegado ? (
                    lecturaDeLoPegado.ok ? (
                      <p className="fuentes-conectar-pista is-ok">
                        <CheckCircle2 size={13} /> Dirección reconocida.
                      </p>
                    ) : (
                      <p className="fuentes-conectar-pista is-aviso">
                        <AlertTriangle size={13} /> {lecturaDeLoPegado.mensaje}
                      </p>
                    )
                  ) : null}
                </fieldset>
              ) : (
                <p className="fuentes-conectar-pista is-neutra">
                  SurveyMonkey no se conecta por dirección: la encuesta se elige del catálogo de tu cuenta.
                </p>
              )}

              {/* Google Sheets no tiene catálogo. Pintar aquí un grupo titulado
                  «O elige del catálogo de tu cuenta» cuyo único contenido era el
                  aviso de que ese catálogo no existe ofrecía una alternativa que
                  no está: el campo de arriba es el único camino. */}
              {servicio === "google_sheets" ? null : (
              <fieldset className="fuentes-conectar-grupo">
                <legend>{admiteDireccionPegada(servicio) ? "O elige del catálogo de tu cuenta" : "Catálogo de tu cuenta"}</legend>
                {(servicio === "kobo" ? assetsKobo : encuestasSm) === null ? (
                  <PulsoButton
                    variant="secondary"
                    size="accion"
                    className="fuentes-conectar-ver-catalogo"
                    onClick={() => { void cargarCatalogo(); }}
                    disabled={ocupado === "catalogo"}
                  >
                    {ocupado === "catalogo" ? <Loader2 size={14} className="pulso-spin" /> : <Search size={14} />}
                    <span>Ver mis {servicio === "kobo" ? "formularios" : "encuestas"}</span>
                  </PulsoButton>
                ) : (
                  <CatalogoDeEncuestas
                    items={catalogo}
                    servicio={servicio === "kobo" ? "kobo" : "surveymonkey"}
                    conectadas={encuestasConectadas}
                    onElegir={(item) => {
                      void verificar(servicio === "kobo"
                        ? { servicio: "kobo", baseUrl: koboServidor, assetUid: item.id, nombre: item.nombre }
                        : { servicio: "surveymonkey", surveyId: item.id, nombre: item.nombre });
                    }}
                  />
                )}
              </fieldset>
              )}
            </div>
          ) : null}

          {paso === "verificar" && lectura ? (
            <div className="fuentes-conectar-paso">
              {yaConectada ? (
                <p className="fuentes-conectar-pista is-aviso">
                  <AlertTriangle size={13} /> Esta fuente ya está conectada en Monitoreo. Conectarla otra vez duplicaría sus respuestas en el corte.
                </p>
              ) : null}

              {lectura.tipo === "sheets" ? (
                <>
                  <div className="fuentes-conectar-resultado">
                    <span>Documento</span>
                    <strong>{lectura.inspeccion.title || "Google Sheet"}</strong>
                    <em>{contar(lectura.inspeccion.sheets.length, "pestaña", "pestañas")}</em>
                  </div>
                  <fieldset className="fuentes-conectar-grupo">
                    {/* N4: la pestaña se elige de las que el documento tiene de
                      * verdad. Antes era un input de texto libre aunque la app ya
                      * conocía la lista. */}
                    <legend>Pestaña que se va a leer</legend>
                    <div className="fuentes-conectar-catalogo is-corto" data-qa-geometry-capacity="owned">
                      {lectura.inspeccion.sheets.map((hoja) => (
                        <button
                          key={hoja.title}
                          type="button"
                          className={lectura.hoja === hoja.title ? "is-elegido" : ""}
                          disabled={leyendoPestana}
                          onClick={() => {
                            if (eleccion?.servicio !== "google_sheets" || hoja.title === lectura.hoja) return;
                            void leerPestana(eleccion.spreadsheetId, hoja.title, lectura.inspeccion);
                          }}
                        >
                          <strong>{hoja.title}</strong>
                          <em>{contar(hoja.row_count, "fila", "filas")}</em>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {leyendoPestana ? (
                    <p className="fuentes-conectar-pista is-neutra">
                      <Loader2 size={13} className="pulso-spin" /> Leyendo las columnas de la pestaña {lectura.hoja}.
                    </p>
                  ) : lectura.inspeccion.headers.length ? (
                    <div className="fuentes-conectar-resultado">
                      <span>Columnas leídas</span>
                      <div className="fuentes-conectar-columnas">
                        {lectura.inspeccion.headers.slice(0, 12).map((header) => <i key={header}>{header}</i>)}
                        {lectura.inspeccion.headers.length > 12
                          ? <i>+{lectura.inspeccion.headers.length - 12}</i>
                          : null}
                      </div>
                    </div>
                  ) : (
                    <p className="fuentes-conectar-pista is-aviso">
                      <AlertTriangle size={13} /> Esa pestaña no devolvió encabezados. Revisa que la primera fila tenga los nombres de columna.
                    </p>
                  )}
                </>
              ) : lectura.kobo ? (
                <LecturaDeKobo lectura={lectura.kobo} />
              ) : (
                <div className="fuentes-conectar-resultado">
                  <span>{lectura.detalle}</span>
                  <strong>{lectura.nombre}</strong>
                </div>
              )}

              {pideActor ? (
                <fieldset className="fuentes-conectar-grupo">
                  <legend>Se leerá como respuestas de</legend>
                  <SelectorDeActor
                    valor={actor}
                    sugeridos={actoresSugeridos}
                    yaConectados={pieza.actores}
                    porPublico={pieza.porPublico}
                    onElegir={(elegido) => {
                      setActorEsLibre(false);
                      setActor(elegido);
                    }}
                    textoLibreAbierto={actorEsLibre}
                    onAbrirTextoLibre={() => setActorEsLibre(true)}
                  />
                  {actorEsLibre ? (
                    <input
                      value={actor}
                      onChange={(event) => setActor(event.currentTarget.value)}
                      placeholder="Nombre del actor"
                      aria-label="Nombre del actor"
                      autoFocus
                      onFocus={(event) => event.currentTarget.select()}
                    />
                  ) : null}
                  {actorQueSugiereElNombre ? (
                    <p className="fuentes-conectar-pista is-aviso">
                      <AlertTriangle size={13} /> El nombre de esta fuente menciona "{actorQueSugiereElNombre}" y la vas a
                      guardar como "{actor}". Si es un error, corrígelo aquí mismo.
                    </p>
                  ) : null}
                </fieldset>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer className="fuentes-conectar-pie">
          {paso === "listo" ? (
            <>
              <PulsoButton variant="secondary" size="accion" onClick={onCerrar}>Cerrar</PulsoButton>
              <PulsoButton
                variant="primary"
                size="accion"
                onClick={() => {
                  pedirActualizar();
                  onCerrar();
                }}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Leer los datos ahora</span>
              </PulsoButton>
            </>
          ) : (
            <>
              {indiceDelPaso > 0 ? (
                <PulsoButton variant="secondary" size="accion" onClick={() => setPaso(pasos[indiceDelPaso - 1])}>
                  <ArrowLeft size={14} aria-hidden="true" /><span>Atrás</span>
                </PulsoButton>
              ) : <span />}

              {paso === "pieza" ? (
                <PulsoButton variant="primary" size="accion" disabled={!puedeAvanzarDeLaPieza} onClick={() => setPaso("cual")}>
                  <span>Continuar</span>
                </PulsoButton>
              ) : null}

              {paso === "cual" && !pideCuentaKobo && admiteDireccionPegada(servicio) ? (
                <PulsoButton
                  variant="primary"
                  size="accion"
                  disabled={!lecturaDeLoPegado?.ok || ocupado === "leyendo"}
                  onClick={() => {
                    if (!lecturaDeLoPegado?.ok) return;
                    void verificar(lecturaDeLoPegado.servicio === "google_sheets"
                      ? { servicio: "google_sheets", spreadsheetId: lecturaDeLoPegado.spreadsheetId }
                      : { servicio: "kobo", baseUrl: lecturaDeLoPegado.baseUrl, assetUid: lecturaDeLoPegado.assetUid, nombre: "Formulario de Kobo" });
                  }}
                >
                  {ocupado === "leyendo" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <ExternalLink size={14} aria-hidden="true" />}
                  <span>{ocupado === "leyendo" ? "Leyendo" : "Leer y verificar"}</span>
                </PulsoButton>
              ) : null}

              {paso === "verificar" ? (
                <PulsoButton
                  // Si la fuente ya está conectada, conectar otra vez duplica respuestas: deja de ser la acción principal.
                  variant={yaConectada && yaConectada.id !== editando?.id ? "secondary" : "primary"}
                  size="accion"
                  disabled={ocupado === "guardando" || leyendoPestana || (lectura?.tipo === "sheets" && !lectura.hoja)}
                  onClick={() => { void conectar(); }}
                >
                  {ocupado === "guardando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
                  <span>{ocupado === "guardando" ? "Conectando" : editando ? "Cambiar la conexión" : yaConectada ? "Conectar de todas formas" : "Conectar"}</span>
                </PulsoButton>
              ) : null}
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

export type { PiezaConEstado };
