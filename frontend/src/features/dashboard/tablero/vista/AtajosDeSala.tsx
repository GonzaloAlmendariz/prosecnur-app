/**
 * Atajos de Presentar en la app y en el tablero publicado, con los del gráfico en foco. Solo texto: lo muestra y oculta
 * Presentar. El publicado no pregunta (`publicado`): esa fila no va.
 */

const FILAS: readonly (readonly [readonly string[], string])[] = [
  [["→", "Espacio"], "Escena siguiente o volver al guion"],
  [["←", "Retroceso"], "Escena anterior o atrás"],
  [["Número", "Intro"], "Ir a esa escena"],
  [["Z"], "Foco o escena completa"],
  [["↑", "↓"], "Gráfico anterior y siguiente en foco"],
  [["Intro"], "Herramientas del gráfico en foco"],
  [["Flechas"], "Datos del gráfico, con el foco en él"],
  [["C"], "Comparar por la última pregunta o quitar la comparación"],
  [["1 a 9"], "Herramienta de ese número, con las herramientas abiertas"],
  [["T"], "Frente al total"],
  [["V"], "Volver al guion"],
  [["R"], "Retomar"],
  [["Ctrl Z", "Ctrl Mayús Z"], "Deshacer y rehacer"],
  [["P", "/"], "Preguntar"],
  [["G"], "Escenas"],
  [["M"], "Mapa del tablero"],
  [["A"], "Reproducción automática"],
  [["S"], "Narración"],
  [["L"], "Puntero láser y reflector"],
  [["N"], "Vista del expositor"],
  [["F"], "Pantalla completa"],
  [["B"], "Pantalla en negro"],
  [["Esc"], "Del dato al gráfico, atrás o terminar la presentación"],
];

export function AtajosDeSala({ conExpositor, publicado = false }: { conExpositor: boolean; publicado?: boolean }) {
  return (
    <dl>
      {FILAS.filter(([, texto]) => (conExpositor || texto !== "Vista del expositor") && !(publicado && texto === "Preguntar")).map(([teclas, texto]) => (
        <div key={texto}>
          <dt>
            {teclas.map((t) => (
              <kbd key={t}>{t}</kbd>
            ))}
          </dt>
          <dd>{texto}</dd>
        </div>
      ))}
    </dl>
  );
}
