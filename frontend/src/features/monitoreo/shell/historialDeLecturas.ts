// Historial de lecturas del campo, los cuatro modos. Cada "Actualizar" que
// termina anota la cifra de Avance que muestra la barra (cuentan y meta) y lo
// que hay por revisar en Control, junto con el corte que trajo. Con eso:
//   - Corte, en la barra, abre la lista de lecturas con cuánto movió cada una;
//   - al abrir el proyecto, un aviso cuenta la última lectura y cuánto hace.
// La cifra la manda la app porque cada modo arma su píldora con su propia regla;
// el motor la guarda en el .pulso (`api/R/monitoreo_lecturas.R`).

import { useCallback, useEffect, useRef, useState } from "react";
import { getMonitoreoLecturas, postMonitoreoLectura, type LecturaDelCampo } from "../../../api/monitoreoLecturas";
import { toast } from "../../../components/toasterStore";
import { formatoConteo } from "../../../lib/formatoNumero";
import { leerBaseDelAvance } from "./cambioDelAvance";
import { normalizarMetrica, type MetricaDeSeccion } from "./metricaDeSeccion";

export type LecturaConCambio = LecturaDelCampo & {
  /** Lo que movió el avance frente a la lectura anterior del mismo modo; `null` en la primera. */
  cambio: number | null;
  /** Lo que movió Control (por revisar) frente a la anterior; `null` si alguna no lo trae. */
  cambioPorRevisar: number | null;
};

/** Cada lectura con lo que movió frente a la anterior del mismo modo (la lista llega la más reciente primero). */
export function lecturasConCambio(lecturas: readonly LecturaDelCampo[]): LecturaConCambio[] {
  return lecturas.map((lectura, indice) => {
    const anterior = lecturas.slice(indice + 1).find((otra) => otra.modo === lectura.modo) ?? null;
    return {
      ...lectura,
      cambio: anterior ? lectura.cuentan - anterior.cuentan : null,
      cambioPorRevisar: anterior && anterior.porRevisar != null && lectura.porRevisar != null ? lectura.porRevisar - anterior.porRevisar : null,
    };
  });
}

/** "+12", "−3", "sin cambio". */
export function textoDelCambio(cambio: number | null): string {
  if (cambio == null) return "";
  if (cambio === 0) return "sin cambio";
  return `${cambio > 0 ? "+" : "−"}${formatoConteo(Math.abs(cambio))}`;
}

/** Control de la barra ("50") como número; las píldoras de conteo son texto suelto. */
export function leerPorRevisar(metrica: MetricaDeSeccion | null | undefined): number | null {
  const valor = normalizarMetrica(metrica)?.valor ?? "";
  const limpio = valor.replace(/[^\d]/g, "");
  return limpio && /^\s*[\d.,\s]+\s*$/.test(valor) ? Number(limpio) : null;
}

const DIA_MS = 24 * 60 * 60 * 1000;

/** "hoy", "ayer", "hace 3 días". */
export function haceCuanto(iso: string, ahora: number): string {
  const fecha = new Date(iso).getTime();
  if (!Number.isFinite(fecha)) return "";
  const hoy = new Date(ahora);
  const inicioDeHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  const dias = Math.ceil((inicioDeHoy - fecha) / DIA_MS);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  return `hace ${formatoConteo(dias)} días`;
}

/** Días completos desde la última lectura. */
export function diasDesde(iso: string, ahora: number): number | null {
  const fecha = new Date(iso).getTime();
  if (!Number.isFinite(fecha)) return null;
  return Math.max(0, Math.floor((ahora - fecha) / DIA_MS));
}

/** A partir de cuántos días sin leer el aviso de apertura pide actualizar. */
export const DIAS_PARA_PEDIR_LECTURA = 2;

/**
 * El aviso al abrir el proyecto: la última lectura de este modo, cuánto movió y cuánto hace. `null` si el modo
 * todavía no tiene lecturas anotadas (un .pulso anterior a esta función, o un estudio que nunca actualizó).
 */
export function novedadesAlAbrir(lecturas: readonly LecturaDelCampo[], modo: string, ahora: number): { mensaje: string; detalle: string } | null {
  const conCambio = lecturasConCambio(lecturas).filter((lectura) => lectura.modo === modo);
  const ultima = conCambio[0];
  if (!ultima) return null;
  const dias = diasDesde(ultima.leidaEn, ahora) ?? 0;
  const cuando = haceCuanto(ultima.leidaEn, ahora);
  const meta = ultima.meta != null ? ` de ${formatoConteo(ultima.meta)}` : "";
  const partes: string[] = [`Avance: ${formatoConteo(ultima.cuentan)}${meta}`];
  if (ultima.cambio != null) partes[0] += ultima.cambio === 0 ? ", sin cambio frente a la anterior" : `, ${textoDelCambio(ultima.cambio)} frente a la anterior`;
  if (ultima.porRevisar != null) {
    const control = `Control: ${formatoConteo(ultima.porRevisar)} por revisar`;
    partes.push(ultima.cambioPorRevisar ? `${control} (${textoDelCambio(ultima.cambioPorRevisar)})` : control);
  }
  const pedir = dias >= DIAS_PARA_PEDIR_LECTURA ? ` Las fuentes no se leen desde hace ${formatoConteo(dias)} días: conviene actualizar.` : "";
  return {
    mensaje: `Última lectura ${cuando}`,
    detalle: `${partes.join(". ")}.${pedir}`,
  };
}

/** Espera tras el fin de una actualización antes de anotar: la píldora se recalcula después del recibo. */
export const ESPERA_PARA_ANOTAR_MS = 4_000;
/** Tope de la espera: si la cifra sigue moviéndose, se anota igual. */
export const TOPE_PARA_ANOTAR_MS = 25_000;

/**
 * Lecturas del proyecto: las trae al montar, anota una tras cada Actualizar y avisa una vez, al abrir, cuál fue la
 * última. El aviso de apertura sale solo si el proyecto ya traía lecturas de este modo.
 */
export function useHistorialDeLecturas({
  modo,
  corte,
  syncing,
  avance,
  control,
  cargando,
  fallo = false,
}: {
  modo: string;
  corte: string;
  syncing: boolean;
  avance: MetricaDeSeccion | null | undefined;
  control: MetricaDeSeccion | null | undefined;
  cargando: boolean;
  /** La barra quedó en "Falló": esa actualización no trajo datos y no se anota. */
  fallo?: boolean;
}): LecturaDelCampo[] {
  const [lecturas, setLecturas] = useState<LecturaDelCampo[]>([]);
  const avisado = useRef(false);
  const espera = useRef<{ desde: number; temporizador: ReturnType<typeof setTimeout> | null } | null>(null);
  const venia = useRef(syncing);
  // Solo cuenta la actualización que empezó con el proyecto ya abierto: la lectura de arranque al abrir no es una
  // lectura nueva del campo.
  const empezoAbierto = useRef(false);
  const actual = useRef({ modo, corte, avance, control, fallo });
  actual.current = { modo, corte, avance, control, fallo };

  useEffect(() => {
    let vivo = true;
    getMonitoreoLecturas()
      .then((lista) => { if (vivo) setLecturas(lista); })
      .catch(() => { /* Sin historial (backend viejo o sesión cerrada): la barra sigue sin la lista. */ });
    return () => { vivo = false; };
  }, []);

  // El aviso de apertura, una vez por montaje y cuando el proyecto ya terminó de leerse.
  useEffect(() => {
    if (avisado.current || cargando || !modo || !lecturas.length) return;
    avisado.current = true;
    const aviso = novedadesAlAbrir(lecturas, modo, Date.now());
    if (aviso) toast.info(aviso.mensaje, { detalle: aviso.detalle });
  }, [cargando, lecturas, modo]);

  const anotar = useCallback(() => {
    espera.current = null;
    const { modo: m, corte: c, avance: a, control: k, fallo: f } = actual.current;
    const base = leerBaseDelAvance(a);
    if (!m || !base || f) return;
    postMonitoreoLectura({ modo: m, corte: c, cuentan: base.cuentan, meta: base.meta, porRevisar: leerPorRevisar(k) })
      .then((lista) => { avisado.current = true; setLecturas(lista); })
      .catch(() => { /* Anotar no puede tumbar la barra: la lectura de datos ya ocurrió. */ });
  }, []);

  const programar = useCallback(() => {
    const ahora = Date.now();
    const desde = espera.current?.desde ?? ahora;
    if (espera.current?.temporizador) clearTimeout(espera.current.temporizador);
    const resta = Math.max(0, Math.min(ESPERA_PARA_ANOTAR_MS, desde + TOPE_PARA_ANOTAR_MS - ahora));
    espera.current = { desde, temporizador: setTimeout(anotar, resta) };
  }, [anotar]);

  // Fin de una actualización: se abre la espera; cada cambio de cifra o de corte dentro de ella la reinicia.
  const claveDeCifras = `${normalizarMetrica(avance)?.base ?? ""}|${normalizarMetrica(control)?.valor ?? ""}|${corte}`;
  useEffect(() => {
    if (!venia.current && syncing) empezoAbierto.current = !cargando;
    if (venia.current && !syncing && empezoAbierto.current) programar();
    else if (!syncing && espera.current) programar();
    venia.current = syncing;
    // `programar` es estable; lo que dispara es el fin del sync o una cifra nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncing, claveDeCifras]);

  useEffect(() => () => {
    if (espera.current?.temporizador) clearTimeout(espera.current.temporizador);
  }, []);

  return lecturas;
}
