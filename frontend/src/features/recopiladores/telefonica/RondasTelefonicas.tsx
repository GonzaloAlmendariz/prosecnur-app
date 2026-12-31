// Telefónica › Origen › Casos: las rondas de la campaña (ADR 0155 §4, ADR 0156). Una tarjeta por ronda;
// elegir una muestra su base del cliente. "Nueva ronda" abre la siguiente con el POST de rondas, que copia
// status, operadores y columnas y cierra la anterior; la base nueva se sube después.
//
// Contrato de Superficie: las tarjetas son pares (equal) dentro de su grupo; la de "Nueva ronda" es un
// control y no participa.

import { useEffect, useState } from "react";

import { apiMaterialTelefonicaNuevaRonda, apiMaterialTelefonicaQuitarRonda, type ConfigTelefonica } from "../../../api/materialTelefonica";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { Loader2, Plus, RefreshCw } from "../../../vendor/lucide-react";
import { estadoDeRonda } from "./modeloBaseCliente";

/** La ronda que se mira; vuelve a la actual cuando cambia (al abrir una ronda nueva). */
export function useRondaVista(config: ConfigTelefonica): [number, (n: number) => void] {
  const [vista, setVista] = useState(config.ronda_actual);
  useEffect(() => { setVista(config.ronda_actual); }, [config.ronda_actual]);
  const existe = config.rondas.some((r) => r.numero === vista);
  return [existe ? vista : config.ronda_actual, setVista];
}

type Props = {
  config: ConfigTelefonica;
  vista: number;
  onElegir: (numero: number) => void;
  /** Relee la configuración después de abrir o quitar una ronda. */
  onNueva: () => void;
};

export function RondasTelefonicas({ config, vista, onElegir, onNueva }: Props) {
  const [haciendo, setHaciendo] = useState<"" | "abrir" | "quitar">("");
  const abriendo = haciendo === "abrir";
  const [error, setError] = useState("");

  // Una ronda abierta por error se quita mientras no tiene casos.
  const actual = config.rondas.find((r) => r.numero === config.ronda_actual);
  const quitable = config.rondas.length > 1 && actual?.estado === "en_curso" && actual.con_base === false ? actual.numero : null;

  const cambiar = async (que: "abrir" | "quitar") => {
    setHaciendo(que);
    setError("");
    try {
      await (que === "abrir" ? apiMaterialTelefonicaNuevaRonda : apiMaterialTelefonicaQuitarRonda)(config.campaign_id);
      onNueva();
    } catch (e: unknown) {
      setError(errorLegible(e).causa);
    } finally {
      setHaciendo("");
    }
  };

  return (
    <Panel
      className="rec-tel-tarjeta rec-tel-rondas-panel"
      data-entra="sube"
      data-qa-geometry-member
      title={<><RefreshCw size={16} aria-hidden /> Rondas</>}
      actions={quitable !== null ? (
        <PulsoButton variant="secondary" size="sm" disabled={haciendo !== ""} aria-busy={haciendo === "quitar"} onClick={() => { void cambiar("quitar"); }}
          ayuda={`La ronda ${quitable - 1} vuelve a quedar en curso, con su base.`}>
          {haciendo === "quitar" ? "Quitando la ronda" : `Quitar la ronda ${quitable}`}
        </PulsoButton>
      ) : undefined}
    >
      <p className="rec-terr-nota">
        Cuando el estudio se repite con el mismo instrumento, cada ronda tiene su base del cliente y su libro. Una ronda nueva cierra
        la anterior y copia los estados, los operadores y las columnas.
      </p>
      <div className="rec-tel-rondas" role="group" aria-label="Rondas de la campaña">
        <div className="rec-tel-rondas-lista" data-qa-geometry-group="material-campo/telefonica/rondas" data-qa-geometry-contract="equal">
          {config.rondas.map((r) => (
            <button
              key={r.numero}
              type="button"
              data-qa-geometry-member
              className={`rec-tel-ronda${r.numero === vista ? " is-on" : ""}`}
              aria-pressed={r.numero === vista}
              onClick={() => onElegir(r.numero)}
            >
              <b>Ronda {r.numero}</b>
              <span>{estadoDeRonda(r)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="rec-tel-ronda is-nueva" disabled={haciendo !== ""} onClick={() => { void cambiar("abrir"); }}>
          {abriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Plus size={14} aria-hidden />}
          {abriendo ? "Abriendo ronda" : "Nueva ronda"}
        </button>
      </div>
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </Panel>
  );
}
