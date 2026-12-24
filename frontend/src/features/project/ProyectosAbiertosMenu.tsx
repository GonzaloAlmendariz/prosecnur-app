// Chip de proyectos de la barra superior con varios proyectos abiertos (ADR 0154, regla 4). Muestra el proyecto de
// esta ventana y, si otro se prepara, un anillo con su avance; si no, cuántos más hay abiertos. Abre la lista de
// abiertos con su estado, "Entrar" en los listos, abrir otro e ir al selector.
//
// Se abre con estado local y sin `usePanelDireccionable`: vive en el chrome global, igual en todos los módulos, y
// escribir `?panel=` aquí competiría con el panel del módulo en curso.

import * as Popover from "@radix-ui/react-popover";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, ChevronDown, Circle, Clock, FolderOpen, LayoutGrid, Loader2 } from "lucide-react";
import { archivosFaltantes, motivoGuardadoBloqueado, nombreVisibleDelProyecto, textoArchivosFaltantes } from "../../api/client";
import { toast } from "../../components/toasterStore";
import { IsotipoCarga } from "../../app/marca/IsotipoCarga";
import { fondoDeProyecto } from "../../lib/coloresDeProyecto";
import { lecturaDeProyecto } from "../../app/lobby/lecturaProyecto";
import { nombreDeAtajo } from "../../lib/teclado";
import { MiniAvance } from "../../app/lobby/TarjetaProyectoAbierto";
import { useProyectosAbiertos } from "../../app/lobby/useProyectosAbiertos";
import { useAhora } from "../../app/WarmupReloj";
import { AvisoProyectoListo } from "./AvisoProyectoListo";
import { llevarCambiosAntesDeSalir } from "./llevarCambiosAlMotor";
import { normalizarMotivosSinGuardar, textoChipSinGuardar } from "./modeloMotivosSinGuardar";
import { projectRelTime } from "./ProjectLifecycleDialog";
import type { ProyectoAbierto, ProyectosAbiertosApi } from "./types";
import type { UseProjectReturn } from "./useProject";
import "./proyectos-abiertos.css";

function Anillo({ porcentaje }: { porcentaje: number }) {
  const r = 7;
  const circunferencia = 2 * Math.PI * r;
  return (
    <svg className="proy-anillo" viewBox="0 0 18 18" aria-hidden="true">
      <circle className="proy-anillo-fondo" cx="9" cy="9" r={r} />
      <circle
        className="proy-anillo-valor"
        cx="9"
        cy="9"
        r={r}
        strokeDasharray={circunferencia.toFixed(2)}
        strokeDashoffset={(circunferencia * (1 - porcentaje / 100)).toFixed(2)}
      />
    </svg>
  );
}

function EstadoEnMenu({ proyecto, esEste, ahora, sinGuardar }: { proyecto: ProyectoAbierto; esEste: boolean; ahora: number; sinGuardar?: string }) {
  if (esEste && sinGuardar) return <span className="proy-sub is-ambar" title={sinGuardar}>Este proyecto, con cambios sin guardar</span>;
  if (esEste) return <span className="proy-sub">Este proyecto</span>;
  if (proyecto.estado === "listo") return <span className="proy-sub is-verde">Listo</span>;
  if (proyecto.estado === "espera") return <span className="proy-sub">En espera</span>;
  if (proyecto.estado === "error") return <span className="proy-sub is-error" title={proyecto.error ?? undefined}>{proyecto.error || "No se pudo preparar el proyecto"}</span>;
  const lectura = lecturaDeProyecto(proyecto, ahora);
  if (proyecto.estado === "abriendo") return <span className="proy-sub">{lectura.titular}</span>;
  return <MiniAvance lectura={lectura} />;
}

export function ProyectosAbiertosMenu({
  api,
  project,
  onOpenProjectViewer,
}: {
  api: ProyectosAbiertosApi;
  project: UseProjectReturn;
  onOpenProjectViewer: () => void;
}) {
  const { lista } = useProyectosAbiertos(api);
  const [abierto, setAbierto] = useState(false);
  const [actualId, setActualId] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    api.current().then((p) => vivo && setActualId(p?.id ?? null)).catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [api]);

  const { status } = project;
  const nombre = nombreVisibleDelProyecto(status) ?? lista.find((p) => p.id === actualId)?.nombre ?? "Proyecto";
  const bloqueo = motivoGuardadoBloqueado(status);
  // Un .pulso incompleto: el proyecto declara archivos que no trae.
  const faltantes = archivosFaltantes(status);
  const avisoFaltantes = faltantes.length ? textoArchivosFaltantes(faltantes) : null;
  // Si al proyecto ya le faltan archivos, el aviso de "guardado sin" diría lo mismo dos veces.
  const refsPerdidas = avisoFaltantes ? [] : (project.refsPerdidas ?? []);
  // Como el indicador de un solo proyecto: el motivo de "sin guardar" va en el tooltip y en el nombre accesible.
  const textoSinGuardar = status.dirty ? textoChipSinGuardar(normalizarMotivosSinGuardar(status.dirty_reasons)) : undefined;
  const otros = lista.filter((p) => p.id !== actualId);
  const prepara = otros.find((p) => p.estado === "preparando") ?? null;
  const ahora = useAhora(Boolean(prepara) || otros.some((p) => p.estado === "abriendo"));
  const avance = useMemo(() => (prepara ? lecturaDeProyecto(prepara, ahora).porcentaje : null), [prepara, ahora]);
  const tope = Number.isFinite(api.tope) && api.tope > 0 ? api.tope : 3;
  const lleno = lista.length >= tope;

  const entrar = (id: string) => {
    setAbierto(false);
    void llevarCambiosAntesDeSalir().then(() => api.enter(id)).catch((err: unknown) => toast.error("No se pudo entrar al proyecto", { detalle: err instanceof Error ? err.message : String(err) }));
  };

  return (
    <div className="pulso-project-indicator proy-indicador">
      <Popover.Root open={abierto} onOpenChange={setAbierto}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className={`proy-chip ${status.dirty ? "is-dirty" : "is-saved"}`}
            title={status.path ? `Proyectos abiertos. Este: ${status.path}` : "Proyectos abiertos"}
            aria-label={`Proyectos abiertos. Este: ${nombre}`}
          >
            <IsotipoCarga detenido fondo={fondoDeProyecto(status.color_proyecto ?? lista.find((p) => p.id === actualId)?.color)} className="proy-chip-iso" />
            <span className="proy-chip-nombre">{nombre}</span>
            {project.guardando ? (
              <span className="proy-chip-estado is-guardando" role="status" title="Guardando el proyecto. Si el motor está terminando otro cálculo, espera a que acabe.">
                <Loader2 size={10} aria-hidden="true" className="pulso-spin" />
                guardando
              </span>
            ) : project.error && status.dirty ? (
              <span className="proy-chip-estado is-error" title={project.error} aria-label={`No se guardó: ${project.error}`}>
                <AlertTriangle size={10} aria-hidden="true" />
                no se guardó
              </span>
            ) : status.dirty ? (
              <span className="proy-chip-estado is-dirty" title={textoSinGuardar} aria-label={textoSinGuardar}>
                <Circle size={7} fill="currentColor" aria-hidden="true" />
                sin guardar
              </span>
            ) : status.last_saved_at ? (
              <span className="proy-chip-estado is-saved" title="Sin cambios desde el último guardado">
                <CheckCircle2 size={10} aria-hidden="true" />
                {projectRelTime(status.last_saved_at)}
              </span>
            ) : null}
            {project.areasSinEnviar?.length ? (
              <span
                className="proy-chip-estado is-error"
                title={`El último cambio de ${project.areasSinEnviar.join(" y ")} no llegó al motor y no está en el archivo. Revísalo y guarda otra vez.`}
              >
                <AlertTriangle size={10} aria-hidden="true" />
                guardado incompleto
              </span>
            ) : null}
            {refsPerdidas.length > 0 ? (
              <span
                className="proy-chip-estado is-dirty"
                title={`El .pulso se guardó sin ${refsPerdidas.join(", ")}. El archivo ya no estaba en la sesión, así que al abrirlo en otra máquina esa pieza faltará. Vuelve a subirla y guarda otra vez.`}
              >
                <AlertTriangle size={10} aria-hidden="true" />
                {refsPerdidas.length === 1 ? "falta 1 recurso" : `faltan ${refsPerdidas.length} recursos`}
              </span>
            ) : null}
            {avisoFaltantes ? (
              <span className="proy-chip-estado is-dirty" title={avisoFaltantes.detalle} aria-label={avisoFaltantes.detalle}>
                <AlertTriangle size={10} aria-hidden="true" />
                {avisoFaltantes.chip}
              </span>
            ) : null}
            {bloqueo ? (
              <span className="proy-chip-estado is-dirty" title={bloqueo}>
                <AlertTriangle size={10} aria-hidden="true" />
                sólo lectura
              </span>
            ) : null}
            {otros.length ? (
              <span className="proy-chip-otros" data-proy-otros={prepara ? "preparando" : "abiertos"}>
                {prepara && avance !== null ? (
                  <>
                    <Anillo porcentaje={avance} />
                    {avance} %
                  </>
                ) : (
                  `+${otros.length}`
                )}
              </span>
            ) : null}
            <ChevronDown size={14} aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="proy-menu" align="end" sideOffset={8} collisionPadding={12} aria-label="Proyectos abiertos">
            <p className="proy-menu-cab">Proyectos abiertos</p>
            <div className="proy-menu-lista" data-qa-geometry-group="proy-menu-lista" data-qa-geometry-contract="equal">
              {lista.map((p) => {
                const esEste = p.id === actualId;
                const listo = p.estado === "listo" && !esEste;
                const icono =
                  p.estado === "espera" ? (
                    <span className="proy-fila-iso is-espera" aria-hidden="true"><Clock size={16} /></span>
                  ) : p.estado === "error" ? (
                    <span className="proy-fila-iso is-error" aria-hidden="true"><AlertTriangle size={16} /></span>
                  ) : (
                    <span className="proy-fila-iso" aria-hidden="true">
                      <IsotipoCarga detenido={p.estado === "listo"} fondo={fondoDeProyecto(p.color)} />
                    </span>
                  );
                const contenido = (
                  <>
                    {icono}
                    <span className="proy-fila-txt">
                      <b title={p.nombre}>{p.nombre}</b>
                      <EstadoEnMenu proyecto={p} esEste={esEste} ahora={ahora} sinGuardar={esEste ? textoSinGuardar : undefined} />
                    </span>
                    {esEste ? <Check size={16} aria-hidden="true" className="proy-fila-check" /> : listo ? <span className="proy-entrar-rotulo" aria-hidden="true">Entrar</span> : <span />}
                  </>
                );
                if (esEste) {
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="proy-fila is-activo"
                      data-qa-geometry-member="proy-menu-lista"
                      aria-current="true"
                      aria-label={`${p.nombre}, este proyecto. Gestionar proyecto`}
                      onClick={() => {
                        setAbierto(false);
                        onOpenProjectViewer();
                      }}
                    >
                      {contenido}
                    </button>
                  );
                }
                if (listo) {
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="proy-fila"
                      data-qa-geometry-member="proy-menu-lista"
                      aria-label={`Entrar a ${p.nombre}`}
                      onClick={() => entrar(p.id)}
                    >
                      {contenido}
                    </button>
                  );
                }
                return (
                  <div key={p.id} className="proy-fila is-quieta" data-qa-geometry-member="proy-menu-lista">
                    {contenido}
                  </div>
                );
              })}
            </div>
            <div className="proy-menu-sep" role="separator" />
            <button
              type="button"
              className="proy-menu-accion"
              disabled={lleno}
              title={lleno ? `Hay ${tope} proyectos abiertos. Cierra uno para abrir otro.` : undefined}
              onClick={() => {
                setAbierto(false);
                void api
                  .open()
                  .then((r) => {
                    if (!r.ok && r.code !== "E_CANCELADO") toast.error("No se pudo abrir el proyecto", { detalle: r.message });
                  })
                  .catch(() => undefined);
              }}
            >
              <FolderOpen size={16} aria-hidden="true" />
              Abrir otro proyecto
              <small>{nombreDeAtajo("O")}</small>
            </button>
            <button
              type="button"
              className="proy-menu-accion"
              onClick={() => {
                setAbierto(false);
                void llevarCambiosAntesDeSalir().then(() => api.showLobby()).catch(() => undefined);
              }}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              Ir al selector de proyectos
            </button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <AvisoProyectoListo lista={lista} actualId={actualId} onEntrar={entrar} />
    </div>
  );
}

export default ProyectosAbiertosMenu;
