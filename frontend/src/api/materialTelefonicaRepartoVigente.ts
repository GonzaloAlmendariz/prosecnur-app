// El reparto en uso de la campaña telefónica (collection_telefonica_reparto_vigente.R): qué casos cambiarían de operador
// antes de guardar un cambio y la vuelta al reparto anterior mientras no se descargue la base de barrido.

import { apiFetch, handle, headers } from "./core";
import { normalizarConfigDelReparto, type AsignacionTelefonica, type ConfigDelReparto } from "./materialTelefonicaReparto";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

const RUTA = "/api/recopiladores/campaigns/telefonica/reparto";

export type CambioDeOperador = { operador: string; sigue: boolean; actuales: number; entrega: number; recibe: number; nuevos: number };
export type CasoQueCambia = { caso: string; cuota: string; de: string; a: string; intentos: number; status: string };

export type RepartoPrevio = {
  total: number;
  cambian: number;
  /** De los que cambian, los que ya tienen llamadas. */
  conLlamadas: number;
  /** Casos con llamadas que siguen con quien deja de atender su cuota. */
  conservanFuera: number;
  sinAsignar: number;
  porOperador: CambioDeOperador[];
  casos: CasoQueCambia[];
};

const n = (v: unknown) => enteroONulo(v) ?? 0;

export function normalizarRepartoPrevio(r: unknown): RepartoPrevio {
  const o = registro(r);
  return {
    total: n(o.total),
    cambian: n(o.cambian),
    conLlamadas: n(o.con_llamadas),
    conservanFuera: n(o.conservan_fuera),
    sinAsignar: n(o.sin_asignar),
    porOperador: lista(o.por_operador).map(registro).map((p) => ({
      operador: texto(p.operador), sigue: booleano(p.sigue), actuales: n(p.actuales), entrega: n(p.entrega), recibe: n(p.recibe), nuevos: n(p.nuevos),
    })),
    casos: lista(o.casos).map(registro).map((c) => ({
      caso: texto(c.caso), cuota: texto(c.cuota), de: texto(c.de), a: texto(c.a), intentos: n(c.intentos), status: texto(c.status),
    })),
  };
}

const enviar = (ruta: string, cuerpo: Record<string, unknown>, signal?: AbortSignal) =>
  apiFetch(`${RUTA}/${ruta}`, { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(cuerpo), signal });

export async function apiRepartoPrevio(
  campaignId: string,
  cambio: { asignacion?: AsignacionTelefonica; responsables?: readonly string[] },
  signal?: AbortSignal,
): Promise<RepartoPrevio> {
  return normalizarRepartoPrevio(await handle<unknown>(await enviar("previa", { id: campaignId, ...cambio }, signal)));
}

export async function apiVolverAlRepartoAnterior(campaignId: string, revision: number): Promise<ConfigDelReparto> {
  return normalizarConfigDelReparto(await handle<unknown>(await enviar("volver", { id: campaignId, expected_revision: revision })));
}
