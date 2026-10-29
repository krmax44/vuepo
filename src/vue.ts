import { onUnmounted, ref, type Ref } from 'vue';
import type { GettextFunctions } from './types';
import type { Vuepo } from '.';

export function useGettext(vuepo: Vuepo) {
  const unregisters: Array<() => void> = [];

  function wrap<F extends keyof GettextFunctions>(fn: F) {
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
  }

  onUnmounted(() => {
    unregisters.forEach((unregister) => unregister());
  });

  return {
    gettext: wrap('gettext'),
    ngettext: wrap('ngettext'),
    pgettext: wrap('pgettext'),
    npgettext: wrap('npgettext'),
    setLocale: vuepo.setLocale.bind(vuepo),
    vuepo,
  };
}
