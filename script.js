const appRoot = document.getElementById("appRoot");
const logoutBtn = document.getElementById("logoutBtn");
const API_BASE = "/api";

const state = {
  currentRole: null,
  activeMenu: null,
  darkMode: false,
  token: localStorage.getItem("gco_token") || null,
  user: JSON.parse(localStorage.getItem("gco_user") || "null"),
  appointments: [],
  notifications: [],
  importProfiles: [],
  users: [],
  adminOverview: null,
  counselorAnalytics: null,
  counselors: []
};

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (_networkError) {
    throw new Error("Cannot reach API. Open the app via http://localhost:3000 (not file://).");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

async function apiUpload(path, formData) {
  const headers = state.token ? { Authorization: `Bearer ${state.token}` } : {};
  const response = await fetch(`${API_BASE}${path}`, { method: "POST", headers, body: formData });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Upload failed");
  return data;
}

function setupLogoDisplay() {
  const logoImg = document.getElementById("schoolLogo");
  const logoFallback = document.getElementById("logoFallback");
  if (!logoImg || !logoFallback) return;

  logoImg.addEventListener("load", () => {
    logoImg.style.display = "block";
    logoFallback.style.display = "none";
  });
  logoImg.addEventListener("error", () => {
    logoImg.style.display = "none";
    logoFallback.style.display = "grid";
  });
}

function setDarkMode(enabled) {
  state.darkMode = enabled;
  document.body.style.background = enabled
    ? "linear-gradient(145deg, #09111f 0%, #10203a 100%)"
    : "linear-gradient(145deg, #f8fbff 0%, #eef4ff 100%)";
  document.querySelectorAll(".panel, .card, .top-bar").forEach((el) => {
    el.style.background = enabled ? "#111827" : "";
    el.style.color = enabled ? "#f3f4f6" : "";
    el.style.borderColor = enabled ? "#1f2937" : "";
  });
}

function getRequiredDomainByRole(role) {
  if (role === "student") return "my.xu.edu.ph";
  if (role === "counselor" || role === "admin") return "xu.edu.ph";
  return "";
}

function isValidUniversityEmailForRole(email, role) {
  const requiredDomain = getRequiredDomainByRole(role);
  return email.trim().toLowerCase().endsWith(`@${requiredDomain}`);
}

function renderRoleSelect() {
  const tpl = document.getElementById("roleSelectTpl").content.cloneNode(true);
  appRoot.innerHTML = "";
  appRoot.appendChild(tpl);
  logoutBtn.classList.add("hidden");

  document.querySelectorAll(".role-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.currentRole = btn.dataset.role;
      renderLogin(state.currentRole);
    });
  });
}

function renderLogin(role) {
  const tpl = document.getElementById("loginTpl").content.cloneNode(true);
  appRoot.innerHTML = "";
  appRoot.appendChild(tpl);
  logoutBtn.classList.add("hidden");

  document.getElementById("loginRoleLabel").textContent =
    role.charAt(0).toUpperCase() + role.slice(1);

  const form = document.getElementById("loginForm");
  const message = document.getElementById("loginMessage");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const rememberInput = document.getElementById("rememberMe");

  const remembered = localStorage.getItem(`remember-${role}`);
  if (remembered) {
    emailInput.value = remembered;
    rememberInput.checked = true;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!isValidUniversityEmailForRole(email, role)) {
      message.textContent = `Invalid domain for ${role}. Use @${getRequiredDomainByRole(role)}.`;
      message.style.color = "#b91c1c";
      return;
    }

    api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, role })
    })
      .then((result) => {
        state.token = result.token;
        state.user = result.user;
        localStorage.setItem("gco_token", result.token);
        localStorage.setItem("gco_user", JSON.stringify(result.user));
        if (rememberInput.checked) localStorage.setItem(`remember-${role}`, email);
        else localStorage.removeItem(`remember-${role}`);
        message.textContent = "Login successful. Redirecting to dashboard...";
        message.classList.add("status-success");
        setTimeout(() => renderDashboard(role), 450);
      })
      .catch((err) => {
        message.textContent = err.message;
        message.style.color = "#b91c1c";
      });
  });

  document.getElementById("backBtn").addEventListener("click", renderRoleSelect);
  document.getElementById("gotoSignupBtn").addEventListener("click", renderSignup);
}

function renderSignup() {
  const tpl = document.getElementById("signupTpl").content.cloneNode(true);
  appRoot.innerHTML = "";
  appRoot.appendChild(tpl);
  logoutBtn.classList.add("hidden");

  const form = document.getElementById("signupForm");
  const message = document.getElementById("signupMessage");

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fullName = document.getElementById("signupFullName").value.trim();
    const role = document.getElementById("signupRole").value;
    const email = document.getElementById("signupEmail").value.trim().toLowerCase();
    const password = document.getElementById("signupPassword").value;

    if (!isValidUniversityEmailForRole(email, role)) {
      message.textContent = `Invalid domain for ${role}. Use @${getRequiredDomainByRole(role)}.`;
      message.style.color = "#b91c1c";
      return;
    }

    api("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ fullName, email, password, role })
    })
      .then((result) => {
        message.textContent = result.message;
        message.className = "feedback status-success";
      })
      .catch((err) => {
        message.textContent = err.message;
        message.style.color = "#b91c1c";
      });
  });

  document.getElementById("signupBackBtn").addEventListener("click", renderRoleSelect);
}

function renderDashboard(role) {
  const tpl = document.getElementById("dashboardTpl").content.cloneNode(true);
  appRoot.innerHTML = "";
  appRoot.appendChild(tpl);
  logoutBtn.classList.remove("hidden");
  logoutBtn.onclick = () => {
    state.currentRole = null;
    state.activeMenu = null;
    state.token = null;
    state.user = null;
    localStorage.removeItem("gco_token");
    localStorage.removeItem("gco_user");
    renderRoleSelect();
  };

  const menusByRole = {
    student: ["Dashboard", "Book Appointment", "Appointment History", "Notifications", "Settings"],
    counselor: ["Dashboard", "Calendar", "Requests", "Availability", "Analytics", "Settings"],
    admin: ["Dashboard", "Users", "Calendars", "Appointments", "Settings"]
  };
  const roleDescriptions = {
    student: "Book, track, and manage your counseling appointments.",
    counselor: "Review requests, manage schedules, and monitor caseloads.",
    admin: "Oversee records, users, and schedules."
  };

  document.getElementById("roleDashboardLabel").textContent =
    `${role.charAt(0).toUpperCase() + role.slice(1)} Dashboard`;
  document.getElementById("roleDashboardLabel").insertAdjacentHTML(
    "afterend",
    `<p class="sidebar-meta">${roleDescriptions[role]}</p>`
  );
  const menuNav = document.getElementById("menuNav");
  if (!state.activeMenu || !menusByRole[role].includes(state.activeMenu)) {
    state.activeMenu = menusByRole[role][0];
  }

  menusByRole[role].forEach((menu) => {
    const btn = document.createElement("button");
    btn.className = `menu-btn ${menu === state.activeMenu ? "active" : ""}`;
    btn.textContent = menu;
    btn.onclick = () => {
      state.activeMenu = menu;
      renderDashboard(role);
    };
    menuNav.appendChild(btn);
  });

  renderViewByRole(role, state.activeMenu).catch((err) => {
    const root = document.getElementById("viewRoot");
    root.innerHTML = `<p class="feedback" style="color:#b91c1c;">${err.message}</p>`;
  });
}

async function renderViewByRole(role, menu) {
  const root = document.getElementById("viewRoot");
  if (!root) return;
  if (role === "student") return renderStudentView(root, menu);
  if (role === "counselor") return renderCounselorView(root, menu);
  if (role === "admin") return renderAdminView(root, menu);
}

async function loadAppointments() {
  state.appointments = await api("/appointments/my");
}

async function loadNotifications() {
  state.notifications = await api("/notifications/my");
}

async function loadCounselors() {
  state.counselors = await api("/utility/counselors");
}

async function renderStudentView(root, menu) {
  if (menu === "Dashboard") {
    await loadAppointments();
    const total = state.appointments.length;
    const upcoming = state.appointments.filter((a) => ["pending", "accepted"].includes(a.status)).length;
    const completed = state.appointments.filter((a) => a.status === "accepted").length;
    const latest = state.appointments.slice(0, 3);
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Student Dashboard</h2>
          <p class="muted">Welcome back, ${state.user?.name || "Student"}. Manage all your counseling requests here.</p>
        </div>
      </div>
      <div class="grid-3">
        <div class="kpi"><strong>${total}</strong>Total bookings</div>
        <div class="kpi"><strong>${upcoming}</strong>Upcoming requests</div>
        <div class="kpi"><strong>${completed}</strong>Handled sessions</div>
      </div>
      <div class="grid-2" style="margin-top:1rem;">
        <div class="info-card">
          <h3>How booking works</h3>
          <p class="muted">Choose a counselor, preferred service, date, and time. Once submitted, your request stays pending until a counselor confirms, declines, or requests rescheduling.</p>
        </div>
        <div class="info-card">
          <h3>Recent activity</h3>
          ${latest.length ? latest.map((a) => `<p>${a.booking_code || a.id}: ${a.counselor_name} on ${a.appointment_date?.slice(0,10) || ""} <span class="pill ${a.status}">${a.status}</span></p>`).join("") : "<p class='muted'>No appointments yet.</p>"}
        </div>
      </div>
    `;
  } else if (menu === "Book Appointment") {
    await loadCounselors();
    if (state.counselors.length === 0) {
      root.innerHTML = `<p class="feedback" style="color:#b91c1c;">No active counselors are available right now. Please contact the office.</p>`;
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    const slotOptions = [
      { value: "07:30", label: "07:30 AM - 08:30 AM" },
      { value: "09:00", label: "09:00 AM - 10:00 AM" },
      { value: "10:30", label: "10:30 AM - 11:30 AM" },
      { value: "13:00", label: "01:00 PM - 02:00 PM" },
      { value: "14:30", label: "02:30 PM - 03:30 PM" }
    ];
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Book Appointment</h2>
          <p class="muted">Office hours: 7:30 AM – 4:30 PM • Lunch: 12:00 PM – 1:00 PM • Session: 1 hour + 30 min grace.</p>
        </div>
      </div>
      <form id="bookForm" class="grid-2">
        <label class="field">
          <span>Counselor</span>
          <select id="bookCounselor" required>
            ${state.counselors.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span>Service Type</span>
          <select id="bookService">
            <option>Personal Counseling</option>
            <option>Academic Advising</option>
            <option>Career Counseling</option>
          </select>
        </label>
        <label class="field">
          <span>Date</span>
          <input type="date" id="bookDate" min="${todayIso}" required />
        </label>
        <label class="field">
          <span>Time Slot</span>
          <select id="bookTime" required>
            ${slotOptions.map((s) => `<option value="${s.value}">${s.label}</option>`).join("")}
          </select>
        </label>
        <label class="field" style="grid-column:1/-1;">
          <span>Reason / Concern</span>
          <textarea id="bookReason"></textarea>
        </label>
        <button class="btn primary" type="submit">Submit Request</button>
        <button class="btn ghost" type="button" id="clearBookForm">Clear</button>
      </form>
      <p id="bookMsg" class="feedback"></p>
    `;
    document.getElementById("bookForm").addEventListener("submit", (e) => {
      e.preventDefault();
      api("/appointments", {
        method: "POST",
        body: JSON.stringify({
          counselorId: Number(document.getElementById("bookCounselor").value),
          serviceType: document.getElementById("bookService").value,
          date: document.getElementById("bookDate").value,
          time: document.getElementById("bookTime").value,
          reason: document.getElementById("bookReason").value.trim()
        })
      })
        .then((result) => {
          const msg = document.getElementById("bookMsg");
          msg.textContent = `Booking ${result.bookingCode} submitted successfully.`;
          msg.className = "feedback status-success";
          document.getElementById("bookForm").reset();
        })
        .catch((err) => {
          const msg = document.getElementById("bookMsg");
          msg.textContent = err.message;
          msg.style.color = "#b91c1c";
        });
    });
    document.getElementById("clearBookForm").onclick = () => document.getElementById("bookForm").reset();
  } else if (menu === "Appointment History") {
    await loadAppointments();
    const myItems = state.appointments;
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Appointment History</h2>
          <p class="muted">Monitor pending, accepted, cancelled, and reschedule requests.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>Counselor</th><th>Date</th><th>Time</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            ${myItems.map((a) => `
              <tr>
                <td>${a.booking_code || a.id}</td>
                <td>${a.counselor_name}</td>
                <td>${a.appointment_date?.slice(0,10) || ""}</td>
                <td>${String(a.appointment_time || "").slice(0,5)}</td>
                <td><span class="pill ${a.status}">${a.status}</span></td>
                <td>
                  <button class="btn ghost" data-cancel="${a.id}">Cancel</button>
                  ${a.status === "accepted" ? `<button class="btn ghost" data-resched="${a.id}">Request Reschedule</button>` : ""}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        api(`/appointments/${btn.dataset.cancel}`, { method: "DELETE" }).then(() => renderStudentView(root, "Appointment History"));
      });
    });
    document.querySelectorAll("[data-resched]").forEach((btn) => {
      btn.addEventListener("click", () => {
        api(`/appointments/${btn.dataset.resched}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "reschedule_requested" })
        }).then(() => renderStudentView(root, "Appointment History"));
      });
    });
  } else if (menu === "Notifications") {
    await loadNotifications();
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Notifications</h2>
          <p class="muted">Confirmation, cancellation, and reschedule notices linked to your appointments.</p>
        </div>
      </div>
      <div class="integration-list">
        ${state.notifications.length ? state.notifications.map((n) => `
          <div class="integration-item">
            <h4>${n.title}</h4>
            <p>${n.message}</p>
            <p class="muted">Created: ${String(n.created_at).slice(0, 10)}${n.is_read ? " • Read" : " • Unread"}</p>
          </div>
        `).join("") : `<div class="integration-item"><h4>No notices yet</h4><p>System-generated notifications will appear after you make a booking.</p></div>`}
      </div>
    `;
  } else if (menu === "Settings") {
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Settings</h2>
          <p class="muted">Manage your account preferences and notification behavior.</p>
        </div>
      </div>
      <div class="switch-row">
        <span>Dark Mode</span>
        <input type="checkbox" id="darkModeToggle" ${state.darkMode ? "checked" : ""} />
      </div>
      <div class="switch-row">
        <span>Email Notifications</span>
        <input type="checkbox" checked />
      </div>
      <div class="switch-row">
        <span>Session Auto Logout (30 mins)</span>
        <input type="checkbox" checked />
      </div>
      <p class="danger-link" id="deleteAccount">Delete Account</p>
    `;
    document.getElementById("darkModeToggle").onchange = (e) => setDarkMode(e.target.checked);
    document.getElementById("deleteAccount").onclick = () => {
      alert("Demo mode: account deletion request sent to Admin.");
    };
  }
}

async function renderCounselorView(root, menu) {
  await loadAppointments();
  if (menu === "Dashboard") {
    const pending = state.appointments.filter((a) => a.status === "pending").length;
    const accepted = state.appointments.filter((a) => a.status === "accepted").length;
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Counselor Dashboard</h2>
          <p class="muted">Monitor your caseload, pending approvals, and assigned schedules.</p>
        </div>
      </div>
      <div class="grid-4">
        <div class="kpi"><strong>${state.appointments.length}</strong>Total assigned</div>
        <div class="kpi"><strong>${pending}</strong>Pending approvals</div>
        <div class="kpi"><strong>${accepted}</strong>Accepted sessions</div>
        <div class="kpi"><strong>${state.appointments.filter((a) => a.status === "reschedule_requested").length}</strong>Reschedule requests</div>
      </div>
      <div class="grid-2" style="margin-top:1rem;">
        <div class="info-card">
          <h3>Role responsibilities</h3>
          <p class="muted">Confirm, reschedule, or cancel student appointments. Update availability and coordinate limited schedule visibility with other counselors.</p>
        </div>
        <div class="info-card">
          <h3>Next steps</h3>
          <p class="muted">Open the Requests tab to act on pending bookings, then use Calendar and Availability to manage office hours.</p>
        </div>
      </div>
    `;
  } else if (menu === "Calendar") {
    const days = Array.from({ length: 30 }, (_, i) => i + 1);
    const eventDays = new Set(state.appointments.map((a) => Number((a.appointment_date || "").slice(-2))));
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Calendar of Events</h2>
          <p class="muted">Highlighted days reflect appointment activity under your assigned records.</p>
        </div>
      </div>
      <div class="calendar-grid">
        ${days.map((d) => `<div class="day-card ${eventDays.has(d) ? "has-event" : ""}">${d}${eventDays.has(d) ? "<br/><span class='pill accepted'>Event</span>" : ""}</div>`).join("")}
      </div>
    `;
  } else if (menu === "Requests") {
    const requests = state.appointments.filter((a) => a.status === "pending");
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Student Requests</h2>
          <p class="muted">Review incoming bookings and either approve or decline them.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Student</th><th>Date</th><th>Time</th><th>Service</th><th>Action</th></tr></thead>
          <tbody>
            ${requests.map((r) => `
              <tr>
                <td>${r.booking_code || r.id}</td><td>${r.student_name}</td><td>${r.appointment_date?.slice(0,10) || ""}</td><td>${String(r.appointment_time || "").slice(0,5)}</td><td>${r.service_type}</td>
                <td>
                  <button class="btn primary" data-accept="${r.id}">Accept</button>
                  <button class="btn ghost" data-decline="${r.id}">Decline</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-accept]").forEach((btn) => {
      btn.onclick = () => updateStatus(btn.dataset.accept, "accepted", () => renderCounselorView(root, "Requests"));
    });
    document.querySelectorAll("[data-decline]").forEach((btn) => {
      btn.onclick = () => updateStatus(btn.dataset.decline, "declined", () => renderCounselorView(root, "Requests"));
    });
  } else if (menu === "Availability") {
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Availability</h2>
          <p class="muted">Set your office hours and unavailable dates for coordination.</p>
        </div>
      </div>
      <div class="grid-2">
        <div class="info-card">
          <label class="field">
            <span>Regular Office Hours</span>
            <input type="text" value="Mon-Fri, 8:00 AM - 5:00 PM" />
          </label>
        </div>
        <div class="info-card">
          <label class="field">
            <span>Unavailable Dates</span>
            <input type="text" placeholder="e.g., 2026-04-25, 2026-04-26" />
          </label>
        </div>
      </div>
      <button class="btn primary" style="margin-top:1rem;">Save Availability</button>
    `;
  } else if (menu === "Analytics") {
    state.counselorAnalytics = await api("/counselor/analytics");
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Counselor Analytics</h2>
          <p class="muted">Track weekly, monthly, and yearly client volume.</p>
        </div>
      </div>
      <div class="grid-3">
        <div class="kpi"><strong>${state.counselorAnalytics.yearly}</strong>Total this year</div>
        <div class="kpi"><strong>${state.counselorAnalytics.monthly}</strong>Total this month</div>
        <div class="kpi"><strong>${state.counselorAnalytics.weekly}</strong>Total this week</div>
      </div>
      <p class="muted" style="margin-top:1rem;">Monthly/weekly/yearly views can be expanded with backend reports and Google Sheets sync.</p>
    `;
  } else if (menu === "Settings") {
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Counselor Settings</h2>
          <p class="muted">Control notifications, reminders, and dashboard preferences.</p>
        </div>
      </div>
      <div class="switch-row"><span>Email Notifications</span><input type="checkbox" checked /></div>
      <div class="switch-row"><span>Reminder Notices</span><input type="checkbox" checked /></div>
      <div class="switch-row"><span>Dark Mode</span><input type="checkbox" ${state.darkMode ? "checked" : ""} id="counselorDarkMode" /></div>
    `;
    document.getElementById("counselorDarkMode").onchange = (e) => setDarkMode(e.target.checked);
  }
}

async function renderAdminView(root, menu) {
  if (menu !== "Dashboard") await loadAppointments();
  if (menu === "Dashboard") {
    state.adminOverview = await api("/admin/overview");
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Admin Dashboard</h2>
          <p class="muted">System-wide oversight for records, users, schedules, and integrations.</p>
        </div>
      </div>
      <div class="grid-3">
        <div class="kpi"><strong>${state.adminOverview.totalUsers}</strong>Registered users</div>
        <div class="kpi"><strong>${state.adminOverview.totalAppointments}</strong>Total bookings</div>
        <div class="kpi"><strong>${state.adminOverview.pendingRequests}</strong>Open requests</div>
      </div>
      <div class="grid-2" style="margin-top:1rem;">
        <div class="info-card"><h3>Appointment and schedule management</h3><p class="muted">View all calendars, override bookings when needed, and maintain workload balance among counselors.</p></div>
        <div class="info-card"><h3>User management</h3><p class="muted">Create, update, and deactivate counselor accounts while applying scheduling and security rules.</p></div>
      </div>
    `;
  } else if (menu === "Users") {
    state.users = await api("/admin/users");
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">User Management</h2>
          <p class="muted">Review registered students, counselors, and administrators.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Status</th></tr></thead>
          <tbody>
            ${state.users.map((u) => `<tr><td>${u.full_name}</td><td>${u.role}</td><td>${u.email}</td><td>${u.is_active ? "Active" : "Inactive"}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (menu === "Calendars") {
    await loadCounselors();
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">Counselor Calendars</h2>
          <p class="muted">Monitor coverage, availability, and emergency support capacity.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Counselor</th><th>Email</th><th>Status</th></tr></thead>
          <tbody>
            ${state.counselors.map((c) => `<tr><td>${c.name}</td><td>${c.email}</td><td>Active</td></tr>`).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else if (menu === "Appointments") {
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">All Appointments</h2>
          <p class="muted">Complete booking visibility across all roles and statuses.</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Student</th><th>Counselor</th><th>Date</th><th>Time</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.appointments.map((a) => `
              <tr>
                <td>${a.booking_code || a.id}</td><td>${a.student_name}</td><td>${a.counselor_name}</td><td>${a.appointment_date?.slice(0,10) || ""}</td><td>${String(a.appointment_time || "").slice(0,5)}</td>
                <td><span class="pill ${a.status}">${a.status}</span></td>
                <td>
                  <button class="btn ghost" data-admin-approve="${a.id}">Approve Booking</button>
                  <button class="btn ghost" data-admin-decline="${a.id}">Decline Booking</button>
                  <button class="btn ghost" data-admin-reschedule="${a.id}">Request Reschedule</button>
                  <button class="btn ghost" data-admin-message="${a.id}">Send Custom Message</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    document.querySelectorAll("[data-admin-approve]").forEach((btn) => {
      btn.onclick = async () => {
        await api(`/appointments/${btn.dataset.adminApprove}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "accepted" })
        });
        await api(`/admin/appointments/${btn.dataset.adminApprove}/notify`, {
          method: "POST",
          body: JSON.stringify({
            title: "Booking Confirmed by Admin",
            message: "Your appointment has been approved by the Guidance and Counseling Office. Please check your dashboard for the confirmed schedule.",
            type: "success"
          })
        });
        renderAdminView(root, "Appointments");
      };
    });
    document.querySelectorAll("[data-admin-decline]").forEach((btn) => {
      btn.onclick = async () => {
        await api(`/appointments/${btn.dataset.adminDecline}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "declined" })
        });
        await api(`/admin/appointments/${btn.dataset.adminDecline}/notify`, {
          method: "POST",
          body: JSON.stringify({
            title: "Booking Declined",
            message: "Your booking request has been declined by the Guidance and Counseling Office. Please submit a new request if you still need assistance.",
            type: "warning"
          })
        });
        renderAdminView(root, "Appointments");
      };
    });
    document.querySelectorAll("[data-admin-reschedule]").forEach((btn) => {
      btn.onclick = async () => {
        await api(`/appointments/${btn.dataset.adminReschedule}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "reschedule_requested" })
        });
        await api(`/admin/appointments/${btn.dataset.adminReschedule}/notify`, {
          method: "POST",
          body: JSON.stringify({
            title: "Request Reschedule",
            message: "The selected schedule is no longer available. Please submit a new booking request using another available slot.",
            type: "action"
          })
        });
        renderAdminView(root, "Appointments");
      };
    });
    document.querySelectorAll("[data-admin-message]").forEach((btn) => {
      btn.onclick = async () => {
        const customMessage = window.prompt("Enter the message you want the student to receive:");
        if (!customMessage) return;
        await api(`/admin/appointments/${btn.dataset.adminMessage}/notify`, {
          method: "POST",
          body: JSON.stringify({
            title: "Message from Guidance Office",
            message: customMessage,
            type: "info"
          })
        });
        window.alert("Message sent to the student.");
      };
    });
  } else if (menu === "Settings") {
    root.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="section-title">System Settings</h2>
          <p class="muted">Security, audit logging, emergency coverage, and CSV mapping import.</p>
        </div>
      </div>
      <div class="switch-row"><span>Enable Emergency Coverage Rule</span><input type="checkbox" checked /></div>
      <div class="switch-row"><span>Enforce Session Timeout</span><input type="checkbox" checked /></div>
      <div class="switch-row"><span>Enable Activity Logging</span><input type="checkbox" checked /></div>
      <div class="info-card" style="margin-top:1rem;">
        <h3>CSV Mapping Wizard (Google Sheets to Database)</h3>
        <p class="muted">Upload any CSV structure, map its columns once, save profile, then reuse for future imports.</p>
        <form id="mappingPreviewForm" class="stack-md" style="margin-top:0.8rem;">
          <input type="file" id="mappingCsvFile" accept=".csv" required />
          <button class="btn primary" type="submit">Analyze CSV Headers</button>
        </form>
        <p id="mappingMsg" class="feedback"></p>
        <div id="mappingWizardArea"></div>
      </div>
    `;

    const mappingMsg = document.getElementById("mappingMsg");
    const wizardArea = document.getElementById("mappingWizardArea");
    const canonicalFields = [
      "booking_code",
      "student_email",
      "student_name",
      "counselor_email",
      "counselor_name",
      "service_type",
      "appointment_date",
      "appointment_time",
      "status",
      "reason"
    ];
    let currentHeaders = [];
    let selectedFile = null;

    const renderMappingForm = (suggested = {}, profiles = []) => {
      wizardArea.innerHTML = `
        <div class="grid-2" style="margin-top:0.8rem;">
          <label class="field">
            <span>Mapping Profile Name (for save/update)</span>
            <input type="text" id="mappingProfileName" placeholder="e.g. XU Sheet Format A" />
          </label>
          <label class="field">
            <span>Load Saved Profile</span>
            <select id="mappingProfileSelect">
              <option value="">-- Select profile --</option>
              ${profiles.map((p) => `<option value="${p.id}">${p.name}</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="grid-2" style="margin-top:0.8rem;">
          ${canonicalFields
            .map(
              (f) => `
            <label class="field">
              <span>${f}</span>
              <select data-map-field="${f}">
                <option value="">-- Unmapped --</option>
                ${currentHeaders.map((h) => `<option value="${h}" ${suggested[f] === h ? "selected" : ""}>${h}</option>`).join("")}
              </select>
            </label>
          `
            )
            .join("")}
        </div>
        <div class="auth-actions" style="margin-top:1rem;">
          <button class="btn primary" id="saveMappingBtn" type="button">Save Mapping Profile</button>
          <button class="btn ghost" id="importMappedCsvBtn" type="button">Import CSV with Current Mapping</button>
        </div>
      `;

      const profileSelect = document.getElementById("mappingProfileSelect");
      profileSelect.addEventListener("change", () => {
        const selected = profiles.find((p) => String(p.id) === profileSelect.value);
        if (!selected) return;
        document.getElementById("mappingProfileName").value = selected.name;
        canonicalFields.forEach((f) => {
          const el = document.querySelector(`[data-map-field="${f}"]`);
          if (el) el.value = selected.mapping?.[f] || "";
        });
      });

      document.getElementById("saveMappingBtn").onclick = async () => {
        const name = document.getElementById("mappingProfileName").value.trim();
        if (!name) {
          mappingMsg.textContent = "Please enter a profile name before saving.";
          mappingMsg.style.color = "#b91c1c";
          return;
        }
        const mapping = {};
        canonicalFields.forEach((f) => {
          const el = document.querySelector(`[data-map-field="${f}"]`);
          mapping[f] = el ? el.value : "";
        });
        try {
          await api("/import/mappings", { method: "POST", body: JSON.stringify({ name, mapping }) });
          mappingMsg.textContent = "Mapping profile saved.";
          mappingMsg.className = "feedback status-success";
        } catch (err) {
          mappingMsg.textContent = err.message;
          mappingMsg.style.color = "#b91c1c";
        }
      };

      document.getElementById("importMappedCsvBtn").onclick = async () => {
        if (!selectedFile) {
          mappingMsg.textContent = "Please analyze/upload a CSV file first.";
          mappingMsg.style.color = "#b91c1c";
          return;
        }
        const mapping = {};
        canonicalFields.forEach((f) => {
          const el = document.querySelector(`[data-map-field="${f}"]`);
          mapping[f] = el ? el.value : "";
        });
        const fd = new FormData();
        fd.append("file", selectedFile);
        fd.append("mapping", JSON.stringify(mapping));
        try {
          const result = await apiUpload("/import/appointments-csv", fd);
          mappingMsg.textContent = `Import complete. Imported ${result.imported}, skipped ${result.skipped}, total rows ${result.totalRows}.`;
          mappingMsg.className = "feedback status-success";
        } catch (err) {
          mappingMsg.textContent = err.message;
          mappingMsg.style.color = "#b91c1c";
        }
      };
    };

    document.getElementById("mappingPreviewForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const file = document.getElementById("mappingCsvFile").files[0];
      if (!file) return;
      selectedFile = file;
      const fd = new FormData();
      fd.append("file", file);
      try {
        const [preview, profiles] = await Promise.all([apiUpload("/import/csv-preview", fd), api("/import/mappings")]);
        currentHeaders = preview.headers || [];
        state.importProfiles = profiles;
        renderMappingForm(preview.suggestedMapping || {}, profiles);
        mappingMsg.textContent = `CSV analyzed. Found ${currentHeaders.length} headers.`;
        mappingMsg.className = "feedback status-success";
      } catch (err) {
        mappingMsg.textContent = err.message;
        mappingMsg.style.color = "#b91c1c";
      }
    });
  }
}

function updateStatus(id, status, callback) {
  api(`/appointments/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  })
    .then(callback)
    .catch((err) => {
      alert(err.message);
    });
}

if (state.user && state.token) {
  state.currentRole = state.user.role;
  renderDashboard(state.user.role);
} else {
  renderRoleSelect();
}

setupLogoDisplay();
