// Pestaña Plantillas de Procesamiento > Gráficos (checklist-pestana-plantillas-2026-11-11; prototipo aprobado el
// 2026-11-11 en tmp/prototipo-plantillas). A la izquierda, el menú de plantillas y las guardadas en el proyecto; a la
// derecha, el contenido del informe por sección y pregunta, en el orden del cuestionario. Lo que se deja fuera y el
// gráfico de cada pregunta viven en `scope_rules` (modeloPlantillas.ts) y el plan sugerido los respeta al crear las
// láminas. Reemplaza al popover "Armar desde" en la base activa. Segunda pasada (G5): el menú va en la columna de
// partes del kit, el adelanto dibuja las láminas con los colores y los logos de la plantilla, las secciones y preguntas
// se leen al pedirlas (una vez por plantilla) y reemplazar el informe se deshace desde el toast.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListChecks, Loader2, Plus } from "../../../vendor/lucide-react";
import { apiGraficosPlanSugerido, apiGraficosTemplates } from "../../../api/client";
import { apiPlannerEstado } from "../../../api/planner";
import { apiGraficosPpt } from "../../../api/graficos";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import type { PlanSugeridoAplicable } from "../armarDesde/aplicarPlanSugerido";
import { apiGraficosEstructuraInforme, type EstructuraDelInforme, type SeccionDelInforme } from "../../../api/graficosEstructura";
import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { Panel } from "../../../components/Panel";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoInput } from "../../../components/PulsoInput";
import { TabHeading } from "../../../components/TabHeading";
import { toast } from "../../../components/toasterStore";
import { PROCESAMIENTO_PESTANAS } from "../../../lib/navegacion/catalogos/procesamiento";
import { formatoConteo } from "../../../lib/formatoNumero";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { useAlternaAlCambiar } from "../../../components/useAlternaAlCambiar";
import "../../../components/cambio-de-seleccion.css";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { useOptionalProjectShell } from "../../project/ProjectShell";
import { usePlanStore } from "../store";
import { agrupadorDelPlan } from "../historialAgrupado";
import { buildGraficosConfigFromStore } from "../configSnapshot";
import { usePptStyleProfiles } from "../usePptStyleProfiles";
import { useGraficosRegistry } from "../useGraficosRegistry";
import { useVariables } from "../useVariables";
import { conBaseFijada } from "../fijarBase";
import { identidadDelPlan, perfilResuelto } from "../armarDesde/aplicarPlanSugerido";
import { clonePlanWithFreshIds } from "../armarDesde/clonarPlanSugerido";
import { plantillaInicial, plantillaPorId, type PlantillaInforme } from "./catalogoPlantillas";
import { cambiosDeIdentidad, configDePlantilla, nombreDeEstilo, perfilVigente } from "./identidadDePlantilla";
import {
  conExclusion,
  conGrafico,
  conPlantillaElegida,
  conPlantillaGuardada,
  conPlantillaReusada,
  conSeleccion,
  estadoSeccion,
  exclusionesDe,
  graficosDe,
  plantillasGuardadasDe,
  preguntasVisibles,
  resumenInforme,
  sinPlantillaGuardada,
  type FiltroPreguntas,
} from "./modeloPlantillas";
import { EstructuraYFormato } from "./EstructuraYFormato";
import { avisoDeReemplazo, estructuraDePlantilla, seleccionSinLeer } from "./modeloAdelanto";
import { formatoDePlantilla, textosDelAdelanto } from "./modeloAdelantoVisual";
import { useFormatoVigente } from "../formato/useFormatos";
import { avisoDeReemplazoHecho, reemplazoEsElUltimoPaso } from "./deshacerReemplazo";
import { MenuPlantillas } from "./MenuPlantillas";
import { SeccionPlantilla } from "./SeccionPlantilla";
import { pedidoDeInformeAparte } from "./informeAparte";
import { textoSinMotor } from "../../../api/motorDisponible";
import "./marcasPlantilla.css";
import "./plantillas.css";

type Carga = { fase: "sin-leer" } | { fase: "cargando" } | { fase: "lista"; estructura: EstructuraDelInforme } | { fase: "error"; mensaje: string };

const FILTROS: Array<{ clave: FiltroPreguntas; rotulo: string }> = [
  { clave: "todas", rotulo: "Todas" },
  { clave: "dentro", rotulo: "En el informe" },
  { clave: "fuera", rotulo: "Fuera" },
];

const ICONO_PESTANA = PROCESAMIENTO_PESTANAS.graficos.find((p) => p.key === "plantillas")?.icon ?? ListChecks;

const mensajeDeError = (e: unknown) => {
  const raw = (e as Error)?.message || "";
  return textoSinMotor(raw) || /timeout|aborted/i.test(raw)
    ? "Se cortó la conexión con el servidor de la app. Se puede intentar de nuevo."
    : raw || "No se pudo leer el cuestionario.";
};

export default function PestanaPlantillas() {
  const reglas = usePlanStore((s) => s.scopeRules);
  const setScopeRules = usePlanStore((s) => s.setScopeRules);
  const planActual = usePlanStore((s) => s.plan);
  const aplicarPlanSugerido = usePlanStore((s) => s.aplicarPlanSugerido);
  const presets = usePlanStore((s) => s.presets);
  const paletas = usePlanStore((s) => s.paletas);
  const overridesReusables = usePlanStore((s) => s.overridesReusables);
  const logosPropios = usePlanStore((s) => Object.keys(s.estiloCliente.logos ?? {}).length);
  const { profiles: perfiles } = usePptStyleProfiles();
  const formatoVigente = useFormatoVigente();
  const { registry } = useGraficosRegistry();
  const { variables, multi, relacionBases } = useVariables();
  const { irA } = useSeccion("procesamiento");
  const shell = useOptionalProjectShell();
  // Sin plantilla elegida, la de partida sale de lo que el estudio dice de sí mismo: nombre y ruta del proyecto, la Ficha
  // del estudio (nombre, código y cliente). Un RMS guardado como "rms.pulso" con cliente
  // ACNUR parte de la plantilla ACNUR. Mientras se lee la ficha no se pide la estructura de una plantilla que puede cambiar.
  const [ficha, setFicha] = useState<{ nombre: string; texto: string } | null>(null);
  useEffect(() => {
    let vivo = true;
    apiPlannerEstado()
      .then((e) => {
        const { nombre, codigo, cliente } = e.planner.estudio;
        if (vivo) setFicha({ nombre: nombre ?? "", texto: [nombre, codigo, cliente].join(" ") });
      })
      .catch(() => { if (vivo) setFicha({ nombre: "", texto: "" }); });
    return () => { vivo = false; };
  }, []);
  const identidadProyecto = [shell?.project.status.name, shell?.project.status.path, ficha?.texto].filter(Boolean).join(" ");
  const esperandoFicha = ficha === null && !plantillaPorId(typeof reglas.plantilla_elegida === "string" ? reglas.plantilla_elegida : null);

  const territorio = registry?.graficadores.find((g) => g.feature_kind === "territorial_coverage" || g.requisito === "territorial_coverage");
  const hayTerritorio = territorio?.available === true;
  const motivoSinTerritorio = territorio?.disabled_reason || "Requiere Hojas de ruta y Monitoreo territorial en el proyecto.";

  const plantilla = plantillaInicial(reglas.plantilla_elegida, identidadProyecto);
  const guardadas = plantillasGuardadasDe(reglas);
  const exclusiones = exclusionesDe(reglas);
  const graficos = graficosDe(reglas);

  const [carga, setCarga] = useState<Carga>({ fase: "sin-leer" });
  // Elegir una plantilla sólo muestra su adelanto (Gonzalo, 2026-11-12): el cuestionario se lee cuando el analista lo
  // pide, porque cada lectura arma el plan completo en el backend. Guarda el id de la plantilla pedida.
  const [lecturaPedida, setLecturaPedida] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [filtro, setFiltro] = useState<FiltroPreguntas>("todas");
  const [busqueda, setBusqueda] = useState("");
  // Al elegir otro "Mostrar" la lista funde su cuerpo; escribir en el buscador no lo dispara (un fundido por tecla parpadea).
  const cambioDeFiltro = useAlternaAlCambiar(filtro);
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [creando, setCreando] = useState(false);
  const [errorCrear, setErrorCrear] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [nombreNueva, setNombreNueva] = useState("");
  const pedido = useRef(0);
  // Lo ya leído por plantilla: volver a una plantilla no repite la lectura (cada una arma el plan en el backend).
  const leidas = useRef(new Map<string, EstructuraDelInforme>());
  const informeAparte = useGeneracion({ titulo: "Informe aparte", modulo: "Procesamiento", articulo: "el", formato: "pptx" });

  // Las secciones y preguntas se leen al pedirlas y una sola vez por plantilla: encender o apagar preguntas no las vuelve
  // a pedir, y volver a una plantilla ya leída muestra lo leído sin pedirlo de nuevo (G5, segunda pasada).
  const pedida = lecturaPedida === plantilla.id || leidas.current.has(plantilla.id);
  const leer = pedida && !plantilla.enBlanco && !esperandoFicha;
  useEffect(() => {
    const n = ++pedido.current;
    if (!leer) { setCarga((c) => (c.fase === "sin-leer" ? c : { fase: "sin-leer" })); return; }
    const previa = leidas.current.get(plantilla.id);
    if (previa) { setCarga({ fase: "lista", estructura: previa }); return; }
    setCarga({ fase: "cargando" });
    apiGraficosEstructuraInforme(configDePlantilla(buildGraficosConfigFromStore(), plantilla))
      .then((estructura) => {
        leidas.current.set(plantilla.id, estructura);
        if (n === pedido.current) setCarga({ fase: "lista", estructura });
      })
      .catch((e) => { if (n === pedido.current) setCarga({ fase: "error", mensaje: mensajeDeError(e) }); });
  }, [leer, intento, plantilla.id, plantilla.config]);

  // Identidad (checklist-plantillas-validez, ítem 4): lo que "Crear láminas" cambia en estilo, paletas, ajustes y logos.
  // Mientras no llegan los perfiles de estilo no se sabe qué trae la plantilla: no se puede crear todavía.
  const idPerfilNuevo = plantilla.enBlanco ? "" : String(plantilla.config.profile_id ?? "");
  const perfilNuevo = idPerfilNuevo ? perfiles.find((p) => p.name === idPerfilNuevo) ?? null : null;
  const perfilActual = perfiles.find((p) => p.name === perfilVigente(reglas)) ?? null;
  const identidadPendiente = !!idPerfilNuevo && !perfilNuevo;
  const cambiosIdentidad = useMemo(
    () => (identidadPendiente ? [] : cambiosDeIdentidad({ presets, paletas, overridesReusables, scopeRules: reglas }, perfilActual, perfilNuevo, {
      logosPropios,
      mantieneIdentidad: plantilla.enBlanco,
    })),
    [identidadPendiente, presets, paletas, overridesReusables, reglas, perfilActual, perfilNuevo, logosPropios, plantilla.enBlanco],
  );
  const pisaIdentidad = cambiosIdentidad.some((c) => c.pisa);

  const secciones = useMemo(
    () => (carga.fase === "lista" ? conSeleccion(carga.estructura, exclusiones, graficos) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [carga, reglas],
  );
  const resumen = resumenInforme(secciones, carga.fase === "lista" ? carga.estructura.laminasFijas : 0);

  const cambiar = useCallback((f: (r: Record<string, unknown>) => Record<string, unknown>) => {
    setScopeRules(f(usePlanStore.getState().scopeRules));
  }, [setScopeRules]);

  function elegirPlantilla(p: PlantillaInforme) {
    if (p.requiereTerritorio && !hayTerritorio) return;
    cambiar((r) => conPlantillaElegida(r, p.id));
  }

  function volverALeer() {
    leidas.current.delete(plantilla.id);
    setIntento((i) => i + 1);
  }

  function alternarSeccion(s: SeccionDelInforme) {
    const fuera = estadoSeccion(s) !== "ninguna";
    cambiar((r) => conExclusion(r, s.preguntas.map((q) => q.ref), fuera));
  }

  function alternarAbierta(titulo: string) {
    setAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(titulo)) next.delete(titulo); else next.add(titulo);
      return next;
    });
  }

  // El plan de la plantilla, listo para aplicar o para exportar aparte: plan, estilo e identidad que trae.
  async function planDePlantilla(): Promise<PlanSugeridoAplicable> {
    let plan;
    let perfil = null;
    let identidad = null;
    if (plantilla.enBlanco) {
      const { templates } = await apiGraficosTemplates();
      const vacio = templates.find((t) => t.name === "plan_vacio") ?? templates[0];
      if (!vacio) throw new Error("No se encontró la plantilla en blanco.");
      plan = clonePlanWithFreshIds(vacio.plan);
    } else {
      const perfilId = (plantilla.config.profile_id as string | undefined) ?? "auto";
      const result = await apiGraficosPlanSugerido(configDePlantilla(buildGraficosConfigFromStore(), plantilla));
      plan = clonePlanWithFreshIds(result.plan);
      perfil = perfiles.find((p) => p.name === perfilResuelto(result, perfilId)) ?? null;
      identidad = identidadDelPlan(result, perfilId);
    }
    // Con varias bases, cada pregunta sale con su base escrita (`default$p7`): el plan nuevo no arranca con el aviso
    // "se leen de la base principal sin que el plan lo diga" en cada lámina (fijarBase.ts).
    if (multi) plan = { ...plan, slides: conBaseFijada(plan.slides, variables, relacionBases).slides };
    const cambiaEstilo = !plantilla.enBlanco && nombreDeEstilo(perfilVigente(reglas)) !== nombreDeEstilo(idPerfilNuevo);
    return { plan, perfil, identidad, perfilQueSale: cambiaEstilo ? perfilActual : null };
  }

  // Sin láminas, la plantilla crea el informe. Con láminas, reemplazarlas es una de dos opciones y se dice cuántas son:
  // la otra es el informe aparte (ítem 48, 2026-11-13; antes, "una plantilla siempre reemplaza el informe", 2026-11-11).
  async function crearLaminas() {
    setCreando(true);
    setErrorCrear("");
    try {
      const entrada = await planDePlantilla();
      const planAntes = usePlanStore.getState().plan;
      const antes = planAntes.slides.length;
      // El reemplazo es un paso propio del historial: no se junta con la última edición de un control.
      agrupadorDelPlan.cortar();
      aplicarPlanSugerido(entrada);
      if (antes > 0) avisarReemplazo(planAntes, antes, plantilla.nombre);
      irA("pestana", "laminas");
    } catch (e) {
      setErrorCrear(mensajeDeError(e));
    } finally {
      setCreando(false);
    }
  }

  // Tras reemplazar un informe con láminas, el toast lo deshace con el historial del plan (hallazgo 16). Si después hubo
  // otra edición, deshacer quitaría esa y no el reemplazo: entonces avisa y deja el historial.
  function avisarReemplazo(planAntes: unknown, antes: number, nombre: string) {
    const planAplicado = usePlanStore.getState().plan;
    const { mensaje, detalle } = avisoDeReemplazoHecho(antes, planAplicado.slides.length, nombre);
    toast.exito(mensaje, {
      detalle,
      duracion: 12000,
      accion: {
        label: "Deshacer",
        onSelect: () => {
          const estado = usePlanStore.getState();
          if (reemplazoEsElUltimoPaso(estado, planAntes, planAplicado)) {
            estado.undo();
            toast.info("Informe anterior restaurado", { detalle: antes === 1 ? "1 lámina." : `${antes.toLocaleString("en-US")} láminas.` });
          } else {
            toast.aviso("No se deshizo el reemplazo", { detalle: "El informe cambió después. Se usa Deshacer en Láminas, paso a paso." });
          }
        },
      },
    });
  }

  // El informe aparte: el PowerPoint de la plantilla, con su identidad, generado sobre una copia del estado. Las láminas
  // del proyecto no cambian y el archivo sale por la bandeja de entregables, como cualquier exportación.
  async function crearInformeAparte() {
    setErrorCrear("");
    await informeAparte.ejecutar(async () => {
      const pedido = pedidoDeInformeAparte(usePlanStore.getState(), await planDePlantilla());
      return apiGraficosPpt(pedido.plan, pedido.presets, pedido.wPresets, pedido.config);
    }, { titulo: `Informe aparte con ${plantilla.nombre}`, formato: "pptx" });
  }

  function guardarPlantilla() {
    const nombre = nombreNueva.trim();
    if (!nombre) return;
    cambiar((r) => conPlantillaGuardada(r, nombre, plantilla.id, `pl-${Date.now().toString(36)}`));
    setNombreNueva("");
    setGuardando(false);
  }

  const hayLaminas = planActual.slides.length > 0;
  // Validación de "Crear láminas" (ítem 5): el botón dice por qué no se puede.
  const generandoAparte = informeAparte.estado.fase === "en_curso";
  const motivoNoCrear = creando ? "Creando las láminas."
    : generandoAparte ? "Generando el informe aparte."
    : esperandoFicha ? "Falta leer la Ficha del estudio."
    : carga.fase === "cargando" ? "Faltan las secciones y preguntas del cuestionario."
    : identidadPendiente ? "Falta leer el estilo de la plantilla."
    : carga.fase === "lista" && !plantilla.enBlanco && resumen.preguntas === 0 ? "No hay preguntas dentro del informe."
    : "";
  const puedeCrear = !motivoNoCrear;
  const nombreRepetido = guardadas.some((g) => g.nombre.trim().toLowerCase() === nombreNueva.trim().toLowerCase() && !!nombreNueva.trim());
  const textos = textosDelAdelanto(ficha?.nombre || shell?.project.status.name || "", secciones);
  const formatoNuevo = formatoDePlantilla(plantilla, perfilNuevo, formatoVigente);
  const estructura = estructuraDePlantilla(plantilla, carga.fase === "lista" ? { secciones: resumen.secciones, preguntas: resumen.preguntas } : null);

  return (
    <div
      className="pulso-plantillas"
      data-audit-ready={esperandoFicha ? "false" : carga.fase === "error" ? "vacio:error" : "graficos-plantillas"}
      data-qa-surface="graficos/plantillas"
    >
      <TabHeading eyebrow="Gráficos" titulo="Plantillas" icono={ICONO_PESTANA} compacta className="pulso-plantillas-cabecera" />

      <div className="pulso-plantillas-cuerpo" data-qa-scroll-owner="plantillas">
        <div className="pulso-plantillas-columnas" data-qa-geometry-group="graficos/plantillas-columnas" data-qa-geometry-contract="intrinsic">
          <MenuPlantillas
            actual={plantilla.id}
            hayTerritorio={hayTerritorio}
            motivoSinTerritorio={motivoSinTerritorio}
            guardadas={guardadas}
            formatoDe={(p) => formatoDePlantilla(p, p.enBlanco ? null : perfiles.find((x) => x.name === p.config.profile_id) ?? null, formatoVigente)}
            onElegir={elegirPlantilla}
            onReusar={(g) => cambiar((r) => conPlantillaReusada(r, g))}
            onBorrar={(g) => cambiar((r) => sinPlantillaGuardada(r, g.id))}
          />

          <section className="pulso-plantillas-contenido" aria-label="Contenido del informe" data-qa-geometry-member>
            <Panel
              className="pulso-plantillas-resumen"
              title={plantilla.nombre}
              actions={(
                <div className="pulso-plantillas-acciones">
                  {guardando ? (
                    <form className="pulso-plantillas-guardar" onSubmit={(e) => { e.preventDefault(); guardarPlantilla(); }}>
                      <PulsoInput
                        size="sm"
                        autoFocus
                        aria-label="Nombre de la plantilla"
                        placeholder="Nombre, por ejemplo RMS versión cliente"
                        value={nombreNueva}
                        onChange={(e) => setNombreNueva(e.target.value)}
                      />
                      <PulsoButton type="submit" variant="secondary" size="sm" disabled={!nombreNueva.trim()}>{nombreRepetido ? "Reemplazar" : "Guardar"}</PulsoButton>
                      <PulsoButton type="button" variant="secondary" size="sm" onClick={() => setGuardando(false)}>Cancelar</PulsoButton>
                    </form>
                  ) : (
                    <PulsoButton variant="secondary" size="sm" onClick={() => setGuardando(true)} disabled={plantilla.enBlanco}>
                      <Plus size={14} aria-hidden="true" /> Guardar como plantilla
                    </PulsoButton>
                  )}
                </div>
              )}
            >
              <EstructuraYFormato nombre={plantilla.nombre} estructura={estructura} formato={formatoNuevo}
                textos={{ portada: textos.titulo, ...(textos.secciones[0] ? { seccion: textos.secciones[0] } : {}), ...(textos.pregunta ? { tituloPregunta: textos.pregunta } : {}) }} />
              {cambiosIdentidad.length > 0 && (
                <div className="pulso-plantillas-identidad" role="note" aria-label="Cambios en el formato del informe">
                  <Alert kind={pisaIdentidad ? "warn" : "info"}>
                    <p className="pulso-plantillas-identidad-titulo">Formato del informe</p>
                    <ul data-qa-geometry-group="graficos/plantillas-identidad" data-qa-geometry-contract="intrinsic">
                      {cambiosIdentidad.map((c) => <li key={c.clave} className={c.pisa ? "is-pisa" : undefined}>{c.texto}</li>)}
                    </ul>
                  </Alert>
                </div>
              )}
              <div className="pulso-plantillas-generar" role="group" aria-labelledby="pulso-plantillas-generar-pregunta">
                <div className="pulso-plantillas-generar-texto">
                  <p id="pulso-plantillas-generar-pregunta" className="pulso-plantillas-generar-pregunta">¿Crear el informe con esta plantilla?</p>
                  {hayLaminas && <p className="pulso-plantillas-generar-aviso">{avisoDeReemplazo(planActual.slides.length)}</p>}
                </div>
                {hayLaminas && !plantilla.enBlanco ? (
                  <div className="pulso-plantillas-generar-botones">
                    <PulsoButton variant="primary" onClick={() => void crearInformeAparte()} disabled={!puedeCrear} title={motivoNoCrear || undefined}>
                      {generandoAparte && <Loader2 size={14} className="pulso-spin" aria-hidden="true" />}
                      Crear informe aparte
                    </PulsoButton>
                    <PulsoButton variant="secondary" onClick={() => void crearLaminas()} disabled={!puedeCrear} title={motivoNoCrear || undefined}>
                      {creando && <Loader2 size={14} className="pulso-spin" aria-hidden="true" />}
                      {`Reemplazar las ${formatoConteo(planActual.slides.length)} láminas`}
                    </PulsoButton>
                  </div>
                ) : (
                  <PulsoButton variant="primary" onClick={() => void crearLaminas()} disabled={!puedeCrear} title={motivoNoCrear || undefined}>
                    {creando && <Loader2 size={14} className="pulso-spin" aria-hidden="true" />}
                    {hayLaminas ? `Reemplazar las ${formatoConteo(planActual.slides.length)} láminas` : "Crear láminas"}
                  </PulsoButton>
                )}
              </div>
              <ContenedorEntregable estado={informeAparte.estado} forma="bloque" onCerrar={informeAparte.cerrar} />
            </Panel>
            {errorCrear && <p className="pulso-plantillas-error" role="alert">{errorCrear}</p>}

            {plantilla.enBlanco || esperandoFicha ? null : (
              <Panel title="Secciones y preguntas" className="pulso-plantillas-lectura">
                {carga.fase === "sin-leer" ? (
                  <div className="pulso-plantillas-pedir">
                    <p>{seleccionSinLeer(exclusiones.size)}</p>
                    <PulsoButton variant="secondary" onClick={() => setLecturaPedida(plantilla.id)}>
                      <ListChecks size={14} aria-hidden="true" /> Ver secciones y preguntas
                    </PulsoButton>
                  </div>
                ) : carga.fase === "cargando" ? (
                  <CargaDeBloque label="Leyendo las secciones y preguntas del cuestionario" />
                ) : carga.fase === "error" ? (
                  <div className="pulso-plantillas-error-lectura">
                    <p className="pulso-plantillas-error" role="alert">{carga.mensaje}</p>
                    <PulsoButton variant="secondary" size="sm" onClick={volverALeer}>Volver a leer</PulsoButton>
                  </div>
                ) : secciones.length === 0 ? (
                  <p className="pulso-plantillas-pedir-texto">La base no tiene preguntas que se puedan graficar.</p>
                ) : (
                  <div className="pulso-plantillas-despliega">
                    <div>
                      <CifrasEnTarjeta
                        grupo="graficos/plantillas-cifras"
                        cifras={[
                          { id: "laminas", rotulo: "Láminas", valor: formatoConteo(resumen.laminas) },
                          { id: "secciones", rotulo: "Secciones", valor: formatoConteo(resumen.secciones) },
                          { id: "preguntas", rotulo: "Preguntas", valor: formatoConteo(resumen.preguntas) },
                          { id: "fuera", rotulo: "Fuera del informe", valor: formatoConteo(resumen.fuera) },
                        ]}
                      />
                    </div>
                  </div>
                )}
              </Panel>
            )}
            {carga.fase === "lista" && secciones.length > 0 && !plantilla.enBlanco && !esperandoFicha ? (
              <div className="pulso-plantillas-despliega">
                <div className="pulso-plantillas-lista">
                <div className="pulso-plantillas-herramientas">
                  <PulsoInput
                    className="pulso-plantillas-buscar"
                    type="search"
                    aria-label="Buscar pregunta"
                    placeholder="Buscar pregunta"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                  <RadioSegmentado
                    etiqueta="Mostrar"
                    valor={filtro}
                    onCambiar={setFiltro}
                    opciones={FILTROS.map((f) => ({ clave: f.clave, rotulo: f.rotulo }))}
                  />
                </div>
                <ol className="pulso-plantillas-secciones" data-cambio={cambioDeFiltro ?? undefined} data-qa-geometry-group="graficos/plantillas-secciones" data-qa-geometry-contract="intrinsic">
                  {secciones.map((s) => {
                    const visibles = preguntasVisibles(s, filtro, busqueda);
                    if ((filtro !== "todas" || busqueda.trim()) && visibles.length === 0) return null;
                    return (
                      <SeccionPlantilla
                        key={s.titulo}
                        seccion={s}
                        visibles={visibles}
                        abierta={abiertas.has(s.titulo) || busqueda.trim().length > 0}
                        onAbrir={() => alternarAbierta(s.titulo)}
                        onIncluirSeccion={() => alternarSeccion(s)}
                        onIncluirPregunta={(q, v) => cambiar((r) => conExclusion(r, [q.ref], !v))}
                        onGrafico={(q, g) => cambiar((r) => conGrafico(r, q.ref, g, q.graficosPosibles[0]))}
                      />
                    );
                  })}
                </ol>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
