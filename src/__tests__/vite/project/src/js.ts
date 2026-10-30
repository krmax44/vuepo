// @ts-expect-error
import { vuepo } from 'vuepo:client';
// @ts-expect-error
import { foo } from 'gtxt-nested-test-project/foo';

console.log('client', vuepo);
await vuepo.setLocale('de');

const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerText = foo();

document.querySelectorAll('button').forEach((btn) => {
  btn.addEventListener('click', async () => {
    await vuepo.setLocale(btn.value);
    app.innerText = foo();
  });
});
