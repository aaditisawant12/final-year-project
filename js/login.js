// Initial Loader
window.onload = () => {
  setTimeout(
    () => (document.getElementById("loader").style.display = "none"),
    800
  );
};

// Switch screens
function switchScreen(type) {
  document.getElementById("signupScreen").classList.remove("active");
  document.getElementById("loginScreen").classList.remove("active");
  document.getElementById(type + "Screen").classList.add("active");
}

// SIGN UP
function signup() {
  const user = document.getElementById("suUser").value.trim();
  const pass = document.getElementById("suPass").value.trim();
  const msg = document.getElementById("suMsg");

  if (!user || !pass) {
    msg.textContent = "⚠️ Enter username & password";
    return;
  }

  localStorage.setItem("hs_user", user);
  localStorage.setItem("hs_pass", pass);

  msg.style.color = "#00ff7b";
  msg.textContent = "✔ Account created! Redirecting to login...";

  setTimeout(() => switchScreen("login"), 900);
}

// LOGIN
function login() {
  const user = document.getElementById("lgUser").value.trim();
  const pass = document.getElementById("lgPass").value.trim();
  const msg = document.getElementById("lgMsg");

  const storedUser = localStorage.getItem("hs_user");
  const storedPass = localStorage.getItem("hs_pass");

  if (user === storedUser && pass === storedPass) {
    msg.style.color = "#00ff7b";
    msg.textContent = "✔ Login successful! Redirecting...";
    setTimeout(() => (window.location.href = "index.html"), 1000);
  } else {
    msg.textContent = "❌ Incorrect username or password";
  }
}
