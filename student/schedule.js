// ===============================
// Schedule Data Fetcher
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
  let scheduleData = null;

  // -------------------------------
  // Initialize on Page Load
  // -------------------------------
  window.addEventListener("load", async () => {
    if (!supabaseClient) {
      console.error("❌ Supabase client not available");
      showError("System configuration error. Please refresh the page.");
      return;
    }
    await checkAuthAndLoadSchedule();
  });

  // ===============================
  // Authentication & Data Fetching
  // ===============================
  async function checkAuthAndLoadSchedule() {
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

      console.log("✅ User authenticated:", session.user.email);

      // Get student data first
      await getStudentData(session.user.email);

      // Then fetch schedule using student_id
      if (currentStudent?.student_id) {
        await fetchSchedule(currentStudent.student_id);
      }
    } catch (err) {
      console.error("Auth check failed:", err);
      showError("Authentication failed. Please log in again.");
      redirectToLogin();
    } finally {
      showLoadingState(false);
    }
  }

  async function getStudentData(email) {
    try {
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

      console.log("🔍 Raw student data from /student-profile:", data);

      if (!data.exists || !data.student) {
        showError("Student record not found. Please contact the registrar.");
        redirectToLogin();
        return;
      }

      currentStudent = transformStudentData(data.student, email);
      console.log("✅ Current student:", currentStudent);

      // Update student info in sidebar
      updateStudentInfo(currentStudent);
    } catch (err) {
      console.error("Error fetching student data:", err);
      showError("Failed to load student data. Please try again later.");
    }
  }

  function transformStudentData(s, email) {
    const enrollment = s.enrollment || {};
    const program = s.program || {};

    return {
      email,
      student_id: s.student_id || "N/A",
      first_name: s.first_name || "",
      last_name: s.last_name || "",
      full_name:
        `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Unknown",
      program_id: program.program_id || "",
      program_name: program.program_name || "",
      year_level: s.year_level || "",
      enrollment_id: enrollment.enrollment_id || "",
      enrollment_status: enrollment.status || "Not Enrolled",
    };
  }

// ===============================
  // Schedule Fetching
  // ===============================
  async function fetchSchedule(studentId) {
    try {
      console.log(`📅 Fetching schedule for student ID: ${studentId}`);

      const response = await fetch(
        `${SERVER_URL}/course/schedules/debug/student/${studentId}`,
        {
          method: "GET",
          mode: "cors",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      scheduleData = await response.json();

      console.log("=== SCHEDULE DATA FETCHED ===");
      console.log("Full schedule data:", scheduleData);
      console.log("============================");

      // Display the schedule from the details section
      displaySchedule(scheduleData.details?.schedulesForEnrolledSubjects || []);
    } catch (error) {
      console.error("❌ Error fetching schedule:", error);
      showError("Failed to load schedule. Please try again later.");
      
      const tableBody = document.getElementById("scheduleTableBody");
      if (tableBody) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="5" class="py-8 px-4 text-center">
              <i class="fas fa-exclamation-circle text-3xl text-red-500 mb-2"></i>
              <p class="text-red-600 font-semibold">Failed to load schedule</p>
              <p class="text-gray-600 text-sm mt-1">${error.message}</p>
            </td>
          </tr>
        `;
      }
    }
  }

function displaySchedule(schedule) {
  const scheduleContainer = document.getElementById("scheduleTableBody");

  if (!scheduleContainer) {
    console.error("❌ Schedule container not found");
    return;
  }

  if (!schedule || schedule.length === 0) {
    scheduleContainer.innerHTML = `
      <div class="col-span-full loading-container">
        <div class="loading-icon-wrapper">
          <i class="fas fa-calendar-times loading-icon"></i>
        </div>
        <p class="loading-text">No Classes Scheduled</p>
        <p class="loading-subtext">You are not enrolled in any subjects yet.</p>
      </div>
    `;
    return;
  }

  console.log("📋 Raw schedule data:", schedule);

  // Group schedules by subject
  const scheduleBySubject = {};

  schedule.forEach(item => {
    const subjectCode = item.course_subjects?.subject_code || 'N/A';
    const subjectName = item.course_subjects?.subject_name || 'N/A';
    const units = item.course_subjects?.units || 0;
    const room = item.room;
    const key = `${subjectCode}-${subjectName}`;

    if (!scheduleBySubject[key]) {
      scheduleBySubject[key] = {
        subject_code: subjectCode,
        subject_name: subjectName,
        units: units,
        room: room,
        schedules: []
      };
    }

    if (item.schedule_day_mapping && item.schedule_day_mapping.length > 0) {
      item.schedule_day_mapping.forEach(dayMapping => {
        scheduleBySubject[key].schedules.push({
          day: dayMapping.day_of_week,
          start_time: item.start_time,
          end_time: item.end_time
        });
      });
    }
  });

  console.log("📊 Schedule grouped by subject:", scheduleBySubject);

  scheduleContainer.innerHTML = Object.values(scheduleBySubject).map(subject => {
    // Sort schedules by day
    const dayOrder = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    subject.schedules.sort((a, b) => {
      return dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day);
    });

    // Get unique schedules
    const uniqueSchedules = subject.schedules.reduce((acc, curr) => {
      const existing = acc.find(s => s.day === curr.day);
      if (!existing) {
        acc.push(curr);
      }
      return acc;
    }, []);

    return `
      <div class="subject-card">
        <!-- Header Section -->
        <div class="subject-header">
          <h3 class="subject-code">${subject.subject_code}</h3>
          <p class="subject-name">${subject.subject_name}</p>
          <div class="units-badge">
            <i class="fas fa-graduation-cap"></i>
            <span>${subject.units} Unit${subject.units !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <!-- Details Section -->
        <div class="subject-details">
          <!-- Class Schedule -->
          <div class="detail-item">
            <div class="detail-header">
              <div class="detail-icon-wrapper">
                <i class="fas fa-calendar-alt detail-icon"></i>
              </div>
              <span class="detail-label">Class Schedule</span>
            </div>
            <div class="schedule-grid">
              ${uniqueSchedules.map(sched => `
                <div class="schedule-day">
                  <div class="day-info">
                    <div class="day-dot"></div>
                    <span class="day-name">${sched.day}</span>
                  </div>
                  <div class="time-info">
                    <i class="fas fa-clock time-icon"></i>
                    <span class="day-time">${formatTime(sched.start_time)} - ${formatTime(sched.end_time)}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- Room and Instructor Info -->
          <div class="detail-item">
            <div class="info-box">
              <div class="info-left">
                <div class="info-icon-wrapper">
                  <i class="fas fa-door-open info-icon"></i>
                </div>
                <span class="info-label">Room</span>
              </div>
              <span class="info-value">${subject.room || "TBA"}</span>
            </div>

            <div class="info-box">
              <div class="info-left">
                <div class="info-icon-wrapper">
                  <i class="fas fa-chalkboard-teacher info-icon"></i>
                </div>
                <span class="info-label">Instructor</span>
              </div>
              <span class="info-value tba">TBA</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join("");

  console.log(`✅ Displayed ${Object.keys(scheduleBySubject).length} subjects`);
}

function formatTime(time) {
  if (!time) return "TBA";

  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minutes} ${ampm}`;
}

  function updateStudentInfo(student) {
    // Update student ID
    document.querySelectorAll(".student-id").forEach((el) => {
      el.textContent = student.student_id;
    });

    // Update student name
    document.querySelectorAll(".student-name").forEach((el) => {
      el.textContent = student.full_name;
    });

    console.log("✅ Updated student info in sidebar");
  }

  // ===============================
  // Utility Functions
  // ===============================
  function formatTime(time) {
    if (!time) return "TBA";

    const [hours, minutes] = time.split(":");
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? "PM" : "AM";
    const displayHour = hour % 12 || 12;

    return `${displayHour}:${minutes} ${ampm}`;
  }

  function showLoadingState(show) {
    const tableBody = document.getElementById("scheduleTableBody");
    if (tableBody && show) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="5" class="py-8 px-4 text-center">
            <i class="fas fa-spinner fa-spin text-3xl text-primary mb-2"></i>
            <p class="text-gray-600">Loading your schedule...</p>
          </td>
        </tr>
      `;
    }
  }

  function showError(message) {
    console.error("Error:", message);
    // You can implement a better UI notification here
  }

  function redirectToLogin() {
    window.location.href = "login.html";
  }

  // Make data accessible globally for debugging
  window.getCurrentStudent = () => currentStudent;
  window.getScheduleData = () => scheduleData;
})();