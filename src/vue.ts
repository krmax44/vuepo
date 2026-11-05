import {
  onUnmounted,
  ref,
  inject,
  defineComponent,
  Text,
  type InjectionKey,
  type Plugin,
  type SlotsType,
  type Slot,
  type ComponentOptionsMixin,
} from 'vue';
import { gettextFunctions, type GettextFunction } from './types';
import type { Vuepo } from '.';

const injectionKey = Symbol('vuepo-vue') as InjectionKey<Vuepo>;

export function createGettext(vuepo: Vuepo): Plugin {
  return (app) => {
    app.provide('vuepo', vuepo);
    app.provide(injectionKey, vuepo);
  };
}

type VuepoFunctions = GettextFunction | 'getMessage';

function translationRef() {
  const r = ref<ReturnType<Vuepo['gettext']>>();
  r.toString = () => r.value?.toString() ?? '';
  return r;
}

export function useGettext(_vuepo?: Vuepo) {
  const vuepo = inject(injectionKey) ?? _vuepo;

  if (!vuepo)
    throw new Error(
      'No vuepo instance was registered or provided. Did you forget to register the plugin?',
    );

  const unregisters: Array<() => void> = [];

  const wrap = <F extends VuepoFunctions>(fn: F) => {
    return (...args: Parameters<Vuepo[F]>) => {
      const message = translationRef();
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

  const gettext = wrap('gettext');

  return {
    gettext,
    _: gettext,
    ngettext: wrap('ngettext'),
    pgettext: wrap('pgettext'),
    npgettext: wrap('npgettext'),
    getMessage: wrap('getMessage'),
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

/**
 * Vue component for translation.
 * @example <Translate>Hello!</Translate>
 * @example <Translate message="Hello!" />
 */
export const Translate = defineComponent({
  setup(props: TranslateProps, { slots }) {
    const { getMessage, vuepo } = useGettext();

    const messageId = props.message ?? getSlotText(slots.default);

    if (!messageId)
      throw new Error(
        'A message ID must be provided via a prop or via a slot.',
      );

    const pluralId = props.plural ?? getSlotText(slots.plural);
    const { n, context } = props;

    const translation = getMessage({
      messageId,
      pluralId,
      context,
      n,
    });

    if (!translation.value) return () => [];

    return () => {
      const isPlural = n !== undefined && vuepo.currentLocale.plural(n);
      const childNodes = isPlural ? slots.plural?.() : slots.default?.();

      if (!childNodes) return translation.value;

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

export const translateMixin: ComponentOptionsMixin = {
  inject: ['vuepo'],
  data() {
    return {
      vuepoUnregisters: [],
    };
  },
  methods: Object.fromEntries(
    gettextFunctions.map((fn) => [
      fn,
      function (this: any, ...args: any) {
        const message = translationRef();
        const listener = () => {
          message.value = this.vuepo[fn](...args);
        };
        const unregister = this.vuepo.on('locale-changed', listener);
        this.vuepoUnregisters.push(unregister);

        listener();
        return message;
      },
    ]),
  ),
  unmounted() {
    this.vuepoUnregisters.forEach((unregister: any) => unregister());
  },
};
