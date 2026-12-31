// Qué tareas largas hay en curso, desde qué vista se pidieron y cuándo terminan. Con eso la app de escritorio avisa
// al terminar y muestra el avance en su icono (desktop/avisos.cjs). Dos fuentes: los archivos que se generan (la
// bandeja de Entregables) y los trabajos del motor que no dejan un archivo.

import { alLeerUnJob, type JobSnapshot } from "../../api/jobs";
import { useBandejaEntregables } from "../../components/entregables/bandejaStore";

/** Con menos de esto la persona todavía está mirando. */
export const TAREA_LARGA_MS = 15_000;

type Tarea = { nombre: string; ruta: string; inicio: number; porcentaje: number | null };
export type TareaTerminada = { tarea: string; ruta: string };

/** Trabajos del motor que alguien espera. Los demás (preparación, miniaturas, vistas previas) no se avisan. */
const NOMBRES: Readonly<Record<string, string>> = {
  calc_muestra_aulas_construir: "Marco de aulas",
  calc_muestra_aulas_comparar: "Comparación de métodos",
  calc_muestra_aulas_seleccionar: "Selección de cursos-horario",
  calc_muestra_aulas_certeza: "Certeza de cobertura",
  calc_muestra_aulas_simular_reemplazos: "Simulación de reemplazos",
  "monitoreo.sync": "Actualización de Monitoreo",
  "monitoreo.sheets_sync": "Lectura de Google Sheets",
  "monitoreo.sheets_publish": "Publicación en Google Sheets",
  "monitoreo.mailchimp_sync": "Lectura de Mailchimp",
  "recopiladores.mail_sync": "Sincronización con Mailchimp",
  "recopiladores.mail_seguimiento_sync": "Seguimiento del correo",
  "validacion.v2.auditoria": "Auditoría de la base",
};

/** La vista en que se pidió, sin el panel que estuviera abierto encima. */
function vistaActual(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("panel");
  return url.pathname + url.search;
}

export function crearSeguimiento(alTerminar: (t: TareaTerminada) => void, alAvanzar: (valor: number | null) => void, ahora: () => number = Date.now) {
  const enCurso = new Map<string, Tarea>();

  const publicar = () => {
    const mayor = [...enCurso.values()].sort((a, b) => a.inicio - b.inicio)[0];
    alAvanzar(mayor ? (mayor.porcentaje === null ? -1 : mayor.porcentaje / 100) : null);
  };

  return {
    avanza(id: string, nombre: string, porcentaje: number | null, inicio = ahora()) {
      const previa = enCurso.get(id);
      if (previa) previa.porcentaje = porcentaje;
      else enCurso.set(id, { nombre, porcentaje, inicio, ruta: vistaActual() });
      publicar();
    },
    /** `null`: la canceló la persona y no hay nada que decirle. */
    termina(id: string, bien: boolean | null) {
      const tarea = enCurso.get(id);
      if (!tarea) return;
      enCurso.delete(id);
      publicar();
      if (bien === null || ahora() - tarea.inicio < TAREA_LARGA_MS) return;
      alTerminar({ tarea: `${bien ? "Terminado" : "No terminó"}: ${tarea.nombre}`, ruta: tarea.ruta });
    },
  };
}

export type Seguimiento = ReturnType<typeof crearSeguimiento>;

function porcentajeDe(snap: JobSnapshot): number | null {
  const valor = Number(snap.progress && "percent" in snap.progress ? snap.progress.percent : Number.NaN);
  return Number.isFinite(valor) ? Math.min(100, Math.max(0, valor)) : null;
}

/** Conecta las dos fuentes. Devuelve la desuscripción. */
export function seguirTareas(seguimiento: Seguimiento): () => void {
  const soltarJobs = alLeerUnJob((snap) => {
    const nombre = NOMBRES[snap.kind];
    if (!nombre) return;
    if (snap.status === "running") seguimiento.avanza(snap.id, nombre, porcentajeDe(snap));
    else seguimiento.termina(snap.id, snap.status === "cancelled" ? null : snap.status === "done" && (snap.result_data as { ok?: unknown })?.ok !== false);
  });
  const vistas = new Set<string>();
  const soltarBandeja = useBandejaEntregables.subscribe(({ entradas }) => {
    const ids = new Set(entradas.map((e) => e.id));
    for (const { id, estado, inicio } of entradas) {
      if (estado.fase === "en_curso") {
        vistas.add(id);
        seguimiento.avanza(id, estado.titulo, estado.porcentaje ?? null, inicio);
      } else if (vistas.delete(id)) seguimiento.termina(id, estado.fase === "lista");
    }
    vistas.forEach((id) => { if (!ids.has(id)) { vistas.delete(id); seguimiento.termina(id, null); } });
  });
  return () => { soltarJobs(); soltarBandeja(); };
}
