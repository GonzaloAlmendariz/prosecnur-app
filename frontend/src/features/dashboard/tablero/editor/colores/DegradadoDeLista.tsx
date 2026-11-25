/**
 * Degradado de Colores por lista (prototipo, `zonaDegradado`): una rampa entre el color de inicio y el de fin, con un
 * punto medio opcional, repartida en tantos pasos como puntos tiene la escala. Parte de los colores que la lista ya
 * tiene. Solo para escalas: una lista sin orden no tiene un sentido que recorrer.
 */

import type { CSSProperties } from "react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { ArrowLeftRight, Palette } from "../../../../../vendor/lucide-react";
import { opcionesEnRampa, type ColorDeDatos, type ListaDeOpciones } from "../../modelo/paletas";
import { CampoDeColor } from "./CampoDeColor";
import { interpolar, pasosDelDegradado, rampa, type Degradado } from "./colorimetria";
import { degradadoDePartida, pintura } from "./presentacion";
import { useColoresStore } from "./useColoresStore";

type Props = {
  lista: ListaDeOpciones;
  colores: Record<string, ColorDeDatos>;
  aplicar: (muestras: (k: number) => readonly string[]) => void;
};

export function DegradadoDeLista({ lista, colores, aplicar }: Props) {
  const { vista, degradado, ponerDegradado } = useColoresStore();
  if (!lista.escala) {
    return (
      <EstadoVacio
        icono={<Palette size={18} />}
        titulo="Lista sin orden"
        descripcion="El degradado es para escalas. Una lista se confirma como escala en Datos."
      />
    );
  }
  const enRampa = opcionesEnRampa(lista);
  const k = enRampa.length;
  const d: Degradado = degradado && degradado.lista === lista.lista ? degradado : degradadoDePartida(enRampa.map((o) => colores[o.codigo]));
  const poner = (cambio: Partial<Degradado>) => ponerDegradado({ ...d, ...cambio, lista: lista.lista });
  const barra = rampa(d.medio ? [d.desde, d.medio, d.hasta] : [d.desde, d.hasta], 24).map((c) => pintura(c, vista));
  const pasos = pasosDelDegradado(d, k);
  return (
    <div className="tablero-colores-degradado">
      <span className="tablero-colores-barra" style={{ background: `linear-gradient(to right, ${barra.join(", ")})` } as CSSProperties} aria-hidden="true" />
      <div className="tablero-colores-paradas">
        <span className="tablero-colores-campo-rot">Inicio</span>
        <CampoDeColor valor={d.desde} alCambiar={(desde) => poner({ desde })} etiqueta="Inicio" />
        <span className="tablero-colores-campo-rot">Centro</span>
        <span className="tablero-colores-centro">
          <PulsoSwitch
            size="sm"
            ariaLabel="Punto medio"
            checked={d.medio !== null}
            onCheckedChange={(si) => poner({ medio: si ? interpolar(d.desde, d.hasta, 0.5) : null })}
          />
          {d.medio ? <CampoDeColor valor={d.medio} alCambiar={(medio) => poner({ medio })} etiqueta="Centro" /> : null}
        </span>
        <span className="tablero-colores-campo-rot">Fin</span>
        <CampoDeColor valor={d.hasta} alCambiar={(hasta) => poner({ hasta })} etiqueta="Fin" />
      </div>
      <h4 className="tablero-colores-rotulo">{`${k} ${k === 1 ? "paso" : "pasos"}`}</h4>
      <span className="tablero-colores-franja is-grande is-pasos" aria-hidden="true">
        {pasos.map((c, i) => <i key={`${c}-${i}`} style={{ "--tb-color": pintura(c, vista) } as CSSProperties} />)}
      </span>
      <div className="tablero-colores-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={() => poner({ desde: d.hasta, hasta: d.desde })}>
          <ArrowLeftRight size={14} aria-hidden="true" />
          Invertir
        </PulsoButton>
        <PulsoButton variant="primary" size="sm" onClick={() => aplicar((n) => pasosDelDegradado(d, n))}>
          Aplicar degradado
        </PulsoButton>
      </div>
    </div>
  );
}
