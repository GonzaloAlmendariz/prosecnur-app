/**
 * La mesa de Hallazgos (plan de fidelidad, rebanada V3; prototipo
 * `validacion-hallazgos*`): la cabecera con sus cifras y "Volver a auditar",
 * los avisos, y tres columnas, Cola, el hallazgo abierto y la Decisión, más el
 * panel del caso (`panel=caso&foco=<id_caso>`).
 *
 * Sin hallazgo que abrir (sin plan, sin auditar, sin hallazgos) la mesa es una
 * sola superficie con la banda de estado y las reglas por familia. Con la mesa
 * angosta (1024 de ventana) la cola pasa a un cajón que abre la cabecera del
 * hallazgo, y quedan dos columnas, el hallazgo y la Decisión. J y K recorren
 * la cola y las cifras eligen el tratamiento (`useAtajosDeHallazgos`).
 *
 * El hallazgo abierto vive en la dirección (`foco=<id de regla>`). Mientras el
 * caso está abierto el foco es del caso, y la pestaña recuerda el hallazgo
 * para volver a él al cerrarlo. El enlace viejo al detalle de una regla en
 * Hallazgos (`panel=regla&foco=<id>`) abre ese hallazgo, sin panel.
 */
import { normalizarCierre } from "../../../api/validacionCierre";
import { situacionDeLaBase } from "../cierre/modeloCierre";
import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, FileCheck2, ListChecks, Play, RefreshCw } from "../../../vendor/lucide-react";
import { Alert } from "../../../components/Alert";
import { MesaDePestana } from "../../../components/procesamiento/MesaDePestana";
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock } from "../../../components/States";
import { causaDelError, identificadorDelError } from "../../../components/errorPresentation";
import { searchConPanel, usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { conNivel } from "../../../lib/navegacion/direccion";
import { normalizarSeguimiento, type ClaseDeHallazgo } from "../../../api/validacionAuditoria";
import { PANEL_CASO_VALIDACION, PANEL_OPERATIVO_VALIDACION, PANEL_REGLA_VALIDACION } from "../panelesValidacion";
import { searchDePestana, useSeleccionDeValidacion, usePestanaValidacion } from "../pestanaDireccionable";
import CabeceraDeTransicion from "../pestanas/CabeceraDeTransicion";
import { buildChoiceOptions, describirDecisionesPreservadas, esFilaSinId, getDecisionReadiness, humanizeAction, isSelectMultipleItem } from "../limpieza/modeloLimpieza";
import { CabeceraDelHallazgo } from "./CabeceraDelHallazgo";
import { CentroDelHallazgo, type ModoDelCentro } from "./CentroDelHallazgo";
import { Cola } from "./Cola";
import { Decision, type AlcanceDeDecision, type AvisosDeDecision } from "./Decision";
import { AuditoriaEnCurso, DecisionEnCarga, DecisionVacia, EsqueletoDeHallazgos, EstadoDeLaMesa } from "./EstadosDeHallazgos";
import { totalDeCasos } from "./detalleCompleto";
import { PanelCaso } from "./PanelCaso";
import { lineaDeAuditoria, notaDelResultadoAnterior } from "./modeloFranjaDeAuditoria";
import { NavegadorDeCola } from "./NavegadorDeCola";
import { useColaPlegable } from "./useColaPlegable";
import { useAtajosDeHallazgos } from "./useAtajosDeHallazgos";
import { useTratamientoEnEspera } from "./useTratamientoEnEspera";
import { ordenDeLaCola, tratamientoDeCifra, vecinoEnLaCola } from "./atajosDeHallazgos";
import { motivosFrecuentes } from "./motivosFrecuentes";
import { FAMILIA_SIN_EVALUAR } from "../reglas/lista/modeloCatalogo";
import { formatoConteo } from "../../../lib/formatoNumero";
import { AvisoFiltroFueraDeLista } from "./AvisoFiltroFueraDeLista";
import { filtroFueraDeLista } from "./filtroFueraDeLista";
import { esReglaDeSeccion } from "./seccionDelSalto";
import { conHorasEnLosCasos, esRestriccionDeFormato, pautasDelHallazgo, situacionDeOpcion, subtipoDeLosCasos } from "./pautasDelHallazgo";
import { useFranjaDeAuditoria } from "./useFranjaDeAuditoria";
import { DistribucionDelHallazgo } from "./vistas/DistribucionDelHallazgo";
import { HallazgoCasiIguales } from "./vistas/HallazgoCasiIguales";
import { SentidosDelSalto } from "./vistas/SentidosDelSalto";
import { TablaDeCasos } from "./vistas/TablaDeCasos";
import { MatrizPorCaso } from "./vistas/MatrizPorCaso";
import { Segmentado } from "../reglas/panel/Segmentado";
import { searchConVista, vistaDeLaDireccion, type VistaDeHallazgos } from "./vistaDeHallazgos";
import { useHallazgosPorCaso } from "./useHallazgosPorCaso";
import { useDistribucion } from "./useDistribucion";
import { useHallazgos } from "./useHallazgos";
import {
  avisoDeCasosNuevos,
  cabeceraDeHallazgos,
  cifraDelHallazgo,
  causaEnPantalla,
  conteo,
  conservadoDelPar,
  faseDeHallazgos,
  fechaCorta,
  lineaDeAlcance,
  lineaDeAlcanceDePares,
  lineaDeCasosQueYaNoMarca,
  lineaDeEfecto,
  lineaNoAplicable,
  lineasDeGruposRepetidos,
  opcionesDeTratamiento,
  paresCasiIguales,
  preguntaRevisada,
  rotulosDeAlcance,
  searchConCaso,
  searchSinCaso,
  searchSinPanelDeRegla,
  sentidosDelSalto,
  siguientePorDecidir,
  tablaDeCasos,
  vistaDelHallazgo,
  type CualSeConserva,
  type LineaDeEfecto,
  type OpcionDeTratamiento,
  type PestanaDeCola,
} from "./modeloHallazgos";
import { OPCION_FICHA_FISICA, causaDeFicha, esFichaFisica, lineaDeFicha } from "./fichaFisica";

/** Carga › Respuestas: todavía no abre un caso por su dirección (pedido de Carga). */
const RESPUESTAS = "/carga?pestana=respuestas";

export function PestanaHallazgosMesa() {
  const seleccion = useSeleccionDeValidacion();
  const direccion = useDireccion();
  const location = useLocation();
  const navigate = useNavigate();
  const { irAPestana } = usePestanaValidacion();
  const panelCaso = usePanelDireccionable(PANEL_CASO_VALIDACION);

  // El hallazgo que se recuerda mientras el caso usa el foco.
  const [recordado, setRecordado] = useState<string | null>(null);
  const casoAbierto = panelCaso.abierto ? direccion?.foco ?? null : null;
  const focoDelHallazgo = panelCaso.abierto ? recordado : seleccion.foco;

  // Enlace viejo: `panel=regla&foco=<id>` en Hallazgos abre el hallazgo de esa regla.
  const delAlias = direccion?.panel === PANEL_REGLA_VALIDACION.id;
  useEffect(() => {
    if (delAlias) navigate({ pathname: location.pathname, search: searchSinPanelDeRegla(location.search) }, { replace: true });
  }, [delAlias, location.pathname, location.search, navigate]);

  const elegirHallazgo = useCallback((id: string) => seleccion.elegir({ foco: id }), [seleccion]);
  const h = useHallazgos({ foco: delAlias ? direccion?.foco ?? null : focoDelHallazgo, onElegir: elegirHallazgo });
  const avanceDeAuditoria = useFranjaDeAuditoria(h.auditando, h.auditoriaInicio, h.auditoriaAvance);
  const elegidoId = h.elegido?.id ?? null;
  // La lectura: por regla (la cola) o por caso (la matriz), en la dirección (`por=caso`).
  const vistaPedida = vistaDeLaDireccion(direccion?.extra);
  const [reintentoPorCaso, setReintentoPorCaso] = useState(0);
  useEffect(() => {
    if (elegidoId && !panelCaso.abierto) setRecordado(elegidoId);
  }, [elegidoId, panelCaso.abierto]);

  // Lo que solo es de la vista: la pestaña de la cola, el filtro por clase y qué se ve del hallazgo.
  const [pestanaCola, setPestanaCola] = useState<PestanaDeCola>("por-decidir");
  const [clase, setClase] = useState<ClaseDeHallazgo | null>(null);
  const [modo, setModo] = useState<ModoDelCentro | null>(null);
  const [casosDelPanel, setCasosDelPanel] = useState<string[] | null>(null);
  // Casi iguales: el criterio y la respuesta elegida a mano en cada par.
  const [criterio, setCriterio] = useState<CualSeConserva | "todas">("mas-completa");
  const [aMano, setAMano] = useState<Record<string, string>>({});
  const [paresTodos, setParesTodos] = useState(true);

  // Un hallazgo decidido antes de hoy no está en "Por decidir": se abre en "Decididos".
  useEffect(() => {
    if (h.elegido && !h.elegido.pendiente && !h.elegido.decididoHoy) setPestanaCola("decididos");
  }, [h.elegido]);

  const data = h.data;
  const fase = h.lectura.fase === "error" ? { tipo: "error" as const, mensaje: h.lectura.mensaje } : faseDeHallazgos(data, h.cifras);
  const catalogoCompleto = h.catalogo ? h.catalogo.completo : h.catalogo;
  const vistaPor: VistaDeHallazgos = fase.tipo === "con-hallazgos" ? vistaPedida : "regla";
  const porCaso = useHallazgosPorCaso(h.baseNombre, vistaPor === "caso", h.catalogo?.completo.auditada_en ?? null, reintentoPorCaso);
  const cambiarVista = (v: VistaDeHallazgos) => navigate({ pathname: location.pathname, search: searchConVista(location.search, v) });
  const verHallazgoDeRegla = (id: string) => navigate({ pathname: location.pathname, search: searchConVista(conNivel(location.search, "foco", id), "regla") });
  const cabecera = cabeceraDeHallazgos({
    data,
    cifras: h.cifras,
    elementos: h.elementos,
    catalogo: h.catalogo ? h.catalogo.completo : null,
    auditando: h.auditando,
  });

  // --- El hallazgo abierto ---------------------------------------------------
  const vista = h.elegido
    ? vistaDelHallazgo({ narrativa: h.elegido.narrativa, item: h.item, regla: h.reglaDelCatalogo, limites: h.limites, drill: h.drill })
    : "general";
  const pregunta = preguntaRevisada(h.reglaDelCatalogo, h.drill, h.item);
  const distribuible = !!pregunta?.numerica && vista !== "casi-iguales";
  const modoEfectivo: ModoDelCentro = !distribuible ? "casos" : modo ?? (vista === "rango" ? "distribucion" : "casos");
  useEffect(() => {
    setModo(null);
    setCasosDelPanel(null);
    setAMano({});
    setCriterio("mas-completa");
    setParesTodos(true);
  }, [elegidoId]);
  const distribucion = useDistribucion(pregunta?.variable ?? null, h.baseNombre, distribuible && modoEfectivo === "distribucion");
  const tabla = useMemo(() => tablaDeCasos(h.drill, h.item), [h.drill, h.item]);
  // Ítem 41: la pregunta filtro con un código fuera de su lista. Ítem 42: el salto de una sección.
  const filtroFuera = useMemo(() => filtroFueraDeLista(h.drill), [h.drill]);
  const deSeccion = useMemo(() => esReglaDeSeccion(tabla.filas.map((f) => f.esperado)), [tabla.filas]);
  const pares = useMemo(() => (vista === "casi-iguales" ? paresCasiIguales(h.drill) : []), [h.drill, vista]);
  const etiquetas = useMemo(() => {
    const e: Record<string, string> = {};
    for (const [k, v] of Object.entries(h.drill?.regla.variable_roles?.labels ?? {})) if (v) e[k] = v;
    return e;
  }, [h.drill]);
  const tono = h.elegido?.clase === "caso_a_revisar" ? "revisar" : "inconsistencia";
  const decisionLista = h.elegido?.decision ?? null;
  const seguimientoLista = decisionLista ? normalizarSeguimiento(decisionLista) : null;

  // Casi iguales: el criterio de la decisión guardada y lo que se conserva en cada par.
  // Solo al abrir el hallazgo o cambiar su decisión guardada.
  const decisionGuardada = h.decision;
  useEffect(() => {
    if (vista !== "casi-iguales" || !decisionGuardada) return;
    if (decisionGuardada.action_type === "ignore_rule") setCriterio("todas");
    if (decisionGuardada.action_type === "exclude_cases") {
      const excluidos = new Set(decisionGuardada.target_case_ids ?? []);
      const elegidos: Record<string, string> = {};
      for (const p of pares) {
        const quedan = p.miembros.filter((m) => !excluidos.has(m.id));
        if (quedan.length === 1) elegidos[p.clave] = quedan[0].id;
      }
      setAMano(elegidos);
    }
  }, [decisionGuardada, pares, vista]);
  const conservados = useMemo(() => {
    const out: Record<string, string | null> = {};
    for (const p of pares) out[p.clave] = aMano[p.clave] ?? (criterio === "todas" ? null : conservadoDelPar(p, criterio));
    return out;
  }, [aMano, criterio, pares]);
  const setForm = h.setForm;
  useEffect(() => {
    if (vista !== "casi-iguales" || !elegidoId) return;
    if (criterio === "todas") {
      setForm((f) => ({ ...f, action_type: "ignore_rule", use_all_cases: true, scope_mode: "all", target_case_ids: [] }));
      return;
    }
    const enAlcance = paresTodos ? pares : pares.filter((p) => aMano[p.clave]);
    const excluidos = new Set<string>();
    for (const p of enAlcance) {
      const queda = conservados[p.clave];
      if (queda) for (const m of p.miembros) if (m.id !== queda) excluidos.add(m.id);
    }
    setForm((f) => ({ ...f, action_type: "exclude_cases", use_all_cases: false, scope_mode: "selected", target_case_ids: [...excluidos] }));
  }, [aMano, conservados, criterio, elegidoId, pares, paresTodos, setForm, vista]);

  // --- Las pautas de revisión (ítem 27) ------------------------------------------
  const pautas = useMemo(() => (h.elegido ? pautasDelHallazgo({
    vista,
    familia: h.reglaDelCatalogo?.familia ?? h.elegido.narrativa.familia ?? null,
    direccion: h.reglaDelCatalogo?.direccion ?? null,
    subtipo: subtipoDeLosCasos(tabla.filas.map((f) => f.esperado?.subtipo)),
    tipoRegla: h.item?.tipo_regla ?? null,
    semillaOrigen: h.reglaDelCatalogo?.semilla_origen ?? null,
    filtroFueraDeLista: filtroFuera,
    conHoras: conHorasEnLosCasos(tabla.filas.map((f) => f.esperado)),
    restriccionDeFormato: esRestriccionDeFormato(h.reglaDelCatalogo?.expresion_formulario),
  }) : null), [filtroFuera, h.elegido, h.item?.tipo_regla, h.reglaDelCatalogo, tabla.filas, vista]);

  // --- La decisión -------------------------------------------------------------
  const opciones = useMemo((): OpcionDeTratamiento[] => {
    if (!h.elegido) return [];
    const base = opcionesDeTratamiento({
      vista,
      etiquetaPregunta: pregunta?.etiqueta ?? null,
      prevista: h.prevista,
      seleccionMultiple: isSelectMultipleItem(h.item),
      fueraDeLista: h.item?.tipo_regla === "catalog",
      respuestaVacia: (h.reglaDelCatalogo?.familia ?? h.elegido.narrativa.familia) === "obligatoria" || h.item?.tipo_regla === "required",
      especial: null,
      pares,
      seccion: deSeccion,
      saltoSobra: pautas?.tipo === "salto_sobra",
      preguntasDeLaBateria: tabla.columnas.some((c) => c.clave === "bateria:patron") ? tabla.columnas.filter((c) => c.tipo === "pregunta").length : undefined,
    });
    // Una decisión guardada con una acción que la vista no ofrece se ve igual, con su nombre.
    const accion = h.form.action_type;
    if (vista !== "casi-iguales" && !base.some((o) => o.accion === accion)) {
      base.push({ clave: `guardada-${accion}`, accion, titulo: humanizeAction(accion), detalle: "La acción de la decisión guardada.", prevista: h.prevista === accion });
    }
    const conSituacion = base.map((o) => {
      const situacion = situacionDeOpcion(pautas, o);
      return situacion ? { ...o, situacion } : o;
    });
    // "Revisar con la ficha física" va tras "Dejar como está": cualquier hallazgo de casos puede volver al papel.
    if (vista !== "casi-iguales") conSituacion.splice(1, 0, OPCION_FICHA_FISICA);
    return conSituacion;
  }, [deSeccion, h.elegido, h.form.action_type, h.item, h.prevista, h.reglaDelCatalogo?.familia, pares, pautas, pregunta?.etiqueta, tabla.columnas, vista]);
  const opcionElegida = vista === "casi-iguales"
    ? (criterio === "todas" ? "todas" : criterio)
    : h.enFicha
      ? OPCION_FICHA_FISICA.clave
      : opciones.find((o) => o.accion === h.form.action_type && o.clave !== OPCION_FICHA_FISICA.clave)?.clave ?? null;
  const elegirOpcion = (o: OpcionDeTratamiento) => {
    if (vista === "casi-iguales") {
      setCriterio(o.conserva ?? "todas");
      return;
    }
    if (o.clave === OPCION_FICHA_FISICA.clave) {
      // La marca se guarda como decisión propia: si hay otra abierta (lista o de otro tratamiento) no se pisa.
      h.setEnFicha(true);
      h.setForm((f) => ({ ...f, id: esFichaFisica(h.decision) ? f.id : "", action_type: "ignore_rule", target_variable: "" }));
      return;
    }
    if (h.enFicha) h.setEnFicha(false);
    h.setForm((f) => {
      const ignorar = o.accion === "ignore_rule";
      const conPregunta = ["replace_value", "set_value", "recode_map", "nullify_fields", "normalize_value", "impute_value", "complete_select_multiple_hierarchy", "adjust_select_multiple"].includes(o.accion);
      return {
        ...f,
        action_type: o.accion,
        use_all_cases: ignorar ? true : f.use_all_cases,
        scope_mode: ignorar ? "all" : f.scope_mode,
        target_variable: conPregunta ? f.target_variable || pregunta?.variable || h.variables[0] || "" : "",
      };
    });
  };

  const marcados = useMemo(() => new Set(h.form.target_case_ids), [h.form.target_case_ids]);
  // Los casos que la regla marca (`n_casos_total` del detalle), no los que trae una página.
  const nCasos = vista === "casi-iguales" ? pares.length : totalDeCasos(h.drill) ?? (tabla.filas.length || h.elegido?.n || 0);
  const nMarcados = vista === "casi-iguales" ? pares.filter((p) => aMano[p.clave]).length : tabla.filas.filter((f) => f.id && marcados.has(f.id)).length;
  const rotulos = rotulosDeAlcance(nCasos, nMarcados, vista);
  const efectoListo = h.efecto.fase === "listo" ? h.efecto.efecto : h.efecto.fase === "midiendo" ? h.efecto.anterior : null;
  const alcanceDeLaRegla = efectoListo?.alcance
    ?? seguimientoLista?.alcance
    ?? (h.reglaDelCatalogo?.tabla && h.reglaDelCatalogo.tabla !== "principal" ? "encuestado" : null);
  const todosElegido = vista === "casi-iguales" ? paresTodos : h.form.use_all_cases;
  const alcance: AlcanceDeDecision = {
    ...rotulos,
    todosElegido,
    bloqueado: h.form.action_type === "ignore_rule" && !h.enFicha,
    onCambiar: (todos) => {
      if (vista === "casi-iguales") {
        setParesTodos(todos);
        return;
      }
      h.setForm((f) => ({ ...f, use_all_cases: todos, scope_mode: todos ? "all" : "selected" }));
    },
    linea: vista === "casi-iguales" ? lineaDeAlcanceDePares({
      conservar: criterio !== "todas",
      nExcluidas: h.form.target_case_ids.length,
      nPares: paresTodos ? pares.length : pares.filter((p) => aMano[p.clave]).length,
      sinResolver: (paresTodos ? pares : pares.filter((p) => aMano[p.clave])).filter((p) => !conservados[p.clave]).length,
    }) : h.enFicha ? (
      todosElegido
        ? `Los casos que la regla marca hoy: ${conteo(nCasos, "caso", "casos")}.`
        : nMarcados > 0
          ? `Solo ${nMarcados === 1 ? "el caso marcado" : `los ${conteo(nMarcados, "caso", "casos")} marcados`}.`
          : "Marca los casos en la tabla."
    ) : lineaDeAlcance({
      accion: h.form.action_type,
      todos: todosElegido,
      n: nCasos,
      marcados: nMarcados,
      alcance: alcanceDeLaRegla,
      unidad: h.elegido?.unidad ?? "casos",
    }),
  };
  const marcar = (id: string) => h.setForm((f) => {
    const siguientes = f.target_case_ids.includes(id) ? f.target_case_ids.filter((x) => x !== id) : [...f.target_case_ids, id];
    return { ...f, target_case_ids: siguientes, use_all_cases: false, scope_mode: "selected" };
  });
  const marcarTodos = (marcar: boolean) => h.setForm((f) => ({
    ...f,
    target_case_ids: marcar ? tabla.filas.map((x) => x.id).filter((x): x is string => x !== null) : [],
    use_all_cases: marcar ? f.use_all_cases : true,
    scope_mode: marcar ? f.scope_mode : "all",
  }));

  const readiness = getDecisionReadiness(h.form);
  const nSinId = h.form.use_all_cases ? h.filasDeCasos.filter((f) => f.id === null).length : h.form.target_case_ids.filter(esFilaSinId).length;
  const causaNoGuardar = h.enFicha
    ? causaDeFicha({ todos: h.form.use_all_cases, marcados: nMarcados, sinId: nSinId, total: h.filasDeCasos.length })
    : readiness.ready ? null : causaEnPantalla(readiness.issues[0] ?? "", rotulos.todos);
  const etiquetaDeLaPregunta = h.form.target_variable ? etiquetas[h.form.target_variable] ?? h.form.target_variable : pregunta?.etiqueta ?? null;
  let efecto: LineaDeEfecto;
  let efectoOcupado = false;
  if (h.enFicha) {
    const nFicha = h.form.use_all_cases ? h.filasDeCasos.filter((f) => f.id !== null).length : nMarcados;
    efecto = { texto: lineaDeFicha(nFicha) };
  } else if (h.efecto.fase === "listo") {
    efecto = lineaDeEfecto(h.efecto.efecto, { etiquetaPregunta: etiquetaDeLaPregunta, valorAsignado: h.form.set_value || null });
  } else if (h.efecto.fase === "midiendo") {
    efectoOcupado = true;
    efecto = h.efecto.anterior
      ? lineaDeEfecto(h.efecto.anterior, { etiquetaPregunta: etiquetaDeLaPregunta, valorAsignado: h.form.set_value || null })
      : { texto: "Midiendo el efecto de la decisión." };
  } else if (h.efecto.fase === "incompleto") {
    efecto = { texto: causaEnPantalla(h.efecto.causa, rotulos.todos) };
  } else if (h.efecto.fase === "error") {
    efecto = { texto: `No se pudo medir el efecto: ${h.efecto.mensaje}` };
  } else {
    efecto = { texto: "" };
  }
  const avisos: AvisosDeDecision = {
    decidida: decisionLista && h.decision?.id === decisionLista.id
      ? `Decidida el ${fechaCorta(decisionLista.updated_at) ?? "día de su registro"}${decisionLista.rationale ? `: ${decisionLista.rationale}` : "."}`
      : null,
    noAplicable: lineaNoAplicable(decisionLista),
    casosNuevos: avisoDeCasosNuevos(seguimientoLista),
    yaNoMarca: lineaDeCasosQueYaNoMarca(seguimientoLista),
  };
  const marcaDeFicha = h.decision && esFichaFisica(h.decision)
    ? {
        decision: h.decision,
        texto: `${conteo(h.decision.target_case_ids?.length ?? 0, "caso pendiente", "casos pendientes")} de la ficha física desde el ${fechaCorta(h.decision.updated_at) ?? "día de su registro"}.`,
      }
    : null;
  const hayOtro = !!siguientePorDecidir(h.elementos, elegidoId);
  const frecuentes = useMemo(
    () => motivosFrecuentes((data?.decision_draft ?? []).map((d) => d.rationale), h.form.action_type),
    [data?.decision_draft, h.form.action_type],
  );

  // --- La cola: su cajón con la mesa angosta y los atajos ----------------------
  const idCola = useId();
  const cola = useColaPlegable();
  const cerrarCola = cola.cerrar;
  const elegirDeLaCola = useCallback((id: string) => {
    elegirHallazgo(id);
    cerrarCola(false);
  }, [cerrarCola, elegirHallazgo]);
  const orden = useMemo(() => ordenDeLaCola(h.elementos, pestanaCola, clase), [clase, h.elementos, pestanaCola]);
  const anterior = vecinoEnLaCola(orden, elegidoId, -1);
  const siguiente = vecinoEnLaCola(orden, elegidoId, 1);
  const decisionALaVista = !!h.elegido && h.casos.fase === "lista";
  // Una cifra pulsada mientras se leen los casos espera a la Decisión (H11).
  const cifraEnEspera = useTratamientoEnEspera(elegidoId, decisionALaVista && !h.guardando && !h.auditando, opciones, elegirOpcion);
  useAtajosDeHallazgos(fase.tipo === "con-hallazgos" && vistaPedida === "regla" && !panelCaso.abierto && !!h.elegido, (atajo) => {
    if (atajo.tipo === "siguiente" && siguiente) elegirHallazgo(siguiente);
    if (atajo.tipo === "anterior" && anterior) elegirHallazgo(anterior);
    if (atajo.tipo !== "tratamiento" || h.guardando || h.auditando) return;
    if (decisionALaVista) {
      const o = tratamientoDeCifra(opciones, atajo.indice);
      if (o) elegirOpcion(o);
    } else if (h.casos.fase !== "error") {
      cifraEnEspera.esperar(atajo.indice);
    }
  });
  const choiceOptions = useMemo(() => buildChoiceOptions(h.drill, h.form.target_variable), [h.drill, h.form.target_variable]);

  // --- Navegación ------------------------------------------------------------
  const abrirCaso = (id: string, lista?: string[]) => {
    setCasosDelPanel(lista ?? null);
    navigate({ pathname: location.pathname, search: searchConCaso(location.search, id) }, { replace: true });
  };
  const cerrarCaso = () => navigate({ pathname: location.pathname, search: searchSinCaso(location.search, recordado ?? elegidoId) }, { replace: true });
  const irACaso = (id: string) => navigate({ pathname: location.pathname, search: searchConCaso(location.search, id) }, { replace: true });
  const verRegla = () => irAPestana("reglas", undefined, h.reglaDelCatalogo ? { familia: h.reglaDelCatalogo.familia, foco: h.reglaDelCatalogo.id } : {});
  const revisarControles = () => navigate({
    pathname: location.pathname,
    search: searchConPanel(searchDePestana(location.search, "reglas"), PANEL_OPERATIVO_VALIDACION),
  });
  const casosDelHallazgo = useMemo(() => tabla.filas.map((f) => f.id).filter((x): x is string => x !== null), [tabla.filas]);
  const pendientes = useMemo(() => new Map(h.elementos.map((e) => [e.id, e.pendiente])), [h.elementos]);
  // Lo que la tabla ya sabe del caso abierto: el título del panel no espera a leerlo (V-05).
  const conocido = useMemo(() => {
    if (!casoAbierto) return null;
    return tabla.filas.find((f) => f.id === casoAbierto)?.contexto
      ?? pares.flatMap((p) => p.miembros).find((m) => m.id === casoAbierto)?.contexto
      ?? null;
  }, [casoAbierto, pares, tabla.filas]);

  // --- Cabecera, avisos y auditoría en curso ------------------------------------
  const sinAuditar = fase.tipo === "sin-auditar";
  const causaAuditar = h.controlesSinAplicar
    ? "Los controles del operativo tienen cambios sin aplicar."
    : fase.tipo === "sin-plan"
      ? "El plan del formulario todavía no se leyó."
      : undefined;
  // La mesa sin hallazgo que abrir es una superficie con su propia acción y su avance: la cabecera no los repite.
  const superficieUnica = fase.tipo === "sin-plan" || fase.tipo === "sin-auditar" || fase.tipo === "sin-hallazgos" || fase.tipo === "sin-reglas-evaluadas";
  const auditoria = h.auditando ? {
    linea: lineaDeAuditoria(
      h.catalogo?.completo.n_activas ?? null,
      fase.tipo === "sin-auditar" ? null : h.cifras?.n_casos_evaluados ?? null,
      formatoConteo,
    ),
    detalle: avanceDeAuditoria.detalle,
    porcentaje: avanceDeAuditoria.porcentaje,
    onCancelar: () => void h.cancelarAuditoria(),
  } : null;
  let accionesDeCabecera: ReactNode;
  if (auditoria && !superficieUnica) {
    accionesDeCabecera = (
      <AuditoriaEnCurso
        {...auditoria}
        nota={fase.tipo === "con-hallazgos" ? notaDelResultadoAnterior(fechaCorta(h.catalogo?.completo.auditada_en ?? null)) : null}
      />
    );
  } else if (!(superficieUnica && (sinAuditar || fase.tipo === "sin-plan" || h.auditando))) {
    accionesDeCabecera = (
      <>
      {fase.tipo === "con-hallazgos" ? (
        <Segmentado<VistaDeHallazgos>
          etiqueta="Lectura de los hallazgos"
          valor={vistaPor}
          opciones={[{ valor: "regla", rotulo: "Por regla" }, { valor: "caso", rotulo: "Por caso" }]}
          onCambio={cambiarVista}
        />
      ) : null}
      <PulsoButton
        variant="secondary"
        disabled={fase.tipo === "cargando" || fase.tipo === "error" || h.auditando || !!causaAuditar}
        title={causaAuditar || "Volver a auditar"}
        onClick={() => void h.auditar()}
      >
        <RefreshCw size={14} aria-hidden="true" />
        <span className="pulso-hz-auditar-rotulo">Volver a auditar</span>
      </PulsoButton>
      </>
    );
  }
  const cabeceraNodo = (
    <CabeceraDeTransicion
      pestana="hallazgos"
      estado={cabecera.estado}
      cifras={cabecera.cifras}
      pendientes={cabecera.pendientes}
      acciones={accionesDeCabecera}
    />
  );
  const preservadas = describirDecisionesPreservadas(data?.decisiones_preservadas);
  const grupos = lineasDeGruposRepetidos(h.cifras);
  // Con la base cerrada y nada cambiado después, decidir ya no pide volver a Cierre.
  const situacion = data ? situacionDeLaBase(data, normalizarCierre(data.cierre)) : null;
  const cerradaEl = situacion?.tipo === "cerrada" ? fechaCorta(situacion.cerradaEn) : null;
  const listaParaCerrar = situacion?.tipo !== "cerrada" && !!data?.summary?.ready_to_finalize && fase.tipo === "con-hallazgos";
  const avisosDeLaMesa = h.error || h.aviso || h.controlesSinAplicar || preservadas || grupos.length || listaParaCerrar || cerradaEl ? (
    <div className="pulso-hz-franja-avisos">
      {h.error ? <ErrorBlock label="No se pudo completar la acción" detail={h.error} /> : null}
      {h.aviso ? <Alert kind="info">{h.aviso}</Alert> : null}
      {cerradaEl ? <p className="pulso-hz-base-cerrada">{`Base cerrada el ${cerradaEl}`}</p> : null}
      {listaParaCerrar ? (
        <Alert kind="info" acciones={<PulsoButton variant="secondary" size="sm" onClick={() => irAPestana("cierre")}>Ir a Cierre</PulsoButton>}>
          Las decisiones están listas: la base se puede cerrar.
        </Alert>
      ) : null}
      {h.controlesSinAplicar ? (
        <Alert kind="warn" acciones={<PulsoButton variant="link" size="sm" onClick={revisarControles}>Revisar los controles</PulsoButton>}>
          Los controles del operativo tienen cambios sin aplicar: no se puede auditar hasta aplicarlos en Reglas.
        </Alert>
      ) : null}
      {preservadas ? <Alert kind={preservadas.tone === "warn" ? "warn" : "info"}>{preservadas.texto}</Alert> : null}
      {grupos.map((g) => <Alert key={g} kind="info">{g}.</Alert>)}
    </div>
  ) : undefined;
  // --- Estados sin hallazgo abierto ------------------------------------------
  if (fase.tipo === "cargando") {
    return (
      <MesaDePestana grupo="validacion/hallazgos" columnas={3} cabecera={cabeceraNodo}>
        <EsqueletoDeHallazgos />
      </MesaDePestana>
    );
  }
  if (fase.tipo === "error") {
    return (
      <MesaDePestana grupo="validacion/hallazgos" columnas={3} cabecera={cabeceraNodo}>
        <div className="pulso-hz-error pulso-hz-error--mesa">
          <ErrorBlock
            label="No se pudo leer la cola de hallazgos"
            causa={causaDelError(fase.mensaje)}
            queda="Las decisiones ya guardadas no cambiaron."
            identificador={identificadorDelError(fase.mensaje)}
            acciones={(
              <PulsoButton variant="primary" size="lg" onClick={() => void h.recargar()}>
                <RefreshCw size={14} aria-hidden="true" />
                Reintentar
              </PulsoButton>
            )}
          />
        </div>
      </MesaDePestana>
    );
  }
  if (superficieUnica) {
    const auditada = fase.tipo === "sin-hallazgos" || fase.tipo === "sin-reglas-evaluadas";
    const nReglas = h.cifras?.n_reglas_evaluadas ?? h.catalogo?.completo.n_activas ?? null;
    const nCasosAuditados = h.cifras?.n_casos_evaluados ?? null;
    const fechaAuditoria = fechaCorta(h.catalogo?.completo.auditada_en ?? null);
    const reglasTexto = nReglas !== null ? conteo(nReglas, "regla", "reglas") : null;
    const verSinEvaluar = () => irAPestana("reglas", undefined, { familia: FAMILIA_SIN_EVALUAR });
    let titulo: string;
    let descripcion: string;
    let accion: ReactNode = null;
    let icono: ReactNode = <ListChecks size={20} />;
    if (fase.tipo === "sin-plan") {
      titulo = "Sin plan de reglas";
      descripcion = "La auditoría necesita el plan de reglas, y el formulario todavía no se leyó en Reglas.";
      accion = <PulsoButton variant="primary" size="lg" onClick={() => irAPestana("reglas")}>Ir a Reglas</PulsoButton>;
    } else if (fase.tipo === "sin-auditar") {
      titulo = "La base no se ha auditado";
      descripcion = `La cola de hallazgos aparece al auditar${reglasTexto ? `: ${reglasTexto} sobre los casos de la base` : ""}.`;
      accion = (
        <PulsoButton variant="primary" size="lg" disabled={h.auditando || !!causaAuditar} title={causaAuditar} onClick={() => void h.auditar()}>
          <Play size={14} aria-hidden="true" />
          Auditar
        </PulsoButton>
      );
    } else if (fase.tipo === "sin-reglas-evaluadas") {
      titulo = "No hay reglas evaluadas";
      descripcion = "La auditoría no evaluó ninguna regla.";
      accion = <PulsoButton variant="primary" size="lg" onClick={verSinEvaluar}>Ver las reglas sin evaluar</PulsoButton>;
    } else {
      icono = <CheckCircle2 size={20} />;
      titulo = "Ninguna regla encontró casos";
      descripcion = `${nCasosAuditados === 1 ? "Se revisó" : "Se revisaron"} ${nCasosAuditados !== null ? conteo(nCasosAuditados, "caso", "casos") : "los casos"}${reglasTexto ? ` con ${reglasTexto}` : ""}${fechaAuditoria ? ` el ${fechaAuditoria}` : ""}. No hay nada que decidir.`;
      accion = (
        <PulsoButton variant="primary" size="lg" onClick={() => irAPestana("cierre")}>
          <FileCheck2 size={14} aria-hidden="true" />
          Ir a Cierre
        </PulsoButton>
      );
    }
    return (
      <MesaDePestana grupo="validacion/hallazgos" columnas={2} cabecera={cabeceraNodo} avisos={avisosDeLaMesa}>
        <EstadoDeLaMesa
          icono={icono}
          titulo={titulo}
          descripcion={descripcion}
          accion={accion}
          auditoria={auditoria}
          catalogo={catalogoCompleto}
          auditada={auditada}
          sinPlan={fase.tipo === "sin-plan"}
          aplicadas={auditada ? h.cifras?.n_reglas_evaluadas ?? null : null}
          onVerReglas={() => irAPestana("reglas")}
          onVerSinEvaluar={verSinEvaluar}
        />
      </MesaDePestana>
    );
  }

  // --- Con hallazgos -----------------------------------------------------------
  const sinCasos = h.cifras && h.cifras.n_reglas_con_casos !== null ? Math.max(0, h.cifras.n_reglas_evaluadas - h.cifras.n_reglas_con_casos) : null;
  const elegido = h.elegido;
  const cifra = elegido ? cifraDelHallazgo(h.reglaDelCatalogo, elegido.n, elegido.unidad) : null;
  // Una sección no tiene el otro sentido ("le correspondía y está vacía"): lo cubren sus preguntas.
  const sentidos = vista === "salto" && !deSeccion ? sentidosDelSalto(h.catalogo?.completo ?? null, h.reglaDelCatalogo) : null;
  const enCola = new Set(h.elementos.map((e) => e.id));
  const estadoCentro = h.casos.fase === "error" ? "error" : h.casos.fase === "lista" ? "lista" : "cargando";

  const panelDelCaso = (
    <PanelCaso
      abierto={panelCaso.abierto}
      idCaso={casoAbierto}
      idHallazgo={recordado ?? elegidoId}
      conocido={conocido}
      casos={casosDelPanel ?? casosDelHallazgo}
      rotuloDeLosCasos={vistaPor === "caso" ? "casos de la tabla" : undefined}
      pendientes={pendientes}
      decisiones={data?.decision_draft ?? []}
      baseNombre={h.baseNombre}
      onIr={irACaso}
      onCerrar={cerrarCaso}
      onVerEnRespuestas={() => navigate(RESPUESTAS)}
      onCorregida={() => void h.recargar({ silenciosa: true })}
    />
  );
  if (vistaPor === "caso") {
    return (
      <>
        <MesaDePestana grupo="validacion/hallazgos" columnas={2} cabecera={cabeceraNodo} avisos={avisosDeLaMesa}>
          <MatrizPorCaso
            lectura={porCaso}
            baseNombre={h.baseNombre}
            ocupado={h.releyendo || h.auditando}
            onReintentar={() => setReintentoPorCaso((n) => n + 1)}
            onAbrirCaso={(id, lista) => abrirCaso(id, lista)}
            onVerHallazgo={verHallazgoDeRegla}
          />
        </MesaDePestana>
        {panelDelCaso}
      </>
    );
  }

  return (
    <>
      <MesaDePestana grupo="validacion/hallazgos" columnas={3} cabecera={cabeceraNodo} avisos={avisosDeLaMesa}>
        {/* Con la mesa ancha, la columna de la cola; con la angosta, su cajón (hallazgos.css). */}
        <div id={idCola} ref={cola.cajon} className="pulso-hz-cola-cajon" data-abierta={cola.abierta ? "" : undefined}>
          <Cola
            elementos={h.elementos}
            elegido={elegidoId}
            pestana={pestanaCola}
            onPestana={setPestanaCola}
            clase={clase}
            onClase={setClase}
            onElegir={elegirDeLaCola}
            sinCasos={sinCasos}
            onVerReglas={() => irAPestana("reglas")}
            ocupada={h.releyendo || h.auditando}
          />
        </div>
        {elegido ? (
          <CentroDelHallazgo
            titulo={elegido.nombre}
            n={elegido.n}
            unidad={elegido.unidad}
            distribuible={distribuible}
            modo={modoEfectivo}
            onModo={setModo}
            rango={vista === "rango"}
            ocupado={h.releyendo || h.auditando}
            estado={estadoCentro}
            mensajeError={h.casos.fase === "error" ? h.casos.mensaje : undefined}
            onReintentar={h.reintentarCasos}
            onSiguiente={hayOtro ? h.omitir : undefined}
            clave={elegido.id}
            navegador={(
              <NavegadorDeCola
                idCola={idCola}
                abierta={cola.abierta}
                onAlternar={cola.alternar}
                porDecidir={h.elementos.filter((e) => e.pendiente).length}
                onAnterior={anterior ? () => elegirHallazgo(anterior) : undefined}
                onSiguiente={siguiente ? () => elegirHallazgo(siguiente) : undefined}
              />
            )}
            cabecera={(
              <CabeceraDelHallazgo
                narrativa={elegido.narrativa}
                nombre={elegido.nombre}
                origen={elegido.origen}
                n={elegido.n}
                unidad={elegido.unidad}
                cifra={cifra}
                onVerRegla={verRegla}
                pautas={estadoCentro === "lista" ? pautas?.revisar ?? [] : []}
                coincidentes={elegido.coincidentes.map((c) => c.nombre)}
              />
            )}
            pautas={estadoCentro === "lista" && filtroFuera.length ? <AvisoFiltroFueraDeLista filtros={filtroFuera} /> : null}
          >
            {sentidos ? <SentidosDelSalto sentidos={sentidos} enCola={enCola} onAbrir={elegirHallazgo} /> : null}
            {distribuible && modoEfectivo === "distribucion" ? (
              <DistribucionDelHallazgo lectura={distribucion} limites={h.limites} tono={tono} etiqueta={pregunta?.etiqueta ?? ""} />
            ) : null}
            {vista === "casi-iguales" ? (
              <HallazgoCasiIguales
                pares={pares}
                conservados={conservados}
                editable={criterio !== "todas"}
                onConservar={(par, id) => setAMano((m) => ({ ...m, [par.clave]: id }))}
                onAbrirCaso={abrirCaso}
              />
            ) : (
              <TablaDeCasos
                columnas={tabla.columnas}
                filas={tabla.filas}
                marcados={marcados}
                onMarcar={marcar}
                onMarcarTodos={marcarTodos}
                onAbrirCaso={(id) => abrirCaso(id)}
                tono={tono}
                marcable={h.form.action_type !== "ignore_rule" || h.enFicha}
                causaNoMarcable={'"Dejar como está" cubre todos los casos. Elige otro tratamiento para marcar algunos.'}
              />
            )}
          </CentroDelHallazgo>
        ) : null}
        {elegido && h.casos.fase === "error" ? (
          <DecisionVacia titulo="Sin casos a la vista" descripcion="Se habilita cuando carguen los casos del hallazgo." />
        ) : elegido && estadoCentro === "cargando" ? (
          <DecisionEnCarga cifraEnEspera={cifraEnEspera.espera?.indice ?? null} />
        ) : elegido ? (
          <Decision
            opciones={opciones}
            elegida={opcionElegida}
            onElegir={elegirOpcion}
            tituloOpciones={vista === "casi-iguales" ? "Cuál se conserva" : "Tratamiento"}
            alcance={alcance}
            form={h.form}
            setForm={h.setForm}
            variables={h.variables}
            etiquetas={etiquetas}
            choiceOptions={choiceOptions}
            numerica={!!pregunta?.numerica && (!h.form.target_variable || h.form.target_variable === pregunta.variable)}
            avisos={avisos}
            efecto={efecto}
            efectoOcupado={efectoOcupado}
            causaNoGuardar={causaNoGuardar}
            guardando={h.guardando || h.auditando}
            onGuardar={() => void h.guardar("ready")}
            onOmitir={h.omitir}
            hayOtro={hayOtro}
            decisionLista={decisionLista}
            onIncluirCasosNuevos={(d) => void h.incluirCasosNuevos(d)}
            onEliminar={(d) => void h.eliminar(d)}
            decisiones={h.decisiones}
            decisionAbierta={h.decision}
            onAbrirDecision={h.abrirDecision}
            marcaDeFicha={marcaDeFicha}
            frecuentes={frecuentes}
            clave={elegido.id}
          />
        ) : (
          <DecisionVacia titulo="Sin hallazgo elegido" descripcion="Elige un hallazgo de la cola para decidir." />
        )}
      </MesaDePestana>
      {panelDelCaso}
    </>
  );
}
