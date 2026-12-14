import { type GettextCall } from '../types';

export interface ExtractionException {
  message: string;
  file: string;
  line: number;
}

export class ExtractionError extends Error implements ExtractionException {
  constructor(
    public override message: string,
    public file: string,
    public line: number,
  ) {
    super(`${message} at ${file}:${line}`);
  }

  toObject(): ExtractionException {
    const { message, file, line } = this;
    return { message, file, line };
  }
}

export type ExtractionResult = {
  gettextCalls: GettextCall[];
  warnings: ExtractionException[];
};

export type ExtractionIssue = {
  message: string;
  file: string;
  locale: string;
  messageId: string;
  context: string;
};

// extracted from @vue/compiler-core
// tsdown would inline the entire package when importing directly
export enum NodeTypes {
  ROOT = 0,
  ELEMENT = 1,
  TEXT = 2,
  COMMENT = 3,
  SIMPLE_EXPRESSION = 4,
  INTERPOLATION = 5,
  ATTRIBUTE = 6,
  DIRECTIVE = 7,
  COMPOUND_EXPRESSION = 8,
  IF = 9,
  IF_BRANCH = 10,
  FOR = 11,
  TEXT_CALL = 12,
  VNODE_CALL = 13,
  JS_CALL_EXPRESSION = 14,
  JS_OBJECT_EXPRESSION = 15,
  JS_PROPERTY = 16,
  JS_ARRAY_EXPRESSION = 17,
  JS_FUNCTION_EXPRESSION = 18,
  JS_CONDITIONAL_EXPRESSION = 19,
  JS_CACHE_EXPRESSION = 20,
  JS_BLOCK_STATEMENT = 21,
  JS_TEMPLATE_LITERAL = 22,
  JS_IF_STATEMENT = 23,
  JS_ASSIGNMENT_EXPRESSION = 24,
  JS_SEQUENCE_EXPRESSION = 25,
  JS_RETURN_STATEMENT = 26,
}
