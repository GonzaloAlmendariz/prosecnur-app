import type { AccionDeSeleccion } from "../../../../../components/seleccion/accionesModelo";
import { copiarCodigos } from "../../../core/copiarCodigos";
import { marcadoDe, rondaDe, useMarcadosDeSupervisionStore } from "./marcadosDeSupervision";

/** Lo que se puede hacer con varios casos a la vez. Un caso que ya salió en una ronda no se vuelve a enviar. */
export function useAccionesDeSupervision(elegidos: readonly string[]): AccionDeSeleccion[] {
  const marcados = useMarcadosDeSupervisionStore((s) => s.marcados);
  const supervisados = useMarcadosDeSupervisionStore((s) => s.supervisados);
  const marcarVarios = useMarcadosDeSupervisionStore((s) => s.marcarVarios);
  const quitarVarios = useMarcadosDeSupervisionStore((s) => s.quitarVarios);
  const enLista = elegidos.filter((codigo) => marcadoDe(marcados, codigo));
  const porEnviar = elegidos.filter((codigo) => !marcadoDe(marcados, codigo) && rondaDe(supervisados, codigo) == null);
  return [
    { id: "enviar", rotulo: "Enviar a supervisión", aplica: porEnviar.length, sinonimos: ["marcar", "supervisar"], ejecutar: () => marcarVarios(porEnviar) },
    { id: "copiar", rotulo: "Copiar los códigos", aplica: elegidos.length, sinonimos: ["portapapeles"], ejecutar: () => copiarCodigos(elegidos) },
    { id: "quitar", rotulo: "Quitar de la supervisión", aplica: enLista.length, sinonimos: ["desmarcar"], peligro: true, ejecutar: () => quitarVarios(enLista) },
  ];
}
