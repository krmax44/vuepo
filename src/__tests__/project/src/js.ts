import { vuepo } from 'vuepo/vite-client';
// @ts-expect-error
import { foo } from 'gtxt-nested-test-project/foo';

await vuepo.setLocale('de');

const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerText = foo();

document.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', async () => {
    await vuepo.setLocale(btn.value);
    app.innerText = foo();
  });
});
