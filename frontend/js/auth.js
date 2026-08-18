// Auth page logic — login & register forms

document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, go to feed
  if (getToken()) {
    window.location.href = '/feed.html';
    return;
  }

  const loginTab = document.getElementById('login-tab');
  const registerTab = document.getElementById('register-tab');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  // Tab switching
  loginTab.addEventListener('click', () => {
    loginTab.classList.add('active');
    registerTab.classList.remove('active');
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
  });

  registerTab.addEventListener('click', () => {
    registerTab.classList.add('active');
    loginTab.classList.remove('active');
    registerForm.style.display = 'block';
    loginForm.style.display = 'none';
  });

  // Login form
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    const identifier = document.getElementById('login-identifier').value.trim();
    const password = document.getElementById('login-password').value;

    clearFormErrors('login-form');
    btn.disabled = true;
    btn.textContent = 'Signing in…';

    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password })
      });
      setAuth(data.token, data.user);
      showToast('Welcome back! 🎉', 'success');
      setTimeout(() => { window.location.href = '/feed.html'; }, 500);
    } catch (err) {
      showFormError('login-error', err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });

  // Register form
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('register-btn');
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    clearFormErrors('register-form');
    btn.disabled = true;
    btn.textContent = 'Creating account…';

    try {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password })
      });
      setAuth(data.token, data.user);
      showToast('Account created! Welcome 🚀', 'success');
      setTimeout(() => { window.location.href = '/feed.html'; }, 500);
    } catch (err) {
      showFormError('register-error', err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Create Account';
    }
  });
});

function showFormError(id, message) {
  const el = document.getElementById(id);
  if (el) { el.textContent = message; el.style.display = 'block'; }
}

function clearFormErrors(formId) {
  document.querySelectorAll(`#${formId} .form-error`).forEach(el => {
    el.style.display = 'none';
  });
}
