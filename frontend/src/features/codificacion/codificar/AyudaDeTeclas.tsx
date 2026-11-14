import { useEffect, useRef } from "react";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { esMac, nombreDeAtajo } from "../../../lib/teclado";
import { Keyboard } from "../../../vendor/lucide-react";
import "./atajos.css";

export type VistaDeAtajos = "tarjetas" | "tabla";

/** Un atajo: las teclas que se pulsan juntas y lo que hacen. */
export type Atajo = { teclas: readonly string[]; accion: string };

/**
 * Los atajos de la lista de respuestas, según la vista. Mayús con un número (o con Enter en la tabla) suma
 * un segundo código: solo se ofrece donde la pregunta lo admite. Puro.
 */
export function atajosDeCodificar(vista: VistaDeAtajos, permiteVarios: boolean, mac: boolean = esMac()): Atajo[] {
  const deshacer: Atajo = { teclas: [nombreDeAtajo("Z", mac)], accion: "Deshacer la última asignación" };
  if (vista === "tabla") {
    return [
      { teclas: ["↑", "↓"], accion: "Pasar a otra respuesta" },
      { teclas: ["0 a 9"], accion: "Buscar el código por número o nombre" },
      { teclas: ["Enter"], accion: "Asignar el código y bajar a la siguiente sin código" },
      ...(permiteVarios ? [{ teclas: ["Mayús", "Enter"], accion: "Sumar otro código a la misma respuesta" }] : []),
      { teclas: ["Retroceso"], accion: "Quitar el último código" },
      { teclas: ["Esc"], accion: "Cerrar la lista de códigos" },
      deshacer,
    ];
  }
  return [
    { teclas: ["↑", "↓"], accion: "Pasar a otra respuesta" },
    { teclas: ["Mayús", "↑"], accion: "Elegir un tramo" },
    { teclas: ["Espacio"], accion: "Sumar o quitar la respuesta de la selección" },
    { teclas: ["1", "2"], accion: "Asignar el código con ese número" },
    ...(permiteVarios ? [{ teclas: ["Mayús", "1"], accion: "Sumar otro código sin soltar la selección" }] : []),
    { teclas: ["Enter"], accion: "Abrir la lista de códigos" },
    { teclas: ["Supr"], accion: "Quitar el código" },
    { teclas: ["Esc"], accion: "Soltar la selección" },
    deshacer,
  ];
}

/** ¿La tecla `?` llega desde un sitio donde se está escribiendo? Ahí es un carácter, no el atajo. */
function escribiendo(destino: EventTarget | null): boolean {
  if (!(destino instanceof HTMLElement)) return false;
  return destino.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(destino.tagName) || destino.closest("[role=dialog]") !== null;
}

/**
 * El botón "Atajos" de la pregunta que se codifica y su panel. La tecla `?` lo abre desde cualquier punto
 * de la pestaña menos un campo de texto; Esc lo cierra.
 */
export function AtajosDeCodificar({ vista, permiteVarios }: { vista: VistaDeAtajos; permiteVarios: boolean }) {
  const boton = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    function alTeclear(evento: KeyboardEvent) {
      if (evento.key !== "?" || evento.metaKey || evento.ctrlKey || evento.altKey || escribiendo(evento.target)) return;
      evento.preventDefault();
      boton.current?.click();
    }
    // En captura: la ayuda general de la app también escucha ? en window y decide al terminar su propio
    // listener; esta tiene que marcar la tecla como atendida antes.
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, []);

  const atajos = atajosDeCodificar(vista, permiteVarios);
  return (
    <Popover
      align="end"
      maxWidth={340}
      className="pulso-cc-atajos-panel"
      ariaLabel="Atajos de teclado"
      trigger={(
        <PulsoButton
          // El popover solo encadena una ref de función: con un objeto, el botón no llegaría a la tecla ?.
          ref={(nodo) => {
            boton.current = nodo;
          }}
          variant="ghost" size="sm" className="pulso-cc-atajos" aria-keyshortcuts="?" title="Atajos (?)">
          <Keyboard size={14} aria-hidden="true" />
          <span className="pulso-cc-accion-texto">Atajos</span>
        </PulsoButton>
      )}
    >
      <p className="pulso-cc-atajos-titulo">{vista === "tabla" ? "Atajos de la tabla" : "Atajos de las tarjetas"}</p>
      <dl className="pulso-cc-atajos-lista">
        {atajos.map((atajo) => (
          <div key={atajo.accion} className="pulso-cc-atajo">
            <dt>
              {atajo.teclas.map((t) => (
                <kbd key={t}>{t}</kbd>
              ))}
            </dt>
            <dd>{atajo.accion}</dd>
          </div>
        ))}
      </dl>
    </Popover>
  );
}

/**
 * Las teclas de la lista en una frase, para el lector de pantalla (`aria-describedby` de las filas). A la
 * vista están en el panel "Atajos".
 */
export function AyudaDeTeclas({ id, permiteVarios }: { id: string; permiteVarios: boolean }) {
  return (
    <p id={id} className="pulso-sr-only">
      {atajosDeCodificar("tarjetas", permiteVarios)
        .map((a) => `${a.teclas.join(" y ")}: ${a.accion}`)
        .join(". ")}
      .
    </p>
  );
}
