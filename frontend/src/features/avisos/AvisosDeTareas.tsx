import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { nombreVisibleDelProyecto } from "../../api/client";
import { useOptionalProjectShell } from "../project/ProjectShell";
import { crearSeguimiento, seguirTareas } from "./tareasLargas";

/** En la app de escritorio: aviso del sistema al terminar una tarea larga y avance en el icono. */
export function AvisosDeTareas() {
  const status = useOptionalProjectShell()?.project.status;
  const estudio = useRef("");
  estudio.current = (status?.has_project && nombreVisibleDelProyecto(status)) || "";
  const navigate = useNavigate();
  const ir = useRef(navigate);
  ir.current = navigate;

  useEffect(() => {
    const puente = window.prosecnurApi?.avisos;
    if (!puente) return undefined;
    const soltar = seguirTareas(crearSeguimiento(
      ({ tarea, ruta }) => { void puente.tareaTerminada({ tarea, ruta, estudio: estudio.current }).catch(() => undefined); },
      (valor) => { void puente.avance(valor).catch(() => undefined); },
    ));
    const soltarAbrir = puente.alAbrir((ruta) => ir.current(ruta));
    return () => { soltar(); soltarAbrir(); void puente.avance(null).catch(() => undefined); };
  }, []);

  return null;
}
