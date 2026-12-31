// Correo › Entrega › Audiencia: los campos y etiquetas que la carga sube a Mailchimp.
//
// Antes esta tarjeta repetía las cifras de Origen › Contactos (personas y enlaces), contra la regla de cifras una
// vez. Ahora muestra lo que Mailchimp recibe: cada campo de combinación con su nombre en la audiencia, la etiqueta
// que usa el correo (*|FNAME|*) y el valor de la primera persona, y las etiquetas que se ponen. Sale de la misma
// función que la carga (`collection_mail_audiencia_columnas.R`), así que lo que se ve es lo que se sube.
//
// Contrato de Superficie: C1 `material-campo/correo/entrega/mailchimp/campos` (intrinsic); C3: sin contactos o con
// la revisión frenando la carga, el motivo va dentro de la tarjeta.

import { useEffect, useState } from "react";

import { apiColumnasDeLaAudiencia, type CampoDeLaAudiencia, type ColumnasDeLaAudiencia } from "../../../api/materialMailAudiencia";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Tags } from "../../../vendor/lucide-react";

const COLUMNAS: readonly PulsoTableColumna<CampoDeLaAudiencia>[] = [
  { id: "nombre", encabezado: "Campo en Mailchimp", ancho: 220, celda: (c) => c.nombre, valor: (c) => c.nombre },
  { id: "tag", encabezado: "En el correo", ancho: 160, celda: (c) => <code className="rec-audiencia-codigo">{`*|${c.tag}|*`}</code>, valor: (c) => c.tag },
  { id: "ejemplo", encabezado: "Primera persona", ancho: 420, celda: (c) => c.ejemplo || "(vacío)", valor: (c) => c.ejemplo },
];

function rotuloDePersonas(n: number): string {
  return `${formatoConteo(n)} ${n === 1 ? "persona" : "personas"}`;
}

export function CamposDeLaAudiencia({ campaignId }: { campaignId: string }) {
  const [datos, setDatos] = useState<ColumnasDeLaAudiencia | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    setDatos(null);
    setError("");
    apiColumnasDeLaAudiencia(campaignId)
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e: unknown) => { if (vivo) setError(mensajeDeError(e, "No se pudo leer qué se sube a la audiencia.")); });
    return () => { vivo = false; };
  }, [campaignId]);

  return (
    <section className="rec-seg-tarjeta" aria-labelledby="rec-audiencia-campos" data-qa-geometry-group="material-campo/correo/entrega/mailchimp/campos" data-qa-geometry-contract="intrinsic">
      <header className="rec-seg-cabeza">
        <h3 id="rec-audiencia-campos" className="rec-seg-titulo"><Tags size={16} aria-hidden /> Campos y etiquetas de esta campaña</h3>
      </header>
      {error ? (
        <p className="rec-seg-error" role="alert">{error}</p>
      ) : !datos ? (
        <LoadingBlock label="Leyendo los campos de la audiencia" />
      ) : datos.bloqueo ? (
        <EstadoVacio icono={<Tags size={18} />} titulo="La carga a Mailchimp todavía no puede salir" descripcion={datos.bloqueo} />
      ) : (
        <>
          <p className="rec-audiencia-texto">
            La carga crea en la audiencia los campos que falten y llena cada uno para {rotuloDePersonas(datos.personas)}.
          </p>
          <PulsoTable
            ariaLabel="Campos de la audiencia"
            densidad="compacta"
            columnas={COLUMNAS}
            filas={datos.campos}
            idDeFila={(c) => c.tag}
          />
          <div className="rec-audiencia-etiquetas">
            <span className="rec-audiencia-etiquetas-rotulo">Etiquetas</span>
            {datos.etiquetas.map((e) => (
              <EstadoChip
                key={e.nombre}
                label={`${e.nombre}: ${rotuloDePersonas(e.personas)}`}
                tone={e.que === "control" ? "warn" : "info"}
                detail={e.que === "control" ? "Grupo de control: no recibe ningún envío." : "Etiqueta del público: los envíos se dirigen a ella."}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
