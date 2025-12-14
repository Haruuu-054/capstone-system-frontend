// payment-api.js - Payment API Fetch Handler
// Handles all payment-related backend endpoints

// ============================================
// API CONFIGURATION
// ============================================
const BASE_URL = 'https://eucpaynroll-2.onrender.com';
const PAYMENTS_API_BASE_URL = `${BASE_URL}/api/payments`;
const BILLING_API_BASE_URL = `${BASE_URL}/api/enrollment-billing`;

// ============================================
// UTILITY FUNCTIONS
// ============================================

/**
 * Generic fetch wrapper with error handling
 */
async function fetchAPI(endpoint, baseUrl = PAYMENTS_API_BASE_URL, options = {}) {
  try {
    const url = `${baseUrl}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || `HTTP error! status: ${response.status}`);
    }

    return { success: true, data };
  } catch (error) {
    console.error('API Error:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Get user session (student and user IDs)
 */
function getUserSession() {
  // Try to get from currentStudent (loaded by fetch.js)
  const currentStudent = window.getCurrentStudent?.();
  
  if (currentStudent) {
    return {
      studentId: currentStudent.student_id,
      userId: currentStudent.user_id || currentStudent.student_id,
      enrollmentId: currentStudent.enrollment_id || null
    };
  }
  
  // Fallback to localStorage
  const studentId = localStorage.getItem('student_id');
  const userId = localStorage.getItem('user_id') || studentId;
  
  return { 
    studentId, 
    userId,
    enrollmentId: localStorage.getItem('enrollment_id') || null
  };
}

// ============================================
// PAYMENT VALIDATION & PREPARATION
// ============================================

/**
 * Validate and prepare payment data before checkout
 * @returns {Promise<Object>} Prepared payment data or error
 */
async function validateAndPreparePayment(amount) {
  try {
    // 1. Get current student data
    const currentStudent = window.getCurrentStudent?.();
    
    if (!currentStudent) {
      throw new Error('Student information not found. Please refresh the page.');
    }

    const studentId = currentStudent.student_id;
    const userId = currentStudent.user_id || currentStudent.student_id;
    
    if (!studentId) {
      throw new Error('Student ID not found. Please log in again.');
    }

    console.log('👤 Student Data:', {
      studentId,
      userId,
      enrollmentId: currentStudent.enrollment_id,
      enrollmentStatus: currentStudent.enrollment_status
    });

    // 2. Fetch current balance from backend
    const balanceResult = await getStudentBalance(studentId);
    
    if (!balanceResult.success) {
      throw new Error('Failed to fetch account balance. Please try again.');
    }

    const { balance, has_balance, pending_installments } = balanceResult.data;

    console.log('💰 Balance Data:', {
      balance,
      has_balance,
      hasPendingInstallments: pending_installments?.length > 0
    });

    // 3. Validate amount
    const paymentAmount = parseFloat(amount);
    
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      throw new Error('Please enter a valid amount');
    }

    if (!has_balance || balance <= 0) {
      throw new Error('You have no outstanding balance to pay');
    }

    if (paymentAmount > balance) {
      throw new Error(`Amount exceeds your balance of ₱${balance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`);
    }

    // 4. Determine payment type based on student status
    let paymentType = 'balance'; // Default
    let enrollmentId = null;

    // Check if student has an active enrollment
    if (currentStudent.enrollment_id && 
        (currentStudent.enrollment_status === 'Enrolled' || 
         currentStudent.enrollment_status === 'Active')) {
      
      enrollmentId = currentStudent.enrollment_id;
      
      // If they have pending installments, prioritize monthly payment
      if (pending_installments && pending_installments.length > 0) {
        const nextInstallment = pending_installments[0];
        
        // If paying exact installment amount, mark as monthly payment
        if (Math.abs(paymentAmount - parseFloat(nextInstallment.amount)) < 0.01) {
          paymentType = 'monthly';
          console.log('✅ Detected monthly installment payment');
        }
      }
    }

    // 5. Prepare payload
    const payload = {
      student_id: studentId,
      enrollment_id: enrollmentId,
      payment_type: paymentType,
      custom_amount: paymentAmount,
      created_by: userId
    };

    console.log('📦 Prepared Payment Payload:', payload);

    return {
      success: true,
      data: payload,
      balance: balance,
      paymentAmount: paymentAmount
    };

  } catch (error) {
    console.error('❌ Payment validation error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ============================================
// PAYMENT CHECKOUT
// ============================================

/**
 * Create payment checkout session - USES BILLING API
 * @param {Object} preparedData - Pre-validated payment data
 * @returns {Promise} Checkout session data
 */
async function createPaymentCheckout(preparedData) {
  console.log('📤 Sending to backend:', preparedData);

  return await fetchAPI('/create-checkout', BILLING_API_BASE_URL, {
    method: 'POST',
    body: JSON.stringify(preparedData)
  });
}

/**
 * Handle payment form submission
 */
async function handlePaymentSubmit(event) {
  event.preventDefault();
  
  const form = event.target;
  const amount = form.querySelector('#payment_amount')?.value;
  const paymentMethod = form.querySelector('#payment_method')?.value;

  // Show loading state
  const submitBtn = form.querySelector('#submitPaymentBtn');
  const originalText = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Validating...';

  try {
    // 1. Validate and prepare payment data
    const validation = await validateAndPreparePayment(amount);
    
    if (!validation.success) {
      throw new Error(validation.error);
    }

    // 2. Show confirmation dialog
    const confirmed = await showPaymentConfirmation(validation);
    
    if (!confirmed) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;
      return;
    }

    // 3. Update button text
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Creating checkout...';

    // 4. Create checkout session
    const result = await createPaymentCheckout(validation.data);

    if (result.success) {
      const { checkout_url, is_mock, payment_id, amount } = result.data;
      
      console.log('✅ Checkout created successfully:', result.data);
      
      if (is_mock) {
        // OFFLINE MODE: Show mock payment modal
        console.log('📍 Running in OFFLINE mode');
        showMockPaymentModal(result.data);
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      } else {
        // ONLINE MODE: Redirect to PayMongo
        console.log('🌐 Redirecting to PayMongo checkout:', checkout_url);
        
        // Store payment info before redirect
        sessionStorage.setItem('pending_payment_id', payment_id);
        sessionStorage.setItem('pending_payment_amount', amount);
        
        // Show success message
        showSuccess('Redirecting to payment gateway...');
        
        // Redirect to PayMongo checkout URL
        setTimeout(() => {
          window.location.href = checkout_url;
        }, 1000);
      }
    } else {
      throw new Error(result.error || 'Failed to create payment checkout');
    }
  } catch (error) {
    console.error('❌ Payment error:', error);
    showError(error.message || 'Failed to process payment. Please try again.');
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalText;
  }
}

// ============================================
// CONFIRMATION DIALOG
// ============================================

/**
 * Show payment confirmation dialog
 * @param {Object} validation - Validated payment data
 * @returns {Promise<boolean>} User confirmation
 */
function showPaymentConfirmation(validation) {
  return new Promise((resolve) => {
    const { paymentAmount, balance, data } = validation;
    const remainingBalance = balance - paymentAmount;

    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
    modal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-fade-in">
        <div class="text-center mb-6">
          <div class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <i class="fas fa-info-circle text-blue-600 text-3xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">Confirm Payment</h3>
          <p class="text-sm text-gray-600">Please review your payment details</p>
        </div>

        <div class="bg-gray-50 rounded-lg p-4 mb-6 space-y-3">
          <div class="flex justify-between text-sm">
            <span class="text-gray-600">Current Balance:</span>
            <span class="font-bold text-gray-900">₱${balance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="flex justify-between text-sm border-t border-gray-200 pt-2">
            <span class="text-gray-600">Amount to Pay:</span>
            <span class="font-bold text-primary text-lg">₱${paymentAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="flex justify-between text-sm border-t border-gray-200 pt-2">
            <span class="text-gray-600">Remaining Balance:</span>
            <span class="font-bold ${remainingBalance > 0 ? 'text-yellow-600' : 'text-green-600'}">
              ₱${remainingBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </span>
          </div>
          ${data.payment_type === 'monthly' ? `
          <div class="mt-3 p-2 bg-blue-50 rounded-lg border border-blue-200">
            <p class="text-xs text-blue-700 font-semibold">
              <i class="fas fa-calendar-check mr-1"></i>
              Monthly Installment Payment
            </p>
          </div>
          ` : ''}
        </div>

        <div class="flex gap-3">
          <button id="cancelPaymentBtn" 
                  class="flex-1 bg-gray-200 text-gray-700 font-semibold py-3 rounded-lg hover:bg-gray-300 transition-colors">
            Cancel
          </button>
          <button id="confirmPaymentBtn" 
                  class="flex-1 bg-gradient-to-r from-primary to-red-700 text-white font-semibold py-3 rounded-lg hover:from-primary/90 hover:to-red-700/90 transition-colors">
            <i class="fas fa-check mr-2"></i>Confirm
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Handle button clicks
    modal.querySelector('#confirmPaymentBtn').addEventListener('click', () => {
      modal.remove();
      resolve(true);
    });

    modal.querySelector('#cancelPaymentBtn').addEventListener('click', () => {
      modal.remove();
      resolve(false);
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.remove();
        resolve(false);
      }
    });
  });
}

// ============================================
// PAYMENT BALANCE ENDPOINTS
// ============================================

/**
 * Get student balance and payment information - USES PAYMENTS API
 * @param {string} studentId - Student ID
 * @returns {Promise} Balance data including pending installments and recent payments
 */
async function getStudentBalance(studentId) {
  return await fetchAPI(`/balance/${studentId}`, PAYMENTS_API_BASE_URL);
}

/**
 * Load and display balance on page
 */
async function loadBalanceData() {
  const currentStudent = window.getCurrentStudent?.();
  
  if (!currentStudent?.student_id) {
    console.error('No student ID found');
    return;
  }

  const result = await getStudentBalance(currentStudent.student_id);
  
  if (result.success) {
    const { data } = result;
    
    // Update balance displays
    updateBalanceDisplay(data.balance || 0);

    // Update student info if available
    if (data.student_name) {
      const nameEl = document.getElementById('student_name');
      if (nameEl) nameEl.textContent = data.student_name;
    }

    // Display pending installments
    displayPendingInstallments(data.pending_installments || []);
    
    // Display recent payments (if balance endpoint returns them)
    if (data.recent_payments) {
      displayPaymentHistory(data.recent_payments);
    }

    // Calculate and update progress
    updatePaymentProgress(data);
    
    // Update card visibility based on balance
    updatePaymentCardsVisibility(data);

    return data;
  } else {
    console.error('Failed to load balance:', result.error);
    showError('Failed to load balance information');
  }
}

/**
 * Update balance display in form hint
 */
function updateBalanceDisplay(balance) {
  const balanceDisplay = document.getElementById('balance_display');
  if (balanceDisplay) {
    balanceDisplay.textContent = `₱${balance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
  }
  
  // Update the main balance card too
  const accountBalance = document.getElementById('account_balance');
  if (accountBalance) {
    accountBalance.textContent = `₱${balance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
  }
}

// ============================================
// MOCK PAYMENT (OFFLINE MODE)
// ============================================

/**
 * Complete mock payment (for offline testing) - USES PAYMENTS API
 */
async function completeMockPayment(paymentId, success = true) {
  const { userId } = getUserSession();
  
  return await fetchAPI(`/mock-complete/${paymentId}`, PAYMENTS_API_BASE_URL, {
    method: 'POST',
    body: JSON.stringify({
      success,
      payment_method: 'mock_payment',
      completed_by: userId
    })
  });
}

/**
 * Show mock payment modal
 */
function showMockPaymentModal(checkoutData) {
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
      <div class="text-center mb-6">
        <div class="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <i class="fas fa-exclamation-triangle text-yellow-600 text-2xl"></i>
        </div>
        <h3 class="text-xl font-bold text-gray-900 mb-2">Offline Mode</h3>
        <p class="text-sm text-gray-600">This is a mock payment for testing purposes</p>
      </div>

      <div class="bg-gray-50 rounded-lg p-4 mb-6 space-y-2">
        <div class="flex justify-between text-sm">
          <span class="text-gray-600">Amount:</span>
          <span class="font-bold text-gray-900">₱${parseFloat(checkoutData.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-gray-600">Payment ID:</span>
          <span class="font-mono text-xs text-gray-900">${checkoutData.payment_id}</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-gray-600">Type:</span>
          <span class="text-gray-900 capitalize">${checkoutData.payment_type}</span>
        </div>
      </div>

      <div class="flex gap-3">
        <button onclick="handleMockPayment('${checkoutData.payment_id}', false)" 
                class="flex-1 bg-gray-200 text-gray-700 font-semibold py-3 rounded-lg hover:bg-gray-300 transition-colors">
          <i class="fas fa-times mr-2"></i>Fail
        </button>
        <button onclick="handleMockPayment('${checkoutData.payment_id}', true)" 
                class="flex-1 bg-gradient-to-r from-green-500 to-green-600 text-white font-semibold py-3 rounded-lg hover:from-green-600 hover:to-green-700 transition-colors">
          <i class="fas fa-check mr-2"></i>Success
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

/**
 * Handle mock payment completion
 */
async function handleMockPayment(paymentId, success) {
  const modal = document.querySelector('.fixed.inset-0');
  const result = await completeMockPayment(paymentId, success);

  if (result.success) {
    modal.remove();
    
    if (success) {
      showSuccess('Payment completed successfully!');
      setTimeout(() => {
        loadBalanceData();
        loadPaymentHistory();
      }, 1000);
    } else {
      showError('Payment failed');
    }
  } else {
    showError(result.error || 'Failed to process mock payment');
  }
}

window.handleMockPayment = handleMockPayment;

// ============================================
// PAYMENT HISTORY & STATUS
// ============================================

/**
 * Get payment history for student - USES PAYMENTS API
 */
async function getPaymentHistory(studentId, limit = 20, offset = 0) {
  return await fetchAPI(`/history/${studentId}?limit=${limit}&offset=${offset}`, PAYMENTS_API_BASE_URL);
}

/**
 * Load and display payment history
 */
async function loadPaymentHistory(limit = 5) {
  console.log('📜 Loading payment history...');
  
  const { studentId } = getUserSession();
  
  console.log('Student ID from session:', studentId);
  
  if (!studentId) {
    console.error('❌ No student ID found, cannot load payment history');
    const tbody = document.getElementById('payment_history_tbody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="py-8 px-4 text-center text-gray-500">
            <i class="fas fa-exclamation-circle text-2xl mb-2 text-red-400 block"></i>
            <p>Unable to load payment history. Please log in.</p>
          </td>
        </tr>
      `;
    }
    return;
  }

  const result = await getPaymentHistory(studentId, limit);
  
  console.log('Payment history result:', result);
  
  if (result.success) {
    console.log('✅ Payment history loaded:', result.data.payments?.length, 'payments');
    displayPaymentHistory(result.data.payments || []);
  } else {
    console.error('❌ Failed to load payment history:', result.error);
    const tbody = document.getElementById('payment_history_tbody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="py-8 px-4 text-center text-gray-500">
            <i class="fas fa-exclamation-circle text-2xl mb-2 text-red-400 block"></i>
            <p>Error loading payment history</p>
            <p class="text-xs mt-2 text-red-600">${result.error}</p>
          </td>
        </tr>
      `;
    }
  }
}

/**
 * Get payment status - USES PAYMENTS API
 */
async function getPaymentStatus(paymentId) {
  return await fetchAPI(`/status/${paymentId}`, PAYMENTS_API_BASE_URL);
}

/**
 * Check for payment return from gateway
 */
function checkPaymentReturn() {
  const urlParams = new URLSearchParams(window.location.search);
  const status = urlParams.get('status');
  const paymentId = urlParams.get('payment_id');
  
  if (status && paymentId) {
    console.log('🔄 Detected payment return:', { status, paymentId });
    
    // Clean URL
    window.history.replaceState({}, document.title, window.location.pathname);
    
    if (status === 'success') {
      // Show loading message
      showSuccess('Verifying payment status...');
      
      // Poll for payment status
      pollPaymentStatus(paymentId, 30, 2000).then(payment => {
        if (payment) {
          if (payment.status === 'Completed') {
            showPaymentSuccessModal(payment);
            loadBalanceData();
            loadPaymentHistory();
          } else if (payment.status === 'Failed') {
            showError('Payment failed. Please try again.');
          } else if (payment.status === 'Cancelled') {
            showError('Payment was cancelled.');
          }
        } else {
          showError('Unable to verify payment status. Please check your payment history.');
        }
      });
    } else if (status === 'cancelled') {
      showError('Payment was cancelled.');
    } else if (status === 'error') {
      const message = urlParams.get('message') || 'An error occurred';
      showError(message);
    }
  }
}

/**
 * Poll payment status (for pending payments)
 */
async function pollPaymentStatus(paymentId, maxAttempts = 30, interval = 2000) {
  let attempts = 0;
  
  const poll = async () => {
    if (attempts >= maxAttempts) {
      console.log('Max polling attempts reached');
      return null;
    }

    const result = await getPaymentStatus(paymentId);
    
    if (result.success) {
      const status = result.data.payment.status;
      console.log(`📊 Payment status (attempt ${attempts + 1}):`, status);
      
      if (status === 'Completed' || status === 'Failed' || status === 'Cancelled') {
        return result.data.payment;
      }
    }

    attempts++;
    await new Promise(resolve => setTimeout(resolve, interval));
    return poll();
  };

  return poll();
}

/**
 * Show payment success modal with balance information
 */
async function showPaymentSuccessModal(payment) {
  // Fetch current balance to show before/after
  const { studentId } = getUserSession();
  const balanceResult = await getStudentBalance(studentId);
  
  let initialBalance = 0;
  let newBalance = 0;
  
  if (balanceResult.success) {
    // Current balance is already updated, so calculate initial balance
    newBalance = balanceResult.data.balance || 0;
    initialBalance = newBalance + parseFloat(payment.amount);
  }
  
  const modal = document.createElement('div');
  modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
  modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 text-center animate-fade-in">
      <!-- Success Icon with Animation -->
      <div class="relative w-24 h-24 mx-auto mb-4">
        <div class="absolute inset-0 bg-green-100 rounded-full animate-ping opacity-75"></div>
        <div class="relative w-24 h-24 bg-green-100 rounded-full flex items-center justify-center">
          <i class="fas fa-check-circle text-green-600 text-5xl"></i>
        </div>
      </div>
      
      <h3 class="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h3>
      <p class="text-gray-600 mb-6">Your payment has been processed successfully.</p>
      
      <!-- Balance Summary -->
      <div class="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-5 mb-4 border-2 border-green-200">
        <div class="space-y-3">
          <!-- Initial Balance -->
          <div class="flex justify-between items-center pb-3 border-b border-green-200">
            <span class="text-sm text-gray-600 font-medium">Previous Balance:</span>
            <span class="text-lg font-bold text-gray-700">₱${initialBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          
          <!-- Amount Paid -->
          <div class="flex justify-between items-center pb-3 border-b border-green-200">
            <span class="text-sm text-gray-600 font-medium">Amount Paid:</span>
            <span class="text-lg font-bold text-green-600">-₱${parseFloat(payment.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</span>
          </div>
          
          <!-- New Balance -->
          <div class="flex justify-between items-center pt-2">
            <span class="text-sm font-bold text-gray-700">New Balance:</span>
            <span class="text-2xl font-black ${newBalance === 0 ? 'text-green-600' : 'text-gray-900'}">
              ₱${newBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </span>
          </div>
          
          ${newBalance === 0 ? `
            <div class="mt-3 pt-3 border-t border-green-200">
              <div class="bg-white rounded-lg px-3 py-2 flex items-center justify-center gap-2">
                <i class="fas fa-trophy text-yellow-500"></i>
                <span class="text-sm font-bold text-green-700">Fully Paid!</span>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
      
      <!-- Payment Details -->
      <div class="bg-gray-50 rounded-lg p-4 mb-6 space-y-2 text-left">
        <div class="flex justify-between text-xs">
          <span class="text-gray-500">Payment ID:</span>
          <span class="font-mono text-gray-700">${payment.payment_id}</span>
        </div>
        <div class="flex justify-between text-xs">
          <span class="text-gray-500">Date & Time:</span>
          <span class="text-gray-700">${new Date(payment.payment_date || payment.created_at).toLocaleString('en-PH')}</span>
        </div>
        <div class="flex justify-between text-xs">
          <span class="text-gray-500">Payment Method:</span>
          <span class="text-gray-700 capitalize">${payment.method || 'Card'}</span>
        </div>
      </div>

      <!-- Auto-redirect message -->
      <p class="text-xs text-gray-500 mb-4">
        <i class="fas fa-info-circle mr-1"></i>
        Redirecting in <span id="countdown">5</span> seconds...
      </p>

      <!-- Action Buttons -->
      <div class="flex gap-3">
        <button onclick="window.location.href='payment.html'" 
                class="flex-1 bg-gray-200 text-gray-700 font-semibold py-3 rounded-lg hover:bg-gray-300 transition-colors text-sm">
          <i class="fas fa-redo mr-2"></i>Go Now
        </button>
        <button onclick="this.closest('.fixed').remove()" 
                class="flex-1 bg-gradient-to-r from-green-500 to-green-600 text-white font-semibold py-3 rounded-lg hover:from-green-600 hover:to-green-700 transition-colors text-sm">
          <i class="fas fa-check mr-2"></i>Close
        </button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // Auto-redirect countdown
  let countdown = 5;
  const countdownEl = modal.querySelector('#countdown');
  
  const countdownInterval = setInterval(() => {
    countdown--;
    if (countdownEl) {
      countdownEl.textContent = countdown;
    }
    
    if (countdown <= 0) {
      clearInterval(countdownInterval);
      modal.remove();
      window.location.href = 'payment.html';
    }
  }, 1000);
  
  // Clear countdown if modal is manually closed
  modal.querySelector('button[onclick*="remove"]').addEventListener('click', () => {
    clearInterval(countdownInterval);
  });
}

// ============================================
// UI HELPER FUNCTIONS
// ============================================

/**
 * Display pending installments
 */
function displayPendingInstallments(installments) {
  const container = document.getElementById('pending_installments');
  if (!container) return;

  if (!installments || installments.length === 0) {
    container.innerHTML = '<p class="text-sm text-gray-500 text-center py-4">No pending installments</p>';
    return;
  }

  container.innerHTML = installments.map(inst => `
    <div class="flex justify-between items-center p-3 bg-yellow-50 rounded-lg border border-yellow-200">
      <div>
        <p class="text-sm font-semibold text-gray-900">Installment ${inst.installment_number}</p>
        <p class="text-xs text-gray-600">Due: ${new Date(inst.due_date).toLocaleDateString('en-PH')}</p>
      </div>
      <p class="text-sm font-bold text-primary">₱${parseFloat(inst.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
    </div>
  `).join('');
}

/**
 * Display payment history in the HTML table
 */
function displayPaymentHistory(payments) {
  console.log('📊 Displaying payment history:', payments);
  
  const tbody = document.getElementById('payment_history_tbody');
  if (!tbody) {
    console.error('❌ Payment history tbody not found in DOM!');
    return;
  }

  console.log('✅ Found tbody element');

  if (!payments || payments.length === 0) {
    console.log('ℹ️ No payments to display');
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="py-8 px-4 text-center text-gray-500">
          <i class="fas fa-inbox text-3xl mb-2 text-gray-300 block"></i>
          <p>No payment history found</p>
        </td>
      </tr>
    `;
    return;
  }

  console.log(`📝 Rendering ${payments.length} payment rows`);

  tbody.innerHTML = payments.map(payment => {
    // Format date
    const date = new Date(payment.payment_date || payment.created_at);
    const formattedDate = date.toLocaleDateString('en-PH', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });

    // Get payment method from either direct field or from payment_transactions
    let paymentMethod = payment.method || 
                       (payment.payment_transactions && payment.payment_transactions[0]?.payment_method) || 
                       'card';

    // Map payment methods to display names and icons
    const methodMap = {
      'gcash': { name: 'GCash', icon: 'fa-mobile-alt', color: 'blue' },
      'paymaya': { name: 'PayMaya', icon: 'fa-wallet', color: 'green' },
      'grab_pay': { name: 'GrabPay', icon: 'fa-car', color: 'green' },
      'card': { name: 'Credit/Debit Card', icon: 'fa-credit-card', color: 'purple' },
      'bank_transfer': { name: 'Bank Transfer', icon: 'fa-university', color: 'purple' },
      'cash': { name: 'Cash', icon: 'fa-money-bill-wave', color: 'green' },
      'mock_payment': { name: 'Test Payment', icon: 'fa-flask', color: 'gray' }
    };

    const method = methodMap[paymentMethod] || { 
      name: paymentMethod || 'Other', 
      icon: 'fa-credit-card', 
      color: 'gray' 
    };

    // Map status to badge styles
    const statusMap = {
      'Completed': { bg: 'green', icon: 'fa-check-circle' },
      'Pending': { bg: 'yellow', icon: 'fa-clock' },
      'Failed': { bg: 'red', icon: 'fa-times-circle' },
      'Cancelled': { bg: 'gray', icon: 'fa-ban' }
    };

    const status = statusMap[payment.status] || { bg: 'yellow', icon: 'fa-clock' };

    return `
      <tr class="activity-item border-b border-gray-100">
        <td class="py-4 px-4 text-gray-900">${formattedDate}</td>
        <td class="py-4 px-4 text-gray-600">
          <div class="flex items-center gap-2">
            <i class="fas ${method.icon} text-${method.color}-500"></i>
            ${method.name}
          </div>
        </td>
        <td class="py-4 px-4 font-semibold text-gray-900">
          ₱${parseFloat(payment.amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
        </td>
        <td class="py-4 px-4">
          <span class="status-badge bg-${status.bg}-100 text-${status.bg}-700 border border-${status.bg}-200 text-xs">
            <i class="fas ${status.icon}"></i>
            ${payment.status}
          </span>
        </td>
      </tr>
    `;
  }).join('');
  
  console.log('✅ Payment history rendered successfully');
}

/**
 * Update payment progress bar
 */
function updatePaymentProgress(data) {
  if (!data.total_tuition || !data.total_paid) return;

  const progressBar = document.querySelector('.progress-bar');
  if (!progressBar) return;

  const percentage = (data.total_paid / data.total_tuition) * 100;
  const roundedPercentage = Math.round(percentage);

  progressBar.style.width = `${roundedPercentage}%`;
  
  const progressText = progressBar.parentElement?.nextElementSibling;
  if (progressText) {
    progressText.textContent = `${roundedPercentage}% of tuition paid`;
  }

  // Update the status badge
  const statusBadge = document.querySelector('.status-badge');
  if (statusBadge && statusBadge.textContent.includes('Paid')) {
    statusBadge.textContent = `${roundedPercentage}% Paid`;
  }
}

/**
 * Update visibility of payment cards based on balance
 */
function updatePaymentCardsVisibility(balanceData) {
  const balance = balanceData.balance || 0;
  const hasPendingInstallments = balanceData.pending_installments && 
                                  balanceData.pending_installments.length > 0;
  
  console.log('🔄 Updating card visibility:', { balance, hasPendingInstallments });
  
  // Hide "Make a Payment" card if balance is 0
  const paymentCard = document.querySelector('#paymentForm')?.closest('.stat-card');
  if (paymentCard) {
    if (balance <= 0) {
      paymentCard.style.display = 'none';
      console.log('✅ Hidden payment form card (balance is 0)');
    } else {
      paymentCard.style.display = 'block';
    }
  }
  
  // Hide "Next Payment Due" card if no balance and no pending installments
  const nextPaymentCards = document.querySelectorAll('.stat-card.card-hover');
  nextPaymentCards.forEach(card => {
    const hasClockIcon = card.querySelector('.fa-clock');
    if (hasClockIcon) {
      if (balance <= 0 && !hasPendingInstallments) {
        card.style.display = 'none';
        console.log('✅ Hidden next payment due card (no balance and no pending installments)');
      } else {
        card.style.display = 'block';
      }
    }
  });
  
  // Update balance card status badge and message when fully paid
  const balanceCard = document.querySelector('#account_balance')?.closest('.stat-card');
  
  if (balance <= 0 && balanceCard) {
    console.log('✅ Updating balance card to show "Paid in Full"');
    
    // Change status badge to "Paid in Full"
    const balanceStatusBadge = balanceCard.querySelector('.status-badge');
    if (balanceStatusBadge) {
      balanceStatusBadge.className = 'status-badge bg-green-100 text-green-700 border border-green-200';
      balanceStatusBadge.innerHTML = '<i class="fas fa-check-circle mr-1"></i>Paid in Full';
    }
    
    // Update due date message
    const dueDateText = balanceCard.querySelector('.text-xs.text-gray-600.bg-gray-50');
    if (dueDateText) {
      dueDateText.className = 'text-xs text-green-700 bg-green-50 px-3 py-2 rounded-lg inline-block mb-3';
      dueDateText.innerHTML = '<i class="fas fa-check-circle mr-1"></i>All payments completed';
    }
    
    // Update progress bar to 100%
    const progressBar = balanceCard.querySelector('.progress-bar');
    if (progressBar) {
      progressBar.style.width = '100%';
    }
    
    const progressText = balanceCard.querySelector('.text-xs.text-gray-500.mt-2');
    if (progressText) {
      progressText.className = 'text-xs text-green-600 mt-2 font-medium';
      progressText.textContent = '100% of tuition paid';
    }
  }
}

/**
 * Show success message
 */
function showSuccess(message) {
  alert('✓ ' + message);
}

/**
 * Show error message
 */
function showError(message) {
  alert('✗ ' + message);
}

// ============================================
// INITIALIZATION
// ============================================

/**
 * Wait for student data to be available
 */
function waitForStudentData(maxAttempts = 50, interval = 300) {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    
    const checkStudent = setInterval(() => {
      const currentStudent = window.getCurrentStudent?.();
      
      if (currentStudent && currentStudent.student_id) {
        clearInterval(checkStudent);
        console.log('✅ Student data loaded:', currentStudent.student_id);
        resolve(currentStudent);
      } else {
        attempts++;
        console.log(`⏳ Waiting for student data... (${attempts}/${maxAttempts})`);
        
        if (attempts >= maxAttempts) {
          clearInterval(checkStudent);
          reject(new Error('Student data not available'));
        }
      }
    }, interval);
  });
}

/**
 * Initialize payment page
 */
async function initPaymentPage() {
  console.log('🚀 Initializing payment page...');
  
  try {
    // Wait for student data to be available
    await waitForStudentData();
    
    console.log('✅ Student data ready, loading payment information...');
    
    // Check for payment return first (from PayMongo redirect)
    checkPaymentReturn();
    
    // Load initial data
    await loadBalanceData();
    await loadPaymentHistory();

    // Attach form handler
    const paymentForm = document.getElementById('paymentForm');
    if (paymentForm) {
      paymentForm.addEventListener('submit', handlePaymentSubmit);
      console.log('✅ Payment form handler attached');
    } else {
      console.warn('⚠️ Payment form not found');
    }
  } catch (error) {
    console.error('❌ Failed to initialize payment page:', error);
    
    // Show error message to user
    const tbody = document.getElementById('payment_history_tbody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" class="py-8 px-4 text-center text-gray-500">
            <i class="fas fa-exclamation-triangle text-2xl mb-2 text-yellow-500 block"></i>
            <p class="font-semibold">Unable to load student data</p>
            <p class="text-xs mt-2">Please refresh the page or log in again</p>
          </td>
        </tr>
      `;
    }
    
    // Show error in balance display
    const accountBalance = document.getElementById('account_balance');
    if (accountBalance) {
      accountBalance.textContent = 'Error';
      accountBalance.classList.add('text-red-600');
    }
    
    const balanceDisplay = document.getElementById('balance_display');
    if (balanceDisplay) {
      balanceDisplay.textContent = 'Error loading data';
      balanceDisplay.classList.add('text-red-600');
    }
  }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPaymentPage);
} else {
  initPaymentPage();
}

// Export functions for use in other scripts
window.PaymentAPI = {
  getStudentBalance,
  createPaymentCheckout,
  completeMockPayment,
  getPaymentHistory,
  getPaymentStatus,
  loadBalanceData,
  loadPaymentHistory,
  pollPaymentStatus,
  validateAndPreparePayment
};