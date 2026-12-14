// Contact form: posts in place, falls back to email if the service is not connected or fails.
export function initForm() {
  const form = document.querySelector<HTMLFormElement>('[data-form]');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = form.querySelector('.form__status')!;
    const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const key = (form.querySelector('[name=access_key]') as HTMLInputElement).value;
    if (!key || key === 'WEB3FORMS_KEY') { status.textContent = 'The form is not connected yet. Please email me directly.'; return; }
    status.textContent = 'Sending…'; btn.disabled = true;
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error();
      form.reset(); status.textContent = 'Thank you. Your message is on its way to me.';
    } catch { status.textContent = 'That did not send. Please email me directly.'; }
    finally { btn.disabled = false; }
  });
}
