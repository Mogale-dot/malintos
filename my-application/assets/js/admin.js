// These routes must be implemented by the server. Never validate admin credentials
// or email verification codes in browser code.
const API = '/api/admin';
const panels = [...document.querySelectorAll('.panel')];
const statusMessage = document.getElementById('status-message');
const query = new URLSearchParams(window.location.search);
let challengeId = null;
const accessToken = query.get('access');
const resetToken = query.get('reset');

function showPanel(panelId) {
  panels.forEach((panel) => { panel.hidden = panel.id !== panelId; });
  statusMessage.hidden = true;
}

function showStatus(message, kind = 'success') {
  statusMessage.textContent = message;
  statusMessage.dataset.kind = kind;
  statusMessage.hidden = false;
}

async function post(path, payload) {
  let response;
  try {
    response = await fetch(`${API}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Cannot reach the admin service. Connect the server before using admin sign in.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'The request could not be completed.');
  return data;
}

function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = busy;
}

document.querySelectorAll('[data-show-panel]').forEach((button) => {
  button.addEventListener('click', () => showPanel(button.dataset.showPanel));
});

document.getElementById('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  setBusy(form, true);
  statusMessage.hidden = true;
  try {
    const data = await post('login', {
      email: form.elements.email.value.trim(),
      password: form.elements.password.value,
      accessToken,
    });
    challengeId = data.challengeId;
    if (!challengeId) throw new Error('The server did not return a verification challenge.');
    document.getElementById('verification-message').textContent = `Enter the verification code sent to ${form.elements.email.value.trim()}.`;
    showPanel('verification-panel');
    showStatus('A verification code has been requested.');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    setBusy(form, false);
  }
});

document.getElementById('verification-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  setBusy(form, true);
  statusMessage.hidden = true;
  try {
    const data = await post('verify-code', {
      challengeId,
      code: form.elements.code.value.trim(),
    });
    window.location.assign(data.redirectUrl || 'dashboard.html?role=admin');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    setBusy(form, false);
  }
});

document.getElementById('resend-code').addEventListener('click', async (event) => {
  event.currentTarget.disabled = true;
  try {
    const data = await post('resend-code', { challengeId });
    challengeId = data.challengeId || challengeId;
    showStatus('A new verification code has been requested.');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    event.currentTarget.disabled = false;
  }
});

document.getElementById('forgot-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  setBusy(form, true);
  statusMessage.hidden = true;
  try {
    await post('forgot-password', { email: form.elements.email.value.trim() });
    showStatus('If an admin account matches that email, a password reset link will be sent.');
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    setBusy(form, false);
  }
});

document.getElementById('reset-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const password = form.elements.password.value;
  if (password !== form.elements.confirmPassword.value) {
    showStatus('The passwords do not match.', 'error');
    return;
  }

  setBusy(form, true);
  statusMessage.hidden = true;
  try {
    await post('reset-password', { token: resetToken, password });
    showPanel('login-panel');
    showStatus('Password updated. You can now sign in.');
    window.history.replaceState({}, '', window.location.pathname);
  } catch (error) {
    showStatus(error.message, 'error');
  } finally {
    setBusy(form, false);
  }
});

if (resetToken) showPanel('reset-panel');
