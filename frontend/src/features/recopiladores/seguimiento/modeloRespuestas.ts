// Las cifras del seguimiento de una campaña y su siguiente envío. Puro, con prueba.

import type { CampanaSeguimiento } from "../../../api/mailSeguimiento";
import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import type { CifraEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { formatoConteo } from "../../../lib/formatoNumero";
import { formatoPorcentaje, proporcion } from "../correos/contactos/modeloContactos";
import { yaSalio } from "../correos/estadoDelEnvio";
import { fechaHoraLegible } from "./modeloSeguimiento";

/** El primer envío del plan que todavía no salió; `null` si salieron todos. */
export function siguienteEnvio(ruta: Pick<EstadoDeLaRuta, "envios">): EnvioDeLaRuta | null {
  return ruta.envios.find((s) => !yaSalio(s)) ?? null;
}

type Campana = Pick<CampanaSeguimiento, "personas" | "con_enlace" | "respondieron" | "a_medias" | "leido_en" | "sin_leer" | "plataforma">;

/** "421 (52.6 %)", con un decimal como Contactos. */
const conteoConPct = (n: number, base: number) => (base > 0 ? `${formatoConteo(n)} (${formatoPorcentaje(proporcion(n, base))})` : formatoConteo(n));

export function cifrasDeLaCampana(c: Campana, siguiente: EnvioDeLaRuta | null): CifraEnTarjeta[] {
  const leida = c.respondieron !== null;
  return [
    { id: "enlace", rotulo: "Contactos con enlace", valor: conteoConPct(c.con_enlace, c.personas), nota: `de ${formatoConteo(c.personas)} correos válidos` },
    leida
      ? {
        id: "respondieron", rotulo: "Respondieron", valor: conteoConPct(c.respondieron ?? 0, c.con_enlace),
        avance: { valor: c.respondieron ?? 0, total: c.con_enlace, etiqueta: "Respondieron" }, nota: "de los contactos con enlace",
      }
      : { id: "respondieron", rotulo: "Respondieron", valor: "Sin leer" },
    // Kobo guarda solo encuestas enviadas: ahí no hay a medias que contar.
    ...(leida && c.plataforma !== "kobo" && c.a_medias !== null
      ? [{ id: "a-medias", rotulo: "A medias", valor: conteoConPct(c.a_medias, c.con_enlace), ...(siguiente ? { nota: "siguen recibiendo recordatorios" } : {}) }]
      : []),
    siguiente
      ? {
        id: "siguiente", rotulo: `Reciben: ${siguiente.label}`, valor: siguiente.llega_a.personas === null ? "Sin dato" : formatoConteo(siguiente.llega_a.personas),
        nota: siguiente.llega_a.personas === null ? "se sabe al leer quién respondió" : "es el próximo envío",
      }
      : { id: "siguiente", rotulo: "Envíos por salir", valor: "0" },
    { id: "lectura", rotulo: "Última lectura", valor: c.leido_en ? fechaHoraLegible(c.leido_en) : "Todavía no", ...(c.leido_en && c.sin_leer ? { nota: `${formatoConteo(c.sin_leer)} ${c.sin_leer === 1 ? "contacto entró" : "contactos entraron"} después` } : {}) },
  ];
}
