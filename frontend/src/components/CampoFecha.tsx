/**
 * CampoFecha: el campo de fecha del kit (auditoría estética del 9 dic 2026, T3).
 *
 * La app tenía unos 35 `<input type="date">` nativos. El control nativo se dibuja con el idioma y el formato del
 * sistema ("12/10/2026" en un equipo en inglés, "10/12/2026" en uno en castellano), con un calendario que no se
 * parece al resto de la app y que cambia entre Windows y macOS. Este campo guarda lo mismo que el nativo (una fecha
 * ISO "AAAA-MM-DD", o "" sin fecha), así que reemplazarlo no toca el modelo de datos, y se lee siempre igual:
 * "jue 10 dic 2026".
 *
 * Teclado en el calendario: flechas mueven un día o una semana, Inicio y Fin van al lunes y al domingo,
 * RePág y AvPág cambian de mes, Intro o Espacio eligen, Escape cierra y devuelve el foco al campo.
 */

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Popover } from "./Popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "../vendor/lucide-react";
import "./campo-fecha.css";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"] as const;
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre",
] as const;
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;
/** Cabecera del calendario, de lunes a domingo. */
const DIAS_SEMANA = ["lu", "ma", "mi", "ju", "vi", "sá", "do"] as const;

export type FechaCalendario = { anio: number; mes: number; dia: number };

/** "2026-12-10" a {2026, 12, 10}; null si no es una fecha válida del calendario. */
export function leerFechaIso(valor: string | null | undefined): FechaCalendario | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((valor ?? "").trim().slice(0, 10));
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  const d = new Date(anio, mes - 1, dia);
  if (d.getFullYear() !== anio || d.getMonth() !== mes - 1 || d.getDate() !== dia) return null;
  return { anio, mes, dia };
}

export function escribirFechaIso({ anio, mes, dia }: FechaCalendario): string {
  return `${String(anio).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** "jue 10 dic 2026"; "" si no hay fecha. */
export function textoDeFecha(valor: string | null | undefined): string {
  const f = leerFechaIso(valor);
  if (!f) return "";
  const d = new Date(f.anio, f.mes - 1, f.dia);
  return `${DIAS[d.getDay()]} ${f.dia} ${MESES[f.mes - 1]} ${f.anio}`;
}

/** Seis semanas de lunes a domingo que cubren el mes; los días de los meses vecinos van marcados. */
export function semanasDelMes(anio: number, mes: number): { iso: string; dia: number; delMes: boolean }[][] {
  const primero = new Date(anio, mes - 1, 1);
  const desfase = (primero.getDay() + 6) % 7; // lunes = 0
  const inicio = new Date(anio, mes - 1, 1 - desfase);
  const semanas: { iso: string; dia: number; delMes: boolean }[][] = [];
  for (let s = 0; s < 6; s += 1) {
    const semana: { iso: string; dia: number; delMes: boolean }[] = [];
    for (let d = 0; d < 7; d += 1) {
      const f = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + s * 7 + d);
      semana.push({
        iso: escribirFechaIso({ anio: f.getFullYear(), mes: f.getMonth() + 1, dia: f.getDate() }),
        dia: f.getDate(),
        delMes: f.getMonth() === mes - 1,
      });
    }
    semanas.push(semana);
  }
  return semanas;
}

function sumarDias(iso: string, dias: number): string {
  const f = leerFechaIso(iso);
  if (!f) return iso;
  const d = new Date(f.anio, f.mes - 1, f.dia + dias);
  return escribirFechaIso({ anio: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() });
}

function sumarMeses(iso: string, meses: number): string {
  const f = leerFechaIso(iso);
  if (!f) return iso;
  const ultimoDia = new Date(f.anio, f.mes - 1 + meses + 1, 0).getDate();
  const d = new Date(f.anio, f.mes - 1 + meses, Math.min(f.dia, ultimoDia));
  return escribirFechaIso({ anio: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() });
}

function hoyIso(): string {
  const d = new Date();
  return escribirFechaIso({ anio: d.getFullYear(), mes: d.getMonth() + 1, dia: d.getDate() });
}

/** Las fechas ISO se comparan como texto. */
function fueraDeRango(iso: string, min?: string, max?: string): boolean {
  return Boolean((min && iso < min) || (max && iso > max));
}

export interface CampoFechaProps {
  /** Fecha ISO "AAAA-MM-DD", o "" sin fecha: lo mismo que guarda un `<input type="date">`. */
  value: string;
  onChange: (valor: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  /** Muestra "Quitar fecha" en el calendario cuando hay una elegida. */
  quitable?: boolean;
  placeholder?: string;
  id?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
  /** "sm" cuando va en una fila de controles chicos. */
  size?: "sm" | "md";
}

export function CampoFecha({
  value,
  onChange,
  min,
  max,
  disabled = false,
  quitable = false,
  size = "md",
  placeholder = "Elegir fecha",
  id,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedby,
  className,
}: CampoFechaProps) {
  const elegida = leerFechaIso(value) ? value.slice(0, 10) : "";
  const [abierto, setAbierto] = useState(false);
  const [enfocada, setEnfocada] = useState(() => elegida || hoyIso());
  const rejilla = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (abierto) setEnfocada(elegida || (fueraDeRango(hoyIso(), min, max) ? min || max || hoyIso() : hoyIso()));
  }, [abierto, elegida, min, max]);

  const vista = leerFechaIso(enfocada) ?? leerFechaIso(hoyIso())!;
  const semanas = useMemo(() => semanasDelMes(vista.anio, vista.mes), [vista.anio, vista.mes]);
  const hoy = hoyIso();

  // El foco sigue al día enfocado mientras el calendario está abierto.
  // El panel llega por portal y se mide antes de mostrarse: se reintenta unos cuadros hasta que el día exista.
  useEffect(() => {
    if (!abierto) return undefined;
    let intentos = 0;
    let cuadro = 0;
    const enfocar = () => {
      const boton = rejilla.current?.querySelector<HTMLButtonElement>(`[data-iso="${enfocada}"]`);
      if (boton) {
        boton.focus({ preventScroll: true });
        return;
      }
      intentos += 1;
      if (intentos < 10) cuadro = requestAnimationFrame(enfocar);
    };
    enfocar();
    return () => cancelAnimationFrame(cuadro);
  }, [abierto, enfocada]);

  const elegir = (iso: string) => {
    if (fueraDeRango(iso, min, max)) return;
    onChange(iso);
    setAbierto(false);
  };

  const alTeclear = (event: KeyboardEvent<HTMLDivElement>) => {
    const pasos: Record<string, () => string> = {
      ArrowLeft: () => sumarDias(enfocada, -1),
      ArrowRight: () => sumarDias(enfocada, 1),
      ArrowUp: () => sumarDias(enfocada, -7),
      ArrowDown: () => sumarDias(enfocada, 7),
      PageUp: () => sumarMeses(enfocada, -1),
      PageDown: () => sumarMeses(enfocada, 1),
      Home: () => {
        const f = leerFechaIso(enfocada)!;
        const d = new Date(f.anio, f.mes - 1, f.dia);
        return sumarDias(enfocada, -((d.getDay() + 6) % 7));
      },
      End: () => {
        const f = leerFechaIso(enfocada)!;
        const d = new Date(f.anio, f.mes - 1, f.dia);
        return sumarDias(enfocada, 6 - ((d.getDay() + 6) % 7));
      },
    };
    const paso = pasos[event.key];
    if (paso) {
      event.preventDefault();
      setEnfocada(paso());
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      elegir(enfocada);
    }
  };

  const texto = textoDeFecha(elegida);
  const disparador = (
    <button
      type="button"
      id={id}
      className={["pulso-select-trigger", size === "sm" ? "pulso-select-trigger--sm" : null, "pulso-campo-fecha", className].filter(Boolean).join(" ")}
      disabled={disabled}
      aria-label={ariaLabel ? `${ariaLabel}: ${texto || "sin fecha"}` : undefined}
      aria-describedby={ariaDescribedby}
      aria-haspopup="dialog"
      aria-expanded={abierto}
      data-placeholder={texto ? undefined : ""}
      data-state={abierto ? "open" : "closed"}
    >
      <span className="pulso-campo-fecha-texto">{texto || placeholder}</span>
      <CalendarDays size={15} aria-hidden="true" className="pulso-campo-fecha-icono" />
    </button>
  );

  if (disabled) return disparador;

  return (
    <Popover
      trigger={disparador}
      open={abierto}
      onOpenChange={setAbierto}
      side="bottom"
      align="start"
      maxWidth={300}
      ariaLabel="Calendario"
      className="pulso-campo-fecha-panel"
    >
      <div className="pulso-campo-fecha-cabeza">
        <button
          type="button"
          className="pulso-campo-fecha-mes"
          aria-label="Mes anterior"
          onClick={() => setEnfocada(sumarMeses(enfocada, -1))}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <strong aria-live="polite">{`${MESES_LARGOS[vista.mes - 1]} ${vista.anio}`}</strong>
        <button
          type="button"
          className="pulso-campo-fecha-mes"
          aria-label="Mes siguiente"
          onClick={() => setEnfocada(sumarMeses(enfocada, 1))}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="pulso-campo-fecha-rejilla" role="grid" ref={rejilla} onKeyDown={alTeclear}>
        <div className="pulso-campo-fecha-semana" role="row">
          {DIAS_SEMANA.map((d) => (
            <span key={d} role="columnheader" className="pulso-campo-fecha-dia-semana">{d}</span>
          ))}
        </div>
        {semanas.map((semana) => (
          <div key={semana[0].iso} className="pulso-campo-fecha-semana" role="row">
            {semana.map((celda) => {
              const bloqueado = fueraDeRango(celda.iso, min, max);
              return (
                <button
                  key={celda.iso}
                  type="button"
                  role="gridcell"
                  data-iso={celda.iso}
                  className="pulso-campo-fecha-dia"
                  data-fuera={celda.delMes ? undefined : ""}
                  data-hoy={celda.iso === hoy ? "" : undefined}
                  aria-selected={celda.iso === elegida}
                  aria-label={textoDeFecha(celda.iso)}
                  aria-disabled={bloqueado || undefined}
                  tabIndex={celda.iso === enfocada ? 0 : -1}
                  onClick={() => elegir(celda.iso)}
                >
                  {celda.dia}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="pulso-campo-fecha-pie">
        <button
          type="button"
          className="pulso-campo-fecha-atajo"
          disabled={fueraDeRango(hoy, min, max)}
          onClick={() => elegir(hoy)}
        >
          Hoy
        </button>
        {quitable && elegida ? (
          <button
            type="button"
            className="pulso-campo-fecha-atajo"
            onClick={() => {
              onChange("");
              setAbierto(false);
            }}
          >
            Quitar fecha
          </button>
        ) : null}
      </div>
    </Popover>
  );
}
