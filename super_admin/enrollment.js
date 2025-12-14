// enrollment.js

// Track selected semester and enrollment period ID
let selectedSemesterId = null;
let selectedEnrollmentPeriodId = null;

// Fetch and display active enrollment period
window.fetchEnrollmentPeriod = function () {
  console.log("🔄 Fetching enrollment period data...");

  fetch("https://eucpaynroll-2.onrender.com/enrollment-periods/active")
    .then((response) => {
      if (!response.ok) {
        if (response.status === 404) {
          console.warn("No active enrollment period found.");
          return null;
        }
        throw new Error("Network response was not ok " + response.statusText);
      }
      return response.json();
    })
    .then((data) => {
      const semesterNameEl = document.getElementById("semesterName");
      const semesterDatesEl = document.getElementById("semesterDates");
      const statusEl = document.getElementById("status");

      if (!semesterNameEl || !semesterDatesEl || !statusEl) {
        console.error("❌ Required elements not found in DOM");
        return;
      }

      if (!data) {
        semesterNameEl.textContent = "Not Set";
        semesterDatesEl.textContent = "No active period";
        statusEl.textContent = "Inactive";
        statusEl.className =
          "px-3 py-1 bg-gray-700 text-gray-300 rounded-full text-xs font-semibold";
        return;
      }

      console.log("✅ Data fetched successfully:", data);

      // Store the enrollment period ID for updates
      selectedEnrollmentPeriodId = data.period_id;

      const semester = data.semesters;

      const enrollmentStartDate = new Date(
        data.enrollment_start_date
      ).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const enrollmentEndDate = new Date(
        data.enrollment_end_date
      ).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });

      if (semester) {
        semesterNameEl.textContent = `${semester.semester_name} (${semester.school_year})`;
      } else {
        semesterNameEl.textContent = "Semester info missing";
      }

      semesterDatesEl.textContent = `${enrollmentStartDate} - ${enrollmentEndDate}`;

      if (data.is_active) {
        statusEl.textContent = "Enabled";
        statusEl.className =
          "px-3 py-1 bg-green-500 text-white rounded-full text-xs font-semibold";
      } else {
        statusEl.textContent = "Disabled";
        statusEl.className =
          "px-3 py-1 bg-gray-700 text-gray-300 rounded-full text-xs font-semibold";
      }
    })
    .catch((error) => {
      console.error("❌ Fetch error:", error);

      const semesterNameEl = document.getElementById("semesterName");
      const semesterDatesEl = document.getElementById("semesterDates");
      const statusEl = document.getElementById("status");

      if (semesterNameEl) semesterNameEl.textContent = "Error";
      if (semesterDatesEl) semesterDatesEl.textContent = "Failed to load";
      if (statusEl) {
        statusEl.textContent = "Error";
        statusEl.className =
          "px-3 py-1 bg-red-700 text-white rounded-full text-xs font-semibold";
      }
    });
};

// Fetch and populate semester table
window.fetchSemesters = function () {
  console.log("🔄 Fetching semesters...");

  fetch("https://eucpaynroll-2.onrender.com/semesters")
    .then((res) => res.json())
    .then((result) => {
      console.log("✅ Semesters:", result);

      const semesters = result.data;
      if (!semesters || semesters.length === 0) {
        console.warn("⚠️ No semesters found");
        return;
      }

      const tbody = document.getElementById("semesterTableBody");
      if (!tbody) {
        console.error("⚠️ Missing table body element.");
        return;
      }

      tbody.innerHTML = "";

      semesters.forEach((sem) => {
        const row = document.createElement("tr");
        row.className = "hover:bg-gray-50 transition-colors";
        row.innerHTML = `
          <td class="px-6 py-4 text-sm text-gray-700">${sem.semester_name}</td>
          <td class="px-6 py-4 text-sm text-gray-700">${sem.school_year}</td>
          <td class="px-6 py-4 text-sm text-gray-700">${sem.start_date}</td>
          <td class="px-6 py-4 text-sm text-gray-700">${sem.end_date}</td>
          <td class="px-6 py-4 text-sm text-gray-700 text-center">
            <button 
              onclick="window.editSemester(${sem.semester_id}, '${sem.semester_name}', '${sem.school_year}', '${sem.start_date}', '${sem.end_date}')"
              class="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-all hover:shadow-md mr-2"
            >
              <i class="fas fa-edit mr-1"></i>Edit
            </button>
            
          </td>
        `;
        tbody.appendChild(row);
      });

      console.log(`✅ Populated table with ${semesters.length} semesters`);
    })
    .catch((err) => console.error("❌ Error fetching semesters:", err));
};

// Create and show edit modal
window.editSemester = function (id, name, year, startDate, endDate) {
  console.log("Editing semester:", { id, name, year, startDate, endDate });

  const modalHTML = `
    <div id="editSemesterModal" class="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fadeIn">
  <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full transform transition-all animate-slideUp overflow-hidden">
    <!-- Modal Header -->
    <div class="bg-gradient-to-br from-[#8f0000] to-[#6b0000] text-white p-6 rounded-t-2xl relative overflow-hidden">
      <div class="absolute inset-0 opacity-20">
        <div class="absolute top-0 right-0 w-64 h-64 bg-white rounded-full blur-3xl animate-pulse"></div>
      </div>
      <div class="flex items-center justify-between relative z-10">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-white bg-opacity-15 backdrop-blur-md rounded-xl flex items-center justify-center border border-white border-opacity-20">
            <i class="fas fa-edit text-2xl"></i>
          </div>
          <div>
            <h2 class="text-2xl font-bold tracking-tight">Edit Semester</h2>
            <p class="text-sm text-white text-opacity-85">Update semester information</p>
          </div>
        </div>
        <button onclick="window.closeEditModal()" class="w-10 h-10 bg-white bg-opacity-15 backdrop-blur-md hover:bg-opacity-25 rounded-xl transition-all duration-300 hover:rotate-90 border border-white border-opacity-20">
          <i class="fas fa-times text-lg"></i>
        </button>
      </div>
    </div>

    <!-- Modal Body -->
    <div class="p-8 space-y-5">
      <div>
        <label class="flex items-center text-sm font-semibold text-gray-800 mb-2">
          <i class="fas fa-book text-[#8f0000] mr-2 text-base"></i>Semester Name
        </label>
        <input 
          type="text" 
          id="editSemesterName" 
          value="${name}"
          class="w-full px-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-[#8f0000] focus:ring-opacity-10 focus:border-[#8f0000] focus:bg-white transition-all duration-300"
          placeholder="e.g., 1st Semester"
        />
      </div>

      <div>
        <label class="flex items-center text-sm font-semibold text-gray-800 mb-2">
          <i class="fas fa-calendar-alt text-[#8f0000] mr-2 text-base"></i>School Year
        </label>
        <input 
          type="text" 
          id="editSchoolYear" 
          value="${year}"
          class="w-full px-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-[#8f0000] focus:ring-opacity-10 focus:border-[#8f0000] focus:bg-white transition-all duration-300"
          placeholder="e.g., 2024-2025"
        />
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="flex items-center text-sm font-semibold text-gray-800 mb-2">
            <i class="fas fa-calendar-check text-[#8f0000] mr-2 text-base"></i>Start Date
          </label>
          <input 
            type="date" 
            id="editStartDate" 
            value="${startDate}"
            class="w-full px-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-[#8f0000] focus:ring-opacity-10 focus:border-[#8f0000] focus:bg-white transition-all duration-300"
          />
        </div>
        <div>
          <label class="flex items-center text-sm font-semibold text-gray-800 mb-2">
            <i class="fas fa-calendar-times text-[#8f0000] mr-2 text-base"></i>End Date
          </label>
          <input 
            type="date" 
            id="editEndDate" 
            value="${endDate}"
            class="w-full px-4 py-3.5 bg-gray-50 border-2 border-gray-200 rounded-xl focus:ring-4 focus:ring-[#8f0000] focus:ring-opacity-10 focus:border-[#8f0000] focus:bg-white transition-all duration-300"
          />
        </div>
      </div>
    </div>

    <!-- Modal Footer -->
    <div class="p-6 pt-4 bg-gray-50 rounded-b-2xl flex gap-3">
      <button 
        onclick="window.closeEditModal()" 
        class="flex-1 px-6 py-3.5 bg-white border-2 border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all duration-300 font-semibold hover:-translate-y-0.5"
      >
        <i class="fas fa-times mr-2"></i>Cancel
      </button>
      <button 
        onclick="window.saveEditedSemester(${id})" 
        class="flex-1 px-6 py-3.5 bg-gradient-to-br from-[#8f0000] to-[#6b0000] text-white rounded-xl hover:shadow-xl hover:shadow-[#8f0000]/30 transition-all duration-300 font-semibold hover:-translate-y-0.5"
      >
        <i class="fas fa-save mr-2"></i>Save Changes
      </button>
    </div>
  </div>
</div>

<style>
  @keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes slideUp {
    from { transform: translateY(20px) scale(0.95); opacity: 0; }
    to { transform: translateY(0) scale(1); opacity: 1; }
  }
  @keyframes pulse {
    0%, 100% { opacity: 0.2; }
    50% { opacity: 0.4; }
  }
  .animate-fadeIn {
    animation: fadeIn 0.3s ease-out;
  }
  .animate-slideUp {
    animation: slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .animate-pulse {
    animation: pulse 4s ease-in-out infinite;
  }
</style>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHTML);
};

// Close edit modal
window.closeEditModal = function () {
  const modal = document.getElementById("editSemesterModal");
  if (modal) {
    modal.remove();
  }
};

// Save edited semester
window.saveEditedSemester = function (id) {
  const newName = document.getElementById("editSemesterName").value.trim();
  const newYear = document.getElementById("editSchoolYear").value.trim();
  const newStartDate = document.getElementById("editStartDate").value;
  const newEndDate = document.getElementById("editEndDate").value;

  if (!newName || !newYear || !newStartDate || !newEndDate) {
    alert("❌ Please fill in all fields");
    return;
  }

  if (new Date(newStartDate) > new Date(newEndDate)) {
    alert("❌ Start date must be before end date");
    return;
  }

  const saveBtn = event.target;
  const originalHTML = saveBtn.innerHTML;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Saving...';
  saveBtn.disabled = true;

  fetch(`https://eucpaynroll-2.onrender.com/semesters/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      semester_name: newName,
      school_year: newYear,
      start_date: newStartDate,
      end_date: newEndDate,
    }),
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error("Failed to update semester");
      }
      return response.json();
    })
    .then((data) => {
      console.log("✅ Semester updated:", data);
      window.showSuccessToast("✓ Semester updated successfully!");
      window.closeEditModal();
      window.fetchSemesters();
    })
    .catch((error) => {
      console.error("❌ Error updating semester:", error);
      saveBtn.innerHTML = originalHTML;
      saveBtn.disabled = false;
      alert(`❌ Error: ${error.message}`);
    });
};

// Success toast notification
window.showSuccessToast = function (message) {
  const toastHTML = `
    <div id="successToast" class="fixed top-4 right-4 z-[60] animate-slideDown">
      <div class="bg-green-600 text-white px-6 py-4 rounded-lg shadow-2xl flex items-center gap-3">
        <div class="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
          <i class="fas fa-check"></i>
        </div>
        <span class="font-medium">${message}</span>
      </div>
    </div>

    <style>
      @keyframes slideDown {
        from { transform: translateY(-100%); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      .animate-slideDown {
        animation: slideDown 0.3s ease-out;
      }
    </style>
  `;

  document.body.insertAdjacentHTML("beforeend", toastHTML);

  setTimeout(() => {
    const toast = document.getElementById("successToast");
    if (toast) {
      toast.style.animation = "slideDown 0.3s ease-out reverse";
      setTimeout(() => toast.remove(), 300);
    }
  }, 3000);
};

// Handle semester button selection
window.setupSemesterSelection = function() {
  const semesterButtons = document.querySelectorAll('.semester-option');
  
  semesterButtons.forEach(button => {
    button.addEventListener('click', function() {
      // Remove selection from all buttons
      semesterButtons.forEach(btn => {
        btn.classList.remove('border-[#8f0000]', 'bg-red-50');
        btn.classList.add('border-gray-300');
      });
      
      // Add selection to clicked button
      this.classList.add('border-[#8f0000]', 'bg-red-50');
      this.classList.remove('border-gray-300');
      
      // Store selected semester ID
      selectedSemesterId = this.getAttribute('data-semester-id');
      const semesterName = this.getAttribute('data-semester-name');
      
      console.log(`📌 Selected: ${semesterName} (ID: ${selectedSemesterId})`);
      
      // Update hidden input
      document.getElementById('semesterSelect').value = selectedSemesterId;
    });
  });
};

// Save enrollment period
window.saveEnrollmentPeriod = function() {
  const startDate = document.getElementById('enrollStart').value;
  const endDate = document.getElementById('enrollEnd').value;
  
  // Validation
  if (!selectedSemesterId) {
    alert('❌ Please select a semester first');
    return;
  }
  
  if (!startDate || !endDate) {
    alert('❌ Please enter both start and end dates');
    return;
  }
  
  if (new Date(startDate) > new Date(endDate)) {
    alert('❌ Start date must be before end date');
    return;
  }
  
  // Show loading state
  const saveBtn = document.getElementById('saveEnrollmentPeriod');
  const originalHTML = saveBtn.innerHTML;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Saving...';
  saveBtn.disabled = true;
  
  // Prepare request
  const url = selectedEnrollmentPeriodId 
    ? `https://eucpaynroll-2.onrender.com/api/enrollment-periods/${selectedEnrollmentPeriodId}`
    : 'https://eucpaynroll-2.onrender.com/api/enrollment-periods';
  
  const method = selectedEnrollmentPeriodId ? 'PATCH' : 'POST';
  
  // Send request
  fetch(url, {
    method: method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      semester_id: selectedSemesterId,
      enrollment_start_date: startDate,
      enrollment_end_date: endDate
    }),
  })
    .then(response => {
      if (!response.ok) {
        throw new Error('Failed to save enrollment period');
      }
      return response.json();
    })
    .then(data => {
      console.log('✅ Enrollment period saved:', data);
      window.showSuccessToast('✓ Enrollment period saved successfully!');
      
      // Reset button state
      saveBtn.innerHTML = originalHTML;
      saveBtn.disabled = false;
      
      // Refresh enrollment period display
      window.fetchEnrollmentPeriod();
      window.resetEnrollmentForm();
    })
    .catch(error => {
      console.error('❌ Error saving enrollment period:', error);
      saveBtn.innerHTML = originalHTML;
      saveBtn.disabled = false;
      alert(`❌ Error: ${error.message}`);
    });
};

// Reset enrollment form
window.resetEnrollmentForm = function() {
  selectedSemesterId = null;
  document.getElementById('semesterSelect').value = '';
  document.getElementById('enrollStart').value = '';
  document.getElementById('enrollEnd').value = '';
  
  // Remove selection styling from all semester buttons
  document.querySelectorAll('.semester-option').forEach(btn => {
    btn.classList.remove('border-[#8f0000]', 'bg-red-50');
    btn.classList.add('border-gray-300');
  });
  
  console.log('🔄 Form reset');
};

// Initialize enrollment screen (called when screen is loaded)
window.initEnrollmentScreen = function () {
  console.log("🚀 Initializing enrollment screen");

  if (document.getElementById("enrolmentScreen")) {
    window.fetchEnrollmentPeriod();
    window.fetchSemesters();
    window.setupSemesterSelection();
    
    // Setup button event listeners
    const saveBtn = document.getElementById('saveEnrollmentPeriod');
    if (saveBtn) {
      saveBtn.addEventListener('click', window.saveEnrollmentPeriod);
    }
    
    const resetBtn = document.getElementById('resetForm');
    if (resetBtn) {
      resetBtn.addEventListener('click', window.resetEnrollmentForm);
    }
    
    // Setup calendar modal
    const viewCalendarBtn = document.getElementById('viewCalendarBtn');
    const closeCalendarBtn = document.getElementById('closeCalendarBtn');
    const calendarModal = document.getElementById('calendarModal');
    
    if (viewCalendarBtn && calendarModal) {
      viewCalendarBtn.addEventListener('click', () => {
        calendarModal.classList.remove('hidden');
      });
    }
    
    if (closeCalendarBtn && calendarModal) {
      closeCalendarBtn.addEventListener('click', () => {
        calendarModal.classList.add('hidden');
      });
    }
  }
};