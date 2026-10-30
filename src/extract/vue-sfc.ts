import type {
  AttributeNode,
  CallExpression,
  DirectiveNode,
  ElementNode,
  Node,
  SimpleExpressionNode,
} from '@vue/compiler-core';
import {
  NodeTypes,
  ExtractionWarning,
  type GettextFunctions,
  type GettextCall,
  gettextFunctions,
  type GettextFunction,
} from '../types';
import { parse } from 'vue/compiler-sfc';
import { walk } from './walk';
import { serializeString } from '../utils';
import { extractOxc } from './oxc';

export class VueTranslation {
  public messageId!: string;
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
    const prop = node.props.find(
      (p) => p.type == NodeTypes.ATTRIBUTE && p.name == keyword,
    ) as AttributeNode | undefined;

    return prop?.value?.loc.source;
  }

  getMessage(node: ElementNode, keyword = 'message') {
    const propMessage = this.getPropMessage(node, keyword);
    if (propMessage) return propMessage;

    const elements: string[] = [];
    let i = 0;

    for (const child of node.children) {
      if (child === this.pluralNode) continue;

      if (child.type === NodeTypes.TEXT) {
        elements.push(child.content.trim());
      } else {
        elements.push(`{${i++}}`);
      }
    }

    const message = elements.join(' ');

    if (!message) {
      throw new ExtractionWarning(
        '<Translation> was provided with no message. Make sure to not use prop bindings.',
        node.loc,
      );
    }

    return serializeString(message);
  }

  findPluralTemplate() {
    const checkProp = (_prop: AttributeNode | DirectiveNode) => {
      if (_prop.type == NodeTypes.DIRECTIVE) {
        const prop = _prop as DirectiveNode;

        return (
          prop.name === 'slot' &&
          (prop.arg as SimpleExpressionNode)?.content == 'plural'
        );
      }
    };

    return this.rootNode.children.find((child) => {
      if (child.type === NodeTypes.ELEMENT) {
        const el = child as ElementNode;

        if (el.tag == 'template' && el.props.some(checkProp)) {
          return true;
        }
      }
    }) as ElementNode | undefined;
  }

  getContext() {
    const prop = this.rootNode.props.find((prop) => prop.name == 'context');
    if (prop?.type === NodeTypes.ATTRIBUTE) {
      return prop.value?.content;
    }
  }

  gettextCall(): GettextCall {
    const { messageId, pluralId, context } = this;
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

export function extractVue(
  file: string,
  source: string,
  functions: GettextFunctions,
): GettextCall[] {
  const parsed = parse(source);
  const program = parsed.descriptor.template?.ast;

  if (!program) throw Error('Invalid parser result');

  const gettextCalls: GettextCall[] = [];

  const scripts = [
    parsed.descriptor.script,
    parsed.descriptor.scriptSetup,
  ].filter((s) => s != null);

  for (const script of scripts) {
    const withOffset = '\n'.repeat(script.loc.start.line - 1) + script.content;

    gettextCalls.push(...extractOxc(file, withOffset, functions));
  }

  walk(
    program as Node,
    {},
    {
      [NodeTypes.ELEMENT](node: ElementNode, { next }) {
        if (node.tag == 'Translate') {
          gettextCalls.push(new VueTranslation(file, node).gettextCall());
        } else {
          next();
        }
      },
      // TODO: handle gettext function calls in template text interpolation
    },
  );

  return gettextCalls;
}
