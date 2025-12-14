// ===============================================
// PAYMENTS TABLE - Main Script with Fixed PDF Export
// ===============================================

console.log('🔄 Loading payments script...');

(function() {
  'use strict';
  
  const API_BASE_URL = 'https://eucpaynroll-2.onrender.com';
  const ENDPOINTS = {
    allPayments: `${API_BASE_URL}/allpayments`,
    total: `${API_BASE_URL}/paymentsum/total`,
    daily: `${API_BASE_URL}/dailypayments/daily`,
    weekly: `${API_BASE_URL}/weeklypayments/weekly`,
    monthly: `${API_BASE_URL}/monthlypayments/monthly`,
    yearly: `${API_BASE_URL}/yearlypayments/yearly`,
    paymentMethods: `${API_BASE_URL}/percents/methods`,
    outstanding: `${API_BASE_URL}/allpayments/total-balance`
  };
  
  let paymentsData = [];
  let filteredData = [];
  let currentPage = 1;
  const itemsPerPage = 10;
  let paymentTrendsChart = null;
  let paymentMethodsChart = null;
  let currentChartPeriod = 'monthly';
  let isFetching = false;
  let chartsInitialized = false;
  let statsCache = {};
  
  // Helper function for PDF currency formatting
  function formatPDFCurrency(amount) {
    return 'PHP ' + Number(amount || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
  
  function formatCurrency(amount) {
    return '₱' + parseFloat(amount || 0).toLocaleString('en-PH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }
  
  function showLoadingState(tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="flex flex-col items-center justify-center">
            <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-[#8f0000] mb-4"></div>
            <p class="text-gray-600">Loading payments...</p>
          </div>
        </td>
      </tr>
    `;
  }
  
  function showErrorState(tableBody, errorMessage) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="flex flex-col items-center justify-center">
            <i class="fas fa-exclamation-triangle text-red-500 text-5xl mb-4"></i>
            <h3 class="text-lg font-semibold text-gray-900 mb-2">Failed to Load</h3>
            <p class="text-gray-600 mb-4">${errorMessage}</p>
            <button onclick="window.fetchPaymentsData()" class="px-4 py-2 bg-[#8f0000] text-white rounded-lg hover:bg-red-800">
              <i class="fas fa-redo mr-2"></i>Retry
            </button>
          </div>
        </td>
      </tr>
    `;
  }
  
  function showEmptyState(tableBody) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-6 py-12 text-center">
          <div class="flex flex-col items-center justify-center">
            <i class="fas fa-inbox text-gray-400 text-5xl mb-4"></i>
            <h3 class="text-lg font-semibold text-gray-900 mb-2">No Payments Found</h3>
            <p class="text-gray-600">There are no payment records to display.</p>
          </div>
        </td>
      </tr>
    `;
  }
  
  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  function formatMethodCurrency(amount) {
    if (amount >= 1000000) {
      return '₱' + (amount / 1000000).toFixed(1) + 'M';
    } else if (amount >= 1000) {
      return '₱' + (amount / 1000).toFixed(1) + 'K';
    }
    return '₱' + amount.toLocaleString('en-PH');
  }
  
  function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  
  function extractProgramAbbr(program) {
    if (!program) return 'N/A';
    const patterns = {
      'Bachelor of Secondary Education': 'BSED',
      'Bachelor of Science in Computer Science': 'BSCS',
      'Bachelor of Science in Information Technology': 'BSIT',
      'Bachelor of Science in Accountancy': 'BSA',
      'Bachelor of Science in Business Administration': 'BSBA',
      'Bachelor of Elementary Education': 'BEED'
    };
    for (const [full, abbr] of Object.entries(patterns)) {
      if (program.includes(full)) return abbr;
    }
    return program.split(' ').filter(w => w.length > 2).map(w => w[0]).join('').toUpperCase().substring(0, 6);
  }
  
  function getSchemeColor(scheme) {
    if (!scheme) return 'bg-gray-100 text-gray-800';
    if (scheme.includes('Cash')) return 'bg-green-100 text-green-800';
    if (scheme.includes('Installment')) return 'bg-blue-100 text-blue-800';
    if (scheme.includes('Scheme 1')) return 'bg-purple-100 text-purple-800';
    if (scheme.includes('Scheme 2')) return 'bg-orange-100 text-orange-800';
    if (scheme.includes('Scheme 3')) return 'bg-teal-100 text-teal-800';
    return 'bg-gray-100 text-gray-800';
  }
  
  function getStatusConfig(status) {
    const s = status?.toLowerCase() || '';
    const configs = {
      'completed': { class: 'bg-green-100 text-green-800', icon: 'fas fa-check-circle', text: 'Completed' },
      'paid': { class: 'bg-green-100 text-green-800', icon: 'fas fa-check-circle', text: 'Paid' },
      'partial': { class: 'bg-yellow-100 text-yellow-800', icon: 'fas fa-clock', text: 'Partial' },
      'pending': { class: 'bg-gray-100 text-gray-800', icon: 'fas fa-hourglass-half', text: 'Pending' },
      'overdue': { class: 'bg-red-100 text-red-800', icon: 'fas fa-exclamation-triangle', text: 'Overdue' }
    };
    return configs[s] || configs['pending'];
  }
  
  function getMethodColor(method, index) {
    if (!method || typeof method !== 'string') {
      const defaultColors = ['bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500', 'bg-pink-500'];
      return defaultColors[index % defaultColors.length];
    }
    
    const colorMap = {
      'cash': 'bg-blue-500',
      'online payment': 'bg-green-500',
      'bank transfer': 'bg-yellow-500',
      'credit card': 'bg-purple-500',
      'debit card': 'bg-pink-500',
      'Gcash': 'bg-blue-400',
      'paymaya': 'bg-green-400',
      'check': 'bg-gray-500'
    };
    
    const defaultColors = ['bg-blue-500', 'bg-green-500', 'bg-yellow-500', 'bg-purple-500', 'bg-pink-500'];
    
    const normalizedMethod = method.toLowerCase();
    return colorMap[normalizedMethod] || defaultColors[index % defaultColors.length];
  }
  
  function createPaymentRow(payment) {
    const fullName = `${payment.firstname} ${payment.lastname}`;
    const programAbbr = extractProgramAbbr(payment.program);
    const statusConfig = getStatusConfig(payment.payment_status);
    const formattedDate = payment.payment_date ? formatDate(payment.payment_date) : 'N/A';
    
    return `
      <tr class="hover:bg-gray-50 transition-colors">
        <td class="px-6 py-4">
          <input type="checkbox" class="payment-checkbox rounded border-gray-300" data-id="${payment.payment_id}">
        </td>
        <td class="px-6 py-4">
          <div class="flex flex-col">
            <span class="font-semibold text-gray-900">${escapeHtml(fullName)}</span>
            <span class="text-xs text-gray-500">ID: ${payment.payment_id}</span>
          </div>
        </td>
        <td class="px-6 py-4">
          <span class="text-sm text-gray-900 font-medium">${escapeHtml(programAbbr)}</span>
          <span class="text-xs text-gray-500 block truncate max-w-[150px]" title="${escapeHtml(payment.program)}">
            ${escapeHtml(payment.program)}
          </span>
        </td>
        <td class="px-6 py-4">
          <div class="text-sm">
            <div class="text-gray-900 font-medium">${escapeHtml(payment.enrollment_status)}</div>
            <div class="text-xs text-gray-500">${formattedDate}</div>
          </div>
        </td>
        <td class="px-6 py-4">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${getSchemeColor(payment.tuition_scheme)}">
            ${escapeHtml(payment.tuition_scheme || 'N/A')}
          </span>
        </td>
        <td class="px-6 py-4">
          <span class="text-xs text-gray-500">${escapeHtml(payment.method || 'N/A')}</span>
        </td>
        <td class="px-6 py-4">
          <div class="text-sm">
            <div class="font-semibold text-gray-900">${formatCurrency(payment.amount)}</div>
          </div>
        </td>
        <td class="px-6 py-4">
          <span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusConfig.class}">
            <i class="${statusConfig.icon} mr-1"></i>
            ${statusConfig.text}
          </span>
        </td>
        <td class="px-6 py-4 text-right">
          <div class="flex items-center justify-end gap-2">
            <button onclick="window.viewPaymentDetails(${payment.payment_id})" 
                    class="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-lg" title="View">
              <i class="fas fa-eye"></i>
            </button>
            <button onclick="window.editPayment(${payment.payment_id})" 
                    class="text-green-600 hover:text-green-800 p-2 hover:bg-green-50 rounded-lg" title="Edit">
              <i class="fas fa-edit"></i>
            </button>
            <button onclick="window.printReceipt(${payment.payment_id})" 
                    class="text-purple-600 hover:text-purple-800 p-2 hover:bg-purple-50 rounded-lg" title="Print">
              <i class="fas fa-print"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }
  
  function populateTable() {
    const tableBody = document.getElementById('tablecontent');
    if (!tableBody) return;
    
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const pageData = filteredData.slice(start, end);
    
    if (pageData.length === 0) {
      showEmptyState(tableBody);
      return;
    }
    
    tableBody.innerHTML = pageData.map(createPaymentRow).join('');
  }
  
  function updatePagination() {
    const totalPages = Math.ceil(filteredData.length / itemsPerPage);
    const start = (currentPage - 1) * itemsPerPage + 1;
    const end = Math.min(start + itemsPerPage - 1, filteredData.length);
    
    const showingStart = document.getElementById('showingStart');
    const showingEnd = document.getElementById('showingEnd');
    const totalEntries = document.getElementById('totalEntries');
    
    if (showingStart) showingStart.textContent = start;
    if (showingEnd) showingEnd.textContent = end;
    if (totalEntries) totalEntries.textContent = filteredData.length;
    
    const paginationControls = document.getElementById('paginationControls');
    if (!paginationControls) return;
    
    let html = `
      <button onclick="window.changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}
        class="px-3 py-1 border rounded-lg hover:bg-gray-50 disabled:opacity-50">
        <i class="fas fa-chevron-left"></i>
      </button>
    `;
    
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
        html += `
          <button onclick="window.changePage(${i})" 
            class="px-3 py-1 border rounded-lg ${i === currentPage ? 'bg-[#8f0000] text-white' : 'hover:bg-gray-50'}">
            ${i}
          </button>
        `;
      } else if (i === currentPage - 2 || i === currentPage + 2) {
        html += `<span class="px-2">...</span>`;
      }
    }
    
    html += `
      <button onclick="window.changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}
        class="px-3 py-1 border rounded-lg hover:bg-gray-50 disabled:opacity-50">
        <i class="fas fa-chevron-right"></i>
      </button>
    `;
    
    paginationControls.innerHTML = html;
  }

  // ===============================================
  // STATISTICS UPDATE
  // ===============================================
  
  async function fetchAndUpdateStats() {
    try {
      const response = await fetch(ENDPOINTS.total);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      console.log('📊 Stats data:', data);
      
      statsCache.totalAmount = data.total_amount || 0;
      
      const totalCollected = document.getElementById('totalCollected');
      if (totalCollected && data.total_amount) {
        totalCollected.textContent = formatCurrency(data.total_amount);
      }
      
      try {
        const outstandingResponse = await fetch(ENDPOINTS.outstanding);
        if (outstandingResponse.ok) {
          const outstandingData = await outstandingResponse.json();
          
          statsCache.outstandingBalance = outstandingData.total_balance || 0;
          statsCache.outstandingCount = outstandingData.count || 0;
          
          const outstandingBalance = document.getElementById('outstandingBalance');
          const outstandingCount = document.getElementById('outstandingCount');
          if (outstandingBalance) outstandingBalance.textContent = formatCurrency(outstandingData.total_balance);
          if (outstandingCount) outstandingCount.textContent = `From ${outstandingData.count} enrollments`;
        }
      } catch (e) {
        console.error('Could not fetch outstanding balance:', e);
      }

      if (paymentsData.length > 0) {
        const overduePayments = paymentsData.filter(p => p.payment_status?.toLowerCase() === 'overdue');
        const overdueAmount = overduePayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
        
        statsCache.overdueCount = overduePayments.length;
        statsCache.overdueAmount = overdueAmount;
        
        const overdueCount = document.getElementById('overdueCount');
        const overdueAmountEl = document.getElementById('overdueAmount');
        if (overdueCount) overdueCount.textContent = overduePayments.length;
        if (overdueAmountEl) overdueAmountEl.textContent = `${formatCurrency(overdueAmount)} overdue amount`;
        
        const fullyPaid = paymentsData.filter(p => ['paid', 'completed'].includes(p.payment_status?.toLowerCase())).length;
        const total = paymentsData.length;
        const rate = total > 0 ? Math.round((fullyPaid / total) * 100) : 0;
        
        statsCache.fullyPaidCount = fullyPaid;
        statsCache.totalPayments = total;
        statsCache.collectionRate = rate;
        
        const collectionRate = document.getElementById('collectionRate');
        const collectionRatePercent = document.getElementById('collectionRatePercent');
        if (collectionRate) collectionRate.textContent = `${fullyPaid}/${total}`;
        if (collectionRatePercent) collectionRatePercent.textContent = `${rate}%`;
      }
      
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
    }
  }

  // ===============================================
  // CHARTS UPDATE
  // ===============================================
  
  async function fetchAndUpdateCharts(period = 'monthly') {
    try {
      let endpoint;
      switch(period) {
        case 'daily':
          endpoint = ENDPOINTS.daily;
          break;
        case 'weekly':
          endpoint = ENDPOINTS.weekly;
          break;
        case 'yearly':
          endpoint = ENDPOINTS.yearly;
          break;
        default:
          endpoint = ENDPOINTS.monthly;
      }
      
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      console.log(`📈 Chart data (${period}):`, data);
      
      updatePaymentTrendsChart(data, period);
      
    } catch (error) {
      console.error('❌ Error fetching chart data:', error);
    }
  }
  
  function updatePaymentTrendsChart(data, period) {
    const canvas = document.getElementById('paymentTrendsChart');
    if (!canvas) return;
    
    const existingChart = Chart.getChart(canvas);
    if (existingChart) {
      existingChart.destroy();
    }
    
    if (paymentTrendsChart && typeof paymentTrendsChart.destroy === 'function') {
      try {
        paymentTrendsChart.destroy();
      } catch (e) {
        console.log('Chart already destroyed');
      }
    }
    paymentTrendsChart = null;
    
    let labels = [];
    let values = [];
    
    if (Array.isArray(data)) {
      if (period === 'weekly') {
        labels = data.map(item => {
          const date = new Date(item.week_start);
          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        values = data.map(item => parseFloat(item.total_amount || 0));
      } else if (period === 'monthly') {
        labels = data.map(item => {
          const [year, month] = item.month.split('-');
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          return months[parseInt(month) - 1];
        });
        values = data.map(item => parseFloat(item.total_amount || 0));
      } else if (period === 'yearly') {
        labels = data.map(item => String(item.year));
        values = data.map(item => parseFloat(item.total_amount || 0));
      } else if (period === 'daily') {
        labels = data.map(item => {
          const date = new Date(item.date);
          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        values = data.map(item => parseFloat(item.total_amount || 0));
      }
    }
    
    const ctx = canvas.getContext('2d');
    paymentTrendsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          label: 'Payment Amount',
          data: values,
          borderColor: '#8f0000',
          backgroundColor: 'rgba(143, 0, 0, 0.1)',
          borderWidth: 2,
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                return '₱' + value.toLocaleString();
              }
            }
          }
        }
      }
    });
  }
  
  // ===============================================
  // PAYMENT METHODS CHART
  // ===============================================
  
  async function fetchPaymentMethodsData() {
    try {
      const response = await fetch(ENDPOINTS.paymentMethods);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: Failed to fetch payment methods`);
      }
      
      const data = await response.json();
      
      if (!Array.isArray(data) || data.length === 0) {
        return getFallbackMethodsData();
      }
      
      statsCache.paymentMethods = data;
      return data;
    } catch (error) {
      console.error('❌ Error fetching payment methods:', error);
      return getFallbackMethodsData();
    }
  }
  
  function getFallbackMethodsData() {
    return [
      { method: 'Cash', percentage: 45, amount: 3700000 },
      { method: 'Online Payment', percentage: 35, amount: 2900000 },
      { method: 'Bank Transfer', percentage: 20, amount: 1600000 }
    ];
  }
  
  async function updatePaymentMethodsDisplay() {
    const methodsData = await fetchPaymentMethodsData();
    const methodsList = document.getElementById('paymentMethodsList');
    
    if (!methodsList) return;
    
    if (methodsData.length === 0) {
      methodsList.innerHTML = '<p class="text-gray-500 text-sm text-center py-4">No payment methods data available</p>';
      return;
    }
    
    try {
      methodsList.innerHTML = methodsData.map((item, index) => {
        const method = item.method || item.payment_method || item.name || 'Unknown';
        const percentage = item.percentage || item.percent || 0;
        const amount = item.amount || item.total_amount || 0;
        
        return `
          <div class="flex justify-between items-center">
            <div class="flex items-center gap-2">
              <div class="w-3 h-3 rounded-full ${getMethodColor(method, index)}"></div>
              <span class="text-gray-600">${method}</span>
            </div>
            <span class="font-semibold text-gray-900">
              ${percentage}% 
              <span class="text-xs text-gray-500">(${formatMethodCurrency(amount)})</span>
            </span>
          </div>
        `;
      }).join('');
    } catch (error) {
      console.error('❌ Error updating payment methods display:', error);
      methodsList.innerHTML = '<p class="text-red-500 text-sm text-center py-4">Error displaying payment methods</p>';
    }
  }
  
  async function initializePaymentMethodsChart() {
    const canvas = document.getElementById('paymentMethodsChart');
    if (!canvas) return;

    const methodsData = await fetchPaymentMethodsData();
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6', '#64748b'];
    
    const existingChart = Chart.getChart(canvas);
    if (existingChart) {
      existingChart.destroy();
    }
    
    if (paymentMethodsChart && typeof paymentMethodsChart.destroy === 'function') {
      try {
        paymentMethodsChart.destroy();
      } catch (e) {
        console.log('Chart already destroyed');
      }
    }
    paymentMethodsChart = null;

    const labels = methodsData.map(item => item.method || item.payment_method || item.name || 'Unknown');
    const percentages = methodsData.map(item => item.percentage || item.percent || 0);
    const amounts = methodsData.map(item => item.amount || item.total_amount || 0);
    
    const ctx = canvas.getContext('2d');
    paymentMethodsChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels,
        datasets: [{
          data: percentages,
          backgroundColor: colors.slice(0, methodsData.length),
          borderWidth: 0,
          hoverOffset: 10
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const index = context.dataIndex;
                const label = labels[index];
                const percentage = percentages[index];
                const amount = amounts[index];
                return `${label}: ${percentage}% (${formatMethodCurrency(amount)})`;
              }
            }
          }
        }
      }
    });

    await updatePaymentMethodsDisplay();
  }
  
  // ===============================================
  // PDF EXPORT FUNCTIONALITY (FIXED)
  // ===============================================
  
  window.exportPaymentReport = async function() {
    const button = event.target.closest('button');
    const originalHTML = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Generating...';
    button.disabled = true;
    
    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF('p', 'mm', 'a4');
      
      const pageWidth = doc.internal.pageSize.width;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 15;
      let yPos = margin;
      
      function checkAndAddPage(neededSpace) {
        if (yPos + neededSpace > pageHeight - margin) {
          doc.addPage();
          yPos = margin;
          return true;
        }
        return false;
      }
      
      // HEADER
      doc.setFillColor(143, 0, 0);
      doc.rect(0, 0, pageWidth, 35, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('MSEUF CANDELARIA', pageWidth / 2, 15, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text('Payment Management Report', pageWidth / 2, 23, { align: 'center' });
      
      doc.setFontSize(10);
      const reportDate = new Date().toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      doc.text(`Generated on: ${reportDate}`, pageWidth / 2, 30, { align: 'center' });
      
      yPos = 45;
      doc.setTextColor(0, 0, 0);
      
      // EXECUTIVE SUMMARY
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('Executive Summary', margin, yPos);
      yPos += 8;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('This report provides a comprehensive overview of payment activities, collection rates,', margin, yPos);
      yPos += 5;
      doc.text('outstanding balances, and payment method distribution for the current academic period.', margin, yPos);
      yPos += 10;
      
      // KEY METRICS
      checkAndAddPage(60);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Key Performance Indicators', margin, yPos);
      yPos += 8;
      
      const boxWidth = (pageWidth - margin * 2 - 10) / 2;
      const boxHeight = 22;
      
      // Total Collected
      doc.setFillColor(240, 253, 244);
      doc.roundedRect(margin, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(9);
      doc.setTextColor(100, 100, 100);
      doc.text('TOTAL COLLECTED', margin + 5, yPos + 6);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(formatPDFCurrency(statsCache.totalAmount || 0), margin + 5, yPos + 15);
      
      // Outstanding Balance
      doc.setFillColor(254, 243, 199);
      doc.roundedRect(margin + boxWidth + 10, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text('OUTSTANDING BALANCE', margin + boxWidth + 15, yPos + 6);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(formatPDFCurrency(statsCache.outstandingBalance || 0), margin + boxWidth + 15, yPos + 15);
      
      yPos += boxHeight + 5;
      
      // Overdue Count
      doc.setFillColor(254, 226, 226);
      doc.roundedRect(margin, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text('OVERDUE PAYMENTS', margin + 5, yPos + 6);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(`${statsCache.overdueCount || 0} (${formatPDFCurrency(statsCache.overdueAmount || 0)})`, margin + 5, yPos + 15);
      
      // Collection Rate
      doc.setFillColor(219, 234, 254);
      doc.roundedRect(margin + boxWidth + 10, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text('COLLECTION RATE', margin + boxWidth + 15, yPos + 6);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text(`${statsCache.collectionRate || 0}% (${statsCache.fullyPaidCount || 0}/${statsCache.totalPayments || 0})`, margin + boxWidth + 15, yPos + 15);
      
      yPos += boxHeight + 12;
      
      // PAYMENT METHODS
      checkAndAddPage(50);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(0, 0, 0);
      doc.text('Payment Methods Distribution', margin, yPos);
      yPos += 8;
      
      if (statsCache.paymentMethods && statsCache.paymentMethods.length > 0) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        
        statsCache.paymentMethods.forEach((method, index) => {
          if (checkAndAddPage(8)) {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
          }
          
          const methodName = method.method || method.payment_method || 'Unknown';
          const percentage = method.percentage || method.percent || 0;
          const amount = method.amount || method.total_amount || 0;
          
          const colors = [
            [59, 130, 246],
            [16, 185, 129],
            [245, 158, 11],
            [139, 92, 246],
            [236, 72, 153]
          ];
          const color = colors[index % colors.length];
          doc.setFillColor(color[0], color[1], color[2]);
          doc.circle(margin + 2, yPos - 1.5, 1.5, 'F');
          
          doc.setTextColor(0, 0, 0);
          doc.text(`${methodName}:`, margin + 6, yPos);
          doc.setFont('helvetica', 'bold');
          doc.text(`${percentage}% (${formatPDFCurrency(amount)})`, margin + 60, yPos);
          doc.setFont('helvetica', 'normal');
          
          yPos += 6;
        });
      }
      
      yPos += 8;
      
      // PAYMENT DETAILS TABLE
      checkAndAddPage(40);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Payment Transaction Details', margin, yPos);
      yPos += 8;
      
      const tableData = filteredData.slice(0, 50).map(payment => [
        payment.payment_id || 'N/A',
        `${payment.firstname} ${payment.lastname}`,
        extractProgramAbbr(payment.program),
        formatPDFCurrency(payment.amount),
        payment.method || 'N/A',
        getStatusConfig(payment.payment_status).text,
        payment.payment_date ? new Date(payment.payment_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'
      ]);
      
      doc.autoTable({
        startY: yPos,
        head: [['ID', 'Student Name', 'Program', 'Amount', 'Method', 'Status', 'Date']],
        body: tableData,
        theme: 'striped',
        headStyles: {
          fillColor: [143, 0, 0],
          textColor: [255, 255, 255],
          fontSize: 9,
          fontStyle: 'bold'
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [0, 0, 0]
        },
        alternateRowStyles: {
          fillColor: [245, 245, 245]
        },
        columnStyles: {
          0: { cellWidth: 15 },
          1: { cellWidth: 40 },
          2: { cellWidth: 20 },
          3: { cellWidth: 25 },
          4: { cellWidth: 25 },
          5: { cellWidth: 20 },
          6: { cellWidth: 25 }
        },
        margin: { left: margin, right: margin }
      });
      
      yPos = doc.lastAutoTable.finalY + 10;
      
      // SUMMARY BY STATUS
      checkAndAddPage(40);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Payment Status Summary', margin, yPos);
      yPos += 8;
      
      const statusBreakdown = {
        paid: { count: 0, amount: 0 },
        partial: { count: 0, amount: 0 },
        pending: { count: 0, amount: 0 },
        overdue: { count: 0, amount: 0 }
      };
      
      filteredData.forEach(payment => {
        const status = payment.payment_status?.toLowerCase() || 'pending';
        const amount = parseFloat(payment.amount || 0);
        
        if (['paid', 'completed'].includes(status)) {
          statusBreakdown.paid.count++;
          statusBreakdown.paid.amount += amount;
        } else if (status === 'partial') {
          statusBreakdown.partial.count++;
          statusBreakdown.partial.amount += amount;
        } else if (status === 'overdue') {
          statusBreakdown.overdue.count++;
          statusBreakdown.overdue.amount += amount;
        } else {
          statusBreakdown.pending.count++;
          statusBreakdown.pending.amount += amount;
        }
      });
      
      const statusTableData = [
        ['Fully Paid', statusBreakdown.paid.count, formatPDFCurrency(statusBreakdown.paid.amount)],
        ['Partially Paid', statusBreakdown.partial.count, formatPDFCurrency(statusBreakdown.partial.amount)],
        ['Pending', statusBreakdown.pending.count, formatPDFCurrency(statusBreakdown.pending.amount)],
        ['Overdue', statusBreakdown.overdue.count, formatPDFCurrency(statusBreakdown.overdue.amount)]
      ];
      
      doc.autoTable({
        startY: yPos,
        head: [['Status', 'Count', 'Total Amount']],
        body: statusTableData,
        theme: 'grid',
        headStyles: {
          fillColor: [143, 0, 0],
          textColor: [255, 255, 255],
          fontSize: 10,
          fontStyle: 'bold'
        },
        bodyStyles: {
          fontSize: 9
        },
        columnStyles: {
          0: { cellWidth: 60 },
          1: { cellWidth: 40, halign: 'center' },
          2: { cellWidth: 70, halign: 'right' }
        },
        margin: { left: margin, right: margin }
      });
      
      // FOOTER
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Page ${i} of ${pageCount}`,
          pageWidth / 2,
          pageHeight - 10,
          { align: 'center' }
        );
        doc.text(
          'MSEUF Candelaria - Payment Management System',
          margin,
          pageHeight - 10
        );
        doc.text(
          `Generated: ${reportDate}`,
          pageWidth - margin,
          pageHeight - 10,
          { align: 'right' }
        );
      }
      
      const filename = `Payment_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      
    } catch (error) {
      console.error('❌ Error exporting PDF:', error);
    } finally {
      button.innerHTML = originalHTML;
      button.disabled = false;
    }
  };
  
  // ===============================================
  // PUBLIC API
  // ===============================================
  
  window.renderTable = function() {
    const tableBody = document.getElementById('tablecontent');
    if (!tableBody) return;
    
    if (paymentsData.length === 0) {
      showLoadingState(tableBody);
    } else {
      populateTable();
      updatePagination();
    }
  };
  
  window.fetchPaymentsData = async function() {
    if (isFetching) return;
    
    const tableBody = document.getElementById('tablecontent');
    if (!tableBody) return;
    
    try {
      isFetching = true;
      showLoadingState(tableBody);
      
      const response = await fetch(ENDPOINTS.allPayments);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      
      paymentsData = Array.isArray(data) ? data : [];
      filteredData = [...paymentsData];
      
      if (paymentsData.length === 0) {
        showEmptyState(tableBody);
        return;
      }
      
      populateTable();
      updatePagination();
      
      await fetchAndUpdateStats();
      
      if (!chartsInitialized) {
        await fetchAndUpdateCharts(currentChartPeriod);
        await initializePaymentMethodsChart();
        chartsInitialized = true;
      } else {
        await fetchAndUpdateCharts(currentChartPeriod);
        await updatePaymentMethodsDisplay();
      }
      
    } catch (error) {
      console.error('❌ Fetch error:', error);
      showErrorState(tableBody, error.message);
    } finally {
      isFetching = false;
    }
  };
  
  window.changePage = function(page) {
    const totalPages = Math.ceil(filteredData.length / itemsPerPage);
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    populateTable();
    updatePagination();
  };
  
  window.searchPayments = function() {
    const searchInput = document.getElementById('searchInput');
    const term = searchInput?.value.toLowerCase() || '';
    filteredData = paymentsData.filter(p => {
      const name = `${p.firstname} ${p.lastname}`.toLowerCase();
      return name.includes(term) || String(p.payment_id).includes(term) || p.program?.toLowerCase().includes(term);
    });
    currentPage = 1;
    populateTable();
    updatePagination();
  };
  
  window.applyFilters = function() {
    const program = document.getElementById('programFilter')?.value || '';
    const status = document.getElementById('statusFilter')?.value || '';
    filteredData = paymentsData.filter(p => {
      return (!program || p.program?.includes(program)) && (!status || p.payment_status?.toLowerCase() === status);
    });
    currentPage = 1;
    populateTable();
    updatePagination();
  };
  
  window.resetFilters = function() {
    ['searchInput', 'programFilter', 'statusFilter', 'semesterFilter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    filteredData = [...paymentsData];
    currentPage = 1;
    populateTable();
    updatePagination();
  };
  
  window.toggleSelectAll = function() {
    const selectAll = document.getElementById('selectAll');
    document.querySelectorAll('.payment-checkbox').forEach(cb => cb.checked = selectAll?.checked || false);
  };
  
  window.filterOverdue = function() {
    const filter = document.getElementById('statusFilter');
    if (filter) {
      filter.value = 'overdue';
      window.applyFilters();
    }
  };
  
  window.viewPaymentDetails = function(id) {
    const p = paymentsData.find(x => x.payment_id === id);
    if (p) alert(`${p.firstname} ${p.lastname}\n${formatCurrency(p.amount)}\n${p.payment_status}`);
  };
  
  window.editPayment = function(id) {
    alert(`Edit payment ${id}`);
  };
  
  window.printReceipt = function(id) {
    const p = paymentsData.find(x => x.payment_id === id);
    if (p) alert(`Print receipt for ${p.firstname} ${p.lastname}`);
  };
  
  window.openRecordPayment = function() {
    document.getElementById('recordPaymentModal')?.classList.remove('hidden');
  };
  
  window.closeRecordPayment = function() {
    document.getElementById('recordPaymentModal')?.classList.add('hidden');
  };
  
  window.submitPayment = function(e) {
    e.preventDefault();
    alert('Payment recorded!');
    window.closeRecordPayment();
    window.fetchPaymentsData();
  };
  
  window.changeChartPeriod = async function(period) {
    currentChartPeriod = period;
    
    const buttons = document.querySelectorAll('button[onclick^="changeChartPeriod"]');
    buttons.forEach(btn => {
      if (btn.textContent.toLowerCase().includes(period)) {
        btn.className = 'text-xs px-3 py-1 rounded-lg bg-[#8f0000] text-white';
      } else {
        btn.className = 'text-xs px-3 py-1 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200';
      }
    });
    
    await fetchAndUpdateCharts(period);
  };
  
  window.closeDetailsModal = function() {
    document.getElementById('detailsModal')?.classList.add('hidden');
  };
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.fetchPaymentsData);
  } else {
    window.fetchPaymentsData();
  }
  
})();