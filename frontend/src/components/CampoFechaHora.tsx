/**
 * CampoFechaHora: fecha y hora del kit, para lo que antes era un `<input type="datetime-local">`.
 *
 * El nativo se dibuja con el idioma del sistema: en un equipo en inglés la hora sale "09:30 PM" y la fecha
 * "12/10/2026". Este campo junta el CampoFecha del kit con una hora de 24 h que se escribe ("21:30", "930" o
 * "9" valen) y guarda lo mismo que el nativo: "AAAA-MM-DDTHH:MM", o "" sin fecha. Sin día la hora queda
 * deshabilitada, así nunca sale una hora suelta.
 *
 * Teclado en la hora: flechas arriba y abajo suben o bajan 5 minutos (con Mayús, una hora); Intro confirma.
 * `onConfirmar` avisa cuando el valor queda decidido (al elegir el día, al salir de la hora o con Intro): es
 * el momento de guardar, en lugar del `onBlur` del nativo, porque el calendario vive en otra capa.
 */

import { useEffect, useState, type KeyboardEvent } from "react";

import { CampoFecha } from "./CampoFecha";
import { PulsoInput } from "./PulsoInput";
import "./campo-fecha-hora.css";

/** Hora que se pone al elegir un día sin hora. */
export const HORA_POR_DEFECTO = "09:00";

/** Separa un valor "AAAA-MM-DDTHH:MM" (o "AAAA-MM-DD HH:MM:SS") en fecha y hora; lo que no se reconoce queda vacío. */
export function partirFechaHora(valor: string | null | undefined): { fecha: string; hora: string } {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(valor ?? "").trim());
  if (!m) return { fecha: "", hora: "" };
  return { fecha: m[1], hora: m[2] && m[3] ? `${m[2]}:${m[3]}` : "" };
}

/** Une fecha y hora; sin fecha no hay valor y sin hora va la hora por defecto. */
export function unirFechaHora(fecha: string, hora: string): string {
  if (!fecha) return "";
  return `${fecha}T${hora || HORA_POR_DEFECTO}`;
}

/**
 * Lee lo que se escribió en la hora y lo devuelve como "HH:MM", o `null` si no es una hora.
 * Acepta "21:30", "21.30", "2130", "930", "9:5" y "9" (en punto).
 */
export function leerHora(texto: string): string | null {
  const t = texto.trim().replace(/\s*h$/i, "");
  if (!t) return null;
  let h: number;
  let mi: number;
  const conSeparador = /^(\d{1,2})[:.](\d{1,2})$/.exec(t);
  if (conSeparador) {
    h = Number(conSeparador[1]);
    mi = Number(conSeparador[2]);
  } else if (/^\d{1,4}$/.test(t)) {
    if (t.length <= 2) { h = Number(t); mi = 0; } else { h = Number(t.slice(0, -2)); mi = Number(t.slice(-2)); }
  } else {
    return null;
  }
  if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}

/** Suma minutos a una hora "HH:MM" dentro del mismo día (de 00:00 a 23:59, sin dar la vuelta). */
export function sumarMinutos(hora: string, minutos: number): string {
  const base = leerHora(hora) ?? HORA_POR_DEFECTO;
  const total = Math.min(23 * 60 + 59, Math.max(0, Number(base.slice(0, 2)) * 60 + Number(base.slice(3)) + minutos));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export interface CampoFechaHoraProps {
  /** "AAAA-MM-DDTHH:MM", o "" sin fecha: lo mismo que guarda un `<input type="datetime-local">`. */
  value: string;
  onChange: (valor: string) => void;
  /** El valor ya decidido: al elegir el día, al salir de la hora o con Intro. */
  onConfirmar?: (valor: string) => void;
  /** Límites del día, en "AAAA-MM-DD" o "AAAA-MM-DDTHH:MM" (solo cuenta el día). */
  min?: string;
  max?: string;
  disabled?: boolean;
  /** Rótulo del par; el día y la hora lo llevan con su parte ("…, día" y "…, hora"). */
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
  /** "sm" cuando va en una fila de controles chicos. */
  size?: "sm" | "md";
}

export function CampoFechaHora({
  value,
  onChange,
  onConfirmar,
  min,
  max,
  disabled = false,
  size = "md",
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedby,
  className,
}: CampoFechaHoraProps) {
  const { fecha, hora } = partirFechaHora(value);
  // Lo que se está escribiendo en la hora; se normaliza al confirmar.
  const [texto, setTexto] = useState(hora);
  useEffect(() => { setTexto(hora); }, [hora]);

  const emitir = (valor: string, confirmar: boolean) => {
    if (valor !== value) onChange(valor);
    if (confirmar) onConfirmar?.(valor);
  };

  const confirmarHora = () => {
    const leida = leerHora(texto);
    if (!leida) { setTexto(hora); return; }
    setTexto(leida);
    emitir(unirFechaHora(fecha, leida), true);
  };

  const alTeclear = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      confirmarHora();
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const paso = (event.shiftKey ? 60 : 5) * (event.key === "ArrowUp" ? 1 : -1);
    const nueva = sumarMinutos(leerHora(texto) ?? hora, paso);
    setTexto(nueva);
    emitir(unirFechaHora(fecha, nueva), false);
  };

  const sinDia = !fecha;
  return (
    <span
      className={["pulso-campo-fecha-hora", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedby}
    >
      <CampoFecha
        size={size}
        value={fecha}
        min={min ? min.slice(0, 10) : undefined}
        max={max ? max.slice(0, 10) : undefined}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}, día` : "Día"}
        onChange={(dia) => emitir(unirFechaHora(dia, leerHora(texto) ?? hora), true)}
      />
      <PulsoInput
        size={size}
        className="pulso-campo-fecha-hora-hora"
        inputMode="numeric"
        autoComplete="off"
        placeholder="hh:mm"
        maxLength={5}
        aria-label={ariaLabel ? `${ariaLabel}, hora` : "Hora"}
        title={sinDia ? "Primero el día" : undefined}
        value={sinDia ? "" : texto}
        disabled={disabled || sinDia}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmarHora}
        onKeyDown={alTeclear}
      />
    </span>
  );
}
