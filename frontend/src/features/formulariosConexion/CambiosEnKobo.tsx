// Lo que cambia en Kobo antes de publicar: primero lo que alcanza a las respuestas ya recogidas, con su salida, y
// después lo que solo rige para las nuevas. Si Kobo no se puede leer, lo dice y ofrece descargar su versión.

import { Loader2, UploadCloud } from "../../vendor/lucide-react";
import { PulsoButton, PulsoButtonEnlace } from "../../components/PulsoButton";
import type { CambioEnKobo, ComparacionConKobo } from "../../api/formulariosConexion";
import type { CorreccionParaKobo } from "../xlsformEditor/opciones/conservarEnKobo";
import { fechaConHora } from "../../lib/formatoFecha";
import { lineasDeNuevas, textoDeCambio } from "./textosCambiosEnKobo";

function correccionDe(c: CambioEnKobo): CorreccionParaKobo | null {
  if (!c.corregible) return null;
  if (c.clase === "codigo_pregunta") return { clase: c.clase, de: c.de, a: c.a };
  if (c.clase === "codigo_opcion") return { clase: c.clase, lista: c.lista, de: c.de, a: c.a };
  if (c.clase === "opcion_quitada") return { clase: c.clase, lista: c.lista, de: c.de, texto: c.texto };
  return null;
}

export function CambiosEnKobo({ comparacion, ocupado, publicando, onCorregir, onPublicar, onCancelar }: {
  comparacion: ComparacionConKobo;
  ocupado: boolean;
  publicando: boolean;
  /** Solo con el formulario abierto en el editor: la corrección se escribe ahí. */
  onCorregir?: (correccion: CorreccionParaKobo) => void;
  onPublicar: () => void;
  onCancelar: () => void;
}) {
  const acciones = (rotulo: string) => (
    <div className="fcx-acciones">
      <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={onPublicar}>
        {publicando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <UploadCloud size={14} aria-hidden="true" />}
        {publicando ? "Publicando" : rotulo}
      </PulsoButton>
      <PulsoButton variant="ghost" size="sm" disabled={ocupado} onClick={onCancelar}>Cancelar</PulsoButton>
    </div>
  );

  if (!comparacion.legible) {
    return (
      <section className="fcx-cambios" aria-labelledby="fcx-cambios">
        <h4 id="fcx-cambios">Sin acceso a la versión de Kobo</h4>
        <p className="fcx-ayuda">
          {comparacion.motivo} Publicar la reemplaza sin comparar los cambios. La descarga usa la sesión de Kobo abierta en el navegador.
        </p>
        <div className="fcx-acciones">
          <PulsoButtonEnlace variant="secondary" size="sm" href={comparacion.descarga} target="_blank" rel="noreferrer">
            Descargar la versión de Kobo
          </PulsoButtonEnlace>
        </div>
        {acciones("Publicar sin comparar")}
      </section>
    );
  }

  const { afecta, respuestas } = comparacion;
  const nuevas = lineasDeNuevas(comparacion.nuevas);
  const otroProyecto = comparacion.n_kobo > 0 && comparacion.n_comunes === 0;
  const hayCorreccion = afecta.some((c) => correccionDe(c) != null);
  return (
    <section className="fcx-cambios" aria-labelledby="fcx-cambios">
      <h4 id="fcx-cambios">
        Cambios frente a Kobo
        <em>{respuestas == null ? "Respuestas sin informar" : `${respuestas} ${respuestas === 1 ? "respuesta recogida" : "respuestas recogidas"}`}</em>
      </h4>
      {otroProyecto ? (
        <p className="fcx-cambios-aviso" role="alert">
          Ninguna pregunta coincide con las {comparacion.n_kobo} del proyecto {comparacion.nombre}. Puede ser el proyecto de otro formulario.
        </p>
      ) : null}
      {comparacion.editado_en ? (
        <p className="fcx-cambios-aviso">El proyecto se editó en Kobo el {fechaConHora(comparacion.editado_en)}, después de publicarlo desde la app. Esa edición se reemplaza.</p>
      ) : null}
      {afecta.length ? (
        <>
          <h5>{respuestas === 0 ? "Códigos, tipos y opciones" : "Afectan las respuestas ya recogidas"} ({afecta.length})</h5>
          <ul className="fcx-cambios-lista">
            {afecta.map((c) => {
              const t = textoDeCambio(c);
              const correccion = correccionDe(c);
              return (
                <li key={`${c.clase}|${c.lista}|${c.de}|${c.nombre}`}>
                  <div>
                    <strong>{t.titulo}</strong>
                    {respuestas === 0 ? null : <span>{t.efecto}</span>}
                  </div>
                  {correccion && onCorregir ? (
                    <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => onCorregir(correccion)}>{t.arreglo}</PulsoButton>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {hayCorreccion && !onCorregir ? <p className="fcx-ayuda">Los códigos y las opciones se corrigen con el formulario abierto en el editor.</p> : null}
        </>
      ) : null}
      {nuevas.length ? (
        <>
          <h5>Solo para las respuestas nuevas</h5>
          <ul className="fcx-cambios-nuevas">{nuevas.map((l) => <li key={l}>{l}</li>)}</ul>
        </>
      ) : null}
      {!afecta.length && !nuevas.length ? <p className="fcx-ayuda">Las preguntas y las opciones son las mismas que en Kobo.</p> : null}
      {acciones("Publicar en Kobo")}
    </section>
  );
}
