import { useEffect, useState, useLayoutEffect } from "react";

import { ApiError } from "../../api/core";
import {
  apiRecopiladoresMaterialDrive,
  apiRecopiladoresMaterialInstances,
  apiRecopiladoresMaterialPrueba,
  apiRecopiladoresMaterialPruebas,
  apiRecopiladoresMaterialsRender,
  apiRecopiladoresMaterialTemplateGet,
  type CollectionArtifactReceipt,
  type CollectionDrivePublicacion,
  type CollectionFichaPrueba,
  type CollectionMaterialInstance,
  type CollectionMaterialRenderResult,
  type CollectionMaterialTemplate,
  type CollectionStatePayload,
  type CollectionUnit,
} from "../../api/recopiladores";
import { FichaPruebaControl } from "./FichaPruebaControl";
import { FichasPruebaHistorico } from "./FichasPruebaHistorico";
import { mensajeDeError } from "../../components/errorPresentation";
import { ContenedorEntregable } from "../../components/entregables/ContenedorEntregable";
import type { Articulo } from "../../components/entregables/generacionModelo";
import { useGeneracion } from "../../components/entregables/useGeneracion";
import { Panel } from "../../components/Panel";
import { PulsoButton } from "../../components/PulsoButton";
import { Archive, FlaskConical, UploadCloud } from "../../vendor/lucide-react";
import type { RecopiladoresPestana } from "./navegacion";
import { VacioSinPlanCard } from "./VacioSinPlanCard";
import { vacioSinPlan } from "./vacioSinPlan";
import "./styles/materials.css";
import "./driveDeFichas.css";
import { composicionDelPlan } from "./codigoOperativo";
import { instanciaQueCubre } from "./fichasDelEstado";
import { nombreDeReceta } from "./editor/modeloEditor";
import { LoadingBlock } from "../../components/States";
import { Alert } from "../../components/Alert";
import { CifrasEnTarjeta } from "../../components/CifrasEnTarjeta";
import { serializarDireccion } from "../../lib/navegacion/direccion";
import { FichasParaImprimir, type PedidoDeImpresion } from "./aulas/FichasParaImprimir";
import type { Entrega } from "./aulas/modeloImpresion";
import { MODULO_MATERIAL } from "./entregas/modeloEntrega";
import "./styles/entregas.css";
import "./styles/paquetesAulasTablero.css";

type Props = {
  payload: CollectionStatePayload | null;
  activeTab: RecopiladoresPestana;
  onStateRefresh: () => Promise<void>;
  onArtifact: (artifact: CollectionArtifactReceipt | null) => void;
  /** Avisa al shell mientras la plantilla no está: sin esto la página se
      declaraba lista con el panel aún en «Leyendo plantilla semántica…», y el QA
      visual medía el esqueleto. */
  onCargando?: (cargando: boolean) => void;
  /** Navega a una dirección de la app (la acción del vacío sin plan). */
  onIr?: (to: string) => void;
};

// Los rótulos de los 13 tipos y el vocabulario de bindings viven en
// `bloquesDeMaterial.ts`; se reexportan aquí por compatibilidad.
export { bindingLabel, materialFieldBinding, materialFieldCanvasLabel } from "./bloquesDeMaterial";

const A_ACCESOS = serializarDireccion({ modulo: "material-campo", modo: "aulas", seccion: "preparacion", pestana: "canales" });
const SIN_UNIDADES: readonly CollectionUnit[] = [];

// Semilla vacía: sólo ocupa el estado hasta que resuelve el GET, y no se
// dibuja nunca (el componente corta en `loading`). El editor de la receta vive
// en `editor/EditorDeMaterial.tsx` (E1b); aquí sólo se lee su `template_id`.
//
// Aquí vivía una `DEFAULT_COLLECTION_TEMPLATE` completa que parecía la ficha de
// la casa y no lo era: el backend siempre responde una plantilla —cae a
// `collection_material_builtin_template()`—, así que su rama de fallback era
// inalcanzable y nadie la mantenía. Había derivado hasta tener otro
// `template_id`, otra revisión, campos sin etiqueta y ni separador ni registro
// de aplicación. Una segunda fuente de verdad que nadie consulta no se
// sincroniza: se borra, porque el día que alguien la lea va a creerle.
const TEMPLATE_PLACEHOLDER: CollectionMaterialTemplate = {
  schema: "collection_material_template/v1",
  template_id: "",
  revision: 1,
  preset_id: "ficha_aplicacion_a4_v1",
  material_kind: "application_sheet",
  compatible_adapters: [],
  page: { size: "A4", orientation: "portrait" },
  pages: [{ page_id: "ficha", layout_preset: "single_sheet", blocks: [] }],
  brand_ref: "pulso-default",
  sensitivity_policy: "operational",
};

/** Cómo se llama cada archivo en el contenedor de entregables. */
const SALIDA: Record<Entrega, { titulo: string; formato: string; articulo: Articulo }> = {
  pdf: { titulo: "PDF de las fichas", formato: "pdf", articulo: "el" },
  facultad: { titulo: "Paquete por facultad", formato: "zip", articulo: "el" },
  aplicador: { titulo: "Fichas por aplicador", formato: "zip", articulo: "las" },
};

function firstReceipt(result: CollectionMaterialRenderResult): CollectionArtifactReceipt | null {
  if (result.receipt?.schema === "collection_artifact_receipt/v1") return result.receipt;
  if (Array.isArray(result.manifest)) {
    return result.manifest.find((item) => item.schema === "collection_artifact_receipt/v1") ?? null;
  }
  return result.manifest?.schema === "collection_artifact_receipt/v1" ? result.manifest : null;
}

export function MaterialsSection({ payload, activeTab, onStateRefresh, onArtifact, onCargando, onIr }: Props) {
  const [template, setTemplate] = useState<CollectionMaterialTemplate>(TEMPLATE_PLACEHOLDER);
  const [loading, setLoading] = useState(true);
  // El render (job) se espera y se entrega en el contenedor del kit (ADR 0133): los botones sólo se deshabilitan.
  const gen = useGeneracion({ titulo: "Fichas con QR", modulo: MODULO_MATERIAL, articulo: "las" });
  const generando = gen.estado.fase === "en_curso";
  const cerrarEntrega = gen.cerrar;
  const [codigoPrueba, setCodigoPrueba] = useState("");
  const [pruebas, setPruebas] = useState<CollectionFichaPrueba[]>([]);
  const [renderResult, setRenderResult] = useState<CollectionMaterialRenderResult | null>(null);
  const [driveBusy, setDriveBusy] = useState(false);
  const [drivePub, setDrivePub] = useState<CollectionDrivePublicacion | null>(null);
  const [driveError, setDriveError] = useState("");
  const [error, setError] = useState("");
  // La ficha de prueba y las del plan comparten la generación, y cada una muestra su archivo en su panel.
  const [pruebaEnCurso, setPruebaEnCurso] = useState(false);
  // Layout effect: el aviso de carga llega a la barra en el mismo commit, sin un cuadro "listo" intermedio que el QA pueda medir.
  useLayoutEffect(() => { onCargando?.(loading); }, [loading, onCargando]);
  // Una receta nueva deja viejo el resultado: el panel no muestra el archivo
  // anterior como si reflejara la receta recién leída — mismo patrón que la
  // vista previa stale de Accesos (ece1b0dc).
  useEffect(() => { setRenderResult(null); cerrarEntrega(); }, [template, cerrarEntrega]);
  const deployment = payload?.state.deployment ?? null;
  const composicion = composicionDelPlan(payload?.state.plan);
  // Por qué están apagados los botones de generar. `null` cuando no lo están.
  const motivoBloqueo = deployment
    ? null
    : "Las aulas todavía no tienen enlace, así que su ficha saldría sin QR.";
  useEffect(() => {
    let alive = true;
    setLoading(true);
    void apiRecopiladoresMaterialTemplateGet()
      .then((result) => {
        if (!alive) return;
        // Sin plantilla no se inventa una: el editor guardaría sobre el estado
        // real una ficha que el motor nunca produjo.
        if (!result.template) {
          setError("No llegó el diseño de la ficha. Vuelve a cargar la campaña.");
          return;
        }
        setTemplate(result.template);
      })
      .catch((cause) => {
        if (alive) setError(mensajeDeError(cause, "No se pudo leer la plantilla."));
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  // El histórico de fichas de prueba se lee aparte de la plantilla: si fallara,
  // el editor tiene que abrir igual. Un error aquí no vale un panel en blanco.
  useEffect(() => {
    let alive = true;
    void apiRecopiladoresMaterialPruebas()
      .then((lista) => { if (alive) setPruebas(lista); })
      .catch(() => { if (alive) setPruebas([]); });
    return () => { alive = false; };
  }, []);

  /** Crea las fichas del plan; lanza si no se pudo (el render lo dice en su contenedor). */
  const crearInstancias = async (): Promise<CollectionMaterialInstance[]> => {
    if (!payload || !deployment) return [];
    const result = await apiRecopiladoresMaterialInstances({
      expected_revision: payload.state_revision,
      unit_refs: payload.state.plan?.units.map((unit) => unit.unit_id),
      locale: "es-PE",
    });
    // Crear sube `state_revision`: sin releer el estado, el siguiente guardado
    // mandaría la revisión vieja y chocaría (409).
    await onStateRefresh();
    return result.instances;
  };

  /** Lo que queda al terminar un render: el recibo para Entrega. */
  const alTerminarRender = (datos: unknown) => {
    const result = datos as CollectionMaterialRenderResult;
    setRenderResult(result);
    setDrivePub(null);
    setDriveError("");
    onArtifact(firstReceipt(result));
    void onStateRefresh();
  };

  const imprimir = async ({ entrega, unitRefs, aplicadores }: PedidoDeImpresion): Promise<boolean> => {
    if (!deployment) return false;
    setError("");
    setPruebaEnCurso(false);
    setRenderResult(null);
    // Un solo aplicador es un PDF: un ZIP con un archivo obliga a abrirlo para nada.
    const enPdf = entrega === "pdf" || (entrega === "aplicador" && aplicadores === 1);
    const r = await gen.ejecutar(async () => {
      // Reutiliza la instancia persistida: crear una en cada render hacía crecer
      // `material_instances` en cada visita.
      const generar = (instancia: CollectionMaterialInstance) => apiRecopiladoresMaterialsRender({
        format: enPdf ? "pdf" : "bundle",
        instance_id: instancia.instance_id,
        audience: "field_team",
        unit_refs: unitRefs,
        agrupar: entrega === "aplicador" ? "aplicador" : "facultad",
      });
      const persistida = instanciaQueCubre(payload?.state, unitRefs);
      if (persistida) {
        try {
          return await generar(persistida);
        } catch (cause) {
          // Los accesos o la plantilla cambiaron desde que se creó: se crea otra con lo vigente.
          if (!(cause instanceof ApiError && cause.code === "E_COLLECTION_MATERIAL_INSTANCE_STALE")) throw cause;
        }
      }
      const [nueva] = await crearInstancias();
      if (!nueva) throw new Error("No hay fichas que generar: el plan no tiene aulas.");
      return generar(nueva);
    }, { ...SALIDA[entrega], formato: enPdf ? "pdf" : "zip" });
    if (r.ok) alTerminarRender(r.datos);
    return r.ok;
  };

  // Ficha suelta con un identificador inventado: la que se escanea ANTES de
  // imprimir las 1.512 para comprobar que el QR abre y que la respuesta llega
  // con su colector, y la que se usa en la capacitación sin ensuciar el estudio.
  // No pasa por `crearInstancias()`: no persiste nada en el plan.
  const renderPrueba = (codigoPedido?: string) => {
    const codigo = (codigoPedido ?? codigoPrueba).trim();
    if (!deployment || !codigo) return;
    setError("");
    setPruebaEnCurso(true);
    setRenderResult(null);
    void gen.ejecutar(async () => {
      const job = await apiRecopiladoresMaterialPrueba({ codigo });
      // El histórico se relee del backend en vez de añadir la entrada a mano:
      // ahí es donde se decide si un código ya existía —se actualiza en su
      // sitio— y si su enlace sigue siendo el del despliegue de hoy. Si la
      // relectura falla, la ficha se genera igual.
      void apiRecopiladoresMaterialPruebas().then(setPruebas, () => undefined);
      return job;
    }, { titulo: `Ficha de prueba ${codigo}`, formato: "pdf", articulo: "la" }).then((r) => { if (r.ok) alTerminarRender(r.datos); });
  };

  // B6(b): el artefacto YA renderizado se sube al Drive del operativo con la
  // credencial del libro. La carpeta se recuerda en el estado; lo que falla
  // llega con su causa (sin Google, sin permiso de Drive) y se muestra tal
  // cual — el backend ya habla en lenguaje de la persona.
  const enviarAlDrive = async () => {
    if (!payload || !renderResult) return;
    setDriveBusy(true);
    setDriveError("");
    try {
      const pub = await apiRecopiladoresMaterialDrive({
        file_id: renderResult.file_id,
        expected_revision: payload.state_revision,
      });
      setDrivePub(pub);
      await onStateRefresh();
    } catch (cause) {
      setDriveError(mensajeDeError(cause, "No se pudo subir al Drive."));
    } finally {
      setDriveBusy(false);
    }
  };

  // Sin plan no hay unidades que empaquetar: el armado entero (fichas, PNG,
  // PDF, paquete, ficha de ensayo) quedaba pintado con todo apagado.
  if ((activeTab === "paquetes" || activeTab === "pendientes") && !payload?.state.plan) {
    return <VacioSinPlanCard vacio={vacioSinPlan("paquetes")} icono={<Archive size={18} />} onIr={onIr} />;
  }

  if (loading) return <LoadingBlock label="Leyendo la plantilla de la ficha" />;

  if (activeTab === "paquetes" || activeTab === "pendientes") {
    const enSeguimiento = activeTab === "pendientes";
    // El archivo, su espera y su fallo, en el contenedor del kit; "Enviar al Drive del operativo" va al pie como botón
    // neutro y lo que contesta el Drive, debajo.
    const archivo = (
      <>
        <ContenedorEntregable
          estado={gen.estado}
          forma="bloque"
          onCerrar={gen.cerrar}
          pie={renderResult ? (
            <>
              {renderResult.page_count > 0 ? (
                <span className="rec-entrega-nota">{renderResult.page_count === 1 ? "1 página" : `${renderResult.page_count.toLocaleString("es-PE")} páginas`}</span>
              ) : null}
              <span className="pulso-entregable-crece" />
              <PulsoButton variant="secondary" size="sm" className="pulso-entregable-texto" onClick={() => { void enviarAlDrive(); }} disabled={driveBusy}>
                <UploadCloud size={14} aria-hidden /> {driveBusy ? "Subiendo al Drive" : "Enviar al Drive del operativo"}
              </PulsoButton>
            </>
          ) : undefined}
        />
        {renderResult && (drivePub || driveError) ? (
          <div className="rec-drive">
            {drivePub ? (
              <span className="rec-drive-listo">
                En <strong>{drivePub.folderName || "el Drive"}</strong>:{" "}
                <a href={drivePub.webViewLink} target="_blank" rel="noreferrer">ver en Drive</a>
              </span>
            ) : null}
            {driveError ? <span className="rec-inline-error" role="alert">{driveError}</span> : null}
          </div>
        ) : null}
      </>
    );
    return (
      <div className="rec-paquetes-pagina">
      {/* Pasada de diseño (2 nov 2026): las cifras del lote arriba, en tarjetas; el motivo del bloqueo una
          sola vez, con su acción, y no repetido en un vacío al pie del panel de render. */}
      {enSeguimiento ? null : <CifrasEnTarjeta
        grupo="material-campo/aulas/revision/paquetes/cifras"
        cifras={[
          { id: "titulares", rotulo: "Titulares", valor: composicion.titulares.toLocaleString("es-PE"), nota: "aulas que se visitan" },
          { id: "reemplazos", rotulo: "Reemplazos", valor: composicion.reemplazos.toLocaleString("es-PE"), nota: "para la titular que no se pueda visitar" },
          { id: "adicionales", rotulo: "Adicionales", valor: composicion.adicionales.toLocaleString("es-PE"), nota: "para sumar aulas si faltan encuestas" },
          ...(composicion.fueraDeMuestra ? [{ id: "fuera", rotulo: "Fuera de la muestra", valor: composicion.fueraDeMuestra.toLocaleString("es-PE"), nota: "agregadas a mano" }] : []),
        ]}
      />}
      {motivoBloqueo ? (
        <Alert
          kind="warn"
          acciones={onIr ? <PulsoButton variant="secondary" size="sm" onClick={() => onIr(A_ACCESOS)}>Ir a Formulario</PulsoButton> : undefined}
        >
          <span className="rec-paq-bloqueo">
            <strong>{motivoBloqueo}</strong>{" "}
            Los enlaces se preparan en Preparación, Formulario.
          </span>
        </Alert>
      ) : null}
      <FichasParaImprimir
        soloPorActualizar={enSeguimiento}
        unidades={payload?.state.plan?.units ?? SIN_UNIDADES}
        plantilla={nombreDeReceta(template)}
        motivoBloqueo={motivoBloqueo}
        generando={generando}
        onGenerar={imprimir}
      >
        {pruebaEnCurso ? null : archivo}
      </FichasParaImprimir>
      {enSeguimiento ? null : <Panel data-qa-geometry-member className="rec-render-card" aria-label="Ficha de prueba" title={<><FlaskConical size={16} aria-hidden /> Ficha de prueba</>}>
          {/* **La ficha de ensayo no es un formato mas, por eso va aparte.**
              No sale del plan ni deja instancia: es una hoja con el MISMO
              enlace del operativo y un colector inventado, para escanearla
              antes de imprimir el lote y para la capacitacion. Vive en su
              propio archivo para poder renderizarla y mirar su markup. */}
          <FichaPruebaControl
            codigo={codigoPrueba}
            onCodigo={setCodigoPrueba}
            onGenerar={() => renderPrueba()}
            motivoBloqueo={motivoBloqueo}
            listo={Boolean(deployment)}
            ocupado={generando}
          />
          <FichasPruebaHistorico
            fichas={pruebas}
            onPdf={(codigo) => renderPrueba(codigo)}
            ocupado={generando}
          />
          {pruebaEnCurso ? archivo : null}
          {error ? <p className="rec-inline-error" role="alert">{error}</p> : null}
      </Panel>}
      </div>
    );
  }

  return null;
}
