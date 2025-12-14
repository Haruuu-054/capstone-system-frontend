// users.js - Fixed version with comprehensive error handling

(function () {
  let cachedUsers = [];
  let tableListenerAttached = false;
  let modalListenersAttached = false;
  const USERS_PER_PAGE = 5;
  let currentPages = {};

  function escapeHtml(str = "") {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  // ===== FETCH & RENDER USERS =====
  async function fetchusers() {
    try {
      const response = await fetch("https://eucpaynroll-2.onrender.com/users");
      if (!response.ok) {
        console.error("fetchusers: server responded", response.status);
        return;
      }
      const users = await response.json();
      cachedUsers = users || [];

      const totalEl = document.getElementById("totalUsers");
      const activeEl = document.getElementById("activeUsers");
      const inactiveEl = document.getElementById("inactiveUsers");
      const adminEl = document.getElementById("adminUsers");

      if (totalEl) totalEl.textContent = users.length;
      if (activeEl)
        activeEl.textContent = users.filter(
          (u) => u.status === "active"
        ).length;
      if (inactiveEl)
        inactiveEl.textContent = users.filter(
          (u) => u.status === "inactive"
        ).length;
      if (adminEl)
        adminEl.textContent = users.filter(
          (u) => u.roles?.role_name === "Admin"
        ).length;

      renderUsersByRole(users);
    } catch (err) {
      console.error("Error fetching users", err);
    }
  }

  function renderUsersByRole(users = []) {
    const roleGroups = {
      Admin: [],
      Registrar: [],
      Cashier: [],
      Accounting: [],
      "Dept.Head": [],
      Teacher: [],
      Student: [],
    };

    users.forEach((user) => {
      const roleName = user.roles?.role_name || "Student";
      if (roleGroups[roleName]) {
        roleGroups[roleName].push(user);
      }
    });

    const container = document.getElementById("roleTablesContainer");
    if (!container) return;
    container.innerHTML = "";

    Object.keys(roleGroups).forEach((roleName) => {
      const roleUsers = roleGroups[roleName];
      if (roleUsers.length === 0) return;

      if (!currentPages[roleName]) currentPages[roleName] = 1;

      const section = document.createElement("div");
      section.className = "mb-8";
      section.innerHTML = `
        <div class="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
          <div class="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
            <h3 class="text-xl font-bold text-gray-800 flex items-center">
              <span class="w-2 h-2 rounded-full bg-[#8f0000] mr-3"></span>
              ${roleName}s (${roleUsers.length})
            </h3>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Username</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-gray-200" id="table-${roleName}">
              </tbody>
            </table>
          </div>
          <div class="bg-gray-50 px-6 py-3 flex items-center justify-between border-t border-gray-200">
            <div class="text-sm text-gray-600">
              Showing <span id="showing-${roleName}">1-5</span> of ${roleUsers.length}
            </div>
            <div class="flex gap-2">
              <button 
                class="px-3 py-1 bg-white border border-gray-300 rounded-md text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed prevBtn"
                data-role="${roleName}">
                Previous
              </button>
              <button 
                class="px-3 py-1 bg-white border border-gray-300 rounded-md text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed nextBtn"
                data-role="${roleName}">
                Next
              </button>
            </div>
          </div>
        </div>
      `;
      container.appendChild(section);

      renderRoleTable(roleName, roleUsers);
    });

    attachTableDelegation();
    attachPaginationListeners();
  }

  function renderRoleTable(roleName, users) {
    const tbody = document.getElementById(`table-${roleName}`);
    if (!tbody) return;

    const currentPage = currentPages[roleName] || 1;
    const startIdx = (currentPage - 1) * USERS_PER_PAGE;
    const endIdx = startIdx + USERS_PER_PAGE;
    const paginatedUsers = users.slice(startIdx, endIdx);

    tbody.innerHTML = "";

    paginatedUsers.forEach((user) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="px-6 py-3 text-sm text-gray-700">${escapeHtml(
          user.username || ""
        )}</td>
        <td class="px-6 py-3 text-sm text-gray-700">${escapeHtml(
          user.email || ""
        )}</td>
        <td class="px-6 py-3 text-sm text-gray-700 space-x-2">
          <button 
            class="px-3 py-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-md hover:shadow-md viewUserBtn" 
            data-user-id="${user.user_id}">
            View
          </button>
          <button 
            class="px-3 py-1 bg-[#8f0000] text-white rounded-md hover:bg-red-600 deleteUserBtn" 
            data-user-id="${user.user_id}">
            Delete
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    const showingEl = document.getElementById(`showing-${roleName}`);
    if (showingEl) {
      const start = startIdx + 1;
      const end = Math.min(endIdx, users.length);
      showingEl.textContent = `${start}-${end}`;
    }

    const prevBtn = document.querySelector(`.prevBtn[data-role="${roleName}"]`);
    const nextBtn = document.querySelector(`.nextBtn[data-role="${roleName}"]`);
    if (prevBtn) prevBtn.disabled = currentPage === 1;
    if (nextBtn) nextBtn.disabled = endIdx >= users.length;
  }

  function attachPaginationListeners() {
    document.querySelectorAll(".prevBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const roleName = btn.dataset.role;
        if (currentPages[roleName] > 1) {
          currentPages[roleName]--;
          const roleUsers = cachedUsers.filter(
            (u) => u.roles?.role_name === roleName
          );
          renderRoleTable(roleName, roleUsers);
        }
      });
    });

    document.querySelectorAll(".nextBtn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const roleName = btn.dataset.role;
        const roleUsers = cachedUsers.filter(
          (u) => u.roles?.role_name === roleName
        );
        const maxPage = Math.ceil(roleUsers.length / USERS_PER_PAGE);
        if (currentPages[roleName] < maxPage) {
          currentPages[roleName]++;
          renderRoleTable(roleName, roleUsers);
        }
      });
    });
  }

  function attachTableDelegation() {
    if (tableListenerAttached) return;
    const container = document.getElementById("roleTablesContainer");
    if (!container) return;

    container.addEventListener("click", async (e) => {
      const viewBtn = e.target.closest(".viewUserBtn");
      if (viewBtn) {
        e.preventDefault();
        const userId = viewBtn.dataset.userId;
        if (userId) openViewModal(userId);
        return;
      }

      const delBtn = e.target.closest(".deleteUserBtn");
      if (delBtn) {
        e.preventDefault();
        const userId = delBtn.dataset.userId;
        if (userId) deleteUserRow(userId);
        return;
      }
    });

    tableListenerAttached = true;
  }

  async function openViewModal(userId) {
    const modal = document.getElementById("viewUserModal");
    if (!modal) {
      console.error("View modal not found!");
      return;
    }

    try {
      const res = await fetch(`https://eucpaynroll-2.onrender.com/users/${userId}`);
      if (!res.ok) {
        console.error("Failed to fetch user", res.status);
        return;
      }
      const user = await res.json();

      const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text ?? "";
      };

      setText("viewUsername", user.username || "");
      setText("viewEmail", user.email || "");
      setText("viewRole", user.roles?.role_name || "");
      setText("viewpass", user.password_hash || "");
      setText("viewStatusText", user.status || "");

      const statusDot = document.querySelector(
        "#viewStatus > span:first-child"
      );
      if (statusDot) {
        statusDot.classList.remove(
          "bg-green-500",
          "bg-red-500",
          "bg-yellow-500"
        );
        if ((user.status || "").toLowerCase() === "active") {
          statusDot.classList.add("bg-green-500");
        } else if ((user.status || "").toLowerCase() === "inactive") {
          statusDot.classList.add("bg-red-500");
        } else {
          statusDot.classList.add("bg-yellow-500");
        }
      }

      const editUsername = document.getElementById("editUsername");
      const editEmail = document.getElementById("editEmail");
      const editPassword = document.getElementById("editPassword");
      const editRole = document.getElementById("editRole");

      if (editUsername) editUsername.value = user.username || "";
      if (editEmail) editEmail.value = user.email || "";
      if (editPassword) editPassword.value = "";
      if (editRole) editRole.value = user.role_id || "";

      const toggleStatusBtn = document.getElementById("toggleStatusBtn");
      const editUserBtn = document.getElementById("editUserBtn");
      const deleteUserBtn = document.getElementById("deleteUserBtn");
      const saveUserBtn = document.getElementById("saveUserBtn");

      if (toggleStatusBtn) toggleStatusBtn.dataset.userId = user.user_id;
      if (editUserBtn) editUserBtn.dataset.userId = user.user_id;
      if (deleteUserBtn) deleteUserBtn.dataset.userId = user.user_id;
      if (saveUserBtn) saveUserBtn.dataset.userId = user.user_id;

      const viewUserFields = document.getElementById("viewUserFields");
      const editUserFields = document.getElementById("editUserFields");

      if (viewUserFields) viewUserFields.classList.remove("hidden");
      if (editUserFields) editUserFields.classList.add("hidden");
      if (editUserBtn) editUserBtn.classList.remove("hidden");
      if (saveUserBtn) saveUserBtn.classList.add("hidden");

      modal.classList.remove("hidden");
    } catch (err) {
      console.error("openViewModal error:", err);
    }
  }

  async function deleteUserRow(userId) {
    if (!confirm("Are you sure you want to delete this user?")) return;
    try {
      const res = await fetch(`https://eucpaynroll-2.onrender.com/users/${userId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        console.error("deleteUserRow: server error", res.status);
        return;
      }
      await fetchusers();
    } catch (err) {
      console.error("deleteUserRow error:", err);
    }
  }

  // Create modals dynamically in the DOM
  function createModalsIfNeeded() {
    if (
      document.getElementById("addUserModal") &&
      document.getElementById("importUsersModal") &&
      document.getElementById("viewUserModal")
    ) {
      console.log("✓ All modals already exist in DOM");
      return;
    }

    console.log("Creating modals dynamically...");

    const container =
      document.getElementById("content-container") || document.body;

    // Create Add User Modal if missing
    if (!document.getElementById("addUserModal")) {
      const addUserModalHTML = `
<div id="addUserModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
  <div class="bg-white rounded-3xl shadow-2xl w-full max-w-4xl relative border border-gray-100 overflow-hidden transform transition-all">
    <button id="closeAddUserModal" class="absolute top-4 right-4 text-gray-400 hover:text-[#8f0000] hover:rotate-90 text-2xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all duration-300 z-10">&times;</button>
    <div class="relative flex items-stretch">
      <div class="w-64 bg-gradient-to-br from-[#8f0000] to-[#c41e3a] p-8 flex flex-col justify-center items-center text-white">
        <div class="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4 shadow-lg">
          <svg class="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path>
          </svg>
        </div>
        <h2 class="text-3xl font-bold text-center mb-2">Add User</h2>
        <p class="text-white/80 text-sm text-center">Create a new user account</p>
      </div>
      <div class="flex-1 p-8">
        <form id="addUserForm" class="space-y-4">
          <div class="grid grid-cols-2 gap-x-6 gap-y-4">
            <div>
              <label class="text-gray-700 text-sm font-semibold mb-2 block">Username</label>
              <input type="text" id="username" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-gray-800 focus:border-[#8f0000] focus:ring-4 focus:ring-[#8f0000]/10 focus:outline-none transition-all" required />
            </div>
            <div>
              <label class="text-gray-700 text-sm font-semibold mb-2 block">Email</label>
              <input type="email" id="email" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-gray-800 focus:border-[#8f0000] focus:ring-4 focus:ring-[#8f0000]/10 focus:outline-none transition-all" required />
            </div>
            <div>
              <label class="text-gray-700 text-sm font-semibold mb-2 block">Password</label>
              <input type="password" id="password_hash" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-gray-800 focus:border-[#8f0000] focus:ring-4 focus:ring-[#8f0000]/10 focus:outline-none transition-all" required />
            </div>
            <div>
              <label class="text-gray-700 text-sm font-semibold mb-2 block">Role</label>
              <select id="role_name" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-gray-800 focus:border-[#8f0000] focus:ring-4 focus:ring-[#8f0000]/10 focus:outline-none transition-all bg-white">
                <option value="Admin">Admin</option>
                <option value="Registrar">Registrar</option>
                <option value="Cashier">Cashier</option>
                <option value="Accounting">Accounting</option>
                <option value="Dept.Head">Dept. Head</option>
                <option value="Teacher">Teacher</option>
                <option value="Student">Student</option>
              </select>
            </div>
          </div>
          <div class="flex gap-3 pt-6 border-t border-gray-100 mt-6">
            <button type="button" id="cancelUser" class="flex-1 px-5 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 hover:shadow-md active:scale-95 transition-all duration-200">Cancel</button>
            <button type="submit" class="flex-1 px-5 py-3 bg-gradient-to-r from-[#8f0000] to-[#c41e3a] text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-[#8f0000]/30 hover:scale-105 active:scale-95 transition-all duration-200">Add User</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</div>`;
      container.insertAdjacentHTML("beforeend", addUserModalHTML);
      console.log("✓ Created addUserModal");
    }

    // Create Import Modal if missing
    if (!document.getElementById("importUsersModal")) {
      const importModalHTML = `
<div id="importUsersModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
  <div class="bg-white rounded-3xl shadow-2xl w-full max-w-4xl relative border border-gray-100 overflow-hidden transform transition-all">
    <button id="closeImportModal" class="absolute top-4 right-4 text-gray-400 hover:text-[#8f0000] hover:rotate-90 text-2xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-all duration-300 z-10">&times;</button>
    <div class="relative grid grid-cols-[256px_1fr] min-h-[500px]">
      <div class="bg-gradient-to-br from-[#8f0000] to-[#c41e3a] p-8 flex flex-col justify-center items-center text-white">
        <div class="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4 shadow-lg">
          <svg class="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path>
          </svg>
        </div>
        <h2 class="text-3xl font-bold text-center mb-2">Import Students</h2>
        <p class="text-white/80 text-sm text-center">Upload CSV/Excel to add students</p>
      </div>
      <div class="p-8 flex flex-col justify-center overflow-auto">
        <p class="text-gray-600 mb-6 text-lg">Select a file to import student data. Supported formats: CSV, XLSX, XLS</p>
        <div class="space-y-4">
          <div class="bg-gray-50 p-4 rounded-xl border border-gray-200">
            <p class="text-sm font-medium text-gray-700 mb-2">Required CSV/Excel columns:</p>
            <pre class="text-xs text-gray-600 bg-white p-3 rounded border overflow-x-auto">First Name, Last Name, Email, Date of Birth, Program Code, 
Department Code, Year Level, Admission Year, Total Balance, 
Semester Name, Scheme Name</pre>
            <p class="text-xs text-gray-500 mt-2">Password will be auto-set to Date of Birth if not provided. Student ID will be auto-generated.</p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-2">Choose CSV or Excel File</label>
            <input type="file" id="importCSVFile" accept=".csv,.xlsx,.xls" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-gray-800 focus:border-[#8f0000] focus:ring-4 focus:ring-[#8f0000]/10 focus:outline-none transition-all file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#8f0000] file:text-white hover:file:bg-red-600" required />
          </div>
          <button id="importCSV" class="w-full px-6 py-3 bg-gradient-to-r from-[#8f0000] to-[#c41e3a] text-white rounded-2xl font-semibold hover:shadow-lg hover:shadow-[#8f0000]/30 hover:scale-105 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed" disabled>Import Students</button>
        </div>
        <p class="text-xs text-gray-500 mt-4 text-center">File size limit: 10MB. Large imports may take time.</p>
      </div>
    </div>
  </div>
</div>`;
      container.insertAdjacentHTML("beforeend", importModalHTML);
      console.log("✓ Created importUsersModal");
    }

    console.log("✓ Modal creation complete");
  }

  function initUserModals() {
    if (modalListenersAttached) {
      console.log("Modal listeners already attached");
      return;
    }

    console.log("Attaching modal listeners...");

    const addUserBtn = document.getElementById("addUserBtn");
    const addUserModal = document.getElementById("addUserModal");
    const importUsersBtn = document.getElementById("importUsersBtn");
    const importUsersModal = document.getElementById("importUsersModal");

    console.log("Modal elements found:", {
      addUserBtn: !!addUserBtn,
      addUserModal: !!addUserModal,
      importUsersBtn: !!importUsersBtn,
      importUsersModal: !!importUsersModal,
    });

    // Add User Button
    if (addUserBtn && addUserModal) {
      addUserBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log("Add user button clicked - showing modal");
        addUserModal.classList.remove("hidden");
        addUserModal.style.display = "flex";
      });
      console.log("✓ Add user button listener attached");
    }

    // Import Users Button
    if (importUsersBtn && importUsersModal) {
      importUsersBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log("Import button clicked - showing modal");
        importUsersModal.classList.remove("hidden");
        importUsersModal.style.display = "flex";
      });
      console.log("✓ Import button listener attached");
    }

    // Close View Modal
    const closeViewUser = document.getElementById("closeViewUser");
    const viewUserModal = document.getElementById("viewUserModal");

    if (closeViewUser && viewUserModal) {
      closeViewUser.addEventListener("click", (e) => {
        e.preventDefault();
        viewUserModal.classList.add("hidden");
      });
    }

    // Close Add User Modal
    const closeAddUserModal = document.getElementById("closeAddUserModal");
    const cancelUser = document.getElementById("cancelUser");

    if (closeAddUserModal && addUserModal) {
      closeAddUserModal.addEventListener("click", (e) => {
        e.preventDefault();
        addUserModal.classList.add("hidden");
      });
    }

    if (cancelUser && addUserModal) {
      cancelUser.addEventListener("click", (e) => {
        e.preventDefault();
        addUserModal.classList.add("hidden");
      });
    }

    // Add User Form Submit
    const addUserForm = document.getElementById("addUserForm");
    if (addUserForm) {
      addUserForm.onsubmit = async (e) => {
        e.preventDefault();
        const formData = {
          username: document.getElementById("username").value,
          email: document.getElementById("email").value,
          password_hash: document.getElementById("password_hash").value,
          role_name: document.getElementById("role_name").value,
          status: "active",
        };

        try {
          const res = await fetch("https://eucpaynroll-2.onrender.com/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formData),
          });

          if (res.ok) {
            alert("User added successfully!");
            if (addUserModal) addUserModal.classList.add("hidden");
            addUserForm.reset();
            await fetchusers();
          } else {
            const errorData = await res.json();
            alert("Failed to add user: " + (errorData.error || res.statusText));
          }
        } catch (err) {
          console.error("Add user error:", err);
          alert("Error adding user: " + err.message);
        }
      };
    }

    // Edit/Save User
    const editUserBtn = document.getElementById("editUserBtn");
    const saveUserBtn = document.getElementById("saveUserBtn");
    const viewUserFields = document.getElementById("viewUserFields");
    const editUserFields = document.getElementById("editUserFields");

    if (editUserBtn) {
      editUserBtn.addEventListener("click", (e) => {
        e.preventDefault();
        viewUserFields?.classList.add("hidden");
        editUserFields?.classList.remove("hidden");
        editUserBtn.classList.add("hidden");
        saveUserBtn?.classList.remove("hidden");
      });
    }

    if (saveUserBtn) {
      saveUserBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        const userId = saveUserBtn.dataset.userId;
        const updateData = {
          username: document.getElementById("editUsername").value,
          email: document.getElementById("editEmail").value,
          role_id: document.getElementById("editRole").value,
        };

        const password = document.getElementById("editPassword").value;
        if (password) {
          updateData.password_hash = password;
        }

        try {
          const res = await fetch(`https://eucpaynroll-2.onrender.com/users/${userId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updateData),
          });

          if (res.ok) {
            alert("User updated successfully!");
            if (viewUserModal) viewUserModal.classList.add("hidden");
            await fetchusers();
          } else {
            const errorData = await res.json();
            alert("Failed to update user: " + (errorData.error || res.statusText));
          }
        } catch (err) {
          console.error("Update user error:", err);
          alert("Error updating user: " + err.message);
        }
      });
    }

    // Toggle Status
    const toggleStatusBtn = document.getElementById("toggleStatusBtn");
    if (toggleStatusBtn) {
      toggleStatusBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        const userId = toggleStatusBtn.dataset.userId;
        try {
          const res = await fetch(
            `https://eucpaynroll-2.onrender.com/users/${userId}/toggle-status`,
            {
              method: "PATCH",
            }
          );

          if (res.ok) {
            alert("Status toggled successfully!");
            await openViewModal(userId);
            await fetchusers();
          } else {
            alert("Failed to toggle status");
          }
        } catch (err) {
          console.error("Toggle status error:", err);
          alert("Error toggling status");
        }
      });
    }

    // Delete User from Modal
    const deleteUserBtn = document.getElementById("deleteUserBtn");
    if (deleteUserBtn) {
      deleteUserBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        const userId = deleteUserBtn.dataset.userId;
        await deleteUserRow(userId);
        if (viewUserModal) viewUserModal.classList.add("hidden");
      });
    }

    // Close Import Modal
    const closeImportModal = document.getElementById("closeImportModal");

    if (closeImportModal && importUsersModal) {
      closeImportModal.addEventListener("click", (e) => {
        e.preventDefault();
        importUsersModal.classList.add("hidden");
      });
    }

    // Import CSV File Handler
    const importCSVFile = document.getElementById("importCSVFile");
    const importCSV = document.getElementById("importCSV");

    if (importCSVFile && importCSV) {
      importCSVFile.onchange = (e) => {
        const file = e.target.files[0];
        const fileName = file?.name.toLowerCase() || "";
        const validExtensions = [".csv", ".xlsx", ".xls"];
        const isValid = file && validExtensions.some(ext => fileName.endsWith(ext)) && file.size <= 10 * 1024 * 1024;
        importCSV.disabled = !isValid;
      };
    }

    if (importCSV) {
      importCSV.addEventListener("click", async (e) => {
        e.preventDefault();
        const file = importCSVFile?.files[0];
        if (!file) return alert("Please select a file.");

        // Check file extension - accept CSV and Excel files
        const fileName = file.name.toLowerCase();
        const validExtensions = [".csv", ".xlsx", ".xls"];
        const isValidFile = validExtensions.some((ext) =>
          fileName.endsWith(ext)
        );

        if (!isValidFile) {
          return alert(
            "Please select a valid CSV or Excel file (.csv, .xlsx, .xls)"
          );
        }

        if (file.size > 10 * 1024 * 1024) {
          return alert("File too large. Maximum size is 10MB.");
        }

        importCSV.disabled = true;
        importCSV.textContent = "Importing...";

        // Create abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

        try {
          // Create FormData to send file
          const formData = new FormData();
          formData.append("file", file);

          console.log("=== FILE UPLOAD DEBUG ===");
          console.log("File name:", file.name);
          console.log("File size:", file.size, "bytes");
          console.log("File type:", file.type);
          console.log("FormData field name: 'file'");

          // Send to the file upload endpoint
          const res = await fetch(
            "https://eucpaynroll-2.onrender.com/users/bulk/students/upload",
            {
              method: "POST",
              body: formData,
              signal: controller.signal
            }
          );

          clearTimeout(timeoutId);

          console.log("=== RESPONSE DEBUG ===");
          console.log("Response status:", res.status);
          console.log("Response status text:", res.statusText);
          console.log("Response headers:", Object.fromEntries([...res.headers.entries()]));
          
          // Get raw response text first
          const responseText = await res.text();
          console.log("Raw response body:", responseText);

          let data;
          try {
            data = JSON.parse(responseText);
            console.log("Parsed JSON:", data);
          } catch (parseErr) {
            console.error("=== JSON PARSE ERROR ===");
            console.error("Parse error:", parseErr);
            console.error("Response was not valid JSON");
            throw new Error(`Server returned invalid JSON. Response: ${responseText.substring(0, 200)}`);
          }

          if (!res.ok) {
            const errorMsg = data.error || data.details || res.statusText;
            console.error("=== SERVER ERROR ===");
            console.error("Status:", res.status);
            console.error("Error message:", errorMsg);
            console.error("Full error data:", data);
            throw new Error(errorMsg);
          }

          console.log("=== IMPORT SUCCESSFUL ===");
          console.log("Inserted:", data.inserted);
          console.log("Total:", data.total);
          console.log("Errors:", data.errors?.length || 0);
          
          let message = `Import successful!\n\nInserted: ${data.inserted} students\nTotal processed: ${data.total}`;
          
          if (data.errors?.length > 0) {
            message += `\n\nWarnings/Errors (${data.errors.length}):`;
            data.errors.slice(0, 5).forEach(err => {
              message += `\n- Row ${err.row || 'unknown'}: ${err.error}`;
            });
            if (data.errors.length > 5) {
              message += `\n... and ${data.errors.length - 5} more`;
            }
          }
          
          alert(message);
          if (importUsersModal) importUsersModal.classList.add("hidden");
          importCSVFile.value = "";
          await fetchusers();
          
        } catch (err) {
          clearTimeout(timeoutId);
          
          console.error("=== IMPORT ERROR ===");
          console.error("Error name:", err.name);
          console.error("Error message:", err.message);
          console.error("Full error object:", err);
          
          let userMessage = "Import failed: ";
          
          if (err.name === 'AbortError') {
            userMessage += "Upload timed out after 30 seconds. File may be too large or server is not responding.";
          } else if (err instanceof TypeError && err.message.includes('fetch')) {
            userMessage += "Cannot connect to server. Please check:\n";
            userMessage += "1. Is the server running on https://eucpaynroll-2.onrender.com?\n";
            userMessage += "2. Check browser console for CORS errors\n";
            userMessage += "3. Verify the upload endpoint is configured correctly";
          } else {
            userMessage += err.message;
          }
          
          alert(userMessage);
        } finally {
          importCSV.disabled = false;
          importCSV.textContent = "Import Students";
        }
      });
    }

    modalListenersAttached = true;
    console.log("✓ Modal listeners attached successfully");
  }

  // Main initialization function
  function initialize() {
    console.log("Initializing users screen...");

    const addUserBtn = document.getElementById("addUserBtn");
    const importUsersBtn = document.getElementById("importUsersBtn");

    if (!addUserBtn || !importUsersBtn) {
      console.error("Required buttons not found in DOM");
      return;
    }

    console.log("✓ Required elements found");

    // Create modals dynamically if they don't exist
    createModalsIfNeeded();

    initUserModals();
    fetchusers();
  }

  // Export functions
  window.initUsersScreen = initialize;
  window.fetchusers = fetchusers;

  window.resetUsersInit = function () {
    console.log("Resetting users initialization...");
    modalListenersAttached = false;
    tableListenerAttached = false;
  };

  // Debug function to manually check elements
  window.debugUsersModal = function () {
    console.log("=== USERS MODAL DEBUG ===");
    console.log("addUserBtn:", document.getElementById("addUserBtn"));
    console.log("addUserModal:", document.getElementById("addUserModal"));
    console.log("importUsersBtn:", document.getElementById("importUsersBtn"));
    console.log(
      "importUsersModal:",
      document.getElementById("importUsersModal")
    );
    console.log("viewUserModal:", document.getElementById("viewUserModal"));
    console.log(
      "usersScreenWrapper:",
      document.getElementById("usersScreenWrapper")
    );

    // Check if modals are in the wrapper
    const wrapper = document.getElementById("usersScreenWrapper");
    if (wrapper) {
      console.log("Wrapper has", wrapper.children.length, "children");
      console.log(
        "Children:",
        Array.from(wrapper.children).map((c) => c.id || c.tagName)
      );
    }

    // Try to manually show modal
    const modal = document.getElementById("addUserModal");
    if (modal) {
      console.log("Attempting to show modal manually...");
      modal.classList.remove("hidden");
      modal.style.display = "flex";
      console.log("Modal classes:", modal.className);
      console.log("Modal display:", window.getComputedStyle(modal).display);
    }
  };

  console.log("users.js loaded and ready");
})();