// El tipo de una pregunta en las tablas de Analítica (Libro de códigos, Medida de
// cada variable, Formulario final). Los cuatro tipos con color propio (--tipo-*)
// usan la ficha del kit; los demás (Calculada, Fecha, Confirmación, Ubicación)
// llevan la misma ficha en neutro, para que la columna no mezcle fichas y texto
// plano (H10 de la oleada 5).

import { FichaPregunta, type TipoDePregunta } from "../../../components/procesamiento/FichaPregunta";

export function FichaDeTipo({ tono, nombre }: { tono: TipoDePregunta | null; nombre: string }) {
  if (tono) return <FichaPregunta tipo={tono} etiqueta={nombre} />;
  return (
    <span className="pulso-ficha-pregunta libro-ficha-neutra" data-tipo="neutro">
      <span className="pulso-ficha-pregunta-etiqueta">{nombre}</span>
    </span>
  );
}
