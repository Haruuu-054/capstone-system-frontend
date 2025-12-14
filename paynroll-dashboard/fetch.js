// ===============================
// Integrated Dashboard JS (Refactored)
// ===============================

// Supabase configuration
const SUPABASE_URL = "https://zlmrtqwyiqzcyhftplhz.supabase.co";
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsbXJ0cXd5aXF6Y3loZnRwbGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1NTk2MzYsImV4cCI6MjA2NTEzNTYzNn0.1JUEPNsXEpEtvceV2z9lgDVhlLdPzYwgpQ48OU5ewsU";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
window.supabaseClient = supabaseClient;

// Server configuration
const SERVER_URL = "http://localhost:3000";
window.SERVER_URL = SERVER_URL;

// Global state
let currentUser = null;
let supabaseSession = null;
let applicantStatusLoaded = false;
let cachedApplicantStatus = null;
let isLoadingApplicantStatus = false;

window.currentUser = null;

window.addEventListener("load", () => {
  const savedStatus = getCachedStatus();
  if (savedStatus) {
    cachedApplicantStatus = savedStatus;
    applicantStatusLoaded = true;
    setApplicantStatusBadge(cachedApplicantStatus);
  }
  checkAuthAndLoadData();
});

// ===============================
// Authentication & User Handling
// ===============================

async function checkAuthAndLoadData() {
  try {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session?.user) {
      redirectToLogin();
      return;
    }

    supabaseSession = session;
    console.log("User authenticated:", session.user.email);
    getUserData(session.user.email);
  } catch (err) {
    console.error("Authentication check failed:", err);
    redirectToLogin();
  }
}

function redirectToLogin() {
  window.location.href = "http://localhost:3000/university-login-page/index.html";
}

function transformUserData(serverUser, email) {
  const fullAddress = [
    serverUser.street,
    serverUser.baranggay,
    serverUser.municipality,
    serverUser.province,
    serverUser.home_address,
  ].filter(Boolean).join(", ");

  const rawId = serverUser.admission_id ?? serverUser.id ?? "";
  const applicantId = `ADM-${String(rawId).slice(-4) || "0000"}`;

  return {
    email,
    username: serverUser.username || (email ? email.split("@")[0] : ""),
    applicant_id: applicantId,
    raw_admission_id: rawId,
    first_name: serverUser.firstname,
    last_name: serverUser.lastname,
    middlename: serverUser.middlename,
    middle_name: serverUser.middle_name || serverUser.middlename,
    suffix: serverUser.suffix,
    age:serverUser.age,
    mobile_number: serverUser.mobile_number,
    preferred: serverUser.preferred_course,
    alter_course1: serverUser.alter_course_1,
    alter_course2: serverUser.alter_course_2,
    full_address: fullAddress,
    home_address: serverUser.home_address,
    birth_date: serverUser.birth_date,
    birth_place: serverUser.birth_place,
    gender: serverUser.gender,
    citizenship: serverUser.citizenship,
    civil_status: serverUser.civilstatus,
    religion: serverUser.religion,
    ethnicity: serverUser.ethnicity,
    last_school_attended: serverUser.last_school_attended,
    strand_taken: serverUser.strand_taken,
    school_type: serverUser.school_type,
    year_graduated: serverUser.year_graduated,
    school_address: serverUser.school_address,
    father_name: serverUser.father,
    father_occupation: serverUser.father_occupation,
    mother_name: serverUser.mother,
    mother_occupation: serverUser.mother_occupation,
    parent_contact_number: serverUser.parent_number,
    family_income: serverUser.family_income,
    submission_timestamp: serverUser.timestamp,

    // ✅ Added missing fields
    age: serverUser.age,
    street: serverUser.street,
    baranggay: serverUser.baranggay,
    municipality: serverUser.municipality,
    province: serverUser.province,
  };
}

async function getUserData(email) {
  try {
    const response = await fetch(`${SERVER_URL}/user-details?email=${encodeURIComponent(email)}`, { mode: "cors" });
    if (!response.ok) throw new Error("Failed to fetch user details");

    const result = await response.json();
    if (!result.exists) {
      window.location.href = `${SERVER_URL}/university-login-page/verify-registration.html`;
      return;
    }

    currentUser = transformUserData(result.user, email);
    window.currentUser = currentUser;
    // Ensure admissionId is available globally ASAP for features like Updates
    if (currentUser.raw_admission_id) {
      window.currentAdmissionId = currentUser.raw_admission_id;
    }

    updateUserInterface(currentUser);
    // Always revalidate status against the server endpoint after user loads
    try { fetchApplicantStatus(currentUser.email); } catch (e) {}
    // If the Admission page is currently visible, hydrate it immediately
    try {
      if (window.currentSection === "admission" && typeof window.applyAdmissionData === "function") {
        window.applyAdmissionData(currentUser);
      }
    } catch (e) {}

    if (currentUser.raw_admission_id) {
      fetchApplicantDetails(currentUser.raw_admission_id)
        .then(async () => {
          try { await refreshApplicantDocuments(); } catch (e) {}
          try {
            if (window.currentSection === "updates" && typeof window.populateUpdates === "function") {
              window.populateUpdates();
            }
          } catch (e) {}
        })
        .catch(err => console.warn("fetchApplicantDetails failed", err));
    }

    console.log("User data loaded:", currentUser);
  } catch (err) {
    console.error("Error fetching user data:", err);
    showErrorMessage("Failed to load user data. Please try again.");
  }
}

// ===============================
// Applicant Status Handling
// ===============================

function getCachedStatus() {
  try {
    return JSON.parse(localStorage.getItem("applicantStatus"));
  } catch {
    return null;
  }
}

async function fetchApplicantStatus(admissionId) {
  try {
    if (!admissionId) {
      if (window.DEBUG) console.log("No admission ID provided for status check");
      return null;
    }

    const { data, error } = await supabaseClient
      .from('applicant_status')
      .select('*')
      .eq('admission_id', admissionId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No status record found - this is normal for new applicants
        if (window.DEBUG) console.log("No status record found for applicant:", admissionId);
        return null;
      }
      throw error;
    }

    if (window.DEBUG) console.log("Applicant status response:", data, error);
    return data;
  } catch (error) {
    console.error("Error fetching applicant status:", error);
    return null;
  }
}

function setApplicantStatusBadge(status) {
  const badge = document.getElementById("applicant-status");
  if (!badge) return;

  const norm = String(status || "").toLowerCase().trim().replace(/\s+/g, "_");
  let state;
  if (norm === "accepted" || norm === "approve" || norm === "approved" || norm === "hired" || norm === "admitted") {
    state = "accepted";
  } else if (norm === "rejected" || norm === "declined" || norm === "denied") {
    state = "rejected";
  } else if (norm === "new" || norm === "reviewed" || norm === "under_review" || norm === "under-review" || norm === "on_hold" || norm === "on-hold" || norm === "pending") {
    state = "pending";
  } else {
    state = "pending";
  }

  badge.className = "px-2 py-1 rounded text-sm font-medium"; // reset classes
  if (state === "accepted") {
    badge.classList.add("bg-green-100", "text-green-800");
    badge.innerHTML = '<i class="fas fa-check-circle mr-1"></i> Admitted';
  } else if (state === "rejected") {
    badge.classList.add("bg-red-100", "text-red-800");
    badge.innerHTML = '<i class="fas fa-times-circle mr-1"></i> Rejected';
  } else {
    badge.classList.add("bg-yellow-100", "text-yellow-800");
    badge.innerHTML = '<i class="fas fa-clock mr-1"></i> Pending';
  }
}

// ===============================
// UI Update
// ===============================

function updateUserInterface(userData) {
  const displayName = userData.first_name && userData.last_name
    ? `${userData.first_name} ${userData.last_name}`
    : userData.username || "";

  document.querySelectorAll("#username").forEach(el => el.textContent = displayName);
  document.querySelectorAll("#applicant_id").forEach(el => el.textContent = userData.applicant_id);
  document.querySelectorAll("#email").forEach(el => el.textContent = userData.email);
  document.querySelectorAll("#suffix").forEach(el => el.textContent = userData.suffix);
  document.querySelectorAll("#birth_date").forEach(el => el.textContent = userData.birth_date);
  document.querySelectorAll("#age").forEach(el => el.textContent = userData.age);
  document.querySelectorAll("#civil_status").forEach(el => el.textContent = userData.civil_status);
  document.querySelectorAll("#ethnicity").forEach(el => el.textContent = userData.ethnicity);
  document.querySelectorAll("#street").forEach(el => el.textContent = userData.street);
  document.querySelectorAll("#baranggay").forEach(el => el.textContent = userData.baranggay);
  document.querySelectorAll("#municipality").forEach(el => el.textContent = userData.municipality); // ✅ fixed typo
  document.querySelectorAll("#province").forEach(el => el.textContent = userData.province);
  document.querySelectorAll("#father_name").forEach(el => el.textContent = userData.father_name);
  document.querySelectorAll("#father_occupation").forEach(el => el.textContent = userData.father_occupation);
  document.querySelectorAll("#mother_name").forEach(el => el.textContent = userData.mother_name);
  document.querySelectorAll("#mother_occupation").forEach(el => el.textContent = userData.mother_occupation);
  document.querySelectorAll("#parent_contact_number").forEach(el => el.textContent = userData.parent_contact_number);
  document.querySelectorAll("#submission_timestamp").forEach(el => el.textContent = userData.submission_timestamp);
  document.querySelectorAll("#mobile_number").forEach(el => el.textContent = userData.mobile_number);
  document.querySelectorAll("#preferred").forEach(el => el.textContent = userData.preferred);
  document.querySelectorAll("#alter_course1").forEach(el => el.textContent = userData.alter_course1);
  document.querySelectorAll("#alter_course2").forEach(el => el.textContent = userData.alter_course2);
  document.querySelectorAll("#full_address").forEach(el => el.textContent = userData.full_address);

  if (cachedApplicantStatus) {
    setApplicantStatusBadge(cachedApplicantStatus);
  } else {
    fetchApplicantStatus(userData.email);
  }

  document.getElementById("dashboard-section")?.style.setProperty("display", "block");
  document.getElementById("profile-section")?.style.setProperty("display", "block");
}

// ===============================
// Applicant Details
// ===============================

// ===============================
// CORRECTED: All Applicant API Calls
// ===============================

// 1. Fetch Applicant Details
async function fetchApplicantDetails(admissionId) {
  if (!admissionId) return;

  try {
    // ✅ FIXED: Use /applicants (plural) not /applicant-details
    const res = await fetch(`${SERVER_URL}/applicants/${encodeURIComponent(admissionId)}`, { 
      mode: "cors" 
    });
    
    if (!res.ok) {
      console.error(`Failed to fetch applicant details: ${res.status} ${res.statusText}`);
      throw new Error("Failed to fetch applicant details");
    }

    const json = await res.json();
    
    if (json?.exists && json.applicant) {
      window.currentAdmissionId = json.applicant.admission_id;
      console.log("✅ Applicant details loaded:", json.applicant);
    } else {
      console.warn("⚠️ Applicant not found or no data returned");
    }

    return json;
  } catch (err) {
    console.error("Failed to fetch applicant details:", err);
    throw err;
  }
}

// 2. Fetch Applicant Status
async function fetchApplicantStatus(email) {
  try {
    if (!email) {
      if (window.DEBUG) console.log("No email provided for status check");
      return null;
    }

    // ✅ FIXED: Use /applicants/status endpoint
    const response = await fetch(
      `${SERVER_URL}/applicants/status?email=${encodeURIComponent(email)}`,
      { method: "GET", mode: "cors" }
    );

    if (!response.ok) {
      console.error("Failed to fetch status:", response.status);
      return null;
    }

    const data = await response.json();

    if (data.success && data.status) {
      cachedApplicantStatus = data.status;
      
      // Cache it
      try {
        localStorage.setItem("applicantStatus", JSON.stringify(data.status));
      } catch (e) {}
      
      setApplicantStatusBadge(data.status);
      console.log("✅ Applicant status:", data.status);
      
      return data.status;
    }

    return null;
  } catch (error) {
    console.error("Error fetching applicant status:", error);
    return null;
  }
}

// 3. Fetch Applicant Photo (2x2) directly from Supabase public URL
async function fetchApplicantPhoto(admissionId) {
  if (!admissionId) {
    console.error("Admission ID missing in fetchApplicantPhoto");
    return;
  }

  try {
    const folderPath = `applicant_${admissionId}/applicant_uploads_2x2`;
    const names = ["2x2.jpg", "2x2.jpeg", "2x2.png"]; // deterministic names we use
    for (const name of names) {
      const { data } = supabaseClient.storage.from("uploads").getPublicUrl(`${folderPath}/${name}`);
      const url = data?.publicUrl;
      if (url) {
        const cacheBusted = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
        const photoElements = [
          document.getElementById("applicant_2x2"),
          document.getElementById("submitted_2x2_photo"),
          document.getElementById("applicant-photo"),
          document.getElementById("profile_photo"),
          document.getElementById("mobile_profile_photo"),
        ];
        photoElements.forEach((img) => {
          if (img) {
            img.src = cacheBusted;
            img.style.display = "block";
          }
        });
        console.log("✅ Applicant photo updated via Supabase public URL");
        return cacheBusted;
      }
    }
    console.debug("fetchApplicantPhoto: no public URL found in expected names");
  } catch (err) {
    console.error("Error fetching applicant photo:", err);
  }
}

// 4. Show Submitted Photo
async function showSubmittedPhoto() {
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (!admissionId) {
    console.debug("showSubmittedPhoto: no admissionId available");
    return null;
  }
  return fetchApplicantPhoto(admissionId);
}

// 5. Refresh Document Links
async function refreshDocumentLinks() {
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (!admissionId) return;

  // Single source of truth: build links from Supabase storage
  const cfg = {
    transcript: { folder: "applicant_uploads_transcript", names: ["transcript.pdf", "transcript.jpg", "transcript.jpeg"] },
    "good-moral": { folder: "applicant_uploads_good_moral", names: ["good_moral.pdf", "good_moral.jpg", "good_moral.jpeg"] },
    psa: { folder: "applicant_uploads_psa", names: ["birth_certificate.pdf", "psa.pdf", "psa.jpg"] },
    "medical-certificate": { folder: "applicant_uploads_medical_certificate", names: ["medical_certificate.pdf", "medical.pdf", "medical.jpg"] },
    photo: { folder: "applicant_uploads_2x2", names: ["2x2.jpg", "2x2.jpeg", "2x2.png", "photo.jpg"] },
  };

  for (const slug of Object.keys(cfg)) {
    const { folder, names } = cfg[slug];
    const basePath = `applicant_${admissionId}/${folder}`;

    // Try to list actual files to avoid hardcoded names
    let fileUrl = null;
    try {
      const { data: files } = await supabaseClient.storage.from("uploads").list(basePath);
      if (Array.isArray(files) && files.length) {
        // Prefer known names, otherwise first file
        const lower = files.map(f => f.name.toLowerCase());
        let picked = null;
        for (const n of names) {
          const idx = lower.indexOf(n.toLowerCase());
          if (idx !== -1) { picked = files[idx]; break; }
        }
        if (!picked) picked = files[0];
        if (picked) {
          const { data: urlData } = supabaseClient.storage.from("uploads").getPublicUrl(`${basePath}/${picked.name}`);
          fileUrl = urlData?.publicUrl || null;
        }
      } else {
        // Fall back to deterministic names
        for (const name of names) {
          const { data } = supabaseClient.storage.from("uploads").getPublicUrl(`${basePath}/${name}`);
          if (data?.publicUrl) { fileUrl = data.publicUrl; break; }
        }
      }
    } catch (_) {}

    if (fileUrl) {
      let url = fileUrl;
      if (slug === "photo") url = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
      const anchor = document.getElementById(`link-${slug}`);
      if (anchor) {
        anchor.href = url;
        anchor.target = "_blank";
        anchor.style.display = "inline";
        anchor.textContent = `View ${slug.replace(/-/g, " ")}`;
      }
      if (slug === "photo") {
        const img = document.getElementById("submitted_2x2_photo") || document.getElementById("applicant-photo") || document.getElementById("applicant_2x2");
        if (img) { img.src = url; img.style.display = "block"; }
      }
      if (window.DEBUG) console.log(`Loaded ${slug}:`, url);
    }
  }
}

// 6. Get Applicant Documents (Legacy compatibility)
async function getApplicantDocuments(admissionId = null) {
  try {
    const effectiveId = admissionId || window.currentAdmissionId || window.currentUser?.raw_admission_id;

    if (!effectiveId) {
      console.error("No admissionId found for the logged-in user.");
      return;
    }

    // ✅ FIXED: Use /applicants/files endpoint
    const response = await fetch(
      `${SERVER_URL}/applicants/files/${encodeURIComponent(effectiveId)}`, 
      {
        method: "GET",
        mode: "cors",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    if (response.ok) {
      const documents = await response.json();
      console.log("Fetched applicant documents:", documents);

      if (typeof updateDocumentUI === "function") {
        updateDocumentUI(documents);
      }
      
      return documents;
    } else {
      console.error("Error fetching documents:", await response.text());
    }
  } catch (err) {
    console.error("Error in fetch call for documents:", err);
  }
}

// 7. Upload Applicant Document
async function uploadApplicantDocument(admissionId, docType, file) {
  if (!admissionId || !file) {
    alert("Admission ID or file missing.");
    return;
  }

  const folderMap = {
    "photo": { folder: "applicant_uploads_2x2", filename: "2x2.jpg" },
    "transcript": { folder: "applicant_uploads_transcript", filename: "transcript.jpg" },
    "good-moral": { folder: "applicant_uploads_good_moral", filename: "good_moral.jpg" },
    "medical-certificate": { folder: "applicant_uploads_medical_certificate", filename: "medical_certificate.jpg" },
    "psa": { folder: "applicant_uploads_psa", filename: "birth_certificate.jpg" }
  };

  const mapping = folderMap[docType];
  if (!mapping) {
    alert(`Unknown document type: ${docType}`);
    return;
  }

  const filePath = `applicant_${admissionId}/${mapping.folder}/${mapping.filename}`;

  try {
    // Upload to Supabase Storage
    const { error: uploadError } = await supabaseClient.storage
      .from("uploads")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      console.error("Upload failed:", uploadError);
      alert(`Upload failed: ${uploadError.message}`);
      return;
    }

    // Get the public URL
    const { data } = supabaseClient.storage.from("uploads").getPublicUrl(filePath);
    const publicUrl = data?.publicUrl;

    if (!publicUrl) {
      alert("Failed to retrieve uploaded file URL.");
      return;
    }

    // Update backend database
    const payload = { admission_id: admissionId, type: docType, url: publicUrl };
    
    // ✅ Note: This endpoint might need to be added to your backend
    const response = await fetch(`${SERVER_URL}/upload-document`, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Failed to update database: ${await response.text()}`);
    }

    alert(`${docType.replace("-", " ")} uploaded successfully!`);
    await refreshApplicantDocuments();
  } catch (err) {
    console.error("Error uploading document:", err);
    alert(`Error uploading ${docType}: ${err.message}`);
  }
}

// 8. Refresh All Applicant Documents
async function refreshApplicantDocuments() {
  await showSubmittedPhoto();
  await refreshDocumentLinks();
}

// 9. Fetch Applicant Notifications
async function fetchApplicantNotifications(admissionId, append = false) {
  if (!admissionId) {
    console.error("Admission ID missing in fetchApplicantNotifications");
    return;
  }

  try {
    // ✅ FIXED: Use /notifications endpoint (already correct based on server.js)
    const response = await fetch(
      `${SERVER_URL}/notifications/${encodeURIComponent(admissionId)}?page=${currentPage}&limit=${limit}`,
      { method: "GET", mode: "cors" }
    );

    if (!response.ok) {
      console.error("Failed to fetch notifications:", await response.text());
      return;
    }

    const data = await response.json();
    if (!data.success || !Array.isArray(data.notifications)) {
      console.warn("No notifications found for applicant.");
      return;
    }

    updateNotificationsUI(data.notifications, append, data.page, data.total);
  } catch (err) {
    console.error("Error fetching notifications:", err);
  }
}

// Export functions for global access
window.fetchApplicantDetails = fetchApplicantDetails;
window.fetchApplicantStatus = fetchApplicantStatus;
window.fetchApplicantPhoto = fetchApplicantPhoto;
window.showSubmittedPhoto = showSubmittedPhoto;
window.refreshDocumentLinks = refreshDocumentLinks;
window.getApplicantDocuments = getApplicantDocuments;
window.uploadApplicantDocument = uploadApplicantDocument;
window.refreshApplicantDocuments = refreshApplicantDocuments;
window.fetchApplicantNotifications = fetchApplicantNotifications;


// ===============================
// View Submitted Document
// ===============================

// Function to view submitted documents
async function viewSubmittedDocument(admissionId, documentType) {
  try {
    const effectiveId = admissionId || window.currentAdmissionId || window.currentUser?.raw_admission_id;
    if (!effectiveId) {
      alert('Unable to load document: Admission ID not found');
      return;
    }

    const documentConfig = {
      photo: { folder: 'applicant_uploads_2x2', possibleNames: ['2x2.jpg', '2x2.jpeg', '2x2.png', 'photo.jpg'] },
      transcript: { folder: 'applicant_uploads_transcript', possibleNames: ['transcript.pdf', 'transcript.jpg', 'transcript.jpeg'] },
      'good-moral': { folder: 'applicant_uploads_good_moral', possibleNames: ['good_moral.pdf', 'good_moral.jpg', 'moral_certificate.pdf'] },
      psa: { folder: 'applicant_uploads_psa', possibleNames: ['psa.pdf', 'birth_certificate.pdf', 'psa.jpg'] },
      'medical-certificate': { folder: 'applicant_uploads_medical_certificate', possibleNames: ['medical.pdf', 'medical_certificate.pdf', 'medical.jpg'] },
    };

    const cfg = documentConfig[documentType];
    if (!cfg) { alert('Invalid document type'); return; }

    // Directly display from storage to avoid legacy route fallback
    await displayDocumentFile(effectiveId, cfg.folder, cfg.possibleNames, documentType);
  } catch (error) {
    console.error('Error viewing document:', error);
    alert('Failed to load document. Please try again.');
  }
}

// Function to display the document file
async function displayDocumentFile(admissionId, folder, possibleNames, documentType) {
  try {
    // Find the actual file in storage
    const fileUrl = await findDocumentFile(admissionId, folder, possibleNames);
    
    if (!fileUrl) {
      alert('Document not found. Please ensure the file has been uploaded.');
      return;
    }

    // Open the file in a new tab or modal
    openDocumentViewer(fileUrl, documentType);
    
  } catch (error) {
    console.error('Error displaying document:', error);
    throw error;
  }
}

// Function to find the document file URL
async function findDocumentFile(admissionId, folder, possibleNames) {
  const folderPath = `applicant_${admissionId}/${folder}`;

  // Try listing for the most accurate filename
  const { data: files } = await supabaseClient.storage.from('uploads').list(folderPath);

  if (Array.isArray(files) && files.length) {
    // Exact match preference
    const lower = files.map(f => f.name.toLowerCase());
    let picked = null;
    for (const n of possibleNames) {
      const idx = lower.indexOf(n.toLowerCase());
      if (idx !== -1) { picked = files[idx]; break; }
    }
    if (!picked) picked = files[0];
    if (picked) {
      const { data: urlData } = supabaseClient.storage.from('uploads').getPublicUrl(`${folderPath}/${picked.name}`);
      if (window.DEBUG) console.log('Found document URL:', urlData.publicUrl);
      return urlData.publicUrl;
    }
  }

  // Fallback to deterministic names
  for (const name of possibleNames) {
    const { data } = supabaseClient.storage.from('uploads').getPublicUrl(`${folderPath}/${name}`);
    if (data?.publicUrl) return data.publicUrl;
  }
  return null;
}

// Function to open document in viewer
function openDocumentViewer(fileUrl, documentType) {
  // Check file type to determine how to display it
  const fileExtension = fileUrl.split('.').pop().toLowerCase();
  const isImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(fileExtension);
  const isPDF = fileExtension === 'pdf';

  if (isImage) {
    // Open image in a modal
    openImageModal(fileUrl, documentType);
  } else if (isPDF) {
    // Open PDF in new tab (most browsers can display PDFs)
    window.open(fileUrl, '_blank');
  } else {
    // Download other file types
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = `${documentType}_${new Date().getTime()}`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

// Function to open image in modal
function openImageModal(imageUrl, title) {
  // Create modal overlay
  const modalOverlay = document.createElement('div');
  modalOverlay.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50';
  modalOverlay.innerHTML = `
    <div class="bg-white rounded-lg max-w-4xl max-h-full overflow-hidden">
      <div class="flex justify-between items-center p-4 border-b">
        <h3 class="text-lg font-semibold">${title}</h3>
        <button onclick="this.closest('.fixed').remove()" class="text-gray-500 hover:text-gray-700">
          <i class="fas fa-times text-xl"></i>
        </button>
      </div>
      <div class="p-4 max-h-96 overflow-auto">
        <img src="${imageUrl}" alt="${title}" class="max-w-full max-h-80 object-contain mx-auto">
      </div>
      <div class="p-4 border-t flex justify-between">
        <button onclick="downloadFile('${imageUrl}', '${title}')" class="doc-upload-btn">
          <i class="fas fa-download mr-2"></i> Download
        </button>
        <button onclick="this.closest('.fixed').remove()" class="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600">
          Close
        </button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modalOverlay);
  
  // Close modal on backdrop click
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      modalOverlay.remove();
    }
  });
}

// Download file function
function downloadFile(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'document';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ===============================
// Refresh uploaded docs (photo + view links)
// ===============================

async function getApplicantDocuments(admissionId = null) {
  try {
    const effectiveId = admissionId || window.currentAdmissionId || window.currentUser?.raw_admission_id;
    if (!effectiveId) {
      console.error("No admissionId found for the logged-in user.");
      return;
    }
    // Directly refresh links and photo from storage
    await refreshApplicantDocuments();
  } catch (err) {
    console.error("Error in getApplicantDocuments:", err);
  }
}

async function showSubmittedPhoto() {
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (!admissionId) {
    console.debug("showSubmittedPhoto: no admissionId available");
    return null;
  }

  const folderPath = `applicant_${admissionId}/applicant_uploads_2x2`;
  const possibleNames = ["2x2.jpg", "2x2.jpeg", "2x2.png"];
  const imgEl =
    document.getElementById("submitted_2x2_photo") ||
    document.getElementById("applicant-photo") ||
    document.getElementById("submitted-photo");

  for (const name of possibleNames) {
    try {
      const { data } = supabaseClient.storage.from("uploads").getPublicUrl(`${folderPath}/${name}`);
      const url = data?.publicUrl;
      if (url) {
        const cacheBusted = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
        if (imgEl) {
          imgEl.src = cacheBusted;
          imgEl.style.display = "block";
        }
        console.debug("showSubmittedPhoto: found photo ->", cacheBusted);
        return cacheBusted;
      }
    } catch (err) {
      console.warn("showSubmittedPhoto: getPublicUrl failed for", name, err);
    }
  }

  console.debug("showSubmittedPhoto: no photo found for", admissionId);
  return null;
}

async function refreshDocumentLinks() {
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (!admissionId) return;

  const mapping = {
    transcript: { legacyKey: "transcript", legacyPath: `applicant-documents/${admissionId}/transcript` },
    "good-moral": { legacyKey: "good_moral", legacyPath: `applicant-documents/${admissionId}/good-moral` },
    psa: { legacyKey: "psa", legacyPath: `applicant-documents/${admissionId}/psa` },
    "medical-certificate": { legacyKey: "medical_certificate", legacyPath: `applicant-documents/${admissionId}/medical-certificate` },
    photo: { legacyKey: "photo", legacyPath: `applicant-documents/${admissionId}/photo` }
  };

  for (const slug of Object.keys(mapping)) {
    const cfg = mapping[slug];
    try {
      const resp = await fetch(`${SERVER_URL}/${cfg.legacyPath}`, { mode: "cors" });
      if (!resp.ok) {
        console.debug("refreshDocumentLinks: legacy endpoint missing for", slug, resp.status);
        continue;
      }
      const json = await resp.json();
      let url = json.url || json[cfg.legacyKey] || json[slug] || null;
      if (url) {
        if (slug === "photo") url = `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
        const anchor = document.getElementById(`link-${slug}`);
        if (anchor) {
          anchor.href = url;
          anchor.target = "_blank";
          anchor.style.display = "inline";
          anchor.textContent = `View ${slug.replace(/-/g, " ")}`;
        }
        if (slug === "photo") {
          const img = document.getElementById("submitted_2x2_photo") || document.getElementById("applicant-photo");
          if (img) img.src = url;
        }
      }
    } catch (err) {
      console.warn("refreshDocumentLinks error for", slug, err);
    }
  }
}

async function refreshApplicantDocuments() {
  await showSubmittedPhoto();
  await refreshDocumentLinks();
}

const origFetchApplicantDetails = fetchApplicantDetails;
fetchApplicantDetails = function(admissionId) {
  const p = origFetchApplicantDetails(admissionId);
  p.then(() => {
    setTimeout(() => {
      refreshApplicantDocuments().catch(e => console.warn("refreshApplicantDocuments failed", e));
    }, 300);
  }).catch(() => {});
  return p;
};

async function uploadApplicantDocument(admissionId, docType, file) {
  if (!admissionId || !file) {
    alert("Admission ID or file missing.");
    return;
  }

  const folderMap = {
    "photo": { folder: "applicant_uploads_2x2", filename: "2x2.jpg" },
    "transcript": { folder: "applicant_uploads_transcript", filename: "transcript.jpg" },
    "good-moral": { folder: "applicant_uploads_good_moral", filename: "good_moral.jpg" },
    "medical-certificate": { folder: "applicant_uploads_medical_certificate", filename: "medical_certificate.jpg" },
    "psa": { folder: "applicant_uploads_psa", filename: "birth_certificate.jpg" }
  };

  const mapping = folderMap[docType];
  if (!mapping) {
    alert(`Unknown document type: ${docType}`);
    return;
  }

  const filePath = `applicant_${admissionId}/${mapping.folder}/${mapping.filename}`;

  try {
    // Upload to Supabase Storage
    const { error: uploadError } = await supabaseClient.storage
      .from("uploads")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      console.error("Upload failed:", uploadError);
      alert(`Upload failed: ${uploadError.message}`);
      return;
    }

    // Get the public URL
    const { data } = supabaseClient.storage.from("uploads").getPublicUrl(filePath);
    const publicUrl = data?.publicUrl;

    if (!publicUrl) {
      alert("Failed to retrieve uploaded file URL.");
      return;
    }

    // Update backend database
    const payload = { admission_id: admissionId, type: docType, url: publicUrl };
    const response = await fetch(`${SERVER_URL}/upload-document`, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Failed to update database: ${await response.text()}`);
    }

    alert(`${docType.replace("-", " ")} uploaded successfully!`);
    await refreshApplicantDocuments();
  } catch (err) {
    console.error("Error uploading document:", err);
    alert(`Error uploading ${docType}: ${err.message}`);
  }
}

// ===============================
// Error Handling
// ===============================

function showErrorMessage(message) {
  const errorBox = document.getElementById("error-message");
  if (errorBox) {
    errorBox.textContent = message;
    errorBox.style.display = "block";
  } else {
    alert(message);
  }
}

// removed legacy server-based photo fetch (now using direct Supabase public URL)


// ===============================
// Refresh applicant documents
// ===============================
async function refreshApplicantDocuments() {
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (!admissionId) return;
  try {
    await refreshDocumentLinks();
    await fetchApplicantPhoto(admissionId);
  } catch (err) {
    console.error("Error refreshing applicant documents:", err);
  }
}

// ===============================
// Notifications Handling (with Pagination)
// ===============================

let currentPage = 1;
const limit = 10; // fetch 10 notifications per request

async function fetchApplicantNotifications(admissionId, append = false) {
  if (!admissionId) {
    console.error("Admission ID missing in fetchApplicantNotifications");
    return;
  }

  try {
    const response = await fetch(
      `${SERVER_URL}/notifications/${encodeURIComponent(admissionId)}?page=${currentPage}&limit=${limit}`,
      { method: "GET", mode: "cors" }
    );

    if (!response.ok) {
      console.error("Failed to fetch notifications:", await response.text());
      return;
    }

    const data = await response.json();
    if (!data.success || !Array.isArray(data.notifications)) {
      console.warn("No notifications found for applicant.");
      return;
    }

    updateNotificationsUI(data.notifications, append, data.page, data.total);
  } catch (err) {
    console.error("Error fetching notifications:", err);
  }
}

function updateNotificationsUI(notifications, append = false, page = 1, total = 0) {
  const container = document.getElementById("notifications-list");
  if (!container) {
    console.warn("No #notifications-list container found in DOM");
    return;
  }

  if (!append) container.innerHTML = ""; // Clear old list if not appending

  notifications.forEach(note => {
    const li = document.createElement("li");
    li.className = "p-3 border-b border-gray-200";
    li.innerHTML = `
      <div class="flex justify-between items-center">
        <span class="font-medium">${new Date(note.created_at).toLocaleString()}</span>
        <span class="text-xs ${note.is_read ? "text-green-600" : "text-red-600"}">
        </span>
      </div>
      <p class="text-gray-700 mt-1">${note.message}</p>
    `;
    container.appendChild(li);
  });

  // Show "Load More" if more notifications exist
  const loadMoreBtn = document.getElementById("load-more-notifications");
  if (page * limit < total) {
    loadMoreBtn.classList.remove("hidden");
  } else {
    loadMoreBtn.classList.add("hidden");
  }
}

// Load More Button Handler
function loadMoreNotifications() {
  currentPage++;
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (admissionId) {
    fetchApplicantNotifications(admissionId, true); // append = true
  }
}

// Auto-refresh first page every 30 seconds
setInterval(() => {
  currentPage = 1; // reset to first page
  const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
  if (admissionId) {
    fetchApplicantNotifications(admissionId, false);
  }
}, 30000);

// Initial load
window.addEventListener("load", () => {
  setTimeout(() => {
    const admissionId = window.currentAdmissionId || window.currentUser?.raw_admission_id;
    if (admissionId) {
      fetchApplicantNotifications(admissionId);
    }
  }, 1000);
});
