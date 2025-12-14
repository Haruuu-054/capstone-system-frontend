// ============================================
// ENROLLMENTDETAILS.JS - UPDATED FOR AUTO YEAR LEVEL CALCULATION
// ============================================

document.addEventListener("DOMContentLoaded", () => {
  const checkStudentData = setInterval(() => {
    const student = window.getCurrentStudent?.();

    if (student) {
      clearInterval(checkStudentData);
      console.log("✅ Authenticated student found:", student);

      // Display student info
      document.querySelector("#student_name").textContent = student.full_name;
      document.querySelector("#student_id").textContent = student.student_id;
      document.querySelector("#student_course").textContent = student.program_name;
      document.querySelector("#email").textContent = student.email;
      document.querySelector("#year_level").textContent = student.year_level;

      // ✅ CHECK ENROLLMENT AVAILABILITY
      checkEnrollmentAvailability();

      // ✅ Fetch last semester subjects
      fetchLastSemesterSubjects(student.email);
      
      // ✅ Fetch next semester subjects
      fetchNextSemesterSubjects(student.email);
      
      // ✅ Fetch tuition schemes
      fetchTuitionSchemes(student.email);
      
      // ✅ NEW: Check enrollment eligibility with auto year level
      checkEnrollmentEligibility(student.student_id);
    }
  }, 300);
});

// ============================================
// ✅ NEW: Check enrollment eligibility with auto year level calculation
// ============================================
async function checkEnrollmentEligibility(studentId) {
  try {
    const enrollmentPeriod = window.currentEnrollmentPeriod;
    if (!enrollmentPeriod) {
      console.warn("⚠️ No enrollment period available yet");
      return;
    }

    const semesterId = enrollmentPeriod.semester_id || enrollmentPeriod.semesters?.semester_id;
    if (!semesterId) {
      console.error("❌ No semester_id found in enrollment period");
      return;
    }

    console.log("🔍 Checking enrollment eligibility:", { studentId, semesterId });

    // ✅ Call check-eligibility WITHOUT year_level - backend will calculate it
    const response = await fetch(
      `https://eucpaynroll-2.onrender.com/api/enrollments/check-eligibility?student_id=${studentId}&semester_id=${semesterId}`
    );

    const result = await response.json();
    console.log("📋 Eligibility result:", result);

    if (result.canEnroll) {
      // ✅ Store the auto-calculated year level
      window.calculatedYearLevel = result.yearLevel;
      
      console.log(`✅ Student can enroll in Year ${result.yearLevel}`);
      console.log(`📊 Progression type: ${result.yearLevelInfo?.progressionType}`);
      
      // ✅ Display year level info to user
      displayYearLevelInfo(result.yearLevelInfo);
      
    } else {
      console.warn(`⚠️ Student cannot enroll: ${result.message}`);
      
      // Show warning message to user
      showEnrollmentWarning(result);
    }

  } catch (error) {
    console.error("❌ Error checking eligibility:", error);
  }
}

// ✅ NEW: Display year level progression info to user
function displayYearLevelInfo(yearLevelInfo) {
  if (!yearLevelInfo) return;

  const yearLevelDisplay = document.getElementById("year_level");
  if (!yearLevelDisplay) return;

  let progressionIcon = "";
  let progressionText = "";
  let colorClass = "text-gray-700";

  switch (yearLevelInfo.progressionType) {
    case "new_student":
      progressionIcon = "🎓";
      progressionText = "New Student - Starting Year 1";
      colorClass = "text-blue-600";
      break;
    case "same_year_progression":
      progressionIcon = "↔️";
      progressionText = `Continuing Year ${yearLevelInfo.yearLevel} (2nd Semester)`;
      colorClass = "text-green-600";
      break;
    case "year_advancement":
      progressionIcon = "⬆️";
      progressionText = `Advancing to Year ${yearLevelInfo.yearLevel}`;
      colorClass = "text-purple-600";
      break;
  }

  // Update the display with progression info
  yearLevelDisplay.innerHTML = `
    <span class="font-bold">${yearLevelInfo.yearLevel}</span>
    <span class="${colorClass} text-sm ml-2">${progressionIcon} ${progressionText}</span>
  `;

  // Show a notification if advancing to next year
  if (yearLevelInfo.progressionType === "year_advancement" && typeof Swal !== 'undefined') {
    Swal.fire({
      icon: 'success',
      title: 'Congratulations!',
      html: `
        <div class="text-left">
          <p class="mb-3 text-lg">🎉 You're advancing to <strong>Year ${yearLevelInfo.yearLevel}</strong>!</p>
          ${yearLevelInfo.lastEnrollment ? `
            <div class="bg-gray-50 p-3 rounded-lg text-sm">
              <p><strong>Last Completed:</strong> Year ${yearLevelInfo.lastEnrollment.yearLevel}, ${yearLevelInfo.lastEnrollment.semester}</p>
              <p><strong>School Year:</strong> ${yearLevelInfo.lastEnrollment.schoolYear}</p>
            </div>
          ` : ''}
        </div>
      `,
      confirmButtonText: 'Continue Enrollment'
    });
  }
}

// ✅ NEW: Show warning if student cannot enroll
function showEnrollmentWarning(result) {
  const enrollmentForm = document.getElementById("enrollment-form");
  const messageEl = document.getElementById("enrollment-message");

  if (enrollmentForm) enrollmentForm.style.display = "none";

  if (messageEl) {
    messageEl.style.display = "block";
    
    let icon = "⚠️";
    let title = "Cannot Enroll";
    let bgColor = "bg-yellow-50 border-yellow-200";

    if (result.reason === "already_enrolled") {
      icon = "✅";
      title = "Already Enrolled";
      bgColor = "bg-blue-50 border-blue-200";
    }

    messageEl.innerHTML = `
      <div class="text-center ${bgColor} rounded-2xl p-8 border-2">
        <div class="text-6xl mb-4">${icon}</div>
        <h3 class="text-2xl font-bold text-gray-800 mb-2">${title}</h3>
        <p class="text-gray-600 mb-4">${result.message}</p>
        ${result.yearLevel ? `
          <div class="bg-white p-4 rounded-xl mb-4">
            <p class="text-sm text-gray-600">
              <strong>Expected Year Level:</strong> Year ${result.yearLevel}
            </p>
          </div>
        ` : ''}
        ${result.enrollmentId ? `
          <div class="bg-white p-4 rounded-xl mb-4">
            <p class="text-sm text-gray-600">
              <strong>Existing Enrollment ID:</strong> ${result.enrollmentId}
            </p>
          </div>
        ` : ''}
        ${result.prerequisiteDetails ? `
          <div class="bg-white p-4 rounded-xl mb-4 text-left">
            <p class="text-sm font-semibold text-gray-700 mb-2">Missing Prerequisites:</p>
            <ul class="list-disc list-inside text-sm text-gray-600">
              ${result.prerequisiteDetails.missing_subjects?.map(s => 
                `<li>${s.subject_name} (${s.subject_code})</li>`
              ).join('') || '<li>Check with registrar</li>'}
            </ul>
          </div>
        ` : ''}
        <button 
          onclick="location.reload()" 
          class="mt-6 bg-gradient-to-r from-primary to-primary/90 text-white px-6 py-3 rounded-xl hover:shadow-lg font-semibold transition-all duration-300 hover:scale-105">
          <i class="fas fa-sync-alt mr-2"></i> Refresh
        </button>
      </div>
    `;
  }
}

// Function to check enrollment availability
async function checkEnrollmentAvailability() {
  const loadingEl = document.getElementById("enrollment-loading");
  const messageEl = document.getElementById("enrollment-message");
  const formEl = document.getElementById("enrollment-form");

  try {
    const response = await fetch('https://eucpaynroll-2.onrender.com/api/enrollment-periods/check-availability');
    const result = await response.json();

    if (loadingEl) loadingEl.style.display = "none";

    if (result.available) {
      // Enrollment is OPEN - show form
      if (messageEl) messageEl.style.display = "none";
      if (formEl) formEl.style.display = "block";
      
      console.log("✅ Enrollment open - form visible");
      
      // Store enrollment period data for later use
      window.currentEnrollmentPeriod = result.data;
      
      // ✅ NEW: After setting enrollment period, check eligibility
      const student = window.getCurrentStudent?.();
      if (student && student.student_id) {
        checkEnrollmentEligibility(student.student_id);
      }
      
    } else {
      // Enrollment is CLOSED - show message
      if (formEl) formEl.style.display = "none";
      if (messageEl) {
        messageEl.style.display = "block";
        
        let icon, title, message, bgColor;
        
        switch(result.reason) {
          case 'no_active_period':
            icon = '🚫';
            title = 'Enrollment Closed';
            message = 'Enrollment is not currently open. Please check back later.';
            bgColor = 'bg-red-50 border-red-200';
            break;
            
          case 'not_started':
            icon = '⏰';
            title = 'Enrollment Not Yet Started';
            message = `Enrollment will begin on ${new Date(result.start_date).toLocaleDateString()}`;
            bgColor = 'bg-yellow-50 border-yellow-200';
            break;
            
          case 'ended':
            icon = '⏱️';
            title = 'Enrollment Period Ended';
            message = `Enrollment ended on ${new Date(result.end_date).toLocaleDateString()}`;
            bgColor = 'bg-red-50 border-red-200';
            break;
        }
        
        messageEl.innerHTML = `
          <div class="text-center ${bgColor} rounded-2xl p-8 border-2">
            <div class="text-6xl mb-4">${icon}</div>
            <h3 class="text-2xl font-bold text-gray-800 mb-2">${title}</h3>
            <p class="text-gray-600 mb-4">${message}</p>
            ${result.data ? `
              <div class="mt-4 p-4 bg-white rounded-xl">
                <p class="text-sm text-gray-600">
                  <strong>Semester:</strong> ${result.data.semesters?.semester_name || 'N/A'} 
                  (${result.data.semesters?.school_year || 'N/A'})
                </p>
              </div>
            ` : ''}
            <button 
              onclick="checkEnrollmentAvailability()" 
              class="mt-6 bg-gradient-to-r from-primary to-primary/90 text-white px-6 py-3 rounded-xl hover:shadow-lg font-semibold transition-all duration-300 hover:scale-105">
              <i class="fas fa-sync-alt mr-2"></i> Check Again
            </button>
          </div>
        `;
      }
      
      console.log("❌ Enrollment closed:", result.reason);
    }
    
  } catch (error) {
    console.error("Error checking enrollment availability:", error);
    
    if (loadingEl) loadingEl.style.display = "none";
    if (formEl) formEl.style.display = "none";
    if (messageEl) {
      messageEl.style.display = "block";
      messageEl.innerHTML = `
        <div class="text-center bg-red-50 rounded-2xl p-8 border-2 border-red-200">
          <div class="text-6xl mb-4">❌</div>
          <h3 class="text-2xl font-bold text-gray-800 mb-2">Error</h3>
          <p class="text-gray-600 mb-4">Unable to check enrollment status. Please try again later.</p>
          <button 
            onclick="checkEnrollmentAvailability()" 
            class="bg-gradient-to-r from-primary to-primary/90 text-white px-6 py-3 rounded-xl hover:shadow-lg font-semibold">
            <i class="fas fa-sync-alt mr-2"></i> Try Again
          </button>
        </div>
      `;
    }
  }
}

// Function to fetch last semester subjects
async function fetchLastSemesterSubjects(email) {
  try {
    console.log("🔍 Fetching subjects for email:", email);
    
    const response = await fetch(`https://eucpaynroll-2.onrender.com/student-profile?email=${encodeURIComponent(email)}&include_subjects=true`);
    
    if (!response.ok) {
      console.error("❌ Response not OK:", response.status, response.statusText);
      throw new Error(`Server returned ${response.status}`);
    }
    
    const data = await response.json();
    console.log("📚 Full response data:", data);

    const tbody = document.getElementById("subjectTableBody");
    if (!tbody) {
      console.error("⚠️ No #subjectTableBody element found in HTML!");
      return;
    }

    const subjects = data.student?.enrollment?.subjects || [];
    console.log("📚 Subjects array:", subjects);

    if (subjects && subjects.length > 0) {
      tbody.innerHTML = "";
      
      let totalGradePoints = 0;
      let totalUnits = 0;
      let hasValidGrades = false;

      subjects.forEach((enrollmentSubject, index) => {
        const subject = enrollmentSubject.course_subjects;
        const subjectCode = subject.subject_code || "N/A";
        const subjectName = subject.subject_name || "N/A";
        const unitsStr = subject.units ?? "-";
        const finalGrade = enrollmentSubject.final_grade ?? "-";
        
        const unitsNum = parseFloat(unitsStr);
        const gradeNum = parseFloat(finalGrade);
        const isValidUnits = !isNaN(unitsNum) && unitsNum > 0;
        const isValidGrade = !isNaN(gradeNum);

        if (isValidGrade && isValidUnits) {
          totalGradePoints += gradeNum * unitsNum;
          totalUnits += unitsNum;
          hasValidGrades = true;
        }
        
        console.log(`📖 Subject ${index + 1}:`, {
          subjectCode,
          subjectName,
          unitsNum,
          gradeNum,
          isValidUnits,
          isValidGrade,
          contribution: isValidGrade && isValidUnits ? gradeNum * unitsNum : 0
        });
        
        const tr = document.createElement("tr");
        tr.className = "hover:bg-gray-50 transition-colors";
        tr.innerHTML = `
          <td class="px-4 py-3 border-b">N/A</td>
          <td class="px-4 py-3 border-b">${subjectCode}</td>
          <td class="px-4 py-3 border-b">${subjectName}</td>
          <td class="px-4 py-3 border-b text-center font-semibold">${finalGrade}</td>
          <td class="px-4 py-3 border-b text-center">${unitsStr}</td>
        `;
        tbody.appendChild(tr);
      });
      
      if (hasValidGrades && totalUnits > 0) {
        const gwa = (totalGradePoints / totalUnits).toFixed(2);
        const gwaRemarks = getGWARemarks(parseFloat(gwa));
        
        console.log(`✅ Calculated GWA: ${gwa} (based on ${totalUnits} units)`);
        console.log(`📊 Total Grade Points: ${totalGradePoints.toFixed(2)}`);
        console.log(`📊 Remarks: ${gwaRemarks}`);
        
        const gwaRow = document.createElement("tr");
        gwaRow.className = "bg-gradient-to-r from-primary/10 to-primary/5 font-bold border-t-2 border-primary";
        gwaRow.innerHTML = `
          <td colspan="3" class="px-4 py-4 text-right text-gray-800">
            <span class="text-base">General Weighted Average (GWA):</span>
          </td>
          <td class="px-4 py-4 text-center">
            <span class="text-xl font-bold text-primary">${gwa}</span>
          </td>
          <td class="px-4 py-4 text-center">
            <span class="inline-block px-3 py-1 rounded-full text-xs font-bold ${getGWABadgeClass(parseFloat(gwa))}">
              ${gwaRemarks}
            </span>
          </td>
        `;
        tbody.appendChild(gwaRow);
      } else {
        console.warn("⚠️ No valid grades found for GWA calculation");
      }
      
      console.log("✅ Successfully populated", subjects.length, "subjects");
    } else {
      console.warn("⚠️ No subjects in response");
      tbody.innerHTML = `
        <tr><td colspan="5" class="text-center py-4 text-gray-500">No subjects found from last semester</td></tr>
      `;
    }
  } catch (err) {
    console.error("❌ Error fetching enrollment details:", err);
    const tbody = document.getElementById("subjectTableBody");
    if (tbody) {
      tbody.innerHTML = `
        <tr><td colspan="5" class="text-center py-4 text-red-500">Error loading subjects: ${err.message}</td></tr>
      `;
    }
  }
}

async function fetchNextSemesterSubjects(email) {
  try {
    console.log("🔍 Fetching next semester subjects for email:", email);
    
    const endpoint = `https://eucpaynroll-2.onrender.com/next-sem/next-subjects?email=${encodeURIComponent(email)}`;
    
    console.log("🔍 Fetching from endpoint:", endpoint);
    
    const response = await fetch(endpoint);
    
    if (!response.ok) {
      console.error("❌ Response not OK:", response.status, response.statusText);
      
      const tbody = document.getElementById("subjectsTable");
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-8 text-red-500">
              <div class="flex flex-col items-center">
                <i class="fas fa-exclamation-triangle text-4xl mb-3"></i>
                <p class="font-semibold mb-2">Unable to load next semester subjects</p>
                <p class="text-sm text-gray-600 mb-3">Error ${response.status}: ${response.statusText}</p>
                <button 
                  onclick="fetchNextSemesterSubjects('${email}')" 
                  class="mt-4 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
                  <i class="fas fa-sync-alt mr-2"></i> Retry
                </button>
              </div>
            </td>
          </tr>
        `;
      }
      throw new Error(`Server returned ${response.status}`);
    }
    
    const data = await response.json();
    console.log("📚 Next subjects response:", data);

    if (!data.success) {
      throw new Error(data.error || "Failed to fetch next subjects");
    }

    window.nextSemesterData = data;
    
    console.log("💾 Saved next semester data to window.nextSemesterData");
    
    populateNextSemesterSubjects(data);
    
    updateStudentProgress(data);
    
    console.log("✅ Successfully loaded next semester subjects");
    
  } catch (err) {
    console.error("❌ Error fetching next semester subjects:", err);
    const tbody = document.getElementById("subjectsTable");
    if (tbody && tbody.innerHTML.includes("Loading")) {
      tbody.innerHTML = `
        <tr><td colspan="6" class="text-center py-8 text-red-500">
          <div class="flex flex-col items-center">
            <i class="fas fa-exclamation-triangle text-4xl mb-3"></i>
            <p class="font-semibold mb-2">Error loading next semester subjects</p>
            <p class="text-sm">${err.message}</p>
            <button 
              onclick="location.reload()" 
              class="mt-4 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
              <i class="fas fa-sync-alt mr-2"></i> Refresh Page
            </button>
          </div>
        </td></tr>
      `;
    }
  }
}

function populateNextSemesterSubjects(data) {
  const tbody = document.getElementById("subjectsTable");
  if (!tbody) {
    console.error("⚠️ No #subjectsTable element found in HTML!");
    return;
  }

  const subjects = data.available_subjects || [];
  
  console.log(`📊 Processing ${subjects.length} subjects`);
  
  if (subjects.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="6" class="text-center py-8 text-gray-500">
        <div class="flex flex-col items-center">
          <i class="fas fa-inbox text-4xl mb-3 text-gray-400"></i>
          <p class="font-semibold">No subjects available for next semester</p>
          <p class="text-sm mt-1">You may have completed all required subjects for your program.</p>
        </div>
      </td></tr>
    `;
    return;
  }

  tbody.innerHTML = "";
  
  subjects.forEach((subject, index) => {
    const tr = document.createElement("tr");
    tr.className = "subject-row hover:bg-gray-50 transition-colors";
    tr.dataset.subjectId = subject.subject_id;
    
    const canEnroll = subject.prerequisite_satisfied;
    const statusText = canEnroll ? 'Available' : 'Prerequisite Required';
    const statusBadge = canEnroll ? 
      'bg-green-100 text-green-800' : 
      'bg-yellow-100 text-yellow-800';
    
    let prerequisiteTooltip = '';
    if (!canEnroll && subject.prerequisite_id) {
      prerequisiteTooltip = `title="Prerequisite required: ${subject.prerequisite_id}"`;
    }
    
    let instructorDisplay = 'TBA';
    if (subject.instructors && subject.instructors.length > 0) {
      instructorDisplay = subject.instructors.map(inst => inst.name).join(', ');
    }
    
    tr.innerHTML = `
      <td class="px-4 py-3 text-center border-b">
        <input type="checkbox" 
               class="subject-checkbox w-4 h-4 text-primary cursor-pointer" 
               data-subject-id="${subject.subject_id}"
               data-subject-code="${subject.subject_code || ''}"
               data-subject-name="${subject.subject_name || ''}"
               data-units="${subject.units || 0}"
               ${!canEnroll ? 'disabled' : ''}
               ${prerequisiteTooltip}>
      </td>
      <td class="px-4 py-3 font-semibold text-primary border-b">${subject.subject_code || 'N/A'}</td>
      <td class="px-4 py-3 border-b">${subject.subject_name || 'N/A'}</td>
      <td class="px-4 py-3 text-center font-semibold border-b">${subject.units || 0}</td>
      <td class="px-4 py-3 border-b text-gray-700">
        <span class="${instructorDisplay === 'TBA' ? 'text-gray-400 italic' : ''}">${instructorDisplay}</span>
      </td>
      <td class="px-4 py-3 text-center border-b">
        <span class="px-2 py-1 text-xs rounded-full font-semibold ${statusBadge}" ${prerequisiteTooltip}>
          ${statusText}
        </span>
      </td>
    `;
    
    tbody.appendChild(tr);
  });
  
  updateTotalsFromCheckboxes();
  
  document.querySelectorAll('.subject-checkbox').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
      updateTotalsFromCheckboxes();
      updateSelectAllCheckbox();
    });
  });
  
  console.log(`✅ Populated ${subjects.length} subjects in the table`);
}

function updateStudentProgress(data) {
  if (data.progress) {
    console.log("📊 Student Progress:", {
      completed: data.progress.completed_subjects,
      total: data.progress.total_subjects,
      percentage: data.progress.completion_percentage
    });
    
    if (data.student.next_year_level) {
      const yearLevelEl = document.getElementById("year_level");
      if (yearLevelEl && data.student.next_year_level !== data.student.current_year_level) {
        yearLevelEl.innerHTML = `${data.student.current_year_level} 
          <span class="text-xs text-green-600">(→ Year ${data.student.next_year_level})</span>`;
      }
    }
  }
  
  if (data.next_enrollment) {
    console.log("📅 Next Enrollment:", data.next_enrollment);
  }
  
  if (data.summary) {
    console.log("📈 Summary:", data.summary);
  }
}

function updateTotalsFromCheckboxes() {
  let totalUnits = 0;
  
  document.querySelectorAll('.subject-checkbox:checked:not(:disabled)').forEach(checkbox => {
    const units = parseFloat(checkbox.dataset.units) || 0;
    totalUnits += units;
  });
  
  const totalUnitsEl = document.getElementById('totalUnits');
  
  if (totalUnitsEl) totalUnitsEl.textContent = totalUnits;
  
  console.log(`📊 Updated totals: ${totalUnits} units`);
}

function getGWARemarks(gwa) {
  if (gwa <= 1.3) return "University Scholar";
  if (gwa <= 1.5) return "With High Honors";
  if (gwa <= 1.75) return "Dean's Lister";
  if (gwa <= 3.0) return "Passed";
  return "Failed";
}

function getGWABadgeClass(gwa) {
  if (gwa <= 1.3) return "bg-gradient-to-r from-yellow-400 via-[#FFD700] to-[#8f0000] text-white";
  if (gwa <= 1.5) return "bg-gradient-to-r from-yellow-400 to-yellow-500 text-gray-900";
  if (gwa <= 1.75) return "bg-gradient-to-r from-blue-500 to-blue-600 text-white";
  if (gwa <= 3.0) return "bg-gradient-to-r from-green-500 to-green-600 text-white";
  return "bg-gradient-to-r from-red-500 to-red-600 text-white";
}

// ============================================
// ✅ UPDATED: submitEnrollment now REMOVES year_level
// Backend auto-calculates it!
// ============================================
async function submitEnrollment() {
  if (!confirm('Are you sure you want to submit your enrollment?')) {
    return;
  }
  
  try {
    const selectedScheme = document.querySelector('input[name="scheme"]:checked');
    if (!selectedScheme) {
      alert('Please select a payment scheme');
      return;
    }
    
    const student = window.getCurrentStudent?.();
    if (!student) {
      alert('Student information not found. Please refresh the page.');
      return;
    }
    
    const enrollmentPeriod = window.currentEnrollmentPeriod;
    if (!enrollmentPeriod) {
      alert('Enrollment period information not found. Please refresh the page.');
      return;
    }
    
    const selectedSubjects = [];
    document.querySelectorAll('.subject-checkbox:checked:not(:disabled)').forEach(checkbox => {
      selectedSubjects.push({
        subject_id: parseInt(checkbox.dataset.subjectId),
        units: parseFloat(checkbox.dataset.units) || 0
      });
    });
    
    if (selectedSubjects.length === 0) {
      alert('Please select at least one subject to enroll in.');
      return;
    }
    
    const schemeId = window.selectedSchemeId || parseInt(selectedScheme.dataset.schemeId);
    
    if (!schemeId) {
      alert('Payment scheme information not found. Please refresh the page.');
      return;
    }
    
    // ✅ UPDATED: REMOVED year_level - backend will auto-calculate it!
    const enrollmentData = {
      student_id: student.student_id,
      program_id: student.program_id,
      scheme_id: schemeId,
      semester_id: enrollmentPeriod.semester_id,
      // ❌ REMOVED: year_level: student.year_level,
      subjects: selectedSubjects
    };
    
    console.log("📤 Submitting enrollment (year_level will be auto-calculated):", enrollmentData);
    
    const response = await fetch('https://eucpaynroll-2.onrender.com/api/enrollments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(enrollmentData)
    });
    
    const result = await response.json();
    
    if (response.ok) {
      // ✅ Backend returns the assigned year_level
      const assignedYearLevel = result.year_level;
      const progressionInfo = result.yearLevelInfo;
      
      alert(`✅ Enrollment submitted successfully!\n\nYear Level: ${assignedYearLevel}\nSubjects enrolled: ${selectedSubjects.length}\nTotal units: ${selectedSubjects.reduce((sum, s) => sum + s.units, 0)}\n\nProgression: ${progressionInfo?.message || 'N/A'}`);
      window.location.href = '/enrollment-success.html';
    } else {
      if (response.status === 403) {
        alert(`❌ Enrollment Failed:\n\n${result.error}\n\nReason: ${result.reason || 'Unknown'}`);
        await checkEnrollmentAvailability();
      } else if (response.status === 400 && result.reason === 'already_enrolled') {
        alert(`❌ ${result.error}\n\nExpected Year Level: ${result.yearLevel || 'Unknown'}`);
      } else {
        alert(`❌ Error: ${result.error || 'Unknown error occurred'}`);
      }
    }
    
  } catch (error) {
    console.error('Error submitting enrollment:', error);
    alert('❌ Failed to submit enrollment. Please try again.');
  }
}

function toggleSelectAll(checkbox) {
  const subjectCheckboxes = document.querySelectorAll('.subject-checkbox:not(:disabled)');
  subjectCheckboxes.forEach(cb => {
    cb.checked = checkbox.checked;
  });
  updateTotalsFromCheckboxes();
}

function updateSelectAllCheckbox() {
  const selectAllCheckbox = document.getElementById('selectAllCheckbox');
  if (!selectAllCheckbox) return;
  
  const allCheckboxes = document.querySelectorAll('.subject-checkbox:not(:disabled)');
  const checkedCheckboxes = document.querySelectorAll('.subject-checkbox:checked:not(:disabled)');
  
  if (allCheckboxes.length === 0) {
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
  } else if (checkedCheckboxes.length === 0) {
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = false;
  } else if (checkedCheckboxes.length === allCheckboxes.length) {
    selectAllCheckbox.checked = true;
    selectAllCheckbox.indeterminate = false;
  } else {
    selectAllCheckbox.checked = false;
    selectAllCheckbox.indeterminate = true;
  }
}