// Initial loader
window.onload = () => {
  setTimeout(() => (document.getElementById('loader').style.display = 'none'), 800);
};

// Switch between signup and login screens
function switchScreen(type) {
  document.getElementById('signupScreen').classList.remove('active');
  document.getElementById('loginScreen').classList.remove('active');
  document.getElementById(type + 'Screen').classList.add('active');
}

// SIGN UP — creates account via backend
async function signup() {
  const username = document.getElementById('suUser').value.trim();
  const password = document.getElementById('suPass').value;
  const msg      = document.getElementById('suMsg');

  if (!username || !password) {
    msg.style.color = '#D9005B';
    msg.textContent = '⚠️ Enter username & password';
    return;
  }

  try {
    const res  = await fetch('/auth/signup', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password }),
    });
    const data = await res.json();

    if (res.ok) {
      msg.style.color = '#00b359';
      msg.textContent = '✔ Account created! Redirecting to login...';
      setTimeout(() => switchScreen('login'), 1000);
    } else {
      msg.style.color = '#D9005B';
      msg.textContent = data.error || 'Signup failed. Try again.';
    }
  } catch {
    msg.style.color = '#D9005B';
    msg.textContent = '❌ Cannot reach server. Is it running?';
  }
}

// LOGIN — validates via backend and stores JWT token
async function login() {
  const username = document.getElementById('lgUser').value.trim();
  const password = document.getElementById('lgPass').value;
  const msg      = document.getElementById('lgMsg');

  if (!username || !password) {
    msg.style.color = '#D9005B';
    msg.textContent = '⚠️ Enter username & password';
    return;
  }

  try {
    const res  = await fetch('/auth/login', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ username, password }),
    });
    const data = await res.json();

    if (res.ok) {
      localStorage.setItem('rs_token', data.token);
      localStorage.setItem('rs_user',  data.username);
      msg.style.color = '#00b359';
      msg.textContent = '✔ Login successful! Redirecting...';
      setTimeout(() => (window.location.href = '/index.html'), 1000);
    } else {
      msg.style.color = '#D9005B';
      msg.textContent = data.error || 'Login failed. Try again.';
    }
  } catch {
    msg.style.color = '#D9005B';
    msg.textContent = '❌ Cannot reach server. Is it running?';
  }
}
