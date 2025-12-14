// Get the student's current year level from the student data
const studentYearLevel = studentData.year_level; // Make sure you fetch this

// When checking eligibility
async function checkEligibility(studentId, semesterId) {
  const response = await fetch(
    `/api/enrollments/check-eligibility?student_id=${studentId}&semester_id=${semesterId}&year_level=${studentYearLevel}`
  );
  const result = await response.json();
  return result;
}

// When submitting enrollment
async function submitEnrollment(enrollmentData) {
  const response = await fetch('/api/enrollments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      student_id: enrollmentData.student_id,
      program_id: enrollmentData.program_id,
      scheme_id: enrollmentData.scheme_id,
      semester_id: enrollmentData.semester_id,
      year_level: studentYearLevel, // ✅ Include year_level
      subjects: enrollmentData.subjects
    })
  });
  
  return await response.json();
}

// ============================================
// TUITION SCHEME.JS - UPDATED WITH YEAR_LEVEL SUPPORT
// ============================================

// ✅ FUNCTION: Fetch tuition schemes
async function fetchTuitionSchemes(email) {
  try {
    console.log("💰 Fetching tuition schemes for email:", email);
    
    const endpoint = `https://eucpaynroll-2.onrender.com/tuiton-sem/tuition-schemes?email=${encodeURIComponent(email)}`;
    
    console.log("🔍 Fetching from endpoint:", endpoint);
    
    const response = await fetch(endpoint);
    
    if (!response.ok) {
      console.error("❌ Response not OK:", response.status, response.statusText);
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Server returned ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log("💰 Tuition schemes response:", data);

    if (!data.success) {
      throw new Error(data.error || "Failed to fetch tuition schemes");
    }

    // Store the data globally for use in other functions
    window.tuitionSchemesData = data;
    
    console.log("💾 Saved tuition schemes data to window.tuitionSchemesData");
    
    // Update the payment schemes in Step 3
    populateTuitionSchemes(data);
    
    console.log("✅ Successfully loaded tuition schemes");
    
  } catch (err) {
    console.error("❌ Error fetching tuition schemes:", err);
    
    // Show error in the schemes section
    const schemesContainer = document.querySelector('#step3 .grid');
    if (schemesContainer) {
      schemesContainer.innerHTML = `
        <div class="col-span-3 text-center py-8 bg-red-50 rounded-2xl border-2 border-red-200">
          <div class="flex flex-col items-center">
            <i class="fas fa-exclamation-triangle text-4xl mb-3 text-red-500"></i>
            <p class="font-semibold text-red-700 mb-2">Error loading payment schemes</p>
            <p class="text-sm text-gray-600">${err.message}</p>
            <button 
              onclick="fetchTuitionSchemes('${email}')" 
              class="mt-4 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90">
              <i class="fas fa-sync-alt mr-2"></i> Retry
            </button>
          </div>
        </div>
      `;
    }
    
    throw err;
  }
}

// ✅ FUNCTION: Populate the payment schemes in Step 3
function populateTuitionSchemes(data) {
  const schemesContainer = document.querySelector('#step3 .grid');
  if (!schemesContainer) {
    console.error("⚠️ No schemes container found in Step 3!");
    return;
  }

  const schemes = data.schemes;
  
  console.log("📊 Processing tuition schemes:", schemes);

  // Check if all schemes are null
  if (!schemes.full_payment && !schemes.installment_scheme_1 && !schemes.installment_scheme_2) {
    schemesContainer.innerHTML = `
      <div class="col-span-3 text-center py-8 bg-yellow-50 rounded-2xl border-2 border-yellow-200">
        <div class="flex flex-col items-center">
          <i class="fas fa-info-circle text-4xl mb-3 text-yellow-600"></i>
          <p class="font-semibold text-yellow-800 mb-2">No Payment Schemes Available</p>
          <p class="text-sm text-gray-600">Payment schemes for ${data.semester?.semester_name || 'this semester'} have not been set up yet.</p>
        </div>
      </div>
    `;
    return;
  }

  let html = '';

  // Scheme 1 - Installment (25% DP)
  if (schemes.installment_scheme_1) {
    const scheme = schemes.installment_scheme_1;
    html += `
      <div class="scheme-card glass-effect border-2 border-gray-300 rounded-2xl p-6 hover:border-primary transition cursor-pointer card-hover" 
           onclick="selectScheme(1)" 
           data-scheme-id="${scheme.scheme_id}">
        <div class="flex items-center mb-4">
          <input type="radio" name="scheme" id="scheme1" class="w-5 h-5 text-primary" data-scheme-id="${scheme.scheme_id}">
          <label for="scheme1" class="ml-2 font-bold text-lg text-primary">${scheme.scheme_name}</label>
        </div>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Down Payment</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.downpayment)}</p>
          </div>
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Monthly (${scheme.months}x)</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.monthly_payment)}</p>
          </div>
        </div>
        ${scheme.discount > 0 ? `
          <div class="mt-3 text-xs text-center bg-green-100 text-green-800 py-1 rounded-lg">
            <i class="fas fa-tag mr-1"></i> Discount: ₱${formatNumber(scheme.discount)}
          </div>
        ` : ''}
        <div class="mt-3 text-center text-xs text-gray-500">
          Total: <span class="font-bold text-primary">₱${formatNumber(scheme.final_amount)}</span>
        </div>
      </div>
    `;
  }

  // Scheme 2 - Installment (15% DP)
  if (schemes.installment_scheme_2) {
    const scheme = schemes.installment_scheme_2;
    html += `
      <div class="scheme-card glass-effect border-2 border-gray-300 rounded-2xl p-6 hover:border-primary transition cursor-pointer card-hover" 
           onclick="selectScheme(2)" 
           data-scheme-id="${scheme.scheme_id}">
        <div class="flex items-center mb-4">
          <input type="radio" name="scheme" id="scheme2" class="w-5 h-5 text-primary" data-scheme-id="${scheme.scheme_id}">
          <label for="scheme2" class="ml-2 font-bold text-lg text-primary">${scheme.scheme_name}</label>
        </div>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Down Payment</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.downpayment)}</p>
          </div>
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Monthly (${scheme.months}x)</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.monthly_payment)}</p>
          </div>
        </div>
        ${scheme.discount > 0 ? `
          <div class="mt-3 text-xs text-center bg-green-100 text-green-800 py-1 rounded-lg">
            <i class="fas fa-tag mr-1"></i> Discount: ₱${formatNumber(scheme.discount)}
          </div>
        ` : ''}
        <div class="mt-3 text-center text-xs text-gray-500">
          Total: <span class="font-bold text-primary">₱${formatNumber(scheme.final_amount)}</span>
        </div>
      </div>
    `;
  }

  // Scheme 3 - Full Payment (Cash)
  if (schemes.full_payment) {
    const scheme = schemes.full_payment;
    html += `
      <div class="scheme-card glass-effect border-2 border-gray-300 rounded-2xl p-6 hover:border-primary transition cursor-pointer card-hover" 
           onclick="selectScheme(3)" 
           data-scheme-id="${scheme.scheme_id}">
        <div class="flex items-center mb-4">
          <input type="radio" name="scheme" id="scheme3" class="w-5 h-5 text-primary" data-scheme-id="${scheme.scheme_id}">
          <label for="scheme3" class="ml-2 font-bold text-lg text-primary">${scheme.scheme_name}</label>
        </div>
        <div class="grid grid-cols-2 gap-3 text-sm">
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Cash Discount</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.discount)}</p>
          </div>
          <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
            <p class="text-gray-600">Cash Payment</p>
            <p class="font-bold text-lg text-primary">₱${formatNumber(scheme.final_amount)}</p>
          </div>
        </div>
        <div class="mt-3 text-center">
          <div class="text-xs text-gray-500 mb-1">Original: <span class="line-through">₱${formatNumber(scheme.amount)}</span></div>
          <div class="inline-block px-3 py-1 bg-green-100 text-green-800 rounded-lg text-xs font-bold">
            <i class="fas fa-check-circle mr-1"></i> Save ₱${formatNumber(scheme.discount)}
          </div>
        </div>
      </div>
    `;
  }

  schemesContainer.innerHTML = html;
  
  // Display semester and year level information
  displaySchemeContext(data);
  
  console.log(`✅ Populated ${data.total_schemes_available} payment schemes`);
}

// ✅ FUNCTION: Display context information for the schemes
function displaySchemeContext(data) {
  const step3Header = document.querySelector('#step3 .flex.justify-between.items-center');
  if (!step3Header) return;
  
  // Check if context info already exists
  let contextDiv = document.getElementById('scheme-context-info');
  if (!contextDiv) {
    contextDiv = document.createElement('div');
    contextDiv.id = 'scheme-context-info';
    step3Header.parentElement.insertBefore(contextDiv, step3Header.nextSibling);
  }
  
  let contextHtml = '<div class="mb-4 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-200">';
  contextHtml += '<div class="flex flex-wrap items-center gap-4 text-sm">';
  
  if (data.semester) {
    contextHtml += `
      <div class="flex items-center">
        <i class="fas fa-calendar-alt text-blue-600 mr-2"></i>
        <span class="font-semibold text-gray-700">Semester:</span>
        <span class="ml-2 text-gray-900">${data.semester.semester_name} ${data.semester.school_year}</span>
      </div>
    `;
  }
  
  if (data.program) {
    contextHtml += `
      <div class="flex items-center">
        <i class="fas fa-graduation-cap text-blue-600 mr-2"></i>
        <span class="font-semibold text-gray-700">Program:</span>
        <span class="ml-2 text-gray-900">${data.program.program_code}</span>
      </div>
    `;
  }
  
  if (data.target_year_level) {
    contextHtml += `
      <div class="flex items-center">
        <i class="fas fa-layer-group text-blue-600 mr-2"></i>
        <span class="font-semibold text-gray-700">Year Level:</span>
        <span class="ml-2 text-gray-900">Year ${data.target_year_level}</span>
      </div>
    `;
  }
  
  contextHtml += '</div></div>';
  contextDiv.innerHTML = contextHtml;
}

// ✅ FUNCTION: Format number with commas
function formatNumber(num) {
  if (num === null || num === undefined || isNaN(num)) return '0.00';
  return parseFloat(num).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ✅ FUNCTION: Select a scheme
function selectScheme(schemeNum) {
  // Remove selected class from all scheme cards
  document.querySelectorAll('.scheme-card').forEach(card => {
    card.classList.remove('selected', 'border-primary');
    card.classList.add('border-gray-300');
  });
  
  // Add selected class to the clicked scheme card
  const schemeCards = document.querySelectorAll('.scheme-card');
  const selectedCard = schemeCards[schemeNum - 1];
  
  if (selectedCard) {
    selectedCard.classList.add('selected', 'border-primary');
    selectedCard.classList.remove('border-gray-300');
    
    // Check the radio button
    const radioButton = selectedCard.querySelector('input[type="radio"]');
    if (radioButton) {
      radioButton.checked = true;
      
      // Store scheme_id globally
      window.selectedSchemeId = parseInt(radioButton.dataset.schemeId);
      console.log('✅ Selected scheme_id:', window.selectedSchemeId);
      
      // Update review section
      updateReviewSectionWithSchemes();
    }
  }
}

// ✅ FUNCTION: Update the review section with actual scheme data
function updateReviewSectionWithSchemes() {
  const selectedScheme = document.querySelector('input[name="scheme"]:checked');
  const reviewScheme = document.getElementById('reviewScheme');
  
  if (!reviewScheme) return;
  
  if (selectedScheme && window.tuitionSchemesData) {
    const schemeId = parseInt(selectedScheme.dataset.schemeId);
    const schemes = window.tuitionSchemesData.schemes;
    
    let selectedSchemeData = null;
    let schemeName = '';
    
    // Find the selected scheme from the data
    if (schemes.installment_scheme_1 && schemes.installment_scheme_1.scheme_id === schemeId) {
      selectedSchemeData = schemes.installment_scheme_1;
      schemeName = selectedSchemeData.scheme_name;
    } else if (schemes.installment_scheme_2 && schemes.installment_scheme_2.scheme_id === schemeId) {
      selectedSchemeData = schemes.installment_scheme_2;
      schemeName = selectedSchemeData.scheme_name;
    } else if (schemes.full_payment && schemes.full_payment.scheme_id === schemeId) {
      selectedSchemeData = schemes.full_payment;
      schemeName = selectedSchemeData.scheme_name;
    }
    
    if (selectedSchemeData) {
      reviewScheme.innerHTML = `<p class="font-semibold text-primary text-lg mb-3">${schemeName}</p>`;
      
      // Display scheme details based on type
      if (selectedSchemeData.scheme_type === 'installment') {
        reviewScheme.innerHTML += `
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
              <p class="text-gray-600 text-sm">Down Payment</p>
              <p class="font-bold text-primary">₱${formatNumber(selectedSchemeData.downpayment)}</p>
            </div>
            <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
              <p class="text-gray-600 text-sm">Monthly Payment</p>
              <p class="font-bold text-primary">₱${formatNumber(selectedSchemeData.monthly_payment)}</p>
            </div>
            <div class="col-span-2 bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
              <p class="text-gray-600 text-sm">Number of Months</p>
              <p class="font-bold text-primary">${selectedSchemeData.months} months</p>
            </div>
            ${selectedSchemeData.discount > 0 ? `
              <div class="col-span-2 bg-green-50 p-3 rounded-xl border border-green-200">
                <p class="text-gray-600 text-sm">Discount Applied</p>
                <p class="font-bold text-green-700">₱${formatNumber(selectedSchemeData.discount)}</p>
              </div>
            ` : ''}
            <div class="col-span-2 bg-gray-100 p-3 rounded-xl border border-gray-300">
              <p class="text-gray-700 text-sm font-semibold">Total Amount to Pay</p>
              <p class="font-bold text-xl text-primary">₱${formatNumber(selectedSchemeData.final_amount)}</p>
            </div>
          </div>
        `;
      } else {
        // Full payment / Cash scheme
        reviewScheme.innerHTML += `
          <div class="grid grid-cols-2 gap-3">
            <div class="bg-gradient-to-br from-primary/10 to-primary/5 p-3 rounded-xl border border-primary/20">
              <p class="text-gray-600 text-sm">Original Amount</p>
              <p class="font-bold text-gray-500 line-through">₱${formatNumber(selectedSchemeData.amount)}</p>
            </div>
            <div class="bg-green-50 p-3 rounded-xl border border-green-200">
              <p class="text-gray-600 text-sm">Cash Discount</p>
              <p class="font-bold text-green-700">₱${formatNumber(selectedSchemeData.discount)}</p>
            </div>
            <div class="col-span-2 bg-gray-100 p-3 rounded-xl border border-gray-300">
              <p class="text-gray-700 text-sm font-semibold">Cash Payment</p>
              <p class="font-bold text-xl text-primary">₱${formatNumber(selectedSchemeData.final_amount)}</p>
            </div>
            <div class="col-span-2 text-center mt-2">
              <span class="inline-block px-4 py-2 bg-green-100 text-green-800 rounded-lg text-sm font-bold">
                <i class="fas fa-check-circle mr-1"></i> You save ₱${formatNumber(selectedSchemeData.discount)}!
              </span>
            </div>
          </div>
        `;
      }
      
      // Store selected scheme ID for submission
      window.selectedSchemeId = schemeId;
      
      console.log("✅ Updated review section with scheme:", schemeName);
    }
  } else {
    reviewScheme.innerHTML = '<p class="text-red-500">No payment scheme selected</p>';
  }
}

// ============================================
// ENROLLMENT VALIDATION & PREPARATION
// ============================================

// ============================================
// ENROLLMENT VALIDATION & SUBMISSION
// UPDATED FOR AUTO YEAR LEVEL CALCULATION
// ============================================

/**
 * Validate and prepare enrollment data before submission
 * ✅ UPDATED: Removed year_level - backend auto-calculates it!
 */
async function validateAndPrepareEnrollment() {
  try {
    console.log('🔍 Starting enrollment validation...');

    // 1. Get current student data
    const currentStudent = window.getCurrentStudent?.();
    
    if (!currentStudent) {
      throw new Error('Student information not found. Please refresh the page.');
    }

    const studentId = currentStudent.student_id;
    const programId = currentStudent.program_id;
    
    if (!studentId) {
      throw new Error('Student ID not found. Please log in again.');
    }

    if (!programId) {
      throw new Error('Program information not found. Please refresh the page.');
    }

    console.log('👤 Student Data:', { studentId, programId });

    // 2. Get enrollment period
    const enrollmentPeriod = window.currentEnrollmentPeriod;
    if (!enrollmentPeriod) {
      throw new Error('Enrollment period information not found. Please refresh the page.');
    }

    // 3. Get semester_id from enrollment period
    const semesterId = enrollmentPeriod.semester_id || 
                       enrollmentPeriod.semesters?.semester_id;

    if (!semesterId) {
      console.error('❌ Could not find semester_id in enrollment period');
      throw new Error('Semester information not found. Please refresh the page.');
    }

    console.log('📌 Using Semester ID:', semesterId);

    // 4. Validate payment scheme selection
    const selectedScheme = document.querySelector('input[name="scheme"]:checked');
    if (!selectedScheme) {
      throw new Error('Please select a payment scheme');
    }

    const schemeId = window.selectedSchemeId || parseInt(selectedScheme.dataset.schemeId);
    if (!schemeId) {
      throw new Error('Payment scheme information not found. Please refresh the page.');
    }

    console.log('💳 Scheme ID:', schemeId);

    // 5. Get selected subjects
    const selectedSubjects = [];
    document.querySelectorAll('.subject-checkbox:checked:not(:disabled)').forEach(checkbox => {
      const subjectId = parseInt(checkbox.dataset.subjectId);
      const units = parseFloat(checkbox.dataset.units) || 0;
      
      if (subjectId) {
        selectedSubjects.push({
          subject_id: subjectId,
          units: units
        });
      }
    });

    if (selectedSubjects.length === 0) {
      throw new Error('Please select at least one subject to enroll in.');
    }

    console.log('📚 Selected Subjects:', selectedSubjects);

    // 6. ✅ OPTIONAL: Verify with backend the calculated year level
    console.log('🔍 Verifying enrollment eligibility with backend...');
    
    const eligibilityCheck = await fetch(
      `https://eucpaynroll-2.onrender.com/api/enrollments/check-eligibility?student_id=${studentId}&semester_id=${semesterId}`
    );
    
    const eligibilityResult = await eligibilityCheck.json();
    
    if (!eligibilityResult.canEnroll) {
      throw new Error(eligibilityResult.message || 'You are not eligible to enroll at this time');
    }
    
    console.log(`✅ Eligibility confirmed - Year Level: ${eligibilityResult.yearLevel}`);
    console.log(`📊 Progression: ${eligibilityResult.yearLevelInfo?.progressionType}`);

    // 7. Prepare enrollment data
    // ✅ UPDATED: REMOVED year_level - backend will auto-calculate it!
    const enrollmentData = {
      student_id: studentId,
      program_id: parseInt(programId),
      scheme_id: parseInt(schemeId),
      semester_id: parseInt(semesterId),
      // ❌ REMOVED: year_level parameter
      subjects: selectedSubjects.map(s => ({
        subject_id: parseInt(s.subject_id),
        units: parseFloat(s.units)
      }))
    };

    console.log('📦 Prepared Enrollment Data (year_level will be auto-calculated):', enrollmentData);
    console.log(`📊 Expected Year Level from backend: ${eligibilityResult.yearLevel}`);

    // 8. Validate all required fields
    if (!enrollmentData.student_id) throw new Error('Missing student_id');
    if (isNaN(enrollmentData.program_id)) throw new Error('Invalid program_id');
    if (isNaN(enrollmentData.scheme_id)) throw new Error('Invalid scheme_id');
    if (isNaN(enrollmentData.semester_id)) throw new Error('Invalid semester_id');
    // ✅ REMOVED: year_level validation - backend handles it
    if (!enrollmentData.subjects || enrollmentData.subjects.length === 0) {
      throw new Error('No subjects selected');
    }

    console.log('✅ Enrollment data validation passed');

    return {
      success: true,
      data: enrollmentData,
      expectedYearLevel: eligibilityResult.yearLevel,
      yearLevelInfo: eligibilityResult.yearLevelInfo
    };

  } catch (error) {
    console.error('❌ Enrollment validation error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ============================================
// ENROLLMENT SUBMISSION WITH PAYMENT
// ============================================

/**
 * Submit enrollment with payment
 * ✅ UPDATED: Works with auto year level calculation
 */
async function submitEnrollmentWithPayment() {
  const submitBtn = document.getElementById('submitBtn');
  const originalText = submitBtn?.innerHTML;
  
  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Validating...';
    }

    console.log('🚀 Starting enrollment submission process...');

    // Step 1: Validate
    const validation = await validateAndPrepareEnrollment();
    
    if (!validation.success) {
      throw new Error(validation.error);
    }

    console.log('✅ Validation passed:', validation.data);
    console.log(`📊 Expected Year Level: ${validation.expectedYearLevel}`);

    // Step 2: Submit enrollment
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Creating enrollment...';
    }

    const enrollmentResponse = await fetch('https://eucpaynroll-2.onrender.com/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.data)
    });

    if (!enrollmentResponse.ok) {
      const errorData = await enrollmentResponse.json().catch(() => ({
        error: `HTTP ${enrollmentResponse.status}`
      }));
      
      // Show detailed error info
      let errorMessage = errorData.error || 'Failed to create enrollment';
      
      if (errorData.yearLevel) {
        errorMessage += `\n\nExpected Year Level: ${errorData.yearLevel}`;
      }
      
      if (errorData.reason === 'already_enrolled') {
        errorMessage += `\n\nYou already have an active enrollment for this semester.`;
        if (errorData.existing_enrollment_id) {
          errorMessage += `\nEnrollment ID: ${errorData.existing_enrollment_id}`;
        }
      }
      
      throw new Error(errorMessage);
    }

    const enrollmentResult = await enrollmentResponse.json();
    const enrollmentId = enrollmentResult.enrollment_id;
    const assignedYearLevel = enrollmentResult.year_level;
    const yearLevelInfo = enrollmentResult.yearLevelInfo;
    const studentId = validation.data.student_id;

    console.log('✅ Enrollment created:', {
      enrollmentId,
      assignedYearLevel,
      progressionType: yearLevelInfo?.progressionType
    });

    // ✅ Show year level confirmation
    if (yearLevelInfo) {
      console.log(`📊 Year Level Assignment:`);
      console.log(`   - Assigned: Year ${assignedYearLevel}`);
      console.log(`   - Progression: ${yearLevelInfo.progressionType}`);
      console.log(`   - Message: ${yearLevelInfo.message}`);
      
      if (yearLevelInfo.lastEnrollment) {
        console.log(`   - Previous: Year ${yearLevelInfo.lastEnrollment.yearLevel}, ${yearLevelInfo.lastEnrollment.semester}`);
      }
    }

    // ============================================
    // Step 3: Generate Billing FIRST
    // ============================================
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Generating billing...';
    }

    const currentStudent = window.getCurrentStudent?.();
    const createdBy = currentStudent?.user_id || studentId;

    console.log('💰 Generating billing for enrollment:', enrollmentId);

    const billingResponse = await fetch('https://eucpaynroll-2.onrender.com/enrollment/generate-billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enrollment_id: enrollmentId,
        created_by: createdBy
      })
    });

    if (!billingResponse.ok) {
      const errorData = await billingResponse.json().catch(() => ({
        error: `HTTP ${billingResponse.status}`
      }));
      throw new Error(errorData.error || 'Failed to generate billing');
    }

    const billingResult = await billingResponse.json();
    console.log('✅ Billing generated:', billingResult);

    // ============================================
    // Step 4: Create Payment Checkout
    // ============================================
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Creating payment checkout...';
    }

    const checkoutResponse = await fetch('https://eucpaynroll-2.onrender.com/enrollment/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enrollment_id: enrollmentId,
        created_by: createdBy
      })
    });

    if (!checkoutResponse.ok) {
      const errorData = await checkoutResponse.json().catch(() => ({
        error: `HTTP ${checkoutResponse.status}`
      }));
      throw new Error(errorData.error || 'Failed to create payment checkout');
    }

    const checkoutResult = await checkoutResponse.json();
    console.log('✅ Payment checkout created:', checkoutResult);

    // Step 5: Redirect to payment
    const { checkout_url, is_mock, payment_id, amount, payment_type } = checkoutResult;

    if (!checkout_url) {
      throw new Error('No checkout URL received');
    }

    console.log('🌐 Redirecting to:', checkout_url);
    
    // ✅ Show success with year level info
    if (typeof Swal !== 'undefined') {
      let progressionMessage = '';
      if (yearLevelInfo) {
        switch (yearLevelInfo.progressionType) {
          case 'new_student':
            progressionMessage = `<p class="text-blue-600">🎓 Starting your journey in Year ${assignedYearLevel}!</p>`;
            break;
          case 'same_year_progression':
            progressionMessage = `<p class="text-green-600">↔️ Continuing in Year ${assignedYearLevel} (2nd Semester)</p>`;
            break;
          case 'year_advancement':
            progressionMessage = `<p class="text-purple-600">⬆️ Congratulations! Advancing to Year ${assignedYearLevel}!</p>`;
            break;
        }
      }
      
      Swal.fire({
        icon: 'success',
        title: 'Enrollment Created!',
        html: `
          <div class="text-left">
            <p class="mb-2 font-semibold text-green-700">✅ Your enrollment has been successfully created!</p>
            ${progressionMessage}
            <div class="bg-gray-50 p-3 rounded-lg mt-3 mb-3">
              <p class="text-sm"><strong>Enrollment ID:</strong> ${enrollmentId}</p>
              <p class="text-sm"><strong>Year Level:</strong> Year ${assignedYearLevel}</p>
              <p class="text-sm"><strong>Payment ID:</strong> ${payment_id}</p>
              <p class="text-sm"><strong>Amount:</strong> ₱${formatNumber(amount)}</p>
              <p class="text-sm"><strong>Type:</strong> ${payment_type}</p>
              <p class="text-sm"><strong>Billing:</strong> Generated ✅</p>
            </div>
            <p class="text-sm text-center">Redirecting to payment...</p>
            ${is_mock ? '<p class="text-xs text-orange-600 text-center mt-2">⚠️ TEST MODE</p>' : ''}
          </div>
        `,
        timer: 3000,
        timerProgressBar: true,
        showConfirmButton: false,
        allowOutsideClick: false
      }).then(() => {
        window.location.href = checkout_url;
      });
    } else {
      alert(`✅ Enrollment created for Year ${assignedYearLevel}! Redirecting to payment...`);
      window.location.href = checkout_url;
    }

  } catch (error) {
    console.error('❌ Enrollment failed:', error);
    
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'error',
        title: 'Enrollment Error',
        html: `
          <p class="text-red-600">${error.message}</p>
          <p class="text-xs text-gray-500 mt-2">Check console (F12) for details</p>
        `,
        confirmButtonText: 'OK'
      });
    } else {
      alert(`❌ Error: ${error.message}`);
    }
    
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText || '<i class="fas fa-check mr-2"></i> Submit & Proceed to Payment';
    }
  }
}

// ============================================
// HELPER: Format Number
// ============================================
function formatNumber(num) {
  if (num === null || num === undefined || isNaN(num)) return '0.00';
  return parseFloat(num).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ============================================
// ENROLLMENT SUBMISSION
// ============================================

/**
 * Submit enrollment with payment
 */
async function submitEnrollmentWithPayment() {
  const submitBtn = document.getElementById('submitBtn');
  const originalText = submitBtn?.innerHTML;
  
  try {
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Validating...';
    }

    console.log('🚀 Starting enrollment submission process...');

    // Step 1: Validate
    const validation = await validateAndPrepareEnrollment();
    
    if (!validation.success) {
      throw new Error(validation.error);
    }

    console.log('✅ Validation passed:', validation.data);

    // Step 2: Submit enrollment
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Creating enrollment...';
    }

    const enrollmentResponse = await fetch('https://eucpaynroll-2.onrender.com/api/enrollments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.data)
    });

    if (!enrollmentResponse.ok) {
      const errorData = await enrollmentResponse.json().catch(() => ({
        error: `HTTP ${enrollmentResponse.status}`
      }));
      throw new Error(errorData.error || 'Failed to create enrollment');
    }

    const enrollmentResult = await enrollmentResponse.json();
    const enrollmentId = enrollmentResult.enrollment_id;
    const studentId = validation.data.student_id;

    console.log('✅ Enrollment created:', enrollmentId);

    // ============================================
    // Step 3: Generate Billing FIRST
    // ============================================
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Generating billing...';
    }

    const currentStudent = window.getCurrentStudent?.();
    const createdBy = currentStudent?.user_id || studentId;

    console.log('💰 Generating billing for enrollment:', enrollmentId);

    const billingResponse = await fetch('https://eucpaynroll-2.onrender.com/enrollment/generate-billing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enrollment_id: enrollmentId,
        created_by: createdBy
      })
    });

    if (!billingResponse.ok) {
      const errorData = await billingResponse.json().catch(() => ({
        error: `HTTP ${billingResponse.status}`
      }));
      throw new Error(errorData.error || 'Failed to generate billing');
    }

    const billingResult = await billingResponse.json();
    console.log('✅ Billing generated:', billingResult);

    // ============================================
    // Step 4: Create Payment Checkout
    // ============================================
    if (submitBtn) {
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Creating payment checkout...';
    }

    const checkoutResponse = await fetch('https://eucpaynroll-2.onrender.com/enrollment/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        enrollment_id: enrollmentId,
        created_by: createdBy
      })
    });

    if (!checkoutResponse.ok) {
      const errorData = await checkoutResponse.json().catch(() => ({
        error: `HTTP ${checkoutResponse.status}`
      }));
      throw new Error(errorData.error || 'Failed to create payment checkout');
    }

    const checkoutResult = await checkoutResponse.json();
    console.log('✅ Payment checkout created:', checkoutResult);

    // Step 5: Redirect to payment
    const { checkout_url, is_mock, payment_id, amount, payment_type } = checkoutResult;

    if (!checkout_url) {
      throw new Error('No checkout URL received');
    }

    console.log('🌐 Redirecting to:', checkout_url);
    
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'success',
        title: 'Enrollment Created!',
        html: `
          <div class="text-left">
            <p class="mb-2 font-semibold text-green-700">✅ Your enrollment has been successfully created!</p>
            <div class="bg-gray-50 p-3 rounded-lg mt-3 mb-3">
              <p class="text-sm"><strong>Enrollment ID:</strong> ${enrollmentId}</p>
              <p class="text-sm"><strong>Payment ID:</strong> ${payment_id}</p>
              <p class="text-sm"><strong>Amount:</strong> ₱${formatNumber(amount)}</p>
              <p class="text-sm"><strong>Type:</strong> ${payment_type}</p>
              <p class="text-sm"><strong>Billing:</strong> Generated ✅</p>
            </div>
            <p class="text-sm text-center">Redirecting to payment...</p>
            ${is_mock ? '<p class="text-xs text-orange-600 text-center mt-2">⚠️ TEST MODE</p>' : ''}
          </div>
        `,
        timer: 2000,
        timerProgressBar: true,
        showConfirmButton: false,
        allowOutsideClick: false
      }).then(() => {
        window.location.href = checkout_url;
      });
    } else {
      alert(`✅ Enrollment created! Redirecting to payment...`);
      window.location.href = checkout_url;
    }

  } catch (error) {
    console.error('❌ Enrollment failed:', error);
    
    if (typeof Swal !== 'undefined') {
      Swal.fire({
        icon: 'error',
        title: 'Enrollment Error',
        html: `
          <p class="text-red-600">${error.message}</p>
          <p class="text-xs text-gray-500 mt-2">Check console (F12) for details</p>
        `,
        confirmButtonText: 'OK'
      });
    } else {
      alert(`❌ Error: ${error.message}`);
    }
    
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText || '<i class="fas fa-check mr-2"></i> Submit & Proceed to Payment';
    }
  }
}