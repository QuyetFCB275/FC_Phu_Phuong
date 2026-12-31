import { $, h, render } from './html.js';
import { reload } from './store.js';

let toastTimer;
export function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3500);
}

export const dialog = $('#dialog');
export function openDialog(title, body, submitText, onSubmit, onDelete) {
  dialog.innerHTML = render(h`<form><h2>${title}</h2>${body}<p class="error" role="alert" hidden></p>
    <div class="actions"><button class="primary">${submitText}</button><button type="button" data-act="close">Huỷ</button>
    ${onDelete && h`<button type="button" class="danger" data-delete>Xoá</button>`}</div></form>`);
  const form = $('form', dialog);
  const run = async (action) => {
    const buttons = form.querySelectorAll('.actions button');
    buttons.forEach((b) => { b.disabled = true; });
    $('.error', form).hidden = true;
    try {
      await action();
      dialog.close();
      await reload();
    } catch (e) {
      $('.error', form).textContent = e.message;
      $('.error', form).hidden = false;
      buttons.forEach((b) => { b.disabled = false; });
    }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); run(() => onSubmit(form)); });
  $('[data-delete]', form)?.addEventListener('click', () => run(onDelete));
  dialog.showModal();
}
