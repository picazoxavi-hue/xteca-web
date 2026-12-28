(() => {
  const form = document.getElementById('partner-form');
  if (!form) return;
  const submit = form.querySelector('.form-submit');
  const status = form.querySelector('.partner-status');
  const show = (message, type = 'info') => {
    status.textContent = message;
    status.dataset.type = type;
    status.hidden = !message;
  };
  const reset = () => {
    try { window.turnstile?.reset('.cf-turnstile'); } catch { /* widget may still be loading */ }
  };
  let verificationNotice = '';
  window.xtecaPartnerError = () => {
    verificationNotice = 'No se ha podido completar la comprobación de seguridad. Recarga la página o escribe a admin@xteca.es.';
    if (!submit.disabled) show(verificationNotice, 'error');
    return true;
  };
  window.xtecaPartnerExpired = () => {
    verificationNotice = 'La verificación de seguridad ha caducado. Complétala de nuevo.';
    if (!submit.disabled) show(verificationNotice, 'error');
  };
  window.xtecaPartnerVerified = () => {
    if (status.textContent === verificationNotice && !submit.disabled) show('');
    verificationNotice = '';
  };
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled || !form.reportValidity()) return;
    const values = new URLSearchParams(new FormData(form));
    if (values.get('_honey')) return;
    const fallback = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    const source = window.XTecaAttribution?.currentSource() || (['instagram', 'linkedin', 'tiktok'].includes(fallback) ? fallback : 'web');
    values.set('utm_source', source);
    if (!values.get('cf-turnstile-response')) {
      show(verificationNotice || 'Completa la verificación de seguridad y vuelve a enviar.', 'error');
      return;
    }
    submit.disabled = true;
    show('Enviando tu solicitud…');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch(form.action, { method: 'POST', body: values, credentials: 'omit', signal: controller.signal });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.ok !== true) {
        const message = response.status === 403 ? 'La verificación ha caducado. Complétala de nuevo.' :
          response.status === 400 ? 'Revisa los datos de contacto y el consentimiento.' :
          response.status === 429 ? 'Se ha alcanzado el límite temporal de solicitudes. Escríbenos a admin@xteca.es.' :
          'No se ha podido confirmar la solicitud. Inténtalo más tarde o escríbenos a admin@xteca.es.';
        show(message, 'error');
        return;
      }
      form.reset();
      show('¡Solicitud recibida! Contactaremos contigo para hablar de las condiciones de colaboración.', 'success');
    } catch {
      show('No se ha podido confirmar la solicitud. Comprueba tu conexión e inténtalo de nuevo.', 'error');
    } finally {
      clearTimeout(timer);
      reset();
      submit.disabled = false;
    }
  });
})();
(() => {
  const button = document.querySelector('#copy-study');
  const link = document.querySelector('#buyer-study');
  const feedback = document.querySelector('#copy-feedback');
  if (!button || !link || !feedback || !navigator.clipboard?.writeText) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link.href);
      feedback.textContent = ' Enlace copiado.';
    } catch {
      feedback.textContent = ' Selecciona y copia el enlace de arriba.';
    }
  });
})();
