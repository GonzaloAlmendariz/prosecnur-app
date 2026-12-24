// La vista Análisis de Indicadores (prototipo, `vAnalisis`; capturas 15 a 17):
// a la izquierda los análisis que armó el analista, al centro el resultado del
// elegido y a la derecha su configuración. El elegido vive en la dirección
// (`?panel=analisis-indicadores&foco=<id>`).
//
// Los análisis se guardan en el documento de indicadores, y con él en el
// `.pulso`, poco después de cada cambio (`guardarAnalisis`).

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { Indicador } from "../../../../api/indicadores";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { MesaDePestana } from "../../../../components/procesamiento/MesaDePestana";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { toast } from "../../../../components/toasterStore";
import { ESPERA_DE_GUARDADO_MS } from "../../../../lib/guardadoDeModulos";
import { ScatterChart, SlidersHorizontal } from "../../../../vendor/lucide-react";
import type { EtiquetasDeBase } from "../modeloDeIndicadores";
import { useIndicadoresStore } from "../store";
import type { CorteDisponible } from "../useEtiquetasDeLaBase";
import { ConfigDeAnalisis } from "./ConfigDeAnalisis";
import { guardarAnalisis } from "./guardarAnalisis";
import { GaleriaDeAnalisis } from "./GaleriaDeAnalisis";
import { analisisDuplicado, analisisNuevo, gruposDeCorte, pedidosDe, tipoDisponible, type Analisis, type TipoCreable } from "./modeloDeAnalisis";
import { ResultadoDeAnalisis } from "./ResultadoDeAnalisis";
import { useCifrasDeAnalisis } from "./useCifrasDeAnalisis";
import "./analisis.css";

const SIN_ANALISIS: Analisis[] = [];
const SIN_GUARDADOS: Record<string, unknown>[] = [];
/** Espera tras el último cambio antes de guardar: un nombre que se escribe no se guarda letra por letra. */

export function VistaAnalisis({ base, cabecera, inds, etiquetas, cortes, corteInicial, elegido, onElegir }: {
  base: string;
  cabecera: ReactNode;
  inds: readonly Indicador[];
  etiquetas: EtiquetasDeBase;
  cortes: readonly CorteDisponible[];
  /** La pregunta de grupos con que nace un análisis: la que el estudio usa en Cruces, si hay. */
  corteInicial: string | null;
  elegido: string | null;
  onElegir: (id: string | null) => void;
}) {
  const lista = useIndicadoresStore((s) => s.analisis[base] ?? SIN_ANALISIS);
  // Los ids de todo lo guardado: un análisis nuevo no repite el de uno que la pantalla no muestra.
  const guardados = useIndicadoresStore((s) => (s.lectura.fase === "lista" ? s.lectura.doc.analisis : SIN_GUARDADOS));
  const ocupados = useMemo(() => guardados.map((a) => String(a.id)), [guardados]);
  const agregar = useIndicadoresStore((s) => s.agregarAnalisis);
  const cambiarAnalisis = useIndicadoresStore((s) => s.cambiarAnalisis);
  const quitar = useIndicadoresStore((s) => s.quitarAnalisis);
  const [galeria, setGaleria] = useState(false);

  const porId = useMemo(() => new Map(inds.map((i) => [i.id, i])), [inds]);
  const actual = lista.find((a) => a.id === elegido) ?? null;
  const corteDelActual = actual ? ("corte" in actual ? actual.corte : null) : null;
  const grupos = useMemo(() => gruposDeCorte(corteDelActual, etiquetas), [corteDelActual, etiquetas]);
  const pedidos = useMemo(() => (actual ? pedidosDe(actual, porId) : []), [actual, porId]);
  const { buscar, cargando, errores } = useCifrasDeAnalisis(base, pedidos);

  useEffect(() => {
    const t = window.setTimeout(() => { void guardarAnalisis(base, lista); }, ESPERA_DE_GUARDADO_MS);
    return () => window.clearTimeout(t);
  }, [base, lista]);
  // Al salir de la vista (o cambiar de base) se guarda lo pendiente; si ya está guardado no se escribe.
  const ultimo = useRef({ base, lista });
  ultimo.current = { base, lista };
  useEffect(() => () => { void guardarAnalisis(ultimo.current.base, ultimo.current.lista); }, [base]);

  const crear = (tipo: TipoCreable) => {
    const a = analisisNuevo(tipo, lista, corteInicial, ocupados);
    agregar(base, a);
    setGaleria(false);
    onElegir(a.id);
  };
  const cambiar = (cambio: (a: Analisis) => Analisis) => {
    if (actual) cambiarAnalisis(base, actual.id, cambio);
  };

  const nuevo = (
    <PulsoButton variant="secondary" size="accion" onClick={() => setGaleria(true)}>Nuevo análisis</PulsoButton>
  );

  return (
    <div className="ind-superficie" data-audit-ready={cargando && actual ? false : "analitica-indicadores"}>
      <MesaDePestana grupo="analitica/indicadores-analisis" columnas={3} cabecera={cabecera}>
        <PanelDeMesa zona="analisis-lista" titulo="Análisis" conteo={lista.length} pie={lista.length ? nuevo : undefined}>
          {lista.length ? (
            <ul className="ind-analisis-lista" aria-label="Análisis" data-qa-geometry-group="analitica/analisis-lista" data-qa-geometry-contract="intrinsic">
              {lista.map((a) => (
                <TarjetaAccionable key={a.id} as="li" className="ind-analisis-item" seleccionada={a.id === elegido}>
                  <span className="ind-chip-tipo">{tipoDisponible(a.tipo).nombre}</span>
                  <AccionPrincipal className="ind-tipo-nombre" aria-current={a.id === elegido ? "true" : undefined} onClick={() => onElegir(a.id)}>
                    {a.nombre}
                  </AccionPrincipal>
                </TarjetaAccionable>
              ))}
            </ul>
          ) : (
            // C5 categoría 1: el analista todavía no armó ningún análisis.
            <EstadoVacio tamano="normal" icono={<ScatterChart size={18} />} titulo="Sin análisis" accion={nuevo} />
          )}
        </PanelDeMesa>

        <PanelDeMesa
          zona="analisis-resultado"
          titulo={actual ? (
            <span className="ind-ficha-titulo">
              <small>{tipoDisponible(actual.tipo).nombre}</small>
              <input
                className="ind-nombre-editable"
                aria-label="Nombre del análisis"
                value={actual.nombre}
                maxLength={120}
                onChange={(e) => {
                  const nombre = e.target.value;
                  cambiar((x) => ({ ...x, nombre }));
                }}
              />
            </span>
          ) : "Resultado"}
          etiquetaCuerpo="Resultado del análisis"
          ocupado={cargando && actual !== null}
        >
          <div className="ind-ficha" data-qa-geometry-group="analitica/analisis-resultado" data-qa-geometry-contract="intrinsic">
            {actual ? (
              <ResultadoDeAnalisis analisis={actual} porId={porId} grupos={grupos} buscar={buscar} cargando={cargando} errores={errores} cambiar={cambiar} />
            ) : (
              <EstadoVacio tamano="normal" icono={<ScatterChart size={18} />} titulo="Sin análisis seleccionado" />
            )}
          </div>
        </PanelDeMesa>

        <PanelDeMesa zona="analisis-configuracion" titulo="Configuración" icono={<SlidersHorizontal size={16} aria-hidden="true" />}>
          {actual ? (
            <ConfigDeAnalisis
              analisis={actual}
              inds={inds}
              cortes={cortes}
              grupos={grupos}
              cambiar={cambiar}
              onDuplicar={() => {
                const copia = analisisDuplicado(actual, lista, ocupados);
                agregar(base, copia);
                onElegir(copia.id);
              }}
              onQuitar={() => {
                quitar(base, actual.id);
                onElegir(null);
                toast.info(`"${actual.nombre}" quitado.`);
              }}
            />
          ) : (
            <EstadoVacio tamano="normal" icono={<SlidersHorizontal size={18} />} titulo="Sin análisis seleccionado" />
          )}
        </PanelDeMesa>
      </MesaDePestana>
      <GaleriaDeAnalisis abierta={galeria} onCerrar={() => setGaleria(false)} onCrear={crear} />
    </div>
  );
}
