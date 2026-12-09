/**
 * Tarjetas de Datos > Cifras y bases: una por pregunta con sus categorías de base pequeña y una por categoría repetida
 * en muchas preguntas (`basePequena.ts`). La de una categoría repetida muestra las primeras filas y despliega el resto.
 */

import { useState } from "react";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter } from "../../../../vendor/lucide-react";
import type { FilaDeBasePequena, TarjetaDeBasePequena } from "./basePequena";

/** Filas que la tarjeta de una categoría repetida muestra sin desplegar. */
export const PRIMERAS_FILAS = 6;

function EnLaBarra() {
  return (
    <span className="tablero-datos-filtro">
      <Filter size={12} aria-hidden="true" />
      En la barra
    </span>
  );
}

function Fila({ fila, umbral, enLaBarra = false }: { fila: FilaDeBasePequena; umbral: number; enLaBarra?: boolean }) {
  return (
    <li>
      <span className="tablero-datos-categoria-nombre" title={fila.nombre}>
        {fila.nombre}
        {enLaBarra ? <EnLaBarra /> : null}
      </span>
      {/* La barra dibuja los casos de R contra el umbral: llena, la categoría dejaría de ser base pequeña. */}
      <span className="tablero-datos-chica-barra" aria-hidden="true">
        <i style={{ transform: `scaleX(${Math.min(1, fila.n / umbral)})` }} />
      </span>
      <span className="tablero-datos-categoria-casos">{formatoConteoDe(fila.n, "caso")}</span>
    </li>
  );
}

function Tarjeta({ tarjeta, umbral }: { tarjeta: TarjetaDeBasePequena; umbral: number }) {
  const [abierta, setAbierta] = useState(false);
  const deCategoria = tarjeta.tipo === "categoria";
  const filas: (FilaDeBasePequena & { enLaBarra?: boolean })[] = tarjeta.filas;
  const visibles = deCategoria && !abierta ? filas.slice(0, PRIMERAS_FILAS) : filas;
  const resto = tarjeta.filas.length - PRIMERAS_FILAS;
  return (
    <Panel variant="subtle" noPadding className="tablero-datos-chica" aria-label={tarjeta.titulo} data-tipo={tarjeta.tipo}>
      <span className="tablero-datos-chica-pregunta">
        <strong>{tarjeta.titulo}</strong>
        {deCategoria ? <span className="tablero-datos-chica-cuenta">{`en ${formatoConteoDe(tarjeta.filas.length, "pregunta")}`}</span> : null}
        {tarjeta.tipo === "pregunta" && tarjeta.enLaBarra ? <EnLaBarra /> : null}
      </span>
      <ul className="tablero-datos-chica-categorias">
        {visibles.map((f) => (
          <Fila key={f.clave} fila={f} umbral={umbral} enLaBarra={f.enLaBarra === true} />
        ))}
      </ul>
      {deCategoria && resto > 0 ? (
        <PulsoButton variant="link" size="sm" className="tablero-datos-chica-mas" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          {abierta ? "Ver menos" : `Ver las ${formatoConteoDe(tarjeta.filas.length, "pregunta")}`}
        </PulsoButton>
      ) : null}
    </Panel>
  );
}

export function TarjetasDeBasePequena({ tarjetas, umbral }: { tarjetas: readonly TarjetaDeBasePequena[]; umbral: number }) {
  return (
    <ul className="tablero-datos-chicas" aria-label="Categorías con base pequeña" data-qa-geometry-group="tablero/datos/chicas" data-qa-geometry-contract="intrinsic">
      {tarjetas.map((t) => (
        <li key={t.clave}>
          <Tarjeta tarjeta={t} umbral={umbral} />
        </li>
      ))}
    </ul>
  );
}
