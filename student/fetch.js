// ===============================
// Student Dashboard Data Fetcher (COMPLETED WITH GWA CALCULATION)
// ===============================

(async () => {
  // -------------------------------
  // Configuration
  // -------------------------------
  const SUPABASE_URL = "https://zlmrtqwyiqzcyhftplhz.supabase.co";
  const SUPABASE_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsbXJ0cXd5aXF6Y3loZnRwbGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1NTk2MzYsImV4cCI6MjA2NTEzNTYzNn0.1JUEPNsXEpEtvceV2z9lgDVhlLdPzYwgpQ48OU5ewsU";
  const SERVER_URL = "https://eucpaynroll-2.onrender.com";

  const supabaseClient =
    window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY) || null;

  // -------------------------------
  // Global Variables
  // -------------------------------
  let currentStudent = null;
  let supabaseSession = null;

  // -------------------------------
  // Initialize on Page Load
  // -------------------------------
  window.addEventListener("load", async () => {
    if (!supabaseClient) {
      console.error("❌ Supabase client not available");
      showErrorMessage("System configuration error. Please refresh the page.");
      return;
    }
    await checkAuthAndLoadStudentData();
  });

  // ===============================
  // Authentication & Data Fetching
  // ===============================
  async function checkAuthAndLoadStudentData() {
    try {
      showLoadingState(true);

      const {
        data: { session },
        error,
      } = await supabaseClient.auth.getSession();

      if (error) throw new Error(`Auth error: ${error.message}`);
      if (!session?.user) {
        redirectToLogin();
        return;
      }

      supabaseSession = session;
      await getStudentData(session.user.email);
    } catch (err) {
      console.error("Auth check failed:", err);
      showErrorMessage("Authentication failed. Please log in again.");
      redirectToLogin();
    } finally {
      showLoadingState(false);
    }
  }

  async function getStudentData(email) {
    try {
      showLoadingState(true);

      const res = await fetch(
        `${SERVER_URL}/student-profile?email=${encodeURIComponent(email)}`,
        {
          mode: "cors",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const data = await res.json();

      console.log("🔍 Raw fetched data from /student-profile:", data);

      if (!data.exists || !data.student) {
        alert("Student record not found. Please contact the registrar.");
        redirectToLogin();
        return;
      }

      currentStudent = transformStudentData(data.student, email);
      console.log("✅ Transformed currentStudent object:", currentStudent);

      updateStudentInterface(currentStudent);
      updateEnrollmentStatusUI(currentStudent);
    } catch (err) {
      console.error("Error fetching student data:", err);
      showErrorMessage("Failed to load student data. Please try again later.");
    } finally {
      showLoadingState(false);
    }
  }

  // ===============================
  // Data Transformation
  // ===============================
  function transformStudentData(s, email) {
    // Safe data extraction with fallbacks
    const enrollment = s.enrollment || {};
    const program = s.program || {};
    const department = s.department || {};
    const account = s.account || {};
    const semester = enrollment.semester || {};
    const tuitionScheme = enrollment.tuition_scheme || {};

    return {
      email,
      student_id: s.student_id || "N/A",
      user_id: s.user_id || "",
      username: s.username || "",
      first_name: s.first_name || "",
      last_name: s.last_name || "",
      full_name:
        `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Unknown",
      program_id: program.program_id || "",
      program_code: program.program_code || "",
      program_name: program.program_name || "",
      preferred_course: program.program_name || "",
      department_id: department.department_id || "",
      department_code: department.department_code || "",
      department_name: department.department_name || "",
      year_level: s.year_level || "",
      admission_year: s.admission_year || "",
      enrollment_id: enrollment.enrollment_id || "",
      enrollment_status: enrollment.status || "Not Enrolled",
      semester_name: semester.semester_name || "",
      school_year: semester.school_year || "",
      tuition_scheme: tuitionScheme.scheme_name || "",
      tuition_amount: tuitionScheme.amount || 0,
      account_id: account.account_id || "",
      account_balance: account.total_balance || 0,
      account_last_updated: account.last_updated || "",
      subjects: enrollment.subjects || [],
      birth_date: s.dob || "",
      dob: s.dob || "",
      created_at: s.created_at || "",
    };
  }

  // ===============================
  // Enrollment Status Functions
  // ===============================
  function getCurrentSemester() {
    const now = new Date();
    const month = now.getMonth() + 1;

    if (month >= 8 && month <= 12) {
      return "1st Semester";
    } else if (month >= 1 && month <= 5) {
      return "2nd Semester";
    } else {
      return "Summer";
    }
  }

  function getNextSemester(currentSemester) {
    const semesterMap = {
      "1st Semester": "2nd Semester",
      "2nd Semester": "Summer",
      Summer: "1st Semester (Next Year)",
    };
    return semesterMap[currentSemester] || "2nd Semester";
  }

  function redirectToEnrollment() {
    window.location.href = "enrolmentForm.html";
  }

  function updateEnrollmentStatusUI(student) {
    const currentSemester = getCurrentSemester();
    const studentSemester = student.semester_name;
    const enrollmentStatus = student.enrollment_status;

    const isEnrolledForCurrent =
      studentSemester === currentSemester &&
      (enrollmentStatus === "Enrolled" || enrollmentStatus === "Active");

    const statusBadge = document.getElementById("enrollment_status");
    const statusDetail = document.getElementById("enrollment_status_detail");
    const activeBadge = statusDetail?.nextElementSibling;

    console.log("📊 Enrollment Status Check:", {
      currentSemester,
      studentSemester,
      enrollmentStatus,
      isEnrolledForCurrent,
    });

    if (isEnrolledForCurrent) {
      const nextSemester = getNextSemester(currentSemester);

      if (statusDetail) {
        statusDetail.textContent = `Enroll now for ${nextSemester}`;
        statusDetail.className =
          "text-base sm:text-lg font-bold text-orange-600 cursor-pointer hover:text-orange-700";
        statusDetail.onclick = redirectToEnrollment;
      }

      if (activeBadge) {
        activeBadge.innerHTML = `<i class="fas fa-calendar-plus mr-1 cursor-pointer"></i>Enroll Now`;
        activeBadge.className =
          "inline-block mt-2 bg-orange-100 text-orange-800 text-xs font-bold px-3 py-1 rounded-full cursor-pointer hover:bg-orange-200 transition-colors";
        activeBadge.onclick = redirectToEnrollment;
      }

      addEnrollmentNotice(nextSemester);
    } else if (enrollmentStatus && enrollmentStatus !== "Not Enrolled") {
      console.log("ℹ️ Student has enrollment but not for current semester");
    } else {
      if (statusBadge) {
        statusBadge.innerHTML = `<i class="fas fa-exclamation-triangle mr-1"></i>Not Enrolled`;
        statusBadge.className =
          "status-badge bg-gradient-to-r from-red-500 to-rose-500 text-white text-xs md:text-sm font-bold px-3 sm:px-4 py-2 rounded-full shadow-md";
      }

      if (statusDetail) {
        statusDetail.textContent = `Enroll now for ${currentSemester}`;
        statusDetail.className =
          "text-base sm:text-lg font-bold text-red-600 cursor-pointer hover:text-red-700";
        statusDetail.onclick = redirectToEnrollment;
      }

      if (activeBadge) {
        activeBadge.innerHTML = `<i class="fas fa-exclamation-circle mr-1 cursor-pointer"></i>Action Required`;
        activeBadge.className =
          "inline-block mt-2 bg-red-100 text-red-800 text-xs font-bold px-3 py-1 rounded-full cursor-pointer hover:bg-red-200 transition-colors";
        activeBadge.onclick = redirectToEnrollment;
      }
    }
  }

  function addEnrollmentNotice(nextSemester) {
    const noticesContainer = document.querySelector(".space-y-3");

    if (!noticesContainer) {
      console.warn("⚠️ Important Notices container not found");
      return;
    }

    const existingNotice = noticesContainer.querySelector(".enrollment-notice");
    if (existingNotice) return;

    const notice = document.createElement("div");
    notice.className =
      "enrollment-notice p-3 rounded-lg bg-green-50 border border-green-100 cursor-pointer hover:bg-green-100 transition-all";
    notice.innerHTML = `
      <p class="text-xs font-bold text-green-600 mb-1 flex items-center">
        <i class="fas fa-graduation-cap mr-1"></i>
        Enrollment Available
      </p>
      <p class="text-xs text-gray-700">
        Click here to enroll for ${nextSemester}
      </p>
    `;

    notice.onclick = redirectToEnrollment;
    noticesContainer.insertBefore(notice, noticesContainer.firstChild);
    console.log(`✅ Added enrollment notice for ${nextSemester}`);
  }

  // ===============================
  // UI Update Functions
  // ===============================
  function updateStudentInterface(student) {
    const fields = {
      "#student_id, .student-id, #student-id": student.student_id,
      "#student_name, .student-name, #student-name": student.full_name,
      "#first_name, .first-name": student.first_name,
      "#last_name, .last-name": student.last_name,
      "#student_email, .student-email": student.email,
      "#student_course, .student-course":
        student.program_name || student.preferred_course,
      "#program_code, .program-code": student.program_code,
      "#department, .department": student.department_name,
      "#year_level, .year-level": `Year ${student.year_level}`,
      "#enrollment_status, .enrollment-status": student.enrollment_status,
      "#account_balance, .account-balance": formatCurrency(
        student.account_balance
      ),
      "#semester, .semester": student.semester_name,
      "#school_year, .school-year": student.school_year,
      "#semester_name, .semester-name": student.semester_name,
      "#enrollment_status_detail, .enrollment-status-detail":
        student.enrollment_status,
      "#year_level_detail, .year-level-detail": `Year ${student.year_level}`,
      "#account_balance_sidebar, .account-balance-sidebar": formatCurrency(
        student.account_balance
      ),
      "#birth_date": formatDate(student.birth_date),
      "#dob": formatDate(student.dob),
      "#admission_year": student.admission_year,
      "#tuition_scheme": student.tuition_scheme,
      "#tuition_amount": formatCurrency(student.tuition_amount),
    };

    for (const [selector, value] of Object.entries(fields)) {
      document.querySelectorAll(selector).forEach((el) => {
        el.textContent = value || "N/A";
      });
    }

    renderSubjectsTable(student.subjects || []);
  }

  function renderSubjectsTable(subjects) {
    const tbody = document.getElementById("subjectsTableBody");
    if (!tbody) {
      console.warn("❌ Subjects table body not found");
      return;
    }

    console.log("🎯 Rendering subjects table with data:", subjects);

    tbody.innerHTML = "";

    if (subjects.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="text-center py-6 text-gray-500 italic">
            No subjects found for this enrollment.
          </td>
        </tr>`;
      return;
    }

    // Initialize GWA calculation
    let totalGradePoints = 0;
    let totalUnits = 0;
    let hasValidGrades = false;

    subjects.forEach((sub, index) => {
      const course = sub.course_subjects || {};
      const subjectCode = course.subject_code || "N/A";
      const subjectName = course.subject_name || "N/A";
      const unitsStr = course.units ?? "-";
      const finalGrade = sub.final_grade ?? "-";
      const status = sub.status || "Enrolled";

      // Parse numeric values
      const unitsNum = parseFloat(unitsStr);
      const gradeNum = parseFloat(finalGrade);
      const isValidUnits = !isNaN(unitsNum) && unitsNum > 0;
      const isValidGrade = !isNaN(gradeNum);

      // Accumulate for GWA
      if (isValidGrade && isValidUnits) {
        totalGradePoints += gradeNum * unitsNum;
        totalUnits += unitsNum;
        hasValidGrades = true;
      }

      console.log(`📖 Subject ${index + 1}:`, {
        subjectCode,
        subjectName,
        unitsStr,
        finalGrade,
        status,
        unitsNum,
        gradeNum,
        isValidUnits,
        isValidGrade,
      });

      const tr = document.createElement("tr");
      tr.className =
        "activity-item hover:bg-white/40 transition-all duration-300";

      // Determine badge styling
      let remarks = status;
      let badgeClass = "bg-gradient-to-r from-blue-500 to-blue-600";

      if (remarks === "Passed" || (isValidGrade && gradeNum <= 3.0)) {
        badgeClass = "bg-gradient-to-r from-green-500 to-emerald-500";
        remarks = "Passed";
      } else if (remarks === "Failed" || (isValidGrade && gradeNum > 3.0)) {
        badgeClass = "bg-gradient-to-r from-red-500 to-rose-500";
        remarks = "Failed";
      } else if (remarks === "Incomplete" || finalGrade === "-") {
        badgeClass = "bg-gradient-to-r from-yellow-500 to-amber-500";
        remarks = finalGrade === "-" ? "Pending" : "Incomplete";
      }

      tr.innerHTML = `
        <td class="py-3 md:py-4 px-4 md:px-6 border-b border-white/20 font-medium">${subjectCode}</td>
        <td class="py-3 md:py-4 px-4 md:px-6 border-b border-white/20">${subjectName}</td>
        <td class="py-3 md:py-4 px-4 md:px-6 border-b border-white/20 text-center">${unitsStr}</td>
        <td class="py-3 md:py-4 px-4 md:px-6 border-b border-white/20 text-center font-bold text-primary">
          ${finalGrade}
        </td>
        <td class="py-3 md:py-4 px-4 md:px-6 border-b border-white/20 text-center">
          <span class="status-badge ${badgeClass} text-white text-xs md:text-sm font-bold px-3 md:px-4 py-1 md:py-2 rounded-full shadow-md">
            ${remarks}
          </span>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Add GWA row if we have valid grades
    if (hasValidGrades && totalUnits > 0) {
      const gwa = (totalGradePoints / totalUnits).toFixed(2);
      console.log(`✅ Calculated GWA: ${gwa} (based on ${totalUnits} units)`);

      const gwaTr = document.createElement("tr");
      gwaTr.className =
        "gwa-row bg-gray-50 border-t-2 border-gray-300 font-bold";
      gwaTr.innerHTML = `
        <td colspan="3" class="py-3 md:py-4 px-4 md:px-6 text-right text-gray-700">
          General Weighted Average (GWA):
        </td>
        <td class="py-3 md:py-4 px-4 md:px-6 text-center font-bold text-blue-700 text-lg">
          ${gwa}
        </td>
        <td class="py-3 md:py-4 px-4 md:px-6 text-center">
          <span class="status-badge bg-gradient-to-r from-[#8f0000] to-[#FFD700] text-white text-xs md:text-sm font-bold px-3 md:px-4 py-1 md:py-2 rounded-full shadow-md">
            ${getGWARemarks(parseFloat(gwa))}
          </span>
        </td>
      `;
      tbody.appendChild(gwaTr);
    }
  }

  function getGWARemarks(gwa) {
    if (gwa <= 1.3) return "University scholar";
    if (gwa <= 1.5) return "With High Honors";
    if (gwa <= 1.75) return "Dean's Lister";
    if (gwa <= 3.0) return "Passed";
    return "Failed";
  }

  // ===============================
  // Utility Functions
  // ===============================
  function formatCurrency(amount) {
    if (typeof amount !== "number" || isNaN(amount)) {
      return "₱0.00";
    }
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(amount);
  }

  function formatDate(dateString) {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  }

  function redirectToLogin() {
    window.location.href = "login.html";
  }

  function showLoadingState(show) {
    // Implement your loading indicator logic here
    const loader = document.getElementById("loadingIndicator");
    if (loader) {
      loader.style.display = show ? "block" : "none";
    }
  }

  function showErrorMessage(message) {
    // Implement your error message display logic here
    console.error("Error:", message);
    alert(message); // Replace with better UI notification
  }

  window.getCurrentStudent = () => currentStudent;
  window.getSupabaseSession = () => supabaseSession;
})();
