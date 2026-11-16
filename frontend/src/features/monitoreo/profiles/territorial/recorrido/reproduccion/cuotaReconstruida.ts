import type { CasoDeUmpConGps } from "../../../../../../api/monitoreoCasosUmp";
import { rotuloDeCelda } from "../../rotulos";
import { esReemplazo } from "../../avance/exploracionModel";
import type { VariableDeCuota } from "../../avance/faltanteModel";
import { rotuloDeSexo } from "../../avance/fichaUmpModel";
import { cuentaParaLaCuota, grupoDeEdad, type GrupoDeEdad } from "../modeloRecorrido";

/**
 * La cuota por variable al momento de la reproducción: cada celda cuenta los
 * formularios llegados que cuentan y son de la manzana en uso (la otra no
 * suma a la cuota de la UMP). La meta de cada celda no cambia. Con el corte
 * entero no se reconstruye: se muestra la del motor.
 */
export function cuotaReconstruida(
  variables: readonly VariableDeCuota[],
  llegados: readonly CasoDeUmpConGps[],
  grupos: readonly GrupoDeEdad[],
  enUsoReemplazo: boolean,
): VariableDeCuota[] {
  const cuentan = llegados.filter((caso) => cuentaParaLaCuota(caso) && esReemplazo(caso) === enUsoReemplazo);
  return variables.map((variable) => {
    const celdas = variable.celdas.map((celda) => {
      const rotulo = rotuloDeCelda(celda.rotulo || celda.clave);
      const logrado = variable.nombre === "Sexo"
        ? cuentan.filter((caso) => rotuloDeSexo(caso.sexo) === rotulo).length
        : cuentan.filter((caso) => grupos[grupoDeEdad(caso.edad, grupos)]?.rotulo === rotulo).length;
      return { ...celda, logrado, delta: 0, falta: Math.max(0, celda.meta - logrado) };
    });
    return {
      ...variable,
      celdas,
      logrado: celdas.reduce((suma, celda) => suma + celda.logrado, 0),
      falta: celdas.reduce((suma, celda) => suma + celda.falta, 0),
    };
  });
}
