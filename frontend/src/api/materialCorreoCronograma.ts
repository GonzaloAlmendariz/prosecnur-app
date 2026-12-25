// materialCorreoCronograma.ts: el cronograma de envíos del estudio (Material de campo > Correo > Entrega,
// ADR 0155 §5).
//
//   GET  /api/recopiladores/correo/cronograma         el modelo: semanas, días, fases por campaña, avisos.
//   POST /api/recopiladores/correo/cronograma/excel   el mismo cronograma como Excel (entregable registrado).
//
// Normalización defensiva: R serializa un vector de largo uno como escalar y una lista vacía como `{}`.

import { apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

export type TipoDeAlcance = "todos_los_publicos" | "algunos_publicos" | "referencia";

/** Una fila del cronograma: los envíos iguales del mismo día, con los públicos a los que llegan. */
export type FilaDelCronograma = {
  /** "Recordatorio 1, ronda 2"; sin la ronda cuando el estudio tiene una sola. */
  nombre: string;
  fecha: string | null;
  /** "4 de 4 públicos" o los nombres de los que sí. */
  publicos_rotulo: string;
  alcance: AlcanceDelEnvio | null;
  /** Públicos cuya fecha ya pasó sin que conste el envío. */
  sin_registro: string[];
};

export type AlcanceDelEnvio = { tipo: TipoDeAlcance; rotulo: string; publicos: number };

export type SemanaDelCronograma = { numero: number; desde: string; hasta: string; rotulo: string };

export type DiaDelCronogramaDeEnvios = {
  fecha: string;
  letra: string;
  dia: number;
  mes: string;
  cambia_mes: boolean;
  fin_de_semana: boolean;
};

export type ActividadDelCronograma = {
  codigo: string;
  /** Id estable del envío en su campaña (`invitacion`, `recordatorio-<k>`). */
  send_id: string;
  kind: "invitacion" | "recordatorio";
  label: string;
  /** Fecha prevista (AAAA-MM-DD); `null` si el envío no la tiene. */
  fecha: string | null;
  sin_fecha: boolean;
  destinatarios: string;
  alcance: AlcanceDelEnvio | null;
  dias: string[];
};

export type FaseDelCronograma = {
  numero: number;
  /** Id de la campaña de correo (sin el prefijo `correo.` del registro). */
  campaign_id: string;
  titulo: string;
  nombre: string;
  publico: string;
  actividades: ActividadDelCronograma[];
};

export type ResumenDelCronograma = {
  campanas: number;
  invitaciones: number;
  recordatorios: number;
  envios: number;
  sin_fecha: number;
  a_algunos_publicos: number;
  /** Filas con fecha pasada sin envío registrado. */
  sin_registro: number;
};

/** Un tramo del calendario académico del estudio; fechas AAAA-MM-DD, `hasta` no anterior a `desde`. */
export type EventoDelCalendario = { id: string; nombre: string; desde: string; hasta: string };

export type CalendarioAcademico = {
  disponible: boolean;
  aviso: string | null;
  eventos: EventoDelCalendario[];
  /** Revisión del almacén del calendario; la escritura la manda como `expected_revision`. */
  revision: number;
};

export type CronogramaDeEnvios = {
  titulo: string;
  estudio: string;
  rango: { desde: string; hasta: string } | null;
  semanas: SemanaDelCronograma[];
  dias: DiaDelCronogramaDeEnvios[];
  filas: FilaDelCronograma[];
  fases: FaseDelCronograma[];
  calendario_academico: CalendarioAcademico;
  resumen: ResumenDelCronograma;
  avisos: string[];
};

const ALCANCES: readonly TipoDeAlcance[] = ["todos_los_publicos", "algunos_publicos", "referencia"];

function numero(v: unknown): number {
  return enteroONulo(v) ?? 0;
}

/** Un vector de textos: R manda un escalar cuando hay uno solo y `{}` cuando no hay ninguno. */
function textos(v: unknown): string[] {
  const items = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
  return items.map(texto).filter(Boolean);
}

function alcanceDe(v: unknown): AlcanceDelEnvio | null {
  const o = registro(v);
  const tipo = texto(o.tipo) as TipoDeAlcance;
  if (!ALCANCES.includes(tipo)) return null;
  return { tipo, rotulo: texto(o.rotulo), publicos: numero(o.n_publicos) };
}

function actividadDe(v: unknown): ActividadDelCronograma {
  const o = registro(v);
  const fecha = texto(o.fecha) || null;
  return {
    codigo: texto(o.codigo),
    send_id: texto(o.send_id),
    kind: texto(o.kind) === "invitacion" ? "invitacion" : "recordatorio",
    label: texto(o.label),
    fecha,
    sin_fecha: booleano(o.sin_fecha) || !fecha,
    destinatarios: texto(o.destinatarios),
    alcance: alcanceDe(o.alcance),
    dias: textos(o.dias),
  };
}

function filaDe(v: unknown): FilaDelCronograma {
  const o = registro(v);
  return {
    nombre: texto(o.nombre),
    fecha: texto(o.fecha) || null,
    publicos_rotulo: texto(o.publicos_rotulo),
    alcance: alcanceDe(o.alcance),
    sin_registro: textos(o.sin_registro),
  };
}

function faseDe(v: unknown, i: number): FaseDelCronograma {
  const o = registro(v);
  return {
    numero: numero(o.numero) || i + 1,
    campaign_id: texto(o.campaign_id),
    titulo: texto(o.titulo),
    nombre: texto(o.nombre),
    publico: texto(o.publico),
    actividades: lista(o.actividades).map(actividadDe),
  };
}

function eventoDe(v: unknown, i: number): EventoDelCalendario {
  const o = registro(v);
  return { id: texto(o.id) || `evento-${i + 1}`, nombre: texto(o.label) || texto(o.nombre), desde: texto(o.desde), hasta: texto(o.hasta) };
}

/** El modelo tal como lo sirve el backend, con lo que falte en su forma vacía. */
export function normalizarCronogramaDeEnvios(raw: unknown): CronogramaDeEnvios {
  const o = registro(raw);
  const rango = registro(o.rango);
  const calendario = registro(o.calendario_academico);
  const resumen = registro(o.resumen);
  return {
    titulo: texto(o.titulo),
    estudio: texto(o.estudio),
    rango: texto(rango.desde) && texto(rango.hasta) ? { desde: texto(rango.desde), hasta: texto(rango.hasta) } : null,
    semanas: lista(o.semanas).map((s) => {
      const x = registro(s);
      return { numero: numero(x.numero), desde: texto(x.desde), hasta: texto(x.hasta), rotulo: texto(x.rotulo) };
    }),
    dias: lista(o.dias).map((d) => {
      const x = registro(d);
      return {
        fecha: texto(x.fecha),
        letra: texto(x.letra),
        dia: numero(x.dia),
        mes: texto(x.mes),
        cambia_mes: booleano(x.cambia_mes),
        fin_de_semana: booleano(x.fin_de_semana),
      };
    }),
    filas: lista(o.filas).map(filaDe),
    fases: lista(o.fases).map(faseDe),
    calendario_academico: {
      disponible: booleano(calendario.disponible),
      aviso: texto(calendario.aviso) || null,
      eventos: lista(calendario.eventos).map(eventoDe).filter((e) => e.nombre || e.desde),
      revision: numero(calendario.revision ?? o.calendario_revision),
    },
    resumen: {
      campanas: numero(resumen.campanas),
      invitaciones: numero(resumen.invitaciones),
      recordatorios: numero(resumen.recordatorios),
      envios: numero(resumen.envios),
      sin_fecha: numero(resumen.sin_fecha),
      a_algunos_publicos: numero(resumen.a_algunos_publicos),
      sin_registro: numero(resumen.sin_registro),
    },
    // Cada aviso del backend es `{code, detail}`; aquí solo importa lo que dice.
    avisos: lista(o.avisos).map((a) => texto(a.detail)).filter(Boolean),
  };
}

export async function apiMaterialCorreoCronograma(): Promise<CronogramaDeEnvios> {
  return normalizarCronogramaDeEnvios(
    await handle<unknown>(await apiFetch("/api/recopiladores/correo/cronograma", { headers: headers() })),
  );
}

export type ExcelDelCronograma = CamposDeEntregable & { file_id: string; filename: string };

export async function apiMaterialCorreoCronogramaExcel(): Promise<ExcelDelCronograma> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/correo/cronograma/excel", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  );
  const o = registro(r);
  const archivo = registro(o.file);
  const file_id = texto(archivo.file_id) || texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió el Excel del cronograma.");
  return { ...camposDeEntregable(archivo), file_id, filename: texto(archivo.filename) || texto(o.filename) };
}

/** Guarda la lista entera de fechas del calendario. 422: `details.problemas`; 409: la revisión quedó vieja. */
export async function apiMaterialCorreoCalendarioGuardar(entrada: { expected_revision: number; eventos: EventoDelCalendario[] }): Promise<CalendarioAcademico> {
  const r = await handle<unknown>(await apiFetch("/api/recopiladores/correo/cronograma/calendario", {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      expected_revision: entrada.expected_revision,
      eventos: entrada.eventos.map(({ id, nombre, desde, hasta }) => ({ id, nombre: nombre.trim(), desde, hasta })),
    }),
  }));
  // Responde el modelo del GET: el calendario sale de ahí.
  return normalizarCronogramaDeEnvios(r).calendario_academico;
}
