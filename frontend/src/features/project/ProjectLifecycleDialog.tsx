import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Clipboard,
  FilePlus2,
  FolderOpen,
  FolderX,
  LayoutGrid,
  Power,
  Save,
  X,
} from "lucide-react";
import { copiarTexto } from "../../lib/portapapeles";
import { useModalPropio } from "../../components/salidaDeModal";
import { MotivosSinGuardar } from "./MotivosSinGuardar";
import { projectRelTime } from "./tiempoRelativo";
import type { MotivoSinGuardar } from "./modeloMotivosSinGuardar";

export type ProjectLifecycleIntent = "manage" | "selector" | "appExit";

export type ProjectLifecycleAction =
  | "save"
  | "saveAs"
  | "saveThenSelector"
  | "selector"
  | "saveThenExit"
  | "exit"
  | null;

/** `comprobando`: el motor todavía no contesta. `fallida`: no se pudo saber si hay cambios. */
export type VerificacionDeCambios = "lista" | "comprobando" | "fallida";

export { projectRelTime } from "./tiempoRelativo";

/**
 * ADR 0112 §5: quien recibe el `.pulso` recibe los contactos de las campañas
 * de correo. Al guardar se dice en una línea; `null` si no lleva ninguno.
 */
export function avisoDeContactos(campanas: unknown): string | null {
  const n = typeof campanas === "number" ? campanas : Array.isArray(campanas) ? Number(campanas[0]) : Number.NaN;
  if (!Number.isFinite(n) || n < 1) return null;
  const entero = Math.round(n);
  return `Este proyecto lleva los contactos de ${entero} ${entero === 1 ? "campaña" : "campañas"}`;
}

/** Aviso de la base del cliente telefónica que viaja en el `.pulso` (ADR 0156), o `null` sin ella. */
export function avisoDeBaseCliente(rondas: unknown): string | null {
  const n = typeof rondas === "number" ? rondas : Array.isArray(rondas) ? Number(rondas[0]) : Number.NaN;
  if (!Number.isFinite(n) || n < 1) return null;
  const entero = Math.round(n);
  return `Este proyecto lleva la base del cliente de ${entero} ${entero === 1 ? "ronda telefónica" : "rondas telefónicas"}`;
}

export default function ProjectLifecycleDialog({
  intent,
  projectName,
  projectPath,
  dirty,
  lastSavedAt,
  busy,
  action,
  error,
  notice,
  contactosCampanas,
  baseClienteRondas,
  motivos = [],
  cierraProyecto = false,
  verificacion = "lista",
  onCancel,
  onSave,
  onSaveAs,
  onSaveAndContinue,
  onContinueWithoutSave,
}: {
  intent: ProjectLifecycleIntent;
  projectName: string;
  projectPath: string;
  dirty: boolean;
  lastSavedAt: string | null;
  /** Campañas de correo cuyos contactos viajan en el `.pulso`. */
  contactosCampanas?: number;
  baseClienteRondas?: number;
  /** Qué dejó el proyecto «sin guardar» (L22). */
  motivos?: readonly MotivoSinGuardar[];
  /** Con varios proyectos abiertos (ADR 0154) dejar el proyecto lo cierra y libera su cupo: se dice así. */
  cierraProyecto?: boolean;
  verificacion?: VerificacionDeCambios;
  busy: boolean;
  action: ProjectLifecycleAction;
  error: string;
  notice: string;
  onCancel: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onSaveAndContinue: () => void;
  onContinueWithoutSave: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  // Nace del control que lo abrió, devuelve el foco ahí y sale con animación, como el diálogo del kit (W13).
  const modal = useModalPropio<HTMLDivElement, HTMLElement>();
  const [copiedPath, setCopiedPath] = useState(false);
  const isAppExit = intent === "appExit";

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  useEffect(() => {
    if (!copiedPath) return;
    const timeout = window.setTimeout(() => setCopiedPath(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copiedPath]);

  async function copyProjectPath() {
    if (!projectPath) return;
    try {
      await copiarTexto(projectPath);
      setCopiedPath(true);
    } catch {
      setCopiedPath(false);
    }
  }

  const title = isAppExit
    ? "Cerrar Prosecnur"
    : intent === "selector"
      ? cierraProyecto ? "Cerrar proyecto" : "Volver al selector"
      : "Proyecto actual";
  const sinConfirmar = verificacion !== "lista";
  const lead = verificacion === "comprobando"
    ? "El motor está terminando un cálculo. Puedes esperar, guardar y cerrar cuando termine, o cerrar sin guardar."
    : verificacion === "fallida"
      ? "Puede haber cambios que el archivo no tiene. Guarda antes de cerrar para no perderlos."
      : isAppExit
    ? dirty
      ? "Hay cambios pendientes en el archivo del proyecto. Guarda antes de cerrar o continúa sin guardar."
      : "El proyecto está guardado. Puedes cerrar Prosecnur cuando quieras."
    : cierraProyecto
      ? dirty
        ? "Hay cambios pendientes. Guarda el archivo antes de cerrar el proyecto o ciérralo sin guardar."
        : "El proyecto está guardado. Al cerrarlo se libera su lugar para abrir otro."
      : dirty
        ? "Hay cambios pendientes. Guarda el archivo antes de cambiar de proyecto o vuelve sin guardar."
        : "El archivo del proyecto está guardado y listo para abrir otro proyecto.";
  const primaryLabel = isAppExit
    ? dirty
      ? "Guardar y cerrar"
      : "Cerrar Prosecnur"
    : cierraProyecto
      ? dirty ? "Guardar y cerrar" : "Cerrar proyecto"
      : dirty ? "Guardar y volver" : "Volver al selector";
  const secondaryDangerLabel = isAppExit || cierraProyecto ? "Cerrar sin guardar" : "Volver sin guardar";
  const primaryAction = isAppExit
    ? dirty
      ? "saveThenExit"
      : "exit"
    : dirty
      ? "saveThenSelector"
      : "selector";

  return (
    <div
      ref={modal.raiz}
      data-modal-propio="fondo"
      className="pulso-project-confirm-scrim"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pulso-project-confirm-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <section
        ref={modal.panel}
        data-modal-propio="panel"
        className={`pulso-project-confirm ${dirty ? "is-dirty" : "is-saved"}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="pulso-project-confirm-head">
          <span className="pulso-project-confirm-icon" aria-hidden="true">
            {isAppExit ? <Power size={17} /> : <FolderOpen size={17} />}
          </span>
          <div className="pulso-project-confirm-titleblock">
            <div className="pulso-project-confirm-kicker">
              <span>{title}</span>
              <span className="pulso-project-confirm-filetype">.pulso</span>
            </div>
            <h2 id="pulso-project-confirm-title">{projectName}</h2>
          </div>
          <button
            type="button"
            className="pulso-icon"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancelar"
          >
            <X size={13} />
          </button>
        </header>

        <div className="pulso-project-confirm-body">
          <div className="pulso-project-confirm-summary">
            <div className={`pulso-project-confirm-state ${dirty ? "is-dirty" : "is-saved"}`}>
              {dirty ? <Circle size={8} fill="currentColor" /> : <CheckCircle2 size={14} />}
              <span>{verificacion === "comprobando" ? "Comprobando si hay cambios" : sinConfirmar ? "Sin confirmar si hay cambios" : dirty ? "Cambios sin guardar" : `Guardado ${projectRelTime(lastSavedAt)}`}</span>
            </div>
            <p>{lead}</p>
            {dirty && !sinConfirmar ? <MotivosSinGuardar motivos={motivos} /> : null}
            {avisoDeContactos(contactosCampanas) ? (
              <p data-testid="proyecto-contactos" role="note">{avisoDeContactos(contactosCampanas)}.</p>
            ) : null}
            {avisoDeBaseCliente(baseClienteRondas) ? (
              <p data-testid="proyecto-base-cliente" role="note">{avisoDeBaseCliente(baseClienteRondas)}.</p>
            ) : null}
          </div>

          {projectPath && (
            <div className="pulso-project-confirm-path">
              <span>Ruta del proyecto</span>
              <code>{projectPath}</code>
              <button
                type="button"
                className={`pulso-project-confirm-copy ${copiedPath ? "is-copied" : ""}`}
                onClick={() => void copyProjectPath()}
                disabled={busy}
              >
                {copiedPath ? <Check size={12} /> : <Clipboard size={12} />}
                {copiedPath ? "Copiada" : "Copiar ruta"}
              </button>
            </div>
          )}

          {notice && (
            <p className="pulso-project-confirm-notice" role="status">{notice}</p>
          )}
          {error && (
            <p className="pulso-project-confirm-error" role="alert">{error}</p>
          )}
        </div>

        <footer className="pulso-project-confirm-actions">
          <button
            type="button"
            className="pulso-project-confirm-button is-quiet"
            onClick={onCancel}
            disabled={busy}
            ref={cancelRef}
          >
            Cancelar
          </button>
          <div className="pulso-project-confirm-action-set">
            <div className="pulso-project-confirm-save-group">
              {dirty && (
                <button
                  type="button"
                  className="pulso-project-confirm-button"
                  onClick={onSave}
                  disabled={busy}
                >
                  <Save size={14} />
                  {action === "save" ? "Guardando…" : "Guardar"}
                </button>
              )}
              <button
                type="button"
                className={`pulso-project-confirm-button${error ? " is-primary" : ""}`}
                onClick={onSaveAs}
                disabled={busy}
              >
                <FilePlus2 size={14} />
                {action === "saveAs" ? "Guardando…" : "Guardar como"}
              </button>
            </div>
            <div className="pulso-project-confirm-leave-group">
              {dirty && (
                <button
                  type="button"
                  className="pulso-project-confirm-button is-danger"
                  onClick={onContinueWithoutSave}
                  disabled={busy}
                >
                  <ArrowLeft size={14} />
                  {action === (isAppExit ? "exit" : "selector") ? "Saliendo…" : secondaryDangerLabel}
                </button>
              )}
              <button
                type="button"
                className={`pulso-project-confirm-button${error ? "" : " is-primary"}`}
                onClick={dirty ? onSaveAndContinue : onContinueWithoutSave}
                disabled={busy}
              >
                {isAppExit ? <Power size={14} /> : cierraProyecto ? <FolderX size={14} /> : <LayoutGrid size={14} />}
                {action === primaryAction ? "Procesando…" : primaryLabel}
              </button>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
