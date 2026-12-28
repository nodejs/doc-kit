import type { ExtractedListItem } from './listItem.mjs';

/**
 * Represents a parameter for methods or functions.
 */
export interface Parameter {
  /**
   * The name of the parameter.
   */
  name: string;

  /**
   * Indicates if the parameter is optional.
   */
  optional?: boolean;

  /**
   * The default value for the parameter.
   */
  default?: string;
}

/**
 * Represents a method signature, including its parameters and return type.
 */
export interface MethodSignature {
  /**
   * A list of parameters for the method.
   */
  params: Parameter[];

  /**
   * The return type of the method.
   */
  return?: Parameter;
}

/**
 * A typed list item, as `parseSignature` matches it with a parameter.
 */
export interface ParameterList {
  /**
   * The name of the parameter, or `return`, `extends` or `type`.
   */
  name?: string;

  /**
   * The type of the parameter (E.G. string, boolean).
   */
  type?: string;

  /**
   * The default value.
   */
  default?: string;

  /**
   * The items nested in it.
   */
  options?: ParameterList[];

  /**
   * The item's parts.
   */
  item?: ExtractedListItem;
}
