// 🔥 fetch.js VERSION: 3.0 - COMPLETE FIXED VERSION
console.log("🔥 Loading fetch.js v3.0 - All Features Integrated");

// Integrated Dashboard JavaScript with Supabase Authentication
const SUPABASE_URL = "https://zlmrtqwyiqzcyhftplhz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsbXJ0cXd5aXF6Y3loZnRwbGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1NTk2MzYsImV4cCI6MjA2NTEzNTYzNn0.1JUEPNsXEpEtvceV2z9lgDVhlLdPzYwgpQ48OU5ewsU";

let currentApplicantId = null;
const supabaseClient = typeof window !== "undefined" && window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

window.supabaseClient = supabaseClient;

const SERVER_URL = "http://localhost:3000";
let currentUser = null;
let supabaseSession = null;
window.currentUser = null;

// Basic HTML escaping
function escapeHTML(input) {
  const s = String(input ?? "");
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ========== TAB SWITCHING ==========
function initializeTabSwitching() {
  const tabButtons = document.querySelectorAll('.tab-button');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(button => {
    button.addEventListener('click', function() {
      const targetTab = this.getAttribute('data-tab');
      
      // Update buttons
      tabButtons.forEach(btn => {
        btn.classList.remove('active', 'border-blue-600', 'text-blue-600');
        btn.classList.add('border-transparent', 'text-gray-500');
      });
      this.classList.add('active', 'border-blue-600', 'text-blue-600');
      this.classList.remove('border-transparent', 'text-gray-500');

      // Update content
      tabContents.forEach(content => {
        content.classList.add('hidden');
        content.classList.remove('active');
      });
      
      const targetContent = document.getElementById(`${targetTab}-tab`);
      if (targetContent) {
        targetContent.classList.remove('hidden');
        targetContent.classList.add('active');
      }
    });
  });
}

// ========== DOCUMENT LOADING FUNCTIONS ============ AUTHENTICATION FUNCTIONS ==========
window.addEventListener("load", () => {
  if (supabaseClient) {
    checkAuthAndLoadData();
  }
});

function checkAuthAndLoadData() {
  if (!supabaseClient) return;
  supabaseClient.auth.getSession()
    .then(({ data: { session }, error }) => {
      if (error || !session?.user) {
        redirectToLogin();
        return;
      }
      supabaseSession = session;
      getUserData(session.user.email);
    })
    .catch(() => redirectToLogin());
}

function redirectToLogin() {
  window.location.href = "http://localhost:3000/university-login-page/index.html";
}

function getUserData(email) {
  fetch(`${SERVER_URL}/user-details?email=${encodeURIComponent(email)}`, { mode: "cors" })
    .then(res => res.ok ? res.json() : Promise.reject())
    .then(result => {
      if (!result.exists) {
        window.location.href = "http://localhost:3000/university-login-page/verify-registration.html";
        return;
      }
      currentUser = transformUserData(result.user, email);
      window.currentUser = currentUser;
      updateUserInterface(currentUser);
    })
    .catch(error => {
      console.error("Error fetching user data:", error);
    });
}

function transformUserData(serverUser, email) {
  const fullAddress = [serverUser.street, serverUser.baranggay, serverUser.municipality, serverUser.province, serverUser.home_address]
    .filter(Boolean).join(", ");
  const rawId = serverUser.admission_id ?? serverUser.id ?? "";
  const last4 = String(rawId).slice(-4) || "0000";
  const applicantId = `ADM-${last4}`;

  return {
    email, username: serverUser.username || (email ? email.split("@")[0] : ""),
    applicant_id: applicantId, first_name: serverUser.firstname, last_name: serverUser.lastname,
    middlename: serverUser.middlename, suffix: serverUser.suffix, mobile_number: serverUser.mobile_number,
    preferred: serverUser.preferred_course, alter_course1: serverUser.alter_course_1, alter_course2: serverUser.alter_course_2,
    full_address: fullAddress, street: serverUser.street, baranggay: serverUser.baranggay,
    municipality: serverUser.municipality, province: serverUser.province, home_address: serverUser.home_address,
    birth_date: serverUser.birth_date, birth_place: serverUser.birth_place, gender: serverUser.gender,
    citizenship: serverUser.citizenship, civil_status: serverUser.civilstatus, religion: serverUser.religion,
    ethnicity: serverUser.ethnicity, last_school_attended: serverUser.last_school_attended,
    strand_taken: serverUser.strand_taken, school_type: serverUser.school_type,
    year_graduated: serverUser.year_graduated, school_address: serverUser.school_address,
    father_name: serverUser.father, father_occupation: serverUser.father_occupation,
    mother_name: serverUser.mother, mother_occupation: serverUser.mother_occupation,
    parent_contact_number: serverUser.parent_number, family_income: serverUser.family_income,
    submission_timestamp: serverUser.timestamp,
  };
}

function updateUserInterface(userData) {
  const usernameElements = document.querySelectorAll("#username");
  const displayName = userData.first_name && userData.last_name
    ? `${userData.first_name} ${userData.last_name}`
    : userData.username || "";
  usernameElements.forEach(el => el.textContent = displayName);

  const applicantIdElements = document.querySelectorAll("#applicant_id");
  applicantIdElements.forEach(el => el.textContent = userData.applicant_id);

  const emailElements = document.querySelectorAll("#email");
  emailElements.forEach(el => el.textContent = userData.email);
}

// ========== APPLICANT VIEWER CLASS ==========
window.showScreen = function(targetId) {
  document.querySelectorAll('.content-screen').forEach(screen => screen.classList.add('hidden'));
  const targetScreen = document.getElementById(targetId);
  if (targetScreen) targetScreen.classList.remove('hidden');
};

class ApplicantViewer {
  constructor() {
    this.applicants = [];
    this.filteredApplicants = [];
    this.currentView = "list";
    this.currentSort = "date-desc";
    this.currentFilter = "";
    this.currentSearch = "";
    this.initializeElements();
    this.bindEvents();
    this.loadApplicants();
  }

  initializeElements() {
    this.searchInput = document.getElementById("search-input");
    this.statusFilter = document.getElementById("status-filter");
    this.sortSelect = document.getElementById("sort-select");
    this.applicantsContainer = document.getElementById("applicants-container");
    this.applicantCount = document.getElementById("applicant-count");
    this.emptyState = document.getElementById("empty-state");
    this.loadingState = document.getElementById("loading-state");
    this.gridViewBtn = document.getElementById("grid-view");
    this.listViewBtn = document.getElementById("list-view");
    this.modal = document.getElementById("applicant-modal");
    this.listTemplate = document.getElementById("list-applicant-template");
    this.gridTemplate = document.getElementById("grid-applicant-template");
    this.statusBadgeTemplate = document.getElementById("status-badge-template");
    this.detailScreen = document.getElementById("applicantDetailScreen");
    this.detailContent = document.getElementById("applicant-detail-content");
    this.backButton = document.getElementById("backButton");
    this.downloadExcelBtn = document.getElementById("download-excel-btn");
  }

  bindEvents() {
    if (this.searchInput) this.searchInput.addEventListener("input", (e) => {
      this.currentSearch = e.target.value.toLowerCase();
      this.filterAndRenderApplicants();
    });
    if (this.statusFilter) this.statusFilter.addEventListener("change", (e) => {
      this.currentFilter = e.target.value;
      this.filterAndRenderApplicants();
    });
    if (this.sortSelect) this.sortSelect.addEventListener("change", (e) => {
      this.currentSort = e.target.value;
      this.filterAndRenderApplicants();
    });
    if (this.gridViewBtn) this.gridViewBtn.addEventListener("click", () => this.switchView("grid"));
    if (this.listViewBtn) this.listViewBtn.addEventListener("click", () => this.switchView("list"));
    if (this.backButton) this.backButton.addEventListener("click", () => {
      showScreen("admissionScreen");
      this.backButton.classList.add("hidden");
    });
    if (this.downloadExcelBtn) {
      this.downloadExcelBtn.addEventListener("click", () => this.downloadExcel());
    }
  }

  async loadApplicants() {
    this.showLoading();
    try {
      const res = await fetch(`${SERVER_URL}/applicants`, { mode: "cors" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();

      this.applicants = (Array.isArray(data) ? data : []).map(x => ({
        name: `${x.firstname || ""} ${x.middlename || ""} ${x.lastname || ""}`.trim() || "Unknown",
        id: x.id || x._id || x.applicant_id,
        email: x.email || "",
        preferredCourse: x.preferred_course || "",
        admissionId: x.admission_id || "",
        firstname: x.firstname,
        lastname: x.lastname,
        middlename: x.middlename,
        suffix: x.suffix,
        mobile_number: x.mobile_number,
        alter_course_1: x.alter_course_1,
        alter_course_2: x.alter_course_2,
        birth_date: x.birth_date,
        gender: x.gender,
        citizenship: x.citizenship,
        civilstatus: x.civilstatus,
        last_school_attended: x.last_school_attended,
        strand_taken: x.strand_taken,
        year_graduated: x.year_graduated,
        father_name: x.father,
        mother_name: x.mother,
        parent_number: x.parent_number,
        family_income: x.family_income,
        street: x.street,
        baranggay: x.baranggay,
        municipality: x.municipality,
        province: x.province,
        appliedDate: x.timestamp || x.created_at || null,
        status: x.applicant_status || "pending",
        phone: x.mobile_number || "",
      }));

      this.filteredApplicants = [...this.applicants];
      this.sortApplicants();
      this.renderApplicants();
      this.updateApplicantCount();
    } catch (e) {
      console.error("Failed to load applicants", e);
      this.showEmptyState();
    } finally {
      this.hideLoading();
    }
  }

  filterAndRenderApplicants() {
    this.filteredApplicants = this.applicants.filter(applicant => {
      const matchesSearch = !this.currentSearch ||
        applicant.name.toLowerCase().includes(this.currentSearch) ||
        applicant.email.toLowerCase().includes(this.currentSearch);
      const matchesFilter = !this.currentFilter || applicant.status === this.currentFilter;
      return matchesSearch && matchesFilter;
    });
    this.sortApplicants();
    this.renderApplicants();
    this.updateApplicantCount();
  }

  sortApplicants() {
    this.filteredApplicants.sort((a, b) => {
      switch (this.currentSort) {
        case "date-desc": return this.getTimeMs(b.appliedDate) - this.getTimeMs(a.appliedDate);
        case "date-asc": return this.getTimeMs(a.appliedDate) - this.getTimeMs(b.appliedDate);
        case "name-asc": return a.name.localeCompare(b.name);
        case "name-desc": return b.name.localeCompare(a.name);
        default: return 0;
      }
    });
  }

  renderApplicants() {
    this.applicantsContainer.innerHTML = "";
    if (this.filteredApplicants.length === 0) {
      this.showEmptyState();
      return;
    }
    this.hideEmptyState();
    if (this.currentView === "grid") {
      this.applicantsContainer.className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6";
      this.filteredApplicants.forEach(applicant => {
        this.applicantsContainer.appendChild(this.createGridApplicantCard(applicant));
      });
    } else {
      this.applicantsContainer.className = "space-y-4";
      this.filteredApplicants.forEach(applicant => {
        this.applicantsContainer.appendChild(this.createListApplicantCard(applicant));
      });
    }
  }

  createListApplicantCard(applicant) {
    const template = this.listTemplate.content.cloneNode(true);
    const card = template.querySelector(".applicant-card");
    template.querySelector(".applicant-initials").textContent = this.getInitials(applicant.name);
    template.querySelector(".applicant-name").textContent = applicant.name;
    template.querySelector(".applicant-email").textContent = applicant.email;
    template.querySelector(".applicant-date").textContent = this.formatDate(applicant.appliedDate);
    const statusBadge = this.createStatusBadge(applicant.status);
    template.querySelector(".applicant-status-badge").appendChild(statusBadge);
    card.addEventListener("click", () => this.openApplicant(applicant));
    return template;
  }

  createGridApplicantCard(applicant) {
    const template = this.gridTemplate.content.cloneNode(true);
    const card = template.querySelector(".applicant-card");
    template.querySelector(".applicant-initials").textContent = this.getInitials(applicant.name);
    template.querySelector(".applicant-name").textContent = applicant.name;
    template.querySelector(".applicant-email").textContent = applicant.email;
    template.querySelector(".applicant-date").textContent = this.formatDate(applicant.appliedDate);
    const statusBadge = this.createStatusBadge(applicant.status);
    template.querySelector(".applicant-status-badge").appendChild(statusBadge);
    card.addEventListener("click", () => this.openApplicant(applicant));
    return template;
  }

  createStatusBadge(status) {
    const template = this.statusBadgeTemplate.content.cloneNode(true);
    const badge = template.querySelector("span");
    const statusText = template.querySelector(".status-text");
    const statusConfig = {
      pending: { text: "Pending", classes: "bg-blue-100 text-blue-800" },
      accepted: { text: "Accepted", classes: "bg-green-100 text-green-800" },
      rejected: { text: "Rejected", classes: "bg-red-100 text-red-800" },
      "on-hold": { text: "On Hold", classes: "bg-yellow-100 text-yellow-800" },
    };
    const config = statusConfig[status] || statusConfig.pending;
    statusText.textContent = config.text;
    badge.className += " " + config.classes;
    return badge;
  }

  openApplicant(applicant) {
    this.showApplicantDetails(applicant);
  }

  showApplicantDetails(applicant) {
    showScreen("applicantDetailScreen");
    if (this.backButton) this.backButton.classList.remove("hidden");

    const admissionId = applicant.admissionId || applicant.admission_id || applicant.id;
    window.currentApplicantId = admissionId;
    window.currentAdmissionId = admissionId;
    window.currentApplicantEmail = applicant.email || "";

    console.log("✅ Set applicant IDs:", { currentApplicantId: window.currentApplicantId, currentAdmissionId: window.currentAdmissionId });

    if (admissionId) {
      fetchApplicantDetails(admissionId);
    }
  }

  switchView(view) {
    this.currentView = view;
    if (view === "grid") {
      this.gridViewBtn.classList.add("bg-white", "shadow-sm");
      this.listViewBtn.classList.remove("bg-white", "shadow-sm");
    } else {
      this.listViewBtn.classList.add("bg-white", "shadow-sm");
      this.gridViewBtn.classList.remove("bg-white", "shadow-sm");
    }
    this.renderApplicants();
  }

  updateApplicantCount() {
    const count = this.filteredApplicants.length;
    this.applicantCount.textContent = `${count} applicant${count !== 1 ? "s" : ""}`;
  }

  showLoading() {
    if (this.loadingState) this.loadingState.classList.remove("hidden");
    if (this.applicantsContainer) this.applicantsContainer.classList.add("hidden");
    if (this.emptyState) this.emptyState.classList.add("hidden");
  }

  hideLoading() {
    if (this.loadingState) this.loadingState.classList.add("hidden");
    if (this.applicantsContainer) this.applicantsContainer.classList.remove("hidden");
  }

  showEmptyState() {
    if (this.emptyState) this.emptyState.classList.remove("hidden");
    if (this.applicantsContainer) this.applicantsContainer.classList.add("hidden");
  }

  hideEmptyState() {
    if (this.emptyState) this.emptyState.classList.add("hidden");
    if (this.applicantsContainer) this.applicantsContainer.classList.remove("hidden");
  }

  getInitials(name) {
    return name.split(" ").map(word => word[0]).join("").toUpperCase();
  }

  getTimeMs(input) {
    if (!input) return 0;
    if (typeof input === "number") return input < 1e12 ? input * 1000 : input;
    const parsed = Date.parse(input);
    return isNaN(parsed) ? 0 : parsed;
  }

  formatDate(input) {
    const ms = this.getTimeMs(input);
    if (!ms) return "N/A";
    const date = new Date(ms);
    if (isNaN(date.getTime())) return "N/A";
    try {
      return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(date);
    } catch {
      return date.toLocaleString();
    }
  }

  downloadExcel() {
    if (typeof XLSX === 'undefined') {
      alert("Excel library (XLSX) is not loaded. Cannot download file.");
      console.error("XLSX library not found.");
      return;
    }

    // Use the currently filtered list of applicants
    const dataToExport = this.filteredApplicants.map(app => ({
      "Admission ID": app.admissionId,
      "Status": app.status,
      "Last Name": app.lastname,
      "First Name": app.firstname,
      "Middle Name": app.middlename,
      "Suffix": app.suffix,
      "Preferred Course": app.preferredCourse,
      "Alternative Course 1": app.alter_course_1,
      "Alternative Course 2": app.alter_course_2,
      "Email": app.email,
      "Mobile Number": app.mobile_number,
      "Applied Date": this.formatDate(app.appliedDate),
      "Gender": app.gender,
      "Birth Date": app.birth_date,
      "Citizenship": app.citizenship,
      "Civil Status": app.civilstatus,
      "Last School Attended": app.last_school_attended,
      "Strand": app.strand_taken,
      "Year Graduated": app.year_graduated,
      "Address": [app.street, app.baranggay, app.municipality, app.province].filter(Boolean).join(", "),
    }));

    // Create a new workbook and a worksheet
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Admissions");

    // Generate a file name and trigger the download
    XLSX.writeFile(workbook, `Admissions_List_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
}

// ========== FETCH APPLICANT DETAILS ==========
function fetchApplicantDetails(admissionId) {
  if (!admissionId) return;
  fetch(`${SERVER_URL}/applicants/${encodeURIComponent(admissionId)}`, { mode: "cors" })
    .then(res => res.ok ? res.json() : Promise.reject(new Error("HTTP " + res.status)))
    .then(json => {
      if (!json || !json.exists || !json.applicant) return;
      const a = json.applicant;
      window.currentAdmissionId = a.admission_id;

      const container = document.getElementById("applicant-detail-content");
      if (!container) return;

      // Create the complete detail view with bond pages
      container.innerHTML = createDetailView(a);

      // Populate form fields
      populateFields(container, a);

      // Load photo
      if (a.admission_id) {
        loadApplicant2x2Photo(a.admission_id);
      }

      // Initialize document selection and review
      setTimeout(() => {
        initializeDocumentSelection();
        initializeReviewFunctionality();
        // Auto-load first document
        if (a.admission_id) {
          loadTranscript(a.admission_id, ".document-preview");
        }
      }, 500);

      // Fetch notifications
      if (a.admission_id) {
        fetchApplicantNotifications(a.admission_id);
      }
    })
    .catch(err => console.error("Failed to fetch applicant details:", err));
}

function createDetailView(applicant) {
  const safeName = escapeHTML(`${applicant.firstname || ""} ${applicant.lastname || ""}`.trim());
  const preferredCourse = escapeHTML(applicant.preferred_course || "");
  const admDisplay = `ADM-${String(applicant.admission_id || "").slice(-4) || "XXXX"}`;

  return `
    <div class="space-y-6">
      <!-- Clean Navigation Tabs -->
      <div class="bg-white rounded-lg shadow-sm border border-gray-200">
        <div class="flex border-b border-gray-200">
          <button class="tab-button active px-6 py-4 text-sm font-medium border-b-2 border-blue-600 text-blue-600 transition-colors" data-tab="overview">
            <i class="fas fa-th-large mr-2"></i>Overview
          </button>
          <button class="tab-button px-6 py-4 text-sm font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 transition-colors" data-tab="documents">
            <i class="fas fa-folder-open mr-2"></i>Documents
          </button>
          <button class="tab-button px-6 py-4 text-sm font-medium border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 transition-colors" data-tab="admission-form">
            <i class="fas fa-file-alt mr-2"></i>Admission Form
          </button>
        </div>
      </div>

      <!-- Tab Content: Overview -->
      <div class="tab-content active" id="overview-tab">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Applicant Summary Card -->
          <div class="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex items-start space-x-4">
              <div class="w-20 h-20 bg-gradient-to-br from-[#8f0000] to-[#d40909] rounded-lg flex items-center justify-center shadow-md">
                <span class="text-white font-bold text-2xl">${admDisplay.split('-')[1]}</span>
              </div>
              <div class="flex-1">
                <h2 class="text-2xl font-bold text-gray-900 mb-1">${safeName}</h2>
                <div class="flex items-center text-gray-600 mb-3">
                  <i class="fas fa-graduation-cap mr-2"></i>
                  <span class="text-sm">${preferredCourse}</span>
                </div>
                <div class="flex items-center space-x-4 text-sm">
                  <div class="flex items-center text-gray-500">
                    <i class="fas fa-id-card mr-2"></i>
                    <span>${admDisplay}</span>
                  </div>
                  <div class="flex items-center text-gray-500">
                    <i class="fas fa-envelope mr-2"></i>
                    <span id="overview-email"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Quick Actions Card -->
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 class="text-lg font-semibold text-gray-900 mb-4">
              <i class="fas fa-bolt mr-2 text-yellow-500"></i>Quick Actions
            </h3>
            <div class="space-y-3">
              <button id="quick-accept" class="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center font-medium">
                <i class="fas fa-check-circle mr-2"></i>Accept
              </button>
              <button id="quick-reject" class="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center font-medium">
                <i class="fas fa-times-circle mr-2"></i>Reject
              </button>
            </div>
          </div>
        </div>

        <!-- Info Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
            <div class="flex items-center justify-between mb-3">
              <h4 class="text-sm font-semibold text-gray-700">Personal Info</h4>
              <i class="fas fa-user text-[#8f0000]"></i>
            </div>
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-gray-500">Age:</span>
                <span class="font-medium text-gray-900" id="overview-age"></span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Gender:</span>
                <span class="font-medium text-gray-900" id="overview-gender"></span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Civil Status:</span>
                <span class="font-medium text-gray-900" id="overview-civil-status"></span>
              </div>
            </div>
          </div>

          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
            <div class="flex items-center justify-between mb-3">
              <h4 class="text-sm font-semibold text-gray-700">Contact</h4>
              <i class="fas fa-phone text-green-500"></i>
            </div>
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-gray-500">Mobile:</span>
                <span class="font-medium text-gray-900" id="overview-mobile"></span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Parent:</span>
                <span class="font-medium text-gray-900" id="overview-parent-contact"></span>
              </div>
            </div>
          </div>

          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-5">
            <div class="flex items-center justify-between mb-3">
              <h4 class="text-sm font-semibold text-gray-700">Education</h4>
              <i class="fas fa-school text-purple-500"></i>
            </div>
            <div class="space-y-2 text-sm">
              <div class="flex justify-between">
                <span class="text-gray-500">School:</span>
                <span class="font-medium text-gray-900 truncate" id="overview-school"></span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Strand:</span>
                <span class="font-medium text-gray-900" id="overview-strand"></span>
              </div>
              <div class="flex justify-between">
                <span class="text-gray-500">Year:</span>
                <span class="font-medium text-gray-900" id="overview-year"></span>
              </div>
            </div>
          </div>
        </div>

        <!-- Notes Section -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
          <h3 class="text-lg font-semibold text-gray-900 mb-4">
            <i class="fas fa-comments mr-2 text-red-500"></i>Review Notes
          </h3>
          
          <div class="notes-container mb-4 max-h-80 overflow-y-auto bg-gray-50 rounded-lg p-4">
            <div class="empty-state text-center text-gray-400 py-12">
              <i class="fas fa-sticky-note text-5xl mb-3 opacity-50"></i>
              <p class="text-sm">No notes yet. Add your first review comment.</p>
            </div>
          </div>

          <div class="border-t pt-4">
            <label class="block text-sm font-medium text-gray-700 mb-2">Add Comment</label>
            <textarea id="note-input" rows="3" class="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none" placeholder="Enter your review comments..."></textarea>
            <button class="btn-add-note mt-3 w-full bg-[#8f0000] text-white py-2.5 px-4 rounded-lg hover:bg-[#e41313] transition-colors flex items-center justify-center font-medium">
              <i class="fas fa-paper-plane mr-2"></i>
              <span>Send Note</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Tab Content: Documents -->
      <div class="tab-content hidden" id="documents-tab">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- Document Preview (Larger) -->
          <div class="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div class="flex justify-between items-center mb-4">
              <h3 class="text-lg font-semibold text-gray-900">
                <i class="fas fa-eye mr-2 text-blue-500"></i>Document Preview
              </h3>
              <button class="expand-doc-btn text-gray-500 hover:text-gray-700 p-2">
                <i class="fas fa-expand text-lg"></i>
              </button>
            </div>
            
            <div class="document-preview bg-gray-100 rounded-lg flex items-center justify-center" style="height: 600px;">
              <div class="text-center text-gray-400">
                <i class="fas fa-file-alt text-6xl mb-4 opacity-50"></i>
                <p>Select a document to preview</p>
              </div>
            </div>
          </div>

          <!-- Document List (Sidebar) -->
          <div class="lg:col-span-1">
            <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 class="text-lg font-semibold text-gray-900 mb-4">
                <i class="fas fa-folder mr-2 text-yellow-500"></i>Documents
              </h3>
              
              <div class="space-y-2">
                <div class="document-item active flex items-center p-3 bg-blue-50 rounded-lg cursor-pointer hover:bg-blue-100 transition border-l-4 border-blue-500">
                  <div class="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                    <i class="fas fa-file-pdf text-red-600"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <span class="document-name font-medium text-gray-900 block truncate text-sm">Transcript</span>
                    <span class="text-xs text-gray-500">PDF Document</span>
                  </div>
                </div>
                
                <div class="document-item flex items-center p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                  <div class="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                    <i class="fas fa-file-image text-green-600"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <span class="document-name font-medium text-gray-900 block truncate text-sm">Good Moral</span>
                    <span class="text-xs text-gray-500">Image</span>
                  </div>
                </div>
                
                <div class="document-item flex items-center p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                  <div class="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                    <i class="fas fa-file-pdf text-red-600"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <span class="document-name font-medium text-gray-900 block truncate text-sm">PSA Birth Cert</span>
                    <span class="text-xs text-gray-500">PDF Document</span>
                  </div>
                </div>
                
                <div class="document-item flex items-center p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                  <div class="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                    <i class="fas fa-image text-blue-600"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <span class="document-name font-medium text-gray-900 block truncate text-sm">2x2 Photo</span>
                    <span class="text-xs text-gray-500">Image</span>
                  </div>
                </div>
                
                <div class="document-item flex items-center p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100 transition">
                  <div class="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mr-3 flex-shrink-0">
                    <i class="fas fa-file-medical text-green-600"></i>
                  </div>
                  <div class="flex-1 min-w-0">
                    <span class="document-name font-medium text-gray-900 block truncate text-sm">Medical Cert</span>
                    <span class="text-xs text-gray-500">Image</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tab Content: Admission Form -->
      <div class="tab-content hidden" id="admission-form-tab">
        ${createBondPages()}
      </div>
    </div>
  `;
}

function createBondPages() {
  return `
    <!-- Bond Page 1 -->
    <div class="bond-page bg-white rounded-lg shadow p-8">
      <div class="form-header flex justify-between items-start mb-6 border-b pb-4">
        <div class="header-left flex items-center">
          <img src="/src/images/school_logo.png" alt="Logo" class="w-12 h-12 mr-4 rounded-[50%]">
          <div>
            <h1 class="text-lg font-bold">MANUEL S. ENVERGA UNIVERSITY FOUNDATION-CANDELARIA, INC.</h1>
            <p class="text-sm text-white-600">QUEZON, PHILIPPINES</p>
          </div>
        </div>
        <div class="header-right text-right">
          <h2 class="font-bold">OFFICE OF THE</h2>
          <p class="text-sm">REGISTRAR</p>
        </div>
      </div>

      <div class="applicant-photo-container mb-6 flex justify-center">
        <div class="applicant-photo w-32 h-32 border-2 border-gray-300 flex items-center justify-center">
          <img id="applicant_2x2" src="" alt="2x2 Photo" style="display:none;" class="w-full h-full object-cover">
          <span class="text-gray-400 text-sm">2x2 Photo</span>
        </div>
      </div>

      <h2 class="text-xl font-bold text-center mb-6">Student Admission Form</h2>

      <!-- Personal Information -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Personal Information</h3>
        <div class="grid grid-cols-4 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Last Name</label><div id="lastname" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">First Name</label><div id="first_name" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Middle Name</label><div id="middle_name" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Suffix</label><div id="suffix" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-4 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Birth Date</label><div id="birth_date" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Age</label><div id="age" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Birth Place</label><div id="birth_place" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Gender</label><div id="gender" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-4 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Citizenship</label><div id="citizenship" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Civil Status</label><div id="civil_status" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Religion</label><div id="religion" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Ethnicity</label><div id="ethnicity" class="text-sm mt-1"></div></div>
        </div>
      </div>

      <!-- Address Information -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Address Information</h3>
        <div class="grid grid-cols-1 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Street</label><div id="street" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-3 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Barangay</label><div id="baranggay" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Municipality</label><div id="municipality" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Province</label><div id="province" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-2 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Mobile Number</label><div id="mobile_number" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Email</label><div id="email" class="text-sm mt-1"></div></div>
        </div>
      </div>

      <!-- Educational Background -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Educational Background</h3>
        <div class="grid grid-cols-1 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Last School Attended</label><div id="last_school_attended" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-3 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Strand Taken</label><div id="strand_taken" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">School Type</label><div id="school_type" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Year Graduated</label><div id="year_graduated" class="text-sm mt-1"></div></div>
        </div>
      </div>
    </div>

    <!-- Bond Page 2 -->
    <div class="bond-page bg-white rounded-lg shadow p-8">
      <div class="form-header flex justify-between items-start mb-6 border-b pb-4">
        <div class="header-left flex items-center">
          <img src="/src/images/school_logo.png" alt="Logo" class="w-12 h-12 mr-4 rounded-[50%]">
          <div>
            <h1 class="text-lg font-bold">MANUEL S. ENVERGA UNIVERSITY FOUNDATION-CANDELARIA, INC.</h1>
            <p class="text-sm text-white-600">QUEZON, PHILIPPINES</p>
          </div>
        </div>
        <div class="header-right text-right">
          <h2 class="font-bold">OFFICE OF THE</h2>
          <p class="text-sm">REGISTRAR</p>
        </div>
      </div>

      <!-- Educational Background Continued -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Educational Background (Continued)</h3>
        <div class="grid grid-cols-1 gap-4">
          <div><label class="text-sm font-medium text-gray-700">School Address</label><div id="school_address" class="text-sm mt-1"></div></div>
        </div>
      </div>

      <!-- Family Information -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Family Information</h3>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Father's Name</label><div id="father_name" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Father's Occupation</label><div id="father_occupation" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-2 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Mother's Name</label><div id="mother_name" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Mother's Occupation</label><div id="mother_occupation" class="text-sm mt-1"></div></div>
        </div>
        <div class="grid grid-cols-2 gap-4 mt-4">
          <div><label class="text-sm font-medium text-gray-700">Parent's Contact</label><div id="parent_contact_number" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Family Income</label><div id="family_income" class="text-sm mt-1"></div></div>
        </div>
      </div>

      <!-- Course Preferences -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">Course Preferences</h3>
        <div class="grid grid-cols-3 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Preferred Course</label><div id="preferred" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Alternative 1</label><div id="alter_course1" class="text-sm mt-1"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Alternative 2</label><div id="alter_course2" class="text-sm mt-1"></div></div>
        </div>
      </div>

      <!-- System Information -->
      <div class="form-section mb-6">
        <h3 class="text-lg font-semibold mb-3 border-b">System Information</h3>
        <div class="grid grid-cols-2 gap-4">
          <div><label class="text-sm font-medium text-gray-700">Admission ID</label><div id="admission_id" class="text-sm mt-1 text-gray-500"></div></div>
          <div><label class="text-sm font-medium text-gray-700">Submission Date</label><div id="submission_timestamp" class="text-sm mt-1 text-gray-500"></div></div>
        </div>
      </div>
    </div>
  `;
}

function populateFields(container, a) {
  const setText = (id, val) => {
    const el = container.querySelector(`#${id}`);
    if (el) el.textContent = (val !== null && val !== undefined && String(val).trim() !== "") ? val : "N/A";
  };

  const formatDate = (input) => {
    try {
      const d = new Date(input);
      if (isNaN(d.getTime())) return input || "N/A";
      return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(d);
    } catch { return input || "N/A"; }
  };

  const formatDateTime = (input) => {
    try {
      const d = new Date(input);
      if (isNaN(d.getTime())) return input || "N/A";
      return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(d);
    } catch { return input || "N/A"; }
  };

  // Overview tab fields
  setText("overview-email", a.email);
  setText("overview-age", a.age);
  setText("overview-gender", a.gender);
  setText("overview-civil-status", a.civilstatus);
  setText("overview-mobile", a.mobile_number);
  setText("overview-parent-contact", a.parent_number);
  setText("overview-school", a.last_school_attended);
  setText("overview-strand", a.strand_taken);
  setText("overview-year", a.year_graduated);

  // Bond page fields
  setText("lastname", a.lastname);
  setText("first_name", a.firstname);
  setText("middle_name", a.middlename);
  setText("suffix", a.suffix);
  setText("birth_date", a.birth_date ? formatDate(a.birth_date) : "N/A");
  setText("age", a.age);
  setText("birth_place", a.birth_place);
  setText("gender", a.gender);
  setText("citizenship", a.citizenship);
  setText("civil_status", a.civilstatus);
  setText("religion", a.religion);
  setText("ethnicity", a.ethnicity);
  setText("street", a.street);
  setText("baranggay", a.baranggay);
  setText("municipality", a.municipality);
  setText("province", a.province);
  setText("mobile_number", a.mobile_number);
  setText("email", a.email);
  setText("last_school_attended", a.last_school_attended);
  setText("strand_taken", a.strand_taken);
  setText("school_type", a.school_type);
  setText("year_graduated", a.year_graduated);
  setText("school_address", a.school_address);
  setText("father_name", a.father);
  setText("father_occupation", a.father_occupation);
  setText("mother_name", a.mother);
  setText("mother_occupation", a.mother_occupation);
  setText("parent_contact_number", a.parent_number);
  setText("family_income", a.family_income);
  setText("preferred", a.preferred_course);
  setText("alter_course1", a.alter_course_1);
  setText("alter_course2", a.alter_course_2);
  setText("admission_id", a.admission_id);
  setText("submission_timestamp", a.timestamp ? formatDateTime(a.timestamp) : "N/A");

  // Initialize tab switching
  initializeTabSwitching();
}

// ========== DOCUMENT LOADING FUNCTIONS ==========
window.loadApplicant2x2Photo = function(admission_id) {
  try {
    const container = document.getElementById("applicant-detail-content") || document;
    const img = container.querySelector("#applicant_2x2");
    const placeholder = container.querySelector(".applicant-photo span");
    if (!admission_id || !img) return;

    img.style.display = "none";
    img.removeAttribute("src");
    if (placeholder) placeholder.style.display = "";

    fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admission_id)}/photo`, { mode: "cors" })
      .then(res => res.ok ? res.json() : Promise.reject(new Error("HTTP " + res.status)))
      .then(({ photo }) => {
        if (!photo) return;
        img.src = photo.startsWith('data:') ? photo : `${photo}?t=${Date.now()}`;
        img.onload = () => {
          img.style.display = "block";
          if (placeholder) placeholder.style.display = "none";
        };
      })
      .catch(error => console.error('Fetch error:', error));
  } catch (error) {
    console.error('Error in loadApplicant2x2Photo:', error);
  }
};

async function loadTranscript(admissionId, targetSelector) {
  try {
    const response = await fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admissionId)}/transcript`);
    const result = await response.json();
    const target = document.querySelector(targetSelector);
    if (!target) return;
    
    if (result.transcript) {
      if (result.transcript.endsWith(".pdf") || result.transcript.includes(".pdf")) {
        target.innerHTML = `<iframe src="${result.transcript}" class="w-full h-full"></iframe>`;
      } else {
        target.innerHTML = `<img src="${result.transcript}?t=${Date.now()}" alt="Transcript" class="w-full h-full object-contain">`;
      }
    } else {
      target.innerHTML = `<span class="text-gray-400">No transcript found</span>`;
    }
  } catch (err) {
    console.error("Error loading transcript:", err);
  }
}

async function loadgoodmoral(admissionId, targetSelector) {
  try {
    const response = await fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admissionId)}/good-moral`);
    const result = await response.json();
    const target = document.querySelector(targetSelector);
    if (!target) return;
    
    if (result.good_moral) {
      if (result.good_moral.endsWith(".pdf") || result.good_moral.includes(".pdf")) {
        target.innerHTML = `<iframe src="${result.good_moral}" class="w-full h-full"></iframe>`;
      } else {
        target.innerHTML = `<img src="${result.good_moral}?t=${Date.now()}" alt="Good Moral" class="w-full h-full object-contain">`;
      }
    } else {
      target.innerHTML = `<span class="text-gray-400">No good moral certificate found</span>`;
    }
  } catch (err) {
    console.error("Error loading good moral:", err);
  }
}

async function loadpsa(admissionId, targetSelector) {
  try {
    const response = await fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admissionId)}/psa`);
    const result = await response.json();
    const target = document.querySelector(targetSelector);
    if (!target) return;
    
    if (result.psa) {
      if (result.psa.endsWith(".pdf") || result.psa.includes(".pdf")) {
        target.innerHTML = `<iframe src="${result.psa}" class="w-full h-full"></iframe>`;
      } else {
        target.innerHTML = `<img src="${result.psa}?t=${Date.now()}" alt="PSA" class="w-full h-full object-contain">`;
      }
    } else {
      target.innerHTML = `<span class="text-gray-400">No PSA birth certificate found</span>`;
    }
  } catch (err) {
    console.error("Error loading PSA:", err);
  }
}

async function load2x2(admissionId, targetSelector) {
  try {
    const response = await fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admissionId)}/photo`);
    const result = await response.json();
    const target = document.querySelector(targetSelector);
    if (!target) return;
    
    if (result.photo) {
      target.innerHTML = `<img src="${result.photo}?t=${Date.now()}" alt="2x2 Photo" class="w-full h-full object-contain">`;
    } else {
      target.innerHTML = `<span class="text-gray-400">No 2x2 ID picture found</span>`;
    }
  } catch (err) {
    console.error("Error loading 2x2:", err);
  }
}

async function loadmedical(admissionId, targetSelector) {
  try {
    const response = await fetch(`${SERVER_URL}/applicants/documents/${encodeURIComponent(admissionId)}/medical-certificate`);
    const result = await response.json();
    const target = document.querySelector(targetSelector);
    if (!target) return;
    
    if (result.medical_certificate) {
      if (result.medical_certificate.endsWith(".pdf") || result.medical_certificate.includes(".pdf")) {
        target.innerHTML = `<iframe src="${result.medical_certificate}" class="w-full h-full"></iframe>`;
      } else {
        target.innerHTML = `<img src="${result.medical_certificate}?t=${Date.now()}" alt="Medical" class="w-full h-full object-contain">`;
      }
    } else {
      target.innerHTML = `<span class="text-gray-400">No medical certificate found</span>`;
    }
  } catch (err) {
    console.error("Error loading medical:", err);
  }
}

// ========== NOTIFICATIONS ==========
function formatDateTimeLocal(dateStr) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";
    return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(d);
  } catch { return "N/A"; }
}

function renderNotificationsList(container, notifications) {
  if (!container) return;
  container.innerHTML = "";

  if (!Array.isArray(notifications) || notifications.length === 0) {
    container.innerHTML = `
      <div class="empty-state text-center text-gray-400 py-12">
        <i class="fas fa-sticky-note text-5xl mb-3 opacity-50"></i>
        <p class="text-sm">No notes yet. Add your first review comment.</p>
      </div>
    `;
    return;
  }

  notifications.forEach(n => {
    const noteEl = document.createElement("div");
    noteEl.className = "bg-white p-4 rounded-lg mb-3 shadow-sm border border-gray-200";
    noteEl.innerHTML = `
      <div class="flex justify-between items-start mb-2">
        <span class="font-semibold text-sm text-gray-900">System</span>
        <span class="text-xs text-gray-500">${formatDateTimeLocal(n.created_at)}</span>
      </div>
      <div class="text-sm text-gray-700">${escapeHTML(n.message || "")}</div>
    `;
    container.appendChild(noteEl);
  });
}

async function fetchApplicantNotifications(admissionId) {
  try {
    if (!admissionId) return;
    const notesContainer = document.querySelector(".notes-container");
    if (!notesContainer) return;

    notesContainer.innerHTML = '<div class="text-gray-400 text-sm">Loading notes...</div>';

    const res = await fetch(`${SERVER_URL}/notifications/${encodeURIComponent(admissionId)}`, { mode: "cors" });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 404) {
        renderNotificationsList(notesContainer, []);
        return;
      }
      throw new Error(data.message || `HTTP ${res.status}`);
    }

    const list = Array.isArray(data.notifications) ? data.notifications : [];
    renderNotificationsList(notesContainer, list);
  } catch (err) {
    console.error("Failed to fetch notifications:", err);
  }
}

// ========== DOCUMENT SELECTION ==========
function initializeDocumentSelection() {
  const documentItems = document.querySelectorAll(".document-item");
  
  documentItems.forEach((item, index) => {
    const newItem = item.cloneNode(true);
    item.parentNode.replaceChild(newItem, item);
  });

  const newDocumentItems = document.querySelectorAll(".document-item");

  newDocumentItems.forEach((item, index) => {
    item.addEventListener("click", function() {
      newDocumentItems.forEach(i => i.classList.remove("active", "bg-blue-50", "border-blue-500"));
      this.classList.add("active", "bg-blue-50", "border-l-4", "border-blue-500");

      const admissionId = window.currentAdmissionId;
      const previewContainer = document.querySelector(".document-preview");

      if (!previewContainer) return;

      previewContainer.innerHTML = '<div class="flex items-center justify-center h-full"><i class="fas fa-spinner fa-spin text-gray-400 text-2xl"></i></div>';

      setTimeout(() => {
        switch(index) {
          case 0: loadTranscript(admissionId, ".document-preview"); break;
          case 1: loadgoodmoral(admissionId, ".document-preview"); break;
          case 2: loadpsa(admissionId, ".document-preview"); break;
          case 3: load2x2(admissionId, ".document-preview"); break;
          case 4: loadmedical(admissionId, ".document-preview"); break;
        }
      }, 100);
    });
  });
}

// ========== REVIEW FUNCTIONALITY ==========
function initializeReviewFunctionality() {
  console.log("🔧 Initializing review functionality...");
  
  setTimeout(() => {
    const noteTextarea = document.querySelector("#note-input");
    const addNoteButton = document.querySelector(".btn-add-note");
    const notesContainer = document.querySelector(".notes-container");
    const acceptButton = document.getElementById("btn-accept-status");
    const rejectButton = document.getElementById("btn-reject-status");
    const quickAcceptButton = document.getElementById("quick-accept");
    const quickRejectButton = document.getElementById("quick-reject");
    const quickHoldButton = document.getElementById("quick-hold");

    console.log("Elements found:", {
      noteTextarea: !!noteTextarea,
      addNoteButton: !!addNoteButton,
      notesContainer: !!notesContainer,
      acceptButton: !!acceptButton,
      rejectButton: !!rejectButton,
      quickButtons: !!(quickAcceptButton && quickRejectButton && quickHoldButton)
    });

    // Quick Action Buttons (Overview tab)
    if (quickAcceptButton) {
      quickAcceptButton.addEventListener("click", function(e) {
        e.preventDefault();
        console.log("✅ Quick Accept clicked");
        updateStatus(window.currentAdmissionId, "accepted");
      });
    }

    if (quickRejectButton) {
      quickRejectButton.addEventListener("click", function(e) {
        e.preventDefault();
        console.log("❌ Quick Reject clicked");
        updateStatus(window.currentAdmissionId, "rejected");
      });
    }

    if (quickHoldButton) {
      quickHoldButton.addEventListener("click", function(e) {
        e.preventDefault();
        console.log("⏸️ Quick Hold clicked");
        updateStatus(window.currentAdmissionId, "on-hold");
      });
    }

    // Accept button (Documents tab)
    if (acceptButton) {
      acceptButton.addEventListener("click", function(e) {
        e.preventDefault();
        console.log("✅ Accept clicked");
        updateStatus(window.currentAdmissionId, "accepted");
      });
    }

    // Reject button (Documents tab)
    if (rejectButton) {
      rejectButton.addEventListener("click", function(e) {
        e.preventDefault();
        console.log("❌ Reject clicked");
        updateStatus(window.currentAdmissionId, "rejected");
      });
    }

    // Add note button
    if (addNoteButton && noteTextarea) {
      const newBtn = addNoteButton.cloneNode(true);
      addNoteButton.parentNode.replaceChild(newBtn, addNoteButton);

      newBtn.addEventListener("click", async function(e) {
        e.preventDefault();
        const note = (noteTextarea.value || "").trim();
        
        if (!note) {
          alert("Please enter a note before sending.");
          return;
        }

        const prevHtml = newBtn.innerHTML;
        newBtn.disabled = true;
        newBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i><span>Sending...</span>';

        const recipient = window.currentApplicantEmail || "";

        if (!recipient) {
          alert("❌ Cannot send note: Applicant email not found.");
          newBtn.disabled = false;
          newBtn.innerHTML = prevHtml;
          return;
        }

        try {
          const resp = await fetch(`${SERVER_URL}/api/email/send-email`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: recipient,
              subject: "New Note from Admissions",
              text: note,
              html: `<p>${escapeHTML(note)}</p>`,
            }),
            mode: "cors",
          });

          const data = await resp.json().catch(() => ({}));

          if (resp.ok && data.success) {
            alert("✅ Note sent successfully!");
            
            // Add note to UI
            const now = new Date();
            const dateString = now.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) +
              " " + now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

            const noteElement = document.createElement("div");
            noteElement.className = "bg-white p-4 rounded-lg mb-3 shadow-sm border border-gray-200";
            noteElement.innerHTML = `
              <div class="flex justify-between items-start mb-2">
                <span class="font-semibold text-sm text-gray-900">Admission Officer</span>
                <span class="text-xs text-gray-500">${dateString}</span>
              </div>
              <div class="text-sm text-gray-700">${escapeHTML(note)}</div>
            `;

            if (notesContainer) {
              const emptyState = notesContainer.querySelector(".empty-state");
              if (emptyState) emptyState.remove();
              notesContainer.appendChild(noteElement);
              noteElement.scrollIntoView({ behavior: "smooth" });
            }

            noteTextarea.value = "";

            // Refresh notifications
            const admId = window.currentAdmissionId;
            if (admId) {
              setTimeout(() => fetchApplicantNotifications(admId), 500);
            }
          } else {
            throw new Error(data.message || "Failed to send");
          }
        } catch (err) {
          console.error("❌ Failed to send note:", err);
          alert("Failed to send email: " + (err.message || ""));
        }

        newBtn.disabled = false;
        newBtn.innerHTML = prevHtml;
      });
    }

    console.log("✅ Review functionality initialized");
  }, 300);
}

// ========== UPDATE STATUS FUNCTION - FIXED ==========
async function updateStatus(admissionId, newStatus) {
  const actualAdmissionId = admissionId || window.currentAdmissionId || window.currentApplicantId;
  
  if (!actualAdmissionId) {
    alert("❌ No applicant selected!");
    console.error("No admission ID available");
    return;
  }
  
  console.log("🔄 Updating applicant status...");
  console.log("  Admission ID:", actualAdmissionId);
  console.log("  New Status:", newStatus);
  console.log("  Endpoint:", `${SERVER_URL}/applicants/status/${actualAdmissionId}`);
  
  try {
    const url = `${SERVER_URL}/applicants/status/${encodeURIComponent(actualAdmissionId)}`;
    
    const response = await fetch(url, {
      method: "PATCH",
      headers: { 
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ status: newStatus }),
      mode: "cors",
    });

    console.log("📥 Response status:", response.status);

    const result = await response.json();
    console.log("📥 Response data:", result);

    if (response.ok && result.success) {
      alert(`✅ Applicant status updated to: ${newStatus}`);
      
      if (window.currentAdmissionId) {
        setTimeout(() => fetchApplicantDetails(window.currentAdmissionId), 500);
      }
    } else {
      const errorMsg = result.message || "Failed to update status";
      alert(`❌ Error: ${errorMsg}`);
    }
  } catch (err) {
    console.error("❌ Request failed:", err);
    alert(`❌ Network error: ${err.message}`);
  }
}

window.updateStatus = updateStatus;

// ========== DOM CONTENT LOADED ==========
document.addEventListener("DOMContentLoaded", () => {
  console.log("📄 DOM Content Loaded - Initializing ApplicantViewer");
  new ApplicantViewer();
  
  const params = new URLSearchParams(window.location.search);
  const admission_id = params.get("id");
  if (admission_id) {
    fetchApplicantDetails(admission_id);
  }
});

console.log("✅ fetch.js v3.0 loaded successfully");