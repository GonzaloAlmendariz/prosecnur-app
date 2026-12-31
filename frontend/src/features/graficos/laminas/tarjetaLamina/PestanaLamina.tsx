// El panel de la lámina (GI4, 19-12): se abre con un clic en el fondo de la lámina. Grupos fijos en el mismo orden que el
// panel del gráfico: Reparto (la composición, la dependencia entre gráficos y la lista de sus gráficos), Textos y Base;
// en las de resumen, además sus ajustes y sus capítulos, con la propuesta del motor. Con cuatro grupos o más, un índice
// pegado salta a cada uno. Al volver al panel o cambiar de lámina se vuelve al último grupo abierto.

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { Slide } from "../../../../api/graficos";
import { CierreHallazgos } from "../cierreHallazgos/CierreHallazgos";
import { CifraAlLado } from "../cifraLateral/CifraAlLado";
import { DependenciaLamina } from "../DependenciaLamina";
import { DependenciaTresLamina } from "../DependenciaTresLamina";
import { AjustesHallazgos } from "../hallazgos/AjustesHallazgos";
import { useLaminasUi } from "../laminasStore";
import type { LaminaEnEstructura } from "../modeloEstructura";
import { AjustesResumenDiferencias } from "../resumenDiferencias/AjustesResumenDiferencias";
import { ListaUnicaLamina, OrdenPublicosCapitulo } from "../OpcionesDePublicos";
import { SeccionComposicion } from "../SeccionComposicion";
import { IndicePlegables } from "../tarjetaGrafico/IndicePlegables";
import { irASeccion } from "../tarjetaGrafico/irASeccion";
import { SeccionLaminaPlegable } from "./SeccionLaminaPlegable";
import { esSeccionLamina, MIN_SECCIONES_INDICE, seccionesDeLamina, seccionLaminaAbierta, SECCIONES_LAMINA } from "./seccionesLamina";
import { TextosLamina, useContenidoLamina } from "./TextosLamina";
import { ConfirmarTextos } from "./ConfirmarTextos";

type Props = {
  slide: Slide;
  lamina: LaminaEnEstructura;
  ranura: number | null;
  /** La lista de los gráficos de la lámina (InspectorLamina): va al final del Reparto. */
  graficos?: ReactNode;
};

export function PestanaLamina({ slide, lamina, ranura, graficos = null }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const abrir = useLaminasUi((s) => s.abrirSeccionLamina);
  const { contenido, especial } = useContenidoLamina(slide.tipo);
  const payload = slide.payload as Record<string, unknown>;
  const conBase = contenido.campos.some((c) => c.name === "base");
  const presentes = useMemo(() => seccionesDeLamina(slide.tipo, especial.ajustes, payload, conBase), [slide.tipo, especial.ajustes, payload, conBase]);
  const titulo = (clave: string) => presentes.find((p) => p.clave === clave)?.titulo ?? "";

  // Al volver a la pestaña o cambiar de lámina se vuelve a la última sección que se abrió, si esta lámina la tiene.
  useEffect(() => {
    const { seccionRecienteLamina, seccionesLamina } = useLaminasUi.getState();
    if (seccionRecienteLamina && seccionRecienteLamina !== SECCIONES_LAMINA[0] && seccionLaminaAbierta(seccionesLamina, seccionRecienteLamina)) {
      irASeccion(raiz.current, seccionRecienteLamina, { enfocar: false, instantaneo: true });
    }
  }, [slide.id]);

  return (
    <div className="pulso-f6-datos" ref={raiz} data-qa-geometry-group="graficos/f6-lamina-secciones" data-qa-geometry-contract="intrinsic">
      {presentes.length >= MIN_SECCIONES_INDICE && (
        <IndicePlegables tarjeta={raiz} entradas={presentes} etiqueta="Secciones de la lámina"
          onAbrir={(c) => { if (esSeccionLamina(c)) abrir(c); }} />
      )}
      <SeccionLaminaPlegable seccion="composicion" titulo={titulo("composicion")}>
        <SeccionComposicion slide={slide} lamina={lamina} ranura={ranura} />
        <OrdenPublicosCapitulo slide={slide} />
        <ListaUnicaLamina slide={slide} />
        <DependenciaLamina slide={slide} />
        <DependenciaTresLamina slide={slide} />
        {/* U13: la cifra al lado y el gráfico con sus grupos bajo cada barra (lamina_cifra_y_grafico.R). */}
        <CifraAlLado slide={slide} />
        {graficos}
      </SeccionLaminaPlegable>
      <SeccionLaminaPlegable seccion="textos" titulo={titulo("textos")}>
        <TextosLamina slide={slide} lamina={lamina} contenido={contenido} especial={especial} />
      </SeccionLaminaPlegable>
      {conBase && (
        <SeccionLaminaPlegable seccion="base" titulo={titulo("base")}>
          <TextosLamina slide={slide} lamina={lamina} contenido={contenido} especial={especial} parte="base" />
        </SeccionLaminaPlegable>
      )}
      {especial.ajustes.length > 0 && (slide.tipo === "p_slide_resumen_diferencias"
        ? <AjustesResumenDiferencias slide={slide} args={especial.ajustes} />
        : slide.tipo === "p_slide_cierre_hallazgos"
          ? <CierreHallazgos slide={slide} args={especial.ajustes} />
          : <AjustesHallazgos slide={slide} args={especial.ajustes} />)}
      <ConfirmarTextos slide={slide} />
    </div>
  );
}
