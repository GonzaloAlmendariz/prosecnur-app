/**
 * Los bloques de una página en el grupo Encuadre y en "Agregar escena": una fila por bloque, todas a lo ancho y en el
 * orden de lectura de la página, con su interruptor a la izquierda. Antes eran fichas con la proporción de la página: a
 * 280 px sus nombres se partían en tres renglones y cada fila medía distinto. Pulsar una fila enciende o apaga el
 * bloque en la escena; el principal lo dice a la derecha. Cada fila lleva el interruptor del kit, su
 * nombre completo en `title` y en el nombre accesible, y un nombre visible que la distingue de las demás
 * (`nombresDelPlano`).
 */

import { useMemo } from "react";

import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { tituloCompletoDelBloque } from "../bloques/BloqueMarco";
import { CATALOGO } from "../modelo/catalogo";
import type { Pagina, Tablero } from "../modelo/tipos";
import { rotulosDelBloque } from "../modelo/bases";
import { tituloCortoDelBloque } from "./laminasDePartida";
import { bloquesEnOrden, nombresDelPlano } from "./modeloDelArmado";

export type PlanoDePaginaProps = {
  tablero: Tablero;
  pagina: Pagina;
  encendidos: ReadonlySet<string>;
  principal: string | null;
  alElegir: (bloque: string) => void;
};

export function PlanoDePagina({ tablero, pagina, encendidos, principal, alElegir }: PlanoDePaginaProps) {
  const bloques = useMemo(() => bloquesEnOrden(pagina), [pagina]);
  const nombres = useMemo(
    () =>
      nombresDelPlano(
        pagina.bloques.map((b) => {
          const rotulos = rotulosDelBloque(tablero, pagina, b);
          const t = tituloCompletoDelBloque(b, rotulos);
          return { id: b.id, corto: tituloCortoDelBloque({ bloque: b, pagina }, rotulos) || "Bloque", completo: t.completo ?? t.titulo, tipo: CATALOGO[b.tipo].nombre };
        }),
      ),
    [tablero, pagina],
  );
  return (
    <div className="tablero-arm-plano" role="group" aria-label={`Bloques de ${pagina.nombre.trim() || "la página"}`} data-qa-geometry-group="tablero/armado-plano" data-qa-geometry-contract="intrinsic">
      {bloques.map(({ id }) => {
        const nombre = nombres.get(id) ?? { visible: "Bloque", completo: "Bloque" };
        const encendido = encendidos.has(id);
        const esPrincipal = encendido && principal === id && encendidos.size > 1;
        // El nombre completo, precedido del visible cuando este lo distingue (dos bloques de la misma pregunta).
        const largo = nombre.visible === nombre.completo ? nombre.completo : `${nombre.visible}: ${nombre.completo}`;
        const dicho = `${largo}${esPrincipal ? ", principal" : ""}`;
        return (
          <div key={id} className={`tablero-arm-plano-bloque${encendido ? " is-encendido" : ""}`} title={dicho}>
            <PulsoSwitch size="sm" className="tablero-arm-plano-interruptor" checked={encendido} onCheckedChange={() => alElegir(id)} label={nombre.visible} ariaLabel={dicho} />
            {esPrincipal ? (
              <span className="tablero-arm-plano-principal" aria-hidden="true">
                Principal
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
