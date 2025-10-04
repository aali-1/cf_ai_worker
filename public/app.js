const $ = (sel) => document.querySelector(sel);

const state = {
  sessionId: localStorage.getItem("sessionId") || crypto.randomUUID(),
  messages: [],
  sending: false,
};

localStorage.setItem("sessionId", state.sessionId);

const app = $("#app");
app.innerHTML = `
  <div class="container">
    <h1>Cloudflare AI Chat</h1>
    <div class="session">Session: <code>${state.sessionId}</code></div>
    <div id="chat"></div>
    <form id="form">
      <input id="msg" placeholder="Type a message" autocomplete="off" />
      <button id="send" type="submit">Send</button>
    </form>
  </div>
`;

const chatEl = $("#chat");
const form = $("#form");
const msg = $("#msg");
const sendBtn = $("#send");

function render() {
  chatEl.innerHTML = state.messages.map(m => `
    <div class="msg ${m.role}">
      <div class="role">${m.role === "user" ? "You" : "AI"}</div>
      <div class="content">${escapeHtml(m.content)}</div>
    </div>
  `).join("");
  chatEl.scrollTop = chatEl.scrollHeight;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = msg.value.trim();
  if (!text || state.sending) return;
  state.sending = true;
  state.messages.push({ role: "user", content: text });
  render();
  msg.value = "";
  sendBtn.disabled = true;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: text, sessionId: state.sessionId }),
    });
    const data = await res.json();
    if (data.reply) {
      state.messages.push({ role: "assistant", content: data.reply });
    } else {
      state.messages.push({ role: "assistant", content: "Sorry, no reply received." });
    }
  } catch (err) {
    state.messages.push({ role: "assistant", content: "Error: " + (err?.message || err) });
  } finally {
    state.sending = false;
    sendBtn.disabled = false;
    render();
  }
});

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[m]));
}

render();
