// La base codificada se generó con otros códigos: lo dice y ofrece volver a ellos. Volver a aplicar está en la cabecera.
import { useState } from "react";

import { apiCodifRestaurarAplicados, type CambiosDeCodigos } from "../../../api/codificacionCambios";
import { Alert } from "../../../components/Alert";
import { pedirConfirmacion } from "../../../components/ConfirmarAccion";
import { PulsoButton } from "../../../components/PulsoButton";
import { enumerar } from "../../../lib/enumerar";
import { textoPlano } from "../../../lib/textoPlano";

const DIA = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short" });

function diaDe(iso: string | null): string {
  const fecha = iso ? new Date(iso) : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? ` del ${DIA.format(fecha).replace(".", "")}` : "";
}

export function AvisoCodigosCambiados({ cambios, enLaLista, onRestaurados }: {
  cambios: CambiosDeCodigos;
  /** Preguntas que la lista de abajo muestra. Una que se quedó sin códigos no está en ella y se nombra aquí. */
  enLaLista: ReadonlySet<string>;
  onRestaurados: () => void;
}) {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fuera = cambios.preguntas.filter((p) => !enLaLista.has(p.parent)).map((p) => textoPlano(p.etiqueta) || p.parent);

  async function restaurar() {
    const si = await pedirConfirmacion({
      titulo: "Restaurar los códigos de la base",
      causa: `Codificar vuelve a los códigos con que se generó la base codificada. Se pierden los cambios hechos después en ${enumerar(cambios.preguntas.map((p) => textoPlano(p.etiqueta) || p.parent))}.`,
      accion: "Restaurar",
      icono: "descartar",
    });
    if (!si) return;
    setOcupado(true);
    setError("");
    try {
      await apiCodifRestaurarAplicados();
      window.dispatchEvent(new Event("pulso:session-changed"));
      onRestaurados();
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : String(causa));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="pulso-aplicar-aviso">
      <Alert
        kind="warn"
        acciones={
          <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => void restaurar()}>
            Restaurar los códigos de la base
          </PulsoButton>
        }
      >
        {`Las tablas y los gráficos usan los códigos de la base codificada${diaDe(cambios.aplicadosEn)}, anteriores a este cambio.`}
        {fuera.length ? ` Ya sin códigos en Codificar: ${enumerar(fuera)}.` : null}
      </Alert>
      {error ? <Alert kind="error">{error}</Alert> : null}
    </div>
  );
}
