// El final de "Conectar fuente": las piezas que el modo necesita ya están conectadas.
//
// Antes el panel se cerraba solo al guardar la última pieza y devolvía a Insumos con las tarjetas en "Sin leer", sin
// decir que faltaba Actualizar ni qué venía después. Quien conecta por primera vez no sabe que conectar no lee nada.
// Aquí se dice lo conectado, el orden de lo que sigue en este modo y el pie del panel ofrece la primera lectura con el
// mismo Actualizar de la barra (pedirActualizar.ts), que no cambia nada en las plataformas.

import { CheckCircle2 } from "../../../vendor/lucide-react";
import type { FamiliaDeMonitoreo, PiezaConEstado } from "./guionDeConexion";

/** Lo que sigue tras conectar, por modo, con los nombres de sección y pestaña que ve el usuario. */
export const LO_QUE_SIGUE: Record<FamiliaDeMonitoreo, readonly string[]> = {
  telefonico: [
    "Actualizar lee la hoja y la encuesta por primera vez.",
    "En Insumos, Llave y filtros, confirma la pregunta con el código de la persona y qué cuenta como efectiva.",
    "En Modelo, Cuotas y calendario, elige la variable de cuota y sus metas.",
  ],
  acreditacion: [
    "Actualizar lee las encuestas y los padrones por primera vez.",
    "En Insumos, Reglas, revisa qué cuenta como respuesta válida.",
    "En Modelo, Metas, declara cuántas respuestas necesita cada público.",
  ],
  territorial: [
    "Actualizar lee el formulario de campo por primera vez.",
    "En Insumos, Mapeo y filtro, revisa las columnas que se leen.",
    "En Modelo, Metas y muestra, revisa la meta por zona.",
  ],
  aulas_universitarias: [
    "Actualizar lee el formulario del aula por primera vez.",
    "En Modelo, revisa las metas por facultad.",
  ],
  digital_general: [
    "Actualizar lee la encuesta por primera vez.",
  ],
};

export function CierreDelGuion({
  familia,
  piezas,
}: {
  familia: FamiliaDeMonitoreo;
  piezas: readonly PiezaConEstado[];
}) {
  const conectadas = piezas.filter((pieza) => pieza.conectada || pieza.cubiertaCon);
  return (
    <div className="fuentes-conectar-paso fuentes-conectar-cierre">
      <p className="fuentes-conectar-hecho"><CheckCircle2 size={14} /> Las fuentes que este modo necesita están conectadas.</p>
      <div className="fuentes-conectar-resultado">
        <span>Conectadas</span>
        <ul className="fuentes-conectar-cierre-lista">
          {conectadas.map((pieza) => (
            <li key={pieza.papel}>
              <strong>{pieza.titulo}</strong>
              {pieza.cubiertaCon ? <em>La cubre {pieza.cubiertaCon.toLocaleLowerCase("es")}</em> : null}
            </li>
          ))}
        </ul>
      </div>
      <div className="fuentes-conectar-resultado">
        <span>Lo que sigue</span>
        <ol className="fuentes-conectar-cierre-pasos">
          {LO_QUE_SIGUE[familia].map((paso) => <li key={paso}>{paso}</li>)}
        </ol>
      </div>
      <p className="fuentes-conectar-pista is-neutra">
        Conectar no lee datos todavía: las cifras aparecen al Actualizar. Leer no cambia nada en Kobo ni en las hojas.
      </p>
    </div>
  );
}
