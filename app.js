const $ = (selector) => document.querySelector(selector);
let selectedVictims = null;
let selectedSeverity = null;
let incidentStart = null;
let timerInterval = null;
let queuedReports = JSON.parse(localStorage.getItem("lifeSafeQueue") || "[]");
let rescuePoints = Number(localStorage.getItem("lifeSafeRewards") || "250");

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function switchView(view) {
  document.querySelectorAll(".view").forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
  const target = $(`#${view}View`);
  const nav = document.querySelector(`[data-view="${view}"]`);
  if (target) target.classList.add("active");
  if (nav) nav.classList.add("active");
  const titles = {
    dashboard: ["EMERGENCY RESPONSE", "Command dashboard"],
    incident: ["INCIDENT INTAKE", "Scene assessment"],
    routing: ["PM-RAHAT ROUTING", "Trauma centre routing"],
    handoff: ["PATIENT TRANSFER", "Pre-arrival handoff"]
  };
  if (titles[view]) {
    $("#pageEyebrow").textContent = titles[view][0];
    $("#pageTitle").textContent = titles[view][1];
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

function updateNetworkStatus() {
  const online = navigator.onLine;
  $("#networkStatus").textContent = online ? "Online · Sync ready" : "Offline ready";
  $(".network-dot").style.background = online ? "#4da87a" : "#d19a3c";
  if (online && queuedReports.length) syncQueue();
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);

function syncQueue() {
  queuedReports = [];
  localStorage.setItem("lifeSafeQueue", "[]");
  $("#queueText").textContent = "0 queued";
  showToast("Queued reports synced");
}

function formatCoordinates(position) {
  return `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
}

function captureLocation(callback) {
  if (!navigator.geolocation) {
    callback("GPS unavailable");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => callback(formatCoordinates(position)),
    () => callback("Location permission denied"),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

captureLocation((location) => {
  $("#headerLocation").textContent = location;
  $("#locationText").textContent = location;
  $("#modalLocation").textContent = location;
  $("#packetLocation").textContent = location;
});

function startTimer() {
  if (timerInterval) clearInterval(timerInterval);
  incidentStart = Date.now();
  timerInterval = setInterval(() => {
    const elapsedSeconds = Math.floor((Date.now() - incidentStart) / 1000);
    const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const seconds = String(elapsedSeconds % 60).padStart(2, "0");
    $("#elapsedTime").textContent = `${minutes}:${seconds}`;
  }, 1000);
}

function sendSmsFallback() {
  const id = $("#incidentId").textContent;
  const location = $("#modalLocation").textContent;
  const message = `LIFESAFE INCIDENT ${id}: accident at ${location}. Victims: ${selectedVictims || "unknown"}, severity: ${selectedSeverity || "unknown"}.`;
  window.location.href = `sms:112?body=${encodeURIComponent(message)}`;
  showToast("Opening SMS fallback");
}

$("#smsFallback").addEventListener("click", sendSmsFallback);

async function notifyResponse(message) {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") await Notification.requestPermission();
  if (Notification.permission === "granted") {
    new Notification("LifeSafe Tap", { body: message });
  }
}

function updateAuthCountdown() {
  const started = sessionStorage.getItem("lifeSafeAuthStart");
  const start = started ? Number(started) : Date.now();
  if (!started) sessionStorage.setItem("lifeSafeAuthStart", String(start));
  const remaining = Math.max(0, 24 * 60 * 60 * 1000 - (Date.now() - start));
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  $("#authHours").textContent = String(hours).padStart(2, "0");
  $("#authHours").title = `${hours}h ${minutes}m remaining`;
}

setInterval(updateAuthCountdown, 60000);
updateAuthCountdown();

$("#oneTapButton").addEventListener("click", () => {
  const id = `LS-${Date.now().toString().slice(-6)}`;
  const now = new Date();
  const timestamp = now.toISOString();
  sessionStorage.setItem("lifeSafeLastIncident", JSON.stringify({ id, timestamp }));
  startTimer();
  $("#modalId").textContent = id;
  $("#incidentId").textContent = id;
  $("#modalTime").textContent = now.toLocaleString([], { dateStyle:"medium", timeStyle:"medium" });
  $("#reportedAt").textContent = now.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" });
  $("#routingStep").classList.add("complete");
  $("#handoffStep").classList.remove("complete");
  captureLocation((location) => {
    $("#headerLocation").textContent = location;
    $("#locationText").textContent = location;
    $("#modalLocation").textContent = location;
    $("#packetLocation").textContent = location;
  });
  $("#incidentModal").classList.add("open");
});

$("#modalClose").addEventListener("click", () => $("#incidentModal").classList.remove("open"));
$("#openAssessment").addEventListener("click", () => {
  $("#incidentModal").classList.remove("open");
  switchView("incident");
});

document.querySelectorAll("#quickAssessment [data-victims]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#quickAssessment [data-victims]").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedVictims = button.dataset.victims;
  });
});

document.querySelectorAll("#quickAssessment [data-severity]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#quickAssessment [data-severity]").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedSeverity = button.dataset.severity;
  });
});

document.querySelectorAll("#victimChoices button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#victimChoices button").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedVictims = button.dataset.value;
  });
});

document.querySelectorAll("#severityChoices button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#severityChoices button").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    selectedSeverity = button.dataset.value;
  });
});

$("#createRecord").addEventListener("click", () => {
  if (!selectedVictims || !selectedSeverity) {
    showToast("Select victim count and severity");
    return;
  }
  $("#victimCount").textContent = selectedVictims;
  $("#severityLabel").textContent = selectedSeverity;
  $("#packetVictims").textContent = selectedVictims;
  $("#packetSeverity").textContent = selectedSeverity;
  $("#handoffStep").classList.add("complete");
  $("#handoffStep").querySelector("small").textContent = "Scene details ready";
  const record = {
    id: $("#incidentId").textContent,
    victims: selectedVictims,
    severity: selectedSeverity,
    notes: $("#incidentNotes").value,
    createdAt: new Date().toISOString()
  };
  if (navigator.onLine) {
    showToast("Assistance record created");
  } else {
    queuedReports.push(record);
    localStorage.setItem("lifeSafeQueue", JSON.stringify(queuedReports));
    $("#queueText").textContent = `${queuedReports.length} queued`;
    showToast("Record queued for offline sync");
  }
  rescuePoints += 250;
  localStorage.setItem("lifeSafeRewards", String(rescuePoints));
  $("#rewardText").textContent = `${rescuePoints} points`;
  notifyResponse("Scene assessment recorded. Routing and handoff are ready.");
  switchView("handoff");
});

$("#sendPacket").addEventListener("click", () => {
  $("#packetStatus").textContent = "SENT";
  $("#packetStatus").classList.add("sent");
  $("#authState").textContent = "Handoff transmitted";
  $(".auth-state i").classList.add("sent");
  $("#hospitalAlertStatus").textContent = "Expected arrival sent";
  $("#policeAlertStatus").textContent = "Geo-tagged details sent";
  document.querySelectorAll(".recipient-status i").forEach((indicator) => indicator.classList.add("sent"));
  notifyResponse("Pre-arrival eDAR packet sent to hospital and police.");
  showToast("Pre-arrival handoff packet sent");
});

document.querySelectorAll(".hospital-option").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".hospital-option").forEach((item) => item.classList.remove("selected"));
    button.classList.add("selected");
    const name = button.querySelector("strong").textContent;
    const eta = button.querySelector("b").textContent;
    $("#mapHospitalName").textContent = name;
    $("#hospitalText").textContent = name;
    $("#routeSummary").textContent = `${name} selected by travel time`;
    $("#routeTime").textContent = eta;
    notifyResponse(`${name} selected. Estimated arrival ${eta}.`);
  });
});

$("#rewardText").textContent = `${rescuePoints} points`;
$("#queueText").textContent = `${queuedReports.length} queued`;
updateNetworkStatus();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
