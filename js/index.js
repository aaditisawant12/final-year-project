// Page switch animation
function showPage(id) {
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Loader animation remove after page loads
window.onload = () => {
  setTimeout(() => {
    document.getElementById("loader").style.display = "none";
  }, 900);
};

// RUMOR DETECTOR API
async function detectRumor() {
  const text = document.getElementById("textInput").value;
  const resultBox = document.getElementById("result-box");
  const badge = document.getElementById("badge");
  const rumorType = document.getElementById("rumor-type");
  const reason = document.getElementById("reason");

  badge.innerHTML = "⏳ Analyzing AI…";
  resultBox.style.display = "block";

  try {
    const response = await fetch("http://localhost:3000/detect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    const data = await response.json();
    let emoji, color, label;

    // Rumor Detection UI
    if (data.isRumor === true) {
      emoji = "🛑";
      color = "bg-red-600";
      label = "Rumor Detected";
    } else if (data.isRumor === false) {
      emoji = "🟢";
      color = "bg-green-600";
      label = "Not a Rumor";
    } else {
      emoji = "⚠️";
      color = "bg-yellow-500";
      label = "Uncertain / Needs Verification";
    }

    badge.innerHTML = `<span class="px-4 py-2 rounded text-white ${color}">${emoji} ${label}</span>`;
    rumorType.innerHTML = `<strong>Confidence:</strong> ${data.confidence || "N/A"}`;
    reason.innerHTML = `<strong>Reason:</strong> ${data.reason || "N/A"}`;

  } catch (error) {
    badge.innerHTML = `<span class="px-4 py-2 rounded text-white bg-red-600">❌ Error processing text</span>`;
  }
}
