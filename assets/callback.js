(() => {
  const values = new URLSearchParams(location.search).getAll('modo');
  if (values.length !== 1 || values[0] !== 'llamada') return;
  const form = document.querySelector('form.lead-form');
  const mode = form?.querySelector('input[value="contacto"][name="modalidad"]');
  const slot = document.getElementById('call-slot');
  const time = document.getElementById('call-time');
  const title = document.querySelector('h1');
  const note = form?.elements.namedItem('mensaje');
  if (!mode || !slot || !time || !title || !note) return;
  const intro = title.nextElementSibling;
  const original = [title.textContent,intro.textContent];
  mode.checked = true;
  note.maxLength = 3920;
  function refresh() {
    title.textContent = mode.checked ? 'Te llamamos' : original[0];
    intro.textContent = mode.checked ? 'Déjanos tus datos y dinos cuándo te viene bien hablar. No necesitas indicar ingresos ni ahorros.' : original[1];
    const timeline = form.elements.namedItem('plazo_proyecto');
    if (timeline) {
      timeline.disabled = mode.checked;
      const label = timeline.closest('label');
      if (label) label.style.display = mode.checked ? 'none' : '';
    }
    const modes = mode.closest('fieldset.lead-modes');
    if (modes) modes.style.display = mode.checked ? 'none' : '';
    slot.hidden = !mode.checked;
    slot.style.display = mode.checked ? '' : 'none';
    time.disabled = !mode.checked;
  }
  form.querySelectorAll('input[name="modalidad"]').forEach(radio => radio.addEventListener('change',refresh));
  window.addEventListener('pageshow',refresh);
  refresh();
  const full = document.createElement('a');
  const target = new URL(location.href);
  target.searchParams.delete('modo');
  full.href = target.href;
  full.textContent = 'Prefiero hacer el estudio completo';
  full.style.cssText = 'display:block;text-align:center;padding:12px;color:#175695;text-decoration:underline';
  form.after(full);
  form.addEventListener('formdata', event => {
    if (!mode.checked) return;
    const prefix = 'Solicitud de llamada.' + (time.value ? ' Preferencia: ' + time.value + '.' : '');
    event.formData.set('mensaje', [prefix,note.value].filter(Boolean).join('\n'));
  });
})();