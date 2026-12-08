// =============================================================================
// logic/index.ts — barrel del módulo de lógica
// =============================================================================
// Punto único de importación para el AST de expresiones ODK. Cualquier
// componente del editor (builder guiado, canvas, validador) debería
// hacer:
//
//   import { parseExpression, serializeExpression } from "../logic";
//
// y nunca tocar los archivos internos directamente.
// =============================================================================

export type { CompareOp, Expr, LogicalOp } from "./ast";
export {
  and,
  call,
  compare,
  current,
  equalsExpr,
  lit,
  not,
  or,
  raw,
  ref,
} from "./ast";

export { parseExpression, parseExpressionLectura, parseExpressionStrict } from "./parse";
export type { RelevanceResult, SimAnswerValue, SimAnswers } from "./evaluate";
export {
  evaluateExpr,
  evaluateRelevance,
  UnsupportedExpressionError,
} from "./evaluate";
export { serializeExpression } from "./serialize";
export {
  collectCalls,
  collectRefs,
  exprStats,
  isSimpleExpression,
  mapExpr,
  renameRef,
  walk,
} from "./inspect";

export type { LogicCatalog, LogicGroup, LogicScope, LogicVariable } from "./builderTypes";
export type { CondicionHeredada, Repeticion } from "./repeticiones";
export { alcanceConVuelta, condicionesHeredadas, enriquecerAlcance, etiquetaDeGrupo, gruposDeEstructura, repeticionesDe, textoSeRepite } from "./repeticiones";
export type { PredicateKind } from "./operators";
export {
  defaultPredicate,
  predicateKey,
  predicatesForType,
} from "./operators";
export {
  buildDefaultCondition,
  variablePropuesta,
  variablesNombradas,
  defaultLiteralForPredicate,
  valueForPredicateTransition,
} from "./defaultCondition";
export type { FlatCondition, FlatConstraint, LogicTree } from "./conditionAdapter";
export {
  detectMultiSelected,
  expandCondition,
  expandConstraint,
  expandMultiSelected,
  VUELTA,
  treeToExpr,
  tryBuildLogicTree,
  tryFlattenCondition,
  tryFlattenConstraint,
} from "./conditionAdapter";
