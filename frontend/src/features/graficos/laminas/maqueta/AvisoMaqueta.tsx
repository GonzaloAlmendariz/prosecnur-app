// La maqueta se declara como tal (H4, 2026-11-05): sin esta línea, una lámina de resumen o de estructura se leía como un
// gráfico vacío o roto (lámina 25 de CCSS). Una línea discreta dentro de la maqueta, con «Previsualizar» al alcance;
// el valor por defecto del visor sigue siendo la maqueta, porque la vista real cuesta un render.

import { PulsoButton } from "../../../../components/PulsoButton";

type Props = {
  /** Pide la vista real (el mismo `alternarComoQueda` del botón de la barra del visor). */
  onPrevisualizar?: () => void;
  /** Sin base preparada el motor no puede dibujarla: se dice qué falta en vez del botón. */
  prepOk?: boolean;
  /**
   * Un dato obligatorio pendiente (faltaLamina.ts, Q4-4): no hay vista previa que pedir, ni con «Previsualizar» activo;
   * la maqueta dice qué falta en vez de un error de dibujo.
   */
  falta?: string | null;
  /**
   * La miniatura de la lámina se está dibujando con su estado vigente (H5 de la re-QA del formato: al cambiar de formato,
   * el lienzo quedaba en la maqueta casi medio minuto sin decir que la lámina se redibujaba).
   */
  dibujando?: boolean;
  /**
   * La lámina lleva un párrafo (Gonzalo, 21-12): quien lo redacta necesita el gráfico a la vista para saber qué decir, así
   * que la maqueta sugiere previsualizar en vez de sólo declararse.
   */
  parrafo?: boolean;
};

export function AvisoMaqueta({ onPrevisualizar, prepOk = true, falta = null, dibujando = false, parrafo = false }: Props) {
  if (falta) {
    return (
      <p className="pulso-f6-maqueta-aviso" role="status" data-qa="aviso-maqueta" data-qa-falta=""
        data-qa-geometry-group="graficos/f6-maqueta-aviso" data-qa-geometry-contract="intrinsic">
        <span className="pulso-f6-maqueta-aviso-linea">Esta es la maqueta.</span>{" "}
        <span className="pulso-f6-maqueta-aviso-linea">{falta}</span>
      </p>
    );
  }
  if (!onPrevisualizar && dibujando) {
    return (
      <p className="pulso-f6-maqueta-aviso" role="status" data-qa="aviso-maqueta" data-qa-dibujando=""
        data-qa-geometry-group="graficos/f6-maqueta-aviso" data-qa-geometry-contract="intrinsic">
        {/* R14 (2026-12-09): una nota corta; el lienzo lleva aria-busy mientras tanto (MaquetaLamina). */}
        <span className="pulso-f6-maqueta-aviso-linea">Dibujando la lámina</span>
      </p>
    );
  }
  if (!onPrevisualizar) return null;
  return (
    <p className="pulso-f6-maqueta-aviso" role="note" data-qa="aviso-maqueta"
      data-qa-geometry-group="graficos/f6-maqueta-aviso" data-qa-geometry-contract="intrinsic">
      {/* Dos líneas fijas: partida por el ancho, la frase dejaba el botón solo en su renglón (rotulo-partido a 1024). */}
      <span className="pulso-f6-maqueta-aviso-linea">
        {parrafo && prepOk ? "Esta es la maqueta. Para escribir el texto, mira el gráfico con sus datos." : "Esta es la maqueta."}
      </span>{" "}
      <span className="pulso-f6-maqueta-aviso-linea">
        {/* Gonzalo (2026-12-02): ninguna acción con aspecto de enlace; "Previsualizar" es un botón del kit. */}
        {prepOk ? (
          <PulsoButton variant="secondary" size="sm" className="pulso-f6-maqueta-aviso-boton" onClick={onPrevisualizar}>Previsualizar</PulsoButton>
        ) : "Sus datos se ven con la base preparada."}
      </span>
    </p>
  );
}
