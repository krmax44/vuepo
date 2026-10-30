import {
  onUnmounted,
  ref,
  inject,
  defineComponent,
  Text,
  type Ref,
  type InjectionKey,
  type Plugin,
  type SlotsType,
  type Slot,
} from 'vue';
import type { GettextFunction } from './types';
import type { Vuepo } from '.';

const injectionKey = Symbol('vuepo-vue') as InjectionKey<Vuepo>;

export function createGettext(vuepo: Vuepo): Plugin {
  return (app) => app.provide(injectionKey, vuepo);
}

type VuepoFunctions = GettextFunction | 'auto';

export function useGettext(_vuepo?: Vuepo) {
  const vuepo = inject(injectionKey) ?? _vuepo;

  if (!vuepo)
    throw new Error(
      'No vuepo instance was registered or provided. Did you forget to add the plugin to your app?',
    );

  const unregisters: Array<() => void> = [];

  const wrap = <F extends VuepoFunctions>(fn: F) => {
    return (...args: Parameters<Vuepo[F]>): Ref<ReturnType<Vuepo[F]>> => {
      const message = ref();
      const listener = () => {
        // @ts-expect-error for some reason, args is not a tuple type
        message.value = vuepo[fn](...args);
      };
      const unregister = vuepo.on('locale-changed', listener);
      unregisters.push(unregister);

      listener();
      return message;
    };
  };

  onUnmounted(() => {
    unregisters.forEach((unregister) => unregister());
  });

  return {
    gettext: wrap('gettext'),
    ngettext: wrap('ngettext'),
    pgettext: wrap('pgettext'),
    npgettext: wrap('npgettext'),
    auto: wrap('auto'),
    setLocale: vuepo.setLocale.bind(vuepo),
    vuepo,
  };
}

interface TranslateProps {
  message?: string;
  context?: string;
  plural?: string;
  n?: number;
}

export const Translate = defineComponent({
  setup(props: TranslateProps, { slots }) {
    const { auto, vuepo } = useGettext();

    const messageId = props.message ?? getSlotText(slots.default);

    if (!messageId)
      throw new Error(
        'A message ID must be provided via a prop or via a slot.',
      );

    const pluralId = props.plural ?? getSlotText(slots.plural);
    const { n, context } = props;

    const translation = auto({
      messageId,
      pluralId,
      context,
      n,
    });

    if (!translation.value) return () => [];

    return () => {
      const isPlural = n !== undefined && vuepo.currentLocale.plural(n);
      const childNodes = isPlural ? slots.plural?.() : slots.default?.();

      if (!childNodes) translation.value;

      const parts = translation.value?.split(/{\d+}/gm) ?? [];
      const output = [];
      let i = 0;

      for (const node of childNodes) {
        if (node.type === Text) {
          const text = parts[i++];
          if (text) output.push(text);
        } else {
          output.push(node);
        }
      }
      return output;
    };
  },
  slots: Object as SlotsType<{
    default?: {};
    plural?: {};
  }>,
  props: ['message', 'context', 'plural', 'n'],
});

function getSlotText(slot?: Slot) {
  const vnodes = slot?.() ?? [];
  const texts: string[] = [];
  let i = 0;

  for (const vnode of vnodes) {
    if (vnode.type === Text) {
      const content = vnode.children;
      if (typeof content === 'string') texts.push(content.trim());
    } else {
      texts.push(`{${i++}}`);
    }
  }

  return texts.join(' ');
}
