// El párrafo de la lámina en la maqueta (Gonzalo, 21-12): la maqueta muestra el texto mientras se escribe, donde el
// motor lo pone (arriba del gráfico, a su derecha o a su izquierda), en el hueco que deja la ranura del gráfico.

type Rect = { x: number; y: number; w: number; h: number };

/** Margen de la hoja y separación con el gráfico, en fracción de la lámina. */
const MARGEN = 0.037;
const SEPARACION = 0.02;
const BAJO_CABECERA = 0.17;

/** El hueco del párrafo: el lado de la hoja que la ranura del gráfico deja libre; null si no queda espacio. */
export function zonaParrafo(grafico: Rect | undefined): Rect | null {
  if (!grafico) return null;
  const derecha = 1 - (grafico.x + grafico.w);
  if (grafico.x > 0.25) return { x: MARGEN, y: grafico.y, w: grafico.x - MARGEN - SEPARACION, h: grafico.h };
  if (derecha > 0.25) return { x: grafico.x + grafico.w + SEPARACION, y: grafico.y, w: derecha - MARGEN - SEPARACION, h: grafico.h };
  const alto = grafico.y - BAJO_CABECERA - SEPARACION;
  return alto > 0.05 ? { x: MARGEN, y: BAJO_CABECERA, w: 1 - 2 * MARGEN, h: alto } : null;
}

export function ParrafoMaqueta({ zona, texto, onEditar }: { zona: Rect; texto: string; onEditar: () => void }) {
  const estilo = { left: `${zona.x * 100}%`, top: `${zona.y * 100}%`, width: `${zona.w * 100}%`, height: `${zona.h * 100}%` };
  return (
    <button type="button" className="pulso-f6-maqueta-zona pulso-f6-maqueta-parrafo" style={estilo} onClick={onEditar} aria-label="Editar texto">
      <span className="pulso-f6-maqueta-parrafo-texto">{texto.trim() ? texto : <span className="is-vacio">Texto</span>}</span>
    </button>
  );
}
