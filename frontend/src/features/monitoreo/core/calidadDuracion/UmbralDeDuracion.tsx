import { useEffect, useState } from "react";

import { apiMonitoreoConfig, apiMonitoreoTerritorialConfig, type MonitoreoConfig, type MonitoreoState } from "../../../../api/monitoreo";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoDecimal } from "../../../../lib/formatoNumero";

/**
 * El umbral de "entrevista corta" del estudio (checklist-calidad-duracion-2026-11-19): 5 min por defecto, en el campo
 * de mínimo de la config (`min_duration_seconds`), el mismo que usan los avisos. En territorial vive en la config del
 * modo y se guarda como declarado (`duracion_umbral_declarado`): un mínimo guardado sin declarar era el defecto viejo.
 */
export function UmbralDeDuracion({
  config,
  ambito,
  onStateChange,
}: {
  config: MonitoreoConfig | null | undefined;
  ambito: "estudio" | "territorial";
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const fuente = ambito === "territorial" ? config?.territorial : config;
  const segundos = Number(fuente?.min_duration_seconds);
  const vigente = Number.isFinite(segundos) && segundos > 0 ? segundos / 60 : 5;
  const [minutos, setMinutos] = useState(String(vigente));
  const [estado, setEstado] = useState<{ tono: "info" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => { setMinutos(String(vigente)); }, [vigente]);

  const valor = Number(minutos.replace(",", "."));
  const valido = Number.isFinite(valor) && valor > 0 && valor <= 120;
  const cambia = valido && Math.abs(valor - vigente) > 1e-9;

  async function guardar() {
    if (!config || !valido) return;
    setGuardando(true);
    setEstado(null);
    const nuevo = Math.round(valor * 60);
    try {
      const result = ambito === "territorial"
        ? await apiMonitoreoTerritorialConfig({ min_duration_seconds: nuevo, duracion_umbral_declarado: true })
        : await apiMonitoreoConfig({ ...config, min_duration_seconds: nuevo });
      onStateChange?.(result.state);
      setEstado({ tono: "info", texto: "Umbral guardado." });
    } catch (error) {
      setEstado({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      className="mon-cdur-umbral"
      aria-label="Umbral de entrevista corta"
      onSubmit={(evento) => { evento.preventDefault(); void guardar(); }}
    >
      <label>
        <span>Menos de</span>
        <input
          type="number"
          inputMode="decimal"
          min={0.5}
          max={120}
          step={0.5}
          value={minutos}
          aria-label="Umbral en minutos"
          aria-invalid={!valido}
          onChange={(evento) => { setEstado(null); setMinutos(evento.target.value); }}
        />
        <span>min</span>
      </label>
      <PulsoButton type="submit" variant="secondary" disabled={!cambia || guardando || !config || !onStateChange}>
        {guardando ? "Guardando" : "Guardar"}
      </PulsoButton>
      <p className="mon-cdur-umbral-ayuda">
        {valido
          ? `Los envíos válidos de menos de ${formatoDecimal(valor, 1)} min se revisan en Control › Calidad; los de menos de 2 min, como muy cortos.`
          : "Escribe un número de minutos entre 0.5 y 120."}
      </p>
      {estado ? <p className={`mon-cdur-umbral-estado is-${estado.tono}`} role="status">{estado.texto}</p> : null}
    </form>
  );
}
