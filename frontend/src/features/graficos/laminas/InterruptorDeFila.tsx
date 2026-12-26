// El interruptor de una fila que se enciende o apaga entera (respuestas y grupos de un gráfico). El control es la fila, un
// botón con role="switch"; esto es solo su dibujo, con la medida chica de PulsoSwitch.
import "./interruptorDeFila.css";

export function InterruptorDeFila() {
  return <span className="pulso-fila-switch" aria-hidden="true"><span /></span>;
}
