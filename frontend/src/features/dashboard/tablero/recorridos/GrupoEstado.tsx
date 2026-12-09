/**
 * Grupo Estado del panel de la escena (contrato de escenas, 1.7; prototipo aprobado, `armar.js`, `grupoEstado`):
 * el filtro con que se leen los bloques (solo los filtros que declara el tablero, hasta dos si el tablero permite
 * combinarlos), la opción resaltada en todos los bloques que la tengan y el "comparar por". Una cifra admite dos
 * preguntas entre filtros y comparación: con dos filtros no se compara. Si la escena guarda una tarjeta de diferencias,
 * dice cuál y deja quitarla; su grupo se cambia en Presentar. Si la forma o los grupos guardados de un gráfico
 * comparado ya no se pueden, lo dice: el gráfico se ve con la automática o con los de partida (contrato
 * comparar-guardar-publicar, 2.4).
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { GitCompare, SlidersHorizontal, Split, TriangleAlert } from "../../../../vendor/lucide-react";
import { opcionesDePreguntas, type OpcionDePregunta } from "../editor/controles/modeloSelector";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { Casilla } from "../editor/inspector/Casilla";
import { preguntasConCategorias } from "../editor/inspector/modeloInspector";
import type { UsarTarjetaDeEscena } from "../escenas/fuente";
import { ponerComparar, ponerFiltro, ponerResaltada, quitarDiferencias } from "../modelo/operacionesDeEscenas";
import { POR_EL_TOTAL, resumenDeLaTarjeta, tituloConOtra, type TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import type { Filtro } from "../modelo/tipos";
import { useArmado } from "./armado";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { filtroDeValor, opcionesDeFiltro, valorDeFiltro } from "./modeloDelArmado";
import { avisosDeLoGuardado } from "../vista/fichas/modeloDeForma";

const TOTAL = "__total";
const NINGUNA = "__ninguna";
const SIN = "__sin";
const OPCION_SIN_COMPARAR: OpcionDePregunta = { valor: SIN, rotulo: "Sin comparar" };

const SIN_TARJETA: UsarTarjetaDeEscena = () => null;

/** "De acuerdo por distrito", "De acuerdo y en desacuerdo por sexo", "De acuerdo con el total". */
function textoDeLaTarjeta({ fichas, opcion }: TarjetaParaDibujar): string {
  const otra = fichas.otras.find((o) => o.codigo === fichas.otra)?.etiqueta ?? null;
  return resumenDeLaTarjeta(tituloConOtra(opcion.etiqueta, otra), fichas.elegida === POR_EL_TOTAL, fichas.grupos.find((g) => g.por === fichas.elegida)?.texto ?? null);
}

export function GrupoEstado() {
  const a = useArmado();
  const useTarjeta = a.fuente.useTarjeta ?? SIN_TARJETA;
  const tarjeta = useTarjeta(a.escena);
  const c = useContextoDeRecorridos();
  const e = a.escena;
  if (e.clase !== null) return null;
  const opciones = opcionesDeFiltro(a.tablero, c.datos.categorias, c.rotulo);
  const filtro = e.estado.filtro;
  const ponerEn = (i: 0 | 1, valor: string) => {
    const f = filtroDeValor(valor, opciones);
    const lista: Filtro[] = [...filtro];
    if (f) lista[i] = f;
    else lista.splice(i, 1);
    a.editar((x) => ponerFiltro(x, lista.filter((y, k) => lista.findIndex((z) => z.variable === y.variable) === k)));
  };
  const segundo = a.tablero.cortes.cruzar_dos && filtro.length > 0 && !e.estado.comparar;
  const resaltables = new Map<string, string>();
  for (const x of a.resuelta.entradas) for (const o of a.anclas.get(x.clave) ?? []) if (!resaltables.has(o.codigo)) resaltables.set(o.codigo, o.rotulo);
  if (e.estado.resaltada && !resaltables.has(e.estado.resaltada)) resaltables.set(e.estado.resaltada, "Opción que ya no está");
  const variables = [...(c.variables?.values() ?? [])];
  const deComparar = opcionesDePreguntas(preguntasConCategorias(variables), c.rotulos ?? {});
  const comparar = e.estado.comparar ? deComparar.find((o) => o.valor === e.estado.comparar) : undefined;
  // Lo guardado en "Ver como" que el gráfico ya no admite: se dibuja la automática o los de partida, y aquí se dice.
  const deLoGuardado = e.estado.comparar ? a.resuelta.entradas.flatMap((x) => avisosDeLoGuardado(x.entrada, a.ofertas[x.clave] ?? null, x.filtro.length > 0)) : [];
  const resumen = [filtro.length ? `${filtro.length} ${filtro.length === 1 ? "filtro" : "filtros"}` : null, comparar ? "comparado" : null, e.estado.diferencias ? "tarjeta" : null].filter(Boolean).join(" y ");
  return (
    <GrupoDelPanel grupo="estado" titulo="Estado" icono={SlidersHorizontal} resumen={resumen || "Total del estudio"}>
      <PulsoField label="Filtro">
        <PulsoSelect
          size="sm"
          value={filtro[0] ? valorDeFiltro(filtro[0]) : TOTAL}
          options={[{ value: TOTAL, label: "Total del estudio" }, ...opciones.map((o) => ({ value: o.valor, label: o.rotulo }))]}
          disabled={!opciones.length}
          onValueChange={(v) => ponerEn(0, v)}
        />
      </PulsoField>
      {segundo ? (
        <PulsoField label="Segundo filtro">
          <PulsoSelect
            size="sm"
            value={filtro[1] ? valorDeFiltro(filtro[1]) : TOTAL}
            options={[{ value: TOTAL, label: "Sin segundo filtro" }, ...opciones.filter((o) => o.filtro.variable !== filtro[0]?.variable).map((o) => ({ value: o.valor, label: o.rotulo }))]}
            onValueChange={(v) => ponerEn(1, v)}
          />
        </PulsoField>
      ) : null}
      <PulsoField label="Opción resaltada">
        <PulsoSelect
          size="sm"
          value={e.estado.resaltada ?? NINGUNA}
          options={[{ value: NINGUNA, label: "Ninguna" }, ...[...resaltables].map(([codigo, rotulo]) => ({ value: codigo, label: rotulo }))]}
          disabled={!resaltables.size}
          onValueChange={(v) => a.editar((x) => ponerResaltada(x, v === NINGUNA ? null : v))}
        />
      </PulsoField>
      <div className="tablero-arm-casillas">
        <Casilla
          icono={Split}
          nombre="Comparar por"
          valor={comparar?.rotulo ?? (e.estado.comparar ? e.estado.comparar : null)}
          titulo={comparar?.enunciado}
          vacio="Sin comparar"
          causa={e.estado.diferencias ? "Para comparar quita la tarjeta de diferencias: una escena muestra una de las dos." : filtro.length > 1 ? "Para comparar quita un filtro: una cifra admite dos preguntas entre filtros y comparación." : null}
          accion={
            <SelectorDePregunta
              boton={e.estado.comparar ? "Cambiar" : "Elegir"}
              ariaLabel="Comparar por"
              valor={e.estado.comparar ?? SIN}
              opciones={[OPCION_SIN_COMPARAR, ...deComparar]}
              alElegir={(v) => a.editar((x) => ponerComparar(x, v === SIN ? null : v))}
            />
          }
        />
        {deLoGuardado.map((texto) => (
          <p key={texto} className="tablero-arm-aviso is-linea" role="status">
            <TriangleAlert size={15} aria-hidden="true" />
            <span>{texto}</span>
          </p>
        ))}
        {e.estado.diferencias ? (
          <Casilla
            icono={GitCompare}
            nombre="Tarjeta de diferencias"
            valor={tarjeta ? textoDeLaTarjeta(tarjeta) : null}
            titulo={tarjeta?.opcion.pregunta}
            vacio="Sin gráfico"
            accion={
              <PulsoButton variant="secondary" size="sm" aria-label="Quitar la tarjeta de diferencias" onClick={() => a.editar(quitarDiferencias)}>
                Quitar
              </PulsoButton>
            }
          />
        ) : null}
      </div>
    </GrupoDelPanel>
  );
}
