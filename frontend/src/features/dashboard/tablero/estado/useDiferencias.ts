/**
 * Pide la tarjeta de diferencias al motor (`POST /api/dashboard/tablero/diferencias`, contrato E3, sección 20) con
 * cancelación: un pedido nuevo cancela el anterior (`AbortSignal`) y una respuesta vieja nunca pisa a una nueva (cada
 * respuesta se compara con la clave del pedido vigente al llegar). Mientras espera conserva la última tarjeta, para que
 * la tarjeta no se vacíe al cambiar de grupo.
 *
 * Lo que llega se proyecta con `tarjetaDibujable` (lo mismo que dibujará el visor). Las anomalías del normalizador no
 * se enseñan: van a la consola de desarrollo.
 *
 * Vive en la app (`estado/`): el visor publicado no lo carga.
 */

import { useEffect, useRef, useState } from "react";
import { apiTableroDiferencias, ErrorDeDiferencias, type PedidoDeDiferencias, type RespuestaDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { tarjetaDibujable, type CargaDeTarjeta, type TarjetaDibujable } from "../modelo/tarjetaDeDiferencias";
import { causaEnLlano, CAUSA_GENERAL } from "./causaDeError";

export type PedirDiferencias = (pedido: PedidoDeDiferencias, opciones: { signal?: AbortSignal }) => Promise<RespuestaDeDiferencias>;

export type DiferenciasPedidas = { tarjeta: TarjetaDibujable | null; carga: CargaDeTarjeta };

/** Lo que dice la tarjeta cuando el motor no pudo calcularla por una causa sin traducción. */
export const CAUSA_INTERNA_DE_LA_TARJETA = "La tarjeta no se pudo calcular por un error interno.";

/** La clave de un pedido: dos pedidos con la misma clave piden lo mismo. */
export const claveDelPedido = (p: PedidoDeDiferencias): string =>
  JSON.stringify([p.variable, String(p.codigo), p.por, p.otra ?? null, (p.corte ?? []).map((f) => `${f.variable}=${f.codigo}`), p.bloque ?? null, p.base_datos ?? null]);

/** La causa que dice la tarjeta de un pedido que falló. */
export function causaDeLaTarjeta(error: unknown, rotulo: (variable: string) => string): string {
  // Un rechazo propio de la tarjeta trae su texto del motor (pedido mal armado, pregunta sin respuestas en el corte).
  // `ApiError` le pega el código al final del mensaje: la tarjeta dice solo el texto del motor.
  if (error instanceof ErrorDeDiferencias && error.code === "E_TABLERO_DIFERENCIAS") {
    const texto = error.message.endsWith(` \u00b7 ${error.code}`) ? error.message.slice(0, -(error.code.length + 3)) : error.message;
    if (texto.trim()) return texto.trim();
  }
  const { mensaje } = causaEnLlano(error, rotulo);
  return !mensaje || mensaje === CAUSA_GENERAL ? CAUSA_INTERNA_DE_LA_TARJETA : mensaje;
}

/** Registra las anomalías del normalizador en la consola de desarrollo; nunca las enseña al público. */
export function registrarAnomalias(r: Pick<RespuestaDeDiferencias, "anomalias">, desarrollo: boolean, registrar: (mensaje: string) => void = (m) => console.warn(m)): void {
  if (!desarrollo || !r.anomalias.length) return;
  registrar(`Tarjeta de diferencias: ${r.anomalias.join("; ")}`);
}

const DESARROLLO = typeof import.meta !== "undefined" && import.meta.env?.DEV === true;

/** La tarjeta del pedido vigente (o `null` sin pedido). */
export function useDiferencias(pedido: PedidoDeDiferencias | null, rotulo: (variable: string) => string, pedir: PedirDiferencias = apiTableroDiferencias): DiferenciasPedidas {
  const clave = pedido ? claveDelPedido(pedido) : null;
  const [estado, setEstado] = useState<{ clave: string | null; tarjeta: TarjetaDibujable | null; carga: CargaDeTarjeta }>({ clave: null, tarjeta: null, carga: { estado: "cargando" } });
  const vigente = useRef<string | null>(null);
  const pedidoRef = useRef(pedido);
  pedidoRef.current = pedido;
  const rotuloRef = useRef(rotulo);
  rotuloRef.current = rotulo;
  useEffect(() => {
    vigente.current = clave;
    const p = pedidoRef.current;
    if (!clave || !p) {
      setEstado({ clave: null, tarjeta: null, carga: { estado: "cargando" } });
      return undefined;
    }
    const control = new AbortController();
    setEstado((e) => ({ clave, tarjeta: e.tarjeta, carga: { estado: "cargando" } }));
    pedir(p, { signal: control.signal }).then(
      (r) => {
        if (control.signal.aborted || vigente.current !== clave) return;
        registrarAnomalias(r, DESARROLLO);
        setEstado({ clave, tarjeta: tarjetaDibujable(r), carga: { estado: "listo" } });
      },
      (err: unknown) => {
        if (control.signal.aborted || vigente.current !== clave) return;
        setEstado((e) => ({ clave, tarjeta: e.tarjeta, carga: { estado: "error", causa: causaDeLaTarjeta(err, rotuloRef.current) } }));
      },
    );
    return () => control.abort();
  }, [clave, pedir]);
  if (!clave) return { tarjeta: null, carga: { estado: "cargando" } };
  // Hasta que el efecto corra con la clave nueva, se espera (nunca una respuesta de otro pedido como si fuera esta).
  return estado.clave === clave ? { tarjeta: estado.tarjeta, carga: estado.carga } : { tarjeta: estado.tarjeta, carga: { estado: "cargando" } };
}
