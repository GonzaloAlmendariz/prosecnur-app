import { useEffect, useMemo, useState } from "react";

import {
  apiRecopiladoresDeploymentPrepare,
  apiRecopiladoresDeploymentPreview,
  apiRecopiladoresDeploymentPut,
  apiRecopiladoresProviderPreflight,
  type CollectionAdapterId,
  type CollectionCapabilityPreflight,
  type CollectionDeployment,
  type CollectionDeploymentPreview,
  type CollectionStatePayload,
  type CollectionTarget,
} from "../../api/recopiladores";
import { Panel } from "../../components/Panel";
import { PulsoButton } from "../../components/PulsoButton";
import { CheckCircle2, Eye, Link2, Loader2, Save, ShieldCheck } from "../../vendor/lucide-react";
import {
  CAMPO_ACTIVO_DERIVADO,
  CAMPO_ADAPTER_DERIVADO,
  COLLECTION_ADAPTER_LABELS,
  adapterOperation,
  bindingStatusLabel,
  cuerpoDeVistaPrevia,
  deploymentFromPreview,
  deploymentParaEnviar,
  derivadosPendientes,
  localProviderBlocking,
  targetParaEnviar,
} from "./providerRules";
import type { RecopiladoresPestana } from "./navegacion";
import { VacioSinPlanCard } from "./VacioSinPlanCard";
import { vacioSinPlan } from "./vacioSinPlan";
import { mapaDeCodigosDelPlan, titularesDelPlan } from "./codigoOperativo";
import "./styles/access.css";
import { laAppLoHace, nombreDeCapacidad, plataformaAdmite } from "./capacidadDelCanal";
import { EstadoVacio } from "../../components/EstadoVacio";
import { AulasSinAcceso, ChequeosDelOrigen, CifrasDeAccesos } from "./AccesosTablero";
import { DetalleTecnico } from "./DetalleTecnico";
import { FormularioDeCaptura } from "./aulas/FormularioDeCaptura";
import { filaDeFormulario, hechosDelCanal } from "./aulas/modeloFormularioDeCaptura";
import { EnlaceDeAula } from "./aulas/EnlaceDeAula";
import { filasDeVinculacion } from "./aulas/accesosDeVinculacion";
import { BotonExcelDeAccesos, CuerpoDeVinculacion, useFiltroDeEnlaces, useQrDeVinculacion } from "./aulas/TablaDeVinculacion";
import { TableScroll } from "./TableScroll";
import { unidadesConAcceso } from "./aulas/coberturaDeAccesos";

type Props = {
  payload: CollectionStatePayload | null;
  activeTab: RecopiladoresPestana;
  onState: (payload: CollectionStatePayload) => void;
  /** Navega a una dirección de la app (la acción del vacío sin plan). */
  onIr?: (to: string) => void;
  /** Pasa a la pestaña Vinculación, donde se pinta la vista previa. */
  onVerVinculacion?: () => void;
};

const PROVIDER_BY_ADAPTER: Record<CollectionAdapterId, string> = {
  aulas_v1: "manual",
  manual_links_v1: "manual",
  kobo_existing_v1: "kobo",
  surveymonkey_weblink_existing_v1: "surveymonkey",
  surveymonkey_recipient_existing_v1: "surveymonkey",
};

function remoteRefString(target: CollectionTarget | undefined, key: string): string | null {
  const value = target?.remote_ref?.[key];
  return typeof value === "string" && value ? value : null;
}

/**
 * El adapter con que se armó un deployment guardado. Los deployments previos
 * a que el backend emitiera `adapter_id` sólo traen `target.provider`; sin
 * inferirlo, Accesos caía en el adapter del plan («Aulas (compatibilidad)»)
 * aunque los enlaces fueran de Kobo.
 */
export function adapterDelDeployment(
  deployment: CollectionDeployment | null,
  fallback: CollectionAdapterId,
): CollectionAdapterId {
  if (!deployment) return fallback;
  if (deployment.adapter_id) return deployment.adapter_id;
  switch (deployment.target.provider) {
    case "kobo":
      return "kobo_existing_v1";
    case "surveymonkey":
      return deployment.bindings.some((binding) => binding.access_kind === "recipient_link")
        ? "surveymonkey_recipient_existing_v1"
        : "surveymonkey_weblink_existing_v1";
    default:
      return fallback;
  }
}

/**
 * URL base guardada; en deployments viejos, la del primer enlace
 * parametrizado (base común a todas las unidades, el prefill va aparte). Un
 * enlace manual es propio de su unidad y no sirve de base.
 */
export function urlBaseDelDeployment(deployment: CollectionDeployment | null): string {
  if (deployment?.target.base_access_url) return deployment.target.base_access_url;
  const primero = deployment?.bindings[0];
  return primero?.access_kind === "parameterized_link" ? primero.access_ref ?? "" : "";
}

/** Asset UID o Collector ID: en el primer nivel o dentro de `remote_ref`. */
export function idRemotoDelDeployment(deployment: CollectionDeployment | null): string {
  const target = deployment?.target;
  return target?.asset_uid
    ?? remoteRefString(target, "asset_uid")
    ?? target?.collector_id
    ?? remoteRefString(target, "collector_id")
    ?? "";
}

function targetFromFields(
  adapterId: CollectionAdapterId,
  fields: {
    profile: string;
    baseUrl: string;
    remoteId: string;
    assetType: string;
    active: boolean;
    customVariable: string;
    recipientJson: string;
    prefillField: string;
    returnUrl: string;
  },
): CollectionTarget {
  let recipients: Array<Record<string, unknown>> = [];
  if (fields.recipientJson.trim()) {
    try {
      const parsed: unknown = JSON.parse(fields.recipientJson);
      if (Array.isArray(parsed)) recipients = parsed.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
    } catch {
      recipients = [];
    }
  }
  return {
    provider: PROVIDER_BY_ADAPTER[adapterId],
    connection_profile_id: fields.profile || null,
    base_access_url: fields.baseUrl || null,
    asset_uid: adapterId === "kobo_existing_v1" ? fields.remoteId || null : null,
    collector_id: adapterId.startsWith("surveymonkey") ? fields.remoteId || null : null,
    asset_type: adapterId === "kobo_existing_v1" ? fields.assetType || null : null,
    deployment_active: adapterId === "kobo_existing_v1" ? fields.active : null,
    type: adapterId === "surveymonkey_weblink_existing_v1" ? "web_link" : null,
    // Sin valor, el motor usa el nombre pelado (`collectorID`), que es el del
    // enlace que corrió en campo en 2025. Este campo es la salida de escape
    // para quien necesite la ruta XPath completa, no el camino por defecto.
    prefill_field: adapterId === "kobo_existing_v1" ? fields.prefillField || null : null,
    return_url: adapterId === "kobo_existing_v1" ? fields.returnUrl || null : null,
    custom_variable: adapterId === "surveymonkey_weblink_existing_v1" ? fields.customVariable || null : null,
    custom_variables: adapterId === "surveymonkey_weblink_existing_v1" && fields.customVariable
      ? [fields.customVariable]
      : null,
    recipients: adapterId === "surveymonkey_recipient_existing_v1" ? recipients : null,
  };
}

function capabilityTone(capability: { implementation?: string; policy?: string }) {
  if (capability.policy === "disabled_v1" || capability.implementation === "unavailable") return "is-disabled";
  if (capability.implementation === "available") return "is-ready";
  return "is-pending";
}

// La traducción del preflight a palabras del analista vive en capacidadDelCanal.ts.

export function AccessSection({ payload, activeTab, onState, onIr, onVerVinculacion }: Props) {
  const plan = payload?.state.plan ?? null;
  const currentDeployment = payload?.state.deployment ?? null;
  const [adapterId, setAdapterId] = useState<CollectionAdapterId>(
    () => adapterDelDeployment(currentDeployment, plan?.adapter.id ?? "manual_links_v1"),
  );
  const [profile, setProfile] = useState(currentDeployment?.target.connection_profile_id ?? "");
  const [baseUrl, setBaseUrl] = useState(() => urlBaseDelDeployment(currentDeployment));
  const [remoteId, setRemoteId] = useState(() => idRemotoDelDeployment(currentDeployment));
  const [assetType, setAssetType] = useState(currentDeployment?.target.asset_type ?? "survey");
  const [active, setActive] = useState(currentDeployment?.target.deployment_active === true);
  const [customVariable, setCustomVariable] = useState(currentDeployment?.target.custom_variable ?? "");
  const [recipientJson, setRecipientJson] = useState("[]");
  const [prefillField, setPrefillField] = useState(currentDeployment?.target.prefill_field ?? "");
  const [returnUrl, setReturnUrl] = useState(currentDeployment?.target.return_url ?? "");
  const [preflight, setPreflight] = useState<CollectionCapabilityPreflight | null>(null);
  const [preview, setPreview] = useState<CollectionDeploymentPreview | null>(null);
  const [busy, setBusy] = useState<"preflight" | "preview" | "save" | "prepare" | null>(null);
  const [error, setError] = useState("");
  // H27: lo que el usuario tocó deja de ser un deducido del backend y se envía.
  const [tocados, setTocados] = useState<ReadonlySet<string>>(() => new Set());
  const tocar = (ruta: string) => setTocados((prev) => (prev.has(ruta) ? prev : new Set([...prev, ruta])));
  const pendientes = useMemo(
    () => derivadosPendientes(payload?.deployment_derived_fields, tocados),
    [payload?.deployment_derived_fields, tocados],
  );
  const activoDeducido = adapterId === "kobo_existing_v1" && active && pendientes.includes(CAMPO_ACTIVO_DERIVADO);

  const target = useMemo(() => targetFromFields(adapterId, {
    profile, baseUrl, remoteId, assetType, active, customVariable, recipientJson, prefillField, returnUrl,
  }), [active, adapterId, assetType, baseUrl, customVariable, prefillField, profile, recipientJson, remoteId, returnUrl]);
  const localBlocking = useMemo(
    () => localProviderBlocking(adapterId, target, pendientes),
    [adapterId, pendientes, target],
  );
  // El deployment del estado sale sin sus deducidos; el de una vista previa
  // nueva ya es observación del backend y va tal cual.
  const candidate = deploymentFromPreview(preview)
    ?? (currentDeployment ? deploymentParaEnviar(currentDeployment, pendientes) : null);
  // El plan es de dónde salen las aulas y su código de campo: la vinculación
  // sólo guarda `unit_id`, que es un hash.
  const codigosDeUnidad = useMemo(() => mapaDeCodigosDelPlan(payload?.state.plan), [payload?.state.plan]);

  const aulasDelPlan = titularesDelPlan(payload?.state.plan);
  // Pasada de diseño (2 nov 2026): las aulas titulares, por su código, para las cifras y las fichas.
  const titulares = (plan?.units ?? []).filter((u) => (u.role ?? "").toLowerCase().replace(/[ -]+/g, "_") === "titular");
  const conEnlace = unidadesConAcceso(candidate);
  const conAcceso = titulares.filter((u) => conEnlace.has(u.unit_id)).length;
  const formulario = filaDeFormulario(payload, aulasDelPlan, conAcceso);
  // Vinculación con el enlace que va en cada QR (prototipo v42): curso-horario, código, enlace y QR.
  const filasVinculacion = useMemo(() => filasDeVinculacion(plan, candidate), [plan, candidate]);
  const filtro = useFiltroDeEnlaces(filasVinculacion);
  const qrDeFila = useQrDeVinculacion();
  const backendBlocking = preflight?.blocking ?? [];
  const blocked = localBlocking.length > 0 || backendBlocking.length > 0;

  // Sin esto, editar CUALQUIER campo después de generar una vista previa no
  // la invalidaba: "Guardar borrador"/"Preparar" seguían usando el
  // deployment de la vista previa VIEJA (`deploymentFromPreview(preview)`),
  // no lo que el usuario tiene tipeado ahora. Reproducido: Asset UID
  // "assetORIGINAL" -> vista previa -> corregir a "assetEDITADO" sin volver
  // a generar preview -> "Preparar" guardó igual "assetORIGINAL" en las 12
  // unidades, sin ningún aviso de que el formulario tenía cambios sin
  // reflejar.
  useEffect(() => { setPreview(null); }, [target]);

  const changeAdapter = (next: CollectionAdapterId) => {
    setAdapterId(next);
    tocar(CAMPO_ADAPTER_DERIVADO);
    tocar(CAMPO_ACTIVO_DERIVADO);
    // `remoteId`/`baseUrl` etc. son inputs compartidos entre proveedores
    // (misma variable de estado, distinta etiqueta: "Asset UID" en Kobo,
    // "Collector ID" en SurveyMonkey) — sin este reseteo, cambiar de
    // proveedor deja el valor del anterior VISIBLE y VÁLIDO bajo el nuevo,
    // sin bloqueo ni aviso: se pudo armar un deployment de SurveyMonkey
    // con la URL base de Kobo todavía puesta, "listo" en las 12 unidades.
    setBaseUrl("");
    setRemoteId("");
    setAssetType("survey");
    setActive(false);
    setCustomVariable("");
    setRecipientJson("[]");
    setPrefillField("");
    setReturnUrl("");
    setPreflight(null);
    setPreview(null);
    setError("");
  };

  const runPreflight = async () => {
    setBusy("preflight");
    setError("");
    try {
      setPreflight(await apiRecopiladoresProviderPreflight({
        adapter_id: adapterId,
        operation: adapterOperation(adapterId),
        connection_ref: profile ? { connection_profile_id: profile } : {},
        target_ref: targetParaEnviar(target, pendientes),
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo comprobar la conexión.");
    } finally {
      setBusy(null);
    }
  };

  const runPreview = async () => {
    if (!plan || blocked) return;
    setBusy("preview");
    setError("");
    try {
      setPreview(await apiRecopiladoresDeploymentPreview(cuerpoDeVistaPrevia({ adapterId, plan, target, pendientes })));
      // Revisión con ojo de usuario (2 nov 2026): en Canales el panel de la derecha sólo pinta la
      // comprobación, así que la vista previa salía y no se veía. Se muestra donde vive: Vinculación.
      if (activeTab === "canales") onVerVinculacion?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo construir la vista previa.");
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    const deployment = deploymentFromPreview(preview);
    if (!payload || !deployment) return;
    setBusy("save");
    setError("");
    try {
      onState(await apiRecopiladoresDeploymentPut(payload.state_revision, deployment));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron guardar los accesos.");
    } finally {
      setBusy(null);
    }
  };

  const prepare = async () => {
    if (!payload || !candidate || blocked) return;
    setBusy("prepare");
    setError("");
    try {
      onState(await apiRecopiladoresDeploymentPrepare(payload.state_revision, candidate));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron preparar los accesos.");
    } finally {
      setBusy(null);
    }
  };

  if (!plan) {
    return <VacioSinPlanCard vacio={vacioSinPlan("accesos")} icono={<Link2 size={18} />} onIr={onIr} />;
  }

  return (
    <div className="rec-access-pagina">
    {activeTab === "canales" ? (
      formulario ? <FormularioDeCaptura fila={formulario} /> : <CifrasDeAccesos aulas={aulasDelPlan} conAcceso={conAcceso} />
    ) : null}
    {/* La conexión se edita solo en Canales: repetida en Vinculación parecía un segundo formulario. */}
    <div className="rec-access-layout" data-columnas={activeTab === "canales" ? undefined : "una"}>
      {activeTab === "canales" ? <Panel
        className="rec-target-panel"
        // C1: los grupos de campos son secciones independientes de un mismo
        // formulario (Kobo muestra tres, SurveyMonkey dos): cada encabezado
        // mide lo suyo y ninguno se estira para igualar a otro.
        data-qa-geometry-group="material-campo/canal-campos"
        data-qa-geometry-contract="intrinsic"
        title={<><Link2 size={18} aria-hidden /> Conexión del formulario</>}
      >
        <label>Tipo de acceso
          <select value={adapterId} onChange={(event) => changeAdapter(event.target.value as CollectionAdapterId)}>
            {Object.entries(COLLECTION_ADAPTER_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {adapterId === "kobo_existing_v1" || adapterId === "surveymonkey_weblink_existing_v1" ? (
          <label>Dirección del formulario
            <input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://…" />
          </label>
        ) : null}
        {adapterId === "kobo_existing_v1" ? (
          <>
            <label>Identificador del formulario en Kobo<input value={remoteId} onChange={(event) => setRemoteId(event.target.value)} /></label>
            <label className="rec-check">
              <input
                type="checkbox"
                aria-label="El formulario acepta respuestas"
                aria-describedby={activoDeducido ? "rec-activo-deducido" : undefined}
                checked={active}
                onChange={(event) => { tocar(CAMPO_ACTIVO_DERIVADO); setActive(event.target.checked); }}
              /> El formulario acepta respuestas
            </label>
            {/* H27: el visto lo dedujo el backend del último chequeo guardado;
                no es una observación nueva y no se reenvía hasta confirmarlo. */}
            {activoDeducido ? (
              <p className="rec-policy-note" id="rec-activo-deducido" data-procedencia="deducido">
                Deducido del último chequeo.
                <PulsoButton variant="ghost" size="sm" onClick={() => tocar(CAMPO_ACTIVO_DERIVADO)}>Confirmar</PulsoButton>
              </p>
            ) : null}
            <label>Página al terminar la encuesta
              <input
                value={returnUrl}
                onChange={(event) => setReturnUrl(event.target.value)}
                placeholder="https://…"
              />
              {/* El placeholder original tenía esta misma frase, pero un
                  placeholder desaparece apenas se escribe algo y además se
                  recortaba a mitad de palabra en el ancho real del campo
                  ("...para todo el estu"). Una pista persistente no depende
                  del ancho del input ni se pierde al usar el campo. */}
              <small>Opcional, una sola para todo el estudio.</small>
            </label>
          </>
        ) : null}
        {adapterId.startsWith("surveymonkey") ? (
          <>
            <label>Identificador del recopilador<input value={remoteId} onChange={(event) => setRemoteId(event.target.value)} /></label>
          </>
        ) : null}
        {adapterId === "surveymonkey_weblink_existing_v1" ? (
          <label>Variable del enlace con el código del aula<input value={customVariable} onChange={(event) => setCustomVariable(event.target.value)} placeholder="unit_id" /></label>
        ) : null}
        {adapterId === "surveymonkey_recipient_existing_v1" ? (
          <label>Destinatarios creados en SurveyMonkey (JSON)
            <textarea value={recipientJson} onChange={(event) => setRecipientJson(event.target.value)} rows={5} spellCheck={false} />
          </label>
        ) : null}
        <DetalleTecnico>
          <div className="rec-detalle-campos">
            <label>Perfil de conexión
              <input value={profile} onChange={(event) => setProfile(event.target.value)} placeholder="Sin credenciales" />
            </label>
            {adapterId === "kobo_existing_v1" ? (
              <>
                <label>Tipo de recurso en Kobo
                  <select value={assetType} onChange={(event) => setAssetType(event.target.value)}>
                    <option value="survey">Formulario</option><option value="collection">Colección</option><option value="unknown">Sin identificar</option>
                  </select>
                </label>
                <label>Campo que recibe el código del aula
                  <input value={prefillField} onChange={(event) => setPrefillField(event.target.value)} placeholder="collectorID" />
                </label>
              </>
            ) : null}
          </div>
        </DetalleTecnico>
        <div className="rec-target-actions">
          {/* Antes de la primera comprobación el botón está en el panel de al lado: aquí queda para repetirla. */}
          {preflight ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => { void runPreflight(); }} disabled={Boolean(busy)}>
              {busy === "preflight" ? <Loader2 size={14} className="pulso-spin" /> : <ShieldCheck size={14} />} Comprobar
            </PulsoButton>
          ) : null}
          <PulsoButton variant="primary" size="sm" onClick={() => { void runPreview(); }} disabled={Boolean(busy) || blocked}>
            {busy === "preview" ? <Loader2 size={14} className="pulso-spin" /> : <Eye size={14} />} Ver los enlaces
          </PulsoButton>
        </div>
        {/* La garantía es real —el motor declara `remote_write` deshabilitada en
            v1— y se dice como se dice: quien prepara una salida a campo necesita
            saber que esto no le va a tocar el formulario, no leer «escritura
            hacia el proveedor». */}
        <p className="rec-policy-note"><ShieldCheck size={13} /> Esta pantalla solo lee: no crea ni cambia nada en la plataforma.</p>
      </Panel> : null}

      <Panel
        className="rec-access-result"
        data-qa-geometry-capacity="owned"
        title={activeTab === "canales" ? "Comprobación del formulario" : "Enlace y QR"}
        actions={activeTab === "canales" ? undefined : (
          <div className="rec-result-actions">
            <BotonExcelDeAccesos filas={filtro.vistas} />
            <PulsoButton variant="secondary" size="sm" onClick={() => { void save(); }} disabled={!deploymentFromPreview(preview) || Boolean(busy)}><Save size={14} /> Guardar borrador</PulsoButton>
            <PulsoButton variant="primary" size="sm" onClick={() => { void prepare(); }} disabled={!candidate || blocked || Boolean(busy)}><CheckCircle2 size={14} /> Preparar enlaces</PulsoButton>
          </div>
        )}
      >
        {activeTab === "canales" ? (
          <>
            {preflight ? (
              <div className="rec-capability-grid" data-qa-geometry-group="recopiladores/capabilities" data-qa-geometry-contract="equal">
                {Object.entries(preflight.capabilities).map(([name, capability]) => (
                  <article key={name} className={capabilityTone(capability)}>
                    <strong>{nombreDeCapacidad(name)}</strong>
                    <span>{laAppLoHace(capability)}</span>
                    <small>{plataformaAdmite(capability)}</small>
                  </article>
                ))}
              </div>
            ) : (
              // El texto anterior era exacto y aun así ilegible: los tres ejes
              // que separa el preflight son de verdad tres —`supported`,
              // `available` y la política de la versión— y se dicen así.
              <ChequeosDelOrigen ocupado={Boolean(busy)} hechos={hechosDelCanal(payload, aulasDelPlan, conAcceso)} onComprobar={() => { void runPreflight(); }} />
            )}
          </>
        ) : (
          <>
            {filasVinculacion.length ? (
              <>
                {filtro.controles}
                {qrDeFila.contenedor}
                {filtro.vistas.length ? <TableScroll>
                  <table className="rec-vinculacion-tabla">
                    <CuerpoDeVinculacion filas={filtro.vistas} rotuloDeEstado={bindingStatusLabel} onQr={qrDeFila.descargar} />
                  </table>
                </TableScroll> : null}
              </>
            ) : (
              // El vacío decía «la vista previa no produjo enlaces», que es
              // cierto y no ubica: no dice cuántas aulas esperan acceso ni
              // cuántas llevan. El plan tiene ese número desde que se sembró.
              aulasDelPlan > 0 ? (
                <AulasSinAcceso codigos={titulares.map((u) => codigosDeUnidad.get(u.unit_id) || u.label)} />
              ) : (
                <EstadoVacio icono={<Link2 size={16} aria-hidden />} titulo="Todavía no hay plan del que colgar accesos" />
              )
            )}
          </>
        )}

        {(localBlocking.length || backendBlocking.length) ? (
          <div className="rec-blockers" role="status">
            <strong>Bloqueos antes de generar</strong>
            <ul>{localBlocking.map((item) => <li key={item}>{item}</li>)}{backendBlocking.map((item, index) => <li key={`${item.code}-${index}`}>{item.code}</li>)}</ul>
          </div>
        ) : null}
        {error ? <p className="rec-inline-error" role="alert">{error}</p> : null}
      </Panel>
    </div>
    {activeTab === "canales" ? <EnlaceDeAula plan={plan} deployment={candidate} /> : null}
    </div>
  );
}
