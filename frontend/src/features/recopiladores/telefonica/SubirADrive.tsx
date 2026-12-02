// "Generar y subir a Drive" (ADR 0155 §3, etapa 7), lo que comparten el libro de barrido y la base de un corte: la
// llamada con su espera, lo que quedó en Drive (pestañas, carpeta y avisos de Google) y el fallo con la acción que lo
// resuelve (conectar o reconectar Google en Conexiones, el nombre del estudio en la Ficha).
//
// Contrato de Superficie: piezas del panel que las monta; no declaran grupo propio ni tienen scroll (C4 del panel).

import { useCallback, useState } from "react";
import { Link } from "react-router-dom";

import type { CarpetaDeDrive, PestanaSembrada } from "../../../api/materialTelefonica";
import { PulsoButton } from "../../../components/PulsoButton";
import { useAbrirConfiguracion } from "../../home/useAbrirConfiguracion";
import { FolderOpen } from "../../../vendor/lucide-react";
import { falloDeDrive, lineaDeHoja, ROTULO_DEL_ARREGLO, type FalloDeDrive } from "./modeloDrive";
import "./subirADrive.css";

/** Donde se declara el nombre del estudio, que es el nombre de la carpeta. */
export const A_LA_FICHA_DEL_ESTUDIO = "/?panel=estudio";

type ResultadoDeDrive = { hojas: PestanaSembrada[]; carpeta: CarpetaDeDrive | null; avisos: string[] };

/** La subida en curso, su resultado y su fallo; `onHecho` corre después de una subida que salió bien. */
export function useSubirADrive<T extends ResultadoDeDrive>(subir: () => Promise<T>, onHecho?: (r: T) => void) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<FalloDeDrive | null>(null);
  const [hecho, setHecho] = useState<T | null>(null);
  const ejecutar = useCallback(() => {
    setOcupado(true);
    setFallo(null);
    subir()
      .then((r) => { setHecho(r); onHecho?.(r); })
      .catch((e: unknown) => setFallo(falloDeDrive(e)))
      .finally(() => setOcupado(false));
  }, [subir, onHecho]);
  return { ocupado, fallo, hecho, ejecutar };
}

/** Lo que quedó en Drive: cada pestaña con lo que se hizo, la carpeta y lo que Google no dejó hacer. */
export function ResultadoEnDrive({ resultado }: { resultado: ResultadoDeDrive }) {
  return (
    <div className="rec-tel-drive" role="status">
      {resultado.hojas.length ? (
        <ul className="rec-tel-lista">
          {resultado.hojas.map((h) => <li key={h.hoja}>{lineaDeHoja(h)}</li>)}
        </ul>
      ) : null}
      {resultado.carpeta?.url ? (
        <a className="rec-tel-drive-carpeta" href={resultado.carpeta.url} target="_blank" rel="noopener noreferrer">
          <FolderOpen size={14} aria-hidden />
          {resultado.carpeta.nombre ? `Carpeta "${resultado.carpeta.nombre}" en Drive` : "Carpeta del estudio en Drive"}
        </a>
      ) : null}
      {resultado.avisos.map((a) => <p key={a} className="rec-terr-nota">{a}</p>)}
    </div>
  );
}

/** El fallo con su causa y, si la tiene, la acción que lo resuelve. */
export function FalloEnDrive({ fallo }: { fallo: FalloDeDrive }) {
  const abrirConfiguracion = useAbrirConfiguracion();
  const { arreglo } = fallo;
  return (
    <div className="rec-tel-drive-fallo" role="alert">
      <p className="rec-terr-error">{fallo.texto}</p>
      {arreglo === "conectar-google" || arreglo === "reconectar-google" ? (
        <PulsoButton variant="secondary" size="sm" onClick={() => abrirConfiguracion("connections")}>
          {ROTULO_DEL_ARREGLO[arreglo]}
        </PulsoButton>
      ) : arreglo === "ficha" ? (
        <Link className="rec-tel-drive-enlace" to={A_LA_FICHA_DEL_ESTUDIO}>{ROTULO_DEL_ARREGLO.ficha}</Link>
      ) : null}
    </div>
  );
}
