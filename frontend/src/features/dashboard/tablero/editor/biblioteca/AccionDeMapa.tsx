/**
 * Lo que una pregunta territorial ofrece en su tarjeta de la biblioteca: si es la pregunta territorial del estudio,
 * añadir su mapa a la página; si no, ir a Datos, Territorio a armarlo (la deja declarada cuando el estudio no tenía
 * ninguna). Es una acción secundaria de la tarjeta: va por encima del área que añade la pregunta.
 */

import { useInRouterContext, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { TARJETA_SECUNDARIA } from "../../../../../components/TarjetaAccionable";
import { Map as IconoMapa } from "../../../../../vendor/lucide-react";
import { RUTA_DE_TERRITORIO } from "./accionesBiblioteca";

export type AccionDeMapaProps = {
  /** `anadir`: la pregunta ya es la territorial del estudio; `armar`: falta declararla o emparejar sus áreas. */
  accion: "anadir" | "armar";
  /** Rótulo de la pregunta, para el nombre accesible. */
  rotulo: string;
  /** Con `anadir`, añade el mapa a la página; con `armar`, prepara el paso a Datos, Territorio. */
  alElegir: () => void;
};

const CLASE = `${TARJETA_SECUNDARIA} tablero-bib-mapa`;

function Boton({ accion, rotulo, alElegir }: AccionDeMapaProps) {
  const texto = accion === "anadir" ? "Añadir mapa" : "Armar mapa";
  return (
    <PulsoButton variant="secondary" size="sm" nav={accion === "armar"} className={CLASE} aria-label={`${texto} de ${rotulo}`} onClick={alElegir}>
      <IconoMapa size={12} aria-hidden="true" />
      {texto}
    </PulsoButton>
  );
}

function BotonQueNavega({ alElegir, ...resto }: AccionDeMapaProps) {
  const navegar = useNavigate();
  return (
    <Boton
      {...resto}
      alElegir={() => {
        alElegir();
        navegar(RUTA_DE_TERRITORIO);
      }}
    />
  );
}

export function AccionDeMapa(props: AccionDeMapaProps) {
  // Fuera de la app (una prueba que monta la biblioteca sola) no hay a dónde ir: el botón hace solo lo suyo.
  const enRuta = useInRouterContext();
  return props.accion === "armar" && enRuta ? <BotonQueNavega {...props} /> : <Boton {...props} />;
}
