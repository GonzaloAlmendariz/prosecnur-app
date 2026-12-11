// Material de campo › Canales por público (ADR 0161 §3). Los canales de cada público por ronda se declaran en
// Material y Monitoreo los lee. El dato sigue donde estaba (`monitoreo_profile$units[[i]]$canales`): este modelo
// arma la lista a editar y lo que se guarda, sin tocar los demás campos de cada público.

import type { MonitoreoActorUnit, MonitoreoSource } from "../../../../api/monitoreo";
import { claveDeActor, elencoVisible } from "../../../monitoreo/fuentes/rosterDeActores";
import {
  canalesDesde,
  firmaDeCanales,
  tieneTelefonico,
  type Canal,
} from "../../../monitoreo/profiles/acreditacion/fuentes/canalesDelPublicoModelo";

export type PublicoConCanales = {
  /** El id del público en el elenco (el `foco` de la dirección). */
  id: string;
  actor: string;
  canales: Canal[];
  /** Lo guardado en el servidor; los canales de partida salen de aquí. */
  unidad: MonitoreoActorUnit;
};

/** Los públicos del estudio con sus canales, en el orden del elenco. */
export function publicosConCanales(unidades: readonly MonitoreoActorUnit[] | undefined, sources: readonly MonitoreoSource[]): PublicoConCanales[] {
  return elencoVisible(unidades ? [...unidades] : undefined, [...sources]).map((unidad) => ({
    id: unidad.id || claveDeActor(unidad.actor),
    actor: unidad.actor,
    canales: canalesDesde(unidad),
    unidad,
  }));
}

/** El público que nombra el `foco`: por id o por nombre, sin distinguir mayúsculas ni tildes. */
export function publicoDelFoco(publicos: readonly PublicoConCanales[], foco: string | null | undefined): PublicoConCanales | null {
  const f = (foco ?? "").trim();
  if (!f) return null;
  return publicos.find((p) => p.id === f) ?? publicos.find((p) => claveDeActor(p.actor) === claveDeActor(f)) ?? null;
}

export function cambioEnCanales(p: PublicoConCanales): boolean {
  return firmaDeCanales(p.canales) !== firmaDeCanales(canalesDesde(p.unidad));
}

/**
 * Lo que se guarda: el elenco declarado entero, con los canales y el teléfono al día, más los públicos que solo
 * existen por sus fuentes y a los que se les cambió un canal (desde ahí quedan declarados). Los demás campos de
 * cada público viajan tal cual: el servidor reemplaza el elenco completo.
 */
export function unidadesParaGuardar(publicos: readonly PublicoConCanales[]): MonitoreoActorUnit[] {
  return publicos
    .filter((p) => p.unidad.origin === "declarado" || cambioEnCanales(p))
    .map((p) => {
      const telefono = tieneTelefonico(p.canales);
      return {
        ...p.unidad,
        canales: p.canales,
        phone: { ...(p.unidad.phone ?? { role: "none" }), enabled: telefono, role: telefono ? "target" : "none" },
      };
    });
}
