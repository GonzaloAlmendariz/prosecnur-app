/**
 * Los atajos del lienzo de Diseño, desde su barra (junto al zoom). Son los que
 * resuelve `editor/atajos.ts` más los del bloque elegido (Intro, menú contextual)
 * y la galería de tipos: el teclado ya los atendía, pero nada los decía.
 */
import { Keyboard } from "../../../../../vendor/lucide-react";
import { Popover } from "../../../../../components/Popover";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { esMac, teclaMod } from "../../../../../lib/teclado";
import { ATAJO_DE_TIPOS } from "../galeria/panelDeTipos";
import "./atajosDelLienzo.css";

export type FilaDeAtajo = { teclas: string[]; que: string };

/** Las filas, por grupo. Separado del componente para probarlo sin montar el popover. */
export function filasDeAtajos(mac: boolean = esMac()): Array<{ grupo: string; filas: FilaDeAtajo[] }> {
  const mod = teclaMod(mac);
  return [
    {
      grupo: "Con un bloque elegido",
      filas: [
        { teclas: ["←", "→", "↑", "↓"], que: "Mover una casilla" },
        { teclas: ["⇧", "flechas"], que: "Cambiar el tamaño" },
        { teclas: ["↵"], que: "Editar el título" },
        { teclas: [ATAJO_DE_TIPOS], que: "Cambiar el tipo de gráfico" },
        { teclas: [mod, "D"], que: "Duplicar" },
        { teclas: [mac ? "⌫" : "Supr"], que: "Borrar" },
        { teclas: ["Esc"], que: "Soltar la selección" },
      ],
    },
    {
      grupo: "Selección",
      filas: [
        { teclas: ["⇧", "clic"], que: "Sumar o quitar un bloque" },
        { teclas: ["arrastrar"], que: "Elegir varios: un marco desde el fondo del lienzo" },
      ],
    },
    {
      grupo: "En todo el lienzo",
      filas: [
        { teclas: [mod, "Z"], que: "Deshacer" },
        { teclas: mac ? [mod, "⇧", "Z"] : [mod, "Y"], que: "Rehacer" },
      ],
    },
  ];
}

export function AtajosDelLienzo() {
  const grupos = filasDeAtajos();
  return (
    <Popover
      align="end"
      maxWidth={320}
      ariaLabel="Atajos del lienzo"
      className="tablero-atajos"
      trigger={(
        <PulsoButton variant="icon" size="sm" aria-label="Atajos del lienzo" title="Atajos del lienzo">
          <Keyboard size={15} aria-hidden="true" />
        </PulsoButton>
      )}
    >
      <p className="tablero-atajos-titulo">Atajos del lienzo</p>
      {grupos.map((g) => (
        <section key={g.grupo} className="tablero-atajos-grupo" aria-label={g.grupo}>
          <p className="tablero-atajos-grupo-nombre">{g.grupo}</p>
          <dl className="tablero-atajos-lista">
            {g.filas.map((f) => (
              <div key={f.que}>
                <dt>
                  {f.teclas.map((t, i) => (/^[a-z]/.test(t)
                    ? <span key={`${t}-${i}`} className="tablero-atajos-gesto">{t}</span>
                    : <kbd key={`${t}-${i}`}>{t}</kbd>))}
                </dt>
                <dd>{f.que}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Popover>
  );
}
