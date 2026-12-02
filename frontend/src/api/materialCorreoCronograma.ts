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

export type AlcanceDelEnvio = { tipo: TipoDeAlcance; rotulo: string };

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
};

export type CronogramaDeEnvios = {
  titulo: string;
  estudio: string;
  rango: { desde: string; hasta: string } | null;
  semanas: SemanaDelCronograma[];
  dias: DiaDelCronogramaDeEnvios[];
  fases: FaseDelCronograma[];
  calendario_academico: { disponible: boolean; aviso: string | null };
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
  return { tipo, rotulo: texto(o.rotulo) };
}

function actividadDe(v: unknown): ActividadDelCronograma {
  const o = registro(v);
  const fecha = texto(o.fecha) || null;
  return {
    codigo: texto(o.codigo),
    label: texto(o.label),
    fecha,
    sin_fecha: booleano(o.sin_fecha) || !fecha,
    destinatarios: texto(o.destinatarios),
    alcance: alcanceDe(o.alcance),
    dias: textos(o.dias),
  };
}

function faseDe(v: unknown, i: number): FaseDelCronograma {
  const o = registro(v);
  return {
    numero: numero(o.numero) || i + 1,
    titulo: texto(o.titulo),
    nombre: texto(o.nombre),
    publico: texto(o.publico),
    actividades: lista(o.actividades).map(actividadDe),
  };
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
    fases: lista(o.fases).map(faseDe),
    calendario_academico: { disponible: booleano(calendario.disponible), aviso: texto(calendario.aviso) || null },
    resumen: {
      campanas: numero(resumen.campanas),
      invitaciones: numero(resumen.invitaciones),
      recordatorios: numero(resumen.recordatorios),
      envios: numero(resumen.envios),
      sin_fecha: numero(resumen.sin_fecha),
      a_algunos_publicos: numero(resumen.a_algunos_publicos),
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
