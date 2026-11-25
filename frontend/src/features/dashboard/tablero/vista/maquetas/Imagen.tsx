/**
 * Imagen con texto: una imagen del proyecto (un logo de la identidad) a la izquierda y
 * el titular con su texto a la derecha (prototipo aprobado, `MAQ.imagen`;
 * `22-v15-rec-imagen`). Sin imagen, al presentar no se dibuja ningún marcador (W5);
 * en el editor el lugar dice qué falta.
 */

import { Apoyo, Cabecera, Pie, type MaquetaProps } from "./comun";

export function Imagen(p: MaquetaProps) {
  const src = p.paso.imagen ? p.imagenes?.[p.paso.imagen] : undefined;
  const conFigura = Boolean(src) || p.modo === "escenario";
  return (
    <>
      <div className={`tb-lam-cuerpo is-imagen${conFigura ? "" : " sin-imagen"}`}>
        {conFigura ? (
          <figure className="tb-lam-figura" data-parte="1">
            {src ? (
              <img src={src} alt={p.paso.imagen_alt.trim() || p.paso.titular.trim() || "Imagen de la escena"} />
            ) : (
              <span className="tb-lam-sin-imagen">
                <b>Sin imagen</b>
                <small>Elige una en el panel de la escena</small>
              </span>
            )}
          </figure>
        ) : null}
        <div className="tb-lam-lado is-imagen">
          <Cabecera p={p} />
          <Apoyo texto={p.paso.apoyo} parte={2} />
        </div>
      </div>
      <Pie p={p} />
    </>
  );
}
