import { useEffect, useState } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { apiHojasRutaIcc, apiHojasRutaIccAplicar, type HojasRutaIccAplicable, type HojasRutaIccEntrada, type HojasRutaIntegratedConfig, type HojasRutaSampleSizeConfig } from "../../../../api/hojasRuta";

import { formatoDecimal } from "../../../../lib/formatoNumero";
import { LoadingBlock } from "../../../../components/States";
/**
 * "Desde un estudio previo" (U12d, ADR 0116 §2): la biblioteca local de ICC. Solo se
 * aplica un ICC medido con la ruta como conglomerado y sobre una proporción; el DEFF
 * se recalcula con el k de este estudio. Aplicar cambia el borrador, no guarda.
 * Está a la vista desde que se entra a Muestra (brecha B34).
 */

type Entrada = HojasRutaIccEntrada & { aplicable: HojasRutaIccAplicable };
const num = (n: number | undefined, d = 3) => (n == null || !Number.isFinite(n) ? "—" : formatoDecimal(n, d));

export function IccPanel({ config, deshabilitado, onAplicar }: { config: HojasRutaIntegratedConfig; deshabilitado: boolean; onAplicar: (ss: HojasRutaSampleSizeConfig) => void }) {
  const [entradas, setEntradas] = useState<Entrada[] | null>(null);
  const [error, setError] = useState("");
  const [aplicando, setAplicando] = useState<string | null>(null);
  const k = config.entrevistas_por_manzana;
  // B34: la biblioteca se lee al entrar, a la vista; ya no espera a un botón.
  useEffect(() => {
    let vivo = true;
    apiHojasRutaIcc()
      .then((e) => vivo && setEntradas(e))
      .catch((e: unknown) => vivo && setError(e instanceof Error ? e.message : "No se pudo leer la biblioteca de ICC"));
    return () => {
      vivo = false;
    };
  }, []);
  const aplicables = (entradas ?? []).filter((e) => e.aplicable.ok);
  const mayor = aplicables.reduce<Entrada | null>((a, e) => (!a || e.icc > a.icc ? e : a), null);
  // Sin entradas el panel no se muestra: ningún flujo de la app guarda todavía el ICC medido al cerrar campo, así
  // que una biblioteca vacía prometía algo que no ocurre (P3 de la evaluación del 09-12-2026, aprobada por Gonzalo).
  if (entradas && !entradas.length && !error) return null;
  return (
    <div className="hr-icc">
      <div className="hr-icc-cab">
        <small>ICC medidos en estudios anteriores</small>
      </div>
      {error ? <p className="hr-mapa-aviso">{error}</p> : null}
      {entradas == null && !error ? <LoadingBlock variant="inline" label="Leyendo la biblioteca" /> : null}
      <ul className="hr-icc-lista">
        {(entradas ?? []).map((e) => (
          <li key={e.id} data-aplicable={e.aplicable.ok || undefined}>
            <span>
              <strong>{e.estudio || e.id}, {e.indicador || "indicador"}</strong>
              <small>
                ICC {num(e.icc)}, {num(e.conglomerados, 0)} conglomerados
                {e.aplicable.ok ? `, DEFF con ${k} por ruta: ${num(1 + (k - 1) * e.icc, 2)}` : ""}
                {e.id === mayor?.id && aplicables.length > 1 ? ", el mayor (conservador)" : ""}
              </small>
              {!e.aplicable.ok ? <small className="hr-icc-motivo">{e.aplicable.motivo}</small> : null}
              {(e.aplicable.avisos ?? []).map((a) => <small key={a.code} className="hr-icc-motivo">{a.message}</small>)}
            </span>
            {e.aplicable.ok ? (
              <PulsoButton
                variant="secondary"
                size="sm"
                disabled={deshabilitado || aplicando != null}
                onClick={() => {
                  setAplicando(e.id);
                  apiHojasRutaIccAplicar(config, e.id)
                    .then((r) => {
                      onAplicar(r.sample_size);
                    })
                    .catch((err: unknown) => setError(err instanceof Error ? err.message : "No se pudo aplicar el ICC"))
                    .finally(() => setAplicando(null));
                }}
              >
                {aplicando === e.id ? "Aplicando…" : "Usar"}
              </PulsoButton>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
