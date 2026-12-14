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
import { t, type Vuepo } from '.';

const injectionKey = Symbol('vuepo-vue') as InjectionKey<Vuepo>;

/**
 * Register Vuepo globally to the app.
 * @example
 * ```js
 * import { vuepo } from '@vuepo/core/vite-client';
 * import { createVuepo } from '@vuepo/core/vue';
 *
 * createApp(App).use(createVuepo, vuepo).mount('#app');
 * ```
 */
export const createVuepo: Plugin<[Vuepo]> = {
  install: (app, vuepo) => {
    app.provide('__vuepo', vuepo);
    app.provide(injectionKey, vuepo);
  },
};

type VuepoFunctions = GettextFunction | 'getMessage';

function translationRef() {
  const r = ref<ReturnType<Vuepo['gettext']>>();
  r.toString = () => String(r.value);
  return r;
}

/**
 * Vue composition utility
 * @param _vuepo Vuepo instance. Uses global instance by default.
 * @example
 * ```ts
 * import { useVuepo } from '@vuepo/core/vue';
 * const { gettext, ngettext, npgettext, pgettext, setLocale, currentLocale, t } = useVuepo();
 * ```
 */
export function useVuepo(_vuepo?: Vuepo) {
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

  const currentLocale = ref<string | undefined>(vuepo.currentLocale?.id);
  const unregisterCurrentLocale = vuepo.on('locale-changed', (locale) => {
    currentLocale.value = locale;
  });
  unregisters.push(unregisterCurrentLocale);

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
    currentLocale,
    vuepo,
    t,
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
 * @experimental
 * @example
 * ```vue
 * <Translate>Hello!</Translate>
 * <Translate message="Hello!" />
 * ```
 */
export const Translate = defineComponent({
  setup(props: TranslateProps, { slots }) {
    const { getMessage, vuepo } = useVuepo();

    const messageId = props.message ?? getSlotText(slots.default);

    if (!messageId) throw new Error('A message ID must be provided via a prop or via a slot.');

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
      const isPlural = vuepo.isPlural(n);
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
  let text = '';
  let i = 0;

  for (const vnode of vnodes) {
    if (vnode.type === Text) {
      const content = vnode.children;
      if (typeof content === 'string') text += content;
    } else {
      text += `{${i++}}`;
    }
  }

  return text.trim();
}

/**
 * For use with Vue Options API.
 * @example
 * ```js
 * export default {
 *   mixins: [translateMixin],
 *   computed: {
 *     greeting() {
 *       return this.gettext`Hello ${this.user}!`
 *     }
 *   }
 * }
 * ```
 */
export const translateMixin: ComponentOptionsMixin = {
  inject: ['__vuepo'],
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
          message.value = this.__vuepo[fn](...args);
        };
        const unregister = this.__vuepo.on('locale-changed', listener);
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

export { t };
