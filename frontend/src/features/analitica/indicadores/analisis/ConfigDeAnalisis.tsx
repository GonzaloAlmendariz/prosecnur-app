// La configuración de un análisis (prototipo, `anConfig`; columna derecha de
// las capturas 15 a 17): qué indicadores, qué grupos, qué ejes y qué cortes.
// Todo lo elige el analista; nada viene marcado de antemano.

import { useId } from "react";

import type { Indicador } from "../../../../api/indicadores";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { NOMBRE_DE_TIPO } from "../modeloDeIndicadores";
import { Campo } from "../piezasDelConstructor";
import { SegmentadoDeIndicadores } from "../SegmentadoDeIndicadores";
import type { CorteDisponible } from "../useEtiquetasDeLaBase";
import {
  MEDIDAS_DE_CUADRANTE,
  admiteDistribucion,
  conCifraUnica,
  type Analisis,
  type CorteDeEje,
  type GrupoDeCorte,
  type MedidaDeCuadrante,
} from "./modeloDeAnalisis";

type Cambiar = (cambio: (a: Analisis) => Analisis) => void;

/** La lista de indicadores con un interruptor cada uno y su tipo al lado. */
function SelectorDeIndicadores({ rotulo, elegibles, elegidos, onCambio }: {
  rotulo: string;
  elegibles: readonly Indicador[];
  elegidos: readonly string[];
  onCambio: (ids: string[]) => void;
}) {
  const id = useId();
  return (
    <div className="ind-campo" role="group" aria-labelledby={`${id}-rotulo`}>
      <span id={`${id}-rotulo`} className="ind-campo-rotulo">{rotulo}</span>
      {elegibles.length ? (
        <div className="ind-lista-elegible ind-lista-elegible--marco" data-qa-geometry-group="analitica/analisis-indicadores" data-qa-geometry-contract="intrinsic">
          {elegibles.map((i) => (
            <div key={i.id} className="ind-elegible" data-qa-geometry-member data-qa-geometry-group={`analitica/analisis-indicador-${i.id}`} data-qa-geometry-contract="intrinsic">
              <PulsoSwitch
                size="sm"
                checked={elegidos.includes(i.id)}
                ariaLabel={i.nombre}
                label={i.nombre}
                // El orden de los elegidos es el del catálogo, no el de los clics.
                onCheckedChange={(si) => onCambio(elegibles.filter((x) => (x.id === i.id ? si : elegidos.includes(x.id))).map((x) => x.id))}
              />
              <span className="ind-chip-tipo">{NOMBRE_DE_TIPO[i.tipo]}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="ind-tenue">La base no tiene indicadores para este análisis.</p>
      )}
    </div>
  );
}

function SelectorDeCorte({ rotulo, valor, cortes, onCambio }: { rotulo: string; valor: string | null; cortes: readonly CorteDisponible[]; onCambio: (v: string) => void }) {
  return (
    <Campo rotulo={rotulo}>
      {cortes.length ? (
        <PulsoSelect
          size="sm"
          ariaLabel={rotulo}
          value={valor ?? undefined}
          placeholder="Sin elegir"
          onValueChange={onCambio}
          options={cortes.map((c) => ({ value: c.variable, label: c.etiqueta, textValue: c.etiqueta }))}
        />
      ) : (
        <p className="ind-tenue">La base no tiene preguntas de opción única por las que formar grupos.</p>
      )}
    </Campo>
  );
}

function SelectorDeIndicador({ rotulo, valor, elegibles, onCambio }: { rotulo: string; valor: string | null; elegibles: readonly Indicador[]; onCambio: (v: string) => void }) {
  return (
    <Campo rotulo={rotulo}>
      <PulsoSelect
        size="sm"
        ariaLabel={rotulo}
        value={valor ?? undefined}
        placeholder="Sin elegir"
        onValueChange={onCambio}
        options={elegibles.map((i) => ({ value: i.id, label: i.nombre, textValue: i.nombre }))}
      />
    </Campo>
  );
}

function CorteDelEje({ rotulo, corte, onCambio }: { rotulo: string; corte: CorteDeEje; onCambio: (c: CorteDeEje) => void }) {
  return (
    <div className="ind-frase ind-frase--suave">
      <span>Corte</span>
      <SegmentadoDeIndicadores
        etiqueta={`Corte del ${rotulo}`}
        valor={corte.modo}
        opciones={[{ valor: "mediana", rotulo: "Mediana de los puntos" }, { valor: "fijo", rotulo: "Valor fijo" }]}
        onCambio={(modo) => onCambio({ ...corte, modo })}
      />
      {corte.modo === "fijo" ? (
        <PulsoInput size="sm" inputMode="decimal" className="ind-corte-fijo" aria-label={`Valor del corte del ${rotulo}`} value={corte.valor} onChange={(e) => onCambio({ ...corte, valor: e.target.value })} />
      ) : null}
    </div>
  );
}

export function ConfigDeAnalisis({ analisis, inds, cortes, grupos, cambiar, onDuplicar, onQuitar }: {
  analisis: Analisis;
  inds: readonly Indicador[];
  cortes: readonly CorteDisponible[];
  /** Los grupos de la variable elegida en el análisis. */
  grupos: readonly GrupoDeCorte[];
  cambiar: Cambiar;
  onDuplicar: () => void;
  onQuitar: () => void;
}) {
  const unicos = conCifraUnica(inds);
  let cuerpo;
  switch (analisis.tipo) {
    case "cuadrantes": {
      const a = analisis;
      const medida = (eje: "ejeX" | "ejeY", rotulo: string) => (
        <Campo rotulo={rotulo}>
          <PulsoSelect
            size="sm"
            ariaLabel={rotulo}
            value={a[eje]}
            onValueChange={(v) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, [eje]: v as MedidaDeCuadrante } : x))}
            options={MEDIDAS_DE_CUADRANTE.map((m) => ({ value: m.valor, label: m.nombre }))}
          />
        </Campo>
      );
      const usaGrupos = a.puntos === "grupos" || a.ejeX === "diferencia_grupos" || a.ejeY === "diferencia_grupos";
      cuerpo = (
        <>
          <Campo rotulo="Puntos">
            <SegmentadoDeIndicadores
              etiqueta="Puntos"
              valor={a.puntos}
              opciones={[{ valor: "indicadores", rotulo: "Indicadores" }, { valor: "grupos", rotulo: "Grupos" }]}
              onCambio={(puntos) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, puntos } : x))}
            />
          </Campo>
          {a.puntos === "grupos" ? (
            <>
              <SelectorDeCorte rotulo="Un punto por cada grupo de" valor={a.corte} cortes={cortes} onCambio={(corte) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corte } : x))} />
              <SelectorDeIndicador rotulo="Eje horizontal" valor={a.indicadorX} elegibles={unicos} onCambio={(v) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, indicadorX: v } : x))} />
              <CorteDelEje rotulo="eje horizontal" corte={a.corteX} onCambio={(c) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corteX: c } : x))} />
              <SelectorDeIndicador rotulo="Eje vertical" valor={a.indicadorY} elegibles={unicos} onCambio={(v) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, indicadorY: v } : x))} />
              <CorteDelEje rotulo="eje vertical" corte={a.corteY} onCambio={(c) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corteY: c } : x))} />
            </>
          ) : (
            <>
              {medida("ejeX", "Eje horizontal")}
              <CorteDelEje rotulo="eje horizontal" corte={a.corteX} onCambio={(c) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corteX: c } : x))} />
              {medida("ejeY", "Eje vertical")}
              <CorteDelEje rotulo="eje vertical" corte={a.corteY} onCambio={(c) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corteY: c } : x))} />
              {usaGrupos ? <SelectorDeCorte rotulo="Grupos de la diferencia" valor={a.corte} cortes={cortes} onCambio={(corte) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, corte } : x))} /> : null}
              <SelectorDeIndicadores rotulo="Indicadores" elegibles={unicos} elegidos={a.indicadores} onCambio={(indicadores) => cambiar((x) => (x.tipo === "cuadrantes" ? { ...x, indicadores } : x))} />
            </>
          )}
        </>
      );
      break;
    }
    case "brechas": {
      const a = analisis;
      const grupo = (k: "grupoA" | "grupoB", rotulo: string) => (
        <Campo rotulo={rotulo}>
          <PulsoSelect
            size="sm"
            ariaLabel={rotulo}
            value={a[k] ?? undefined}
            placeholder="Sin elegir"
            onValueChange={(v) => cambiar((x) => (x.tipo === "brechas" ? { ...x, [k]: v } : x))}
            options={grupos.map((g) => ({ value: g.codigo, label: g.etiqueta, textValue: g.etiqueta }))}
          />
        </Campo>
      );
      cuerpo = (
        <>
          <Campo rotulo="Comparar">
            <SegmentadoDeIndicadores
              etiqueta="Comparar"
              valor={a.contra}
              opciones={[{ valor: "grupos", rotulo: "Dos grupos" }, { valor: "meta", rotulo: "Meta" }, { valor: "linea_base", rotulo: "Línea de base" }]}
              onCambio={(contra) => cambiar((x) => (x.tipo === "brechas" ? { ...x, contra } : x))}
            />
          </Campo>
          {a.contra === "grupos" ? (
            <>
              <SelectorDeCorte rotulo="Grupos" valor={a.corte} cortes={cortes} onCambio={(corte) => cambiar((x) => (x.tipo === "brechas" ? { ...x, corte, grupoA: null, grupoB: null } : x))} />
              {a.corte ? <div className="ind-dos" data-qa-geometry-group="analitica/analisis-grupos-ab" data-qa-geometry-contract="intrinsic">{grupo("grupoA", "Grupo A")}{grupo("grupoB", "Grupo B")}</div> : null}
            </>
          ) : null}
          <Campo rotulo="Resaltar desde">
            <PulsoInput size="sm" inputMode="decimal" className="ind-corte-fijo" aria-label="Diferencia que se resalta" value={a.umbral} onChange={(e) => {
              const umbral = e.target.value;
              cambiar((x) => (x.tipo === "brechas" ? { ...x, umbral } : x));
            }} />
          </Campo>
          <SelectorDeIndicadores rotulo="Indicadores" elegibles={unicos} elegidos={a.indicadores} onCambio={(indicadores) => cambiar((x) => (x.tipo === "brechas" ? { ...x, indicadores } : x))} />
        </>
      );
      break;
    }
    case "diferencias": {
      const a = analisis;
      cuerpo = (
        <>
          <SelectorDeCorte rotulo="Grupos" valor={a.corte} cortes={cortes} onCambio={(corte) => cambiar((x) => (x.tipo === "diferencias" ? { ...x, corte } : x))} />
          <Campo rotulo="Celdas">
            <SegmentadoDeIndicadores
              etiqueta="Celdas"
              valor={a.mostrar}
              opciones={[{ valor: "valor", rotulo: "Valor del grupo" }, { valor: "diferencia", rotulo: "Diferencia con el total" }]}
              onCambio={(mostrar) => cambiar((x) => (x.tipo === "diferencias" ? { ...x, mostrar } : x))}
            />
          </Campo>
          <SelectorDeIndicadores rotulo="Indicadores" elegibles={unicos} elegidos={a.indicadores} onCambio={(indicadores) => cambiar((x) => (x.tipo === "diferencias" ? { ...x, indicadores } : x))} />
        </>
      );
      break;
    }
    case "distribucion": {
      const a = analisis;
      cuerpo = (
        <>
          <SelectorDeIndicador rotulo="Indicador" valor={a.indicador} elegibles={inds.filter(admiteDistribucion)} onCambio={(v) => cambiar((x) => (x.tipo === "distribucion" ? { ...x, indicador: v } : x))} />
          <SelectorDeCorte rotulo="Grupos" valor={a.corte} cortes={cortes} onCambio={(corte) => cambiar((x) => (x.tipo === "distribucion" ? { ...x, corte } : x))} />
        </>
      );
      break;
    }
  }
  return (
    <div className="ind-config" data-qa-geometry-group="analitica/analisis-config" data-qa-geometry-contract="intrinsic">
      {cuerpo}
      <div className="ind-fila-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={onDuplicar}>Duplicar</PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={onQuitar}>Quitar</PulsoButton>
      </div>
    </div>
  );
}
