// "Qué se leyó" de un formulario de Kobo, antes de conectarlo.
//
// El paso de verificación existía para Kobo solo de nombre: mostraba "Formulario de Kobo" y el título que se acababa
// de pulsar, sin leer nada. Quien elegía la copia de prueba en vez del formulario en campo no tenía cómo notarlo hasta
// ver el avance en cero. Aquí se dice lo que la cuenta informa del formulario: cuántos envíos tiene, cuándo llegó el
// último y si está desplegado; y se avisa cuando la dirección pegada no es un formulario de la cuenta conectada.

import { AlertTriangle } from "../../../vendor/lucide-react";
import { formatoConteo } from "../../../lib/formatoNumero";
import { fechaDelCatalogo, type EncuestaDelCatalogo } from "./modeloDeCatalogo";

export type LecturaDeFormularioKobo = {
  nombre: string;
  codigo: string;
  /** Lo que la cuenta informa del formulario; `null` si no está en la cuenta conectada. */
  enLaCuenta: EncuestaDelCatalogo | null;
};

/** Los avisos que merece el formulario elegido, en el orden en que importan. */
export function avisosDelFormulario(lectura: LecturaDeFormularioKobo): string[] {
  const item = lectura.enLaCuenta;
  if (!item) {
    return ["Ese formulario no está en la cuenta de Kobo conectada. Revisa que la dirección sea de esa cuenta y de ese servidor: si no, la lectura fallará al Actualizar."];
  }
  const avisos: string[] = [];
  if (item.estado === "Inactivo") avisos.push("No está desplegado en Kobo: no recibe respuestas nuevas.");
  if (item.envios === 0) avisos.push("Todavía no tiene envíos: el avance quedará en cero hasta que lleguen.");
  return avisos;
}

export function LecturaDeKobo({ lectura }: { lectura: LecturaDeFormularioKobo }) {
  const item = lectura.enLaCuenta;
  const avisos = avisosDelFormulario(lectura);
  return (
    <>
      <div className="fuentes-conectar-resultado">
        <span>Formulario de Kobo</span>
        <strong>{item?.nombre || lectura.nombre}</strong>
        <em>Código {lectura.codigo}</em>
      </div>
      {item ? (
        <dl className="fuentes-conectar-lectura" aria-label="Lo que informa Kobo">
          <div>
            <dt>Envíos</dt>
            <dd>{item.envios == null ? "Sin dato" : formatoConteo(item.envios)}</dd>
          </div>
          <div>
            <dt>{item.queFecha === "envio" ? "Último envío" : "Modificado"}</dt>
            <dd>{fechaDelCatalogo(item.fecha) || "Sin dato"}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>{item.estado || "Sin dato"}</dd>
          </div>
        </dl>
      ) : null}
      {avisos.map((aviso) => (
        <p key={aviso} className="fuentes-conectar-pista is-aviso"><AlertTriangle size={13} /> {aviso}</p>
      ))}
    </>
  );
}
