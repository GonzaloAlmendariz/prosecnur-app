/**
 * Filtro fijo de la página (ampliación, fila 6): una pregunta y su categoría que el motor aplica a todos los bloques
 * de la página antes de calcular (`.tablero_filtro_pagina_de` en `dashboard_tablero_resolver.R`). Se elige con las
 * preguntas de la base de la página; las que harían pasar a un bloque del tope de dos preguntas entre filtros y
 * segmento salen apagadas con su causa.
 */

import { useMemo } from "react";
import { PulsoField } from "../../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../../components/PulsoSelect";
import { FileText } from "../../../../../../vendor/lucide-react";
import { useCapas, useFuenteDeBase } from "../../../estado/useBases";
import { baseActivaDe, useTableroStore } from "../../../estado/useTableroStore";
import { baseDePagina } from "../../../modelo/bases";
import type { Pagina, Tablero } from "../../../modelo/tipos";
import type { OpcionDePregunta } from "../../controles/modeloSelector";
import { SelectorDePregunta } from "../../controles/SelectorDePregunta";
import { filtrarPagina } from "../accionesInspector";
import { Casilla } from "../Casilla";
import { opciones } from "../Estantes";
import { conEscalasConfirmadas, preguntasConCategorias } from "../modeloInspector";
import { filtroDePaginaPosible } from "./modeloFiltros";
import { escalasDeAnalitica } from "../../../modelo/operaciones";

const SIN = "__sin";
const OPCION_SIN_FILTRO: OpcionDePregunta = { valor: SIN, rotulo: "Sin filtro" };

export function FiltroDeLaPagina({ tablero, pagina }: { tablero: Tablero; pagina: Pagina }) {
  const activa = useTableroStore(baseActivaDe);
  const base = baseDePagina(tablero, pagina, activa);
  const fuente = useFuenteDeBase(base);
  const capas = useCapas(tablero, base);
  const variables = useMemo(() => conEscalasConfirmadas(fuente?.variables ?? [], escalasDeAnalitica(fuente)), [fuente]);
  const candidatas = preguntasConCategorias(variables).filter((v) => !capas.excluidas.includes(v.variable));
  const deFiltro = opciones(candidatas, capas.rotulos, (v) => filtroDePaginaPosible(pagina, v));
  const filtro = pagina.filtro;
  const variable = filtro ? variables.find((v) => v.variable === filtro.variable) : undefined;
  const elegida = filtro ? deFiltro.find((o) => o.valor === filtro.variable) : undefined;
  const categoria = filtro ? (variable?.categorias.find((k) => k.codigo === filtro.codigo)?.etiqueta ?? filtro.codigo) : null;
  const elegir = (v: string) => {
    if (v === SIN) return filtrarPagina(pagina.id, null);
    const primera = variables.find((x) => x.variable === v)?.categorias[0]?.codigo;
    if (primera !== undefined) filtrarPagina(pagina.id, { variable: v, codigo: primera });
  };
  return (
    <Casilla
      icono={FileText}
      nombre="Filtro de la página"
      valor={filtro ? `${elegida?.rotulo ?? filtro.variable}: ${categoria}` : null}
      titulo={elegida?.enunciado}
      vacio="Sin filtro"
      causa={fuente && !candidatas.length ? "La base de la página no tiene preguntas para filtrar." : null}
      accion={(
        <SelectorDePregunta boton={filtro ? "Cambiar" : "Elegir"} ariaLabel="Filtro de la página" valor={filtro?.variable ?? SIN} opciones={[OPCION_SIN_FILTRO, ...deFiltro]} alElegir={elegir} />
      )}
      soltar={{ opciones: deFiltro, alSoltar: elegir }}
    >
      {filtro && variable ? (
        <PulsoField label="Categoría" hint="Todos los bloques de la página muestran solo esta categoría.">
          <PulsoSelect
            size="sm"
            value={filtro.codigo}
            options={variable.categorias.map((k) => ({ value: k.codigo, label: k.etiqueta ?? k.codigo }))}
            onValueChange={(codigo) => filtrarPagina(pagina.id, { variable: filtro.variable, codigo })}
          />
        </PulsoField>
      ) : null}
    </Casilla>
  );
}
