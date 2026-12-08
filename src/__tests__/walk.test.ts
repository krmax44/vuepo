import { expect, test } from 'vitest';
import { walk } from '../extract/walk';

// tests taken from zimmerframe
// https://github.com/sveltejs/zimmerframe (MIT licensed)

interface Root {
  type: 'Root';
  children: TestNode[];
  metadata?: any;
}

interface A {
  type: 'A';
  metadata?: any;
}

interface B {
  type: 'B';
}

interface C {
  type: 'C';
}

interface TransformedRoot {
  type: 'TransformedRoot';
  elements: TestNode[];
}

interface TransformedA {
  type: 'TransformedA';
}

interface TransformedB {
  type: 'TransformedB';
}

interface TransformedC {
  type: 'TransformedC';
}

type TestNode = Root | A | B | C | TransformedRoot | TransformedA | TransformedB | TransformedC;

test('traverses a tree', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  const state = {
    visited: [] as string[],
    depth: 0,
  };

  walk<TestNode, typeof state>(tree, state, {
    Root: (node, { state, next }) => {
      expect(node.type).toBe('Root');
      state.visited.push(state.depth + 'root');

      next({ ...state, depth: state.depth + 1 });
    },
    A: (node, { state }) => {
      expect(node.type).toBe('A');
      state.visited.push(state.depth + 'a');
    },
    B: (node, { state }) => {
      expect(node.type).toBe('B');
      state.visited.push(state.depth + 'b');
    },
    C: (node, { state }) => {
      expect(node.type).toBe('C');
      state.visited.push(state.depth + 'c');
    },
  });

  expect(state.visited).toEqual(['0root', '1a', '1b', '1c']);
});

test('visits all nodes with _', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  let uid = 1;

  const state = {
    id: uid,
    depth: 0,
  };

  const log: string[] = [];

  walk<TestNode, typeof state>(tree, state, {
    _: (node, { state, next }) => {
      log.push(`${state.depth} ${state.id} enter ${node.type}`);
      next({ ...state, id: ++uid });
      log.push(`${state.depth} ${state.id} leave ${node.type}`);
    },
    Root: (node, { state, next }) => {
      log.push(`${state.depth} ${state.id} visit ${node.type}`);
      next({ ...state, depth: state.depth + 1 });
    },
    A: (node, { state }) => {
      log.push(`${state.depth} ${state.id} visit ${node.type}`);
    },
    B: (node, { state }) => {
      log.push(`${state.depth} ${state.id} visit ${node.type}`);
    },
    C: (node, { state }) => {
      log.push(`${state.depth} ${state.id} visit ${node.type}`);
    },
  });

  expect(log).toEqual([
    '0 1 enter Root',
    '0 2 visit Root',
    '1 2 enter A',
    '1 3 visit A',
    '1 2 leave A',
    '1 2 enter B',
    '1 4 visit B',
    '1 2 leave B',
    '1 2 enter C',
    '1 5 visit C',
    '1 2 leave C',
    '0 1 leave Root',
  ]);
});

test('state is passed to children of specialized visitor when using universal visitor', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  const state = {
    universal: false,
  };

  const log: string[] = [];

  walk<TestNode, typeof state>(tree, state, {
    _(node, { next }) {
      if (node.type === 'Root') {
        next({ universal: true });
      } else {
        next();
      }
    },
    Root(node, { state, visit }) {
      log.push(`visited ${node.type} ${state.universal}`);

      for (const child of node.children) {
        visit(child);
      }
    },
    A(node, { state }) {
      log.push(`visited ${node.type} ${state.universal}`);
    },
    B(node, { state }) {
      log.push(`visited ${node.type} ${state.universal}`);
    },
    C(node, { state }) {
      log.push(`visited ${node.type} ${state.universal}`);
    },
  });

  expect(log).toEqual(['visited Root true', 'visited A true', 'visited B true', 'visited C true']);
});

test('path is pushed and popped correctly using next', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'Root', children: [{ type: 'A' }] }, { type: 'B' }, { type: 'C' }],
  };

  const log: string[] = [];

  function logPath(node: TestNode, path: TestNode[]) {
    log.push(`visited ${node.type} ${JSON.stringify(path.map((n) => n.type))}`);
  }

  walk<TestNode>(
    tree,
    {},
    {
      Root(node, { path, next }) {
        logPath(node, path);
        next();
      },
      A(node, { path }) {
        logPath(node, path);
      },
      B(node, { path }) {
        logPath(node, path);
      },
      C(node, { path }) {
        logPath(node, path);
      },
    },
  );

  expect(log).toEqual([
    'visited Root []',
    'visited Root ["Root"]',
    'visited A ["Root","Root"]',
    'visited B ["Root"]',
    'visited C ["Root"]',
  ]);
});

test('path is pushed and popped correctly using visit', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'Root', children: [{ type: 'A' }] }, { type: 'B' }, { type: 'C' }],
  };

  const log: string[] = [];

  function logPath(node: TestNode, path: TestNode[]) {
    log.push(`visited ${node.type} ${JSON.stringify(path.map((n) => n.type))}`);
  }

  walk<TestNode>(
    tree,
    {},
    {
      Root(node, { path, visit }) {
        logPath(node, path);

        for (const child of node.children) {
          if (child.type !== 'C') {
            visit(child);
          }
        }
      },
      A(node, { path }) {
        logPath(node, path);
      },
      B(node, { path }) {
        logPath(node, path);
      },
      C(node, { path }) {
        logPath(node, path);
      },
    },
  );

  expect(log).toEqual([
    'visited Root []',
    'visited Root ["Root"]',
    'visited A ["Root","Root"]',
    'visited B ["Root"]',
  ]);
});

test('transforms a tree', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  let count = 0;

  const transformed = walk<TestNode>(tree, null, {
    Root: (node, { visit }) => ({
      type: 'TransformedRoot',
      elements: node.children.map((child) => visit(child)),
    }),
    A: () => {
      count += 1;
      return { type: 'TransformedA' };
    },
    C: () => {
      count += 1;
      return { type: 'TransformedC' };
    },
  }) as TransformedRoot;

  expect(count).toBe(2);

  // Check that `tree` wasn't mutated.
  expect(tree).toEqual({
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  });

  expect(transformed).toEqual({
    type: 'TransformedRoot',
    elements: [{ type: 'TransformedA' }, { type: 'B' }, { type: 'TransformedC' }],
  });

  // Expect the `B` node to have been preserved.
  expect(transformed.elements[1]).toBe(tree.children[1]);
});

test('respects individual visitors if universal visitor calls next()', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  const transformed = walk<TestNode>(tree, null, {
    _(node, { state, next }) {
      next(state);
    },
    A() {
      return { type: 'TransformedA' };
    },
  });

  expect(transformed).toEqual({
    type: 'Root',
    children: [{ type: 'TransformedA' }, { type: 'B' }, { type: 'C' }],
  });
});

test('returns the result of child transforms when calling next', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  let count = 0;
  let children: Root['children'] | undefined;

  const transformed = walk<TestNode>(tree, null, {
    Root: (node, { next }) => {
      const result = next() as Root;
      children = result.children;
      return node;
    },
    A: () => {
      count += 1;
      return { type: 'TransformedA' };
    },
    C: () => {
      count += 1;
      return { type: 'TransformedC' };
    },
  }) as TestNode;

  expect(count).toBe(2);

  // Check that `tree` wasn't mutated.
  expect(tree).toEqual({
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  });

  expect(transformed).toBe(tree);

  expect(children).toEqual([{ type: 'TransformedA' }, { type: 'B' }, { type: 'TransformedC' }]);
});

test('returns undefined if there are no child transformations', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [{ type: 'A' }, { type: 'B' }, { type: 'C' }],
  };

  let result: Root | undefined;

  const transformed = walk(tree, null, {
    Root: (node, { next }) => {
      result = next() as Root | undefined;
    },
  }) as TestNode;

  expect(transformed).toBe(tree);
  expect(result).toBeUndefined();
});

interface Parent {
  type: 'Parent';
  child: A;
}

type ParentNode = Parent | A | TransformedA;

test('transforms non-array children when using next', () => {
  const tree: ParentNode = {
    type: 'Parent',
    child: { type: 'A' },
  };

  const transformed = walk<ParentNode>(tree, null, {
    Parent(_node, { next }) {
      next();
    },
    A() {
      return { type: 'TransformedA' };
    },
  });

  expect(transformed).toEqual({
    type: 'Parent',
    child: { type: 'TransformedA' },
  });
  expect(tree.child.type).toBe('A');
});

test('leaves non-object array entries untouched', () => {
  const tree = {
    type: 'Root',
    children: [{ type: 'A' }, null, 42],
  } as unknown as TestNode;

  const transformed = walk(tree, null, {
    A() {
      return { type: 'TransformedA' };
    },
  }) as Root;

  expect(transformed.children).toEqual([{ type: 'TransformedA' }, null, 42]);
});

test('keeps non-enumerable properties', () => {
  const tree: TestNode = {
    type: 'Root',
    children: [
      {
        type: 'Root',
        children: [{ type: 'A' }, { type: 'B' }],
      },
      { type: 'B' },
    ],
  };

  Object.defineProperty(tree.children[0], 'metadata', {
    value: { foo: true },
    enumerable: false,
  });

  const transformed = walk<TestNode>(tree, null, {
    A() {
      return { type: 'TransformedA' };
    },
  });

  const { metadata } = (transformed as Root).children[0] as TestNode & {
    metadata: { foo: boolean };
  };

  expect(metadata).toEqual({ foo: true });
});

test('doesnt mutate tree with non-type objects', () => {
  const tree = {
    type: 'Root',
    children: [{ type: 'A', metadata: { foo: true } }, { type: 'B' }],
  };

  const transformed = walk(tree, null, {});

  expect(transformed).toBe(tree);
});
