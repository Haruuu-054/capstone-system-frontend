// Global variables
let studentData = null;
let enrollmentPeriodData = null;
let availableSubjects = [];
let selectedSubjects = [];
let supabaseClient = null;

// Initialize Supabase client
const SUPABASE_URL = "https://zlmrtqwyiqzcyhftplhz.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsbXJ0cXd5aXF6Y3loZnRwbGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1NTk2MzYsImV4cCI6MjA2NTEzNTYzNn0.1JUEPNsXEpEtvceV2z9lgDVhlLdPzYwgpQ48OU5ewsU";
const SERVER_URL = "https://eucpaynroll-2.onrender.com";

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  // Initialize Supabase client
  if (window.supabase) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  } else {
    console.error("❌ Supabase client not available");
    alert("System configuration error. Please refresh the page.");
    return;
  }

  setupMobileMenu();
  await checkAuthAndLoadStudentData();
  
  // Setup form handlers
  document.getElementById("enrollmentForm").addEventListener("submit", handleEnrollmentSubmit);
  document.getElementById("enrollSemester").addEventListener("change", loadAvailableSubjects);
  
  // Setup summary field updates
  document.getElementById("enrollScheme").addEventListener("change", (e) => {
    const selected = e.target.options[e.target.selectedIndex];
    document.getElementById("summaryScheme").textContent = selected.dataset.schemeName || "-";
  });

  document.getElementById("enrollSemester").addEventListener("change", (e) => {
    const selected = e.target.options[e.target.selectedIndex];
    document.getElementById("summarySemester").textContent = 
      selected.dataset.semesterName ? `${selected.dataset.semesterName} ${selected.dataset.schoolYear}` : "-";
  });
});

// Mobile menu functionality
function setupMobileMenu() {
  const mobileMenuButton = document.getElementById("mobileMenuButton");
  const closeMenu = document.getElementById("closeMenu");
  const mobileMenu = document.querySelector(".mobile-menu");
  const overlay = document.getElementById("overlay");

  function toggleMenu() {
    mobileMenu.classList.toggle("active");
    overlay.classList.toggle("active");
    if (window.innerWidth < 768) {
      document.body.style.overflow = mobileMenu.classList.contains("active") ? "hidden" : "auto";
    }
  }

  function closeMenuHandler() {
    mobileMenu.classList.remove("active");
    overlay.classList.remove("active");
    document.body.style.overflow = "auto";
  }

  mobileMenuButton?.addEventListener("click", toggleMenu);
  closeMenu?.addEventListener("click", closeMenuHandler);
  overlay?.addEventListener("click", closeMenuHandler);
}

// Tab switching
function switchTab(tabName) {
  // Hide all tabs
  document.querySelectorAll(".tab-content").forEach((tab) => {
    tab.classList.add("hidden");
  });

  // Remove active class from all buttons
  document.querySelectorAll(".tab-button").forEach((btn) => {
    btn.classList.remove("active");
  });

  // Show selected tab
  document.getElementById(`tab-${tabName}`).classList.remove("hidden");
  document.querySelector(`[data-tab="${tabName}"]`).classList.add("active");
}

// Check authentication and load student data
async function checkAuthAndLoadStudentData() {
  try {
    // Check Supabase authentication
    const { data: { session }, error } = await supabaseClient.auth.getSession();

    if (error) {
      console.error("Auth error:", error);
      throw new Error(`Auth error: ${error.message}`);
    }

    if (!session?.user) {
      console.log("No active session, redirecting to login");
      window.location.href = "login.html";
      return;
    }

    console.log("✅ Authenticated user:", session.user.email);

    // Load student data using email from Supabase session
    await loadStudentInfo(session.user.email);
    await checkEnrollmentPeriod();
    await loadEnrollmentStatus();

  } catch (err) {
    console.error("Authentication check failed:", err);
    Swal.fire({
      icon: "error",
      title: "Authentication Failed",
      text: "Please log in again.",
      confirmButtonColor: "#8f0000"
    }).then(() => {
      window.location.href = "login.html";
    });
  }
}

// Load student information using email
async function loadStudentInfo(email) {
  try {
    console.log("🔍 Fetching student data for:", email);

    // Fetch student details from API using email
    const response = await fetch(
      `${SERVER_URL}/student-profile?email=${encodeURIComponent(email)}`,
      {
        mode: "cors",
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
    
    if (!response.ok) {
      throw new Error(`Failed to fetch student data: ${response.status}`);
    }
    
    const data = await response.json();

    console.log("🔍 Raw fetched data from /student-profile:", data);

    if (!data.exists || !data.student) {
      Swal.fire({
        icon: "error",
        title: "Student Not Found",
        text: "Student record not found. Please contact the registrar.",
        confirmButtonColor: "#8f0000"
      }).then(() => {
        window.location.href = "login.html";
      });
      return;
    }

    // Transform the student data
    const s = data.student;
    const enrollment = s.enrollment || {};
    const program = s.program || {};
    const semester = enrollment.semester || {};

    studentData = {
      email: email,
      student_id: s.student_id || "N/A",
      first_name: s.first_name || "",
      last_name: s.last_name || "",
      full_name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Unknown",
      program_id: program.program_id || "",
      program_name: program.program_name || "",
      program_code: program.program_code || "",
      year_level: s.year_level || "",
      admission_year: s.admission_year || "",
      dob: s.dob || "",
      enrollment_id: enrollment.enrollment_id || "",
      enrollment_status: enrollment.status || "Not Enrolled",
      semester_name: semester.semester_name || "",
      school_year: semester.school_year || "",
    };

    console.log("✅ Transformed studentData:", studentData);
    console.log("✅ Transformed studentData:", studentData);

    // Update sidebar
    document.querySelectorAll(".student-id").forEach(el => {
      el.textContent = studentData.student_id;
    });
    document.querySelectorAll(".student-name").forEach(el => {
      el.textContent = studentData.full_name;
    });

    // Update registration form
    document.getElementById("regStudentId").value = studentData.student_id;
    document.getElementById("regFullName").value = studentData.full_name;
    document.getElementById("regEmail").value = studentData.email || "N/A";
    document.getElementById("regDob").value = studentData.dob || "N/A";
    document.getElementById("regProgram").value = studentData.program_name || "N/A";
    document.getElementById("regYearLevel").value = studentData.year_level || "N/A";
    document.getElementById("regAdmissionYear").value = studentData.admission_year || "N/A";

    // Update enrollment form
    document.getElementById("enrollStudentId").value = studentData.student_id;
    document.getElementById("enrollProgram").value = studentData.program_name || "N/A";

    await loadSemesters();
    await loadTuitionSchemes();

  } catch (error) {
    console.error("Error loading student info:", error);
    
    // More specific error messages
    if (error.message.includes("Failed to fetch")) {
      Swal.fire({
        icon: "error",
        title: "Connection Error",
        text: "Unable to connect to the server. Please check your internet connection.",
        confirmButtonColor: "#8f0000"
      });
    } else if (error.message.includes("404") || error.message.includes("not found")) {
      Swal.fire({
        icon: "error",
        title: "Student Not Found",
        text: "Your student record could not be found. Please contact the registrar.",
        confirmButtonColor: "#8f0000"
      });
    } else {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Failed to load student information. Please try again.",
        confirmButtonColor: "#8f0000"
      });
    }
  }
}

// Check enrollment period
async function checkEnrollmentPeriod() {
  try {
    const response = await fetch(`${SERVER_URL}/api/enrollment-periods/check-availability`);
    const data = await response.json();

    enrollmentPeriodData = data;

    const statusBadge = document.getElementById("enrollmentStatus");
    const infoDiv = document.getElementById("enrollmentPeriodInfo");

    if (data.available) {
      statusBadge.innerHTML = '<i class="fas fa-check-circle"></i> Open';
      statusBadge.className = "status-badge bg-green-100 text-green-700 border border-green-200";

      infoDiv.innerHTML = `
        <div class="text-center p-4 bg-green-50 border border-green-200 rounded-lg">
          <i class="fas fa-calendar-check text-green-600 text-2xl mb-2"></i>
          <p class="font-bold text-gray-900">${data.data.semesters.semester_name}</p>
          <p class="text-sm text-gray-600">${data.data.semesters.school_year}</p>
        </div>
        <div class="text-center p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <i class="fas fa-calendar-alt text-blue-600 text-2xl mb-2"></i>
          <p class="font-bold text-gray-900">Start Date</p>
          <p class="text-sm text-gray-600">${new Date(data.data.enrollment_start_date).toLocaleDateString()}</p>
        </div>
        <div class="text-center p-4 bg-orange-50 border border-orange-200 rounded-lg">
          <i class="fas fa-calendar-times text-orange-600 text-2xl mb-2"></i>
          <p class="font-bold text-gray-900">End Date</p>
          <p class="text-sm text-gray-600">${new Date(data.data.enrollment_end_date).toLocaleDateString()}</p>
        </div>
      `;
    } else {
      statusBadge.innerHTML = '<i class="fas fa-times-circle"></i> Closed';
      statusBadge.className = "status-badge bg-red-100 text-red-700 border border-red-200";

      infoDiv.innerHTML = `
        <div class="col-span-3 text-center p-6 bg-red-50 border border-red-200 rounded-lg">
          <i class="fas fa-exclamation-circle text-red-600 text-3xl mb-3"></i>
          <p class="font-bold text-gray-900 mb-2">Enrollment is Currently Closed</p>
          <p class="text-sm text-gray-600">${data.message}</p>
        </div>
      `;
    }
  } catch (error) {
    console.error("Error checking enrollment period:", error);
  }
}

// Load enrollment status
async function loadEnrollmentStatus() {
  try {
    if (!studentData || !studentData.student_id) {
      console.warn("⚠️ Student data not loaded yet");
      return;
    }

    const studentId = studentData.student_id;
    const response = await fetch(`${SERVER_URL}/api/enrollments/${studentId}`);
    const data = await response.json();

    if (data.success && data.data && data.data.length > 0) {
      const enrollment = data.data[0];
      
      document.getElementById("statusBadge").innerHTML = "Enrolled";
      document.getElementById("statusBadge").className = "status-badge bg-green-100 text-green-700 border border-green-200";
      document.getElementById("enrollmentStatusText").textContent = "✅ Enrolled";
      
      if (enrollment.semester) {
        document.getElementById("semesterInfo").textContent = 
          `${enrollment.semester.semester_name}, ${enrollment.semester.school_year}`;
        document.getElementById("regCurrentSemester").value = 
          `${enrollment.semester.semester_name}, ${enrollment.semester.school_year}`;
      }

      // Load enrolled subjects
      if (enrollment.subjects && enrollment.subjects.length > 0) {
        const totalUnits = enrollment.subjects.reduce((sum, s) => sum + (s.course_subject?.units || 0), 0);
        document.getElementById("unitsBadge").textContent = `${totalUnits} Units`;

        const coursesList = document.getElementById("coursesList");
        coursesList.innerHTML = enrollment.subjects.map(subject => `
          <div class="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <span class="text-primary">📘</span>
            <span class="text-sm font-medium text-gray-700">
              ${subject.course_subject?.subject_code} – ${subject.course_subject?.subject_name} 
              (${subject.course_subject?.units}u)
            </span>
          </div>
        `).join("");
      }
    } else {
      document.getElementById("statusBadge").innerHTML = "Not Enrolled";
      document.getElementById("statusBadge").className = "status-badge bg-yellow-100 text-yellow-700 border border-yellow-200";
      document.getElementById("enrollmentStatusText").textContent = "⏳ Pending Enrollment";
    }
  } catch (error) {
    console.error("Error loading enrollment status:", error);
  }
}

// Load semesters
async function loadSemesters() {
  try {
    const response = await fetch(`${SERVER_URL}/semesters`);
    const data = await response.json();
    
    // Handle response - check if data is array or object with data property
    const semesters = Array.isArray(data) ? data : (data.data || []);

    const select = document.getElementById("enrollSemester");
    if (!select) {
      console.warn("⚠️ enrollSemester element not found");
      return;
    }
    
    select.innerHTML = '<option value="">Select Semester</option>';

    if (!Array.isArray(semesters) || semesters.length === 0) {
      console.warn("⚠️ No semesters available");
      select.innerHTML += '<option value="" disabled>No semesters available</option>';
      return;
    }

    semesters.forEach(sem => {
      const option = document.createElement("option");
      option.value = sem.semester_id;
      option.textContent = `${sem.semester_name} - ${sem.school_year}`;
      option.dataset.semesterName = sem.semester_name;
      option.dataset.schoolYear = sem.school_year;
      select.appendChild(option);
    });
    
    console.log(`✅ Loaded ${semesters.length} semesters`);
  } catch (error) {
    console.error("Error loading semesters:", error);
  }
}

// Load tuition schemes
async function loadTuitionSchemes() {
  try {
    if (!studentData || !studentData.email) {
      console.warn("⚠️ Student data not loaded yet, cannot fetch tuition schemes");
      return;
    }

    const email = studentData.email;
    const response = await fetch(`${SERVER_URL}/tuiton-sem/tuition-schemes?email=${encodeURIComponent(email)}`);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data.success) {
      throw new Error(data.error || "Failed to fetch tuition schemes");
    }

    const schemes = data.schemes;
    const select = document.getElementById("enrollScheme");
    
    if (!select) {
      console.warn("⚠️ enrollScheme element not found");
      return;
    }
    
    select.innerHTML = '<option value="">Select Payment Scheme</option>';

    // Add installment scheme 1 if available
    if (schemes.installment_scheme_1) {
      const scheme = schemes.installment_scheme_1;
      const option = document.createElement("option");
      option.value = scheme.scheme_id;
      option.textContent = `${scheme.scheme_name} - ₱${formatCurrency(scheme.final_amount)}`;
      option.dataset.schemeName = scheme.scheme_name;
      select.appendChild(option);
    }

    // Add installment scheme 2 if available
    if (schemes.installment_scheme_2) {
      const scheme = schemes.installment_scheme_2;
      const option = document.createElement("option");
      option.value = scheme.scheme_id;
      option.textContent = `${scheme.scheme_name} - ₱${formatCurrency(scheme.final_amount)}`;
      option.dataset.schemeName = scheme.scheme_name;
      select.appendChild(option);
    }

    // Add full payment scheme if available
    if (schemes.full_payment) {
      const scheme = schemes.full_payment;
      const option = document.createElement("option");
      option.value = scheme.scheme_id;
      option.textContent = `${scheme.scheme_name} - ₱${formatCurrency(scheme.final_amount)}`;
      option.dataset.schemeName = scheme.scheme_name;
      select.appendChild(option);
    }

    console.log(`✅ Loaded ${data.total_schemes_available} tuition schemes`);
  } catch (error) {
    console.error("Error loading tuition schemes:", error);
    
    const select = document.getElementById("enrollScheme");
    if (select) {
      select.innerHTML = '<option value="">Error loading payment schemes</option>';
    }
  }
}

// Helper function to format currency
function formatCurrency(amount) {
  if (typeof amount !== 'number' || isNaN(amount)) return '0.00';
  return amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Load available subjects
async function loadAvailableSubjects() {
  const semesterId = document.getElementById("enrollSemester").value;

  if (!semesterId) {
    document.getElementById("subjectsList").innerHTML = 
      '<p class="text-sm text-gray-500">Please select a semester first</p>';
    return;
  }

  if (!studentData) {
    console.error("Student data not loaded");
    return;
  }

  try {
    const response = await fetch(
      `${SERVER_URL}/api/enrollments/available?program_id=${studentData.program_id}&year_level=${studentData.year_level}&semester_id=${semesterId}&student_id=${studentData.student_id}`
    );
    const data = await response.json();

    if (data.success) {
      availableSubjects = data.subjects;
      renderSubjectsList();
    }
  } catch (error) {
    console.error("Error loading subjects:", error);
    Swal.fire("Error", "Failed to load available subjects", "error");
  }
}

// Render subjects list
function renderSubjectsList() {
  const container = document.getElementById("subjectsList");

  if (availableSubjects.length === 0) {
    container.innerHTML = '<p class="text-sm text-gray-500">No subjects available for this semester</p>';
    return;
  }

  container.innerHTML = availableSubjects.map(subject => {
    const isEligible = subject.eligibility.can_enroll;
    const reason = subject.eligibility.reason;

    return `
      <div class="flex items-start gap-4 p-4 border-2 ${isEligible ? 'border-gray-200 hover:border-primary' : 'border-gray-100 bg-gray-50'} rounded-lg transition-all">
        <input
          type="checkbox"
          id="subject_${subject.subject_id}"
          class="subject-checkbox mt-1"
          value="${subject.subject_id}"
          data-units="${subject.units}"
          data-code="${subject.subject_code}"
          data-name="${subject.subject_name}"
          ${!isEligible ? 'disabled' : ''}
          onchange="updateSelectedSubjects()"
        />
        <label for="subject_${subject.subject_id}" class="flex-1 cursor-pointer">
          <div class="flex items-center justify-between mb-1">
            <span class="font-bold text-gray-900">${subject.subject_code}</span>
            <span class="text-sm font-semibold text-primary">${subject.units} units</span>
          </div>
          <p class="text-sm text-gray-700 mb-2">${subject.subject_name}</p>
          ${!isEligible ? `
            <div class="text-xs text-red-600 bg-red-50 px-2 py-1 rounded">
              <i class="fas fa-exclamation-circle mr-1"></i>${reason}
            </div>
          ` : ''}
          ${subject.prerequisite_id ? `
            <div class="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded mt-1">
              <i class="fas fa-info-circle mr-1"></i>Prerequisite: ${subject.prerequisite_code}
            </div>
          ` : ''}
        </label>
      </div>
    `;
  }).join("");
}

// Update selected subjects
function updateSelectedSubjects() {
  const checkboxes = document.querySelectorAll(".subject-checkbox:checked");
  selectedSubjects = Array.from(checkboxes).map(cb => ({
    subject_id: parseInt(cb.value),
    units: parseInt(cb.dataset.units),
    code: cb.dataset.code,
    name: cb.dataset.name
  }));

  const totalUnits = selectedSubjects.reduce((sum, s) => sum + s.units, 0);

  document.getElementById("selectedUnitsCount").textContent = 
    `${selectedSubjects.length} subjects selected (${totalUnits} units)`;
  document.getElementById("summarySubjects").textContent = selectedSubjects.length;
  document.getElementById("summaryUnits").textContent = totalUnits;
}

// Handle enrollment form submission
async function handleEnrollmentSubmit(e) {
  e.preventDefault();

  if (!studentData) {
    Swal.fire("Error", "Student data not loaded", "error");
    return;
  }

  const studentId = studentData.student_id;
  const semesterId = document.getElementById("enrollSemester").value;
  const schemeId = document.getElementById("enrollScheme").value;

  if (selectedSubjects.length === 0) {
    Swal.fire("Error", "Please select at least one subject", "error");
    return;
  }

  try {
    const response = await fetch(`${SERVER_URL}/api/enrollments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        student_id: studentId,
        program_id: studentData.program_id,
        scheme_id: parseInt(schemeId),
        semester_id: parseInt(semesterId),
        selected_subject_ids: selectedSubjects.map(s => s.subject_id)
      })
    });

    const data = await response.json();

    if (response.ok) {
      Swal.fire({
        icon: "success",
        title: "Enrollment Successful!",
        text: "Your enrollment has been submitted successfully.",
        confirmButtonColor: "#8f0000"
      }).then(() => {
        switchTab("overview");
        loadEnrollmentStatus();
      });
    } else {
      Swal.fire("Error", data.error || "Enrollment failed", "error");
    }
  } catch (error) {
    console.error("Error submitting enrollment:", error);
    Swal.fire("Error", "An error occurred during enrollment", "error");
  }
}