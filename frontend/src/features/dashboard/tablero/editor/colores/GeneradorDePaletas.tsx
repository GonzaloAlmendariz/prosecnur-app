/**
 * Generador de Colores por lista (prototipo, `zonaGenerador`): cuatro paletas que salen de un color base y, si se
 * carga una imagen, las que salen de sus colores dominantes. La imagen se lee en el equipo, reducida a 64 por 64
 * píxeles, y no se guarda en ninguna parte.
 */

import { useRef, useState } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { ImagePlus } from "../../../../../vendor/lucide-react";
import { opcionesEnRampa, SECUENCIA, type ColorDeDatos, type ListaDeOpciones } from "../../modelo/paletas";
import { CampoDeColor } from "./CampoDeColor";
import { coloresDominantes, paletasDesdeColor, paletasDesdeImagen, type PaletaGenerada } from "./colorimetria";
import { pintura } from "./presentacion";
import { TarjetaDePaleta } from "./TarjetaDePaleta";
import { useColoresStore } from "./useColoresStore";

/** Colores dominantes de un archivo de imagen, leído en una miniatura. */
async function dominantesDelArchivo(archivo: File): Promise<string[]> {
  const imagen = await createImageBitmap(archivo);
  const lado = 64;
  const lienzo = document.createElement("canvas");
  lienzo.width = lado;
  lienzo.height = lado;
  const g = lienzo.getContext("2d");
  if (!g) return [];
  g.drawImage(imagen, 0, 0, lado, lado);
  imagen.close();
  return coloresDominantes(g.getImageData(0, 0, lado, lado).data);
}

type Props = {
  lista: ListaDeOpciones;
  colores: Record<string, ColorDeDatos>;
  aplicar: (muestras: (k: number) => readonly string[]) => void;
};

export function GeneradorDePaletas({ lista, colores, aplicar }: Props) {
  const { vista, base, imagen, ponerBase, ponerImagen } = useColoresStore();
  const archivo = useRef<HTMLInputElement>(null);
  const [sinColores, setSinColores] = useState(false);
  const enRampa = opcionesEnRampa(lista);
  const k = enRampa.length;
  const color = base ?? colores[enRampa[0]?.codigo ?? ""]?.hex.slice(0, 7) ?? SECUENCIA[4].hex;
  const tarjetas = (paletas: readonly PaletaGenerada[]) =>
    paletas.map((p) => {
      const muestras = p.muestras(k);
      return (
        <TarjetaDePaleta
          key={p.id}
          nombre={p.nombre}
          colores={muestras}
          pinturas={muestras.map((c) => pintura(c, vista))}
          ordenada={p.ordenada}
          alAplicar={() => aplicar(p.muestras)}
        />
      );
    });
  const deImagen = paletasDesdeImagen(imagen);
  return (
    <>
      <div className="tablero-colores-base">
        <span className="tablero-colores-campo-rot">Color base</span>
        <CampoDeColor valor={color} alCambiar={ponerBase} etiqueta="Color base" />
        <PulsoButton variant="secondary" size="sm" onClick={() => archivo.current?.click()}>
          <ImagePlus size={14} aria-hidden="true" />
          Cargar imagen
        </PulsoButton>
        <input
          ref={archivo}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            void dominantesDelArchivo(f).then((d) => {
              setSinColores(d.length === 0);
              ponerImagen(d);
            }, () => setSinColores(true));
          }}
        />
      </div>
      <ul className="tablero-colores-tarjetas" data-qa-geometry-group="tablero/colores/generadas" data-qa-geometry-contract="equal">
        {tarjetas(paletasDesdeColor(color))}
      </ul>
      {sinColores ? <p className="tablero-colores-nota" role="status">La imagen solo tiene blanco, negro o transparencia.</p> : null}
      {deImagen.length ? (
        <>
          <h4 className="tablero-colores-rotulo">Desde la imagen</h4>
          <ul className="tablero-colores-tarjetas" data-qa-geometry-group="tablero/colores/imagen" data-qa-geometry-contract="equal">
            {tarjetas(deImagen)}
          </ul>
        </>
      ) : null}
    </>
  );
}
