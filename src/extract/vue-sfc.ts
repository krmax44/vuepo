import type {
  Node,
  AttributeNode,
  DirectiveNode,
  ElementNode,
  SimpleExpressionNode,
  RootNode,
} from '@vue/compiler-core';
import type { CallExpression, TaggedTemplateExpression } from '@babel/types';
import { type GettextFunctions, type GettextCall, type GettextFunction } from '../types';
import { parse } from 'vue/compiler-sfc';
import { walk } from './walk';
import { extractOxc } from './oxc';
import { functionByIdentifierMap, gnomeFormatQuasis, parseCallExpression } from './utils';
import {
  ExtractionError,
  NodeTypes,
  type ExtractionException,
  type ExtractionResult,
} from './types';
export class VueComponentTranslation {
  public messageId: string;
  public pluralId?: string;
  public context?: string;

  pluralNode?: ElementNode;

  constructor(
    public file: string,
    public rootNode: ElementNode,
  ) {
    this.pluralNode = this.findPluralTemplate();
    this.messageId = this.getMessage(rootNode);
    this.context = this.getContext();

    if (this.pluralNode) {
      this.pluralId = this.getMessage(this.pluralNode, 'plural');
    } else {
      this.pluralId = this.getPropMessage(rootNode, 'plural');
    }
  }

  getPropMessage(node: ElementNode, keyword: string) {
    const prop = node.props.find((p) => p.type == NodeTypes.ATTRIBUTE && p.name == keyword) as
      | AttributeNode
      | undefined;

    return prop?.value?.content;
  }

  getMessage(node: ElementNode, keyword = 'message') {
    const propMessage = this.getPropMessage(node, keyword);
    if (propMessage) return propMessage;

    const elements: string[] = [];
    let i = 0;

    for (const child of node.children) {
      if (child === this.pluralNode) continue;

      if (child.type === NodeTypes.TEXT) {
        elements.push(child.content);
      } else {
        elements.push(`{${i++}}`);
      }
    }

    const message = elements.join('');

    return message.trim();
  }

  findPluralTemplate() {
    const checkProp = (prop: AttributeNode | DirectiveNode) =>
      prop.type === NodeTypes.DIRECTIVE &&
      prop.name === 'slot' &&
      (prop.arg as SimpleExpressionNode)?.content == 'plural';

    return this.rootNode.children.find(
      (child) =>
        child.type === NodeTypes.ELEMENT && child.tag === 'template' && child.props.some(checkProp),
    ) as ElementNode | undefined;
  }

  getContext() {
    const prop = this.rootNode.props.find((prop) => prop.name == 'context');
    if (prop?.type === NodeTypes.ATTRIBUTE) {
      return prop.value?.content;
    }
  }

  gettextCall(): GettextCall | undefined {
    const { messageId, pluralId, context } = this;
    if (!messageId) return;

    let method: GettextFunction;
    let args: Array<string | number>;

    if (pluralId && context) {
      method = 'npgettext';
      args = [context, messageId, pluralId, 1];
    } else if (pluralId) {
      method = 'ngettext';
      args = [messageId, pluralId, 1];
    } else if (context) {
      method = 'pgettext';
      args = [context, messageId];
    } else {
      method = 'gettext';
      args = [messageId];
    }

    return {
      file: this.file,
      line: this.rootNode.loc.start.line,
      method,
      args,
    };
  }
}

type Nodes = RootNode | ElementNode | CallExpression | TaggedTemplateExpression | Node;

export function extractVue(
  file: string,
  source: string,
  functions: GettextFunctions,
): ExtractionResult {
  const parsed = parse(source);
  const program = parsed.descriptor.template?.ast;

  const functionByIdentifier = functionByIdentifierMap(functions);

  const gettextCalls: GettextCall[] = [];
  const warnings: ExtractionException[] = [];
  if (!program) {
    warnings.push({ file, line: 1, message: 'Invalid Vue file' });
    return { gettextCalls, warnings };
  }

  const scripts = [parsed.descriptor.script, parsed.descriptor.scriptSetup].filter(
    (s) => s != null,
  );

  for (const script of scripts) {
    const withOffset = '\n'.repeat(script.loc.start.line - 1) + script.content;

    const { warnings, gettextCalls: calls } = extractOxc(file, withOffset, functions);

    gettextCalls.push(...calls);
    warnings.push(...warnings);
  }

  function getLine(path: Nodes[]): number {
    const parent = path[path.length - 1]!;
    return parent.loc!.start.line;
  }

  walk(
    program as Nodes,
    {},
    {
      [NodeTypes.ELEMENT](node: ElementNode, { next }) {
        if (node.tag === 'Translate') {
          const call = new VueComponentTranslation(file, node).gettextCall();

          if (call) {
            gettextCalls.push(call);
          } else {
            warnings.push({
              message:
                '<Translate> was provided with no message. Make sure to not use prop bindings.',
              file,
              line: node.loc.start.line,
            });
          }
        } else {
          next();
        }
      },
      CallExpression(node: CallExpression, { next, path }) {
        const line = getLine(path);

        try {
          const result = parseCallExpression(node, functionByIdentifier, file, line);
          if (result) gettextCalls.push(result);
          else next();
        } catch (error) {
          if (error instanceof ExtractionError) {
            warnings.push(error.toObject());
          } else {
            throw error;
          }
        }
      },
      TaggedTemplateExpression(node: TaggedTemplateExpression, { next, path }) {
        if (
          node.tag.type === 'Identifier' &&
          functionByIdentifier.get(node.tag.name) === 'gettext'
        ) {
          const line = getLine(path);

          gettextCalls.push({
            file,
            line,
            method: 'gettext',
            args: [gnomeFormatQuasis(node.quasi.quasis)],
          });
        } else {
          next();
        }
      },
    },
  );

  return { gettextCalls, warnings };
}
