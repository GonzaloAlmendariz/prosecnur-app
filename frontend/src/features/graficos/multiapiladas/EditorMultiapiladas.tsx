// Editor de las multiapiladas, dentro del panel del gráfico y con la lámina a la vista. Un gráfico es uno o más bloques;
// en cada uno se decide qué es cada barra y con qué lista. Los cuatro modos del plan se escriben solos (modeloBloques.ts).

import { useEffect, useState } from "react";
import { useSession } from "../../../lib/SessionContext";
import { nBasesPrincipalesDeEstado } from "../../../lib/tablasDependientes";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { Plus } from "../../../vendor/lucide-react";
import { processingBaseScopePresentation } from "../../procesamiento/baseScopeModel";
import { leerTwoBox } from "../laminas/tarjetaGrafico/twoBox";
import { mergeMultiApiladasArgsPatch } from "../multiApiladasExtraBarModel";
import { usePlanStore } from "../store";
import { textoPlano } from "../textoPlano";
import { useVariables } from "../useVariables";
import { ConteoBarrasMultiapiladas } from "./ConteoBarras";
import { EditorBloque } from "./EditorBloque";
import { IndiceDeBloques } from "./IndiceDeBloques";
import { bloqueDeClave } from "../laminas/editorGrafico/clavesDeBarra";
import { useEdicionUi } from "../laminas/editorGrafico/graficoEnEdicion";
import { guardarLectura, olvidarLecturas, recuperarLectura } from "./memoriaLecturas";
import {
  argsConBloques, bloqueParaLista, bloquesDe, bloqueVacio, conTipo, esMultilista, separarPorEscala, tieneContenido, tipoDeBloque,
  type Bloque, type Registro, type TipoBarra,
} from "./modeloBloques";
import { buscar } from "./temasPublicos";
import { conteoBarrasMultiapiladas, cupoBarras, MOTIVO_TOPE } from "./topeBarras";
import { useSugerenciasDeMatriz } from "./useSugerenciasDeMatriz";
import { problemasDeBloque } from "./validarBloques";
import "./multiapiladas.css";

type Props = {
  args: Registro;
  /** Los args completos con el cambio aplicado. */
  onArgs: (args: Registro) => void;
  /** Lámina y ranura: cada bloque recuerda lo que tenía al cambiar de tipo. */
  memoriaKey: string;
};

const GRUPO_CON_VARIOS = "La división por grupos requiere un solo bloque.";
const BLOQUE_CON_GRUPOS = "Un gráfico dividido por grupos lleva un solo bloque.";

export function EditorMultiapiladas({ args, onArgs, memoriaKey }: Props) {
  const { variables, multi, sources, baseActiva, loading } = useVariables();
  const { state } = useSession();
  const presets = usePlanStore((s) => s.presets);
  // La barra que se pulsó en la lámina abre su bloque.
  const pedida = useEdicionUi((s) => s.pedida);
  const [abierto, setAbierto] = useState(() => bloqueDeClave(pedida) ?? 0);
  useEffect(() => { const b = bloqueDeClave(pedida); if (b !== null) setAbierto(b); }, [pedida]);

  const bloques = bloquesDe(args);
  const enLista = esMultilista(args);
  const publicos = sources.map((s) => s.name);
  const conPublicos = multi && publicos.length > 1;
  const matriz = useSugerenciasDeMatriz(conPublicos && bloques.some((b) => tipoDeBloque(b) === "publico"));
  if (loading) return <CargaDeBloque label="Cargando variables del estudio" />;

  const resolver = (ref: string) => (ref ? buscar(variables, ref) : undefined);
  const conteo = conteoBarrasMultiapiladas(args);
  const compartido = processingBaseScopePresentation(state?.estudio_processing_mode, nBasesPrincipalesDeEstado(state)).showSharedReports;
  const sinPublicos = conPublicos ? undefined
    : compartido ? "Un público: disponible en el informe compartido." : "Un público: requiere un estudio con varias bases.";

  const guardar = (patch: Registro) => onArgs(mergeMultiApiladasArgsPatch(args, patch));
  // Editar un bloque de una lista la conserva; solo quitar bloques la devuelve al modo simple.
  const cambiar = (i: number, patch: Registro) => {
    if (!enLista) { guardar(patch); return; }
    guardar({ modo: "multilista", bloques: bloques.map((b, j) => (j === i ? sinNulos(mergeMultiApiladasArgsPatch(b, patch)) : b)) });
  };
  const reemplazar = (siguientes: Bloque[]) => { olvidarLecturas(`${memoriaKey}:`); guardar(argsConBloques(siguientes)); };

  const cambiarTipo = (i: number, tipo: TipoBarra) => {
    const bloque = bloques[i];
    const clave = `${memoriaKey}:${i}`;
    guardarLectura(clave, tipoDeBloque(bloque), bloque);
    const datos = conTipo(bloque, tipo, {
      base: baseActiva ?? publicos[0] ?? null,
      rotulo: (ref) => textoPlano(resolver(ref)?.label ?? ref),
      previo: recuperarLectura(clave, tipo),
    });
    cambiar(i, datos);
  };
  /** Los bloques del gráfico listos para sumar otro: el único toma la columna de Top Two Box que mostraba. */
  const comoLista = (): Bloque[] => enLista ? bloques
    : [bloqueParaLista(args, leerTwoBox("p_barras_multiapiladas", args, presets)?.valor)];
  const agregar = () => { reemplazar([...comoLista(), bloqueVacio()]); setAbierto(bloques.length); };

  const porGrupos = bloques.some((b) => tipoDeBloque(b) === "grupo");
  const motivoAgregar = porGrupos ? BLOQUE_CON_GRUPOS
    : cupoBarras(conteo) < 1 ? MOTIVO_TOPE
      : bloques.some((b) => !tieneContenido(b)) ? "Falta elegir las preguntas del bloque." : null;

  const pie = (
    <>
      <PulsoButton variant="secondary" size="sm" className="pulso-mapi-agregar-bloque" disabled={!!motivoAgregar} title={motivoAgregar ?? undefined} onClick={agregar}>
        <Plus aria-hidden="true" /> Agregar bloque con otra escala
      </PulsoButton>
      {conteo.barras > 0 && <ConteoBarrasMultiapiladas conteo={conteo} />}
      {motivoAgregar && <p className="pulso-mapi-motivo">{motivoAgregar}</p>}
    </>
  );

  const i = Math.min(abierto, bloques.length - 1);
  const bloque = bloques[i];
  const partes = porGrupos ? null : separarPorEscala(bloque, resolver);
  const problemas = bloques.map((b) => problemasDeBloque(b, { resolver, varios: bloques.length > 1 }));
  const conIndice = bloques.length > 1;
  return (
    <div className="pulso-mapi" data-qa="editor-multiapiladas">
      {conIndice && (
        <IndiceDeBloques bloques={bloques} pendientes={problemas.map((p) => p.length > 0)} activo={i} onAbrir={setAbierto}
          onMover={(d) => {
            const siguientes = [...bloques];
            [siguientes[i], siguientes[i + d]] = [siguientes[i + d], siguientes[i]];
            reemplazar(siguientes);
            setAbierto(i + d);
          }}
          onQuitar={() => { reemplazar(bloques.filter((_, j) => j !== i)); setAbierto(Math.max(0, i - 1)); }} />
      )}
      <div className="pulso-mapi-bloque" {...(conIndice ? { role: "group", "aria-label": `Bloque ${i + 1}` } : {})}>
        <EditorBloque
          key={i}
          bloque={bloque} posicion={i} enLista={enLista}
          onTipo={(t) => cambiarTipo(i, t)}
          onCambio={(patch) => cambiar(i, patch)}
          onSeparar={partes ? () => {
            const lista = comoLista();
            reemplazar([...lista.slice(0, i), ...(separarPorEscala(lista[i], resolver) ?? [lista[i]]), ...lista.slice(i + 1)]);
          } : undefined}
          problemas={problemas[i]}
          motivos={{ ...(sinPublicos ? { publico: sinPublicos } : {}), ...(conIndice ? { grupo: GRUPO_CON_VARIOS } : {}) }}
          resolver={resolver} publicos={publicos} variables={variables} matriz={matriz} conteo={conteo} argsGrafico={args} pie={pie}
        />
      </div>
    </div>
  );
}

const sinNulos = (b: Registro): Bloque => Object.fromEntries(Object.entries(b).filter(([, v]) => v !== null && v !== undefined));
