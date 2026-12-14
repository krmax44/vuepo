import { vuepo } from '@vuepo/core/vite-client';
// @ts-expect-error
import { foo } from '@vuepo/nested-test-project/foo';

await vuepo.setLocale('de');

const app = document.querySelector<HTMLDivElement>('#app')!;
const name = 'you';
let count = 1;

function render() {
  app.innerHTML = `
    <p id="dependency">${foo()}</p>
    <p id="greeting">${vuepo.gettext`Hello ${name}!`}</p>
    <p id="plural">${vuepo.ngettext('apple', 'apples', count)}</p>
    <p id="context">${vuepo.pgettext('menu', 'Open')}</p>
    <p id="npgettext">${vuepo.npgettext('cart', 'apple', 'apples', count)}</p>
  `;
}

const renderWithCount = (nextCount: number) => {
  count = nextCount;
  render();
};

render();

document.querySelectorAll('button[value]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    await vuepo.setLocale((btn as HTMLButtonElement).value);
    render();
  });
});

document.querySelector('#one')?.addEventListener('click', () => renderWithCount(1));
document.querySelector('#many')?.addEventListener('click', () => renderWithCount(2));
