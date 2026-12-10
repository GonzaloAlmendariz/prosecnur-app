import { useEffect, useState } from "react";

import { apiMonitoreoTerritorialConfig, type MonitoreoConfig, type MonitoreoState } from "../../../../../api/monitoreo";
import { PulsoButton } from "../../../../../components/PulsoButton";
import "../../../core/calidadDuracion/calidad-duracion.css";
import "./umbralesTerritoriales.css";

type Campo = { clave: "cerca" | "revision" | "larga" | "edad"; rotulo: string; unidad: string; min: number; max: number };

const CAMPOS: readonly Campo[] = [
  { clave: "cerca", rotulo: "GPS cerca de su manzana hasta", unidad: "m", min: 10, max: 5000 },
  { clave: "revision", rotulo: "GPS en revisión hasta", unidad: "m", min: 10, max: 10000 },
  { clave: "larga", rotulo: "Duración larga desde", unidad: "min", min: 1, max: 600 },
  { clave: "edad", rotulo: "Edad a revisar desde", unidad: "años", min: 18, max: 120 },
];

type Valores = Record<Campo["clave"], string>;

function vigentes(config: MonitoreoConfig | null | undefined): Valores {
  const t = config?.territorial;
  const num = (valor: unknown, respaldo: number) => {
    const n = Number(valor);
    return Number.isFinite(n) && n > 0 ? n : respaldo;
  };
  return {
    cerca: String(num(t?.geo_thresholds_m?.cerca, 150)),
    revision: String(num(t?.geo_thresholds_m?.revision, 300)),
    larga: String(Math.round(num(t?.max_duration_seconds, 7200) / 60)),
    edad: String(num(t?.high_age_review, 95)),
  };
}

/**
 * Los umbrales territoriales que antes eran de solo lectura (R4 del mapa de Monitoreo): distancia del GPS a su
 * manzana, duración larga y edad a revisar. Se guardan en la config del modo con el mismo POST que el umbral de
 * entrevista corta. La duración larga es un dato, no una alerta: la Bandeja solo revisa las cortas.
 */
export function UmbralesTerritoriales({
  config,
  onStateChange,
}: {
  config: MonitoreoConfig | null | undefined;
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const base = vigentes(config);
  const firma = Object.values(base).join("|");
  const [valores, setValores] = useState<Valores>(base);
  const [estado, setEstado] = useState<{ tono: "info" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setValores(base); }, [firma]);

  const numero = (clave: Campo["clave"]) => Number(valores[clave].replace(",", "."));
  const validos = CAMPOS.every((campo) => {
    const n = numero(campo.clave);
    return Number.isFinite(n) && n >= campo.min && n <= campo.max;
  });
  const ordenGps = numero("cerca") < numero("revision");
  const cambia = CAMPOS.some((campo) => valores[campo.clave] !== base[campo.clave]);

  async function guardar() {
    if (!validos || !ordenGps) return;
    setGuardando(true);
    setEstado(null);
    try {
      const result = await apiMonitoreoTerritorialConfig({
        geo_thresholds_m: { cerca: numero("cerca"), revision: numero("revision") },
        max_duration_seconds: Math.round(numero("larga") * 60),
        high_age_review: numero("edad"),
      });
      onStateChange?.(result.state);
      setEstado({ tono: "info", texto: "Umbrales guardados. Se aplican al recalcular." });
    } catch (error) {
      setEstado({ tono: "error", texto: error instanceof Error ? error.message : String(error) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="mon-umt" aria-label="Umbrales de GPS, duración larga y edad" onSubmit={(evento) => { evento.preventDefault(); void guardar(); }}>
      <div className="mon-umt-campos">
        {CAMPOS.map((campo) => (
          <label key={campo.clave}>
            <span>{campo.rotulo}</span>
            <span className="mon-umt-entrada">
              <input
                type="number"
                inputMode="decimal"
                min={campo.min}
                max={campo.max}
                value={valores[campo.clave]}
                aria-label={`${campo.rotulo}, en ${campo.unidad}`}
                onChange={(evento) => { setEstado(null); const valor = evento.target.value; setValores((previo) => ({ ...previo, [campo.clave]: valor })); }}
              />
              <span>{campo.unidad}</span>
            </span>
          </label>
        ))}
      </div>
      <div className="mon-umt-pie">
        <p className="mon-cdur-umbral-ayuda">
          {!validos
            ? "Revisa los valores: alguno está fuera de rango."
            : !ordenGps
              ? "El GPS en revisión tiene que ir más lejos que el GPS cerca."
              : "La duración larga es un dato: la Bandeja solo revisa las cortas."}
        </p>
        <PulsoButton type="submit" variant="secondary" size="sm" disabled={!cambia || !validos || !ordenGps || guardando || !config || !onStateChange}>
          {guardando ? "Guardando" : "Guardar umbrales"}
        </PulsoButton>
      </div>
      {estado ? <p className={`mon-cdur-umbral-estado is-${estado.tono}`} role="status">{estado.texto}</p> : null}
    </form>
  );
}
