// Browser-only academic prototype. Never use real passwords or confidential files.
const $ = (id) => document.getElementById(id);
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("rh-" + key)) || fallback;
  } catch (error) {
    return fallback;
  }
}
let users = load("users", []),
  complaints = load("complaints", []),
  departments = load("departments", [
    "IT",
    "Maintenance",
    "Hostel",
    "Academics",
    "Administration",
  ]);
let current = null;
function save(key, value) {
  try {
    localStorage.setItem("rh-" + key, JSON.stringify(value));
    return true;
  } catch (error) {
    message("Storage is full or unavailable. Changes were not saved.");
    return false;
  }
}
function message(text) {
  $("message").textContent = text;
}
function options(select, values) {
  select.textContent = "";
  for (const value of values) {
    const option = document.createElement("option");
    option.textContent = value;
    select.append(option);
  }
}
function login(register) {
  const email = $("email").value.trim().toLowerCase(),
    password = $("password").value;
  if (!$("signin").reportValidity()) return;
  if (register) {
    if (email === "admin@example.com" || users.some((u) => u.email === email)) {
      message("Email already registered.");
      return;
    }
    const next = [...users, { email, password }];
    if (!save("users", next)) return;
    users = next;
  }
  if (email === "admin@example.com" && password === "admin123") {
    current = { email, admin: true };
  } else if (users.some((u) => u.email === email && u.password === password)) {
    current = { email, admin: false };
  } else {
    message("Incorrect credentials. Register first.");
    return;
  }
  $("login").hidden = true;
  $("app").hidden = false;
  $("student").hidden = current.admin;
  $("admin").hidden = !current.admin;
  $("identity").textContent =
    (current.admin ? "Administrator • " : "Student • ") + email;
  options($("department"), departments);
  message("Signed in.");
  render();
}
$("signin").addEventListener("submit", (e) => {
  e.preventDefault();
  login(false);
});
$("register").addEventListener("click", () => login(true));
$("logout").addEventListener("click", () => {
  current = null;
  $("app").hidden = true;
  $("login").hidden = false;
  $("signin").reset();
  message("Signed out.");
});
function visible() {
  return complaints.filter((c) => current.admin || c.owner === current.email);
}
function add(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.append(el);
  return el;
}
function render() {
  if (!current) return;
  const list = visible();
  $("stats").textContent = "";
  for (const status of ["Total", "Pending", "In progress", "Resolved"]) {
    const card = add($("stats"), "div", "");
    card.className = "stat";
    add(card, "span", status);
    add(
      card,
      "strong",
      status === "Total"
        ? list.length
        : list.filter((c) => c.status === status).length,
    );
  }
  const query = $("search").value.toLowerCase();
  const filter = $("filter").value;
  $("records").textContent = "";
  $("notifications").textContent = "";
  for (const c of list) {
    add(
      $("notifications"),
      "p",
      c.id +
        " • " +
        c.status +
        " • " +
        c.updated +
        (c.note ? " • " + c.note : ""),
    );
    if (
      !(c.id + " " + c.subject).toLowerCase().includes(query) ||
      (filter !== "All" && filter !== c.status)
    )
      continue;
    const card = add($("records"), "article", "");
    add(card, "h3", c.subject);
    add(card, "p", c.id + " • " + c.department + " • " + c.created);
    add(card, "p", c.description);
    add(card, "span", c.status + " / " + c.priority).className = "tag";
    if (c.file) {
      const a = add(card, "a", "Download attachment: " + c.fileName);
      a.href = c.file;
      a.download = c.fileName;
    }
    if (current.admin) {
      add(card, "p", "Submitted by: " + c.owner);
      const form = add(card, "form", "");
      const fields = [
        ["Department", departments, c.department],
        ["Priority", ["Low", "Medium", "High", "Urgent"], c.priority],
        ["Status", ["Pending", "In progress", "Resolved"], c.status],
      ];
      const selects = [];
      for (const field of fields) {
        const label = add(form, "label", field[0]);
        const select = add(label, "select", "");
        options(select, field[1]);
        select.value = field[2];
        selects.push(select);
      }
      const label = add(form, "label", "Assigned staff");
      const staff = add(label, "input", "");
      staff.value = c.staff || "";
      const note = add(add(form, "label", "Progress note"), "input", "");
      note.value = c.note || "";
      add(form, "button", "Save update");
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const next = complaints.map((item) =>
          item.id === c.id
            ? {
                ...item,
                department: selects[0].value,
                priority: selects[1].value,
                status: selects[2].value,
                staff: staff.value,
                note: note.value,
                updated: new Date().toLocaleString(),
              }
            : item,
        );
        if (save("complaints", next)) {
          complaints = next;
          render();
          message("Complaint updated.");
        }
      });
    } else {
      add(card, "p", "Assigned to: " + (c.staff || "Awaiting assignment"));
      if (c.note) add(card, "p", c.note);
    }
  }
  if (!$("records").children.length)
    add($("records"), "p", "No matching complaints.");
  if (!list.length) add($("notifications"), "p", "No activity yet.");
}
$("search").addEventListener("input", render);
$("filter").addEventListener("change", render);
$("addDepartment").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("newDepartment").value.trim();
  if (
    !name ||
    departments.some((d) => d.toLowerCase() === name.toLowerCase())
  ) {
    message("Enter a unique department.");
    return;
  }
  const next = [...departments, name];
  if (save("departments", next)) {
    departments = next;
    options($("department"), departments);
    e.target.reset();
    render();
    message("Department added.");
  }
});
$("complaint").addEventListener("submit", (e) => {
  e.preventDefault();
  const file = $("attachment").files[0];
  const subject = $("subject").value.trim(),
    description = $("description").value.trim();
  if (!subject || description.length < 10) {
    message("Enter a subject and at least 10 characters of description.");
    return;
  }
  if (
    file &&
    (file.size > 500 * 1024 ||
      ![
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "application/pdf",
      ].includes(file.type))
  ) {
    message("Choose a PNG, JPEG, WEBP, GIF or PDF under 500 KB.");
    return;
  }
  const c = {
    id: "CMP-" + Date.now(),
    owner: current.email,
    subject,
    description,
    department: $("department").value,
    status: "Pending",
    priority: "Medium",
    created: new Date().toLocaleString(),
    updated: new Date().toLocaleString(),
    fileName: file ? file.name : "",
    file: "",
  };
  function finish(data) {
    c.file = data;
    const next = [...complaints, c];
    if (save("complaints", next)) {
      complaints = next;
      e.target.reset();
      render();
      message("Complaint submitted: " + c.id);
    }
  }
  if (file) {
    const reader = new FileReader();
    reader.addEventListener("load", () => finish(reader.result));
    reader.addEventListener("error", () =>
      message("Could not read attachment."),
    );
    reader.readAsDataURL(file);
  } else finish("");
});
