// Initialize global variables
window.currentUploadType = "";
window.selectedFile = null;
window.completedRequirements = 0;
window.DEBUG = false;
const requiredDocs = [
  { key: "2x2-picture", label: "2x2 Picture" },
  { key: "senior-high-transcript", label: "Senior High Transcript" },
  { key: "good-moral", label: "Good Moral" },
  { key: "medical-certificate", label: "Medical Certificate" },
  { key: "birth-certificate", label: "Birth Certificate" },
];
const totalRequirements = requiredDocs.length;

// Persisted upload statuses
window.uploadStatus = {};
try {
  const saved = localStorage.getItem("uploadStatus");
  if (saved) window.uploadStatus = JSON.parse(saved) || {};
} catch (e) {
  window.uploadStatus = {};
}
// Normalize to canonical object schema keyed by requiredDocs keys
(function normalizeUploadStatus() {
  const normalized = {};
  requiredDocs.forEach((doc) => {
    const raw = window.uploadStatus[doc.key] ?? window.uploadStatus[doc.label];
    if (typeof raw === "object" && raw !== null) {
      normalized[doc.key] = {
        uploaded: !!raw.uploaded,
        progress:
          typeof raw.progress === "number"
            ? Math.max(0, Math.min(100, raw.progress))
            : raw && raw.uploaded
            ? 100
            : 0,
      };
    } else {
      const val = !!raw;
      normalized[doc.key] = { uploaded: val, progress: val ? 100 : 0 };
    }
  });
  window.uploadStatus = normalized;
  try {
    localStorage.setItem("uploadStatus", JSON.stringify(window.uploadStatus));
  } catch (e) {}
  // Create label aliases referencing the same objects so legacy code using labels continues to work
  try {
    requiredDocs.forEach((doc) => {
      window.uploadStatus[doc.label] = window.uploadStatus[doc.key];
    });
  } catch (e) {}
})();

function labelToKey(type) {
  return (type || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function typeToId(type) {
  return labelToKey(type) + "-status";
}

function applyUploadStatuses() {
  let completed = 0;
  requiredDocs.forEach((doc) => {
    const status = window.uploadStatus?.[doc.key];
    const uploaded = !!(status && status.uploaded);
    if (uploaded) completed++;
    const el = document.getElementById(`${doc.key}-status`);
    if (el) {
      el.classList.toggle("text-green-600", uploaded);
      el.classList.toggle("text-red-500", !uploaded);
      el.innerHTML = uploaded
        ? '<i class="fas fa-check-circle mr-1"></i> Uploaded'
        : '<i class="fas fa-times-circle mr-1"></i> Pending';
    }
  });
  window.completedRequirements = completed;
  if (typeof updateProgress === "function") updateProgress();
}

function setUploadStatus(type, isUploaded = true) {
  if (!type) return;
  const doc = requiredDocs.find((d) => d.label === type);
  const key = doc?.key || labelToKey(type);
  const label = doc?.label || type;
  window.uploadStatus = window.uploadStatus || {};
  const prevVal = window.uploadStatus[key];
  const newVal = {
    ...(typeof prevVal === "object" ? prevVal : {}),
    uploaded: !!isUploaded,
    progress: !!isUploaded ? 100 : 0,
  };
  // Assign to canonical key
  window.uploadStatus[key] = newVal;
  // Alias label to the same object so legacy label-based code mutates the same reference
  if (label) {
    window.uploadStatus[label] = window.uploadStatus[key];
  }
  try {
    localStorage.setItem("uploadStatus", JSON.stringify(window.uploadStatus));
  } catch (e) {}
  // Immediately reflect changes
  applyUploadStatuses();
}

// Section templates
const sectionTemplates = {
  dashboard: `
<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
  <!-- Admission Status Section -->
  <div class="bg-white rounded-2xl shadow p-6 lg:col-span-2">
    <!-- Applicant Status -->
    <div class="flex justify-between items-center mb-8">
      <h2 class="text-xl font-bold text-gray-800">Admission Status</h2>
        <span id="applicant-status" class="applicant-status-placeholder"></span>
    </div>

    <!-- Documents Required Section -->
    <div>
      <div class="flex justify-between items-center mb-6">
        <h3 class="text-lg font-semibold text-gray-800">Documents Required</h3>
      </div>

      <div class="space-y-4">
        <!-- Document Item -->
        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div class="flex items-center">
            <div class="bg-[#8f0000] text-white p-3 rounded-lg mr-4">
              <i class="fas fa-portrait"></i>
            </div>
            <span class="font-medium">2x2 Picture</span>
          </div>
          <div class="flex items-center space-x-3">
            <span id="2x2-picture-status" class="text-red-500 text-sm flex items-center">
              <i class="fas fa-times-circle mr-1"></i> Pending
            </span>
            <button onclick="showUploadScreen('2x2 Picture')" class="doc-upload-btn bg-[#8f0000] text-white px-4 py-2 text-sm rounded-lg flex items-center hover:bg-[#ffdf00] hover:text-[#8f0000] transition">
              <i class="fas fa-upload mr-2"></i> Upload
            </button>
          </div>
        </div>

        <!-- Senior High Transcript -->
        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div class="flex items-center">
            <div class="bg-[#8f0000] text-white p-3 rounded-lg mr-4">
              <i class="fas fa-file-alt"></i>
            </div>
            <span class="font-medium">Senior High Transcript</span>
          </div>
          <div class="flex items-center space-x-3">
            <span id="senior-high-transcript-status" class="text-red-500 text-sm flex items-center">
              <i class="fas fa-times-circle mr-1"></i> Pending
            </span>
            <button onclick="showUploadScreen('Senior High Transcript')" class="doc-upload-btn bg-[#8f0000] text-white px-4 py-2 text-sm rounded-lg flex items-center hover:bg-[#ffdf00] hover:text-[#8f0000] transition">
              <i class="fas fa-upload mr-2"></i> Upload
            </button>
          </div>
        </div>

        <!-- Good Moral -->
        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div class="flex items-center">
            <div class="bg-[#8f0000] text-white p-3 rounded-lg mr-4">
              <i class="fas fa-file-alt"></i>
            </div>
            <span class="font-medium">Good Moral</span>
          </div>
          <div class="flex items-center space-x-3">
            <span id="good-moral-status" class="text-red-500 text-sm flex items-center">
              <i class="fas fa-times-circle mr-1"></i> Pending
            </span>
            <button onclick="showUploadScreen('Good Moral')" class="doc-upload-btn bg-[#8f0000] text-white px-4 py-2 text-sm rounded-lg flex items-center hover:bg-[#ffdf00] hover:text-[#8f0000] transition">
              <i class="fas fa-upload mr-2"></i> Upload
            </button>
          </div>
        </div>

        <!-- Medical Certificate -->
        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div class="flex items-center">
            <div class="bg-[#8f0000] text-white p-3 rounded-lg mr-4">
              <i class="fas fa-file-medical"></i>
            </div>
            <span class="font-medium">Medical Certificate</span>
          </div>
          <div class="flex items-center space-x-3">
            <span id="medical-certificate-status" class="text-red-500 text-sm flex items-center">
              <i class="fas fa-times-circle mr-1"></i> Pending
            </span>
            <button onclick="showUploadScreen('Medical Certificate')" class="doc-upload-btn bg-[#8f0000] text-white px-4 py-2 text-sm rounded-lg flex items-center hover:bg-[#ffdf00] hover:text-[#8f0000] transition">
              <i class="fas fa-upload mr-2"></i> Upload
            </button>
          </div>
        </div>

        <!-- Birth Certificate -->
        <div class="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
          <div class="flex items-center">
            <div class="bg-[#8f0000] text-white p-3 rounded-lg mr-4">
              <i class="fas fa-birthday-cake"></i>
            </div>
            <span class="font-medium">Birth Certificate</span>
          </div>
          <div class="flex items-center space-x-3">
            <span id="birth-certificate-status" class="text-red-500 text-sm flex items-center">
              <i class="fas fa-times-circle mr-1"></i> Pending
            </span>
            <button onclick="showUploadScreen('Birth Certificate')" class="doc-upload-btn bg-[#8f0000] text-white px-4 py-2 text-sm rounded-lg flex items-center hover:bg-[#ffdf00] hover:text-[#8f0000] transition">
              <i class="fas fa-upload mr-2"></i> Upload
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Quick Updates Section -->
  <div class="bg-white rounded-2xl shadow p-6">
    <h2 class="text-xl font-bold mb-4 text-[#8f0000]">Recent Updates</h2>

    <div class="space-y-4">
      <div class="flex items-start">
        <div class="bg-green-100 p-3 rounded-full mr-4 flex-shrink-0">
          <i class="fas fa-check-circle text-green-500"></i>
        </div>
        <div>
          <h3 class="font-semibold text-gray-800">Application Submitted</h3>
          <p class="text-gray-600 text-sm">Your application has been successfully submitted.</p>
          <p class="text-gray-400 text-xs mt-1">June 15, 2023 - 10:30 AM</p>
        </div>
      </div>

      <div class="flex items-start">
        <div class="bg-blue-100 p-3 rounded-full mr-4 flex-shrink-0">
          <i class="fas fa-info-circle text-blue-500"></i>
        </div>
        <div>
          <h3 class="font-semibold text-gray-800">Documents Received</h3>
          <p class="text-gray-600 text-sm">We've received your submitted documents.</p>
          <p class="text-gray-400 text-xs mt-1">June 10, 2023 - 2:15 PM</p>
        </div>
      </div>

      <div class="flex items-start">
        <div class="bg-yellow-100 p-3 rounded-full mr-4 flex-shrink-0">
          <i class="fas fa-exclamation-circle text-yellow-500"></i>
        </div>
        <div>
          <h3 class="font-semibold text-gray-800">Missing Document</h3>
          <p class="text-gray-600 text-sm">Please upload your birth certificate.</p>
          <p class="text-gray-400 text-xs mt-1">June 5, 2023 - 9:00 AM</p>
        </div>
      </div>
    </div>

    <div class="mt-6 text-center">
      <button
        onclick="loadSection('updates')"
        class="inline-flex items-center px-4 py-2 bg-[#8f0000] text-white rounded-lg hover:bg-[#ffdf00] hover:text-[#8f0000] transition text-sm"
      >
        <i class="fas fa-external-link-alt mr-2"></i> View All Updates
      </button>
    </div>
  </div>
</div>

        `,
  updates: `
          <div class="bg-white rounded-xl shadow-soft p-8 max-w-4xl mx-auto">
            <div class="text-center mb-8">
              <h2 class="text-2xl font-bold text-[#8f0000]">
                Admission Updates
              </h2>
              <p class="text-gray-600">Recent notifications about your application</p>
            </div>

            <div id="updates-feed" class="space-y-6">
              <div class="border-b border-gray-100 pb-6">
                <div class="flex items-start">
                  <div class="bg-green-100 p-3 rounded-full mr-4 flex-shrink-0">
                    <i class="fas fa-check-circle text-green-500"></i>
                  </div>
                  <div>
                    <h3 class="font-semibold text-lg text-gray-800">Application Submitted</h3>
                    <p class="text-gray-600">
                      Your application has been successfully submitted and is now under review.
                    </p>
                    <p class="text-gray-400 text-sm mt-2">
                      <i class="far fa-clock mr-1"></i> June 15, 2023 - 10:30 AM
                    </p>
                  </div>
                </div>
              </div>

              <div class="border-b border-gray-100 pb-6">
                <div class="flex items-start">
                  <div class="bg-blue-100 p-3 rounded-full mr-4 flex-shrink-0">
                    <i class="fas fa-info-circle text-blue-500"></i>
                  </div>
                  <div>
                    <h3 class="font-semibold text-lg text-gray-800">Documents Received</h3>
                    <p class="text-gray-600">
                      We've received your submitted documents. Our admissions team will review them shortly.
                    </p>
                    <p class="text-gray-400 text-sm mt-2">
                      <i class="far fa-clock mr-1"></i> June 10, 2023 - 2:15 PM
                    </p>
                  </div>
                </div>
              </div>

              <div class="bg-white rounded-xl shadow p-4 mt-6">
  <h2 class="text-lg font-semibold mb-3">Notifications</h2>
  <ul id="notifications-list" class="divide-y divide-gray-200"></ul>
</div>


              
              </div>
            </div>
          </div>
        `,
  submitted: `<div class="container">
        <div class="header">
            <h1>
                <i><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
  <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
</svg>
</i>
                Submitted Requirements
            </h1>
        </div>

        <div class="requirements-list">
            <div class="requirement-item">
                <div class="requirement-info">
                    <div class="requirement-icon">
                        <i class="fas fa-user"></i>
                    </div>
                    <div class="requirement-details">
                        <h3>2x2 Picture</h3>
                        <p>Recent passport-sized photo</p>
                    </div>
                </div>
                <div class="requirement-status">
                    <div class="applicant-photo-container">
                    <div class="applicant-photo">
                        <img id="applicant_2x2" src="" alt="Applicant 2x2 Picture" style="display: none;">
                        <span class="text-gray-400 text-sm text-center">2x2 Photo</span>
                    </div>
                </div>
                </div>
            </div>

            <div class="requirement-item">
                <div class="requirement-info">
                    <div class="requirement-icon">
                        <i class="fas fa-graduation-cap"></i>
                    </div>
                    <div class="requirement-details">
                        <h3>Senior High Transcript</h3>
                        <p>Official academic records</p>
                    </div>
                </div>
                <div class="requirement-status">
                    <button class="action-button" onclick="viewSubmittedDocument(window.currentAdmissionId, 'transcript')"">View</button>
                </div>
            </div>

            <div class="requirement-item">
                <div class="requirement-info">
                    <div class="requirement-icon">
                        <i class="fas fa-certificate"></i>
                    </div>
                    <div class="requirement-details">
                        <h3>Good Moral Certificate</h3>
                        <p>Character reference document</p>
                    </div>
                </div>
                <div class="requirement-status">
                    
                    <button class="action-button" onclick="viewSubmittedDocument(window.currentAdmissionId, 'good-moral')" >View</button>
                </div>
            </div>

            <div class="requirement-item">
                <div class="requirement-info">
                    <div class="requirement-icon">
                        <i class="fas fa-heartbeat"></i>
                    </div>
                    <div class="requirement-details">
                        <h3>Medical Certificate</h3>
                        <p>Health clearance document</p>
                    </div>
                </div>
                <div class="requirement-status">
                    
                    <button class="action-button" onclick="viewSubmittedDocument(window.currentAdmissionId, 'medical-certificate')">View</button>
                </div>
            </div>

            <div class="requirement-item">
                <div class="requirement-info">
                    <div class="requirement-icon">
                        <i class="fas fa-id-card"></i>
                    </div>
                    <div class="requirement-details">
                        <h3>Birth Certificate</h3>
                        <p>Official birth record (NSO/PSA)</p>
                    </div>
                </div>
                <div class="requirement-status">
                    
                    <button class="action-button" onclick="viewSubmittedDocument(window.currentAdmissionId, 'psa')">View</button>
                </div>
            </div>
        </div>
    </div>`,
  profile: `
          <div class="bg-white rounded-xl shadow-soft p-8 max-w-4xl mx-auto">
            <div class="text-center mb-8">
              <div
                class="w-32 h-32 bg-gray-100 rounded-full mx-auto mb-4 overflow-hidden border-4 border-[#8f0000]"
              >
                <img
                  id="profile_photo"
                  src="/src/images/download (19).jpg"
                  alt="Profile"
                  class="w-full h-full object-cover"
                />
              </div>
              <h2 class="text-2xl font-bold text-[#8f0000]" id="username">
                Juan Dela Cruz
              </h2>
              <p class="text-gray-600" id="applicant_id">Applicant #: EUC-ADM103</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
              <!-- Personal Info -->
              <div class="space-y-6">
                <h3 class="text-xl font-semibold text-[#8f0000] border-b pb-2">
                  Personal Information
                </h3>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Email</p>
                  <p class="font-medium" id="email">juandelacruz@gmail.com</p>
                </div>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Contact Number</p>
                  <p class="font-medium" id="mobile_number">+63 912 345 6789</p>
                </div>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Address</p>
                  <p class="font-medium" id="full_address">
                    123 Main Street, Manila, Philippines
                  </p>
                </div>
              </div>

              <!-- Academic Info -->
              <div class="space-y-6">
                <h3 class="text-xl font-semibold text-[#8f0000] border-b pb-2">
                  Academic Preferences
                </h3>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Preferred Course</p>
                  <p class="font-medium" id="preferred"></p>
                </div>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Alternate Course 1</p>
                  <p class="font-medium" id="alter_course1"></p>
                </div>
                <div class="bg-gray-50 p-4 rounded-lg">
                  <p class="text-sm text-gray-500 mb-1">Alternate Course 2</p>
                  <p class="font-medium" id="alter_course2"></p>
                </div>
              </div>
            </div>

            <div class="mt-12 flex justify-center space-x-4">
              <button
                data-logout
                class="bg-[#8f0000] text-white px-8 py-3 rounded-lg hover:bg-[#ffdf00] hover:text-[#8f0000] transition ease-out duration-300 font-medium"
              >
                <i class="fas fa-sign-out-alt mr-2"></i> Logout
              </button>
            </div>
          </div>
        `,
  upload: `
        <div id="progress-container" class="hidden mt-4 mb-4">
          <div class="w-full bg-gray-200 rounded-full h-2.5">
            <div id="progress-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" class="bg-[#8f0000] h-2.5 rounded-full" style="width: 0%"></div>
          </div>
          <div id="progress-text" class="text-xs text-gray-500 text-center mt-1">0%</div>
        </div>
        <div id="upload-screen" class="upload-screen">
          <div class="bg-white rounded-xl shadow-soft p-4 md:p-8 max-w-2xl mx-auto">
            <div class="flex justify-between items-center mb-4 md:mb-6">
              <div>
                <h2 id="upload-title" class="text-xl md:text-2xl font-bold" style="color: #8f0000; margin: 0;">Upload Document</h2>
                <p id="upload-description" class="text-sm md:text-base text-gray-600 mt-1">Please select your file to upload</p>
              </div>
              <button
                onclick="hideUploadScreen()"
                class="text-gray-500 p-1 md:p-2 rounded-full transition"
                style="border: none; background: none; cursor: pointer; font-size: 1.25rem;"
                onmouseover="this.style.color='#8f0000'; this.style.backgroundColor='#f3f4f6'"
                onmouseout="this.style.color='#6b7280'; this.style.backgroundColor='transparent'"
              >
                <i class="fas fa-times text-lg md:text-xl"></i>
              </button>
            </div>

            <div class="file-upload-area">
              <div id="file-preview-container" class="hidden mb-4" style="width: 100%;">
                <div id="image-preview" class="hidden mx-auto mb-4" style="max-width: 100%;">
                  <img
                    id="preview-image"
                    src="#"
                    alt="Preview"
                    style="max-height: 300px; width: auto; margin: 0 auto; border-radius: 8px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1); object-fit: contain; display: block;"
                  />
                </div>
                <div id="document-preview" class="hidden" style="padding: 1rem; background-color: #f9fafb; border-radius: 8px; text-align: center;">
                  <i class="fas fa-file" style="font-size: 2.25rem; color: #8f0000; margin-bottom: 0.5rem; display: block;"></i>
                  <p id="document-name" style="font-weight: 500; color: #1f2937; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0;"></p>
                </div>
              </div>

              <div id="upload-prompt">
                <i class="fas fa-cloud-upload-alt" style="font-size: 3rem; color: #8f0000; margin-bottom: 1rem; opacity: 0.7; display: block;"></i>
                <p style="font-size: 1rem; color: #6b7280; margin-bottom: 1.5rem;">Drag and drop files here or</p>
                <input type="file" id="file-input" style="display: none;" />
                <button
                  onclick="document.getElementById('file-input').click()"
                  style="background-color: #8f0000; color: white; padding: 0.75rem 2rem; border-radius: 8px; border: none; cursor: pointer; font-weight: 500; font-size: 1rem; transition: all 0.3s ease;"
                  onmouseover="this.style.backgroundColor='#ffdf00'; this.style.color='#8f0000'"
                  onmouseout="this.style.backgroundColor='#8f0000'; this.style.color='white'"
                >
                  <i class="fas fa-folder-open" style="margin-right: 0.5rem;"></i> Select File
                </button>
                <p style="font-size: 0.75rem; color: #9ca3af; margin-top: 1rem;">
                  Supported formats: PDF, JPG, PNG (Max 5MB)
                </p>
              </div>
            </div>

            <!-- File info section above buttons -->
            <div id="file-info-section" class="hidden" style="margin-bottom: 1rem; padding: 0.75rem; background-color: #f9fafb; border-radius: 8px;">
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <div style="overflow: hidden; flex: 1;">
                  <p id="file-name-display" style="font-weight: 500; color: #1f2937; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0;"></p>
                  <p id="file-size-display" style="font-size: 0.875rem; color: #6b7280; margin: 0;"></p>
                </div>
                <span id="file-tag-display" style="font-size: 0.75rem; background-color: #e5e7eb; color: #4b5563; padding: 0.25rem 0.5rem; border-radius: 4px; flex-shrink: 0; margin-left: 1rem;"></span>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 0.75rem;">
              <button
                onclick="hideUploadScreen()"
                style="background-color: #f3f4f6; color: #1f2937; padding: 0.75rem 1.5rem; border-radius: 8px; border: none; cursor: pointer; font-weight: 500; font-size: 1rem; transition: all 0.3s ease;"
                onmouseover="this.style.backgroundColor='#e5e7eb'"
                onmouseout="this.style.backgroundColor='#f3f4f6'"
              >
                Cancel
              </button>
              <button
                onclick="window.completeUpload()"
                id="upload-button"
                disabled
                style="background-color: #8f0000; color: white; padding: 0.75rem 2rem; border-radius: 8px; border: none; cursor: pointer; font-weight: 500; font-size: 1rem; transition: all 0.3s ease;"
                onmouseover="if (!this.disabled) { this.style.backgroundColor='#ffdf00'; this.style.color='#8f0000'; }"
                onmouseout="if (!this.disabled) { this.style.backgroundColor='#8f0000'; this.style.color='white'; }"
              >
                <i class="fas fa-upload" style="margin-right: 0.5rem;"></i> Upload
              </button>
            </div>
          </div>
        </div>
        `,
  admission: `<div id="form-pages">
        <!-- Page 1 -->
        <div class="bond-page">
            <!-- Header -->
            <div class="form-header">
                <div class="header-left">
                    <div class="university-logo">
                        <img src="/src/images/school_logo.png" alt="MSEUF Logo" style="width: 50px; height: 50px;" class="object-contain rounded-full">
                    </div>
                    <div class="university-info">
                        <h1>MANUEL S. ENVERGA UNIVERSITY<br>FOUNDATION-CANDELARIA, INC.</h1>
                        <p>QUEZON, PHILIPPINES</p>
                    </div>
                </div>
                <div class="header-right">
                    <h2>OFFICE OF THE</h2>
                    <p>REGISTRAR</p>
                </div>
            </div>

            <div class="page-content">
                <!-- Applicant Photo -->
                <div class="applicant-photo-container">
                    <div class="applicant-photo">
                        <img id="applicant_2x2" src="" alt="Applicant 2x2 Picture" style="display: none;">
                        <span class="text-gray-400 text-sm text-center">2x2 Photo</span>
                    </div>
                </div>

                <div class="text-center mb-6">
                    <h1 class="text-2xl font-bold text-gray-800">Student Admission Form</h1>
                </div>
                
                <!-- Personal Information Section -->
                <div class="form-section">
                    <h2 class="section-title">Personal Information</h2>
                    
                    <!-- Name Fields -->
                    <div class="field-grid cols-4">
                        <div class="field">
                            <label>Last Name</label>
                            <div id="last_name" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>First Name</label>
                            <div id="first_name" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Middle Name</label>
                            <div id="middle_name" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Suffix</label>
                            <div id="suffix" class="field-value"></div>
                        </div>
                    </div>
                    
                    <!-- Birth Information -->
                    <div class="field-grid cols-4">
                        <div class="field">
                            <label>Birth Date</label>
                            <div id="birth_date" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Age</label>
                            <div id="age" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Birth Place</label>
                            <div id="birth_place" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Gender</label>
                            <div id="gender" class="field-value"></div>
                        </div>
                    </div>
                    
                    <!-- Other Personal Information -->
                    <div class="field-grid cols-4">
                        <div class="field">
                            <label>Citizenship</label>
                            <div id="citizenship" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Civil Status</label>
                            <div id="civil_status" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Religion</label>
                            <div id="religion" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Ethnicity</label>
                            <div id="ethnicity" class="field-value"></div>
                        </div>
                    </div>
                </div>
                
                <!-- Address Information Section -->
                <div class="form-section">
                    <h2 class="section-title">Address Information</h2>
                    
                    <div class="field-grid cols-1">
                        <div class="field">
                            <label>Street</label>
                            <div id="street" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-3">
                        <div class="field">
                            <label>Barangay</label>
                            <div id="baranggay" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Municipality</label>
                            <div id="municipality" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Province</label>
                            <div id="province" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-1">
                        <div class="field">
                            <label>Home Address</label>
                            <div id="home_address" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-2">
                        <div class="field">
                            <label>Mobile Number</label>
                            <div id="mobile_number" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Email</label>
                            <div id="email" class="field-value"></div>
                        </div>
                    </div>
                </div>
                
                <!-- Educational Background Section (Start) -->
                <div class="form-section">
                    <h2 class="section-title">Educational Background</h2>
                    
                    <div class="field-grid cols-1">
                        <div class="field">
                            <label>Last School Attended</label>
                            <div id="last_school_attended" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-3">
                        <div class="field">
                            <label>Strand Taken</label>
                            <div id="strand_taken" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>School Type</label>
                            <div id="school_type" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Year Graduated</label>
                            <div id="year_graduated" class="field-value"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Footer -->
            <div class="form-footer">
                <div class="footer-content">
                    <div class="footer-left">
                        <div>For God and Country,</div>
                        <div>Office of the Registrar</div>
                    </div>
                    <div class="footer-right">
                        <div>📞 042-717-1116</div>
                        <div>📧 candelaria.registrar@mseuf.edu.ph</div>
                    </div>
                </div>
            </div>
            
            <div class="page-number"></div>
        </div>
        
        <!-- Page 2 -->
        <div class="bond-page">
            <!-- Header -->
            <div class="form-header">
                <div class="header-left">
                    <div class="university-logo">
                        <img src="/src/images/school_logo.png" alt="MSEUF Logo" style="width: 50px; height: 50px;" class="object-contain rounded-full">
                    </div>
                    <div class="university-info">
                        <h1>MANUEL S. ENVERGA UNIVERSITY<br>FOUNDATION-CANDELARIA, INC.</h1>
                        <p>QUEZON, PHILIPPINES</p>
                    </div>
                </div>
                <div class="header-right">
                    <h2>OFFICE OF THE</h2>
                    <p>REGISTRAR</p>
                </div>
            </div>

            <div class="page-content">
                <!-- Educational Background Section (Continued) -->
                <div class="form-section">
                    <h2 class="section-title">Educational Background (Continued)</h2>
                    
                    <div class="field-grid cols-1">
                        <div class="field">
                            <label>School Address</label>
                            <div id="school_address" class="field-value"></div>
                        </div>
                    </div>
                </div>
                
                <!-- Family Information Section -->
                <div class="form-section">
                    <h2 class="section-title">Family Information</h2>
                    
                    <div class="field-grid cols-2">
                        <div class="field">
                            <label>Father's Name</label>
                            <div id="father_name" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Father's Occupation</label>
                            <div id="father_occupation" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-2">
                        <div class="field">
                            <label>Mother's Name</label>
                            <div id="mother_name" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Mother's Occupation</label>
                            <div id="mother_occupation" class="field-value"></div>
                        </div>
                    </div>
                    
                    <div class="field-grid cols-2">
                        <div class="field">
                            <label>Parent's Contact Number</label>
                            <div id="parent_contact_number" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Family Income</label>
                            <div id="family_income" class="field-value"></div>
                        </div>
                    </div>
                </div>
                
                <!-- Course Preferences Section -->
                <div class="form-section">
                    <h2 class="section-title">Course Preferences</h2>
                    
                    <div class="field-grid cols-3">
                        <div class="field">
                            <label>Preferred Course</label>
                            <div id="preferred" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Alternative Course 1</label>
                            <div id="alter_course1" class="field-value"></div>
                        </div>
                        <div class="field">
                            <label>Alternative Course 2</label>
                            <div id="alter_course2" class="field-value"></div>
                        </div>
                    </div>
                </div>
                
                <!-- System Information -->
                <div class="form-section">
                    <h2 class="section-title">System Information</h2>
                    
                    <div class="field-grid cols-2">
                        <div class="field">
                            <label>Admission ID</label>
                            <div id="admission_id" class="field-value text-gray-500"></div>
                        </div>
                        <div class="field">
                            <label>Submission Timestamp</label>
                            <div id="submission_timestamp" class="field-value text-gray-500"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Footer -->
            <div class="form-footer">
                <div class="footer-content">
                    <div class="footer-left">
                        <div>For God and Country,</div>
                        <div>Office of the Registrar</div>
                    </div>
                    <div class="footer-right">
                        <div>📞 042-717-1116</div>
                        <div>📧 candelaria.registrar@mseuf.edu.ph</div>
                    </div>
                </div>
            </div>
            
            <div class="page-number"></div>
        </div>
    </div>
`,
};

function preserveApplicantStatus() {
  const statusElement = document.getElementById("applicant-status");
  if (statusElement && cachedApplicantStatus) {
    // Store the current status HTML before navigation
    const currentStatusHTML = statusElement.innerHTML;
    const currentStatusClasses = statusElement.className;

    // After navigation, restore the status if it was changed
    setTimeout(() => {
      if (statusElement && cachedApplicantStatus) {
        statusElement.innerHTML = currentStatusHTML;
        statusElement.className = currentStatusClasses;
      }
    }, 100);
  }
}

// Load a section into the main content area
function loadSection(sectionName, uploadType = "") {
  window.currentSection = sectionName;
  const mainContent = document.getElementById("main-content");

  // Add fade-in animation class
  mainContent.classList.add("fade-in");

  // Load the appropriate template
  mainContent.innerHTML = sectionTemplates[sectionName];
  if (
    sectionName === "updates" &&
    typeof window.populateUpdates === "function"
  ) {
    setTimeout(() => window.populateUpdates(), 0);
  }
  if (sectionName === "dashboard" && cachedApplicantStatus) {
    setTimeout(() => {
      setApplicantStatusBadge(cachedApplicantStatus);
    }, 100);
  }
  // Apply profile photo if available
  if (
    typeof window.applyProfilePhoto === "function" &&
    window.profilePhotoUrl
  ) {
    window.applyProfilePhoto(window.profilePhotoUrl);
  }

  if (
    sectionName === "profile" &&
    typeof currentUser !== "undefined" &&
    currentUser &&
    typeof updateUserInterface === "function"
  ) {
    updateUserInterface(currentUser);
  }

  // Special handling for upload section
  if (sectionName === "upload") {
    window.currentUploadType = uploadType;
    const title = document.getElementById("upload-title");
    const description = document.getElementById("upload-description");
    title.textContent = `Upload ${uploadType}`;
    description.textContent = `Please select your ${uploadType} file to upload`;

    // Initialize upload screen
    if (window.initUploadScreen) {
      window.initUploadScreen(uploadType);
    }
  }

  // Update navigation
  updateNavigation(sectionName);

  // Rehydrate dashboard statuses and progress
  if (sectionName === "dashboard") {
    applyUploadStatuses();
  }
  // Populate Admission form when loaded
  if (
    sectionName === "admission" &&
    typeof window.applyAdmissionData === "function" &&
    typeof currentUser === "object" &&
    currentUser
  ) {
    window.applyAdmissionData(currentUser);
  }
  if (
    sectionName === "admission" &&
    typeof window.load2x2Photo === "function"
  ) {
    window.load2x2Photo();
  }
  if (sectionName === "profile" && typeof window.load2x2Photo === "function") {
    window.load2x2Photo();
  }
  if (
    sectionName === "submitted" &&
    typeof window.load2x2Photo === "function"
  ) {
    window.load2x2Photo();
  }

  // Bind logout handlers for dynamically loaded content
  bindLogoutHandlers();

  // Remove fade-in class after animation completes
  setTimeout(() => {
    mainContent.classList.remove("fade-in");
  }, 300);
}

// Update navigation active states
function updateNavigation(activeSection) {
  // Remove active class from all nav links (both desktop and mobile)
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
    // Reset icon colors
    const icon = link.querySelector("i");
    if (icon) {
      icon.classList.remove("text-[#8f0000]");
      icon.classList.add("text-gray-500");
    }
  });

  // Add active class to current section nav links (both desktop and mobile)
  const activeLinks = document.querySelectorAll(
    `[onclick*="loadSection('${activeSection}')"]`
  );
  activeLinks.forEach((link) => {
    link.classList.add("active");
    // Update icon color
    const icon = link.querySelector("i");
    if (icon) {
      icon.classList.remove("text-gray-500");
      icon.classList.add("text-[#8f0000]");
    }
  });
}

// Mobile menu functions
function hideMobileMenu() {
  document.getElementById("mobile-menu-tab").classList.add("hidden");
}

function showMobileMenu() {
  document.getElementById("mobile-menu-tab").classList.remove("hidden");
}

// Function to show upload screen
function showUploadScreen(type) {
  window.currentUploadType = type;
  loadSection("upload", type);
}

// Function to hide upload screen and return to dashboard
function hideUploadScreen() {
  loadSection("dashboard");
}

// Upload progress helper for the upload screen UI
// Load and display applicant 2x2 photo from public bucket
window.load2x2Photo = async function () {
  try {
    if (typeof supabaseClient === "undefined") return;
    const { data: { user } = {} } = await supabaseClient.auth.getUser();
    if (!user) return;

    // Determine admissionId using the same logic as uploads.js
    let admissionId = null;
    try {
      if (typeof window.ensureAdmissionId === "function") {
        admissionId = await window.ensureAdmissionId();
      }
    } catch (_) {}
    if (!admissionId) admissionId = user.id;

    // Candidate folders to search (in order)
    const candidateFolders = [
      `applicant_${admissionId}/applicant_uploads_2x2`,
      `${user.id}/applicant_uploads_2x2`,
      `applicant_uploads_2x2`,
    ];

    let foundUrl = null;
    for (const folderPath of candidateFolders) {
      try {
        // Directly check for 2x2.jpg, 2x2.jpeg, or 2x2.png
        const possibleNames = ["2x2.jpg", "2x2.jpeg", "2x2.png"];
        for (const fileName of possibleNames) {
          const filePath = `${folderPath}/${fileName}`;
          const { data } = supabaseClient.storage
            .from("uploads")
            .getPublicUrl(filePath);
          if (data?.publicUrl) {
            // Optionally, check if the file actually exists by listing the folder
            const { data: files, error: listError } =
              await supabaseClient.storage
                .from("uploads")
                .list(folderPath, { limit: 10 });
            if (!listError && files && files.some((f) => f.name === fileName)) {
              foundUrl = data.publicUrl;
              break;
            }
          }
        }
        if (foundUrl) break;
      } catch (_) {}
    }

    if (!foundUrl) return;

    // Set image inside the currently loaded section
    const root = document.getElementById("main-content");
    if (root) {
      const img = root.querySelector("#applicant_2x2");
      const placeholder = root.querySelector(".applicant-photo span");
      if (img) {
        img.src = foundUrl;
        img.style.display = "block";
      }
      if (placeholder) placeholder.style.display = "none";
      const profileImg = root.querySelector("#profile_photo");
      if (profileImg) profileImg.src = foundUrl;
    }
  } catch (_) {}
};
// Populate Admission form fields using currentUser data
window.applyAdmissionData = function (userData) {
  if (!userData) return;
  const root = document.getElementById("main-content");
  if (!root) return;

  const q = (id) => root.querySelector(`#${id}`);
  const setText = (id, value) => {
    const el = q(id);
    if (el) el.textContent = value ?? "";
  };

  // Personal
  setText("first_name", userData.first_name || "");
  setText("last_name", userData.last_name || "");
  setText("middle_name", userData.middle_name || userData.middlename || "");
  setText("suffix", userData.suffix || "");
  setText("birth_date", userData.birth_date || "");
  (function () {
    try {
      if (userData.birth_date) {
        const bd = new Date(userData.birth_date);
        if (!isNaN(bd)) {
          const diff = Date.now() - bd.getTime();
          const ageDate = new Date(diff);
          const age = Math.abs(ageDate.getUTCFullYear() - 1970);
          setText("age", String(age));
        }
      }
    } catch (e) {}
  })();
  setText("birth_place", userData.birth_place || "");
  setText("gender", userData.gender || "");
  setText("citizenship", userData.citizenship || "");
  setText("civil_status", userData.civil_status || "");
  setText("religion", userData.religion || "");
  setText("ethnicity", userData.ethnicity || "");

  // Address
  setText("street", userData.street || "");
  setText("baranggay", userData.baranggay || "");
  setText("municipality", userData.municipality || "");
  setText("province", userData.province || "");
  setText("home_address", userData.home_address || userData.full_address || "");

  // Contact
  setText("email", userData.email || "");
  setText("mobile_number", userData.mobile_number || "");

  // Education
  setText("last_school_attended", userData.last_school_attended || "");
  setText("strand_taken", userData.strand_taken || "");
  setText("school_type", userData.school_type || "");
  setText("year_graduated", userData.year_graduated || "");
  setText("school_address", userData.school_address || "");

  // Family
  setText("father_name", userData.father_name || "");
  setText("father_occupation", userData.father_occupation || "");
  setText("mother_name", userData.mother_name || "");
  setText("mother_occupation", userData.mother_occupation || "");
  setText("parent_contact_number", userData.parent_contact_number || "");
  setText("family_income", userData.family_income || "");

  // Courses
  setText("preferred", userData.preferred || userData.preferred_course || "");
  setText("alter_course1", userData.alter_course1 || "");
  setText("alter_course2", userData.alter_course2 || "");

  // System
  setText("admission_id", userData.applicant_id || userData.admission_id || "");
  setText("submission_timestamp", userData.submission_timestamp || "");
};

// Centralized logout handling
function handleLogout(e) {
  try {
    if (e) e.preventDefault();
  } catch (_) {}
  (async () => {
    try {
      const client = window.supabaseClient;
      if (!client || !client.auth) {
        alert(
          "Authentication is not initialized. Please refresh and try again."
        );
        return;
      }
      const { error } = await client.auth.signOut();
      if (error) {
        alert("Failed to sign out. Please try again.");
        console.error("Error signing out", error.message);
        return;
      }
      try {
        localStorage.removeItem("uploadStatus");
      } catch (e) {}
      window.location.href = "../university-login-page/index.html";
    } catch (err) {
      alert("Unexpected error during sign out.");
      console.error(err);
    }
  })();
}

function bindLogoutHandlers(root) {
  const scope = root && root.querySelectorAll ? root : document;
  const elements = scope.querySelectorAll("[data-logout]");
  elements.forEach((el) => {
    try {
      el.removeEventListener("click", handleLogout);
    } catch (_) {}
    el.addEventListener("click", handleLogout);
  });
}

// Mobile menu event listeners
document
  .getElementById("mobile-menu-button")
  .addEventListener("click", showMobileMenu);
document
  .getElementById("close-menu-button")
  .addEventListener("click", hideMobileMenu);

// Initialize dashboard as default
document.addEventListener("DOMContentLoaded", function () {
  loadSection("dashboard");
  // Bind logout handlers for initial static elements
  bindLogoutHandlers();

  // Verify upload functions are available
  if (window.DEBUG) {
    console.log("initUploadScreen available:", typeof window.initUploadScreen);
    console.log("completeUpload available:", typeof window.completeUpload);
  }

  // Wrap completeUpload to persist status and rehydrate dashboard after upload
  (function ensureCompleteUploadWrapper() {
    function wrap() {
      if (typeof window.completeUpload !== "function") return false;
      const original = window.completeUpload;
      window.completeUpload = async function (...args) {
        const result = await original.apply(this, args);
        if (typeof window.updateUploadProgress === "function") {
          try {
            window.updateUploadProgress(100);
          } catch (e) {}
        }
        if (window.currentUploadType) {
          setUploadStatus(window.currentUploadType, true);
        }
        return result;
      };
      return true;
    }
    if (!wrap()) {
      const interval = setInterval(() => {
        if (wrap()) clearInterval(interval);
      }, 100);
      setTimeout(() => clearInterval(interval), 5000);
    }
  })();

  // Wrap updateUserInterface to also hydrate Admission section after data load
  (function ensureUpdateUIWrapper() {
    function wrap() {
      if (typeof window.updateUserInterface !== "function") return false;
      const original = window.updateUserInterface;
      window.updateUserInterface = function (userData, ...rest) {
        const result = original.apply(this, [userData, ...rest]);
        try {
          if (typeof window.applyAdmissionData === "function") {
            window.applyAdmissionData(userData);
          }
        } catch (e) {}
        return result;
      };
      return true;
    }
    if (!wrap()) {
      const interval = setInterval(() => {
        if (wrap()) clearInterval(interval);
      }, 100);
      setTimeout(() => clearInterval(interval), 5000);
    }
  })();

  // Prevent default navigation for anchors with href="#"
  document.addEventListener("click", function (e) {
    const a = e.target.closest('a[href="#"]');
    if (a) e.preventDefault();
  });
});

async function downloadForm() {
  // Ensure the Admission section is loaded
  let element = document.getElementById("form-pages");
  if (!element) {
    loadSection("admission");
    setTimeout(downloadForm, 300);
    return;
  }

  // Build filename with applicant name
  function sanitizeFilename(str) {
    return (str || "")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "_");
  }
  function getApplicantName() {
    try {
      const root = document.getElementById("main-content") || document;
      const first =
        root.querySelector("#first_name")?.textContent?.trim() ||
        window.currentUser?.first_name ||
        "";
      const last =
        root.querySelector("#last_name")?.textContent?.trim() ||
        window.currentUser?.last_name ||
        "";
      const middle =
        root.querySelector("#middle_name")?.textContent?.trim() ||
        window.currentUser?.middle_name ||
        window.currentUser?.middlename ||
        "";
      const parts = [first, middle, last].filter(Boolean);
      if (parts.length) return parts.join(" ");
    } catch (e) {}
    return "Applicant";
  }
  const filename = `${sanitizeFilename(getApplicantName())}_admission_form.pdf`;

  // Create a hidden container and clone the form for clean rendering
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.background = "#fff";
  container.style.zIndex = "0";

  const clone = element.cloneNode(true);
  clone.style.width = "215.9mm";
  clone.style.margin = "0 auto";
  // Prepare only two pages for export
  const pages = Array.from(clone.querySelectorAll(".bond-page"));
  if (pages.length > 2) {
    for (let i = 2; i < pages.length; i++) {
      pages[i].remove();
    }
  }
  // Normalize layout for capture and reduce padding to avoid cramping
  pages.forEach((p) => {
    p.style.margin = "0";
    p.style.padding = "5mm";
    p.style.height = "auto"; // capture full natural height; we will fit into page later
    p.style.overflow = "visible";
  });

  container.appendChild(clone);
  document.body.appendChild(container);

  // Render each page individually and compose PDF (prevents extra pagination)
  const pageW = 215.9;
  const pageH = 330.2;
  // Ensure jsPDF and html2canvas are available (with dynamic fallbacks)
  async function ensureJsPDF() {
    if (window.jspdf?.jsPDF || window.jsPDF) return true;
    try {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src =
          "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    } catch (e) {}
    return !!(window.jspdf?.jsPDF || window.jsPDF);
  }

  async function ensureHtml2Canvas() {
    if (typeof html2canvas === "function") return true;
    try {
      await new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src =
          "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
        s.onload = res;
        s.onerror = rej;
        document.head.appendChild(s);
      });
    } catch (e) {}
    return typeof html2canvas === "function";
  }

  if (!(await ensureJsPDF())) {
    alert("PDF generator failed to initialize. Please refresh and try again.");
    document.body.removeChild(container);
    return;
  }
  if (!(await ensureHtml2Canvas())) {
    alert("Renderer failed to load. Please refresh and try again.");
    document.body.removeChild(container);
    return;
  }

  const jsPDFCtor =
    window.jspdf && window.jspdf.jsPDF ? window.jspdf.jsPDF : window.jsPDF;
  let pdf;
  try {
    pdf = new jsPDFCtor({
      unit: "mm",
      format: [pageW, pageH],
      orientation: "portrait",
    });
  } catch (e) {
    pdf = new jsPDFCtor("p", "mm", [pageW, pageH]);
  }

  for (let i = 0; i < Math.min(2, pages.length); i++) {
    const node = pages[i];
    await (document.fonts?.ready || Promise.resolve());
    const canvas = await html2canvas(node, {
      scale: Math.min(2, window.devicePixelRatio || 1),
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });
    const imgData = canvas.toDataURL("image/jpeg", 0.98);

    // Draw to fill entire page (source is captured at natural size)
    if (i > 0) pdf.addPage([pageW, pageH], "portrait");
    pdf.addImage(imgData, "JPEG", 0, 0, pageW, pageH);
  }

  pdf.save(filename);

  document.body.removeChild(container);
}

document.querySelectorAll(".action-button").forEach((button) => {
  button.addEventListener("click", function () {
    if (this.textContent === "View") {
      alert("View document functionality");
    } else if (this.textContent === "Upload") {
      alert("Upload document functionality");
    }
  });
});

// Add subtle animation on load
document.addEventListener("DOMContentLoaded", function () {
  const items = document.querySelectorAll(".requirement-item");
  items.forEach((item, index) => {
    item.style.opacity = "0";
    item.style.transform = "translateY(20px)";
    setTimeout(() => {
      item.style.transition = "all 0.3s ease";
      item.style.opacity = "1";
      item.style.transform = "translateY(0)";
    }, index * 100);
  });
});

const admissionId =
  window.currentAdmissionId || window.currentUser?.raw_admission_id;
fetchApplicantPhoto(admissionId);
