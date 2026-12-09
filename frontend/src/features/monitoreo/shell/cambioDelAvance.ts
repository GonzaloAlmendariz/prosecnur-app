// Lo que la lectura le hizo al avance. El recibo de "Actualizar" dice qué se
// trajo de cada fuente ("Encuesta: 12 nuevas"), no cuánto movió la meta: la
// cifra de la píldora de Avance cambiaba sin que nadie lo dijera. Al terminar
// una actualización se compara la base de esa píldora antes y después y, si
// cambió, se avisa con las dos cifras.

import { useEffect, useRef } from "react";
import { toast } from "../../../components/toasterStore";
import { formatoConteo } from "../../../lib/formatoNumero";
import { normalizarMetrica, type MetricaDeSeccion } from "./metricaDeSeccion";

export type BaseDelAvance = { cuentan: number; meta: number | null };

/** "1,283/1,200" o "226 / 400" a números; `null` si la base no trae un conteo. */
export function leerBaseDelAvance(metrica: MetricaDeSeccion | null | undefined): BaseDelAvance | null {
  const base = normalizarMetrica(metrica)?.base;
  if (!base) return null;
  const [antes, despues] = base.split("/");
  const numero = (texto: string | undefined) => {
    const limpio = String(texto ?? "").replace(/[^\d]/g, "");
    return limpio ? Number(limpio) : null;
  };
  const cuentan = numero(antes);
  if (cuentan == null) return null;
  return { cuentan, meta: numero(despues) };
}

/** El aviso, o `null` cuando la lectura no movió la cifra. */
export function avisoDelCambio(antes: BaseDelAvance | null, despues: BaseDelAvance | null): { mensaje: string; detalle: string } | null {
  if (!antes || !despues || antes.cuentan === despues.cuentan) return null;
  const delta = despues.cuentan - antes.cuentan;
  const signo = delta > 0 ? "+" : "−";
  const meta = despues.meta != null ? ` de ${formatoConteo(despues.meta)}` : "";
  return {
    mensaje: `Avance: ${signo}${formatoConteo(Math.abs(delta))} con esta lectura`,
    detalle: `Pasó de ${formatoConteo(antes.cuentan)} a ${formatoConteo(despues.cuentan)}${meta} para la meta.`,
  };
}

/**
 * La espera entre el fin de una actualización y el cambio de la cifra, como
 * máquina pura: `syncing` de `true` a `false` abre la espera con la cifra de
 * antes; la primera cifra distinta dentro de 20 s la cierra con su aviso.
 */
export type EsperaDelAvance =
  | { fase: "quieta" }
  | { fase: "leyendo"; antes: BaseDelAvance | null }
  | { fase: "esperando"; antes: BaseDelAvance | null; desde: number };

export const TOPE_DE_ESPERA_MS = 20_000;

export function pasoDeLaEspera(
  espera: EsperaDelAvance,
  syncing: boolean,
  actual: BaseDelAvance | null,
  ahora: number,
): { espera: EsperaDelAvance; aviso: ReturnType<typeof avisoDelCambio> } {
  if (syncing) {
    return { espera: espera.fase === "leyendo" ? espera : { fase: "leyendo", antes: actual }, aviso: null };
  }
  if (espera.fase === "leyendo") {
    const abierta: EsperaDelAvance = { fase: "esperando", antes: espera.antes, desde: ahora };
    const aviso = avisoDelCambio(espera.antes, actual);
    return aviso ? { espera: { fase: "quieta" }, aviso } : { espera: abierta, aviso: null };
  }
  if (espera.fase === "esperando") {
    if (ahora - espera.desde > TOPE_DE_ESPERA_MS) return { espera: { fase: "quieta" }, aviso: null };
    const aviso = avisoDelCambio(espera.antes, actual);
    return aviso ? { espera: { fase: "quieta" }, aviso } : { espera, aviso: null };
  }
  return { espera, aviso: null };
}

/**
 * Avisa en cuanto la píldora de Avance cambia tras una actualización. Si no
 * cambia en 20 s no dice nada: el recibo ya contó que no llegó nada nuevo.
 */
export function useCambioDelAvance(syncing: boolean, metrica: MetricaDeSeccion | null | undefined): void {
  const espera = useRef<EsperaDelAvance>({ fase: "quieta" });
  const actual = leerBaseDelAvance(metrica);
  const clave = actual ? `${actual.cuentan}/${actual.meta ?? ""}` : "";

  useEffect(() => {
    const paso = pasoDeLaEspera(espera.current, syncing, actual, Date.now());
    espera.current = paso.espera;
    if (paso.aviso) toast.info(paso.aviso.mensaje, { detalle: paso.aviso.detalle });
    // `actual` se reconstruye en cada render; lo que cambia es su clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncing, clave]);
}
