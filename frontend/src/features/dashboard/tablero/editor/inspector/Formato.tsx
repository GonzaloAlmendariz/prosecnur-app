/**
 * Sección "Cifras" del grupo Formato (etapa E3; prototipo,
 * `22-v14-maq-inspector-formato`): decimales, orden, cuántas opciones se
 * muestran, etiquetas de valor y línea de referencia. Escribe en
 * `aspecto.formato` con `modelo/formatoBloque.ts`; nada de esto cambia una
 * cifra, solo cómo se presenta.
 *
 * Cada control aparece solo donde tiene efecto: el orden y las etiquetas en
 * las barras; la referencia donde hay una barra que la puede marcar.
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { PulsoField, PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { conFormato, leerFormato, type EtiquetaDeValor, type FormatoDeBloque, type OrdenDeFilas } from "../../modelo/formatoBloque";
import type { Bloque } from "../../modelo/tipos";
import { useTableroStore } from "../../estado/useTableroStore";
import { parcharBloque, ponerAspecto } from "./accionesInspector";
import { CampoDeNumero } from "./CampoDeNumero";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";

const DECIMALES = [0, 1, 2] as const;
const ORDENES: readonly [OrdenDeFilas, string][] = [
  ["cuestionario", "Cuestionario"],
  ["mayor", "Mayor a menor"],
  ["menor", "Menor a mayor"],
  ["alfabetico", "Alfabético"],
];
const ETIQUETAS: readonly [EtiquetaDeValor, string][] = [
  ["porcentaje", "Porcentaje"],
  ["ambos", "Casos y porcentaje"],
  ["casos", "Casos"],
  ["ninguna", "Sin etiqueta"],
];
/** Etiquetas que nombran casos: solo se ofrecen si el documento manda los casos de cada opción (`mostrar_casos`, sección 11). */
const CON_CASOS: ReadonlySet<EtiquetaDeValor> = new Set<EtiquetaDeValor>(["ambos", "casos"]);

/** Etiquetas de valor que se ofrecen; sin `mostrar_casos`, una etiqueta de casos guardada se lee como porcentaje. */
export function etiquetasOfrecidas(mostrarCasos: boolean, actual: EtiquetaDeValor): { opciones: [EtiquetaDeValor, string][]; valor: EtiquetaDeValor } {
  const opciones = ETIQUETAS.filter(([v]) => mostrarCasos || !CON_CASOS.has(v)).map(([v, l]): [EtiquetaDeValor, string] => [v, l]);
  return { opciones, valor: mostrarCasos || !CON_CASOS.has(actual) ? actual : "porcentaje" };
}

const PRIMERAS = [3, 5, 8, 10, 15];
const TODAS = "todas";

/** Tipos con barras: orden, primeras, etiquetas y referencia tienen efecto. */
export const CON_BARRAS = new Set(["barras", "multiple", "ranking"]);
/** Tipos con decimales que se ven. */
export const CON_DECIMALES = new Set(["cifra", "fila_cifras", "barras", "multiple", "ranking", "dona", "tabla"]);

/** ¿La cifra del bloque es un promedio? Sus umbrales y su referencia van en la unidad de la escala, no en %. */
export function esDePromedio(b: Bloque): boolean {
  return b.consulta?.medida === "promedio" || b.consulta?.medida === "media";
}

/** Escribe un parche del formato en el bloque. */
export function ponerFormato(b: Bloque, parche: Partial<FormatoDeBloque>) {
  parcharBloque(b.id, { aspecto: conFormato(b.aspecto, parche) });
}

const MODOS_DE_CRUCE = [
  ["apiladas", "Apiladas al 100 %"],
  ["agrupadas", "Agrupadas"],
] as const;

export function Formato({ bloque }: { bloque: Bloque }) {
  const mostrarCasos = useTableroStore((s) => s.documento?.mostrar_casos === true);
  const f = leerFormato(bloque.aspecto);
  const etiquetas = etiquetasOfrecidas(mostrarCasos, f.etiquetas);
  if (bloque.tipo === "cruce") {
    const modo = bloque.aspecto.modo_cruce === "agrupadas" ? "agrupadas" : "apiladas";
    return (
      <SeccionDelInspector titulo="Barras" resumen={modo === "agrupadas" ? "Agrupadas" : "Apiladas al 100 %"}>
        <PulsoField label="Forma" group>
          <GlidingRadioGroup
            value={modo}
            options={MODOS_DE_CRUCE}
            getOptionValue={(o) => o[0]}
            onValueChange={(m) => ponerAspecto(bloque, "modo_cruce", m === "apiladas" ? null : m)}
            className="tablero-insp-segmentado is-envolvente"
            aria-label="Forma de las barras"
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
        </PulsoField>
      </SeccionDelInspector>
    );
  }
  const barras = CON_BARRAS.has(bloque.tipo);
  const conReferencia = barras || (bloque.tipo === "cifra" && !esDePromedio(bloque));
  if (!CON_DECIMALES.has(bloque.tipo) && !barras) return null;
  const resumen = `${f.decimales} ${f.decimales === 1 ? "decimal" : "decimales"}`;
  return (
    <SeccionDelInspector titulo="Cifras" resumen={resumen}>
      <PulsoField label="Decimales" group>
        <GlidingRadioGroup
          value={f.decimales}
          options={DECIMALES}
          getOptionValue={(d) => d}
          onValueChange={(d) => ponerFormato(bloque, { decimales: d })}
          className="tablero-insp-segmentado"
          aria-label="Decimales"
        >
          {(d) => <span>{d}</span>}
        </GlidingRadioGroup>
      </PulsoField>
      {barras && bloque.tipo !== "ranking" ? (
        <PulsoField label="Orden" group>
          <GlidingRadioGroup
            value={f.orden}
            options={ORDENES}
            getOptionValue={(o) => o[0]}
            onValueChange={(o) => ponerFormato(bloque, { orden: o })}
            className="tablero-insp-segmentado is-envolvente"
            aria-label="Orden"
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
        </PulsoField>
      ) : null}
      {barras ? (
        <PulsoField label="Opciones que se muestran">
          <PulsoSelect
            size="sm"
            value={f.primeras === null ? (bloque.tipo === "ranking" ? "5" : TODAS) : String(f.primeras)}
            options={[
              ...(bloque.tipo === "ranking" ? [] : [{ value: TODAS, label: "Todas" }]),
              ...PRIMERAS.map((n) => ({ value: String(n), label: `Las primeras ${n}` })),
            ]}
            onValueChange={(v) => ponerFormato(bloque, { primeras: v === TODAS ? null : Number(v) })}
          />
        </PulsoField>
      ) : null}
      {barras ? (
        <PulsoField label="Etiquetas de valor">
          <PulsoSelect
            size="sm"
            value={etiquetas.valor}
            options={etiquetas.opciones.map(([value, label]) => ({ value, label }))}
            onValueChange={(v) => ponerFormato(bloque, { etiquetas: v as EtiquetaDeValor })}
          />
        </PulsoField>
      ) : null}
      {conReferencia ? (
        <>
          <PulsoSwitch
            size="sm"
            label="Línea de referencia"
            description={f.referencia ? undefined : "Una meta o un estándar que el lector compara con cada barra."}
            checked={f.referencia !== null}
            onCheckedChange={(si) => ponerFormato(bloque, { referencia: si ? { valor: 0.5, rotulo: "" } : null })}
          />
          {f.referencia ? (
            <PulsoFieldRow geometryGroup={`tablero/inspector/referencia/${bloque.id}`}>
              <CampoDeNumero
                rotulo="Valor"
                unidad="%"
                valor={f.referencia.valor * 100}
                alCambiar={(v) => ponerFormato(bloque, { referencia: { valor: Math.max(0, Math.min(100, v ?? 50)) / 100, rotulo: f.referencia?.rotulo ?? "" } })}
              />
              <CampoDeTexto
                rotulo="Nombre"
                valor={f.referencia.rotulo}
                partida="la meta"
                alCambiar={(t) => ponerFormato(bloque, { referencia: { valor: f.referencia?.valor ?? 0.5, rotulo: t.trim() } })}
              />
            </PulsoFieldRow>
          ) : null}
        </>
      ) : null}
    </SeccionDelInspector>
  );
}
