// lecturaCompartida.ts — una lectura GET que ya está en camino se comparte en vez de repetirse.
//
// Medido el 9 dic 2026 en Material de campo: cada cambio de pestaña de la telefónica pedía `GET /api/planner`
// de tres a seis veces y la configuración de la campaña de dos a cuatro, en paralelo, porque cada pieza montada
// lee lo suyo. El motor atiende de a un pedido, así que las copias se encolan y la vista tarda lo que suman.
//
// Solo se comparte mientras la respuesta está en camino; al llegar se olvida (no es una caché). La clave lleva
// la sesión y el número de escrituras hechas: una lectura que empieza después de un PUT/POST/DELETE nunca se une
// a una que salió antes, así que no puede traer el estado anterior a la escritura.
import { escriturasHechas, getSession } from "./core";

const enCamino = new Map<string, Promise<unknown>>();

export function lecturaCompartida(clave: string, leer: () => Promise<unknown>): Promise<unknown> {
  const k = `${getSession() ?? ""}|${escriturasHechas()}|${clave}`;
  const ya = enCamino.get(k);
  if (ya) return ya;
  const promesa = leer().finally(() => {
    if (enCamino.get(k) === promesa) enCamino.delete(k);
  });
  enCamino.set(k, promesa);
  return promesa;
}

/** Solo para pruebas. */
export function lecturasEnCamino(): number {
  return enCamino.size;
}
