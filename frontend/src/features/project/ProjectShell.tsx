// =============================================================================
// ProjectShell — wrapper que pega el feature project al árbol de la app
// =============================================================================
// Hace 4 cosas:
//   1. Instancia useProject una sola vez (raíz de la app).
//   2. Provee el state via ProjectContext para que el Layout (header) y
//      cualquier consumer profundo accedan sin prop-drilling.
//   3. Delega el cambio de proyecto al BootGate: cerrar proyecto desmonta la
//      suite y vuelve a la selección inicial.
//   4. Conecta los comandos del menú nativo (Cmd+S/Cmd+O/Cmd+N/etc.) que
//      el main process envía vía window.prosecnurApi.onMenuCommand.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { apiShutdown } from "../../api/client";
import ProjectLifecycleDialog, {
  type ProjectLifecycleAction,
  type ProjectLifecycleIntent,
  type VerificacionDeCambios,
} from "./ProjectLifecycleDialog";
import { useProject, type UseProjectReturn } from "./useProject";
import { useSession } from "../../lib/SessionContext";
import { useStoreResetOnSessionChange } from "../../lib/useStoreResetOnSessionChange";
import { ArchivoCambiadoDialog } from "./ArchivoCambiadoDialog";
import { llevarCambiosAntesDeCerrar } from "./llevarCambiosAlMotor";
import { fechaConHora } from "../../lib/formatoFecha";
import { areasSinGuardar, normalizarMotivosSinGuardar } from "./modeloMotivosSinGuardar";

type ProjectShellCtx = {
  project: UseProjectReturn;
  openProjectViewer: () => void;
  requestProjectSelector: () => void;
  requestAppExit: () => void;
};

/** Una comprobación rápida no muestra el paso intermedio. */
const ESPERA_ANTES_DE_ABRIR_MS = 350;

const Ctx = createContext<ProjectShellCtx | null>(null);

export function useProjectShell(): ProjectShellCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useProjectShell debe usarse dentro de <ProjectShell>");
  return ctx;
}

export function useOptionalProjectShell(): ProjectShellCtx | null {
  return useContext(Ctx);
}

export default function ProjectShell({ children }: { children: React.ReactNode }) {
  const { sessionId } = useSession();
  const project = useProject(sessionId);
  const devOpenAttemptRef = useRef("");
  const [dialogIntent, setDialogIntent] = useState<ProjectLifecycleIntent | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [dialogNotice, setDialogNotice] = useState("");
  const [dialogAction, setDialogAction] = useState<ProjectLifecycleAction>(null);
  // Si el estado que muestra el diálogo es el de ahora, se está leyendo o no se pudo leer.
  const [verificacion, setVerificacion] = useState<VerificacionDeCambios>("lista");
  const mountedRef = useRef(true);
  // Resetea stores Zustand globales al cambiar de proyecto (sid). Sin
  // esto, configuración del proyecto anterior persistía en dashboard /
  // analítica / gráficos / wizards mientras los stores re-hidrataban.
  useStoreResetOnSessionChange();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // El escritorio guarda este resumen para decir qué se perdió si el motor se detiene: entonces ya no se le puede preguntar.
  const { has_project: hayProyecto, dirty: sinGuardar, last_saved_at: guardadoAt, dirty_reasons: motivosCrudos } = project.status;
  useEffect(() => {
    if (!hayProyecto) return;
    void window.prosecnurApi?.projects?.anotarGuardado?.({
      guardadoEn: fechaConHora(guardadoAt),
      sinGuardar,
      cambios: areasSinGuardar(normalizarMotivosSinGuardar(motivosCrudos)),
    }).catch(() => undefined);
  }, [hayProyecto, sinGuardar, guardadoAt, motivosCrudos]);

  const closeDialog = useCallback(() => {
    if (project.busy || dialogAction) return;
    setDialogIntent(null);
    setDialogError("");
    setDialogNotice("");
  }, [dialogAction, project.busy]);

  const openDialog = useCallback((intent: ProjectLifecycleIntent) => {
    setDialogError("");
    setDialogNotice("");
    setDialogAction(null);
    setDialogIntent(intent);
  }, []);

  const finishAppExit = useCallback(async () => {
    if (window.prosecnurApi?.confirmAppClose) {
      await window.prosecnurApi.confirmAppClose();
      return;
    }
    await apiShutdown().catch(() => null);
    try {
      window.close();
    } catch {
      // Algunos navegadores ignoran window.close() si la ventana no fue abierta por script.
    }
  }, []);

  const closeProjectToSelector = useCallback(async () => {
    const closed = await project.close();
    if (!closed) {
      setDialogError("No pudimos volver al selector. Inténtalo otra vez.");
      return false;
    }
    setDialogIntent(null);
    return true;
  }, [project]);

  const runDialogAction = useCallback(async (
    action: Exclude<ProjectLifecycleAction, null>,
    runner: () => Promise<boolean | void>,
  ) => {
    if (dialogAction || project.busy) return;
    setDialogError("");
    setDialogNotice("");
    setDialogAction(action);
    try {
      await runner();
    } finally {
      if (mountedRef.current) setDialogAction(null);
    }
  }, [dialogAction, project.busy]);

  // La causa de un guardado fallido la deja useProject en `project.error`, con la salida que propone el motor.
  const handleDialogSave = useCallback(() => {
    void runDialogAction("save", async () => {
      if (await project.save()) setDialogNotice("Proyecto guardado.");
    });
  }, [project, runDialogAction]);

  const handleDialogSaveAs = useCallback(() => {
    void runDialogAction("saveAs", async () => {
      const saved = await project.saveAs();
      if (saved) setDialogNotice("Copia guardada como nuevo archivo .pulso.");
    });
  }, [project, runDialogAction]);

  const handleSaveAndContinue = useCallback(() => {
    const target = dialogIntent;
    if (!target) return;
    void runDialogAction(target === "appExit" ? "saveThenExit" : "saveThenSelector", async () => {
      if (!(await project.save())) return;
      if (target === "appExit") {
        await finishAppExit();
      } else {
        await closeProjectToSelector();
      }
    });
  }, [closeProjectToSelector, dialogIntent, finishAppExit, project, runDialogAction]);

  const handleContinueWithoutSave = useCallback(() => {
    const target = dialogIntent;
    if (!target) return;
    void runDialogAction(target === "appExit" ? "exit" : "selector", async () => {
      if (target === "appExit") {
        await finishAppExit();
      } else {
        await closeProjectToSelector();
      }
    });
  }, [closeProjectToSelector, dialogIntent, finishAppExit, runDialogAction]);

  /**
   * Abre el diálogo con el estado de ahora: envía lo que falte y pregunta al motor si hay cambios. Si el motor tarda
   * porque está calculando, el diálogo se abre igual y dice que se está comprobando. Devuelve el estado leído.
   */
  const abrirConEstadoAlDia = useCallback(async (intent: ProjectLifecycleIntent) => {
    let abierto = false;
    const abrir = (estado: VerificacionDeCambios) => {
      setVerificacion(estado);
      if (!abierto) openDialog(intent);
      abierto = true;
    };
    const demora = window.setTimeout(() => abrir("comprobando"), ESPERA_ANTES_DE_ABRIR_MS);
    await llevarCambiosAntesDeCerrar().catch(() => undefined);
    const latest = await project.refresh();
    window.clearTimeout(demora);
    if (!mountedRef.current) return latest;
    if (latest && !latest.has_project && !abierto) return latest;
    abrir(latest ? "lista" : "fallida");
    return latest;
  }, [openDialog, project]);

  const openProjectViewer = useCallback(() => {
    void abrirConEstadoAlDia("manage");
  }, [abrirConEstadoAlDia]);

  const requestProjectSelector = useCallback(() => {
    if (!project.status.has_project) {
      void project.close();
      return;
    }
    void abrirConEstadoAlDia("selector");
  }, [abrirConEstadoAlDia, project]);

  const requestAppExit = useCallback(() => {
    if (!project.status.has_project) {
      void finishAppExit();
      return;
    }
    void abrirConEstadoAlDia("appExit").then((latest) => {
      if (latest && !latest.has_project) void finishAppExit();
    });
  }, [abrirConEstadoAlDia, finishAppExit, project.status.has_project]);

  // El guardado se detuvo porque el archivo cambió fuera de la app: decide la persona, en su propio diálogo.
  const { archivoCambiado } = project;
  useEffect(() => {
    if (archivoCambiado) setDialogIntent(null);
  }, [archivoCambiado]);

  // Dev-only: permite validar una pantalla web con un .pulso abierto sin
  // depender del modal de path manual ni del clipboard del navegador embebido.
  // Ejemplo: /monitoreo?devPulso=/Users/.../Proyecto.pulso
  useEffect(() => {
    if (!import.meta.env.DEV || !sessionId || project.busy) return;
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const rawPath =
      url.searchParams.get("devPulso") ??
      url.searchParams.get("devProject") ??
      url.searchParams.get("pulso");
    const projectPath = rawPath?.trim() ?? "";
    if (!projectPath) return;
    url.searchParams.delete("devPulso");
    url.searchParams.delete("devProject");
    url.searchParams.delete("pulso");
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ""}${url.hash}`;
    const activePath = project.status.path?.trim() ?? "";
    if (project.status.has_project && activePath === projectPath) {
      window.history.replaceState(window.history.state, "", nextUrl);
      return;
    }
    const attemptKey = `${activePath}->${projectPath}`;
    if (devOpenAttemptRef.current === attemptKey) return;
    devOpenAttemptRef.current = attemptKey;

    let cancelled = false;
    void (async () => {
      const r = await project.open(projectPath);
      if (cancelled || !r) return;
      window.history.replaceState(window.history.state, "", nextUrl);
      window.location.replace(nextUrl);
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionId, project.status.has_project, project.status.path, project.busy, project.open]);

  // Suscribir a comandos del menú nativo (Cmd+S, Cmd+O, etc.)
  useEffect(() => {
    if (!window.prosecnurApi) return undefined;
    let disposed = false;

    window.prosecnurApi.getLaunchProject?.().then(async (path) => {
      if (disposed || !path) return;
      await project.open(path);
    }).catch(() => {
      // Compatibilidad con builds antiguos del bridge Electron.
    });

    const cleanup = window.prosecnurApi.onMenuCommand(async (command) => {
      // Con varios proyectos (ADR 0154), abrir y crear van al registro del proceso principal: abrir en este
      // backend reemplazaría el proyecto que la ventana muestra.
      const proyectos = window.prosecnurApi?.projects;
      if (proyectos && (command === "project:new" || command === "project:open")) {
        // Se prepara de fondo; el chip de proyectos muestra su avance (regla 7).
        await (command === "project:new" ? proyectos.create() : proyectos.open()).catch(() => undefined);
        return;
      }
      if (command === "project:new") {
        await project.newProject();
      } else if (command === "project:open") {
        await project.open();
      } else if (command === "project:save") {
        await project.save();
      } else if (command === "project:saveAs") {
        await project.saveAs();
      } else if (command === "project:close") {
        requestProjectSelector();
      } else if (command.startsWith("project:openRecent:")) {
        const path = command.slice("project:openRecent:".length);
        await project.open(path);
      }
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [project, requestProjectSelector]);

  useEffect(() => {
    const electronApi = window.prosecnurApi;
    if (!electronApi) return undefined;
    electronApi.setAppCloseGuardReady?.(true);
    const cleanup = electronApi.onAppCloseRequest?.(() => {
      requestAppExit();
    });
    return () => {
      cleanup?.();
      electronApi.setAppCloseGuardReady?.(false);
    };
  }, [requestAppExit]);

  const ctxValue = useMemo<ProjectShellCtx>(
    () => ({
      project,
      openProjectViewer,
      requestProjectSelector,
      requestAppExit,
    }),
    [openProjectViewer, project, requestAppExit, requestProjectSelector],
  );

  return (
    <Ctx.Provider value={ctxValue}>
      {children}
      {dialogIntent && typeof document !== "undefined" && createPortal(
        <ProjectLifecycleDialog
          intent={dialogIntent}
          cierraProyecto={Boolean(window.prosecnurApi?.projects)}
          projectName={project.status.name ?? "Proyecto"}
          projectPath={project.status.path ?? ""}
          dirty={project.status.dirty || verificacion !== "lista"}
          verificacion={verificacion}
          lastSavedAt={project.status.last_saved_at}
          contactosCampanas={project.status.contactos_campanas}
          baseClienteRondas={project.status.base_cliente_rondas}
          motivos={normalizarMotivosSinGuardar(project.status.dirty_reasons)}
          busy={project.busy || !!dialogAction}
          action={dialogAction}
          error={dialogError || project.error}
          notice={dialogNotice}
          onCancel={closeDialog}
          onSave={handleDialogSave}
          onSaveAs={handleDialogSaveAs}
          onSaveAndContinue={handleSaveAndContinue}
          onContinueWithoutSave={handleContinueWithoutSave}
        />,
        document.body,
      )}
      {archivoCambiado ? (
        <ArchivoCambiadoDialog
          cambio={archivoCambiado}
          ocupado={project.busy}
          error=""
          onGuardarCopia={() => void project.saveAs(`${project.status.name ?? "Proyecto"} (copia)`)}
          onAbrirVersion={() => void project.abrirVersionDelArchivo()}
          onReemplazar={() => void project.save({ forzar: true })}
          onCancelar={project.descartarArchivoCambiado}
        />
      ) : null}
    </Ctx.Provider>
  );
}
