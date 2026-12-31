// En un estudio por manzanas o aulas, la base de análisis puede no traer esa columna y las letras cuentan cada caso por
// separado. Si Monitoreo la tiene, se trae aquí por el identificador de la entrevista, con los casos que coinciden a la
// vista antes de confirmar. Sin ella se dice qué efecto tiene.

import { useEffect, useState } from "react";

import { apiConglomeradoDecidir, apiConglomeradoGet, type EstadoDelConglomerado } from "../../../api/analiticaConglomerado";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";

export function textoDelConglomerado(e: EstadoDelConglomerado): string | null {
  const o = e.oferta;
  const coinciden = o ? `Coinciden ${formatoConteo(o.coinciden)} de ${formatoConteo(o.casos)} casos, en ${formatoConteo(o.conglomerados)} manzanas o aulas.` : "";
  if (e.traida) return o ? `La columna "${o.columna}" viene de Monitoreo. ${coinciden}` : "La columna viene de Monitoreo y el último corte ya no la tiene.";
  if (!e.falta) return null;
  const falta = "La base no trae la manzana o el aula de cada entrevista. Sin ella salen más diferencias de las debidas.";
  return o ? `${falta} Monitoreo tiene la columna "${o.columna}". ${coinciden}` : falta;
}

export function ConglomeradoDeMonitoreo({ base, onCambio }: { base: string; onCambio: () => void }) {
  const [estado, setEstado] = useState<EstadoDelConglomerado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    // Es un aviso adicional: si no se puede leer, la regla de abajo se sigue mostrando sola.
    apiConglomeradoGet().then((e) => { if (vivo) setEstado(e); }).catch(() => { if (vivo) setEstado(null); });
    return () => { vivo = false; };
  }, [base]);
  const texto = estado ? textoDelConglomerado(estado) : null;
  if (!estado || !texto) return null;
  const decidir = async (traer: boolean) => {
    setOcupado(true);
    setError(null);
    try {
      setEstado(await apiConglomeradoDecidir(estado.base, traer));
      onCambio();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };
  return (
    <div className="cruces-regla">
      <p className="tablas-nota">{texto}</p>
      {error ? <p className="tablas-nota" role="alert">{error}</p> : null}
      {estado.traida || estado.oferta ? (
        <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => void decidir(!estado.traida)}>
          {estado.traida ? "Quitar la columna" : "Traer la columna"}
        </PulsoButton>
      ) : null}
    </div>
  );
}
