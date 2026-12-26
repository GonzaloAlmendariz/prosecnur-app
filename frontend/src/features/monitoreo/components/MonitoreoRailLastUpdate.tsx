import { partesDeLima } from "../core/barraComun";
import * as formatoFecha from "../../../lib/formatoFecha";

type MonitoreoRailLastUpdateProps = {
  value: string;
  label?: string;
  ariaLabel?: string;
  className?: string;
};

type CompactLastUpdate = {
  date: string;
  time: string;
  fullValue: string;
};

function compactLastUpdate(value: string): CompactLastUpdate {
  const normalized = value.trim();
  const normalizedLabel = normalized
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (!normalized || normalizedLabel.startsWith("sin actualizacion")) {
    // En dos líneas, como la fecha y la hora de un corte: «Sin act.» en una
    // sola no cabía en los 40 px de la cápsula y salía cortado.
    return {
      date: "Sin",
      time: "corte",
      fullValue: "Sin actualización",
    };
  }
  // La lectura que ya llega escrita, "16 nov, 18:10" o "16 nov 2025, 18:10".
  const escrita = normalized.match(/^(\d{1,2} \p{L}+)(?: \d{4})?, (\d{2}:\d{2})$/u);
  if (escrita) return { date: escrita[1], time: escrita[2], fullValue: normalized };
  const localizedDate = normalized.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/);
  const localizedTime = normalized.match(/\b\d{1,2}:\d{2}\b/)?.[0] ?? "";

  if (localizedDate) {
    return {
      // Sin año: la cápsula vive en el rail y compite por 40 px de ancho. El
      // año de un corte reciente no aporta —el `title` lo conserva completo— y
      // gastaba un tercio del espacio, que es parte de por qué no se leía.
      date: formatoFecha.fechaCorta(`2000-${localizedDate[2].padStart(2, "0")}-${localizedDate[1].padStart(2, "0")}`, new Date(2000, 0, 1)),
      time: localizedTime,
      fullValue: normalized,
    };
  }

  // En hora de Lima, como el corte de la barra y la hoja del cliente (`partesDeLima`): con el equipo en UTC el pie
  // decía 23:10 y la barra 18:10. Una marca sin zona se toma como ya local.
  const lima = partesDeLima(normalized);
  if (lima) {
    const date = formatoFecha.fechaCorta(formatoFecha.enLima(normalized));
    const time = `${lima.hora}:${lima.minuto}`;
    // El `title` sí lleva el año: es donde se comprueba un corte viejo.
    return { date, time, fullValue: formatoFecha.fechaCompleta(formatoFecha.enLima(normalized)) };
  }

  return {
    date: "Sin",
    time: "hora",
    fullValue: normalized || "Sin actualización",
  };
}

export function MonitoreoRailLastUpdate({
  value,
  label = "Última actualización",
  ariaLabel = "Estado del monitoreo",
  className,
}: MonitoreoRailLastUpdateProps) {
  const compact = compactLastUpdate(value);

  return (
    <div className="pulso-context-tab-rail-meta" aria-label={ariaLabel}>
      <span
        className={className}
        title={`${label}: ${compact.fullValue}`}
        data-monitoring-last-update=""
      >
        <span>{label}</span>
        <strong>
          <span className="mon-rail-sync-date">{compact.date}</span>
          {compact.time ? <span className="mon-rail-sync-time">{compact.time}</span> : null}
        </strong>
      </span>
    </div>
  );
}
